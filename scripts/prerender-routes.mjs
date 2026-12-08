import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const SITE_URL = "https://www.cleanexif.online";
export const routeMetadata = [
  { path: "how-it-works", title: "How CleanExif Works | Seven Image and Video Tools", description: "Learn how to use CleanExif's seven image and video tools, from selecting media to downloading your result." },
  { path: "tools-guide", title: "CleanExif Tool Guides & Security | Formats, Usage and Privacy", description: "Explore all seven CleanExif tools, their supported formats, step-by-step workflows, browser-based processing and security limitations." },
  { path: "privacy", title: "Your Privacy at CleanExif | Local Browser Processing", description: "Understand how CleanExif processes media locally, handles account and daily-credit checks, and uses third-party resources." },
  { path: "faq", title: "CleanExif FAQ | Tools, Formats, Credits and Privacy", description: "Find answers about CleanExif's Metadata Cleaner, Watermark Maker, GPS Remover, Privacy Scanner, EXIF Editor, Converter and Image Size Reducer." },
  { path: "plans", title: "CleanExif Pricing | Free, Pro and Business Plans", description: "Compare CleanExif Free, Pro and Business plans, including daily image credits, batch sizes and file limits." },
  { path: "payment", title: "Complete Your CleanExif Payment", description: "Choose a CleanExif paid plan, select an available local QR payment method and send payment proof for manual activation.", noindex: true },
  { path: "metadata-cleaner", title: "Image Metadata Cleaner | Remove EXIF | CleanExif", description: "Inspect readable GPS, camera and capture details, then create and verify a clean image copy privately in your browser." },
  { path: "converter", title: "Image & Video Converter | CleanExif", description: "Convert supported image and video formats locally in your browser. No media uploads to CleanExif." },
  { path: "image-size-reducer", title: "Image Size Reducer | Compress Images | CleanExif", description: "Compress images to a preset or custom file size, resize dimensions and download smaller copies privately in your browser." },
  { path: "watermark", title: "Free Online Image Watermark Maker | CleanExif", description: "Add repeating text watermarks to supported images in your browser. Keep your original photo unchanged." },
  { path: "gps-remover", title: "Remove GPS Location from Photos Online | CleanExif", description: "Inspect and remove common GPS and EXIF metadata from JPEG, PNG and WebP images locally in your browser." },
  { path: "privacy-scanner", title: "Image Privacy Scanner | Check EXIF & GPS | CleanExif", description: "Scan supported images for readable GPS, camera, author and capture details before sharing." },
  { path: "metadata-editor", title: "EXIF Metadata Editor for JPEG Images | CleanExif", description: "Edit supported JPEG description, author, copyright and capture-time fields and export a separate copy." },
  { path: "blog", title: "Photo Privacy and EXIF Metadata Guides | CleanExif Blog", description: "Read practical guides about EXIF data, photo metadata, GPS location privacy and safer image sharing." },
  { path: "blog/inspect-photo-metadata-online", title: "How to Inspect Photo Metadata Online | CleanExif", description: "Learn how to inspect readable EXIF, GPS, camera, date and image details in your browser before sharing photos." },
  { path: "blog/remove-exif-data-from-jpg-png-webp", title: "Remove EXIF Data from JPG, PNG & WebP | CleanExif", description: "Understand how to create a fresh image copy with common embedded metadata removed from supported formats." },
  { path: "blog/remove-gps-location-from-photos", title: "How to Remove GPS Location from Photos | CleanExif", description: "Learn where GPS location tags appear in photos and how to create a cleaner copy before sharing." },
  { path: "blog/add-watermark-to-photos-online", title: "How to Add a Watermark to Photos Online | CleanExif", description: "Follow a practical guide to adding repeating text watermarks to images in your browser." },
  { path: "blog/cleanexif-image-privacy-workflow", title: "A Simple Photo Privacy Workflow | CleanExif", description: "Follow an inspect, clean, verify and download workflow for safer image sharing with CleanExif." },
  { path: "blog/does-instagram-remove-exif-data", title: "Does Instagram Remove EXIF Data from Photos? | CleanExif", description: "Learn how social platforms may process photo metadata and how to inspect a file before uploading." },
  { path: "blog/what-is-exif-data-in-photos", title: "What Is EXIF Data? A Guide to Photo Metadata | CleanExif", description: "Understand EXIF data, camera and GPS fields, where photo metadata is stored and how to inspect it." },
  { path: "blog/how-to-remove-location-data-from-iphone-photos", title: "Remove Location Data from iPhone Photos | CleanExif", description: "Check GPS metadata in iPhone photos and create a separate image copy before sharing." },
  { path: "blog/remove-photo-metadata-on-android", title: "Remove Photo Metadata on Android | CleanExif", description: "Learn Android photo location controls, their limits and how to verify a clean image copy before sharing." },
  { path: "blog/does-whatsapp-remove-photo-metadata", title: "Does WhatsApp Remove Photo Metadata? | CleanExif", description: "Understand how WhatsApp image sharing can affect photo metadata and why you should check the exact file you send." },
  { path: "blog/how-to-remove-photo-metadata-on-windows", title: "How to Remove Photo Metadata on Windows | CleanExif", description: "Compare Windows file properties with a broader image re-export workflow and verify the copy before sharing." },
  { path: "blog/photo-metadata-vs-exif-difference", title: "Photo Metadata vs EXIF: What Is the Difference? | CleanExif", description: "Learn how EXIF fits into the wider set of information an image file may contain, including IPTC and XMP." },
  { path: "blog/how-to-scan-photo-metadata-for-privacy", title: "How to Scan Photo Metadata for Privacy Before Sharing | CleanExif", description: "Learn how to review readable GPS, camera, date and author fields with an image privacy scanner before sharing a photo." },
  { path: "blog/how-to-edit-exif-metadata-in-jpeg", title: "How to Edit EXIF Metadata in a JPEG Photo | CleanExif", description: "A practical guide to changing supported JPEG description, author, copyright and capture-time fields while keeping the original image." },
  { path: "blog/convert-jpg-png-webp-image-formats-online", title: "How to Convert JPG, PNG and WebP Images Online | CleanExif", description: "Understand the differences between JPG, PNG and WebP and choose an output format for websites, sharing and image workflows." },
  { path: "blog/reduce-image-file-size-online", title: "How to Reduce Image File Size Online Without Guesswork | CleanExif", description: "Learn how image dimensions, format and compression quality affect file size, then create a smaller copy with CleanExif." },
  { path: "privacy-policy", title: "Privacy Policy | CleanExif", description: "Understand how CleanExif processes media locally and manages account details, subscription history and daily usage data." },
  { path: "terms", title: "Terms of Service | CleanExif", description: "Review the terms for CleanExif free and optional paid plans, account use and media-processing limits." },
  { path: "disclaimer", title: "Disclaimer | CleanExif", description: "Understand CleanExif metadata-removal limitations and why sensitive files should be independently verified." },
  { path: "cookie-policy", title: "Cookie Policy | CleanExif", description: "Learn how CleanExif uses browser storage for account sessions, temporary files and third-party resources." },
  { path: "demo", title: "Interactive Photo Privacy Demo | CleanExif", description: "Explore a synthetic demonstration of how photo metadata can be inspected and removed.", noindex: true },
  { path: "account", title: "Your CleanExif Account", description: "Sign in to manage your CleanExif account, plan access and profile settings.", noindex: true },
  { path: "login", title: "Sign In to CleanExif", description: "Sign in to CleanExif to manage your account, plan access and daily image credits.", noindex: true },
  { path: "signup", title: "Create a CleanExif Account", description: "Create a CleanExif account to manage your plan and daily image credits.", noindex: true },
  { path: "admin", title: "CleanExif Admin", description: "Private CleanExif administration area.", noindex: true },
];

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

