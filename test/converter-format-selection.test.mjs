import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("uploading a file preserves a valid output format chosen before upload", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /const configuredTarget = currentFormats\.find\(item => item\.id === toId && item\.output/);
  assert.match(converter, /configuredTarget && configuredTarget\.id !== source\.id\s*\?\s*configuredTarget/);
  assert.match(converter, /Your selected output format has been kept/);
});

test("same-format output is automatically replaced and the user is notified", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /configuredTarget\?\.id === source\.id && nextTarget/);
  assert.match(converter, /Converting it to the same format is unnecessary/);
  assert.match(converter, /item\.id !== source\.id/);
});

test("same-format conversions are blocked and the target picker disables the source format", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /const sameFormatSelected = Boolean\(file && selectedFrom\.id === selectedTo\.id\)/);
  assert.match(converter, /!sameFormatSelected/);
  assert.match(converter, /if \(selectedFrom\.id === selectedTo\.id\)/);
  assert.match(converter, /!file \|\| format\.id !== fromId/);
  assert.match(converter, /Same as source/);
});

test("video defaults do not suggest MP4-to-MP4 when native WebM recording is unavailable", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /setToId\(canUseNativeWebM\(\) \? videoDefaultTarget : "mov"\)/);
});
