import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const readBytes = (path) => readFileSync(new URL(path, import.meta.url));

test("all shared site headers use the new CleanExif logo asset", () => {
  const chrome = read("../src/SiteChrome.tsx");
  assert.match(chrome, /src="\/favicon\.ico\?v=2"/);
  assert.match(chrome, /brand-wordmark-accent/);
  assert.match(chrome, /© 2027 CleanExif/);
  assert.doesNotMatch(chrome, /cleanexif-logo-v2\.svg/);
});

test("new favicon and social preview use the production CleanExif domain", () => {
  const html = read("../index.html");
  const favicon = read("../public/favicon.svg");
  const browserIcon = readBytes("../public/favicon.ico");
  assert.match(html, /href="\/favicon\.ico\?v=2"/);
  assert.doesNotMatch(html, /cleanexif-favicon-192\.png/);
  assert.doesNotMatch(html, /rel="apple-touch-icon".*cleanexif-favicon-192/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.cleanexif\.online\/"/);
  assert.match(html, /property="og:url" content="https:\/\/www\.cleanexif\.online\/"/);
  assert.match(html, /property="og:image" content="https:\/\/www\.cleanexif\.online\/cleanexif-logo\.png"/);
  assert.match(html, /name="twitter:image" content="https:\/\/www\.cleanexif\.online\/cleanexif-logo\.png"/);
  assert.match(favicon, /viewBox="0 0 192 192"/);
  assert.match(favicon, /href="\/favicon\.ico\?v=2"/);
  assert.equal(browserIcon.subarray(0, 4).toString("hex"), "00000100");
});

test("logo asset is a valid PNG with a transparent channel", () => {
  const logo = readBytes("../public/cleanexif-logo.png");
  assert.equal(logo.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(logo.readUInt32BE(16), 480);
  assert.ok(logo.readUInt32BE(20) > 0);
  assert.ok(logo.includes(Buffer.from("tRNS")), "logo PNG should preserve transparent pixels");
});
