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
  assert.match(app, /IPTC_METADATA_KEYS/);
  assert.match(app, /"credit", "datecreated"/);
  assert.match(app, /"timecreated"/);
  assert.match(app, /Iptc4xmpCore/);
  assert.match(app, /isIptcMetadataKey\(row\.key\)/);
  assert.match(app, /isXmpMetadataKey\(row\.key\)/);
  assert.match(app, /GPano\|crs\|photoshop/);
  assert.match(app, /const isXmpMetadataKey/);
  assert.match(app, /heroRef\.current\.inert = hasSelection/);
  assert.match(app, /aria-hidden=\{items\.length > 0\}/);
  assert.match(app, /workspaceHeadingRef\.current\?\.focus/);
  assert.match(app, /heroHeadingRef\.current\?\.focus/);
  assert.match(app, /previousHasSelectionRef\.current = false/);
  assert.match(app, /XMP metadata/);
  assert.match(css, /grid-template-columns:minmax\(0,2fr\) minmax\(0,3fr\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.whatsapp-support-landmark \.whatsapp-float \{ position:static/);
  assert.match(css, /bottom:calc\(82px \+ env\(safe-area-inset-bottom\)\)/);
});

test("clearing selected images restores the landing page at the top of the viewport", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.match(app, /window\.scrollTo\(\{ top: 0, behavior: "smooth" \}\)/);
});


test("metadata batch ZIP dependency loads inside the guarded processing block", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  const cleanAllStart = app.indexOf("const cleanAll = async");
  const tryStart = app.indexOf("try {", cleanAllStart);
  const zipImport = app.indexOf('await import("jszip")', cleanAllStart);
  assert.ok(cleanAllStart >= 0 && tryStart > cleanAllStart && zipImport > tryStart);
});
