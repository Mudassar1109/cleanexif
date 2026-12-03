import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("reference-inspired navigation groups all seven existing tools without adding external products", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  const groups = ["PRIVACY", "CREATE", "MODIFY", "CONVERT", "OPTIMIZE"];
  for (const group of groups) assert.ok(chrome.includes('title: "' + group + '"'));
  const toolPaths = ["/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer"];
  for (const path of toolPaths) assert.ok(chrome.includes('href: "' + path + '"'));
  assert.ok(chrome.includes("Browse all seven tools"));
  assert.doesNotMatch(chrome, /iLoveIMG|iLovePDF|Dropbox|Google Drive|Facebook|App Store/);
});

test("footer uses CleanExif product, tool, resource and legal sections", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  for (const label of ["PRODUCT", "TOOLS", "RESOURCES", "LEGAL"]) assert.ok(chrome.includes("<h3>" + label + "</h3>"));
  assert.ok(chrome.includes("Private image processing in your browser"));
  assert.doesNotMatch(chrome, /iLoveIMG|iLovePDF|Google Play|App Store|Microsoft Store/);
});

test("shared visual system includes reference navigation, compact tool cards, account, plans and footer layouts", async () => {
  const css = await read("../src/reference-ui.css");
  for (const selector of [".reference-header", ".reference-mega-menu", ".reference-footer", ".tool-category-filters", ".reference-workflow-section", ".reference-premium-card", ".reference-trust-grid", ".account-auth-layout", ".account-dashboard", ".pricing-card", ".info-faq-item"]) {
    assert.ok(css.includes(selector), "missing visual system selector " + selector);
  }
  assert.match(css, /#f5f5fa/);
  assert.match(css, /#4d8df5/);
  assert.match(css, /prefers-reduced-motion/);
});

test("account daily usage includes the Image Size Reducer as a separate tool", async () => {
  const account = await read("../src/AccountPage.tsx");
  assert.ok(account.includes('usePlanAccess("compressor")'));
  assert.ok(account.includes('label: "Image Size Reducer"'));
  assert.ok(account.includes("compressor.dailyUsage"));
});


test("all seven dedicated tool routes use the shared CleanExif tool-page theme", async () => {
  const app = await read("../src/App.tsx");
  const css = await read("../src/tool-pages-theme.css");
  const entry = await read("../src/main.tsx");
  assert.match(app, /metadata-cleaner-page/);
  for (const selector of [".wm-page", ".privacy-tools-page", ".converter-page", ".size-reducer-page", ".metadata-cleaner-page"]) {
    assert.ok(css.includes(selector), "missing theme scope " + selector);
  }
  for (const selector of [".wm-editor", ".privacy-tool-card", ".converter-upload-card", ".size-reducer-settings", ".privacy-tool-results", ".wm-preview-panel"]) {
    assert.ok(css.includes(selector), "missing shared tool layout " + selector);
  }
  assert.match(css, /--tool-page-bg:\s*#f5f5fa/);
  assert.match(css, /--tool-page-blue:\s*#4d8df5/);
  assert.ok(css.includes(".converter-page .converter-hero"), "converter rules must outrank lazy-loaded page CSS");
  assert.ok(css.includes(".size-reducer-page .size-reducer-heading"), "reducer rules must outrank lazy-loaded page CSS");
  assert.match(css, /@media \(max-width: 680px\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(entry, /import "\.\/tool-pages-theme\.css"/);
  assert.match(app, /legalPath === "watermark"/);
  assert.match(app, /legalPath === "converter"/);
  assert.match(app, /legalPath === "image-size-reducer"/);
  assert.match(app, /legalPath === "gps-remover"/);
  assert.match(app, /legalPath === "privacy-scanner"/);
  assert.match(app, /legalPath === "metadata-editor"/);
});


test("mobile navigation uses a logo header, left icon rail, right-side drawer and bottom profile", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  const css = await read("../src/reference-ui.css");
  const navStart = chrome.indexOf('<nav ref={navRef}');
  const navEnd = chrome.indexOf('</nav>', navStart);
  const railStart = chrome.indexOf('<aside ref={railRef} className="ce-mobile-rail"');
  const railEnd = chrome.indexOf('</aside>', railStart);
  assert.ok(navStart > 0 && navEnd > navStart);
  assert.ok(railStart > navEnd && railEnd > railStart);
  assert.ok(chrome.includes('className="ce-rail-toggle"'));
  assert.ok(chrome.includes("ce-rail-more"));
  assert.ok(chrome.includes('className="ce-rail-profile"'));
  assert.ok(chrome.includes('<AccountMenu email={email}/>'));
  assert.ok(chrome.includes('aria-label="Quick navigation"'));
  assert.ok(css.includes(".reference-header .ce-mobile-rail"));
  assert.ok(css.includes(".reference-header .ce-rail-profile .account-avatar-trigger"));
  assert.ok(css.includes("border-radius:50% !important"));
  assert.ok(css.includes(".reference-header .ce-nav-links {"));
  assert.ok(css.includes("left:64px"));
  assert.ok(css.includes("body {\n    padding-left:64px;"));
  assert.ok(css.includes("background:#fff"));
  assert.ok(!css.includes("ce-browser-dots"));
});


test("mobile rail account avatar and the nested user photo are perfectly circular", async () => {
  const css = await read("../src/reference-ui.css");
  assert.match(css, /\.ce-rail-profile \.account-avatar-trigger[\s\S]*?border-radius:50% !important/);
  assert.match(css, /\.ce-rail-profile \.account-avatar-trigger > img,[\s\S]*?border-radius:50% !important/);
  assert.match(css, /aspect-ratio:1 \/ 1/);
  assert.match(css, /overflow:hidden/);
});


test("desktop hides the mobile rail and launcher so icons never overflow beside the header", async () => {
  const css = await read("../src/reference-ui.css");
  assert.match(css, /\.reference-header \.ce-mobile-rail,[\s\S]*?\.reference-header \.ce-mobile-launcher\s*\{\s*display:none !important/);
  assert.match(css, /@media \(min-width:851px\)[\s\S]*?\.reference-header \.ce-mobile-rail,[\s\S]*?display:none !important/);
  assert.match(css, /\.site-header\.reference-header\s*\{\s*width:100% !important/);
});

test("mobile main menu and rail stay hidden until the hamburger launcher is clicked", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  const css = await read("../src/reference-ui.css");
  assert.ok(chrome.includes('className="ce-mobile-launcher"'));
  assert.match(chrome, /className=\{"ce-mobile-rail"\+\(open\?" is-open":""\)\}/);
  assert.match(css, /\.reference-header \.ce-mobile-rail\s*\{[\s\S]*?visibility:hidden !important[\s\S]*?transform:translateX\(-105%\)/);
  assert.match(css, /\.reference-header \.ce-mobile-rail\.is-open\s*\{[\s\S]*?visibility:visible !important[\s\S]*?transform:translateX\(0\)/);
  assert.match(css, /\.reference-header \.ce-nav-links\s*\{[\s\S]*?visibility:hidden !important[\s\S]*?pointer-events:none !important/);
});

test("profile popover displays profile, subscription, settings and sign-out actions beside the bottom avatar", async () => {
  const menu = await read("../src/AccountMenu.tsx");
  const css = await read("../src/reference-ui.css");
  for (const label of ["Profile", "Subscription", "Settings", "Sign out"]) assert.ok(menu.includes("> " + label + "</a>") || menu.includes("> " + label + "</button>") || menu.includes(" " + label + "</a>") || menu.includes(" " + label + "</button>"));
  assert.match(css, /\.ce-rail-profile \.account-popover\s*\{[\s\S]*?display:grid !important[\s\S]*?max-height:calc\(100dvh - 92px\)/);
  assert.match(css, /\.ce-rail-profile \.account-popover > a,[\s\S]*?\.ce-rail-profile \.account-popover > button\s*\{[\s\S]*?display:flex !important/);
});
