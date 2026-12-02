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

test("per-image file limits are specific to the reducer plan", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(page, /free: 25, pro: 150, business: 500/);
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
  assert.match(page, /multiple onChange=\{onFileChange\}/);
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
  assert.match(access, /"converter" \| "compressor"/);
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
  assert.match(page, /PLAN_FILE_LIMIT_MB/);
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


test("Image Size Reducer shows live Free, Pro and Business daily credit allowances", async () => {
  const page = await read("../src/ImageSizeReducerPage.tsx");
  const css = await read("../src/image-size-reducer.css");
  assert.match(page, /DEFAULT_DAILY_CREDIT_PLANS[\s\S]*?dailyCredits: 10[\s\S]*?dailyCredits: 50[\s\S]*?dailyCredits: 200/);
  assert.match(page, /from\("cleanexif_plans"\)/);
  assert.match(page, /select\("code,name,daily_images_limit,active,sort_order"\)/);
  assert.match(page, /setDailyCreditPlans\(DEFAULT_DAILY_CREDIT_PLANS\.map/);
  assert.match(page, /Daily credits by plan/);
  assert.match(page, /plan\.dailyCredits\.toLocaleString\(\)/);
  assert.match(page, /Separate daily tool balance/);
  assert.match(page, /Your plan/);
  assert.match(css, /\.size-reducer-credit-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.size-reducer-credit-card\.is-current/);
  assert.match(css, /@media \(max-width: 640px\)/);
});
