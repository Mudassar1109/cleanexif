import { lazy, Suspense, useCallback, useMemo, useRef, useState, useEffect, type ChangeEvent } from "react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
const HomeShowcase = lazy(() => import("./HomeShowcase"));
const ToolPageDetails = lazy(() => import("./ToolPageDetails"));
import { usePlanAccess } from "./planAccess";
const PrivacyTools = lazy(() => import("./PrivacyTools"));
const ConverterPage = lazy(() => import("./ConverterPage"));
const ImageSizeReducerPage = lazy(() => import("./ImageSizeReducerPage"));
const InfoPages = lazy(() => import("./InfoPages"));

// Keep account, plan and admin screens out of the initial homepage bundle.
const AdminPage = lazy(() => import("./AdminPage"));
const PlansPage = lazy(() => import("./PlansPage"));
const PaymentPage = lazy(() => import("./PaymentPage"));
const AccountPage = lazy(() => import("./AccountPage"));
import {
  AlertCircle, ArrowRight, Camera, CheckCircle2,
  Download, Eye, FilePlus2, Fingerprint, Image as ImageIcon, ScanSearch,
  LockKeyhole, MapPin, Monitor, RefreshCw, ShieldCheck,
  Trash2, UploadCloud, X, Zap
} from "lucide-react";

type Meta = Record<string, unknown>;
type ImageRecord = {
  id: string; file: File; preview: string; width: number; height: number;
  metadata: Meta | null; cleaned?: Blob; cleanedUrl?: string; cleanError?: string; cleanCheck?: Meta | null; cleanCheckError?: boolean; downloaded?: boolean;
  status: "ready" | "cleaning" | "clean";
};

const SITE_ORIGIN = "https://www.cleanexif.online";
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const imageMimeForFile = (file: File) => {
  const mime = file.type.toLowerCase();
  if (ACCEPTED.includes(mime)) return mime;
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  return mime;
};
const MAX_IMAGE_PIXELS = 40_000_000;
const formatBytes = (bytes: number) => bytes < 1024 * 1024
  ? (bytes / 1024).toFixed(0) + " KB" : (bytes / (1024 * 1024)).toFixed(2) + " MB";
const displayValue = (value: unknown): string => {
  if (value instanceof Date) return value.toLocaleString();
  if (value instanceof ArrayBuffer) return `Binary data (${value.byteLength} bytes)`;
  if (ArrayBuffer.isView(value)) return `Binary data (${value.byteLength} bytes)`;
  if (Array.isArray(value)) return value.map(v => typeof v === "number" ? Number(v.toFixed(5)) : String(v)).join(", ");
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(5)));
  if (typeof value === "object" && value !== null) return "Available";
  return String(value ?? "—");
};
const flattenMetadata = (meta: Meta): Array<[string, unknown]> => {
  const rows: Array<[string, unknown]> = [];
  const visit = (value: unknown, prefix: string, depth: number) => {
    if (value === undefined || value === null || typeof value === "function") return;
    if (value instanceof Date || value instanceof ArrayBuffer || ArrayBuffer.isView(value) || Array.isArray(value) || typeof value !== "object") {
      rows.push([prefix, value]);
      return;
    }
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length || depth >= 5) { rows.push([prefix, "Available"]); return; }
    for (const [key, child] of entries) visit(child, prefix ? prefix + "." + key : key, depth + 1);
  };
  for (const [key, value] of Object.entries(meta)) visit(value, key, 0);
  return rows;
};
function uniqueZipFilename(original: string, used: Set<string>): string {
  const dot = original.lastIndexOf(".");
  const base = dot > 0 ? original.slice(0, dot) : original;
  const extension = dot > 0 ? original.slice(dot) : "";
  let candidate = "clean-" + original;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) candidate = "clean-" + base + "-" + counter++ + extension;
  used.add(candidate.toLowerCase());
  return candidate;
}
const labelMetadataKey = (key: string) => key
  .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
  .replace(/GPS/g, "GPS").replace(/IPTC/g, "IPTC").replace(/XMP/g, "XMP")
  .replace(/_/g, " ").trim();
const IPTC_METADATA_KEYS = new Set([
  "applicationrecordversion", "actionadvised", "audiotype", "audiosamplingrate",
  "audiosamplingresolution", "audioduration", "audiooutcue", "byline", "bylinetitle",
  "caption", "captionabstract", "category", "city", "codedcharacterset", "contact",
  "contentlocationcode", "contentlocationname", "copyrightnotice", "countrycode",
  "countryname", "credit", "datecreated", "digitalcreationdate", "digitalcreationtime",
  "editstatus", "editorialupdate", "envelopenumber", "envelopepriority", "expirationdate",
  "expirationtime", "fileformat", "fileversion", "fixtureidentifier", "headline",
  "imageorientation", "imagetype", "keywords", "languageidentifier", "objectattributereference",
  "objectcycle", "objectname", "objecttypereference", "originaltransmissionreference",
  "originatingprogram", "previewdata", "previewformat", "previewversion", "programversion",
  "provincestate", "rasterizedcaption", "referencedate", "referencenumber", "referenceservice",
  "releasedate", "releasetime", "serviceidentifier", "sublocation", "source",
  "specialinstructions", "subjectreference", "supplementalcategories", "timecreated",
  "urgency", "writereditor"
]);
const isIptcMetadataKey = (key: string) => {
  if (/^(?:IPTC|IptcApplication2|Iptc4xmpCore)(?:[._:]|[A-Z])/i.test(key)) return true;
  if (/[.:]/.test(key)) return false;
  return IPTC_METADATA_KEYS.has(key.toLowerCase());
};
// Exifr preserves XMP namespace objects when parsing the full metadata tree.
// Their flattened keys (for example GPano.CroppedAreaImageWidth or crs:RawFileName)
// are XMP fields even when they do not begin with the literal "XMP." prefix.
const isXmpMetadataKey = (key: string) =>
  /^(?:XMP[._:]|(?:GPano|crs|photoshop|dc|xmp|exif|tiff|aux|Iptc4xmpCore|Iptc4xmpExt|MicrosoftPhoto|MP|xmpNote|xmpMM|stEvt|stRef|stMfs|stDim|stFnt|stVer|stJob|stMgr|stSnd)[.:_])/i.test(key);
const getMetaCategories = (meta: Meta | null) => {
  const groups = [
    { id: "gps", label: "GPS & location", rows: [] as { key: string; label: string; value: string }[] },
    { id: "camera", label: "Camera & device", rows: [] as { key: string; label: string; value: string }[] },
    { id: "datetime", label: "Date & time", rows: [] as { key: string; label: string; value: string }[] },
    { id: "capture", label: "Exposure & capture", rows: [] as { key: string; label: string; value: string }[] },
    { id: "other", label: "Other metadata", rows: [] as { key: string; label: string; value: string }[] }
  ];
  if (!meta) return groups;
  const excluded = /^(?:Thumbnail|UserCommentEncoding|Binary|JFIFThumbnail|ImageData|StripOffsets|StripByteCounts)/i;
  for (const [key, value] of flattenMetadata(meta)) {
    if (excluded.test(key) || value === undefined || value === null || typeof value === "function") continue;
    const row = { key, label: labelMetadataKey(key), value: displayValue(value) };
    const index = /^GPS|Latitude|Longitude|Altitude|Position/i.test(key) ? 0
      : /Make|Model|Lens|Camera|BodySerial|SerialNumber|OwnerName|Software|HostComputer/i.test(key) ? 1
      : /Date|Time|OffsetTime|SubSec/i.test(key) ? 2
      : /ISO|Exposure|FNumber|Aperture|Shutter|Focal|Flash|Metering|WhiteBalance|Scene|Orientation|Resolution|ColorSpace/i.test(key) ? 3 : 4;
    groups[index].rows.push(row);
  }
  return groups.filter(group => group.rows.length);
};
async function readMetadata(blob: Blob): Promise<Meta | null> {
  try {
    // The inspector is a full metadata viewer, not only a privacy-field summary.
    // Ask Exifr to parse every supported segment/block, including MakerNote,
    // UserComment, interoperability, thumbnail, JFIF, ICC, IPTC, XMP and PNG IHDR.
    const { default: exifr } = await import("exifr");
    const result = await exifr.parse(blob as File, true);
    return result && typeof result === "object" ? result as Meta : null;
  } catch { return null; }
}
async function verifyMetadata(blob: Blob): Promise<{ metadata: Meta | null; error: boolean }> {
  try {
    // Verify privacy-sensitive metadata only. ICC profile fields describe color
    // rendering and are not camera, location, date, or user-identifying metadata.
    const { default: exifr } = await import("exifr");
    const result = await exifr.parse(blob as File, { exif: true, gps: true, iptc: true, xmp: true, icc: false });
    if (!result || typeof result !== "object") return { metadata: null, error: false };
    const nonPrivacyKeys = new Set([
      "ProfileCMMType", "ProfileVersion", "ProfileClass", "ColorSpaceData",
      "ProfileConnectionSpace", "ProfileDateTime", "ProfileFileSignature",
      "PrimaryPlatform", "RenderingIntent", "ProfileCreator", "ProfileID",
      "ProfileDescription", "ProfileCopyright", "MediaWhitePoint",
      "RedMatrixColumn", "GreenMatrixColumn", "BlueMatrixColumn",
      "RedTRC", "GreenTRC", "BlueTRC", "ChromaticAdaptation", "Luminance"
    ]);
    const privacyFields = Object.fromEntries(
      Object.entries(result as Record<string, unknown>).filter(([key]) => !nonPrivacyKeys.has(key))
    );
    return { metadata: Object.keys(privacyFields).length ? privacyFields as Meta : null, error: false };
  } catch { return { metadata: null, error: true }; }
}

