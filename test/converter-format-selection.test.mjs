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

test("same-format conversions are blocked and the target picker hides the source format", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /const sameFormatSelected = Boolean\(file && selectedFrom\.id === selectedTo\.id\)/);
  assert.match(converter, /!sameFormatSelected/);
  assert.match(converter, /if \(selectedFrom\.id === selectedTo\.id\)/);
  assert.match(converter, /!file \|\| format\.id !== fromId/);
  assert.match(converter, /const visibleFormats = formatsForPicker\.filter\(item => isFormatAvailable\(item\)/);
});

test("video defaults to the supported MP4 output format", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /const videoDefaultTarget = "mp4"/);
  assert.match(converter, /setToId\(videoDefaultTarget\)/);
});

test("each successful format swap reverses the center arrow direction", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /const \[swapReversed, setSwapReversed\] = useState\(false\)/);
  const swapHandler = converter.match(/const swapFormats = \(\) => \{([\s\S]*?)\n  \};/);
  assert.ok(swapHandler, "swap handler should exist");
  assert.match(swapHandler[1], /setSwapReversed\(current => !current\)/);
  assert.ok(converter.includes('<span className="converter-swap-arrow" style={{ transform: swapReversed ? "rotate(180deg)" : "rotate(0deg)" }}>'));
  assert.match(converter, /style=\{\{ transform: "none" \}\}/);
});

test("swap arrow animates on every successful swap click, not on hover", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  const styles = await read("../src/converter.css");
  assert.ok(converter.includes('<span className="converter-swap-arrow" style={{ transform: swapReversed ? "rotate(180deg)" : "rotate(0deg)" }}>'));
  const swapHandler = converter.match(/const swapFormats = \(\) => \{([\s\S]*?)\n  \};/);
  assert.ok(swapHandler, "swap handler should exist");
  assert.ok(converter.includes('<ArrowRight key={swapAnimationKey} className={"converter-swap-arrow-icon" + (swapAnimationKey > 0 ? " is-swapping" : "")} size={21}/>'));
  assert.match(swapHandler[1], /setSwapAnimationKey\(current => current \+ 1\)/);
  assert.ok(styles.includes(".converter-swap-arrow-icon.is-swapping { animation: converter-swap-click"));
  assert.ok(styles.includes("@keyframes converter-swap-click"));
  assert.ok(!styles.includes(".converter-swap:not(:disabled):hover .converter-swap-arrow-icon"));
  assert.ok(styles.includes("@media (prefers-reduced-motion: reduce)"));
  assert.ok(styles.includes(".converter-swap.is-converting .converter-swap-arrow-icon"));
});
