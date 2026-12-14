import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { pathToFileURL } from "node:url";

export const SITE_URL = "https://www.cleanexif.online";

let prerenderBlogArticles = [];

function extractArrayLiteral(source, declaration) {
  const declarationIndex = source.indexOf(declaration);
  if (declarationIndex < 0) throw new Error("Could not locate " + declaration);
  const start = source.indexOf("[", declarationIndex + declaration.length);
  if (start < 0) throw new Error("Could not locate blog article array");
  let depth = 0;
  let quote = "";
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (lineComment) { if (char === "\n") lineComment = false; continue; }
    if (blockComment) { if (char === "*" && next === "/") { blockComment = false; index += 1; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (char === "\\") { escaped = true; continue; }
      if (char === quote) quote = "";
      continue;
    }
    if (char === "/" && next === "/") { lineComment = true; index += 1; continue; }
    if (char === "/" && next === "*") { blockComment = true; index += 1; continue; }
    if (char === "'" || char === '"') { quote = char; continue; }
    if (char === "[") depth += 1;
    if (char === "]") {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  throw new Error("Unterminated blog article array in App.tsx");
}

async function loadBlogArticles() {
  const appSource = await readFile(path.resolve("src/App.tsx"), "utf8");
  const literal = extractArrayLiteral(appSource, "const blogArticles =");
  const articles = vm.runInNewContext("(" + literal + ")", Object.create(null), { timeout: 1000 });
  if (!Array.isArray(articles)) throw new Error("Blog article data did not parse as an array");
  return articles;
}

export const routeMetadata = [
  { path: "how-it-works", title: "How CleanExif Works | Eight Image and Video Tools", description: "Learn how to use CleanExif's eight image and video tools, from selecting media to downloading your result." },
  { path: "tools-guide", title: "CleanExif Tool Guides & Security | Formats, Usage and Privacy", description: "Explore all eight CleanExif tools, their supported formats, step-by-step workflows, browser-based processing and security limitations." },
  { path: "privacy", title: "Your Privacy at CleanExif | Local Browser Processing", description: "Understand how CleanExif processes media locally, handles account and daily-credit checks, and uses third-party resources." },
  { path: "faq", title: "CleanExif FAQ | Tools, Formats, Credits and Privacy", description: "Find answers about CleanExif's Metadata Cleaner, Watermark Maker, GPS Remover, Privacy Scanner, EXIF Editor, Converter and Image Size Reducer." },
  { path: "plans", title: "CleanExif Pricing | Free, Pro and Business Plans", description: "Compare CleanExif Free, Pro and Business plans, including daily image credits, batch sizes and file limits." },
  { path: "pricing", title: "CleanExif Pricing | Free, Pro and Business Plans", description: "Compare CleanExif Free, Pro and Business plans, including guest access, batch sizes and file limits." },
  { path: "payment", title: "Complete Your CleanExif Payment", description: "Choose a CleanExif paid plan, select an available local QR payment method and send payment proof for manual activation.", noindex: true },
  { path: "metadata-cleaner", title: "Image Metadata Cleaner | Remove EXIF | CleanExif", description: "Inspect readable GPS, camera and capture details, then create and verify a clean image copy privately in your browser." },
  { path: "converter", title: "Image & Video Converter Online | CleanExif", description: "Convert supported image and video files in your browser. Check available JPG, PNG, WebP, AVIF, MP4 and WebM options; no media uploads to CleanExif." },
  { path: "image-size-reducer", title: "Image Size Reducer | Compress Images to a Target Size Online | CleanExif", description: "Reduce image file size with a custom file size target, 100 KB to 1 MB presets and WebP, JPEG or PNG output. Browser-supported AVIF is also available." },
  { path: "image-resizer", title: "Resize Images Online | Change Image Dimensions in Pixels | CleanExif", description: "Resize images online by setting custom width and height in pixels. Keep aspect ratio, export WebP, JPEG or PNG, and process images privately in your browser." },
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
    ["What is CleanExif?", "CleanExif is a browser-based media privacy workspace with eight working tools: Metadata Cleaner, Watermark Maker, GPS Location Remover, Image Privacy Scanner, EXIF Metadata Editor, Image & Video Converter, Image Size Reducer and Image Resizer."],
    ["Do I need an account?", "You can explore the site and plan information without paying. Sign in is required for account-based daily credit checks and actions that consume credits."],
    ["Are the tools free?", "A Free plan is available with a daily allowance. Pro and Business increase the available daily credits and file or batch limits. Each tool category has its own daily counter. Image Resizer and Image Size Reducer share the Image Optimization allowance."],
    ["When do daily credits reset?", "Daily allowances reset at midnight Pakistan time. Unused daily credits do not roll over to the next day."],
    ["Are my selected images and videos uploaded?", "Media processing runs locally in your browser. Selected media files and generated copies are not uploaded to CleanExif application servers."]
  ],
  "metadata-cleaner": [
    ["Which image formats can I clean?", "The Metadata Cleaner supports JPEG/JPG, PNG and WebP images. Check the current file-size and batch limits shown in the tool."],
    ["Does CleanExif remove GPS and EXIF data?", "The tool re-encodes the image to create a fresh copy designed to omit common embedded EXIF, GPS, IPTC and XMP metadata. Some proprietary or non-standard data may not be recognized."],
    ["Will cleaning overwrite my original image?", "No. CleanExif creates a separate output file. Your selected original remains unchanged."],
    ["Does a clean verification result prove that no metadata remains?", "No. It means the parser did not find readable privacy-related fields in the exported copy. For sensitive files, verify the downloaded image with another reputable metadata reader."]
  ],
  "gps-remover": [
    ["Does every photo contain GPS location?", "No. GPS data is only present when the device or app records it and keeps it in the image file. The tool shows readable GPS fields when the parser finds them."],
    ["Does this remove only GPS data?", "The export re-encodes image pixels and removes common embedded metadata. Other metadata may be removed too."],
    ["Will your original photo be changed?", "No. CleanExif creates a separate output file; your selected original remains unchanged."]
  ],
  "converter": [
    ["Which image formats can I convert?", "The converter accepts common browser-readable formats such as JPG/JPEG, PNG, WebP, AVIF, GIF, SVG, HEIC/HEIF, BMP, ICO and APNG. Output options are JPG, PNG, WebP and AVIF when the browser supports AVIF encoding."],
    ["Can I convert videos to MP4 or WebM?", "The video selector offers MP4, MOV, WebM, MKV and OGV outputs when the required browser engine and encoder are available. A source file may still fail if its video or audio codec cannot be decoded."],
    ["Will animated GIF or APNG files stay animated?", "No. Animated GIF and APNG inputs are converted as a still first frame; animation is not preserved by the current image workflow."],
    ["Why is a format unavailable?", "Some formats are listed for reference but cannot currently be decoded or exported by the available browser engine. The selector disables unavailable options, and AVIF or WebM support can depend on the browser."],
    ["Are my files uploaded during conversion?", "No. Conversion runs on your device in the browser. Large video files may need several times their source size in temporary memory."]
  ],
  "image-resizer": [
    ["Can I resize an image to a custom width and height?", "Yes. Enter the output width and height in pixels. Keep aspect ratio enabled to fit the image inside those dimensions without stretching."],
    ["Which image formats can I export?", "Choose WebP, JPEG or PNG. The output is a new image copy; your original file is not overwritten."],
    ["Can I resize multiple images at once?", "Yes. Add a batch within the image count, per-file size and total batch limits shown for your current plan."],
    ["Are my images uploaded to CleanExif?", "No. Image decoding, resizing and export run locally in your browser. Selected image files are not uploaded to CleanExif application servers for processing."],
    ["Does resizing preserve the original aspect ratio?", "When Keep aspect ratio is enabled, the image is scaled proportionally to fit within the selected width and height. Disable it only if you intentionally want to stretch the image."]
  ],
  "image-size-reducer": [
    ["Can I compress an image to 100 KB?", "You can set 100 KB as a target. The browser will try to reach the requested size, but some images cannot meet every target without noticeable quality loss or smaller dimensions."],
    ["Which output formats are available?", "Choose WebP, JPEG or PNG. AVIF appears only when the current browser confirms that it can encode AVIF."],
    ["Does image compression reduce quality?", "JPEG, WebP and AVIF are lossy formats, so stronger compression can reduce detail. PNG is lossless, but its file size may remain larger; compare the preview before downloading."],
    ["Can I compress multiple images together?", "Yes. Add a batch within the image count and per-file limits shown for your plan. Download completed files individually or together in a ZIP."],
    ["Are my images uploaded?", "No. Image decoding, resizing and compression run in your browser. The original file is not overwritten; CleanExif creates a separate optimized copy."]
  ],
  watermark: [
    ["Which image formats are supported?", "The Watermark Maker supports JPEG, PNG and WebP images."],
    ["Can I watermark multiple images?", "Yes. Add supported images within your plan limits, preview them and export the processed files in a ZIP."],
    ["Can I remove a watermark after export?", "The watermark is drawn into the exported image pixels. Keep an untouched original if you may need an unwatermarked copy."]
  ],
  "privacy-scanner": [
    ["What information can the scanner find?", "It can report parser-readable GPS, camera, date, author, copyright and other metadata fields."],
    ["Does scanning change my image?", "No. The Privacy Scanner is read-only and does not edit or re-export the selected image."],
    ["Does an empty scan prove the image has no hidden data?", "No. An empty result only means the parser did not find readable fields in the categories it checks."]
  ],
  "metadata-editor": [
    ["Which formats does the EXIF Editor support?", "The editor currently supports JPEG and JPG images only."],
    ["Which EXIF fields can I edit?", "You can edit Description, Artist or Author, Copyright and Date & Time."],
    ["Will my original JPEG be overwritten?", "No. CleanExif creates a separate edited JPEG for download."]
  ]
};

const staticToolContent = {
  "gps-remover": {
    intro: "Check readable GPS location tags in JPEG, PNG and WebP photos, then create a separate image copy designed to remove common embedded location and metadata fields. Processing runs locally in your browser.",
    sections: [
      ["Why check GPS metadata?", "Some cameras and mobile apps can store latitude, longitude and related location details inside an image. GPS fields are not present in every photo; their availability depends on device settings, the camera app and any editing or sharing performed afterward."],
      ["Inspect location fields before export", "Choose a supported JPEG, PNG or WebP image and review the GPS values that the parser can read. If no coordinates appear, that only means the tool did not find readable GPS fields in the supported metadata it checks."],
      ["Create a separate copy without common GPS tags", "The export re-encodes the image and is designed to omit common embedded GPS, EXIF, IPTC and XMP metadata. Other metadata may also be removed. Your original file is not overwritten."],
      ["Verify the downloaded photo", "Review the exported copy with the available post-processing check. Parser checks are not a forensic guarantee for every proprietary or non-standard structure; use another reputable metadata reader when handling sensitive images."]
    ],
    links: [["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Privacy Scanner", "/privacy-scanner"], ["How to remove GPS location from photos", "/blog/remove-gps-location-from-photos"], ["All tool guides", "/tools-guide"]]
  },
  watermark: {
    intro: "Add a repeating text watermark to JPEG, PNG and WebP images before sharing or publishing them. Customize the watermark in the interactive editor, preview the result, and export a separate watermarked copy. Image processing happens locally in your browser.",
    sections: [
      ["Customize a visible text watermark", "Enter a name, brand or copyright notice, then adjust the text size, opacity, spacing, rotation and colour. The live preview helps you check placement before exporting."],
      ["Watermark one image or a batch", "Add supported images within the limits shown for your plan. Preview each image, apply the watermark and download individual results or a ZIP containing the processed batch."],
      ["Keep an original copy", "A watermark is drawn into the exported image pixels. It is not a metadata label and is not designed to be removed after export. Keep an untouched original if you may need an unwatermarked version."],
      ["Privacy and supported formats", "The editor accepts JPEG, PNG and WebP images. Files are processed in your browser; selected images are not uploaded to CleanExif application servers for watermarking."]
    ],
    links: [["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Size Reducer", "/image-size-reducer"],
    ["Image Resizer", "/image-resizer"], ["All tool guides", "/tools-guide"]]
  },
  "privacy-scanner": {
    intro: "Check an image for metadata that the browser's image parser can read before you share it. CleanExif's Image Privacy Scanner is read-only: it reports available GPS, camera, date, author and other metadata fields without changing the selected image.",
    sections: [
      ["What information can a privacy scan find?", "Depending on the source file, readable fields may include GPS coordinates, camera and device details, capture date and time, author, copyright and other EXIF, IPTC or XMP values. Not every image contains these fields."],
      ["How to scan an image", "Choose a JPEG, PNG or WebP image in the scanner. CleanExif reads supported metadata locally in your browser, groups the available fields and highlights findings that may reveal location, device or identity information. You can export a TXT report for review."],
      ["Understand an empty scan", "If no readable fields are found, that does not prove the file contains no metadata or hidden data. Parser support varies, and proprietary or non-standard structures may not be recognized. For sensitive files, verify the exported or original image with a separate reputable metadata reader."],
      ["Scanning does not remove metadata", "The scanner does not edit or re-export your image. If you decide to create a cleaner copy, use the Metadata Cleaner or GPS Remover, then inspect the resulting file again."]
    ],
    links: [["Metadata Cleaner", "/metadata-cleaner"], ["GPS Location Remover", "/gps-remover"], ["What is EXIF data?", "/blog/what-is-exif-data-in-photos"]]
  },
  "metadata-cleaner": {
    intro: "Inspect readable EXIF, GPS, camera, date and other image metadata, then create a separate clean copy of supported JPEG, PNG and WebP images. CleanExif processes selected image files locally in your browser.",
    sections: [
      ["Inspect before cleaning", "Review metadata that the parser can read, including location, camera, date and capture fields. Available fields depend on what the original image contains."],
      ["Create a separate clean copy", "CleanExif re-encodes image pixels and exports a new file designed to omit common embedded metadata. Your selected original is not overwritten."],
      ["Verify the exported image", "The tool checks for readable privacy-related metadata after export. Parser results are not a forensic guarantee for every proprietary or non-standard data structure."],
      ["Supported formats and privacy", "The metadata workflow accepts JPEG, PNG and WebP. Processing takes place in your browser; account and plan services are handled separately."]
    ],
    links: [["GPS Location Remover", "/gps-remover"], ["Image Privacy Scanner", "/privacy-scanner"], ["What is EXIF data?", "/blog/what-is-exif-data-in-photos"]]
  },
  "converter": {
    intro: "Convert supported image and video files into an available output format without sending the selected media to CleanExif. Choose image or video mode, review browser-supported formats, preview the result and download a separate converted copy.",
    sections: [
      ["Image format conversion", "The image workflow accepts common browser-readable formats including JPG/JPEG, PNG, WebP, AVIF, GIF, SVG, HEIC/HEIF, BMP, ICO and APNG. Available output formats are JPG, PNG, WebP and AVIF when the browser supports AVIF encoding. HEIC decoding depends on browser support; SVG is rasterized for image export."],
      ["Video format conversion", "The video workflow accepts common containers such as MP4, MOV, WebM, MKV, OGV, AVI, M4V, MPEG, 3GP, MTS, TS, M2TS, FLV, WMV, VOB and MXF. Output choices include MP4, MOV, WebM, MKV and OGV when the required browser engine and encoders are available. A container extension does not guarantee that every codec inside it can be decoded."],
      ["Animation, quality and compatibility", "Animated GIF and APNG inputs are converted as a still first frame; animation is not preserved. Conversion may change quality, transparency, file size or compatibility. Preview the output and test it in the destination app before deleting the source."],
      ["Local processing and device requirements", "Image conversion runs in your browser; video conversion uses a browser-based engine that may be loaded from a third-party content delivery network. Files are not uploaded to CleanExif application servers, but large videos can require several times their source size in temporary memory and may take longer on phones or lower-powered devices."]
    ],
    links: [["Image Size Reducer", "/image-size-reducer"], ["Metadata Cleaner", "/metadata-cleaner"], ["All tool guides", "/tools-guide"]]
  },
  "image-resizer": {
    intro: "Resize image dimensions online by entering a custom width and height in pixels. Keep the original proportions, choose WebP, JPEG or PNG output, and download a separate resized copy. Image processing runs locally in your browser.",
    sections: [
      ["Set custom pixel dimensions", "Enter the output width and height in pixels. Keep aspect ratio enabled to scale the image proportionally so it fits inside the selected dimensions without stretching. The tool validates output dimensions and limits large canvas exports."],
      ["Choose an image output format", "Export a resized copy as WebP, JPEG or PNG. JPEG does not support transparency, so transparent areas are placed on a white background. Quality settings apply to WebP and JPEG; PNG export is lossless."],
      ["Resize a batch of images", "Select multiple images and process them using the same target dimensions and output format. Your plan controls the maximum images per batch, per-image size and total batch size. Download results individually or together as a ZIP."],
      ["Browser processing and privacy", "Image decoding, resizing and export run locally in your browser. Selected media is not uploaded to CleanExif application servers for processing. Very large images may require substantial memory; the current canvas limit is 80 megapixels per output."]
    ],
    links: [["Image Size Reducer", "/image-size-reducer"], ["Image & Video Converter", "/converter"], ["Metadata Cleaner", "/metadata-cleaner"]]
  },
  "image-size-reducer": {
    intro: "Create smaller image copies for website uploads, online forms and documents. Set a preset or custom KB/MB target, choose a percentage reduction, select an output format and compare the result before downloading.",
    sections: [
      ["Choose a target size", "Use the 1 MB, 500 KB, 200 KB or 100 KB presets, enter a custom size in KB or MB, or choose a percentage reduction. The target is a maximum output size; the browser may need to reduce dimensions as well as quality to reach it."],
      ["Choose format and quality", "Export as WebP, JPEG or PNG. AVIF is offered only when browser encoding support is detected. Quality controls apply to lossy output formats; PNG is lossless, so its quality slider is disabled. WebP or JPEG may produce smaller files than PNG for photographic images."],
      ["Compare results and process batches", "The tool shows before-and-after previews and reports the resulting file size. Download individual images or export completed results as a ZIP. Batch and per-file limits are determined by your current plan."],
      ["Browser limits and privacy", "Image decoding, resizing and compression run locally in your browser. The current processing limit is 80 megapixels per image, and very large files may exceed available browser memory. A requested target cannot always be reached without visible quality loss or smaller dimensions. The original file is not overwritten."]
    ],
    links: [["Image & Video Converter", "/converter"], ["Watermark Maker", "/watermark"], ["Metadata Cleaner", "/metadata-cleaner"]]
  },
  "metadata-editor": {
    intro: "Edit selected EXIF fields in a JPEG image and export a separate edited copy. CleanExif's browser-based editor supports image description, artist or author, copyright and capture date and time, with an optional GPS-removal setting.",
    sections: [
      ["Which fields can you edit?", "The editor supports Description, Artist or Author, Copyright, and Date & Time. Capture date and time must use the EXIF format YYYY:MM:DD HH:MM:SS. These controls do not expose every camera-specific EXIF field."],
      ["JPEG files only", "Choose a JPEG or JPG image to begin. PNG and WebP editing are not supported by this workflow. The editor reads the supported values and lets you update the fields shown in the interface."],
      ["Optionally remove GPS tags", "When saving, you can enable the available GPS-removal option. Review the settings before exporting because removing location tags is separate from editing description, author, copyright or capture time."],
      ["Export and verify a separate copy", "CleanExif creates a new edited JPEG in your browser and does not overwrite the selected original. Keep the original as a backup and inspect the exported copy with another metadata reader if the values are important."]
    ],
    links: [["Image Privacy Scanner", "/privacy-scanner"], ["GPS Location Remover", "/gps-remover"], ["How to edit EXIF in JPEG", "/blog/how-to-edit-exif-metadata-in-jpeg"]]
  }
};

function renderStaticToolContent(route) {
  if (route.noindex) return "";
  if (route.path === "blog") {
    const articles = routeMetadata.filter(item => item.path.startsWith("blog/")).map(item =>
      '<li><a href="/' + escapeHtml(item.path) + '">' + escapeHtml(item.title.replace(/ \| CleanExif$/, "")) + '</a><p>' + escapeHtml(item.description) + '</p></li>'
    ).join("");
    return '<main class="container ce-prerender-content"><header><p>PHOTO PRIVACY EDUCATION</p><h1>Photo Privacy and EXIF Metadata Guides</h1><p>Practical explanations of image metadata, GPS privacy, image formats and safer photo sharing.</p></header><section><h2>Explore the guides</h2><ul>' + articles + '</ul></section></main>';
  }
  if (route.path.startsWith("blog/")) {
    const articleLinks = {
      "blog/inspect-photo-metadata-online": [["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Privacy Scanner", "/privacy-scanner"], ["EXIF Metadata Editor", "/metadata-editor"]],
      "blog/remove-exif-data-from-jpg-png-webp": [["Image Metadata Cleaner", "/metadata-cleaner"], ["GPS Location Remover", "/gps-remover"], ["Image Privacy Scanner", "/privacy-scanner"]],
      "blog/remove-gps-location-from-photos": [["GPS Location Remover", "/gps-remover"], ["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Privacy Scanner", "/privacy-scanner"]],
      "blog/add-watermark-to-photos-online": [["Watermark Maker", "/watermark"], ["Image Size Reducer", "/image-size-reducer"], ["Image & Video Converter", "/converter"]],
      "blog/cleanexif-image-privacy-workflow": [["Image Metadata Cleaner", "/metadata-cleaner"], ["GPS Location Remover", "/gps-remover"], ["Image Privacy Scanner", "/privacy-scanner"]],
      "blog/does-instagram-remove-exif-data": [["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Privacy Scanner", "/privacy-scanner"], ["Image & Video Converter", "/converter"]],
      "blog/what-is-exif-data-in-photos": [["Image Metadata Cleaner", "/metadata-cleaner"], ["GPS Location Remover", "/gps-remover"], ["Image Privacy Scanner", "/privacy-scanner"]],
      "blog/how-to-remove-location-data-from-iphone-photos": [["GPS Location Remover", "/gps-remover"], ["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Privacy Scanner", "/privacy-scanner"]],
      "blog/remove-photo-metadata-on-android": [["Image Metadata Cleaner", "/metadata-cleaner"], ["GPS Location Remover", "/gps-remover"], ["Image Privacy Scanner", "/privacy-scanner"]],
      "blog/does-whatsapp-remove-photo-metadata": [["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Privacy Scanner", "/privacy-scanner"], ["Image & Video Converter", "/converter"]],
      "blog/how-to-remove-photo-metadata-on-windows": [["Image Metadata Cleaner", "/metadata-cleaner"], ["Image Size Reducer", "/image-size-reducer"], ["Image & Video Converter", "/converter"]],
      "blog/photo-metadata-vs-exif-difference": [["Image Metadata Cleaner", "/metadata-cleaner"], ["EXIF Metadata Editor", "/metadata-editor"], ["Image Privacy Scanner", "/privacy-scanner"]],
      "blog/how-to-scan-photo-metadata-for-privacy": [["Image Privacy Scanner", "/privacy-scanner"], ["Image Metadata Cleaner", "/metadata-cleaner"], ["GPS Location Remover", "/gps-remover"]],
      "blog/how-to-edit-exif-metadata-in-jpeg": [["EXIF Metadata Editor", "/metadata-editor"], ["Image Privacy Scanner", "/privacy-scanner"], ["GPS Location Remover", "/gps-remover"]],
      "blog/convert-jpg-png-webp-image-formats-online": [["Image & Video Converter", "/converter"], ["Image Size Reducer", "/image-size-reducer"], ["Metadata Cleaner", "/metadata-cleaner"]],
      "blog/reduce-image-file-size-online": [["Image Size Reducer", "/image-size-reducer"], ["Image & Video Converter", "/converter"], ["Watermark Maker", "/watermark"]]
    };
    const related = (articleLinks[route.path] ?? [
      ["Image Metadata Cleaner", "/metadata-cleaner"],
      ["GPS Location Remover", "/gps-remover"],
      ["Image Privacy Scanner", "/privacy-scanner"]
    ]).concat([["All CleanExif articles", "/blog"]])
      .map(([label, href]) => '<li><a href="' + escapeHtml(href) + '">' + escapeHtml(label) + '</a></li>').join("");
    const article = prerenderBlogArticles.find(item => item.slug === route.path.slice("blog/".length));
    if (!article) return "";
    const image = article.image
      ? '<figure><img src="' + escapeHtml(article.image) + '" alt="' + escapeHtml(article.title) + '" width="1200" height="675" loading="eager" /></figure>'
      : "";
    const sections = (article.sections ?? []).map(([heading, paragraphs, bullets]) => {
      const paragraphHtml = (paragraphs ?? []).map(paragraph => "<p>" + escapeHtml(paragraph) + "</p>").join("");
      const bulletHtml = bullets?.length
        ? "<ul>" + bullets.map(item => "<li>" + escapeHtml(item) + "</li>").join("") + "</ul>"
        : "";
      return "<section><h2>" + escapeHtml(heading) + "</h2>" + paragraphHtml + bulletHtml + "</section>";
    }).join("");
    const sources = Array.isArray(article.sources) && article.sources.length
      ? '<section><h2>Official references</h2><ul>' + article.sources.map(([label, href]) =>
          '<li><a href="' + escapeHtml(href) + '" rel="noopener noreferrer">' + escapeHtml(label) + "</a></li>"
        ).join("") + "</ul></section>"
      : "";
    const toolPath = article.toolPath ?? "/";
    return '<main class="container ce-prerender-content"><article><p>CLEANEXIF GUIDES · ' +
      escapeHtml(article.category ?? "Photo Privacy") + " · " + escapeHtml(article.readTime ?? "Guide") +
      "</p>" + image + "<h1>" + escapeHtml(article.title) + '</h1><p class="blog-lead">' +
      escapeHtml(article.intro ?? article.description) + "</p>" + sections + sources +
      '<section><h2>Explore related CleanExif tools</h2><ul>' + related +
      '</ul><p><a href="' + escapeHtml(toolPath) + '">Open the relevant CleanExif tool</a></p></section></article></main>'
  }
  const content = staticToolContent[route.path];
  if (!content) return "";
  const sections = content.sections.map(([heading, body]) =>
    "<section><h2>" + escapeHtml(heading) + "</h2><p>" + escapeHtml(body) + "</p></section>"
  ).join("");
  const links = content.links.map(([label, href]) =>
    '<li><a href="' + escapeHtml(href) + '">' + escapeHtml(label) + "</a></li>"
  ).join("");
  const faqs = (routeFaqs[route.path] ?? []).map(([question, answer]) =>
    "<details><summary>" + escapeHtml(question) + "</summary><p>" + escapeHtml(answer) + "</p></details>"
  ).join("");
  return '<main class="container ce-prerender-content"><header><p>CleanExif Tool Guide</p><h1>' +
    escapeHtml(route.title.replace(/ \| CleanExif$/, "")) + "</h1><p>" + escapeHtml(content.intro) +
    '</p></header>' + sections + '<nav aria-label="Related CleanExif tools and guides"><h2>Related tools and guides</h2><ul>' +
    links + '</ul></nav>' + (faqs ? '<section aria-label="Frequently asked questions"><h2>Frequently asked questions</h2>' + faqs + "</section>" : "") +
    "</main>";
}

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
  const article = route.path.startsWith("blog/")
    ? prerenderBlogArticles.find(item => item.slug === route.path.slice("blog/".length))
    : null;
  if (article) {
    const publishedDate = article.publishedDate ?? "2026-11-26";
    graph.push({
      "@type": "Article",
      "headline": article.title,
      "description": article.description,
      "datePublished": publishedDate,
      "dateModified": article.modifiedDate ?? publishedDate,
      "author": { "@type": "Organization", "name": "CleanExif" },
      "publisher": { "@type": "Organization", "name": "CleanExif" },
      "mainEntityOfPage": canonical,
      ...(article.image ? { "image": siteUrl + article.image } : {})
    });
  }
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
function renderStaticHomeContent(siteUrl) {
  const links = [
    ["Image Metadata Cleaner", "/metadata-cleaner", "Inspect and remove common photo metadata."],
    ["GPS Location Remover", "/gps-remover", "Review and remove readable location tags."],
    ["Image Privacy Scanner", "/privacy-scanner", "Check camera, date and author details."],
    ["EXIF Metadata Editor", "/metadata-editor", "Edit supported JPEG metadata fields."],
    ["Image & Video Converter", "/converter", "Convert supported media formats locally."],
    ["Image Size Reducer", "/image-size-reducer", "Create smaller image copies."],
    ["Image Resizer", "/image-resizer", "Set custom image dimensions."],
    ["Watermark Maker", "/watermark", "Add text branding to your photos."]
  ].map(([label, href, description]) =>
    '<a class="ce-fallback-tool-card" href="' + escapeHtml(href) + '"><span aria-hidden="true">↗</span><b>' + escapeHtml(label) + '</b><small>' + escapeHtml(description) + '</small></a>'
  ).join("");
  return '<main class="ce-prerender-content">' +
    '<style>' +
    '.ce-prerender-content{font-family:Inter,Arial,sans-serif;color:#17253d;background:#f8faff;min-height:100vh;padding:clamp(18px,4vw,48px);line-height:1.55}' +
    '.ce-fallback-top{max-width:1160px;margin:0 auto 30px;display:flex;align-items:center;justify-content:space-between;gap:16px}' +
    '.ce-fallback-brand{font-size:22px;font-weight:850;letter-spacing:-.7px;color:#102a56}.ce-fallback-nav{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;font-weight:700}' +
    '.ce-fallback-hero,.ce-fallback-tools{max-width:1160px;margin:0 auto}.ce-fallback-hero{padding:clamp(20px,5vw,58px);background:#fff;border:1px solid #e1e9f4;border-radius:24px;box-shadow:0 12px 38px #17345c0d}' +
    '.ce-fallback-kicker{font-size:11px;font-weight:800;letter-spacing:1.2px;color:#1767c5}.ce-fallback-hero h1{max-width:760px;font-size:clamp(32px,6vw,58px);line-height:1.08;letter-spacing:-1.8px;margin:12px 0;color:#102a56}' +
    '.ce-fallback-hero p{max-width:720px;color:#64748b;font-size:15px}.ce-fallback-upload{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 20px;border-radius:12px;background:#0756c9;color:white;font-weight:750;margin-top:12px}' +
    '.ce-fallback-tools{padding-top:34px}.ce-fallback-tools h2{font-size:24px;color:#102a56}.ce-fallback-tool-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}' +
    '.ce-fallback-tool-card{min-height:106px;padding:16px;border:1px solid #e0e8f3;border-radius:15px;background:#fff;display:flex;flex-direction:column;gap:5px;text-decoration:none;color:#1d2f4b;box-shadow:0 4px 14px #19385b08}' +
    '.ce-fallback-tool-card>span{color:#1767c5;font-size:16px}.ce-fallback-tool-card b{font-size:14px}.ce-fallback-tool-card small{font-size:12px;color:#6b7b91;line-height:1.4}' +
    '@media(max-width:700px){.ce-prerender-content{padding:16px}.ce-fallback-top{align-items:flex-start;flex-direction:column;margin-bottom:18px}.ce-fallback-nav{gap:12px}.ce-fallback-hero{padding:22px 18px;border-radius:18px}.ce-fallback-hero p{font-size:14px}.ce-fallback-upload{width:100%}.ce-fallback-tools{padding-top:24px}.ce-fallback-tool-grid{grid-template-columns:minmax(0,1fr);gap:12px}.ce-fallback-tool-card{min-height:78px;display:grid;grid-template-columns:22px minmax(0,1fr);align-content:center;align-items:center;column-gap:10px}.ce-fallback-tool-card>span{grid-row:span 2}.ce-fallback-tool-card small{grid-column:2}}' +
    '</style>' +
    '<header class="ce-fallback-top"><a class="ce-fallback-brand" href="/">CleanExif</a><nav class="ce-fallback-nav" aria-label="Main navigation"><a href="/tools-guide">All tools</a><a href="/plans">Pricing</a><a href="/faq">FAQ</a></nav></header>' +
    '<section class="ce-fallback-hero"><span class="ce-fallback-kicker">PRIVATE IMAGE WORKSPACE</span><h1>Clean, inspect and optimize images in your browser.</h1><p>Remove common EXIF and GPS metadata, inspect photo details, convert formats, reduce image size and add watermarks. Supported media processing runs locally on your device.</p><a class="ce-fallback-upload" href="/metadata-cleaner#tool">Drop your images here · Choose images</a></section>' +
    '<section class="ce-fallback-tools"><h2>Explore all eight tools</h2><div class="ce-fallback-tool-grid">' + links + '</div><p>Selected media is not uploaded to CleanExif application servers for processing. Account and plan checks are handled separately.</p></section>' +
    '<p style="max-width:1160px;margin:24px auto 0;font-size:12px;color:#718096">If the interactive workspace does not load, refresh the page or open one of the tools above.</p></main>';
}
function renderSitemap(siteUrl = SITE_URL) {
  const urls = [{ path: "" }, ...routeMetadata.filter(route => !route.noindex).map(route => ({ path: route.path }))];
  const entries = urls.map(({ path }) => "  <url><loc>" + escapeHtml(siteUrl + (path ? "/" + path : "/")) + "</loc></url>").join("\n");
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries + "\n</urlset>\n";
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
  const staticContent = renderStaticToolContent(route);
  if (staticContent) {
    html = html.replace(/<div id=["']root["']><\/div>/i, '<div id="root">' + staticContent + "</div>");
  }
  return html;
}
function assetTags(html) {
  const tags = [...html.matchAll(/<(?:link|script)\b[^>]*>/gi)].map(match => match[0]);
  return {
    stylesheets: tags.filter(tag => /^<link\b/i.test(tag) && /\brel=["']stylesheet["']/i.test(tag)),
    moduleScripts: tags.filter(tag => /^<script\b/i.test(tag) && /\btype=["']module["']/i.test(tag))
  };
}

async function assertViteAssets(template, outDir) {
  const tags = assetTags(template);
  if (!tags.stylesheets.length) throw new Error("Vite production HTML is missing its stylesheet link.");
  if (!tags.moduleScripts.length) throw new Error("Vite production HTML is missing its JavaScript module entry.");
  const assetUrls = [...tags.stylesheets, ...tags.moduleScripts].flatMap(tag => {
    const match = tag.match(/(?:href|src)=["']([^"']+)["']/i);
    return match ? [match[1]] : [];
  });
  const localAssetUrls = assetUrls.filter(assetUrl => assetUrl.startsWith("/assets/") || assetUrl.startsWith("assets/"));
  if (!localAssetUrls.some(assetUrl => tags.stylesheets.some(tag => tag.includes(assetUrl)))) {
    throw new Error("Vite production HTML has no local CSS bundle link.");
  }
  if (!localAssetUrls.some(assetUrl => tags.moduleScripts.some(tag => tag.includes(assetUrl)))) {
    throw new Error("Vite production HTML has no local JavaScript module bundle.");
  }
  for (const assetUrl of localAssetUrls) {
    const pathname = assetUrl.split("?")[0].split("#")[0];
    await access(path.resolve(outDir, pathname.replace(/^\//, "")));
  }
}

function assertAssetsPreserved(before, after, routePath) {
  const expected = assetTags(before);
  const actual = assetTags(after);
  for (const kind of Object.keys(expected)) {
    if (expected[kind].length !== actual[kind].length) throw new Error("Prerendering changed " + kind + " count for /" + routePath + ".");
    const attr = kind === "stylesheets" ? "href" : "src";
    for (const tag of expected[kind]) {
      const match = tag.match(new RegExp(attr + '="([^"]+)"', "i"));
      const url = match?.[1];
      if (url && !actual[kind].some(candidate => candidate.includes(url))) throw new Error("Prerendering removed Vite asset " + url + " from /" + routePath + ".");
    }
  }
}

export async function prerenderRoutes(outDir = path.resolve("dist")) {
  prerenderBlogArticles = await loadBlogArticles();
  const template = await readFile(path.join(outDir, "index.html"), "utf8");
  await assertViteAssets(template, outDir);
  const home = {
    path: "",
    title: "CleanExif — Remove EXIF Data & Photo Metadata Online",
    description: "Inspect photo metadata, check GPS location and remove common EXIF data from supported images in your browser. Private image processing with CleanExif."
  };
  const homeHtml = renderRouteHtml(template, home);
  const homeContent = renderStaticHomeContent(SITE_URL);
  const finalHomeHtml = homeHtml.replace(/<div id=["']root["']><\/div>/i, '<div id="root">' + homeContent + "</div>");
  assertAssetsPreserved(template, finalHomeHtml, "");
  await writeFile(path.join(outDir, "index.html"), finalHomeHtml, "utf8");
  for (const route of routeMetadata) {
    const targetDir = path.join(outDir, route.path);
    await mkdir(targetDir, { recursive: true });
    const routeHtml = renderRouteHtml(template, route);
    assertAssetsPreserved(template, routeHtml, route.path);
    await writeFile(path.join(targetDir, "index.html"), routeHtml, "utf8");
  }
  await writeFile(path.join(outDir, "sitemap.xml"), renderSitemap(), "utf8");
  return routeMetadata.length + 1;
}
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath && pathToFileURL(invokedPath).href === import.meta.url) {
  const count = await prerenderRoutes();
  console.log("Generated route-specific HTML metadata for " + count + " CleanExif routes.");
}
