import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Image Size Reducer has a dedicated route and More Tools entry", async () => {
  const app = await read("../src/App.tsx");
  const chrome = await read("../src/SiteChrome.tsx");
  assert.match(app, /legalPath === "image-size-reducer"/);
  assert.match(app, /import\("\.\/ImageSizeReducerPage"\)/);
  assert.match(chrome, /label: "Image Size Reducer"[^\n]*href: "\/image-size-reducer"/);
});

test("custom KB / MB target is available alongside presets and percentage reduction", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /type TargetMode = "preset" \| "custom" \| "percent"/);
  assert.match(page, /value=\{customValue\}/);
  assert.match(page, /value=\{customUnit\}/);
  assert.match(page, /customUnit === "MB" \? 1024 \* 1024 : 1024/);
  assert.match(page, /TARGET_PRESETS/);
});

test("per-image file limits use the shared plan limits configured for the whole website", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /limits\.maxImageFileMB \|\| limits\.maxFileMB \|\| 25/);
  assert.doesNotMatch(page, /PLAN_FILE_LIMIT_MB/);
  assert.match(page, /file\.size > maxFileMB \* 1024 \* 1024/);
  assert.match(page, /up to \{maxFileMB\} MB each/);
  assert.match(page, /per image/);
});

test("compression runs in the browser and supports quality, dimensions and output types", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /createImageBitmap\(file/);
  assert.match(page, /canvas\.toBlob/);
  assert.match(page, /quality \/ 100/);
  assert.doesNotMatch(page, /Maximum dimensions/);
  assert.match(page, /image\/webp/);
  assert.match(page, /image\/jpeg/);
  assert.match(page, /image\/png/);
  assert.match(page, /image\/avif/);
  assert.doesNotMatch(page, /fetch\s*\(|XMLHttpRequest/);
});

test("batch queue offers before/after preview and individual or ZIP downloads", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /multiple[\s\S]*?onChange=\{onFileChange\}/);
  assert.match(page, /Before/);
  assert.match(page, /After/);
  assert.match(page, /saveBlob\(item\.outputBlob!/);
  assert.match(page, /zip\.generateAsync/);
  assert.match(page, /Download all as ZIP/);
  assert.match(page, /uniqueZipFilename/);
  assert.match(page, /usedZipNames/);
});

test("reducer uses a separate compressor credit key and migration allows it", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  const access = await read("../src/planAccess.ts");
  const migration = await read("../supabase/migrations/202612020001_image_size_reducer_daily_credits.sql");
  assert.match(page, /usePlanAccess\("compressor"\)/);
  assert.match(page, /await consumeImage\(\)/);
  assert.match(access, /export type CleanExifTool =[^;]*"compressor"/);
  assert.match(migration, /'compressor'/);
  assert.match(migration, /cleanexif_consume_daily_image/);
  assert.equal((migration.match(/a\.user_id = v_user_id/g) || []).length, 2);
  assert.match(migration, /auth\.uid\(\)/);
  assert.doesNotMatch(migration, /v_email\s*text/);
});

test("the shared plan and admin tool registry includes Image Size Reducer", async () => {
  const helper = await read("../src/planPresentation.ts");
  const admin = await read("../src/AdminPage.tsx");
  assert.match(helper, /name: "Image Size Reducer"/);
  assert.match(admin, /seven working tools/);
  assert.match(admin, /Image Size Reducer/);
});


test("redundant plan comparison cards and manual maximum-dimension selector are removed", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.doesNotMatch(page, /PLAN FILE LIMITS|Choose the right file size allowance|Maximum dimensions|ResizePreset|resizePreset/);
  assert.doesNotMatch(page, /size-reducer-limits-section|size-reducer-plan-grid/);
  assert.match(page, /All tools/);
  assert.match(page, /href="\/tools-guide"/);
  assert.match(page, /size-reducer-plan-cap/);
});


