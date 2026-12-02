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

test("WebM and H.264 video presets prioritize realtime encoding", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /"-deadline", "realtime"/);
  assert.match(page, /"-quality", "realtime"/);
  assert.match(page, /"-cpu-used", "8"/);
  assert.match(page, /\.\.\.\(multiThreaded \? \["-row-mt", "1"\] : \[\]\)/);
  assert.match(page, /"-lag-in-frames", "0"/);
  assert.match(page, /"-preset", "ultrafast"/);
  assert.match(page, /"-tune", "zerolatency"/);
  assert.match(page, /Math\.max\(32, Math\.min\(45/);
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


test("WebM uses native browser recording when MediaRecorder and captureStream are available", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /function canUseNativeWebM\(\)/);
  assert.ok(page.includes('MediaRecorder.isTypeSupported("video/webm;codecs=vp8")'));
  assert.match(page, /function convertVideoWithNativeWebM\(/);
  assert.match(page, /capture\.call\(video\)/);
  assert.match(page, /new MediaRecorder\(capturedStream/);
  assert.match(page, /video\.muted = true/);
  assert.match(page, /video\.play\(\)/);
  assert.match(page, /video\.currentTime \/ duration/);
  assert.match(page, /selectedTo\.id === "webm"/);
  assert.match(page, /if \(!canUseNativeWebM\(\)\)/);
  assert.match(page, /Encoding WebM with your browser's native video engine/);
});

test("WebM is only selectable when native VP8 recording is supported and never uses the unstable WASM fallback", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /format\.id !== "webm" \|\| canUseNativeWebM\(\)/);
  assert.match(page, /setToId\(canUseNativeWebM\(\) \? videoDefaultTarget : "mov"\)/);
  assert.match(page, /configuredTarget && configuredTarget\.id !== source\.id/);
  assert.match(page, /Unavailable in this browser/);
  assert.match(page, /WebM output requires native VP8 recording in this browser/);
  const webmBranch = page.indexOf('} else if (selectedTo.id === "webm") {');
  const ffmpegBranch = page.indexOf("const { engine, utilities, mode: engineMode } = await ensureVideoEngine()");
  assert.ok(webmBranch >= 0);
  assert.ok(ffmpegBranch > webmBranch);
});


test("native WebM recording is finalized as one complete container", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.ok(page.includes("activeRecorder.start();"));
  assert.ok(page.includes("Finalize one complete WebM container on stop"));
  assert.ok(page.includes("unknown duration and delayed audio start"));
  assert.ok(!page.includes("activeRecorder.start(500)"));
});


test("unsupported WebM browsers use a different safe target and never allow MP4-to-MP4 conversion", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /setToId\(canUseNativeWebM\(\) \? videoDefaultTarget : "mov"\)/);
  assert.match(page, /item\.id !== source\.id/);
  assert.match(page, /Converting it to the same format is unnecessary/);
  assert.doesNotMatch(page, /item\.id !== source\.id \|\| \(mode === "video" && item\.id === "mp4"\)/);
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

test("native WebM encoding stage advances to Convert rather than staying on Engine", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /Encoding WebM with your browser's native video engine/);
  const resolverStart = page.indexOf("function getVideoProgressStep");
  const resolverEnd = page.indexOf("function getVideoErrorMessage", resolverStart);
  const resolver = page.slice(resolverStart, resolverEnd);
  assert.ok(resolver.indexOf("/encod|convert/") < resolver.indexOf("/engine|download|initializ/"));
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