async function cleanImage(file: File, onStage?: (stage: string) => void): Promise<Blob> {
  const mime = imageMimeForFile(file);
  onStage?.("Decoding image");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) {
      throw new Error("This image is too large to process safely in your browser. Choose an image with 40 megapixels or fewer.");
    }
    onStage?.("Preparing clean image");
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { alpha: mime !== "image/jpeg" });
    if (!context) throw new Error("Your browser could not prepare this image.");
    if (mime === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0);
    onStage?.("Re-encoding image");
    const output = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Image export failed. Please try another image.")), mime, 0.94);
    });
    if (output.type !== mime) throw new Error("This browser cannot export the original image format. Try a different browser.");
    return output;
  } finally { bitmap.close(); }
}
function LegalPage({ type }: { type: string }) {
  const titles: Record<string, string> = {
    "privacy-policy": "Privacy Policy", terms: "Terms of Service",
    disclaimer: "Disclaimer", "cookie-policy": "Cookie Policy"
  };
  const title = titles[type] ?? "Legal";
  const descriptions: Record<string, string> = {
    "privacy-policy": "Read how CleanExif handles image files, browser processing, website requests and privacy-related information.",
    terms: "Review the terms for using CleanExif, including supported image processing, user responsibilities and service limitations.",
    disclaimer: "Understand CleanExif's image metadata removal limitations and important information before relying on cleaned files.",
    "cookie-policy": "Learn about browser storage and third-party font delivery used by CleanExif."
  };
  useEffect(() => {
    const description = descriptions[type] ?? "CleanExif website policies and information.";
    const canonicalUrl = SITE_ORIGIN + window.location.pathname;
    document.title = title + " | CleanExif";
    const setMeta = (selector: string, attribute: string, value: string) => {
      let element = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement("meta");
        const [key, contentValue] = selector.match(/\[(name|property)="([^"]+)"\]/)?.slice(1) ?? [];
        if (key && contentValue) element.setAttribute(key, contentValue);
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[property="og:title"]', "content", title + " | CleanExif");
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", canonicalUrl);
    setMeta('meta[name="twitter:title"]', "content", title + " | CleanExif");
    setMeta('meta[name="twitter:description"]', "content", description);
    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [type, title]);
  const content: Record<string, string[]> = {
    "privacy-policy": [
      "CleanExif processes selected supported images and videos locally in your browser. The media files you choose and the generated copies are not uploaded to CleanExif application servers for processing. Files and previews are held temporarily in browser memory and object URLs, and are not saved to a CleanExif media library.",
      "CleanExif uses Supabase Authentication and its database to operate customer accounts and plan features. This can include your account email and Auth user ID, optional profile name, sign-in/session state, plan and entitlement details, subscription status and dates, subscription history, and separate daily usage counters for each tool. Authentication is handled by Supabase; CleanExif does not need your raw password to check plan access.",
      "For manually managed paid-plan activations, an administrator may record an optional WhatsApp number and private administrative notes such as activation or payment context. These details are used to administer customer access and support; they are separate from your selected image and video files.",
      "CleanExif offers a free tier and optional paid plans, including Pro and Business. Plan access, prices, limits, activation status and any expiry date are shown on the Plans page or confirmed during the manual support/WhatsApp activation process. Account and subscription records may be retained for service administration, security, support and applicable legal or business obligations.",
      "The website is hosted by Vercel and uses Supabase for authentication and account records. It also requests the Inter typeface from Google Fonts and may load the video conversion WebAssembly engine from jsDelivr. These providers may receive standard connection and request information under their own privacy policies. Your selected media file is not sent to Google Fonts or jsDelivr for processing.",
      "CleanExif may display advertising provided by Google AdSense. Google and its advertising partners may use cookies or similar technologies to deliver, measure and personalize ads, subject to the user's region, consent choices and available Google controls. Routine hosting and network logs may also contain information such as IP address, request time and browser details. Browser authentication sessions are persisted in browser storage so you can remain signed in and may be refreshed automatically; signing out or clearing the relevant browser storage ends the locally stored session.",
      "Selected files and generated copies are temporary browser data. Closing or refreshing the tab may clear access to them. For account, subscription or personal-data questions, use the CleanExif support channel linked from the website. CleanExif does not currently provide an automated self-service account deletion control.",
      "Metadata formats and browser implementations vary. Users should independently inspect exported files before sharing sensitive images; CleanExif is not a forensic sanitization guarantee."
    ],
    terms: [
      "CleanExif offers a free plan and optional paid plans, including Pro and Business, as described on the Plans page. Prices, available features, daily credits, batch limits and file-size limits are displayed on that page and may be updated for future purchases or activations.",
      "Paid-plan requests are handled through the manual support/WhatsApp activation process. The applicable plan, activation status, start date and expiry date are confirmed during activation. Paid access is subject to the plan limits and expiry recorded for the customer account; an expired plan falls back to the free allowance.",
      "You are responsible for ensuring that you have the rights and permissions required to inspect, edit, convert or watermark each media file you select. Keep original files and review every exported result before relying on it.",
      "The privacy tools re-encode supported image formats, while the converter processes supported image and video formats locally. Video conversion may load a WebAssembly engine from jsDelivr. These workflows are not a forensic sanitization guarantee and may not remove or preserve every proprietary or non-standard data structure.",
      "CleanExif is provided as-is and without warranties to the extent permitted by applicable law. Features, plan availability and limits may change. You are responsible for deciding whether an output is suitable for your intended purpose."
    ],
    disclaimer: [
      "CleanExif is a general-purpose media utility. It is designed to help people inspect readable image metadata and create new copies of supported media in a browser. It does not provide legal, cybersecurity, incident-response or forensic advice, and using the service does not establish that a file is safe to publish.",
      "Metadata formats differ between cameras, phones, editing applications and file formats. CleanExif checks supported and readable metadata fields; proprietary, malformed, encrypted or non-standard data may not be recognized by the browser libraries used by the tool.",
      "The Metadata Cleaner and GPS Remover re-encode supported image pixels to create a separate output file. This can remove common embedded metadata, but it is not a guarantee that every possible metadata field, thumbnail, hidden payload or identifying detail has been removed. Results may vary by source file, format and browser.",
      "The Privacy Scanner reports the fields it can read; an empty result means no readable fields were found in the categories it checks, not that the file has been proven free of all metadata. The EXIF Editor supports only the fields and JPEG workflows shown in the tool. The Converter and Image Size Reducer may change file properties during export.",
      "CleanExif does not replace an independent verification step. Before sharing sensitive images, inspect the exported file with a separate reputable metadata reader and review the visible image itself for identifying details such as faces, signs, documents or location clues.",
      "Keep an untouched original when you may need the original capture information. For regulated, evidentiary or high-risk material, use an established specialist workflow and obtain qualified advice appropriate to your situation."
    ],
    "cookie-policy": [
      "The site may load Google AdSense to display advertisements. Google and its partners may use cookies or similar technologies for ad delivery, frequency capping, measurement and personalization where permitted by the user\u2019s region and consent choices. Users can review Google\u2019s ad and privacy controls and their browser cookie settings.",
      "The application uses in-memory browser state and temporary object URLs to preview and process images and videos. These are not cookies and selected media files are not uploaded to CleanExif for processing.",
      "Supabase Authentication is configured to persist the signed-in session in browser storage (the Supabase client uses persistent sessions and token refresh). This allows you to remain signed in between visits. Signing out removes the active session; clearing browser site data can also remove the locally stored session.",
      "The site requests the Inter typeface from Google Fonts. Video conversion may load its WebAssembly engine from jsDelivr. Vercel hosts the website and Supabase provides authentication and account services. These providers may receive standard network information needed to deliver their services; selected media files are not sent to Google Fonts or jsDelivr."
    ]
  };
  return <div className="legal-page"><SiteHeader />
    <main className="container legal-content"><span className="eyebrow"><ShieldCheck size={15} /> CLEANEXIF POLICIES</span><h1>{title}</h1>
      <p className="legal-date">Last updated: November 30, 2026</p>
      <h2>{type === "disclaimer" ? "Important limitations and user responsibility" : "Policy details"}</h2>
      {(content[type] ?? []).map((p, i) => <p key={i}>{p}</p>)}
    </main><Footer /></div>;
}
function Footer() { return <SiteFooter />; }

const blogArticles = [
  {
    slug: "inspect-photo-metadata-online",
    modifiedDate: "2026-12-17",
    title: "How to Inspect Photo Metadata Online",
    category: "How To",
    image: "/blog/metadata-inspector.svg",
    readTime: "4 min read",
    description: "Use CleanExif's Metadata Inspector to review readable EXIF, GPS, camera, date and other image details before sharing.",
    intro: "A photo can contain information beyond its visible pixels. CleanExif's Metadata Inspector helps you review readable metadata in supported JPEG, PNG and WebP images directly in your browser.",
    sections: [
      ["What can the inspector show?", ["Depending on what is embedded in the selected file, the inspector can display GPS and location fields, camera and device details, date and time, exposure and capture information, and other readable metadata. A file may contain only some of these fields—or none."]],
      ["How to inspect an image with CleanExif", ["Open CleanExif and select a JPEG, PNG or WebP image. The tool reads the selected image in your browser and groups available information into categories so you can review the fields more easily.", "Choose the exact file you plan to share. An original camera photo, an edited export and a screenshot can all contain different metadata."]],
      ["Understand an empty result", ["If no fields are displayed, CleanExif did not find readable metadata in the categories it checks. This is not proof that every possible proprietary or non-standard data structure is absent. For important files, compare the result with another reputable metadata reader."]],
      ["Keep your original file", ["Inspection does not require you to overwrite your photo. Keep the original if you need its camera settings or capture information, and create a separate clean copy only when you decide to remove metadata."]]
    ,
      ["A practical field-by-field review", "Start with the fields that could affect your decision: GPS latitude and longitude, capture date and time, camera make and model, creator or copyright text, and software information. A camera model is not automatically sensitive, but a precise coordinate or an author field containing a personal name may deserve attention. Record which fields are actually present instead of assuming every photo contains the same information."],
      ["A short pre-share checklist", ["Before publishing, ask four questions: Does the file contain a precise location? Does the timestamp reveal a sensitive routine or event? Does an author or copyright field identify someone? Does the camera or software field expose anything you would rather not disclose? The answer may be different for a family archive, a professional portfolio and a public social post.","Do not remove useful information automatically. A photographer may intentionally retain creator and copyright fields, while a person sharing a private location may choose to create a separate copy without GPS data. The right action depends on the purpose of the file and the people who will receive it."]]]
  ,
    sources: [
      ["Library of Congress: JPEG with EXIF metadata", "https://www.loc.gov/preservation/digital/formats/fdd/fdd000147.shtml"]
    ]
  },
  {
    slug: "remove-exif-data-from-jpg-png-webp",
    modifiedDate: "2026-12-17",
    title: "Remove EXIF Data from JPG, PNG and WebP",
    category: "How To",
    image: "/blog/metadata-removal.svg",
    readTime: "4 min read",
    description: "A practical walkthrough for creating a fresh image copy with common embedded metadata removed using CleanExif.",
    intro: "CleanExif creates a fresh export of supported images in your browser. This guide explains the workflow, supported formats and why you should verify the downloaded copy.",
    sections: [
      ["Supported image formats", ["CleanExif accepts JPEG/JPG, PNG and WebP images. The current per-file size limit is 25 MB. Formats such as HEIC, animated GIF and SVG are not supported by this image-cleaning workflow."]],
      ["Clean a photo with CleanExif", ["Open the CleanExif homepage and choose the image you want to process. Review its metadata, then select the remove-metadata action. CleanExif decodes and re-encodes the image in your browser to create a separate file for download.", "Your selected image is processed locally by the application; it is not uploaded to CleanExif image-processing servers."]],
      ["What happens during re-encoding?", ["The exported image is designed to omit common embedded EXIF, GPS, IPTC and XMP information. Re-encoding can change file size and may slightly affect JPEG or WebP image quality. PNG export preserves the rendered pixel data, but not every property of the original file."]],
      ["Verify before sharing", ["Inspect the downloaded copy—not just the original—in a separate metadata reader if the image is sensitive. CleanExif checks readable metadata after export, but this is not a forensic guarantee for every possible file structure. Keep your original as a backup."]]
    ,
      ["What a clean export can and cannot promise", "Think of metadata cleaning as preparing a new sharing copy, not proving that a file has been erased of every possible trace. Re-encoding commonly removes standard metadata blocks that are not deliberately copied into the output, but unusual chunks, application-specific structures or unsupported data may fall outside a browser tool's checks. That is why the downloaded file should be inspected independently when privacy is important."],
      ["Why checking only the file extension is not enough", ["A filename ending in .jpg, .png or .webp tells you the container or encoding family, not the complete contents of the file. JPEG can carry EXIF metadata in application segments; PNG and WebP can also contain ancillary chunks or metadata blocks. A tool may support reading or rewriting some of these structures without supporting every possible tag.","For a sensitive export, use a second reader on the downloaded copy and compare its report with the original. Check the visible result too: confirm that the dimensions, orientation, transparency and quality still suit the way you plan to use the image."]]]
  ,
    sources: [
      ["Library of Congress: JPEG with EXIF metadata", "https://www.loc.gov/preservation/digital/formats/fdd/fdd000147.shtml"]
    ]
  },
  {
    slug: "remove-gps-location-from-photos",
    modifiedDate: "2026-12-17",
    title: "How to Check and Remove GPS Location from Photos",
    category: "Privacy",
    image: "/blog/gps-photo-privacy.svg",
    readTime: "4 min read",
    description: "Learn where GPS tags appear in photo metadata and how to create a cleaner copy before sharing.",
    intro: "Some cameras and phones can save coordinates in a photo when location tagging is enabled. CleanExif can help you inspect readable GPS fields and create a fresh copy of a supported image.",
    sections: [
      ["Where can GPS information appear?", ["Depending on the device and file, location information may appear as GPS latitude, longitude, altitude or a combined position field. Not every image contains these values."]],
      ["Check for location fields", ["Select a JPEG, PNG or WebP image in CleanExif. Review the GPS and location category in the Metadata Inspector. If no GPS fields appear, the tool did not find readable location metadata in the selected file."]],
      ["Create a copy without common GPS tags", ["If you want to remove common embedded metadata, use CleanExif's remove-metadata action to export a fresh image. The re-encoded copy is designed to omit common EXIF GPS fields along with other supported metadata."]],
      ["Verify the exported image", ["Keep the original, download the new copy and inspect that exact downloaded file. CleanExif's readable metadata check is useful as a basic verification step, but it is not a complete forensic scan of every possible image structure."]]
    ,
      ["GPS tags are not the only way a photo can reveal a place", "A file may have no readable GPS coordinates and still reveal a location through visible details: street signs, building names, school uniforms, distinctive landmarks, reflections or the background outside a window. Metadata review and visual review answer different questions. Check both when preparing a sensitive image for public sharing."],
      ["Check the exact copy and the sharing method", ["A phone gallery may display a location from its own library database, while the exported image file contains a different set of embedded fields. Conversely, a file may carry GPS coordinates even if the gallery view does not make them obvious. Export the copy you plan to send and inspect that file rather than relying only on a map view or album label.","If you are sharing through a service that offers a location-sharing toggle, treat that as a separate control from editing the file itself. A sharing option may omit location for one transfer without changing the original image stored on your device."]]]
  ,
    sources: [
      ["Apple Support: Manage location metadata in Photos", "https://support.apple.com/guide/personal-safety/manage-location-metadata-in-photos-ips0d7a5df82/web"],
      ["Google Photos Help: Understand and manage photo locations", "https://support.google.com/photos/answer/6153599?co=GENIE.Platform%3DAndroid&hl=en"]
    ]
  },
  {
    slug: "add-watermark-to-photos-online",
    modifiedDate: "2026-12-17",
    title: "How to Add a Watermark to Photos Online",
    category: "CleanExif Tools",
    image: "/blog/image-metadata-viewer.svg",
    readTime: "4 min read",
    description: "Use CleanExif's Watermark Maker to place a repeating text watermark on supported images and export your result.",
    intro: "A visible watermark can help identify image ownership or discourage casual reuse. CleanExif includes a browser-based Watermark Maker for adding repeating text to supported image files.",
    sections: [
      ["Prepare a supported image", ["The Watermark Maker accepts JPEG, PNG and WebP images. Choose the image you want to mark and review the preview before exporting."]],
      ["Customize the repeating text", ["Enter the text you want to display, then adjust the available watermark controls such as opacity, size, spacing, rotation and colour. The live preview helps you judge how the pattern appears across the image."]],
      ["Export and review", ["Generate the watermarked copy and inspect the exported image before using it. Keep an untouched original so you can make a different version later if needed."]],
      ["A watermark is not metadata protection", ["A visible watermark changes the appearance of the image; it does not replace metadata inspection or metadata removal. If privacy is your goal, use the Metadata Inspector and remove-metadata workflow separately."]]
    ,
      ["Choose a watermark that remains readable", "A watermark should be visible without making the image difficult to understand. Test the text against both light and dark areas, and check the full-size export—not only a small preview. Long text, low opacity or tight spacing can make a repeated pattern hard to read; a very large or dense pattern can obscure the subject."],
      ["Prepare the image before adding the mark", ["Start with a high-quality copy at the dimensions you intend to publish. Decide whether the watermark should identify a creator, business or website, and use wording you have the right to display. Check that it remains readable at both desktop and mobile display sizes.","Keep the watermark away from important text, faces or product details. For a product listing, a small repeated mark can obscure material, colour or finish that buyers need to evaluate. Export a test copy first, review it at full size, and keep the unwatermarked source separately."]]]
  },
  {
    slug: "cleanexif-image-privacy-workflow",
    modifiedDate: "2026-12-17",
    title: "A Simple Photo Privacy Workflow with CleanExif",
    category: "How To",
    image: "/blog/cleanexif-workflow.svg",
    readTime: "4 min read",
    description: "Follow a simple inspect, clean, verify and download workflow using CleanExif's image tools.",
    intro: "Before sharing a photo, it helps to know what information the file contains. CleanExif brings metadata inspection and image cleaning into one browser-based workflow.",
    sections: [
      ["1. Select the exact image", ["Choose the JPEG, PNG or WebP file you intend to share. The tool currently supports files up to 25 MB each."]],
      ["2. Inspect readable metadata", ["Review the available GPS, camera, date, capture and other metadata categories. The fields shown depend on what is embedded in the file."]],
      ["3. Create a clean copy if needed", ["Use the remove-metadata action to re-encode the image and create a separate export. Your original file remains available to you."]],
      ["4. Verify and download", ["Review the built-in readable metadata check and download the new copy. For sensitive images, inspect the downloaded file with another reputable metadata reader too."]],
      ["Choose the right tool for the task", ["Use Metadata Inspector to understand what a photo contains, Remove Metadata to create a cleaner copy, and Watermark Maker when you want to add visible repeating text. These tools solve different problems and can be used independently."]]
    ,
      ["A worked example: preparing a product photo for a public listing", "Imagine you are posting a product photo taken on a phone. First, choose the final edited image—not a duplicate from an earlier step—and scan the available GPS, date, camera and author fields. If a coordinate or personal author field is present and you do not want to publish it, create a separate clean copy. Open that downloaded copy in a second metadata reader and check the visible image for labels, addresses or other identifying details."],
      ["Separate file privacy from account privacy", ["Local media processing describes what happens to the selected image bytes; it does not mean the whole website has no backend. CleanExif uses separate services for account sign-in, plan access and usage records. Those systems do not need the selected image to run the browser-based image workflow, but they may process account and usage information as described in the Privacy Policy.","When reviewing a privacy tool, read both the media-processing explanation and the website Privacy Policy. Check what data is handled by the tool, what is needed for an account, and what third-party services load on the page. Avoid uploading sensitive sample files to support channels."]]]
  }
  ,
  {
    slug: "does-instagram-remove-exif-data",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "Does Instagram Remove EXIF Data from Photos?",
    category: "Social Media Privacy",
    image: "/blog/metadata-inspector.svg",
    readTime: "4 min read",
    description: "Learn why social platforms may process image metadata, what can remain in your original file and how to check a photo before uploading.",
    intro: "People often assume a social network will remove every private detail from an image. Platform processing can change metadata in an uploaded copy, but it is safer to inspect the exact file you plan to share rather than rely on an assumption.",
    toolPath: "/metadata-cleaner",
    sections: [
      ["Does Instagram keep the original EXIF data?", ["Social platforms commonly resize, recompress or otherwise process uploaded images. Their handling can change over time and may differ between upload methods, formats and product features. Do not treat an upload as a dependable way to clean the original file stored on your device.", "The image you upload and the original in your camera roll are separate files. Any processing by a platform does not necessarily alter your local original."]],
      ["What information should you check first?", ["Review readable GPS coordinates, camera make and model, capture date and time, author fields and other metadata present in the file. Not every photo contains all of these fields, and screenshots or edited exports may contain less information than the original camera file."]],
      ["How to check a photo before posting", ["Open the CleanExif Metadata Cleaner and select the exact JPEG, PNG or WebP image you intend to upload. Review the available metadata categories before deciding whether to export a cleaner copy.", "If you choose to remove metadata, download the new copy and inspect that downloaded file. Keep the original if you need its camera information or edit history."]],
      ["A practical privacy rule", ["Do not rely on a social platform to sanitize a file for every future use. Clean the copy before sharing when metadata privacy matters, and review the platform's current privacy information for its own handling of uploads.", "CleanExif processes selected image files locally in your browser. Its readable metadata check is useful for a basic review, not a forensic guarantee for every possible file structure."]]
    ,
      ["What you can verify—and what you should not assume", "Do not treat Instagram's upload process as a metadata-cleaning feature. Social platforms may resize, recompress or transform media for delivery, and those changes can vary by product surface and over time. A change in image dimensions or file size does not prove that every metadata field has been removed. Nor does the treatment of an uploaded copy change the original file stored on your device."]]
  },
  {
    slug: "what-is-exif-data-in-photos",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "What Is EXIF Data? A Plain-English Guide to Photo Metadata",
    category: "Photo Metadata",
    image: "/blog/metadata-inspector.svg",
    readTime: "4 min read",
    description: "Understand EXIF data, common camera and location fields, where metadata is stored and how to inspect it before sharing photos.",
    intro: "EXIF stands for Exchangeable Image File Format. It is a standard way many image files store information about how a photograph was captured, alongside the image itself.",
    toolPath: "/privacy-scanner",
    sections: [
      ["What does EXIF data contain?", ["Depending on the camera, phone, app and export settings, EXIF fields can include camera make and model, lens details, exposure time, aperture, ISO, focal length, capture date and time, orientation and sometimes GPS coordinates.", "A file may contain only a subset of these fields. Messaging apps, editors and export workflows can remove, rewrite or add metadata, so two copies of the same visible photo may have different embedded information."]],
      ["Where is photo metadata stored?", ["Metadata is stored inside the image file in structured segments or data blocks. It is not normally visible when you simply open the picture, which is why a metadata reader is needed to inspect it.", "EXIF is one metadata family. Image files may also contain IPTC, XMP, comments, color profiles and application-specific information. A tool that checks one family should not be assumed to find every possible field."]],
      ["Why should you inspect metadata?", ["Metadata can be useful for organizing a photo library, understanding camera settings and preserving a creative workflow. Location and capture details can also reveal information you did not intend to include when sharing a file publicly.", "The right choice depends on context: photographers may want to preserve capture data, while someone posting a private image may prefer to export a separate copy without common embedded metadata."]],
      ["How to view EXIF data online", ["Select the exact JPEG, PNG or WebP file in CleanExif's Privacy Scanner or Metadata Cleaner. Review the readable fields that the browser-based tool detects, including any available GPS, camera and date information.", "If the tool shows no readable fields, that only means it did not find fields in the categories it checks. For sensitive or professional workflows, verify the file with another reputable metadata reader as well."]],
      ["Can you remove EXIF data?", ["Yes, many image workflows can create a new copy without common embedded metadata. Re-encoding may change file size or image quality, and the result should be checked after export.", "Keep an untouched original when capture information matters. Never treat a basic metadata check as a complete forensic certification."]]
    ,
      ["A simple example of how metadata differs from the picture", "Consider a JPEG of a mountain view. The visible pixels show the landscape. Its metadata may separately describe the camera model, lens, exposure time, capture timestamp and—if location recording was enabled—GPS coordinates. An editor might preserve the pixels but change the date, remove a location field or add software and copyright information. A screenshot of the same view may contain a different set of fields."]]
  ,
    sources: [
      ["Library of Congress: JPEG with EXIF metadata", "https://www.loc.gov/preservation/digital/formats/fdd/fdd000147.shtml"]
    ]
  },
  {
    slug: "remove-photo-metadata-on-android",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "Remove Photo Metadata on Android",
    category: "Mobile Privacy",
    image: "/blog/gps-photo-privacy.svg",
    readTime: "4 min read",
    description: "Learn what Android's built-in photo tools can remove, where their limits are, and how to check a separate image copy before sharing.",
    intro: "Android phones and gallery apps do not all handle photo metadata in the same way. Some provide controls for location details, but removing a location field is not the same as removing every metadata field from an image.",
    toolPath: "/metadata-cleaner",
    sources: [
      ["Google Photos Help: Understand, find and edit your photos' locations", "https://support.google.com/photos/answer/6153599?co=GENIE.Platform%3DAndroid&hl=en"],
      ["Samsung Support: Remove location data from pictures and videos", "https://www.samsung.com/us/support/answer/ANS10002535/"]
    ,
      ["Google Photos Help: Understand, find and edit photo locations", "https://support.google.com/photos/answer/6153599?co=GENIE.Platform%3DAndroid&hl=en"],
      ["Samsung Support: Use Gallery to remove location data", "https://www.samsung.com/us/support/answer/ANS10002535/"]],
    sections: [
      ["First, understand what you want to remove", ["Photo metadata can include GPS coordinates, capture date and time, camera or device details, and other embedded fields. Android settings and gallery tools may focus only on location information, so check the exact result you need rather than assuming one toggle removes everything."]],
      ["Check Google Photos' location controls", ["Google Photos can let you edit or remove locations that were estimated by the app or added manually. Google's help documentation notes that a location automatically embedded by the camera cannot be removed through that Google Photos control.", "Also check the sharing options for the specific album, link or conversation. Location-sharing behavior can differ from the metadata embedded in a downloaded original file."]],
      ["Samsung Gallery may offer a direct location-removal option", ["On supported Galaxy devices, Samsung documents a Gallery workflow: open the picture, choose More options and Details, tap Edit, remove the location field, then save. Menu names and availability can vary by device and software version.", "This is a location-field control. Do not treat it as proof that camera, date, author or every other metadata field has been removed."]],
      ["Prevent new location tags where possible", ["Review the Camera app's location or location-tag setting on your Android device. The exact menu path depends on the phone manufacturer and software version. Turning this setting off affects future captures; it does not clean metadata already stored in existing photos."]],
      ["Create and verify a separate clean copy", ["For a broader metadata-cleaning workflow, select the exact JPEG, PNG or WebP image in CleanExif's Metadata Cleaner. Review readable fields, export a separate copy, then inspect that downloaded copy before sharing.", "CleanExif processes selected images locally in your browser. Its export is designed to omit common embedded EXIF, GPS, IPTC and XMP information, but the built-in check is not a forensic guarantee for every possible file structure. Keep your original file as a backup."]],
      ["A practical Android photo-privacy checklist", ["Check the exact file you plan to send, review GPS and other readable metadata, use the appropriate device-level location controls, and verify the exported copy. Remember that visible landmarks or signs in an image can still reveal a location even when GPS metadata is absent."]]
    ,
      ["Important difference: camera GPS versus an app-estimated place", "Google Photos distinguishes a location embedded by the camera from a location it estimates or that a user adds. Its help guidance says estimated or manually added locations can be edited or removed in Photos, while a location automatically embedded by the camera cannot be changed there. Samsung documents a separate Gallery control for removing location information on supported Galaxy devices. These are device/app-specific controls, not proof that every metadata field has been removed."]]
  },
  {
    slug: "how-to-remove-location-data-from-iphone-photos",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "How to Remove Location Data from iPhone Photos Before Sharing",
    category: "Mobile Privacy",
    image: "/blog/gps-photo-privacy.svg",
    readTime: "4 min read",
    description: "A practical guide to checking GPS location metadata in iPhone photos and preparing a separate copy before sharing.",
    intro: "An iPhone photo may include location information when camera location access is enabled. Before sharing a sensitive image, check the file itself and decide whether you want to share its location details.",
    toolPath: "/gps-remover",
    sections: [
      ["Why an iPhone photo may contain location data", ["When location access is allowed for the Camera app, a photo can store coordinates that help organize images by place. Whether a particular file contains GPS fields depends on its settings, capture process and any later editing or export.", "A visible location in the Photos app and GPS metadata embedded in the file are related but different things. Inspect the actual image file you intend to send."]],
      ["Review location settings before taking new photos", ["On iPhone, review Settings, Privacy & Security, Location Services and the Camera app's location permission. Apple's interface and available choices can vary by iOS version. You can choose whether the camera app may access location for future captures.", "Changing a setting for future photos does not automatically remove location metadata already stored in existing image files."]],
      ["Check an existing photo before sharing", ["Export or select the exact photo copy you plan to share, then inspect it with a metadata reader that can show GPS fields. CleanExif's GPS Remover accepts supported JPEG, PNG and WebP images and displays readable location information when present.", "If GPS fields are absent, the selected copy may not contain readable location metadata in the fields the tool checks. Do not infer that every possible metadata block has been exhaustively examined."]],
      ["Create and verify a separate copy", ["Use the remove-metadata workflow to create a fresh image export. Your selected original remains unchanged; download the new copy and inspect that exact file before sending it.", "For sensitive images, compare the exported file with another reputable metadata reader. CleanExif performs local browser processing and its verification is a practical check, not a forensic guarantee."]]
    ,
      ["Use the iPhone share option when you only need to omit location", "Apple documents a Location toggle in the Photos share sheet. When you select photos, open Options and turn Location off before sharing; Apple says the shared copy will omit the location information. This is useful when the goal is to avoid sharing location with that particular export, without changing the original photo library entry."]]
  ,
    sources: [
      ["Apple Support: Manage location metadata in Photos", "https://support.apple.com/guide/personal-safety/manage-location-metadata-in-photos-ips0d7a5df82/web"]
    ]
  }
  ,
  {
    slug: "does-whatsapp-remove-photo-metadata",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "Does WhatsApp Remove Photo Metadata?",
    category: "Messaging Privacy",
    readTime: "4 min read",
    description: "Understand how WhatsApp image sharing can affect photo quality and metadata, and why you should check the exact file you send.",
    intro: "Sending a photo through a messaging app can create a different copy from the original stored on your phone. The result may depend on the app version, sharing method and whether you send an image as a photo or as a document.",
    toolPath: "/metadata-cleaner",
    sections: [
      ["Does WhatsApp keep the original photo metadata?", ["Messaging services may resize, recompress or otherwise process images shared through their photo workflows. These processes can change the metadata in the delivered copy, but behavior can vary by app version and sharing method.", "Sending a file as a document may preserve more of the original file than sending it through the standard photo workflow. Do not assume either method always preserves or removes every metadata field."]],
      ["The sent copy and your original are different files", ["A messaging app's handling of an uploaded copy does not normally rewrite the original photo in your phone's camera roll. If you need to know what information is embedded in the original, inspect that original file separately.", "The recipient may save a copy that differs from the one you selected. For sensitive sharing, check the actual exported or received file rather than relying on assumptions about the app."]],
      ["How to check a photo before sending it", ["Open the exact JPEG, PNG or WebP image in CleanExif's Metadata Cleaner or Privacy Scanner. Review readable GPS, camera, date and other metadata fields before sharing.", "If you decide to remove common embedded metadata, create a separate clean copy and inspect that downloaded copy. Keep the original if you need its capture information."]],
      ["A safer sharing habit", ["Use the sharing method appropriate to your needs, review the app's current privacy and media settings, and avoid relying on a messaging service as your only metadata-cleaning step.", "CleanExif processes selected supported images locally in your browser. Its readable metadata check is useful for a practical review, but it is not a forensic guarantee for every possible file structure."]]
    ,
      ["Compression, HD quality and metadata are different questions", "WhatsApp's help centre describes Standard and HD media quality options and notes that shared media may be compressed. That documentation explains image quality and delivery; it does not establish a universal rule for every EXIF, GPS, IPTC or XMP field in every message type. Do not infer metadata removal from a smaller file, a different resolution or the HD label."]]
  ,
    sources: [
      ["WhatsApp Help Center: About HD photos and videos", "https://faq.whatsapp.com/759301289012856"],
      ["WhatsApp Help Center: How to send media, contacts or location", "https://faq.whatsapp.com/453914586839706/?cms_platform=iphone&locale=en_US"]
    ]
  },
  {
    slug: "how-to-remove-photo-metadata-on-windows",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "How to Remove Photo Metadata on Windows",
    category: "Desktop Privacy",
    readTime: "4 min read",
    description: "Compare Windows file properties with a broader image re-export workflow, then verify the exact copy before sharing.",
    intro: "Windows can display some image properties, and certain file types expose a Remove Properties and Personal Information option. These controls are useful, but they do not necessarily cover every metadata family or every image format.",
    toolPath: "/metadata-cleaner",
    sections: [
      ["View image details in Windows", ["In File Explorer, right-click an image and open Properties, then select the Details tab. Windows may show fields such as camera model, dimensions, date taken and other properties when they are available.", "The fields shown depend on the file format and metadata Windows can read. An empty or short list does not prove that the image contains no other metadata."]],
      ["Understand the Remove Properties option", ["On supported files, the Details tab may offer Remove Properties and Personal Information. Windows can provide options to create a copy with selected properties removed or remove selected properties from the file.", "The available controls vary by file type and Windows version. They should not be treated as a guarantee that all EXIF, GPS, IPTC, XMP or application-specific data has been removed."]],
      ["Create a separate clean image copy", ["For a browser-based workflow, select a supported JPEG, PNG or WebP image in CleanExif's Metadata Cleaner. Review the readable fields, then create a separate re-encoded copy if you want to remove common embedded metadata.", "The source image is not overwritten. The export may differ in file size and, for lossy formats, image quality can change slightly."]],
      ["Verify before sharing", ["Inspect the downloaded output—not only the original—with a metadata reader. For sensitive material, compare the result with another reputable tool and review the visible image for identifying details.", "CleanExif checks readable metadata after export, but that check is not a forensic certification of every possible hidden or proprietary data structure. Keep an untouched original when capture information matters."]]
    ,
      ["A careful Windows workflow", "Use File Explorer's Details view as an initial inspection, not a complete metadata audit. The fields shown depend on the image format, Windows components and available metadata handlers. If your version of Windows offers a Remove Properties option for the selected file, read the choices carefully and prefer creating a separate copy instead of modifying the only original."],
      ["Do not confuse file properties with every embedded data block", ["Windows Explorer displays properties that Windows and the installed file handlers recognize. It is a convenient first check, but it is not a complete inventory of EXIF, IPTC, XMP, colour profiles, comments or application-specific structures. A field that is not displayed may still exist in a format the current property handler does not expose.","The safest process is to preserve the original, create a separate output, and then inspect that output with a dedicated metadata reader. If your Windows version offers a removal dialog, read its options carefully and confirm whether it removes selected properties or creates a separate copy. Do not promise that one Windows menu action removes every possible metadata family."]]]
  ,
    sources: [
      ["Windows Central: How to edit image metadata on Windows 11 and Windows 10", "https://www.windowscentral.com/software-apps/windows-11/how-to-edit-image-metadata-on-windows-11"]
    ]
  },
  {
    slug: "photo-metadata-vs-exif-difference",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "Photo Metadata vs EXIF: What Is the Difference?",
    category: "Photo Metadata",
    readTime: "4 min read",
    description: "Learn how EXIF fits into the wider set of information an image file may contain, including IPTC, XMP and other metadata.",
    intro: "EXIF is one type of image metadata, not a synonym for every detail stored in a photo. Understanding the difference helps you choose the right inspection and privacy workflow.",
    toolPath: "/privacy-scanner",
    sections: [
      ["What is image metadata?", ["Image metadata is information stored alongside an image's pixel data. Depending on the file and the software that created it, metadata may describe capture settings, location, authorship, editing history, color handling or other properties.", "Some metadata is useful for organizing and editing a photo. Other fields may disclose details you would rather not share publicly."]],
      ["EXIF is one metadata family", ["EXIF commonly stores camera make and model, lens information, exposure settings, capture date and time, orientation and sometimes GPS coordinates.", "Not every photo contains all of these fields. A phone, camera, editing app or export setting may add, rewrite or remove different EXIF values."]],
      ["What are IPTC and XMP?", ["IPTC fields are often used for captions, creator information, copyright and editorial descriptions. XMP is a flexible metadata framework used by many creative applications to store descriptive and workflow information.", "A file may contain EXIF, IPTC and XMP together, only one of them, or none of the fields a particular reader supports. Applications can also store proprietary information."]],
      ["How to inspect the different fields", ["Use an image metadata reader that checks more than one metadata family. CleanExif's Privacy Scanner and Metadata Cleaner display the supported readable fields they detect in JPEG, PNG and WebP images.", "If a field is not shown, that means the current parser did not return it; it does not establish that every possible metadata structure is absent."]],
      ["Choose whether to preserve or remove metadata", ["Photographers may want to preserve capture settings and authorship information. Before publishing a sensitive image, you may prefer to create a separate copy without common embedded metadata.", "Keep an untouched original when its capture details matter, and independently inspect any exported copy before relying on it for a sensitive purpose."]]
    ,
      ["A quick comparison of common metadata families", "EXIF is commonly used for camera and capture information such as device model, exposure and timestamps. IPTC is often used for descriptive captions, creator credits, rights and editorial details. XMP is a flexible framework that applications can use for descriptive fields and editing workflows. ICC profiles are different again: they describe colour characteristics rather than who took a picture or where it was captured."]]
  ,
    sources: [
      ["Library of Congress: JPEG with EXIF metadata", "https://www.loc.gov/preservation/digital/formats/fdd/fdd000147.shtml"]
    ]
  },
  {
    slug: "how-to-scan-photo-metadata-for-privacy",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "How to Scan Photo Metadata for Privacy Before Sharing",
    category: "Image Privacy Scanner",
    readTime: "4 min read",
    description: "Learn how to review readable GPS, camera, date and author fields with an image privacy scanner before you share a photo.",
    intro: "A photo can reveal more than its visible content. A metadata scan helps you review information stored in the image file, but the result depends on the fields the file contains and the metadata formats the scanner can read.",
    toolPath: "/privacy-scanner",
    sections: [
      ["What can a photo privacy scan reveal?", ["Depending on the image, readable metadata may include GPS coordinates, camera make and model, capture date and time, author or copyright fields, software information and other properties. Not every image contains all of these fields.", "A scanner reads the metadata supported by its parser. It does not assess every possible proprietary, malformed or hidden data structure, and an empty result is not proof that a file is completely free of metadata."]],
      ["How to scan an image with CleanExif", ["Open the CleanExif Image Privacy Scanner and choose the exact JPEG, PNG or WebP file you intend to share. The selected file is read in your browser; review the available metadata and privacy-related findings shown by the tool.", "Check the GPS and location section first if location privacy is your concern. Then review camera, date, author, copyright and software fields. The fields displayed depend on what is embedded in that specific file."]],
      ["What should you do with the results?", ["If the scan shows information you do not want to publish, use a suitable cleaning workflow to create a separate image copy. CleanExif's Metadata Cleaner re-encodes supported images to remove common embedded metadata; the export can also change file size and, for lossy formats, image quality slightly.", "Download and inspect the exported copy—not just the original. For sensitive work, compare it with another reputable metadata reader and keep an untouched original when capture information matters."]],
      ["Metadata is only one privacy layer", ["A clean metadata report cannot hide details visible in the pixels. Faces, street signs, documents, reflections and recognizable landmarks may still identify a person or place. Review the image itself before publishing it."]]
    ,
      ["How to interpret a scan without overreacting", "Not every field is a privacy risk. A camera make, exposure value or image orientation may be harmless in your context; a precise location, personal author name or timestamp linked to a sensitive event may deserve closer attention. Decide based on the audience and purpose of the image, rather than treating every metadata field as dangerous."]]
  ,
    sources: [
      ["Library of Congress: JPEG with EXIF metadata", "https://www.loc.gov/preservation/digital/formats/fdd/fdd000147.shtml"]
    ]
  },
  {
    slug: "how-to-edit-exif-metadata-in-jpeg",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "How to Edit EXIF Metadata in a JPEG Photo",
    category: "EXIF Metadata Editor",
    readTime: "4 min read",
    description: "A practical guide to changing supported JPEG description, author, copyright and capture-time fields while keeping the original image.",
    intro: "EXIF metadata can help organize a photo and preserve useful capture details. When a field is missing or incorrect, a JPEG metadata editor can update supported values in a separate exported copy.",
    toolPath: "/metadata-editor",
    sections: [
      ["Which EXIF fields can you edit?", ["CleanExif's EXIF Metadata Editor supports a focused set of JPEG fields: Description, Artist or Author, Copyright, and Date & Time. You can also choose whether to remove GPS tags when saving.", "This is not a full editor for every camera-specific EXIF tag. The available fields are deliberately limited to the controls shown in the tool."]],
      ["Prepare the JPEG carefully", ["Keep an untouched copy of the original before making changes. Select a JPEG or JPG image in the EXIF Metadata Editor and review the values that the browser can read.", "The editor currently accepts JPEG files only. PNG and WebP editing are not supported by this workflow."]],
      ["Update and export the supported values", ["Enter the description, author, copyright or capture date values you want to store. The capture date must use the format YYYY:MM:DD HH:MM:SS. Check the values before saving, and enable GPS removal only if you want that supported location information removed.", "CleanExif creates a separate edited JPEG in your browser. It does not overwrite the selected original file."]],
      ["Verify the edited JPEG", ["Open the downloaded file in a separate metadata reader and confirm that the fields you changed have the expected values. Also check whether other metadata you want to preserve is still present.", "Metadata readers can display fields differently, and applications may rewrite metadata when saving. Keep the original as a backup if its capture details or edit history are important."]]
    ,
      ["Editing metadata safely", "Use descriptive fields for accurate information, not guesses. For example, enter a creator name only when it correctly identifies the person or organization responsible for the image, and use a copyright notice only when you have the rights to make that claim. Capture date and time can be sensitive to time-zone settings and camera clock accuracy, so check the intended value before saving."]]
  ,
    sources: [
      ["Library of Congress: JPEG with EXIF metadata", "https://www.loc.gov/preservation/digital/formats/fdd/fdd000147.shtml"]
    ]
  },
  {
    slug: "convert-jpg-png-webp-image-formats-online",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "How to Convert JPG, PNG and WebP Images Online",
    category: "Image Converter",
    readTime: "4 min read",
    description: "Understand the differences between JPG, PNG and WebP and choose an output format for websites, sharing and image workflows.",
    intro: "Choosing an image format affects file size, transparency, compatibility and visual quality. The best format depends on how the image will be used, not simply which extension is newest.",
    toolPath: "/converter",
    sections: [
      ["JPG, PNG and WebP: what is the difference?", ["JPG (JPEG) is commonly used for photographs and offers broad compatibility, but it uses lossy compression and does not support transparency. Repeated re-exports can reduce image quality.", "PNG supports lossless image data and transparency, making it useful for logos, interface graphics and screenshots. Photographic PNG files can be much larger than comparable JPEG files.", "WebP supports lossy and lossless compression and transparency. It can reduce file size for web delivery, but you should check that the apps and platforms in your workflow accept it."]],
      ["Choose a format for the job", ["For everyday photographs and broad compatibility, JPEG is often a practical choice. For graphics that need transparency or exact pixel preservation, PNG may be more appropriate. For web images where smaller downloads matter, WebP is worth testing.", "Always compare the exported image at its intended display size. A smaller file is not automatically better if compression artifacts are visible or transparency is lost."]],
      ["Convert an image with CleanExif", ["Open the CleanExif Image Converter, choose the Images workflow, select the source format and the output format, then add a supported image. Review the available quality options and convert the file in your browser.", "The converter supports only the formats and options currently shown as available in the interface. Browser support can affect which encoders are available. CleanExif does not upload the selected media to its processing servers."]],
      ["Check the output before using it", ["Confirm the downloaded file extension, dimensions, transparency and visual quality. If the image contains sensitive metadata, remember that format conversion and metadata cleaning are different tasks; inspect the output and use a dedicated cleaning workflow when needed.", "Keep your source image until you have confirmed the converted copy works in the destination app or website."]]
    ,
      ["Choose the output format based on the image—not just file size", "JPEG is usually practical for photographs when broad compatibility matters, but it uses lossy compression and does not support transparency. PNG is useful for screenshots, interface graphics and images that need transparency or lossless pixel preservation, though it can produce larger files. WebP supports both lossy and lossless compression and transparency, but confirm that the software or destination you use accepts it."]]
  ,
    sources: [
      ["MDN: Image file type and format guide", "https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types"],
      ["Google Developers: WebP image format", "https://developers.google.com/speed/webp"]
    ]
  },
  {
    slug: "reduce-image-file-size-online",
    publishedDate: "2026-12-08",
    modifiedDate: "2026-12-17",
    title: "How to Reduce Image File Size Online Without Guesswork",
    category: "Image Size Reducer",
    readTime: "4 min read",
    description: "Learn how image dimensions, format and compression quality affect file size, then create a smaller copy with CleanExif.",
    intro: "Large images can slow down web pages and exceed upload limits. Reducing file size is a balance between pixel dimensions, image format and compression quality.",
    toolPath: "/image-size-reducer",
    sections: [
      ["Why is an image file so large?", ["File size depends on pixel dimensions, image content, format, compression settings and embedded data. A high-resolution photograph with fine detail usually needs more data than a simple graphic.", "Changing the file format alone may not make an image smaller. The result depends on the encoder and quality settings used for export."]],
      ["Choose a sensible reduction method", ["If the image is displayed at a small size, reducing its pixel dimensions can lower file size substantially. For photographs, a lossy format such as JPEG or WebP can offer smaller files, but lower quality settings may introduce visible artifacts.", "For logos, screenshots or graphics with sharp edges and transparency, PNG or a lossless workflow may be preferable. Check the result at the size where people will actually view it."]],
      ["Use CleanExif Image Size Reducer", ["Open the Image Size Reducer and select your image. Choose a preset target, enter a custom KB or MB size, or select a percentage reduction. Where available, adjust output quality and dimensions, then review the resulting file size before downloading.", "The tool processes supported images locally in your browser. Browser encoder support varies, so an output format may not be available in every browser."]],
      ["Verify quality and keep the original", ["Compare the before-and-after dimensions and inspect fine text, edges, gradients and photographic detail. If the target cannot be reached without unacceptable quality loss, use a larger target size or preserve more pixels.", "Download the optimized copy only after checking it. Keep the original image so you can create a different export later."]]
    ,
      ["A practical quality-control checklist", "Before reducing an image, note its original dimensions and file size. Decide whether the destination needs the full pixel dimensions or only a smaller display size. If the image is a photograph, a lossy format and moderate quality setting may reduce bytes; for text, screenshots and sharp graphics, excessive lossy compression can make edges and small lettering look poor."]]
  ,
    sources: [
      ["MDN: Image file type and format guide", "https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types"],
      ["web.dev: Choose the right image format", "https://web.dev/articles/choose-the-right-image-format"]
    ]
  }
];

function BlogPage({ slug }: { slug?: string }) {
  const article = blogArticles.find(item => item.slug === slug);
  const isArticle = Boolean(slug && article);
  const title = article?.title ?? (slug ? "Article not found" : "The CleanExif Blog");
  const description = article?.description ?? (slug ? "This CleanExif article could not be found." : "Practical guides to EXIF data, photo metadata, GPS privacy and safer image sharing.");
  const publishedDate = article?.publishedDate;
  const modifiedDate = article?.modifiedDate ?? publishedDate;
  useEffect(() => {
    const canonical = SITE_ORIGIN + window.location.pathname;
    document.title = title + " | CleanExif";
    const setMeta = (selector: string, attribute: string, value: string) => {
      let element = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement("meta");
        const match = selector.match(/\[(name|property)="([^"]+)"\]/);
        if (match) element.setAttribute(match[1], match[2]);
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[property="og:type"]', "content", isArticle ? "article" : "website");
    setMeta('meta[property="og:title"]', "content", title + " | CleanExif");
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", canonical);
    setMeta('meta[name="twitter:title"]', "content", title + " | CleanExif");
    setMeta('meta[name="twitter:description"]', "content", description);
    let canonicalLink = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement("link");
      canonicalLink.rel = "canonical";
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonical;
    document.getElementById("blog-article-schema")?.remove();
    document.getElementById("blog-breadcrumb-schema")?.remove();
    if (article) {
      const schema = document.createElement("script");
      schema.id = "blog-article-schema";
      schema.type = "application/ld+json";
      schema.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Article",
        headline: article.title,
        description: article.description,
        ...(publishedDate ? { datePublished: publishedDate } : {}),
        ...(modifiedDate ? { dateModified: modifiedDate } : {}),
        author: { "@type": "Organization", name: "CleanExif", url: SITE_ORIGIN + "/about" },
        publisher: { "@type": "Organization", name: "CleanExif", url: SITE_ORIGIN + "/about" },
        mainEntityOfPage: canonical
      });
      document.head.appendChild(schema);
    }
    const breadcrumb = document.createElement("script");
    breadcrumb.id = "blog-breadcrumb-schema";
    breadcrumb.type = "application/ld+json";
    breadcrumb.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGIN + "/" },
        { "@type": "ListItem", position: 2, name: "Blog", item: window.location.origin + "/blog" },
        ...(article ? [{ "@type": "ListItem", position: 3, name: article.title, item: canonical }] : [])
      ]
    });
    document.head.appendChild(breadcrumb);
    if (slug && !article) {
      let robots = document.head.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
      if (!robots) {
        robots = document.createElement("meta");
        robots.name = "robots";
        document.head.appendChild(robots);
      }
      robots.content = "noindex, follow";
    }
    return () => {
      document.getElementById("blog-article-schema")?.remove();
      document.getElementById("blog-breadcrumb-schema")?.remove();
    };
  }, [title, description, article, isArticle, slug]);
  const relatedArticleSlugs: Record<string, string[]> = {
    "inspect-photo-metadata-online": ["what-is-exif-data-in-photos", "does-instagram-remove-exif-data", "cleanexif-image-privacy-workflow"],
    "remove-exif-data-from-jpg-png-webp": ["cleanexif-image-privacy-workflow", "what-is-exif-data-in-photos", "does-instagram-remove-exif-data"],
    "remove-gps-location-from-photos": ["how-to-remove-location-data-from-iphone-photos", "what-is-exif-data-in-photos", "cleanexif-image-privacy-workflow"],
    "add-watermark-to-photos-online": ["cleanexif-image-privacy-workflow", "inspect-photo-metadata-online", "remove-exif-data-from-jpg-png-webp"],
    "cleanexif-image-privacy-workflow": ["remove-exif-data-from-jpg-png-webp", "inspect-photo-metadata-online", "remove-gps-location-from-photos"],
    "does-instagram-remove-exif-data": ["what-is-exif-data-in-photos", "remove-exif-data-from-jpg-png-webp", "cleanexif-image-privacy-workflow"],
    "what-is-exif-data-in-photos": ["inspect-photo-metadata-online", "does-instagram-remove-exif-data", "remove-gps-location-from-photos"],
    "how-to-remove-location-data-from-iphone-photos": ["remove-gps-location-from-photos", "what-is-exif-data-in-photos", "cleanexif-image-privacy-workflow"],
    "remove-photo-metadata-on-android": ["remove-gps-location-from-photos", "remove-exif-data-from-jpg-png-webp", "what-is-exif-data-in-photos"],
    "how-to-scan-photo-metadata-for-privacy": ["inspect-photo-metadata-online", "photo-metadata-vs-exif-difference", "remove-exif-data-from-jpg-png-webp"],
    "how-to-edit-exif-metadata-in-jpeg": ["photo-metadata-vs-exif-difference", "inspect-photo-metadata-online", "remove-photo-metadata-on-windows"],
    "convert-jpg-png-webp-image-formats-online": ["reduce-image-file-size-online", "remove-exif-data-from-jpg-png-webp", "cleanexif-image-privacy-workflow"],
    "reduce-image-file-size-online": ["convert-jpg-png-webp-image-formats-online", "add-watermark-to-photos-online", "cleanexif-image-privacy-workflow"]
  };
  const related = article ? (relatedArticleSlugs[article.slug] ?? [])
    .map(relatedSlug => blogArticles.find(item => item.slug === relatedSlug))
    .filter((item): item is typeof blogArticles[number] => Boolean(item)) : [];
  return <div className="blog-page">
    <SiteHeader />
    <main className="container blog-content">
      <a className="blog-back" href="/blog">← All articles</a>
      {article ? <article className="blog-article">
        <span className="eyebrow">CLEANEXIF GUIDES · UPDATED {modifiedDate}</span>
        {article.image && <div className="blog-article-cover"><img src={article.image} alt={article.title} width={1200} height={675} decoding="async" /></div>}
        <h1>{article.title}</h1>
        <div className="blog-article-meta"><span>{article.category}</span><span>{article.readTime}</span><span>Published by CleanExif</span>{modifiedDate && <time dateTime={modifiedDate}>Updated {new Date(modifiedDate + "T00:00:00").toLocaleDateString("en", {year:"numeric",month:"short",day:"numeric"})}</time>}</div>
        <p className="blog-lead">{article.intro}</p>
        <div className="blog-body">{article.sections.map(([heading, paragraphs, bullets]: any) => <section key={heading}>
          <h2>{heading}</h2>
          {(Array.isArray(paragraphs) ? paragraphs : paragraphs ? [paragraphs] : []).map((paragraph: string, index: number) => <p key={index}>{paragraph}</p>)}
          {bullets && <ul>{bullets.map((item: string) => <li key={item}>{item}</li>)}</ul>}
        </section>)}</div>
        {"sources" in article && Array.isArray(article.sources) && article.sources.length > 0 && <section className="blog-sources"><h2>Official references</h2><ul>{article.sources.map((source: string[]) => { const [label, url] = source; return <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>; })}</ul></section>}
<div className="blog-cta"><h2>Inspect and clean your photos</h2><p>Check readable metadata and create a fresh copy of supported images in your browser.</p><a className="button button-primary" href={"toolPath" in article ? article.toolPath : "/"}>{"toolPath" in article ? "Open the relevant CleanExif tool →" : "Open the free tool →"}</a></div>
        <section className="blog-related"><h2>Related guides</h2><div className="blog-related-grid">{related.map(item => <a className="blog-related-card" href={"/blog/" + item.slug} key={item.slug}><b>{item.title}</b><span>Read guide →</span></a>)}</div></section>
</article> : slug ? <section className="blog-not-found"><h1>Article not found</h1><p>This page may have moved or the address may be incorrect.</p><a className="button button-primary" href="/blog">Browse all guides</a></section> : <>
        <section className="blog-hero">
          <div className="blog-hero-copy"><span className="eyebrow">CLEANEXIF KNOWLEDGE HUB</span><h1 className="blog-heading">Photo Privacy, Made Clear.</h1><p className="blog-lead">Practical guides for inspecting image metadata, creating clean copies and using CleanExif tools with confidence.</p><div className="blog-categories"><span>How To</span><span>Privacy</span><span>CleanExif Tools</span></div></div>
          <img src="/blog/cleanexif-workflow.svg" alt="CleanExif image workflow illustration" width={1200} height={720} fetchPriority="high" decoding="async" />
        </section>
        <section className="blog-featured"><div className="blog-section-heading"><div><span className="eyebrow">START HERE</span><h2>Featured Guides</h2></div><span>Built around the tools on CleanExif</span></div>
          <div className="blog-featured-grid">{blogArticles.slice(-3).reverse().map((item)=><article className={"blog-card blog-featured-card" + (!item.image ? " blog-card-no-image" : "")} key={item.slug}>{item.image && <a className="blog-card-image" href={"/blog/"+item.slug}><img src={item.image} alt={item.title} width={800} height={450} loading="lazy" decoding="async"/></a>}<div className="blog-card-copy"><span className="blog-card-category">{item.category} · {item.readTime}</span><h3><a href={"/blog/"+item.slug}>{item.title}</a></h3><p>{item.description}</p><a className="blog-read" href={"/blog/"+item.slug}>Read guide <ArrowRight size={14}/></a></div></article>)}</div>
        </section>
        <section className="blog-all-guides"><div className="blog-section-heading"><div><span className="eyebrow">THE LIBRARY</span><h2>All CleanExif Guides</h2></div><span>{blogArticles.length} practical articles</span></div>
          <div className="blog-grid">{blogArticles.map((item,index)=><article className={"blog-card" + (!item.image ? " blog-card-no-image" : "")} key={item.slug}>{item.image && <a className="blog-card-image" href={"/blog/"+item.slug}><img src={item.image} alt={item.title} width={800} height={450} loading="lazy" decoding="async"/></a>}<div className="blog-card-copy"><span className="blog-card-number">GUIDE 0{index+1} · {item.category}</span><h3><a href={"/blog/"+item.slug}>{item.title}</a></h3><p>{item.description}</p><a className="blog-read" href={"/blog/"+item.slug}>Read article <ArrowRight size={14}/></a></div></article>)}</div>
        </section>
      </>}
    </main>
    <Footer />
  </div>;
}


