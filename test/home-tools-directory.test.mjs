import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("homepage shows all seven tools directly after the main hero", async () => {
  const app = await read("../src/App.tsx");
  const heroIndex = app.indexOf('<section className="hero-section">');
  const directoryIndex = app.indexOf('<section className="tool-directory-section section-pad" id="all-tools">');
  const workspaceIndex = app.indexOf('{items.length > 0 && <section className="tool-workspace"');
  assert.ok(heroIndex >= 0 && directoryIndex > heroIndex && workspaceIndex > directoryIndex);
  assert.ok(app.includes("<h2>Every tool you need to work with images</h2>"));
  const paths = ["/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer"];
  for (const path of paths) assert.ok(app.includes('href="' + path + '"'), "homepage card missing " + path);
  assert.equal((app.match(/className="tool-directory-card"/g) || []).length, 7);
  assert.equal((app.match(/className="tool-directory-link">Open Tool/g) || []).length, 7);
});

test("every homepage tool card opens a dedicated tool page", async () => {
  const app = await read("../src/App.tsx");
  const chrome = await read("../src/SiteChrome.tsx");
  assert.ok(app.includes('const isMetadataCleanerPage = legalPath === "metadata-cleaner"'));
  assert.ok(app.includes('if (legalPath !== "" && !isMetadataCleanerPage) return <NotFoundPage />;'));
  assert.ok(chrome.includes('label: "Image Metadata Cleaner"'));
  assert.ok(chrome.includes('title: "PRIVACY"'));
  assert.ok(chrome.includes('title: "OPTIMIZE"'));
  assert.ok(chrome.includes("ce-more-tools-label"));
  assert.ok(chrome.includes("<ChevronDown className=\"ce-more-apps-chevron\""));
});

test("home tool directory is hidden on the dedicated Metadata Cleaner page", async () => {
  const app = await read("../src/App.tsx");
  assert.ok(app.includes("{!isMetadataCleanerPage && ("));
  assert.ok(app.includes('<section className="tool-directory-section section-pad" id="all-tools">'));
});


test("tool cards use a consistent premium structure and brand-blue interaction classes", async () => {
  const app = await read("../src/App.tsx");
  const styles = await read("../src/home-tools.css");
  assert.equal((app.match(/className="tool-directory-card-top"/g) || []).length, 7);
  assert.equal((app.match(/className="tool-directory-art"/g) || []).length, 7);
  assert.equal((app.match(/className="tool-directory-footer"/g) || []).length, 7);
  assert.match(styles, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(styles, /\.tool-directory-card:hover/);
  assert.match(styles, /\.tool-directory-link svg/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});


test("all cards reset legacy staggered grid placement and avoid oversized empty tracks", async () => {
  const styles = await read("../src/home-tools.css");
  assert.match(styles, /\.tool-directory-card:nth-child\(4\),\s*\.tool-directory-card:nth-child\(5\),\s*\.tool-directory-card:nth-child\(6\),\s*\.tool-directory-card:nth-child\(7\)\s*\{[\s\S]*?grid-column:\s*auto;/);
  assert.match(styles, /\.tool-directory-card,\s*\.tool-directory-card:nth-child\(4\),\s*\.tool-directory-card:nth-child\(5\),\s*\.tool-directory-card:nth-child\(6\),\s*\.tool-directory-card:nth-child\(7\)\s*\{[\s\S]*?grid-column:\s*auto;[\s\S]*?grid-row:\s*auto;/);
  assert.doesNotMatch(styles, /min-height:\s*(?:258|266|224)px/);
  assert.match(styles, /min-height:\s*210px/);
  assert.match(styles, /min-height:\s*194px/);
  assert.match(styles, /grid-template-rows:\s*auto auto auto/);
  assert.doesNotMatch(styles, /grid-template-rows:\s*auto minmax\(0, 1fr\) auto/);
});


test("tool cards animate their entrance, floating illustrations and hover response", async () => {
  const styles = await read("../src/home-tools.css");
  assert.match(styles, /@keyframes tool-card-enter/);
  assert.match(styles, /@keyframes tool-directory-float/);
  assert.match(styles, /@keyframes tool-icon-breathe/);
  assert.match(styles, /@keyframes tool-mark-active/);
  assert.match(styles, /\.tool-directory-card:hover\s*\{[\s\S]*?rotateX/);
  assert.match(styles, /\.tool-directory-card:hover \.tool-directory-link svg/);
  assert.match(styles, /animation-delay:\s*calc\(var\(--card-order, 0\) \* 85ms\)/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});


test("homepage category chips filter the real seven CleanExif tools", async () => {
  const app = await read("../src/App.tsx");
  assert.match(app, /\["All","Privacy","Create","Edit","Convert","Optimize"\]/);
  assert.match(app, /aria-pressed=\{activeToolFilter===filter\}/);
  assert.equal((app.match(/data-category=/g) || []).length, 7);
  assert.match(app, /hidden=\{activeToolFilter!==/);
});

test("homepage supporting sections use CleanExif-only privacy, workflow and plan messaging", async () => {
  const app = await read("../src/App.tsx");
  assert.ok(app.includes("A simple workflow for every image task"));
  assert.ok(app.includes("Get more with CleanExif Pro and Business"));
  assert.ok(app.includes("Your media stays in your browser"));
  assert.ok(app.includes('href="/plans"'));
  assert.ok(app.includes('href="/privacy"'));
  assert.doesNotMatch(app, /iLoveIMG|iLovePDF|Google Drive|Dropbox|App Store|Facebook SSO/);
});
