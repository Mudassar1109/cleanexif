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
  assert.match(page, /mode: "single-threaded"/);
  assert.ok(vercel.headers.some((entry) =>
    entry.source === "/converter" &&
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