function DemoPage() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);
  const steps = [
    { title: "A photo can carry hidden details", description: "This synthetic sample contains example camera, capture-time and GPS metadata. Nothing here comes from a real person or device.", action: "Inspecting sample photo", detail: "Sample loaded · 1200 × 800 · JPEG" },
    { title: "Inspect the metadata", description: "CleanExif reads supported metadata locally in your browser, so you can see what may be shared with an image.", action: "Reading image metadata", detail: "Camera: CleanExif Demo Camera · Model: CE-X1 Synthetic · Date: 26 Nov 2026 · GPS: 31.5204° N, 74.3587° E" },
    { title: "Spot the location disclosure", description: "Location tags can reveal where a photo was captured. This sample uses fictional coordinates around Lahore only for demonstration.", action: "GPS location detected", detail: "31.5204° N, 74.3587° E · Synthetic demo coordinates" },
    { title: "Remove supported metadata", description: "The image is re-encoded in your browser to create a clean copy. The original sample remains unchanged.", action: "Re-encoding image locally", detail: "EXIF · GPS · IPTC · XMP — supported metadata removed" },
    { title: "Verify the clean copy", description: "CleanExif re-reads the exported copy to check for readable privacy-related metadata fields.", action: "Verification complete", detail: "0 readable privacy metadata fields detected in this demo copy" }
  ];
  useEffect(() => {
    if (!playing || finished) return;
    const timer = window.setTimeout(() => {
      setStep(current => {
        if (current >= steps.length - 1) { setPlaying(false); setFinished(true); return current; }
        return current + 1;
      });
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [playing, finished, step]);
  const restart = () => { setStep(0); setFinished(false); setPlaying(true); };
  const goNext = () => { if (step >= steps.length - 1) { setFinished(true); setPlaying(false); } else setStep(value => value + 1); };
  const current = steps[step];
  return <div className="demo-page">
    <SiteHeader />
    <main className="demo-main">
      <div className="demo-intro"><span className="demo-label"><span className="demo-live-dot" /> INTERACTIVE WALKTHROUGH</span><br/><span className="eyebrow">SEE HOW IT WORKS</span><h1>CleanExif, <span>in action.</span></h1><p>A guided, animated walkthrough using a synthetic sample photo. No upload, account or real personal data required.</p></div>
      <section className="demo-stage" aria-label="Animated CleanExif walkthrough">
        <div className="demo-stage-top"><span><span className="demo-live-dot" /> LIVE PRODUCT WALKTHROUGH</span><span>STEP 0{step + 1} / 0{steps.length}</span></div>
        <div className="demo-stage-body">
          <div className="demo-photo-wrap"><div className="demo-photo"><div className="demo-photo-sun" /><div className="demo-photo-hill hill-one" /><div className="demo-photo-hill hill-two" /><div className="demo-photo-caption">CLEANEXIF SAMPLE</div></div><div className={"demo-scan-line scan-step-" + step} /></div>
          <div className="demo-console"><div className="demo-console-head"><span className="demo-console-icon"><ShieldCheck size={19}/></span><div><b>Privacy inspection</b><small>All processing stays in this demo experience</small></div><span className="demo-status">{finished ? "Verified" : "Running"}</span></div>
            <h2 key={current.title}>{current.title}</h2><p>{current.description}</p>
            <div className="demo-progress"><span style={{width: ((step + 1) / steps.length * 100) + "%"}} /></div>
            <div className="demo-log"><span className="demo-log-dot"/><div><b>{current.action}</b><small>{current.detail}</small></div></div>
            <div className="demo-metadata-grid">
              <div className={step >= 1 ? "revealed" : ""}><Camera size={16}/><span>Camera</span><b>{step >= 1 ? "CE-X1" : "Waiting"}</b></div>
              <div className={step >= 1 ? "revealed" : ""}><Fingerprint size={16}/><span>Date & time</span><b>{step >= 1 ? "26 Nov 2026" : "Waiting"}</b></div>
              <div className={step >= 2 ? "revealed warning" : ""}><MapPin size={16}/><span>GPS location</span><b>{step >= 2 ? (step >= 3 ? "Removed" : "Detected") : "Waiting"}</b></div>
              <div className={step >= 4 ? "revealed success" : ""}><CheckCircle2 size={16}/><span>Verification</span><b>{step >= 4 ? "0 fields left" : "Pending"}</b></div>
            </div>
          </div>
        </div>
        <div className="demo-controls"><div className="demo-timeline">{steps.map((item,index)=><button key={item.title} className={index===step?"active":index<step?"done":""} onClick={()=>{setStep(index);setFinished(false);setPlaying(false);}} aria-label={"Go to step "+(index+1)}><span/>{index+1}</button>)}</div>
          <div className="demo-control-buttons"><button className="button button-secondary" onClick={restart}><RefreshCw size={16}/> Restart</button><button className="button button-primary" onClick={()=>{if(finished)restart();else if(playing)setPlaying(false);else setPlaying(true);}}>{playing ? "Pause walkthrough" : finished ? "Play again" : "Resume"} <ArrowRight size={16}/></button><button className="button button-secondary" onClick={goNext} disabled={finished}>Next step</button></div>
        </div>
      </section>
      <div className="demo-disclaimer"><ShieldCheck size={17}/><span><b>Demonstration only.</b> Metadata and coordinates are synthetic examples. The walkthrough illustrates the workflow; it does not process or upload a real photo.</span></div>
      <div className="demo-bottom-link"><a href="/metadata-cleaner#tool">Ready to inspect your own image? Start cleaning <ArrowRight size={16}/></a></div>
    </main>
    <SiteFooter />
  </div>;
}


type RepeatWatermarkSettings = { text: string; opacity: number; size: number; spacing: number; rotation: number; color: "white" | "charcoal" };
type WatermarkFile = { id: string; file: File; url: string; width: number; height: number; output?: Blob; outputUrl?: string; downloaded?: boolean };
function WatermarkPage() {
  const { limits, email, isPaid, dailyUsage, consumeImage, isLocked, resetCountdown, loading: planLoading } = usePlanAccess("watermark");
  const [files, setFiles] = useState<WatermarkFile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [settings, setSettings] = useState<RepeatWatermarkSettings>({ text: "@Mudassar", opacity: 28, size: 34, spacing: 190, rotation: -28, color: "white" });
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [addingFiles, setAddingFiles] = useState(false);
  const [addProgress, setAddProgress] = useState({ done: 0, total: 0 });
  const [exportProgress, setExportProgress] = useState({ done: 0, total: 0, stage: "" });
  const [exportFailures, setExportFailures] = useState<{ name: string; reason: string }[]>([]);
  const [notice, setNotice] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const active = files.find(file => file.id === activeId) ?? files[0] ?? null;
  const filesRef = useRef<WatermarkFile[]>([]);
  useEffect(() => {
    if (!files.length) return;
    const frame = window.requestAnimationFrame(() => document.getElementById("watermark-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return () => window.cancelAnimationFrame(frame);
  }, [files.length]);
  filesRef.current = files;
  const clearAllFiles = () => {
    if (busy || addingFiles) return;
    files.forEach(file => {
      URL.revokeObjectURL(file.url);
      if (file.outputUrl) URL.revokeObjectURL(file.outputUrl);
    });
    setFiles([]);
    setActiveId(null);
    setPreviewUrl(null);
    setNotice("All selected images have been removed.");
    if (inputRef.current) inputRef.current.value = "";
  };
  useEffect(() => () => filesRef.current.forEach(file => { URL.revokeObjectURL(file.url); if (file.outputUrl) URL.revokeObjectURL(file.outputUrl); }), []);
  const addFiles = async (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (!incoming.length || addingFiles || busy) return;
    if (planLoading) { setNotice("Checking your account plan. Please try again in a moment."); return; }
    setAddingFiles(true);
    const accepted = incoming.filter(file => ACCEPTED.includes(imageMimeForFile(file)) && file.size <= limits.maxFileMB * 1024 * 1024);
    const records: WatermarkFile[] = [];
    const errors: string[] = incoming.length - accepted.length ? ["Unsupported files or files over your "+limits.maxFileMB+" MB per-file limit were skipped."] : [];
    const existingBytes = files.reduce((sum,file)=>sum+file.file.size,0);
    setAddProgress({ done: 0, total: accepted.length });
    try {
      for (const file of accepted) {
        if (files.length + records.length >= limits.maxImages) { errors.push("Your "+limits.name+" plan allows "+limits.maxImages+" images per batch. Upgrade to add more."); break; }
        const selectedBytes = records.reduce((sum,item)=>sum+item.file.size,0);
        if (existingBytes + selectedBytes + file.size > limits.totalMB * 1024 * 1024) { errors.push("Your "+limits.name+" plan allows "+limits.totalMB+" MB total per batch. Upgrade for more capacity."); break; }
        try {
          const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
          try {
            if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) {
              throw new Error("This image exceeds the 40-megapixel browser processing limit.");
            }
            const record = { id: crypto.randomUUID(), file, url: URL.createObjectURL(file), width: bitmap.width, height: bitmap.height };
            records.push(record);
          } finally {
            bitmap.close();
          }
        } catch { errors.push(file.name + ": could not read image."); }
        setAddProgress(previous => ({ ...previous, done: previous.done + 1 }));
      }
      setFiles(previous => [...previous, ...records]);
      if (!activeId && records[0]) setActiveId(records[0].id);
      setNotice(errors.length ? (records.length ? records.length + " image(s) added. " : "") + errors.join(" ") : records.length + " image(s) ready.");
    } finally {
      setAddingFiles(false);
      setAddProgress({ done: 0, total: 0 });
    }
  };
  const renderWatermark = async (item: WatermarkFile, config: RepeatWatermarkSettings = settings): Promise<Blob> => {
    const bitmap = await createImageBitmap(item.file, { imageOrientation: "from-image" });
    try {
      if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) {
        throw new Error("This image exceeds the 40-megapixel browser processing limit.");
      }
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width; canvas.height = bitmap.height;
      const mime = imageMimeForFile(item.file);
      const ctx = canvas.getContext("2d", { alpha: mime !== "image/jpeg" });
      if (!ctx) throw new Error("Your browser could not prepare this image.");
      if (mime === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0,0,canvas.width,canvas.height); }
      ctx.drawImage(bitmap,0,0);
      const fontSize = Math.max(12, Math.round(Math.min(canvas.width,canvas.height) * config.size / 1000));
      const label = config.text.trim().slice(0,80);
      if (!label) throw new Error("Enter watermark text before exporting.");
      ctx.save();
      ctx.globalAlpha = config.opacity / 100;
      ctx.fillStyle = config.color === "white" ? "#ffffff" : "#20242b";
      ctx.font = "700 " + fontSize + "px Arial, Helvetica, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = config.color === "white" ? "rgba(0,0,0,.48)" : "rgba(255,255,255,.5)";
      ctx.shadowBlur = Math.max(1,fontSize * .12);
      const diagonal = Math.hypot(canvas.width,canvas.height);
      const labelWidth = ctx.measureText(label).width;
      // Space stamps by their measured text width, not merely by font size.
      // This prevents long names from colliding and producing the dense,
      // overlapping pattern seen in exported full-page screenshots.
      const stepX = Math.max(labelWidth + fontSize, labelWidth * config.spacing / 100);
      const stepY = Math.max(fontSize * 2.4, fontSize * config.spacing / 100 * 1.1);
      ctx.translate(canvas.width/2,canvas.height/2);
      ctx.rotate(config.rotation * Math.PI / 180);
      for (let y = -diagonal; y <= diagonal; y += stepY) {
        const row = Math.round((y + diagonal) / stepY);
        for (let x = -diagonal; x <= diagonal; x += stepX) {
          ctx.fillText(label, x + (row % 2 ? stepX/2 : 0), y);
        }
      }
      ctx.restore();
      const output = await new Promise<Blob>((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Image export failed.")),mime,.94));
      if (output.type !== mime) throw new Error("Your browser cannot export this image in its original format. Try a different browser or image format.");
      return output;
    } finally { bitmap.close(); }
  };
  useEffect(() => {
    let cancelled = false;
    let nextUrl: string | null = null;
    if (!active || !settings.text.trim()) {
      setPreviewUrl(null);
      return;
    }
    void renderWatermark(active, settings).then(blob => {
      if (cancelled) return;
      nextUrl = URL.createObjectURL(blob);
      setPreviewUrl(nextUrl);
    }).catch(() => setPreviewUrl(null));
    return () => {
      cancelled = true;
      if (nextUrl) URL.revokeObjectURL(nextUrl);
    };
  }, [active?.id, active?.file, settings.text, settings.opacity, settings.size, settings.spacing, settings.rotation, settings.color]);
  const exportOne = async (item: WatermarkFile) => {
    if (!email) { setNotice("Please sign in from Account before watermarking. Your selected images will remain in this tab."); return; }
    if (planLoading) { setNotice("Checking your account plan. Please try again in a moment."); return; }
    if (!dailyUsage) { setNotice("Daily allowance is unavailable. Refresh the page and try again."); return; }
    if (item.file.size > limits.maxFileMB * 1024 * 1024) { setNotice("This image exceeds your current " + limits.name + " per-file limit."); return; }
    if (isLocked) { setNotice("Daily limit reached. Your allowance resets in " + resetCountdown + "."); return; }
    if (!settings.text.trim()) { setNotice("Enter watermark text first."); return; }
    setBusy(true);
    try {
      const blob = await renderWatermark(item);
      await consumeImage();
      const url = URL.createObjectURL(blob);
      setFiles(previous => previous.map(file => file.id === item.id ? { ...file, output: blob, outputUrl: url } : file));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = "watermarked-" + item.file.name;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setFiles(previous => previous.map(file => file.id === item.id ? { ...file, downloaded: true } : file));
      setNotice("Watermark applied and download started: " + item.file.name + ".");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not export this image."); }
    finally { setBusy(false); }
  };
  const downloadWatermark = (item: WatermarkFile) => {
    if (!item.output || !item.outputUrl || item.downloaded) return;
    const anchor = document.createElement("a");
    anchor.href = item.outputUrl;
    anchor.download = "watermarked-" + item.file.name;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setFiles(previous => previous.map(file => file.id === item.id ? { ...file, downloaded: true } : file));
    setNotice("Download started: " + item.file.name + ".");
  };
  const exportAll = async () => {
    if (!files.length || busy) return;
    if (!email) { setNotice("Please sign in from Account before watermarking. Your selected images will remain in this tab."); return; }
    if (planLoading) { setNotice("Checking your account plan. Please try again in a moment."); return; }
    if (!dailyUsage) { setNotice("Daily allowance is unavailable. Refresh the page and try again."); return; }
    if (files.length > limits.maxImages) { setNotice("This batch exceeds your current " + limits.name + " image-count limit."); return; }
    if (files.some(item => item.file.size > limits.maxFileMB * 1024 * 1024)) { setNotice("One or more images exceed your current " + limits.name + " per-file limit."); return; }
    if (files.reduce((total, item) => total + item.file.size, 0) > limits.totalMB * 1024 * 1024) { setNotice("This batch exceeds your current " + limits.name + " combined batch-size limit."); return; }
    if (isLocked) { setNotice("Daily limit reached. Your allowance resets in " + resetCountdown + "."); return; }
    if (!settings.text.trim()) { setNotice("Enter watermark text first."); return; }
    setBusy(true);
    setExportFailures([]);
    setExportProgress({ done: 0, total: files.length, stage: "Applying watermark" });
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const usedZipNames = new Set<string>();
      const failedFiles: { name: string; reason: string }[] = [];
      let success = 0;
      let quotaReached = false;
      let stoppedReason = "";

      for (const item of files) {
        try {
          let output: Blob;
          try {
            output = await renderWatermark(item);
          } catch (error) {
            failedFiles.push({
              name: item.file.name,
              reason: error instanceof Error ? error.message : "Could not render this image.",
            });
            continue;
          }

          // Use a unique archive name so a rejected duplicate cannot remove an
          // earlier image that has already consumed a credit.
          const entryName = uniqueZipFilename("watermarked-" + item.file.name, usedZipNames).replace(/^clean-/, "");
          zip.file(entryName, output);
          try {
            // A file is kept in the ZIP only after its credit has been accepted.
            await consumeImage();
          } catch (error) {
            zip.remove(entryName);
            const message = error instanceof Error ? error.message : "Could not verify the daily allowance.";
            if (/daily limit reached/i.test(message)) quotaReached = true;
            else stoppedReason = message;
            break;
          }
          success++;
        } finally {
          setExportProgress(previous => ({
            ...previous,
            done: Math.min(files.length, previous.done + 1),
          }));
        }
      }

      setExportFailures(failedFiles);
      if (!success) {
        const reason = failedFiles.length
          ? "No images were exported. Review the failed-file report below."
          : quotaReached
            ? "Daily limit reached. Your allowance resets in " + resetCountdown + "."
            : stoppedReason || "No images could be exported.";
        setNotice(reason);
        return;
      }

      setExportProgress(previous => ({ ...previous, stage: "Building ZIP archive" }));
      const blob = await zip.generateAsync(
        { type: "blob" },
        metadata => setExportProgress({
          done: success,
          total: files.length,
          stage: "Building ZIP archive · " + Math.round(metadata.percent) + "%",
        }),
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "cleanexif-watermarked-images.zip";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);

      const messages = ["ZIP download started. " + success + " watermarked image(s) included."];
      if (failedFiles.length) messages.push(failedFiles.length + " image(s) skipped; see the failed-file report below.");
      if (quotaReached) messages.push("Daily limit reached; remaining images were not processed until your allowance resets.");
      if (stoppedReason) messages.push("Processing stopped: " + stoppedReason);
      setNotice(messages.join(" "));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not export images.");
    } finally {
      setBusy(false);
      setExportProgress({ done: 0, total: 0, stage: "" });
    }
  };
  return <div className="wm-page">
    <SiteHeader />
    <main className="container wm-main">
      <div className="wm-heading"><span className="eyebrow">FREE ONLINE WATERMARK MAKER</span><h1>Protect your photos.<br/><span>Your name, across every image.</span></h1><p>Add a repeating, diagonal copyright watermark across the full image. Preview the pattern and export privately in your browser.</p></div>
      <div className="wm-toolbar" aria-label="Watermark image controls">
        <button className="button button-outline wm-toolbar-add" onClick={()=>inputRef.current?.click()} disabled={busy || addingFiles}>
          <FilePlus2 size={17}/> {addingFiles ? "Adding images…" : "Add images"}
        </button>
        <div className={"wm-toolbar-quota" + (isLocked ? " is-locked" : "")} role="status" aria-live="polite">
          <b>{planLoading ? "Checking daily allowance…" : !email ? "Sign in required" : isLocked ? "Daily limit reached" : dailyUsage ? dailyUsage.remaining + " / " + dailyUsage.limit + " daily images left" : "Daily allowance unavailable"}</b>
          <span>{dailyUsage ? "Resets in " + resetCountdown : "Separate daily credits for this tool"}</span>
        </div>
        <button className="button button-outline wm-toolbar-clear" onClick={clearAllFiles} disabled={!files.length || busy || addingFiles} aria-label="Remove all selected images" title="Remove all selected images">
          <Trash2 size={18}/>
        </button>
      </div>
      <div className="wm-plan-banner"><div><b>{limits.name} plan · {dailyUsage ? dailyUsage.remaining + " / " + dailyUsage.limit + " daily images left" : email ? "Checking daily allowance…" : "Sign in to use daily credits"}</b><span>{files.length}/{limits.maxImages} images selected for this batch · {limits.totalMB} MB batch · {limits.maxFileMB} MB per file{email?" · "+email:""}</span><small>{dailyUsage ? (isLocked ? "Daily limit reached · Unlocks in " + resetCountdown : dailyUsage.used + " used today · Resets in " + resetCountdown) : "Watermark Maker has its own separate daily allowance."}</small></div><a className="button button-secondary" href="/plans">{isLocked ? "Daily limit reached · Upgrade" : files.length>=limits.maxImages || files.reduce((sum,file)=>sum+file.file.size,0)>=limits.totalMB*1024*1024 ? "Batch size reached" : isPaid?"View plan details":"View upgrade plans"} <ArrowRight size={14}/></a></div>
      <div id="watermark-editor" className={"wm-editor" + (dragging ? " wm-drag-active" : "")}
        onDragEnter={event => { event.preventDefault(); setDragging(true); }}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
        onDrop={event => { event.preventDefault(); setDragging(false); void addFiles(event.dataTransfer.files); }}>
        {dragging && <div className="wm-drop-overlay" aria-live="polite"><UploadCloud size={34}/><b>Drop images to add them</b><span>JPEG, PNG or WebP · Up to 25 MB each</span></div>}
        <section className="wm-controls">
          <div className="wm-panel-title"><b>Watermark settings</b><span>LIVE EDITOR</span></div>
          <label className="watermark-field"><span>Watermark text</span><input value={settings.text} maxLength={80} placeholder="@YourName or © Your Brand" onChange={event => setSettings(value => ({...value,text:event.target.value}))}/></label>
          <label className="watermark-field"><span>Opacity <b>{settings.opacity}%</b></span><input type="range" min="8" max="70" value={settings.opacity} onChange={event => setSettings(value => ({...value,opacity:Number(event.target.value)}))}/></label>
          <label className="watermark-field"><span>Text size <b>{settings.size}</b></span><input type="range" min="16" max="60" value={settings.size} onChange={event => setSettings(value => ({...value,size:Number(event.target.value)}))}/></label>
          <label className="watermark-field"><span>Pattern spacing <b>{settings.spacing}</b></span><input type="range" min="90" max="300" value={settings.spacing} onChange={event => setSettings(value => ({...value,spacing:Number(event.target.value)}))}/></label>
          <label className="watermark-field"><span>Rotation <b>{settings.rotation}°</b></span><input type="range" min="-60" max="60" value={settings.rotation} onChange={event => setSettings(value => ({...value,rotation:Number(event.target.value)}))}/></label>
          <div className="watermark-field"><span>Watermark color</span><div className="watermark-colors"><button type="button" className={settings.color==="white"?"selected":""} onClick={()=>setSettings(value=>({...value,color:"white"}))}><i className="watermark-swatch swatch-white"/> White</button><button type="button" className={settings.color==="charcoal"?"selected":""} onClick={()=>setSettings(value=>({...value,color:"charcoal"}))}><i className="watermark-swatch swatch-charcoal"/> Dark Charcoal</button></div></div>
          <button className="button button-primary wm-upload" onClick={()=>inputRef.current?.click()} disabled={busy || addingFiles}><FilePlus2 size={17}/> {addingFiles ? "Adding images…" : "Choose images"}</button>
          {addingFiles && <div className="wm-progress" role="status" aria-live="polite"><span>Preparing images · {addProgress.done}/{addProgress.total}</span><div><i style={{width:(addProgress.total ? addProgress.done/addProgress.total*100 : 0)+"%"}}/></div></div>}
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={event=>{if(event.target.files)void addFiles(event.target.files);event.target.value="";}}/>
          <p className="watermark-hint">JPEG, PNG and WebP · Up to {limits.maxFileMB} MB per image · Processing stays on your device.</p>
        </section>
        <section className="wm-preview-panel">
          <div className="wm-panel-title"><b>Full-image preview</b><span>{active ? active.width+" × "+active.height : "UPLOAD AN IMAGE"}</span></div>
          <div className="wm-canvas-preview">{active ? <img src={previewUrl || active.url} alt="Live watermark preview"/> : <div className="wm-empty"><ImageIcon size={42}/><b>Your image preview will appear here</b><span>Choose one or more photos to start</span><button className="button button-primary" onClick={()=>inputRef.current?.click()}>Choose images</button></div>}</div>
          {files.length>0 && <div className="wm-file-list">{files.map(file=><button key={file.id} className={active?.id===file.id?"selected":""} onClick={()=>setActiveId(file.id)}><img src={file.url} alt=""/><span>{file.file.name}</span><small>{file.width} × {file.height}</small></button>)}</div>}
          {busy && <div className="wm-progress wm-export-progress" role="status" aria-live="polite"><span>{exportProgress.stage || "Preparing export"} · {exportProgress.done}/{exportProgress.total}</span><div><i style={{width:(exportProgress.total ? exportProgress.done/exportProgress.total*100 : 0)+"%"}}/></div></div>}
          {active && <div className="wm-export-actions"><span>{files.length} image{files.length===1?"":"s"} selected</span><button className="button button-outline" onClick={()=>void exportOne(active)} disabled={busy || planLoading || isLocked || !email}><ShieldCheck size={16}/> {active.output ? "Reapply watermark" : "Apply watermark"}</button>{active.output && <button className="button button-outline" onClick={()=>downloadWatermark(active)} disabled={busy || !!active.downloaded}><Download size={16}/> {active.downloaded ? "Downloaded" : "Download current"}</button>}<button className="button button-primary" onClick={()=>void exportAll()} disabled={busy || planLoading || isLocked || !email}>{busy?"Applying watermark…": "Watermark all & download ZIP"} <ArrowRight size={15}/></button></div>}
        </section>
      </div>
      {notice && <p className="wm-notice" role="status">{notice}</p>}
      {exportFailures.length > 0 && <section className="wm-export-failures" aria-label="Watermark export failures">
        <b>Files skipped ({exportFailures.length})</b>
        <ul>{exportFailures.map((item, index) => <li key={item.name + index}><b>{item.name}</b><span> — {item.reason}</span></li>)}</ul>
      </section>}
      <p className="wm-privacy"><ShieldCheck size={17}/> Images are processed locally in your browser. Watermarks are permanently drawn into exported pixels; keep your original photos unchanged.</p>
      <Suspense fallback={<div className="container" role="status">Loading tool guide…</div>}><ToolPageDetails tool="watermark" /></Suspense>
    </main><Footer/>
  </div>;
}

function NotFoundPage() {
  return <div className="app-shell not-found-route">
    <SiteHeader />
    <main className="not-found-content container">
      <span className="eyebrow">CLEANEXIF</span>
      <p className="not-found-code">404</p>
      <h1>We couldn't find that page.</h1>
      <p>The address may be incorrect, or the page may have moved. Your files stay private—nothing was uploaded.</p>
      <div className="not-found-actions">
        <a className="button button-primary" href="/">Go to homepage <ArrowRight size={16}/></a>
        <a className="button button-outline" href="/converter">Open converter</a>
      </div>
    </main>
    <SiteFooter />
  </div>;
}

function App() {
  const { limits, email, loading: planLoading, dailyUsage, consumeImage, isLocked, resetCountdown } = usePlanAccess("metadata");
  const legalPath = window.location.pathname.replace(/^\/|\/$/g, "");
  const isMetadataCleanerPage = legalPath === "metadata-cleaner";
  if (legalPath === "admin") return <Suspense fallback={<div className="container" role="status">Loading admin…</div>}><AdminPage /></Suspense>;
  if (legalPath === "plans") return <Suspense fallback={<div className="container" role="status">Loading plans…</div>}><PlansPage /></Suspense>;
  if (legalPath === "payment") return <Suspense fallback={<div className="container" role="status">Loading payment page…</div>}><PaymentPage /></Suspense>;
  if (["account","login","signup"].includes(legalPath)) return <Suspense fallback={<div className="container" role="status">Loading account…</div>}><AccountPage initialMode={legalPath === "login" ? "signin" : legalPath === "signup" ? "signup" : undefined} /></Suspense>;
  if (legalPath === "demo") return <DemoPage />;
  if (legalPath === "watermark") return <WatermarkPage />;
  if (legalPath === "converter") return <Suspense fallback={<div className="container" role="status">Loading converter…</div>}><ConverterPage /></Suspense>;
  if (legalPath === "image-size-reducer") return <Suspense fallback={<div className="container" role="status">Loading Image Size Reducer…</div>}><ImageSizeReducerPage /></Suspense>;
  if (legalPath === "how-it-works" || legalPath === "privacy" || legalPath === "faq" || legalPath === "tools-guide" || legalPath === "about" || legalPath === "contact") return <Suspense fallback={<div className="container" role="status">Loading CleanExif information…</div>}><InfoPages type={legalPath} /></Suspense>;
  if (legalPath === "gps-remover") return <Suspense fallback={<div className="container" role="status">Loading GPS remover…</div>}><PrivacyTools mode="gps" /></Suspense>;
  if (legalPath === "privacy-scanner") return <Suspense fallback={<div className="container" role="status">Loading privacy scanner…</div>}><PrivacyTools mode="scanner" /></Suspense>;
  if (legalPath === "metadata-editor") return <Suspense fallback={<div className="container" role="status">Loading EXIF editor…</div>}><PrivacyTools mode="editor" /></Suspense>;
  if (legalPath === "blog") return <BlogPage />;
  if (legalPath.startsWith("blog/")) return <BlogPage slug={legalPath.slice(5)} />;
  if (["privacy-policy", "terms", "disclaimer", "cookie-policy"].includes(legalPath)) return <LegalPage type={legalPath} />;
  if (legalPath !== "" && !isMetadataCleanerPage) return <NotFoundPage />;
  const inputRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const heroHeadingRef = useRef<HTMLHeadingElement>(null);
  const workspaceHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousHasSelectionRef = useRef(false);
  const [items, setItems] = useState<ImageRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [addingFiles, setAddingFiles] = useState(false);
  const [addProgress, setAddProgress] = useState({ done: 0, total: 0 });
  const [busy, setBusy] = useState(false);
  const [cleaningStage, setCleaningStage] = useState("");
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [notice, setNotice] = useState("");
  const active = items.find(item => item.id === activeId) ?? items[0] ?? null;
  const metadataCategories = useMemo(() => getMetaCategories(active?.metadata ?? null), [active]);
  const metadataRows = useMemo(() => metadataCategories.flatMap(group => group.rows), [metadataCategories]);
  useEffect(() => {
    const hasSelection = items.length > 0;
    if (heroRef.current) heroRef.current.inert = hasSelection;
    if (hasSelection) {
      const frame = window.requestAnimationFrame(() => {
        document.getElementById("metadata-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
        workspaceHeadingRef.current?.focus({ preventScroll: true });
      });
      previousHasSelectionRef.current = true;
      return () => window.cancelAnimationFrame(frame);
    }
    if (previousHasSelectionRef.current) {
      const frame = window.requestAnimationFrame(() => heroHeadingRef.current?.focus({ preventScroll: true }));
      previousHasSelectionRef.current = false;
      return () => window.cancelAnimationFrame(frame);
    }
  }, [items.length]);
  const failedItems = useMemo(() => items.filter(item => !!item.cleanError && !item.cleaned), [items]);
  const noticeIsError = /unsupported format|larger than|plan allows|batch limit|could not read image|Could not clean|Batch download failed|No images could be cleaned|daily limit/i.test(notice);
  useEffect(() => {
    if (!notice || busy) return;
    const timeout = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timeout);
  }, [notice, busy]);
  const addFiles = useCallback(async (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (!incoming.length) return;
    if (planLoading) { setNotice("Checking your account plan. Please try again in a moment."); return; }
    setAddingFiles(true);
    setAddProgress({ done: 0, total: incoming.length });
    const valid: File[] = [];
    const errors: string[] = [];
    let totalSize = items.reduce((sum, item) => sum + item.file.size, 0);
    for (const file of incoming) {
      if (!ACCEPTED.includes(imageMimeForFile(file))) { errors.push(file.name + ": unsupported format"); continue; }
      if (file.size > limits.maxFileMB * 1024 * 1024) { errors.push(file.name + ": larger than your " + limits.maxFileMB + " MB per-file limit"); continue; }
      const metadataSelectionLimit = Math.min(limits.dailyImages, limits.maxImages);
      if (items.length + valid.length >= metadataSelectionLimit) { errors.push("The Metadata Inspector allows up to " + metadataSelectionLimit + " images per batch on your current plan."); break; }
      if (totalSize + file.size > limits.totalMB * 1024 * 1024) { errors.push(file.name + ": your " + limits.name + " plan allows " + limits.totalMB + " MB total per batch"); continue; }
      valid.push(file);
      totalSize += file.size;
    }
    setAddProgress({ done: 0, total: valid.length });
    const records: ImageRecord[] = [];
    for (const file of valid) {
      const id = (typeof crypto !== "undefined" && "randomUUID" in crypto) ? crypto.randomUUID() : String(Date.now()) + Math.random();
      let preview = "";
      let width = 0;
      let height = 0;
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        try {
          width = bitmap.width;
          height = bitmap.height;
          if (width * height > MAX_IMAGE_PIXELS) {
            errors.push(file.name + ": image exceeds the 40-megapixel browser processing limit");
          } else {
            preview = URL.createObjectURL(file);
          }
        } finally {
          bitmap.close();
        }
      } catch {
        errors.push(file.name + ": could not read image");
      }
      if (preview) {
        const metadata = await readMetadata(file);
        records.push({ id, file, preview, width, height, metadata, status: "ready" as const });
      }
      setAddProgress(previous => ({ ...previous, done: previous.done + 1 }));
    }
    const usable = records.filter(record => !!record.preview);
    setItems(previous => [...previous, ...usable]);
    if (!activeId && usable[0]) setActiveId(usable[0].id);
    setNotice(errors.length ? (usable.length ? usable.length + " image(s) added. " : "") + errors.slice(0, 3).join(" · ") + (errors.length > 3 ? " · +" + (errors.length - 3) + " more issue(s)" : "") : usable.length ? usable.length + " image" + (usable.length === 1 ? "" : "s") + " ready to inspect." : "No supported images were added.");
    setAddingFiles(false);
    setAddProgress({ done: 0, total: 0 });
  }, [items, activeId, limits, planLoading]);
  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) void addFiles(event.target.files);
    event.target.value = "";
  };
  const removeItem = (id: string) => {
    setItems(previous => {
      const target = previous.find(item => item.id === id);
      if (target?.preview) URL.revokeObjectURL(target.preview);
      if (target?.cleanedUrl) URL.revokeObjectURL(target.cleanedUrl);
      const next = previous.filter(item => item.id !== id);
      if (activeId === id) setActiveId(next[0]?.id ?? null);
      return next;
    });
  };
  const clearAll = () => {
    items.forEach(item => {
      URL.revokeObjectURL(item.preview);
      if (item.cleanedUrl) URL.revokeObjectURL(item.cleanedUrl);
    });
    setItems([]); setActiveId(null); setNotice("");
    if (inputRef.current) inputRef.current.value = "";
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  };
  const cleanOne = async (item: ImageRecord) => {
    if (!email) { setNotice("Please sign in from Account before cleaning images."); return; }
    if (planLoading) { setNotice("Checking your account plan. Please try again in a moment."); return; }
    if (!dailyUsage) { setNotice("Daily allowance is unavailable. Refresh the page and try again."); return; }
    if (item.file.size > (limits.maxImageFileMB || limits.maxFileMB) * 1024 * 1024) { setNotice("This image exceeds your current " + limits.name + " per-file limit."); return; }
    if (isLocked) { setNotice("Daily limit reached. Your allowance resets in " + resetCountdown + "."); return; }
    setBusy(true);
    setCleaningStage("Starting local processing");
    setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, status: "cleaning", cleanError: undefined } : entry));
    try {
      // Let React paint the processing state before CPU work begins.
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const blob = await cleanImage(item.file, setCleaningStage);
      setCleaningStage("Verifying exported image");
      const verification = await verifyMetadata(blob);
      await consumeImage();
      const url = URL.createObjectURL(blob);
      setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, cleaned: blob, cleanedUrl: url, status: "clean", metadata: item.metadata, cleanError: undefined, cleanCheck: verification.metadata, cleanCheckError: verification.error } : entry));
      setCleaningStage("Complete");
      setNotice(item.file.name + " is ready to download.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not clean this image.";
      setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, status: "ready", cleanError: message } : entry));
      setNotice("Could not clean " + item.file.name + ": " + message);
    } finally {
      setBusy(false);
      setCleaningStage("");
    }
  };
  const downloadItem = (item: ImageRecord) => {
    if (!item.cleaned) return;
    const url = item.cleanedUrl ?? URL.createObjectURL(item.cleaned);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "clean-" + item.file.name.replace(/\.[^.]+$/, "") + (item.file.name.match(/\.[^.]+$/)?.[0] ?? "");
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    if (!item.cleanedUrl) window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, downloaded: true } : entry));
    setNotice("Download started: " + item.file.name.replace(/\.[^.]+$/, "") + ". Check your browser downloads.");
  };
  const cleanAll = async (targetItems: ImageRecord[] = items) => {
    if (!targetItems.length || busy) return;
    if (!email) { setNotice("Please sign in from Account before cleaning images. Your selected images are still available in this tab."); return; }
    if (planLoading) { setNotice("Checking your account plan. Please try again in a moment."); return; }
    if (targetItems.some(item => !item.cleaned) && !dailyUsage) { setNotice("Daily allowance is unavailable. Refresh the page and try again."); return; }
    const maxImageBytes = (limits.maxImageFileMB || limits.maxFileMB) * 1024 * 1024;
    if (targetItems.length > limits.maxImages) { setNotice("This batch exceeds your current " + limits.name + " image-count limit."); return; }
    if (targetItems.some(item => item.file.size > maxImageBytes)) { setNotice("One or more images exceed your current " + limits.name + " per-file limit."); return; }
    if (targetItems.reduce((total, item) => total + item.file.size, 0) > limits.totalMB * 1024 * 1024) { setNotice("This batch exceeds your current " + limits.name + " combined batch-size limit."); return; }
    if (isLocked) { setNotice("Daily limit reached. Your allowance resets in " + resetCountdown + "."); return; }
    setBusy(true); setCleaningStage("Preparing batch"); setNotice("Cleaning images locally in your browser…");
    setBatchProgress({ done: 0, total: targetItems.length });
    let success = 0;
    let failed = 0;
    let quotaReached = false;
    let processed = 0;
    try {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const usedZipNames = new Set<string>();
      for (const item of targetItems) {
        try {
          setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, status: "cleaning" } : entry));
          if (item.cleaned) {
            zip.file(uniqueZipFilename(item.file.name, usedZipNames), item.cleaned);
            success++;
            continue;
          }
          const blob = await cleanImage(item.file, setCleaningStage);
          setCleaningStage("Verifying " + item.file.name);
          const verification = await verifyMetadata(blob);
          await consumeImage();
          const url = URL.createObjectURL(blob);
          zip.file(uniqueZipFilename(item.file.name, usedZipNames), blob);
          setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, cleaned: blob, cleanedUrl: url, status: "clean", cleanError: undefined, cleanCheck: verification.metadata, cleanCheckError: verification.error } : entry));
          success++;
        } catch (error) {
          failed++;
          const message = error instanceof Error ? error.message : "Could not clean image";
          setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, status: "ready", cleanError: message } : entry));
          if (/daily limit reached/i.test(message)) { quotaReached = true; setNotice(message); break; }
        } finally {
          processed++;
          setBatchProgress({ done: processed, total: targetItems.length });
        }
      }
      if (success) {
        setCleaningStage("Building ZIP archive");
        const archive = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(archive);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "cleanexif-images.zip";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        setNotice("ZIP download started. " + success + " cleaned image" + (success === 1 ? "" : "s") + " added to the ZIP download" + (failed ? "; " + failed + " failed." : ".") + (quotaReached ? " Daily allowance reached; cleaning is locked until reset." : ""));
      } else {
        setNotice("No images could be cleaned. Please try another supported image.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not create the ZIP archive.";
      setNotice("Batch download failed: " + message);
    } finally {
      setBusy(false);
      setCleaningStage("");
      setBatchProgress({ done: 0, total: 0 });
    }
  };
  return <div className={"app-shell" + (isMetadataCleanerPage ? " metadata-cleaner-page" : "")}>
    {!isMetadataCleanerPage && <div className="ce-announcement-bar"><span><ShieldCheck size={14}/> Your media stays in your browser. Your files are not uploaded for processing.</span><a href="/privacy">See our privacy approach <ArrowRight size={13}/></a></div>}
    <SiteHeader />
    {notice && <div className={"toast-notice" + (noticeIsError ? " toast-error" : " toast-success")} role={noticeIsError ? "alert" : "status"} aria-live="assertive"><span className="toast-icon">{noticeIsError ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}</span><span className="toast-message">{notice}</span><button className="toast-close" type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={17} /></button></div>}

    <main>
      <section ref={heroRef} aria-hidden={items.length > 0} className={"hero-section ce-morph-hero" + (items.length > 0 ? " is-workspace-active" : "")}><div className="hero-glow hero-glow-one" /><div className="hero-glow hero-glow-two" />
        <div className="container hero-grid ce-hero-grid">
          <div className="hero-copy ce-hero-copy"><span className="eyebrow"><span className="eyebrow-icon"><ShieldCheck size={15} /></span> PHOTO PRIVACY, MADE SIMPLE</span>
            <h1 ref={heroHeadingRef} tabIndex={-1}>Share the photo.<br />Not the <span>metadata.</span></h1>
            <p className="hero-description">Review GPS location, camera details and hidden EXIF data before sharing. CleanExif creates a fresh copy locally in your browser—your photo is never uploaded.</p>
            <div className="trust-pills"><span><LockKeyhole size={15} /> No image uploads</span><span><ScanSearch size={16} /> Review before export</span><span><Monitor size={16} /> Processed locally</span></div>
            <div className="hero-footnote"><ShieldCheck size={15} /> Your original photo is never overwritten.</div>
          </div>
          <div className="hero-visual ce-hero-visual" id="tool">
            <div className="upload-card">
              <div className={"drop-zone" + (dragging ? " drop-active" : "")}
                onDragEnter={event => { event.preventDefault(); setDragging(true); }}
                onDragOver={event => { event.preventDefault(); setDragging(true); }}
                onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
                onDrop={event => { event.preventDefault(); setDragging(false); if (!busy && !addingFiles) void addFiles(event.dataTransfer.files); }}>
                <div className="upload-icon"><UploadCloud size={47} strokeWidth={1.7} /></div>
                <h2>{dragging ? "Drop to add your images" : "Drop your images here"}</h2><p>{dragging ? "Release to add supported photos" : "or click to choose files"}</p>
                <div className="upload-actions"><button className="button button-primary choose-button" onClick={() => inputRef.current?.click()}><FilePlus2 size={18} /> Choose images</button><a className="button button-demo" href="/demo"><Zap size={16} /> Try interactive demo</a></div>
                {items.length > 0 && <div className="upload-selected-previews" aria-label="Selected image previews" style={{display:"flex",gap:10,flexWrap:"wrap",justifyContent:"center",width:"100%",marginTop:14}}>{items.map(item => <button type="button" key={item.id} className={active?.id === item.id ? "is-active" : ""} onClick={() => setActiveId(item.id)} title={item.file.name}><img src={item.preview} alt={item.file.name} style={{width:64,height:64,objectFit:"cover",borderRadius:10,display:"block"}}/><span>{item.file.name}</span></button>)}</div>}
                {addingFiles ? <div className="upload-progress" role="status" aria-live="polite"><span>Reading images… {addProgress.done} / {addProgress.total}</span><div><i style={{width: (addProgress.total ? addProgress.done / addProgress.total * 100 : 0) + "%"}}/></div></div> : <span className="format-note">JPG, JPEG, PNG or WebP · Up to {limits.maxFileMB} MB each · {Math.min(limits.maxImages, limits.dailyImages)} images / {limits.totalMB} MB per batch · {limits.name} plan</span>}
                <input ref={inputRef} type="file" multiple hidden disabled={busy || addingFiles} onChange={handleInput} />
              </div>
              <div className="upload-card-bottom"><span><LockKeyhole size={14} /> Processed locally</span><span><CheckCircle2 size={14} /> Account required for daily credits</span></div>
              <div className={"daily-quota-card" + (isLocked ? " is-locked" : "")}><div><b>{dailyUsage ? limits.name + " daily allowance" : "Daily image allowance"}</b><strong>{dailyUsage ? dailyUsage.remaining + " / " + dailyUsage.limit + " images left" : email ? "Loading your allowance…" : "Sign in to view your allowance"}</strong></div><div className="daily-quota-track"><span style={{width:(dailyUsage ? Math.min(100,dailyUsage.used/Math.max(1,dailyUsage.limit)*100) : 0)+"%"}}/></div><small>{dailyUsage ? (isLocked ? "Limit reached · Unlocks in " + resetCountdown : dailyUsage.used + " used today · Resets in " + resetCountdown) : "Free 15 · Pro 50 · Business 200 images per day"}</small><a href="/plans">{isLocked ? "Upgrade your plan" : "View plans"}</a></div>
            </div>
            <div className="floating-meta ce-floating-meta" aria-hidden="true"><div className="floating-image"><ImageIcon size={30} /><span>Private image</span></div><div className="meta-chip"><MapPin size={16} /> GPS location</div><div className="meta-chip"><Camera size={16} /> Camera details</div><div className="meta-chip"><Fingerprint size={16} /> EXIF metadata</div><div className="floating-shield"><ShieldCheck size={24} /></div></div>
          </div>
        </div>
        <div className="container feature-strip ce-hero-features">
          <div className="feature-item"><span className="feature-icon"><Eye /></span><div><b>View metadata</b><small>See what information your photos contain.</small></div></div>
          <div className="feature-item"><span className="feature-icon"><ImageIcon /></span><div><b>Remove EXIF</b><small>Strip supported hidden image metadata.</small></div></div>
          <div className="feature-item"><span className="feature-icon"><Download /></span><div><b>Download clean</b><small>Save a fresh copy without embedded metadata.</small></div></div>
          <div className="feature-item"><span className="feature-icon"><ShieldCheck /></span><div><b>Privacy first</b><small>Processing happens locally in your browser.</small></div></div>
        </div>
        
      </section>

      {isMetadataCleanerPage && <Suspense fallback={<div className="container" role="status">Loading metadata cleaner guide…</div>}><ToolPageDetails tool="cleaner" /></Suspense>}

      {!isMetadataCleanerPage && items.length === 0 && <Suspense fallback={<div className="container" aria-hidden="true" />}><HomeShowcase /></Suspense>}

      {items.length > 0 && <section id="metadata-workspace" className="tool-workspace ce-morph-workspace" aria-live="polite"><div className="container">
        <div className="workspace-heading ce-inspector-toolbar"><div><span className="eyebrow">YOUR WORKSPACE</span><h2 ref={workspaceHeadingRef} tabIndex={-1} id="metadata-workspace-heading">Image metadata <span>inspector</span></h2><p>{items.length} of {Math.min(limits.maxImages, limits.dailyImages)} images selected · {limits.name} plan · {dailyUsage ? `${dailyUsage.used}/${dailyUsage.limit} daily images used · ${dailyUsage.remaining} remaining` : "Sign in to view daily credits"} · Files stay in this browser tab</p></div>
          <div className="workspace-actions ce-workspace-actions"><button className="button button-outline" onClick={() => inputRef.current?.click()} disabled={busy || addingFiles}><FilePlus2 size={16} /> Add more images</button>{failedItems.length > 0 && <button className="button button-outline" onClick={() => void cleanAll(failedItems)} disabled={!email || busy} title={!email ? "Sign in to use daily image credits" : undefined}><RefreshCw size={15} /> Retry failed ({failedItems.length})</button>}<button className="button button-primary" onClick={() => void cleanAll()} disabled={!email || planLoading || busy || addingFiles || items.length === 0 || isLocked} title={!email ? "Sign in to use daily image credits" : undefined}><Download size={16} /> {busy ? "Cleaning…" : !email ? "Sign in to clean images" : isLocked ? "Daily limit reached" : "Clean all & download ZIP"}</button><button className="button button-outline ce-clear-all" aria-label="Clear all images" onClick={clearAll} disabled={busy || addingFiles}><Trash2 size={15} /> Clear all</button></div></div>
        {addingFiles && <div className="processing-panel batch-progress" role="status" aria-live="polite"><div className="processing-top"><UploadCloud size={15}/><b>Preparing selected images</b><span>{addProgress.done}/{addProgress.total}</span></div><div className="processing-track"><span style={{width:(addProgress.total ? addProgress.done/addProgress.total*100 : 0)+"%"}}/></div><p>Reading image dimensions and metadata locally in your browser.</p></div>}
        {busy && <div className="processing-panel batch-progress" role="status" aria-live="polite"><div className="processing-top"><RefreshCw className="spin" size={15} /><b>{cleaningStage || "Processing batch"}</b><span>Working</span></div><div className="processing-track"><span style={{ width: batchProgress.total ? ((batchProgress.done / batchProgress.total) * 100) + "%" : "0%" }} /></div><p>{batchProgress.done} of {batchProgress.total} images processed. Images are cleaned and verified locally; the ZIP archive downloads when ready.</p></div>}
        <div className="workspace-grid ce-inspector-grid"><div className="image-list ce-inspector-file-list"><div className="panel-label">SELECTED IMAGES <span>{items.length}</span></div>
          {items.map(item => <button key={item.id} className={"image-list-item" + (active?.id === item.id ? " selected" : "")} onClick={() => setActiveId(item.id)}>
            <img src={item.preview} alt="" /><span className="image-list-copy"><b>{item.file.name}</b><small>{formatBytes(item.file.size)} · {item.width} × {item.height}</small></span>
            <span className={"status-dot " + item.status} title={item.status} /> <span className={"remove-image" + (busy ? " remove-disabled" : "")} role="button" aria-disabled={busy} aria-label={"Remove " + item.file.name} onClick={event => { event.stopPropagation(); if (!busy) removeItem(item.id); }}><X size={15} /></span>
          </button>)}
        </div>
        {active && <div className="inspector-panel ce-inspector-panel"><div className="ce-inspector-sticky"><div className="inspector-preview ce-inspector-preview"><img src={active.status === "clean" && active.cleanedUrl ? active.cleanedUrl : active.preview} alt={active.status === "clean" ? "Cleaned preview of " + active.file.name : active.file.name} /><div className="preview-caption"><b>{active.status === "clean" ? "Cleaned preview" : active.file.name}</b><span>{active.width} × {active.height} · {(active.cleaned?.type || active.file.type).split("/")[1]?.toUpperCase()} · {formatBytes(active.cleaned?.size ?? active.file.size)}</span></div></div><div className="ce-image-facts"><div><span>Dimensions</span><b>{active.width} × {active.height} px</b></div><div><span>Format</span><b>{active.file.type.split("/")[1]?.toUpperCase() || "Unknown"}</b></div><div><span>Before</span><b>{formatBytes(active.file.size)}</b></div><div><span>After cleaning</span><b>{active.cleaned ? formatBytes(active.cleaned.size) : "Shown after export"}</b></div></div><div className="ce-inspector-primary-action">{active.status === "clean" ? <button className="button button-primary clean-button" onClick={() => downloadItem(active)} disabled={!!active.downloaded}><Download size={16}/> {active.downloaded ? "Downloaded" : "Download clean image"}</button> : <button className="button button-primary clean-button" onClick={() => void cleanOne(active)} disabled={!email || planLoading || active.status === "cleaning" || busy || isLocked}>{active.status === "cleaning" ? "Processing image…" : !email ? "Sign in to remove metadata" : isLocked ? "Daily limit reached" : <><ShieldCheck size={17}/> Remove Metadata &amp; Download</>}</button>}</div></div>
          <div className="metadata-panel ce-metadata-scroll">{(() => {
              const riskGroups = metadataCategories.filter(group => ["gps", "camera", "datetime"].includes(group.id));
              const riskCount = riskGroups.reduce((sum, group) => sum + group.rows.length, 0);
              return <section className={"ce-privacy-alert" + (riskCount ? " has-risk" : " is-clean")} aria-live="polite">
                {riskCount ? <><div className="ce-alert-heading"><AlertCircle size={19}/><div><b>High-risk privacy details detected</b><span>{riskCount} potentially identifying field{riskCount === 1 ? "" : "s"} found in this image</span></div></div><div className="ce-alert-tags">{riskGroups.map(group => <span key={group.id}>{group.label} · {group.rows.length}</span>)}</div></> : <div className="ce-alert-heading"><ShieldCheck size={19}/><div><b>No high-risk privacy alerts detected</b><span>No readable GPS, camera/device or capture timestamp fields were found.</span></div></div>}
              </section>;
            })()}
            <section className="metadata-category file-properties-category ce-file-properties">
              <div className="ce-data-section-heading"><div><span className="ce-data-kicker">IMAGE OVERVIEW</span><h3>File &amp; image properties</h3></div><span className="ce-data-count">7 details</span></div>
              <div className="ce-file-properties-grid">
                <div className="ce-file-property ce-file-property-wide"><span>File name</span><b title={active.file.name}>{active.file.name}</b></div>
                <div className="ce-file-property"><span>Format</span><b>{(active.file.type || active.file.name.split(".").pop() || "Unknown").replace(/^image\//i, "").toUpperCase()}</b></div>
                <div className="ce-file-property"><span>File size</span><b>{formatBytes(active.file.size)}</b></div>
                <div className="ce-file-property"><span>Dimensions</span><b>{active.width} × {active.height} px</b></div>
                <div className="ce-file-property"><span>Total pixels</span><b>{(active.width * active.height).toLocaleString()}</b></div>
                <div className="ce-file-property"><span>Aspect ratio</span><b>{active.height ? (active.width / active.height).toFixed(3) + " : 1" : "—"}</b></div>
                <div className="ce-file-property"><span>Last modified</span><b>{active.file.lastModified ? new Date(active.file.lastModified).toLocaleString() : "Not available"}</b></div>
              </div>
              <p className="ce-data-note">These details describe the selected file. They are separate from embedded camera metadata.</p>
            </section>
            <div className="ce-embedded-heading"><div><span className="ce-data-kicker">METADATA INSPECTOR</span><h3>{active.status === "clean" ? "Original embedded metadata" : "Embedded metadata"}</h3></div><span className="ce-data-count">{metadataRows.length} {metadataRows.length === 1 ? "field" : "fields"}</span></div>
            {metadataRows.length ? (() => {
              const iptcRows = metadataRows.filter(row => isIptcMetadataKey(row.key));
              const xmpRows = metadataRows.filter(row => !isIptcMetadataKey(row.key) && isXmpMetadataKey(row.key));
              const exifRows = metadataRows.filter(row => !isIptcMetadataKey(row.key) && !isXmpMetadataKey(row.key));
              const sections = [
                { id: "exif", label: "EXIF metadata", rows: exifRows },
                { id: "iptc", label: "IPTC metadata", rows: iptcRows },
                { id: "xmp", label: "XMP metadata", rows: xmpRows }
              ].filter(section => section.rows.length);
              return <div className="metadata-categories ce-metadata-categories">{sections.map(section => <details className="metadata-category ce-metadata-accordion" key={section.id} open={section.id === "exif"}><summary>{section.label}<span>{section.rows.length}</span></summary><div className="metadata-table">{section.rows.map(row => <div className="metadata-row" key={row.key}><span>{row.label}</span><b>{row.value}</b></div>)}</div></details>)}</div>;
            })() : <div className="empty-metadata"><Fingerprint size={25} /><b>No readable EXIF fields found</b><span>No readable embedded EXIF, GPS, IPTC or XMP fields were found in this file. PNG images often contain only basic image properties; camera details appear only when the source file actually stores them.</span></div>}
            {active.cleanError && <p className="error-text">{active.cleanError}</p>}
            {active.status === "clean" && <div className="clean-success"><CheckCircle2 size={17} /><span>{active.cleanCheckError ? "Copy ready · verification incomplete" : active.cleanCheck && Object.keys(active.cleanCheck).length ? "Copy ready · review remaining fields" : "Clean copy verified by readable metadata check"}</span></div>}
            {active.status === "cleaning" && <div className="processing-panel" role="status" aria-live="polite"><div className="processing-top"><RefreshCw className="spin" size={15} /><b>{cleaningStage || "Processing locally"}</b><span>In progress</span></div><div className="processing-track"><span /></div><p>Decoding pixels, creating a fresh image and checking its metadata — all in your browser.</p></div>}
            {active.status === "clean" && <div className="comparison-panel"><div><span>Original privacy fields</span><b>{metadataRows.length}</b></div><div><span>Clean copy fields</span><b>{active.cleanCheckError ? "Not verified" : active.cleanCheck ? Object.keys(active.cleanCheck).length : 0}</b></div><div><span>File size</span><b>{formatBytes(active.file.size)} → {formatBytes(active.cleaned?.size ?? 0)}</b></div></div>}
            {active.status === "clean" && <p className={"verification-note" + (active.cleanCheckError || (active.cleanCheck && Object.keys(active.cleanCheck).length) ? " verification-warning" : "")}><ShieldCheck size={14} /> {active.cleanCheckError ? "The clean copy is ready, but automatic metadata verification was unavailable. Check the downloaded file with another metadata reader before sharing sensitive images." : active.cleanCheck && Object.keys(active.cleanCheck).length ? "Verification detected remaining readable fields: " + Object.keys(active.cleanCheck).slice(0, 6).join(", ") + ". Review the exported file before sharing." : "No readable metadata fields were detected in the exported copy. This check is not a forensic guarantee."}</p>}<p className="small-disclaimer">A fresh image copy is created. JPEG and WebP are re-encoded at high quality; a small quality or file-size difference may occur.</p>
          </div></div>}
        </div>
      </div></section>}

      

    </main>
    <Footer />
  </div>;
}
export default App;