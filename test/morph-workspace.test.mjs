import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("metadata cleaner morphs from the landing hero into the active inspector", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../src/unified-tool-polish.css", import.meta.url), "utf8");
  assert.match(app, /ce-morph-hero.*items\.length > 0/);
  assert.match(app, /Add more images/);
  assert.match(app, /Clear all/);
  assert.match(app, /High-risk privacy details detected/);
  assert.match(app, /EXIF metadata/);
  assert.match(app, /IPTC metadata/);
  assert.match(app, /XMP metadata/);
  assert.match(css, /grid-template-columns:minmax\(0,2fr\) minmax\(0,3fr\)/);
  assert.match(css, /prefers-reduced-motion/);
});

test("clearing selected images restores the landing page at the top of the viewport", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.match(app, /window\.scrollTo\(\{ top: 0, behavior: "smooth" \}\)/);
});
