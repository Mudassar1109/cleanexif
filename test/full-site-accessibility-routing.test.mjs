import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Vercel does not rewrite unknown paths to the homepage", async () => {
  const config = JSON.parse(await read("../vercel.json"));
  assert.equal(config.rewrites, undefined);
  const notFound = await read("../public/404.html");
  assert.match(notFound, /name="robots" content="noindex, nofollow"/);
  assert.match(notFound, /404 · PAGE NOT FOUND/);
});

test("unknown client-side routes render a dedicated not-found page", async () => {
  const app = await read("../src/App.tsx");
  assert.match(app, /const isMetadataCleanerPage = legalPath === "metadata-cleaner"/);
  assert.ok(app.includes('if (legalPath !== "" && !isMetadataCleanerPage) return <NotFoundPage />;'));
});

test("the video quality slider has an accessible name", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /type="range" aria-label="Output quality"/);
});

test("OGV previews explain browser playback limitations without showing a broken player", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /converter-output-preview-fallback/);
  assert.match(converter, /Many browsers cannot preview Theora video/);
});

test("WhatsApp support is placed inside a named complementary landmark", async () => {
  const component = await read("../src/WhatsAppFloat.tsx");
  assert.match(component, /<aside className="whatsapp-support-landmark" aria-label="CleanExif support">/);
  assert.match(component, /<\/aside>/);
});

test("site-wide accessibility overrides are loaded after mobile styles", async () => {
  const entry = await read("../src/main.tsx");
  assert.match(entry, /import "\.\/accessibility-fixes\.css"/);
  const css = await read("../src/accessibility-fixes.css");
  assert.match(css, /#455b75/);
});


test("account menu does not request third-party avatars in the isolated converter document", async () => {
  const menu = await read("../src/AccountMenu.tsx");
  const config = JSON.parse(await read("../vercel.json"));
  assert.match(menu, /window\.crossOriginIsolated !== true/);
  assert.match(menu, /avatar && canLoadRemoteAvatar/);
  assert.match(config.headers.find((entry) => entry.source === "/converter").headers.find((header) => header.key === "Cross-Origin-Embedder-Policy").value, /^require-corp$/);
});


test("tool upload handlers wait for plan limits before accepting files", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  const converter = await readFile(new URL("../src/ConverterPage.tsx", import.meta.url), "utf8");
  const privacy = await readFile(new URL("../src/PrivacyTools.tsx", import.meta.url), "utf8");
  const reducer = await readFile(new URL("../src/ImageSizeReducerPage.tsx", import.meta.url), "utf8");
  assert.match(app, /if \(planLoading\) \{ setNotice\("Checking your account plan/);
  assert.match(converter, /if \(planLoading\) \{ setMessage\("Checking your account plan/);
  assert.match(privacy, /if\(planLoading\)\{setMessage\("Checking your account plan/);
  assert.match(reducer, /if \(planLoading\) \{ showNotice\("Checking your account plan/);
});


test("account help tab is deep-linkable and kept in sync with the URL", async () => {
  const account = await readFile(new URL("../src/AccountPage.tsx", import.meta.url), "utf8");
  assert.match(account, /tab === "subscription" \|\| tab === "settings" \|\| tab === "help"/);
  assert.match(account, /url\.searchParams\.set\("tab", view\)/);
  assert.match(account, /url\.searchParams\.delete\("tab"\)/);
  assert.match(account, /addEventListener\("popstate", syncTabFromUrl\)/);
});

test("account actions recover from network errors and clear the busy state", async () => {
  const account = await readFile(new URL("../src/AccountPage.tsx", import.meta.url), "utf8");
  assert.match(account, /Google sign-in could not be started/);
  assert.match(account, /Could not update your profile/);
  assert.match(account, /Could not change your password/);
  assert.match(account, /Could not request a password reset/);
  assert.match(account, /finally \{ setBusy\(false\); \}/);
});


test("processing actions re-check account, file and batch limits at execution time", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  const privacy = await readFile(new URL("../src/PrivacyTools.tsx", import.meta.url), "utf8");
  const converter = await readFile(new URL("../src/ConverterPage.tsx", import.meta.url), "utf8");
  const reducer = await readFile(new URL("../src/ImageSizeReducerPage.tsx", import.meta.url), "utf8");
  assert.match(app, /const cleanOne = async[\s\S]*?if \(!email\)/);
  assert.match(app, /targetItems\.reduce\(\(total, item\) => total \+ item\.file\.size, 0\) > limits\.totalMB/);
  assert.match(app, /files\.reduce\(\(total, item\) => total \+ item\.file\.size, 0\) > limits\.totalMB/);
  assert.match(privacy, /if\(file\.size>maxFileBytes\)/);
  assert.match(converter, /if \(file\.size > fileLimitBytes\)/);
  assert.match(reducer, /items\.some\(item => item\.file\.size > maxImageBytes\)/);
});


test("daily usage is shared through the central provider without per-image refetches", async () => {
  const access = await readFile(new URL("../src/planAccess.ts", import.meta.url), "utf8");
  const chrome = await readFile(new URL("../src/SiteChrome.tsx", import.meta.url), "utf8");
  assert.match(access, /setUsage\(previous=>\(\{\.\.\.previous,\[tool\]:next\}\)\)/);
  assert.match(chrome, /className="ce-header-credit-badge" href="\/plans"[^>]*>Upgrade to Pro<\/a>/);
  assert.doesNotMatch(chrome, /headerDailyUsage|usePlanAccess\("metadata"\)/);
  assert.doesNotMatch(chrome, /void refresh\(\)/);
});


test("image tools fail closed when the daily-credit balance cannot be loaded", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  const privacy = await readFile(new URL("../src/PrivacyTools.tsx", import.meta.url), "utf8");
  const converter = await readFile(new URL("../src/ConverterPage.tsx", import.meta.url), "utf8");
  const reducer = await readFile(new URL("../src/ImageSizeReducerPage.tsx", import.meta.url), "utf8");
  assert.match(app, /if \(!dailyUsage\) \{ setNotice\("Daily allowance is unavailable/);
  assert.match(privacy, /if\(!dailyUsage\)\{setMessage\("Daily allowance is unavailable/);
  assert.match(converter, /if \(!dailyUsage\) \{/);
  assert.match(reducer, /creditRequiredCount > 0 && !dailyUsage/);
});
