import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("all tools share canonical daily image limits and display the canonical plan summary", async () => {
  const access = await read("../src/planAccess.ts");
  const privacy = await read("../src/PrivacyTools.tsx");
  const app = await read("../src/App.tsx");
  assert.match(access, /guest:\s*5,\s*free:\s*15,\s*pro:\s*200,\s*business:\s*500/);
  assert.match(access, /DAILY_ALLOWANCE_SUMMARY/);
  assert.match(privacy, /DAILY_ALLOWANCE_SUMMARY/);
  assert.doesNotMatch(privacy, /Free 10|Pro 50|Business 200 images per day/);
  assert.doesNotMatch(access, /daily_limit:\s*10|dailyImages:\s*10/);
  assert.match(app, /usePlanAccess\("metadata"\)/);
});

test("image tools use canonical plan batch and file limits without legacy quota fallbacks", async () => {
  const resizer = await read("../src/ImageResizerPage.tsx");
  const reducer = await read("../src/ImageSizeReducerPage.tsx");
  assert.match(resizer, /const maxImages = limits\.maxImages/);
  assert.match(resizer, /const maxFileMB = limits\.maxImageFileMB \|\| limits\.maxFileMB/);
  assert.match(reducer, /const maxBatchImages = limits\.maxImages/);
  assert.match(reducer, /const maxFileMB = limits\.maxImageFileMB \|\| limits\.maxFileMB/);
  assert.doesNotMatch(resizer + reducer, /limits\.maxImages\s*\|\|\s*10|limits\.maxFileMB\s*\|\|\s*25/);
});

test("tools guide counts its actual tools and documents Image Resizer security limitations", async () => {
  const guide = await read("../src/InfoPages.tsx");
  assert.match(guide, /OF \{String\(workingTools\.length\)\.padStart\(2,"0"\)\}/);
  assert.match(guide, /"\/image-resizer": "Image resampling runs locally through the browser canvas/);
  assert.match(guide, /low-resolution image cannot restore missing detail|Enlarging a low-resolution image cannot restore missing detail/);
});

test("mobile hamburger remains in the sticky header flow instead of floating over tool content", async () => {
  const css = await read("../src/index.css");
  const mobileCss = await read("../src/mobile-first.css");
  assert.match(css, /\.ce-site-header \.ce-mobile-toggle \{[^}]*position:static !important/);
  assert.match(css, /\.ce-site-header \.ce-nav-inner \{ position:relative; display:flex/);
  assert.match(mobileCss, /\.ce-mobile-toggle \{[^}]*position: static !important/);
});

test("watermark page has one daily allowance display and no duplicate reset line in the plan banner", async () => {
  const app = await read("../src/App.tsx");
  const banner = app.slice(app.indexOf('className="wm-plan-banner"'), app.indexOf('id="watermark-editor"'));
  assert.match(banner, /<b>\{limits\.name\} plan<\/b>/);
  assert.doesNotMatch(banner, /daily images left|Resets in|used today/);
  assert.match(app, /className=\{"wm-toolbar-quota"/);
});

test("Supabase daily usage RPCs use canonical Free, Pro and Business limits with no legacy ten-image fallback", async () => {
  const migration = await read("../supabase/migrations/202612140002_canonical_daily_plan_credits.sql");
  assert.match(migration, /when 'free' then 15/);
  assert.match(migration, /when 'pro' then 200/);
  assert.match(migration, /when 'business' then 500/);
  assert.match(migration, /coalesce\(v_limit,15\)/);
  assert.doesNotMatch(migration, /coalesce\(v_limit,10\)/);
});


test("Image Resizer has an independent daily credit key and account counter", async () => {
  const access = await read("../src/planAccess.ts");
  const resizer = await read("../src/ImageResizerPage.tsx");
  const account = await read("../src/AccountPage.tsx");
  const migration = await read("../supabase/migrations/202612140003_independent_image_resizer_credits.sql");
  assert.match(access, /"compressor" \| "resizer"/);
  assert.match(resizer, /usePlanAccess\("resizer"\)/);
  assert.match(account, /label: "Image Resizer", value: resizer\.dailyUsage/);
  assert.match(migration, /'compressor','resizer'/);
  assert.match(migration, /'resizer'/);
});

test("signed-in usage and entitlement limits prefer backend-returned values", async () => {
  const access = await read("../src/planAccess.ts");
  assert.match(access, /limit: Number\(item\.daily_limit\) > 0 \? Number\(item\.daily_limit\)/);
  assert.match(access, /limit: Number\(row\.daily_limit\) > 0 \? Number\(row\.daily_limit\)/);
  assert.match(access, /maxImages:Number\(row\.watermark_images_per_batch\)/);
  assert.match(access, /dailyImages:Number\(row\.daily_images_limit\)/);
});