const routeFaqs = {
  faq: [
    ["What is CleanExif?", "CleanExif is a browser-based media privacy workspace with seven working tools: Metadata Cleaner, Watermark Maker, GPS Location Remover, Image Privacy Scanner, EXIF Metadata Editor, Image & Video Converter and Image Size Reducer."],
    ["Do I need an account?", "You can explore the site and plan information without paying. Sign in is required for account-based daily credit checks and actions that consume credits."],
    ["Are the tools free?", "A Free plan is available with a daily allowance. Pro and Business increase the available daily credits and file or batch limits. Each tool has its own separate daily counter."],
    ["When do daily credits reset?", "Daily allowances reset at midnight Pakistan time. Unused daily credits do not roll over to the next day."],
    ["Are my selected images and videos uploaded?", "Media processing runs locally in your browser. Selected media files and generated copies are not uploaded to CleanExif application servers."]
  ],
  "gps-remover": [
    ["Does every photo contain GPS location?", "No. GPS data is only present when the device or app records it and keeps it in the image file. The tool shows readable GPS fields when the parser finds them."],
    ["Does this remove only GPS data?", "The export re-encodes image pixels and removes common embedded metadata. Other metadata may be removed too."],
    ["Will your original photo be changed?", "No. CleanExif creates a separate output file; your selected original remains unchanged."]
  ]
};

