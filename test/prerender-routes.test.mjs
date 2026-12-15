import test from "node:test";
import assert from "node:assert/strict";
import { renderRouteHtml, routeMetadata, SITE_URL } from "../scripts/prerender-routes.mjs";
const template = '<!doctype html><html><head>' +
  '<title>CleanExif Home</title>' +
  '<meta name="description" content="Homepage description" />' +
  '<meta name="robots" content="index, follow" />' +
  '<meta property="og:title" content="CleanExif Home" />' +
  '<meta property="og:description" content="Homepage description" />' +
  '<meta property="og:url" content="' + SITE_URL + '/" />' +
  '<meta name="twitter:title" content="CleanExif Home" />' +
  '<meta name="twitter:description" content="Homepage description" />' +
  '<link rel="canonical" href="' + SITE_URL + '/" />' +
  '<script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Old homepage schema"}</script>' +
  '<script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"name":"Old homepage FAQ question"}]}</script>' +
  '</head><body><div id="root"></div></body></html>';
test("public plans route gets its own title, description and canonical", () => {
  const route = routeMetadata.find((item) => item.path === "plans");
  const html = renderRouteHtml(template, route);
  assert.ok(html.includes("<title>CleanExif Pricing | Free, Pro and Business Plans</title>"));
  assert.ok(html.includes('rel="canonical" href="' + SITE_URL + '/plans"'));
  assert.ok(html.includes('content="index, follow, max-image-preview:large"'));
  assert.ok(html.includes("Compare CleanExif Free, Pro and Business plans"));
  assert.match(html, /<div id="root"><main class="container ce-prerender-content">/);
  assert.match(html, /<h1>CleanExif Pricing \| Free, Pro and Business Plans<\/h1>/);
  assert.match(html, /Daily credits are separate for each tool/);
  assert.match(html, /Frequently asked questions/);
});
test("private admin route is explicitly noindex", () => {
  const route = routeMetadata.find((item) => item.path === "admin");
  const html = renderRouteHtml(template, route);
  assert.ok(html.includes("<title>CleanExif Admin</title>"));
  assert.ok(html.includes('name="robots" content="noindex, nofollow"'));
  assert.ok(html.includes('rel="canonical" href="' + SITE_URL + '/admin"'));
  assert.doesNotMatch(html, /application\/ld\+json/);
});

function readRouteGraph(html) {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, "route-specific JSON-LD should be present");
  return JSON.parse(match[1])["@graph"];
}
test("public route prerenders replace inherited homepage schemas with route-specific structured data", () => {
  const gpsRoute = routeMetadata.find((item) => item.path === "gps-remover");
  const gpsHtml = renderRouteHtml(template, gpsRoute);
  const gpsGraph = readRouteGraph(gpsHtml);
  const gpsTypes = gpsGraph.map((item) => item["@type"]);
  assert.ok(gpsTypes.includes("WebPage"));
  assert.ok(gpsTypes.includes("BreadcrumbList"));
  assert.ok(gpsTypes.includes("FAQPage"));
  assert.doesNotMatch(gpsHtml, /Old homepage schema|Old homepage FAQ question|SoftwareApplication/);
  const gpsFaq = gpsGraph.find((item) => item["@type"] === "FAQPage");
  assert.equal(gpsFaq.mainEntity.length, 3);
  assert.equal(gpsFaq.mainEntity[0].name, "Does every photo contain GPS location?");

  const faqRoute = routeMetadata.find((item) => item.path === "faq");
  const faqGraph = readRouteGraph(renderRouteHtml(template, faqRoute));
  const faqSchema = faqGraph.find((item) => item["@type"] === "FAQPage");
  assert.equal(faqSchema.mainEntity.length, 5);
  assert.equal(faqSchema.mainEntity[0].name, "What is CleanExif?");
  assert.ok(faqSchema.mainEntity.some((item) => item.name === "Are my selected images and videos uploaded?"));
});

test("blog articles receive article Open Graph metadata", () => {
  const route = routeMetadata.find((item) => item.path === "blog/inspect-photo-metadata-online");
  const html = renderRouteHtml(template, route);
  assert.ok(html.includes('property="og:type" content="article"'));
  assert.ok(html.includes("How to Inspect Photo Metadata Online"));
});


test("Image Size Reducer has a dedicated SEO route", () => {
  const route = routeMetadata.find((item) => item.path === "image-size-reducer");
  assert.ok(route);
  assert.ok(route.title.includes("Image Size Reducer"));
  const html = renderRouteHtml(template, route);
  assert.ok(html.includes('rel="canonical" href="' + SITE_URL + '/image-size-reducer"'));
  assert.ok(html.includes("custom file size"));
});


test("Image Metadata Cleaner has its own dedicated SEO route", () => {
  const route = routeMetadata.find((item) => item.path === "metadata-cleaner");
  assert.ok(route);
  assert.ok(route.title.includes("Image Metadata Cleaner"));
  const html = renderRouteHtml(template, route);
  assert.ok(html.includes('rel="canonical" href="' + SITE_URL + '/metadata-cleaner"'));
  assert.ok(html.includes("Inspect readable GPS, camera and capture details"));
});


test("public sitemap includes every current SEO landing page and excludes noindex account routes", async () => {
  const sitemap = await (await import("node:fs/promises")).readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  for (const path of ["/", "/tools-guide", "/metadata-cleaner", "/image-size-reducer", "/converter", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/plans", "/blog"]) {
    assert.ok(sitemap.includes(SITE_URL + path + "</loc>"), "missing public sitemap route " + path);
  }
  for (const path of ["/payment", "/account", "/login", "/signup", "/admin", "/demo"]) {
    assert.ok(!sitemap.includes(SITE_URL + path + "</loc>"), "noindex route must not be in sitemap: " + path);
  }
  assert.doesNotMatch(sitemap, /#all-tools/);
});

test("tool-page navigation does not point at the removed homepage tool-card anchor", async () => {
  const privacyTools = await (await import("node:fs/promises")).readFile(new URL("../src/PrivacyTools.tsx", import.meta.url), "utf8");
  const reducer = await (await import("node:fs/promises")).readFile(new URL("../src/ImageSizeReducerPage.tsx", import.meta.url), "utf8");
  assert.ok(privacyTools.includes('href="/tools-guide"'));
  assert.ok(reducer.includes('href="/tools-guide"'));
  assert.doesNotMatch(privacyTools + reducer, /#all-tools/);
});

test("tool landing pages include crawlable HTML content without JavaScript", () => {
  for (const path of ["watermark", "privacy-scanner", "metadata-editor"]) {
    const route = routeMetadata.find((item) => item.path === path);
    assert.ok(route, "missing route metadata for " + path);
    const html = renderRouteHtml(template, route);
    assert.match(html, /<div id="root"><main class="container ce-prerender-content">/);
    assert.match(html, /<h1>/);
    assert.match(html, /<h2>/);
    assert.match(html, /<a href=/);
    assert.match(html, /Frequently asked questions/);
    assert.ok(html.includes("application/ld+json"));
    assert.ok(!html.includes('<div id="root"></div>'));
  }
});
