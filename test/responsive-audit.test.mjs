import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("mobile-first layout layer is loaded after legacy responsive styles", () => {
  const main = read("../src/main.tsx");
  assert.ok(main.indexOf('import "./mobile-first.css"') > main.indexOf('import "./more-apps-tools.css"'));
});

test("mobile-first CSS contains dedicated layouts for all important route families", () => {
  const css = read("../src/mobile-first.css");
  for (const selector of [
    ".hero-grid", ".tool-workspace", ".tool-directory-grid", ".privacy-tool-card",
    ".wm-editor", ".converter-format-picker", ".plans-grid", ".account-dashboard",
    ".admin-table-scroll", ".info-page-hero", ".blog-hero", ".legal-content", ".whatsapp-float"
  ]) assert.ok(css.includes(selector), "missing responsive coverage for " + selector);
  assert.match(css, /@media \(max-width: 640px\)/);
  assert.match(css, /@media \(max-width: 390px\)/);
});

test("admin customer and history tables expose mobile labels", () => {
  const admin = read("../src/AdminPage.tsx");
  for (const label of ["Customer", "Plan", "Status", "Expires", "WhatsApp", "Action", "Event", "Period", "Changed"]) {
    assert.ok(admin.includes('data-label="' + label + '"'), "missing mobile data label: " + label);
  }
});

test("compact tablets keep pricing and admin plan cards in one readable column", () => {
  const css = read("../src/mobile-first.css");
  assert.match(css, /@media \(max-width: 760px\)\s*\{\s*\.plans-grid,\s*\.admin-plan-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("larger desktop controls do not inherit the mobile touch-target height", () => {
  const css = read("../src/mobile-first.css");
  const tabletBreakpoint = css.indexOf("@media (max-width: 1024px)");
  assert.ok(tabletBreakpoint > 0);
  const baseLayer = css.slice(0, tabletBreakpoint);
  assert.doesNotMatch(baseLayer, /button, \.button, \.account-submit[^}]*min-height/);
  assert.match(css.slice(tabletBreakpoint), /button, \.button, \.account-submit, \.account-google, \.google-auth-button \{ min-height: var\(--ce-tap\); \}/);
});

test("desktop tool directory resets the legacy 3-2-1 staggered placement", () => {
  const css = read("../src/mobile-first.css");
  assert.match(css, /\.tool-directory-grid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.tool-directory-card,\s*\.tool-directory-card:nth-child\(4\),\s*\.tool-directory-card:nth-child\(5\),\s*\.tool-directory-card:nth-child\(6\)\s*\{\s*grid-column:\s*auto/);
});

test("brand lockup has a visible text wordmark when the icon image is unavailable", () => {
  const chrome = read("../src/SiteChrome.tsx");
  const css = read("../src/mobile-first.css");
  assert.match(chrome, /className="brand-wordmark"/);
  assert.match(chrome, /className="brand-wordmark-accent"/);
  assert.match(css, /\.brand-wordmark\s*\{/);
  assert.match(css, /\.brand-logo-image\s*\{[^}]*visibility:\s*visible/);
});

test("tool directory has explicit desktop, tablet and phone column rules", () => {
  const css = read("../src/mobile-first.css");
  assert.match(css, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(min-width: 761px\) and \(max-width: 1080px\)[\s\S]*?\.tool-directory-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.tool-directory-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("phone brand lockup keeps the icon compact and the text wordmark readable", () => {
  const css = read("../src/mobile-first.css");
  const finalBrandLayer = css.slice(css.indexOf("/* Final shared brand lockup"));
  const phoneLayer = finalBrandLayer.slice(finalBrandLayer.indexOf("@media (max-width: 760px)"));
  const narrowPhoneLayer = finalBrandLayer.slice(finalBrandLayer.indexOf("@media (max-width: 390px)"));
  assert.ok(phoneLayer.includes("width: 36px !important;"));
  assert.ok(phoneLayer.includes(".brand-wordmark { font-size: 19px; }"));
  assert.ok(narrowPhoneLayer.includes("width: 34px !important;"));
  assert.ok(narrowPhoneLayer.includes(".brand-wordmark { font-size: 18px;"));
});;