function buildRouteStructuredData(route, canonical, siteUrl) {
  const websiteId = siteUrl + "/#website";
  const breadcrumbId = canonical + "#breadcrumb";
  const graph = [
    {
      "@type": "WebSite",
      "@id": websiteId,
      "name": "CleanExif",
      "url": siteUrl
    },
    {
      "@type": "WebPage",
      "@id": canonical + "#webpage",
      "url": canonical,
      "name": route.title,
      "description": route.description,
      "isPartOf": { "@id": websiteId },
      "breadcrumb": { "@id": breadcrumbId }
    },
    {
      "@type": "BreadcrumbList",
      "@id": breadcrumbId,
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": siteUrl + "/" },
        { "@type": "ListItem", "position": 2, "name": route.title, "item": canonical }
      ]
    }
  ];
  const faqs = routeFaqs[route.path];
  if (faqs) {
    graph.push({
      "@type": "FAQPage",
      "mainEntity": faqs.map(([question, answer]) => ({
        "@type": "Question",
        "name": question,
        "acceptedAnswer": { "@type": "Answer", "text": answer }
      }))
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

function upsertMeta(html, attribute, key, value) {
  const expression = new RegExp("<meta\\s+" + attribute + "=\"" + key + "\"[^>]*>", "i");
  const element = '<meta ' + attribute + '="' + key + '" content="' + escapeHtml(value) + '" />';
  if (expression.test(html)) return html.replace(expression, element);
  return html.replace("</head>", "  " + element + "\n</head>");
}
export function renderRouteHtml(template, route, siteUrl = SITE_URL) {
  const canonical = siteUrl + "/" + route.path;
  const robots = route.noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large";
  let html = template.replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi, "");
  const titleTag = "<title>" + escapeHtml(route.title) + "</title>";
  const titleStart = html.indexOf("<title>");
  const titleEnd = html.indexOf("</title>", titleStart);
  if (titleStart >= 0 && titleEnd >= 0) {
    html = html.slice(0, titleStart) + titleTag + html.slice(titleEnd + 8);
  } else {
    html = html.replace("</head>", "  " + titleTag + "\n</head>");
  }
  html = upsertMeta(html, "name", "description", route.description);
  html = upsertMeta(html, "name", "robots", robots);
  html = upsertMeta(html, "property", "og:type", route.path.startsWith("blog/") ? "article" : "website");
  html = upsertMeta(html, "property", "og:site_name", "CleanExif");
  html = upsertMeta(html, "property", "og:title", route.title);
  html = upsertMeta(html, "property", "og:description", route.description);
  html = upsertMeta(html, "property", "og:url", canonical);
  html = upsertMeta(html, "name", "twitter:title", route.title);
  html = upsertMeta(html, "name", "twitter:description", route.description);
  const canonicalTag = '<link rel="canonical" href="' + escapeHtml(canonical) + '" />';
  const canonicalStart = html.indexOf('<link rel="canonical"');
  const canonicalEnd = canonicalStart >= 0 ? html.indexOf(">", canonicalStart) : -1;
  if (canonicalStart >= 0 && canonicalEnd >= 0) {
    html = html.slice(0, canonicalStart) + canonicalTag + html.slice(canonicalEnd + 1);
  } else {
    html = html.replace("</head>", "  " + canonicalTag + "\n</head>");
  }
  if (!route.noindex) {
    const structuredData = JSON.stringify(buildRouteStructuredData(route, canonical, siteUrl));
    html = html.replace("</head>", '  <script type="application/ld+json">' + structuredData + "</script>\n</head>");
  }
  return html;
}
export async function prerenderRoutes(outDir = path.resolve("dist")) {
  const template = await readFile(path.join(outDir, "index.html"), "utf8");
  for (const route of routeMetadata) {
    const targetDir = path.join(outDir, route.path);
    await mkdir(targetDir, { recursive: true });
    await writeFile(path.join(targetDir, "index.html"), renderRouteHtml(template, route), "utf8");
  }
  return routeMetadata.length;
}
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath && pathToFileURL(invokedPath).href === import.meta.url) {
  const count = await prerenderRoutes();
  console.log("Generated route-specific HTML metadata for " + count + " CleanExif routes.");
}
