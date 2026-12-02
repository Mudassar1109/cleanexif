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
  assert.match(app, /<h2>Explore all CleanExif tools<\/h2>/);
  const paths = ["/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer"];
  for (const path of paths) assert.ok(app.includes('href="' + path + '"'), "homepage card missing " + path);
  assert.equal((app.match(/className="tool-directory-card"/g) || []).length, 7);
});

test("every homepage tool card opens a dedicated tool page", async () => {
  const app = await read("../src/App.tsx");
  const chrome = await read("../src/SiteChrome.tsx");
  assert.match(app, /const isMetadataCleanerPage = legalPath === "metadata-cleaner"/);
  assert.match(app, /if \(legalPath !== "" && !isMetadataCleanerPage\) return <NotFoundPage \/>/);
  assert.match(chrome, /label: "Image Metadata Cleaner"[^\n]*href: "\/metadata-cleaner"/);
  assert.match(chrome, /> More Tools </);
});

test("home tool directory is hidden on the dedicated Metadata Cleaner page", async () => {
  const app = await read("../src/App.tsx");
  assert.match(app, /!isMetadataCleanerPage && \([\s\S]*?tool-directory-section/);
});