test("already-small files are reused only when their MIME type matches the selected output", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /normalizedImageMime\(item\.file\) === outputFormat/);
  assert.match(page, /const canKeepOriginal = item\.file\.size <= itemTargetBytes && normalizedImageMime\(item\.file\) === outputFormat/);
  assert.match(page, /await compressImage\(item\.file, itemTargetBytes, outputFormat/);
});

test("quota preflight counts only images that need compression or format conversion", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /const creditRequiredCount = useMemo/);
  assert.match(page, /creditRequiredCount > dailyUsage\.remaining/);
  assert.match(page, /creditRequiredCount > 0 && isLocked/);
  assert.doesNotMatch(page, /pendingItems\.length > dailyUsage\.remaining/);
  assert.match(page, /if \(busy\) return;[\s\S]*const incoming = Array\.from\(fileList\)/);
  assert.match(page, /if \(!busy && event\.dataTransfer\.files\) addFiles/);
  assert.match(page, /if \(\/daily limit reached\/i\.test\(message\)\) break/);
  assert.match(page, /Could not create the ZIP archive/);
  assert.match(page, /aria-label="Choose images to reduce file size"/);
  assert.doesNotMatch(page, /<button type="button" className="button button-outline" onClick=\{event => \{ event\.stopPropagation\(\); fileInputRef\.current\?\.click\(\); \}\}/);
});


test("AVIF output is offered only when this browser can really encode AVIF", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /useEffect/);
  assert.match(page, /async function supportsCanvasEncoding\(mime: OutputFormat\)/);
  assert.match(page, /canvas\.toBlob\(resolve, mime, 0\.8\)/);
  assert.match(page, /return blob\?\.type === mime/);
  assert.match(page, /supportsCanvasEncoding\("image\/avif"\)/);
  assert.match(page, /value="image\/avif" disabled=\{!avifSupported\}/);
  assert.match(page, /Not supported in this browser/);
  assert.match(page, /AVIF encoding isn't available in this browser/);
  assert.match(page, /setOutputFormat\(current => current === "image\/avif" \? "image\/webp" : current\)/);
});



test("Image Size Reducer shows the signed-in user's live daily usage, remaining credits and reset time", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  const css = await read("../src/image-size-reducer.css");
  assert.match(page, /\{limits\.name\} daily allowance/);
  assert.match(page, /dailyUsage\.used/);
  assert.match(page, /dailyUsage\.limit/);
  assert.match(page, /dailyUsage\.remaining/);
  assert.match(page, /role="progressbar"/);
  assert.match(page, /aria-valuenow=\{dailyUsage\.used\}/);
  assert.match(page, /Resets in \{resetCountdown\}/);
  assert.match(page, /Sign in to view your daily credit usage/);
  assert.match(page, /href="\/plans" className="size-reducer-usage-plans"/);
  assert.match(css, /\.size-reducer-usage-track > span/);
  assert.match(css, /transition: width \.35s ease/);
  assert.match(css, /@media \(max-width: 640px\)/);
  assert.doesNotMatch(page, /Daily credits by plan/);
  assert.doesNotMatch(page, /cleanexif_plans/);
});


test("image reducer enforces the configured combined batch-size limit and supports older browsers without randomUUID", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /let selectedBytes = items\.reduce/);
  assert.match(page, /const totalBatchBytes = Math\.max\(1, Number\(limits\.totalMB \|\| 100\)\) \* 1024 \* 1024/);
  assert.match(page, /would exceed your .* combined batch-size limit/);
  assert.match(page, /typeof crypto !== "undefined" && "randomUUID" in crypto \? crypto\.randomUUID\(\)/);
});


test("reducer reports files skipped when the selected batch reaches its image-count limit", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /Only " \+ remainingSlots \+ " more image/);
  assert.match(page, /if \(!rejected\.includes\(message\)\) rejected\.push\(message\)/);
});
