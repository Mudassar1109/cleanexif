import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("admin plan cards use the same shared website plan presentation", () => {
  const admin = read("../src/AdminPage.tsx");
  const helper = read("../src/planPresentation.ts");
  assert.match(admin, /getPlanPresentation, sizeLabel, WORKING_TOOLS/);
  assert.match(admin, /presentation\.marketBenchmark/);
  assert.match(admin, /selectedPlanPresentation\.dailyCredits/);
  assert.match(admin, /selectedPlanPresentation\.imageLimit/);
  assert.match(admin, /selectedPlanPresentation\.videoLimit/);
  assert.match(helper, /export function getPlanPresentation/);
});

test("admin activation form previews the selected website plan limits", () => {
  const admin = read("../src/AdminPage.tsx");
  assert.match(admin, /PUBLIC WEBSITE PLAN DETAILS/);
  assert.match(admin, /admin-selected-plan-grid/);
  assert.match(admin, /Combined batch size/);
  assert.match(admin, /Credits are separate for each working tool/);
});

test("admin plan settings show the same seven working tools and credit rules as the website", () => {
  const admin = read("../src/AdminPage.tsx");
  const helper = read("../src/planPresentation.ts");
  assert.match(admin, /WORKING_TOOLS\.map/);
  assert.match(admin, /admin-credit-rules/);
  assert.match(helper, /export const WORKING_TOOLS = \[/);
  assert.match(helper, /name: "Image Size Reducer"/);
  assert.match(admin, /midnight Pakistan time/);
});

test("admin customer rows show current website limits and expiry information", () => {
  const admin = read("../src/AdminPage.tsx");
  assert.match(admin, /planLimitSummary\(plan\)/);
  assert.match(admin, /expiryCountdownLabel\(c\.expires_at\)/);
});

test("admin mobile tables become responsive cards rather than forced wide tables", () => {
  const css = read("../src/mobile-first.css");
  assert.match(css, /\.admin-table-scroll table\s*\{[\s\S]*?min-width:\s*0 !important/);
  assert.match(css, /\.admin-table-scroll tr\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.admin-working-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
});


test("admin save handlers validate inputs and always clear saving/loading states on network errors", () => {
  const admin = read("../src/AdminPage.tsx");
  assert.match(admin, /finally\{setLoading\(false\);\}/);
  assert.match(admin, /finally\{setSaving\(false\);\}/);
  assert.match(admin, /daily credits, batch counts and sizes must be positive whole numbers/);
  assert.match(admin, /expiry date must be on or after the plan start date/);
  assert.match(admin, /catch\(error\)\{setError\(error instanceof Error\?error.message/);
});


test("new admin plans default to the current Free daily-credit allowance", () => {
  const admin = read("../src/AdminPage.tsx");
  assert.match(admin, /daily_images_limit:"15",active:true,sort_order:String\(plans\.length\)/);
  assert.match(admin, /async function signOut\(\)[\s\S]*?catch\(error\)[\s\S]*?finally\{setSaving\(false\);\}/);
});


test("admin batch-limit labels cover every batch-processing tool", () => {
  const admin = read("../src/AdminPage.tsx");
  const helper = read("../src/planPresentation.ts");
  assert.match(admin, /Images per batch \(Cleaner, Watermark & Size Reducer\)/);
  assert.match(admin, /Metadata Cleaner, Watermark Maker and Image Size Reducer batches/);
  assert.match(helper, /images per batch across Metadata Cleaner, Watermark Maker and Image Size Reducer/);
});
