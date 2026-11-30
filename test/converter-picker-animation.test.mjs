import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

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
  assert.match(mobile, /\.converter-format-picker\s*\{[^}]*position:\s*fixed/);
  assert.match(mobile, /\.converter-picker-formats\s*\{[^}]*flex:\s*1 1 auto/);
  assert.match(mobile, /\.converter-picker-formats\s*\{[^}]*overflow-y:\s*auto/);
});

test("center swap arrows animate only while a conversion is running", () => {
  const page = read("../src/ConverterPage.tsx");
  const css = read("../src/converter.css");
  assert.match(page, /className=\{"converter-swap" \+ \(busy \? " is-converting" : ""\)\}/);
  assert.match(page, /aria-busy=\{busy\} disabled=\{busy\}/);
  assert.match(css, /\.converter-swap\.is-converting > svg\s*\{\s*animation:\s*converter-swap-cycle 1\.6s ease-in-out infinite/);
  assert.match(css, /@keyframes converter-swap-cycle/);
});

test("converter arrow animation respects reduced-motion preferences", () => {
  const css = read("../src/converter.css");
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.converter-swap\.is-converting > svg\s*\{\s*animation:\s*none/);
});
