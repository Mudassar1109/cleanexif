import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("homepage keeps the animated hero and tool guides without the organic tool-card section", async () => {
  const app = await read("../src/App.tsx");
  const home = await read("../src/HomeShowcase.tsx");
  const css = await read("../src/premium-home.css");
  assert.ok(app.includes("ce-announcement-bar"));
  assert.ok(app.includes("<HomeShowcase />"));
  assert.doesNotMatch(home, /ce-shape-tools-section|ce-shape-tool-card|id="all-tools"/);
  assert.doesNotMatch(css, /ce-shape-tools-section|ce-shape-tool-card/);
  assert.ok(home.includes("ce-tool-guide-banner"));
  assert.ok(home.includes("ce-featured-tools-section"));
  assert.ok(css.includes("@keyframes ce-upload-scan"));
  assert.ok(css.includes("@keyframes ce-hero-visual-float"));
});

test("all seven tools remain accessible through navigation and the footer", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  const home = await read("../src/HomeShowcase.tsx");
  const paths = ["/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer"];
  for (const path of paths) assert.ok(chrome.includes('href: "' + path + '"'), "missing category route " + path);
  for (const name of ["Metadata Cleaner", "Watermark Maker", "GPS Location Remover", "Privacy Scanner", "EXIF Editor", "Converter", "Image Size Reducer"]) {
    assert.ok(chrome.includes(name), "missing tool navigation label " + name);
  }
  assert.ok(chrome.includes('href="/tools-guide"'));
  assert.doesNotMatch(home, /ShapeToolCard|ce-shape-tool-card/);
});

test("homepage links the tool guide banner to the separate tool guide", async () => {
  const home = await read("../src/HomeShowcase.tsx");
  const css = await read("../src/premium-home.css");
  assert.ok(home.includes('href="/tools-guide"'));
  assert.ok(home.includes('className="ce-guide-banner-icons"'));
  assert.match(home, /aria-hidden="true"/);
  assert.ok(home.includes("Show details"));
  assert.ok(css.includes(".ce-tool-guide-banner"));
});

test("each featured workflow is a single full-width linked banner image with no external split-copy block", async () => {
  const home = await read("../src/HomeShowcase.tsx");
  const bannerCss = await read("../src/home-feature-banners.css");
  const files = [
    ["metadata", "/metadata-cleaner", "/homepage-banners/homepage-metadata.svg"],
    ["converter", "/converter", "/homepage-banners/homepage-converter.svg"],
    ["reducer", "/image-size-reducer", "/homepage-banners/homepage-reducer.svg"]
  ];
  for (const [id, href, banner] of files) {
    assert.ok(home.includes('id:"' + id + '"'), "missing featured workflow " + id);
    assert.ok(home.includes('href:"' + href + '"'), "missing featured route " + href);
    assert.ok(home.includes('banner:"' + banner + '"'), "missing banner asset " + banner);
  }
  assert.ok(home.includes('className="ce-featured-tools-list ce-featured-banners"'));
  assert.ok(home.includes("src={item.banner}"));
  assert.ok(home.includes("<img"));
  assert.doesNotMatch(home, /ce-feature-mobile-copy|ce-feature-mobile-cta|mobileFrom|mobileTo|ce-feature-banner-mobile-art/);
  assert.ok(bannerCss.includes(".ce-feature-banner img"));
  assert.ok(bannerCss.includes("width:100%"));
  assert.ok(bannerCss.includes("@media (max-width:680px)"));
  assert.ok(bannerCss.includes(":focus-visible"));
  assert.ok(bannerCss.includes("aspect-ratio:16 / 9"));
  for (const path of [
    "../public/homepage-banners/homepage-metadata.svg",
    "../public/homepage-banners/homepage-converter.svg",
    "../public/homepage-banners/homepage-reducer.svg"
  ]) {
    const data = await readFile(new URL(path, import.meta.url));
    assert.ok(data.length > 500, "missing or empty banner asset " + path);
  }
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
  const paths = ["/", "/tools-guide", "/plans", "/how-it-works", "/faq", "/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer", "/privacy", "/blog", "/account?tab=help", "/payment", "/privacy-policy", "/terms", "/disclaimer", "/cookie-policy", "/tools-guide"];
  for (const path of paths) assert.ok(footer.includes('href="' + path + '"'), "missing footer route " + path);
  assert.ok(footer.includes("© 2027 CleanExif · Private image processing in your browser"));
  assert.ok(footer.includes('<a href="/privacy-policy">Privacy</a>'));
  assert.ok(footer.includes('<a href="/terms">Terms</a>'));
  assert.ok(footer.includes('<a href="/disclaimer">Disclaimer</a>'));
});
