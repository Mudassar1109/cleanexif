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

test("phone layout prevents the new vertical logo from taking the old wordmark width", () => {
  const css = read("../src/mobile-first.css");
  assert.match(css, /width: 78px !important/);
  assert.match(css, /height: 64px !important/);
  assert.match(css, /width: 70px !important/);
});
