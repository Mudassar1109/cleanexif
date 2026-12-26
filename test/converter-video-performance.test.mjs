import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("converter uses the multithread FFmpeg core only when cross-origin isolation and device resources allow it", () => {
  const page = read("../src/ConverterPage.tsx");
  const vercel = JSON.parse(read("../vercel.json"));
  assert.match(page, /window\.crossOriginIsolated === true/);
  assert.match(page, /typeof SharedArrayBuffer !== "undefined"/);
  assert.match(page, /navigator\.hardwareConcurrency >= 4/);
  assert.match(page, /deviceMemory === undefined \|\| deviceMemory >= 4/);
  assert.match(page, /packageName = multiThreaded \? "@ffmpeg\/core-mt" : "@ffmpeg\/core"/);
  assert.match(page, /packageName \+ "@0\.12\.10\/dist\/esm"/);
  assert.match(page, /ffmpeg-core\.worker\.js/);
  assert.match(page, /mode: multiThreaded \? "multi-threaded" : "single-threaded"/);
  assert.match(page, /fetchEngineAsset\(/);
  assert.match(page, /new AbortController\(\)/);
  assert.match(page, /downloadController\.abort\(\)/);
  assert.match(page, /withTimeout\(/);
  assert.match(page, /engine\.terminate\(\)/);
  assert.match(page, /URL\.revokeObjectURL\(url\)/);
  assert.match(page, /onEngineProgress/);
  assert.ok(vercel.headers.some((entry) =>
    entry.source === "/converter" &&
    entry.headers.some((header) => header.key === "Cross-Origin-Embedder-Policy" && header.value === "require-corp")
  ));
  assert.ok(vercel.headers.some((entry) =>
    entry.source === "/assets/(.*)" &&
    entry.headers.some((header) => header.key === "Cross-Origin-Embedder-Policy" && header.value === "require-corp")
  ));
  assert.ok(vercel.headers.some((entry) =>
    entry.source === "/(.*)" &&
    entry.headers.some((header) => header.key === "Cross-Origin-Opener-Policy" && header.value === "same-origin")
  ));
});

test("video errors surface serialized worker errors and the latest FFmpeg diagnostic log", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /typeof error === "string"/);
  assert.match(page, /typeof \(error as \{ message\?: unknown \}\)\.message === "string"/);
  assert.match(page, /lastFFmpegLogsRef\.current/);
  assert.match(page, /getVideoErrorMessage\(error, lastFFmpegLogsRef\.current\)/);
  assert.match(page, /Unknown decoder|unknown decoder/);
  assert.match(page, /out of memory|memory access out of bounds/);
});

test("Google Fonts uses CORS mode on the isolated converter route", () => {
  const html = read("../index.html");
  assert.match(html, /fonts\.googleapis\.com[^>]+crossorigin/);
});


test("video engine downloads report actual byte progress and have bounded initialization", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /response\.headers\.get\("content-length"\)/);
  assert.match(page, /reader\.read\(\)/);
  assert.match(page, /onProgress\(label, loadedBytes, totalBytes\)/);
  assert.match(page, /90_000/);
  assert.match(page, /35_000/);
  assert.match(page, /45_000/);
  assert.match(page, /Fallback:/);
});

