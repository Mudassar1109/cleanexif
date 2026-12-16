import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("converter format picker is rendered in a body portal above page stacking contexts", () => {
  const page = read("../src/ConverterPage.tsx");
  const css = read("../src/converter.css");
  assert.match(page, /import \{ createPortal \} from "react-dom"/);
  assert.match(page, /createPortal\([\s\S]*document\.body/);
  assert.match(page, /aria-modal="true"/);
  assert.match(css, /\.converter-format-backdrop\s*\{[^}]*z-index:\s*12000/);
  assert.match(css, /\.converter-format-picker\s*\{[^}]*position:\s*fixed/);
});

test("converter format picker has explicit tablet and phone layouts with a scrollable format list", () => {
  const css = read("../src/mobile-first.css");
  assert.match(css, /@media \(max-width: 1024px\)[\s\S]*?\.converter-format-picker/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.converter-picker-formats/);
  assert.match(css, /\.converter-picker-formats\s*\{[^}]*overflow-y:\s*auto/);
});

test("converter format picker does not force-open the mobile keyboard", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.doesNotMatch(page, /autoFocus/);
  assert.match(page, /type="search"/);
  assert.match(page, /aria-label="Search image and video formats"/);
  assert.match(page, /placeholder="Search format"/);
});

test("image and video format options remain inside a scrollable picker list", () => {
  const css = read("../src/converter.css");
  const mobile = read("../src/mobile-first.css");
  assert.match(css, /\.converter-picker-formats\s*\{[^}]*overflow-y:\s*auto/);
  assert.match(css, /\.converter-format-picker\s*\{[^}]*position:\s*fixed/);
  assert.match(mobile, /@media \(max-width: 1024px\)[\s\S]*?\.converter-format-picker/);
  assert.match(mobile, /\.converter-picker-formats\s*\{[^}]*flex:\s*1 1 auto/);
  assert.match(mobile, /\.converter-picker-formats\s*\{[^}]*overflow-y:\s*auto/);
});

test("center swap arrow keeps its conversion spinner while a conversion is running", () => {
  const page = read("../src/ConverterPage.tsx");
  const css = read("../src/converter.css");
  assert.match(page, /className=\{"converter-swap" \+ \(busy \? " is-converting" : ""\)\}/);
  assert.match(page, /aria-busy=\{busy\} disabled=\{busy\}/);
  assert.match(css, /\.converter-swap\.is-converting \.converter-swap-arrow-icon\s*\{\s*animation:\s*converter-swap-cycle 1\.6s ease-in-out infinite/);
  assert.match(css, /@keyframes converter-swap-cycle/);
});

test("video conversion listens to FFmpeg progress and removes the listener after transcoding", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /engine\.on\("progress", handleVideoProgress\)/);
  assert.match(page, /engine\.off\("progress", handleVideoProgress\)/);
  assert.match(page, /Math\.max\(0, Math\.min\(0\.99, progress\)\)/);
  assert.match(page, /"Approx\. " \+ Math\.round\(videoProgress \* 100\)/);
});

test("video conversion shows engine download progress separately from encoding progress", () => {
  const page = read("../src/ConverterPage.tsx");
  const css = read("../src/converter.css");
  assert.match(page, /elapsedLabel\(elapsedSeconds\)/);
  assert.match(page, /displayedVideoProgressLabel/);
  assert.match(page, /isDownloadingEngine \? engineLoadProgress : videoProgress/);
  assert.match(page, /displayedVideoProgress === null \? " is-indeterminate"/);
  assert.match(page, /window\.setInterval\(updateElapsed, 1000\)/);
  assert.match(css, /\.converter-video-progress-track\.is-indeterminate > span/);
  assert.match(css, /\.converter-video-step\.is-active/);
});

test("OGV conversion warns about slower Theora encoding and recommends the realtime WebM preset", () => {
  const page = read("../src/ConverterPage.tsx");
  assert.match(page, /selectedTo\.id === "ogv"/);
  assert.match(page, /OGV uses Theora video encoding/);
  assert.match(page, /try WebM \(uses a real-time encoding preset\)/);
  assert.match(page, /single-threaded|multi-threaded/);
});

test("converter arrow animation respects reduced-motion preferences", () => {
  const css = read("../src/converter.css");
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.converter-swap\.is-converting \.converter-swap-arrow-icon,[\s\S]*?\.converter-swap-arrow-icon\.is-swapping,[\s\S]*?animation:\s*none/);
});


test("Phase 1 video formats are wired to real browser-side input and output conversion paths", () => {
  const page = read("../src/ConverterPage.tsx");
  for (const id of ["3g2", "m2v", "mpg", "mpe", "mpeg1", "mpeg2"]) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(page, new RegExp('id: "' + escaped + '".*input: true, output: true'));
  }
  assert.match(page, /videoInputAccept = .*\\.mpe/);
  assert.match(page, /videoInputAccept = .*\\.m2v/);
  assert.match(page, /videoInputAccept = .*\\.3g2/);
  assert.match(page, /target\.id === "3g2"[\s\S]*?"-f", "3g2"/);
  assert.match(page, /target\.id === "m2v"[\s\S]*?"mpeg2video"[\s\S]*?"-f", "mpeg2video"/);
  assert.match(page, /\["mpg", "mpe", "mpeg1", "mpeg2"\][\s\S]*?"mpeg1video"[\s\S]*?"mpeg2video"[\s\S]*?"-f", "mpeg"/);
});
