import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("desktop header opens categories only on click and keeps all seven original tool routes", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  const css = await read("../src/premium-home.css");
  const groups = ["Privacy & Metadata", "Convert & Optimize", "Edit & Enhance"];
  for (const group of groups) assert.ok(chrome.includes('title: "' + group + '"'));
  const toolPaths = ["/metadata-cleaner", "/watermark", "/gps-remover", "/privacy-scanner", "/metadata-editor", "/converter", "/image-size-reducer"];
  for (const path of toolPaths) assert.ok(chrome.includes('href: "' + path + '"'));
  for (const label of ["Home", "Categories", "Pricing", "How It Works", "Blog", "FAQ", "Login", "Get Started"]) assert.ok(chrome.includes(label));
  assert.ok(chrome.includes('onClick={()=>setCategoriesOpen(open=>!open)}'));
  assert.doesNotMatch(chrome, /onMouseEnter|onMouseLeave|onFocus=\{\(\)=>setCategoriesOpen\(true\)\}/);
  assert.ok(chrome.includes('aria-label="CleanExif tool categories"'));
  assert.ok(chrome.includes('href="/tools-guide"'));
  assert.doesNotMatch(chrome, /More Tools|Browse all seven tools|ce-more-apps/);
  assert.ok(css.includes(".ce-categories-menu"));
  assert.ok(css.includes("grid-template-columns:repeat(3,minmax(0,1fr)) !important;"));
  assert.ok(css.includes(".ce-categories-wrap.is-open"));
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


test("mobile bottom navigation replaces the slide-out menu with five CleanExif shortcuts", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  const css = await read("../src/reference-ui.css");
  for (const path of ['href="/"', 'href="/metadata-cleaner"', 'href="/converter"']) assert.ok(chrome.includes(path));
  for (const label of ["Home", "Metadata", "Converter"]) assert.ok(chrome.includes('"' + label + '"' ));
  assert.ok(chrome.includes('ce-bottom-nav-label">Categories</span>'));
  assert.ok(chrome.includes('ce-bottom-nav-label">Profile</span>'));
  assert.ok(chrome.includes('className="ce-bottom-nav"'));
  assert.ok(chrome.includes('ce-bottom-nav-categories'));
  assert.ok(chrome.includes('aria-label="Open categories"'));
  assert.ok(chrome.includes('aria-label="Mobile navigation"'));
  assert.ok(chrome.indexOf('<nav className="ce-bottom-nav"') > chrome.indexOf("</header>"));
  assert.ok(chrome.includes('<AccountMenu email={email} mobileDock/>'));
  assert.ok(chrome.includes('<AccountMenu email={email} mobileDock/>'));
  assert.doesNotMatch(chrome, /ce-mobile-launcher|ce-mobile-rail|ce-nav-backdrop/);
  assert.ok(css.includes(".ce-bottom-nav {"));
  assert.ok(css.includes("grid-template-columns:repeat(5,minmax(0,1fr))"));
  assert.ok(css.includes("position:fixed !important"));
  assert.ok(css.includes("padding-bottom:calc(86px + env(safe-area-inset-bottom))"));
  assert.ok(css.includes(".ce-bottom-nav-item.is-active .ce-bottom-nav-icon"));
});







test("mobile slide-out drawer and hamburger are removed while desktop navigation remains", async () => {
  const chrome = await read("../src/SiteChrome.tsx");
  const css = await read("../src/reference-ui.css");
  assert.doesNotMatch(chrome, /ce-mobile-launcher|ce-mobile-rail|ce-nav-backdrop/);
  assert.ok(chrome.includes('aria-label="Main navigation"'));
  assert.ok(chrome.includes('aria-label="Mobile navigation"'));
  for (const link of ['href="/how-it-works">How It Works</a>', 'href="/plans">Pricing</a>', 'href="/blog">Blog</a>', 'href="/faq">FAQ</a>']) assert.ok(chrome.includes(link));
  assert.ok(css.includes(".reference-header .ce-nav-links,"));
  assert.ok(css.includes("display:none !important"));
  assert.ok(css.includes("@media (min-width:851px)"));
});

test("mobile bottom-nav profile popover is portaled above the bottom bar", async () => {
  const menu = await read("../src/AccountMenu.tsx");
  const chrome = await read("../src/SiteChrome.tsx");
  const css = await read("../src/account.css");
  for (const label of ["Profile", "Subscription", "Settings", "Sign out"]) assert.ok(menu.includes("> " + label + "</a>") || menu.includes("> " + label + "</button>") || menu.includes(" " + label + "</a>") || menu.includes(" " + label + "</button>"));
  assert.ok(menu.includes("createPortal(popover, document.body)"));
  assert.ok(menu.includes('!target.closest(".account-popover")'));
  assert.ok(chrome.includes('<AccountMenu email={email} mobileDock/>'));
  assert.ok(menu.includes("account-popover-mobile-dock"));
  assert.ok(css.includes(".account-popover-mobile-dock {"));
  assert.ok(css.includes("bottom: calc(88px + env(safe-area-inset-bottom)) !important"));
  assert.ok(css.includes("right: 12px !important"));
  assert.ok(css.includes("max-height: calc(100dvh - 92px)"));
});
