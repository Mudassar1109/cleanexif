import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("public pages do not load AdSense scripts or render sponsor placements", () => {
  const html = read("../index.html");
  const app = read("../src/App.tsx");
  const admin = read("../src/AdminPage.tsx");
  // AdSense Auto ads are enabled through the site shell; custom sponsor placements remain disabled.
  assert.match(html, /name="google-adsense-account" content="ca-pub-/);
  assert.match(html, /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-/);
  assert.doesNotMatch(app, /SponsorAd|sponsor-ad|Google AdSense|adsbygoogle/);
  assert.doesNotMatch(admin, /SponsorAdsManager|cleanexif_sponsor_ads|Advertisements/);
  assert.equal(existsSync(new URL("../src/SponsorAd.tsx", import.meta.url)), false);
});

test("privacy and cookie policies disclose the active AdSense integration", () => {
  const app = read("../src/App.tsx");
  assert.match(app, /CleanExif may display advertising provided by Google AdSense/);
  assert.match(app, /Google and its advertising partners may use cookies or similar technologies/);
  assert.match(app, /The site may load Google AdSense to display advertisements/);
});

test("homepage omits duplicate trust and long education sections", () => {
  const app = read("../src/App.tsx");
  assert.doesNotMatch(app, /ce-trust-strip|metadata-education/);
  const infoPages = read("../src/InfoPages.tsx");
  const siteChrome = read("../src/SiteChrome.tsx");
  const html = read("../index.html");
  assert.doesNotMatch(app, /const faqs\s*=\s*\[/);
  assert.match(infoPages, /const FAQ_GROUPS = \[/);
  assert.match(siteChrome, /href="\/faq"/);
  assert.match(siteChrome, /href="\/how-it-works"/);
  assert.match(siteChrome, /href="\/privacy"/);
  assert.match(html, /"@type": "SoftwareApplication"/);
  assert.doesNotMatch(html, /"@type": "FAQPage"/);
});

test("mobile rules cover tool directory, pricing, account and admin layouts", () => {
  const responsive = read("../src/responsive.css");
  const plans = read("../src/plans.css");
  const account = read("../src/account.css");
  const admin = read("../src/admin.css");
  assert.match(responsive, /@media \(max-width: 780px\)/);
  assert.match(responsive, /\.tool-directory-grid\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(responsive, /\.admin-table-scroll\s*\{[\s\S]*?overflow-x: auto/);
  assert.match(responsive, /\.wm-editor/);
  assert.match(responsive, /\.privacy-tool-switch/);
  assert.match(responsive, /\.blog-content/);
  assert.match(plans, /@media \(max-width: 650px\)/);
  assert.match(plans, /\.plans-grid\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(account, /@media\(max-width:700px\)/);
  assert.match(admin, /@media \(max-width: 760px\)/);
});