test("video progress UI distinguishes engine download from encoding and shows animated stages", () => {
  const page = read("../src/ConverterPage.tsx");
  const css = read("../src/converter.css");
  assert.match(page, /converter-video-steps/);
  assert.match(page, /Engine", "Prepare", "Convert", "Finish/);
  assert.match(page, /engineLoadProgress/);
  assert.match(page, /isDownloadingEngine/);
  assert.match(css, /\.converter-video-step\.is-active/);
  assert.match(css, /converter-progress-shimmer/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});


test("FFmpeg's bundled module worker is served with the converter COEP policy", () => {
  const vercel = JSON.parse(read("../vercel.json"));
  const workerHeaders = vercel.headers.find((entry) => entry.source === "/assets/(.*)")?.headers ?? [];
  assert.ok(workerHeaders.some((header) =>
    header.key === "Cross-Origin-Embedder-Policy" && header.value === "require-corp"
  ));
});


test("H.264 uses one encoder thread on the multi-thread WASM core to avoid function signature crashes", () => {
  const page = read("../src/ConverterPage.tsx");
  const encoderStart = page.indexOf('args.push("-map", "0:a?", "-c:v", "libx264"');
  const encoderEnd = page.indexOf('if (target.id === "mp4")', encoderStart);
  assert.ok(encoderStart >= 0);
  assert.ok(encoderEnd > encoderStart);
  const h264Args = page.slice(encoderStart, encoderEnd);
  assert.match(h264Args, /"-threads", "1"/);
  assert.doesNotMatch(h264Args, /multiThreaded/);
});

test("video progress steps prioritize encoding over the word engine and retain all completed checks", () => {
  const page = read("../src/ConverterPage.tsx");
  const resolverStart = page.indexOf("function getVideoProgressStep");
  const resolverEnd = page.indexOf("function getVideoErrorMessage", resolverStart);
  assert.ok(resolverStart >= 0 && resolverEnd > resolverStart);
  const resolver = page.slice(resolverStart, resolverEnd);
  assert.match(resolver, /if \(completed\) return 4/);
  assert.ok(resolver.includes("if (/finaliz|checking/.test(normalizedStage)) return 3;"));
  assert.ok(resolver.includes("if (/encod|convert/.test(normalizedStage)) return 2;"));
  assert.ok(resolver.includes("if (/engine|download|initializ/.test(normalizedStage)) return 0;"));
  assert.ok(resolver.indexOf("/encod|convert/") < resolver.indexOf("/engine|download|initializ/"));
  assert.match(page, /const isVideoComplete = mode === "video" && !busy && Boolean\(output\)/);
  assert.match(page, /getVideoProgressStep\(stage, isVideoComplete\)/);
  assert.match(page, /100% complete/);
  assert.match(page, /isVideoComplete \? <CheckCircle2/);
  assert.match(page, /busy \|\| isVideoComplete/);
  assert.match(page, /All four conversion stages are complete/);
});

test("failed video conversions dispose the cached FFmpeg worker before another format can use it", () => {
  const page = read("../src/ConverterPage.tsx");
  const catchStart = page.indexOf("    } catch (error) {", page.indexOf("const runConversion"));
  const catchEnd = page.indexOf("    } finally {", catchStart);
  assert.ok(catchStart >= 0 && catchEnd > catchStart);
  const recovery = page.slice(catchStart, catchEnd);
  assert.match(recovery, /mode === "video" && engineRef\.current/);
  assert.match(recovery, /engineRef\.current\.terminate\(\)/);
  assert.match(recovery, /engineRef\.current = null/);
  assert.match(recovery, /utilitiesRef\.current = null/);
  assert.match(recovery, /engineAssetUrlsRef\.current\.forEach\(url => URL\.revokeObjectURL\(url\)\)/);
  assert.match(recovery, /engineAssetUrlsRef\.current = \[\]/);
});

test("worker signature and serialized worker errors give a retry-specific message", () => {
  const page = read("../src/ConverterPage.tsx");
  const start = page.indexOf("function getVideoErrorMessage");
  const end = page.indexOf("function detectFormat", start);
  const handler = page.slice(start, end);
  assert.match(handler, /function signature mismatch/);
  assert.match(handler, /CleanExif has reset the video engine/);
});

test("video converter exposes only MP4, MOV and MKV with a shared H.264/AAC encoder", () => {
  const page = read("../src/ConverterPage.tsx");
  const formats = page.slice(page.indexOf("const VIDEO_FORMATS"), page.indexOf("const imageDefaultTarget"));
  for (const id of ["mp4", "mov", "mkv"]) assert.match(formats, new RegExp('id: "' + id + '".*input: true, output: true'));
  assert.doesNotMatch(formats, /webm|ogv|3g2|m2v|mpeg|avi|flv|wmv|mxf/i);
  const video = page.slice(page.indexOf("async function convertVideo("), page.indexOf("export default function ConverterPage"));
  assert.match(video, /"-c:v", "libx264"/);
  assert.match(video, /"-c:a", "aac"/);
});
