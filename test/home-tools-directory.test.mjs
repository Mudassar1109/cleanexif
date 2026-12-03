import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("homepage has an announcement, animated hero and the premium shape-tool showcase", async () => {
  const app = await read("../src/App.tsx");
  const home = await read("../src/HomeShowcase.tsx");
  const css = await read("../src/premium-home.css");
  assert.ok(app.includes("ce-announcement-bar"));
  assert.ok(app.includes("<HomeShowcase />"));
  assert.ok(home.includes('id="all-tools"'));
  assert.ok(home.includes("ce-shape-tool-card"));
  assert.ok(home.includes("ce-tool-guide-banner"));
  assert.ok(css.includes("@keyframes ce-upload-scan"));
  assert.ok(css.includes("@keyframes ce-hero-visual-float"));
  assert.match(css, /grid-template-columns:\s*repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /@media \(max-width:760px\)[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("all seven shape tools use the existing real tool routes", async () => {
  const home = await read("../src/HomeShowcase.tsx");
  const paths = ["/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer"];
  for (const path of paths) assert.ok(home.includes('href:"' + path + '"'), "missing shape-card route " + path);
  assert.equal((home.match(/id:"(?:metadata|watermark|gps|scanner|editor|converter|reducer)"/g) || []).length, 7);
  assert.ok(home.includes('className="ce-shape-tool-card"'));
  assert.ok(home.includes("ce-shape-tool-svg"));
  assert.ok(home.includes("Explore tool"));
  assert.match(home, /tool\.href/);
});

test("homepage links the non-interactive tool icon banner to the separate tool guide", async () => {
  const home = await read("../src/HomeShowcase.tsx");
  const css = await read("../src/premium-home.css");
  assert.ok(home.includes('href="/tools-guide"'));
  assert.ok(home.includes('className="ce-guide-banner-icons"'));
  assert.match(home, /aria-hidden="true"/);
  assert.ok(home.includes("Show details"));
  assert.ok(css.includes(".ce-tool-guide-banner"));
});

test("three featured tool stories alternate artwork and detail sides", async () => {
  const home = await read("../src/HomeShowcase.tsx");
  assert.equal((home.match(/type:"(?:metadata|converter|reducer)"/g) || []).length, 3);
  assert.ok(home.includes('id:"metadata"'));
  assert.ok(home.includes('id:"converter"'));
  assert.ok(home.includes('id:"reducer"'));
  assert.ok(home.includes("is-reversed"));
  assert.ok(home.includes("ce-feature-arrow"));
  assert.ok(home.includes("@keyframes ce-arrow-travel") || (await read("../src/premium-home.css")).includes("@keyframes ce-arrow-travel"));
});

test("homepage contains five core FAQs and does not invent public review evidence", async () => {
  const home = await read("../src/HomeShowcase.tsx");
  assert.equal((home.match(/^  \["/gm) || []).length, 5);
  assert.ok(home.includes("4.8"));
  assert.ok(home.includes("Illustrative design preview only"));
  assert.ok(home.includes("Replace with verified customer feedback"));
});

test("dedicated tool guide page covers all seven tools and their usage and security limits", async () => {
  const app = await read("../src/App.tsx");
  const info = await read("../src/InfoPages.tsx");
  const prerender = await read("../scripts/prerender-routes.mjs");
  assert.ok(app.includes('legalPath === "tools-guide"'));
  assert.ok(info.includes('export type InfoPageType = "how-it-works" | "privacy" | "faq" | "tools-guide"'));
  assert.ok(info.includes("toolSecurityNotes"));
  assert.ok(info.includes("What this tool can do"));
  assert.ok(info.includes("Security & limitations"));
  assert.ok(info.includes("tool.steps.map"));
  assert.ok(info.includes("jsDelivr"));
  assert.ok(prerender.includes('{ path: "tools-guide"'));
});

test("footer preserves original routes and uses the requested 2027 copyright", async () => {
  const footer = await read("../src/SiteChrome.tsx");
  const paths = ["/", "/#all-tools", "/plans", "/how-it-works", "/faq", "/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer", "/privacy", "/blog", "/account?tab=help", "/payment", "/privacy-policy", "/terms", "/disclaimer", "/cookie-policy", "/tools-guide"];
  for (const path of paths) assert.ok(footer.includes('href="' + path + '"'), "missing footer route " + path);
  assert.ok(footer.includes("© 2027 CleanExif · Private image processing in your browser"));
  assert.ok(footer.includes('<a href="/privacy-policy">Privacy</a>'));
  assert.ok(footer.includes('<a href="/terms">Terms</a>'));
  assert.ok(footer.includes('<a href="/disclaimer">Disclaimer</a>'));
});
