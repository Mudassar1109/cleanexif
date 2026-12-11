import { CheckCircle2, FileImage, ShieldCheck, Sparkles } from "lucide-react";
import "./tool-page-details.css";
import "./mobile-first.css";

type ToolDetailsKey = "cleaner" | "converter" | "reducer" | "gps" | "scanner" | "editor" | "watermark";
type ToolDetails = {
  eyebrow: string;
  title: string;
  intro: string;
  features: { title: string; text: string }[];
  steps: string[];
  formats: string;
  privacy: string;
  faqs: { q: string; a: string }[];
};

const details: Record<ToolDetailsKey, ToolDetails> = {
  converter: {
    eyebrow: "CHOOSE THE RIGHT OUTPUT FORMAT",
    title: "Convert Image and Video Formats in Your Browser",
    intro: "Convert supported image and video files into an available output format without sending the selected media to CleanExif. Format availability depends on the browser, codec support and the selected source.",
    features: [
      { title: "Convert images", text: "Choose supported JPG, PNG, WebP or AVIF output. AVIF export depends on browser encoding support." },
      { title: "Convert video", text: "Convert supported video inputs to available MP4, MOV, WebM, MKV or OGV outputs. Codec availability can vary by browser." },
      { title: "Keep a separate copy", text: "Preview and download the converted file. The source file is not overwritten." },
    ],
    steps: ["Choose image or video mode and select a file", "Choose a supported source and output format", "Convert, preview and download the new file"],
    formats: "Image inputs include JPG/JPEG, PNG, WebP, AVIF, GIF, SVG, HEIC/HEIF, BMP, ICO and APNG where browser decoding permits. Image outputs are JPG, PNG, WebP and browser-supported AVIF. Video inputs include MP4, MOV, WebM, MKV, OGV, AVI, M4V, MPEG, 3GP, MTS, TS, M2TS, FLV, WMV, VOB and MXF; output choices are limited to formats available in the selector.",
    privacy: "Image conversion runs in the browser; video conversion uses a browser-based engine. Files are not uploaded to CleanExif application servers. Video conversion can use substantial memory and processing time, especially for long or high-resolution clips.",
    faqs: [
      { q: "Which image formats can I convert?", a: "The converter accepts common browser-readable formats such as JPG/JPEG, PNG, WebP, AVIF, GIF, SVG, HEIC/HEIF, BMP, ICO and APNG. Output options are JPG, PNG, WebP and AVIF when the browser supports AVIF encoding." },
      { q: "Can I convert videos to MP4 or WebM?", a: "The video selector offers MP4, MOV, WebM, MKV and OGV outputs when the required browser engine and encoder are available. A source file may still fail if its video or audio codec cannot be decoded." },
      { q: "Will animated GIF or APNG files stay animated?", a: "No. Animated GIF and APNG inputs are converted as a still first frame; animation is not preserved by the current image workflow." },
      { q: "Why is a format unavailable?", a: "Some formats are listed for reference but cannot currently be decoded or exported by the available browser engine. The selector disables unavailable options, and AVIF or WebM support can depend on the browser." },
      { q: "Are my files uploaded during conversion?", a: "No. Conversion runs on your device in the browser. Large video files may need several times their source size in temporary memory." },
    ],
  },
  reducer: {
    eyebrow: "CONTROL FILE SIZE AND IMAGE QUALITY",
    title: "Compress Images to a Target File Size",
    intro: "Reduce image file size for website uploads, online forms and documents. Choose a 100 KB to 1 MB preset, enter a custom KB or MB target, or set a percentage reduction, then compare the optimized copy before downloading.",
    features: [
      { title: "Set a target", text: "Choose 1 MB, 500 KB, 200 KB or 100 KB, enter a custom size, or select a percentage reduction." },
      { title: "Choose output settings", text: "Export as WebP, JPEG or PNG, with AVIF available when the browser supports it. Adjust quality where the format allows." },
      { title: "Compare and batch download", text: "Review before-and-after previews, download individual images or save completed batches as a ZIP." },
    ],
    steps: ["Select one or more supported images", "Choose a target size, output format and quality", "Compare the result and download the optimized copy"],
    formats: "The tool accepts images that the current browser can decode. Output formats are WebP, JPEG and PNG; AVIF is enabled only when browser encoding support is detected. The current processing limit is 80 megapixels per image, alongside your plan's file and batch limits.",
    privacy: "Image decoding, resizing and compression run locally in your browser. Selected files are not uploaded to CleanExif application servers. Very large images can exceed available browser memory, and a strict target may not be achievable without reducing dimensions or visible quality.",
    faqs: [
      { q: "Can I compress an image to 100 KB?", a: "You can set 100 KB as a target. The browser will try to reach the requested size, but some images cannot meet every target without noticeable quality loss or smaller dimensions." },
      { q: "Which output formats are available?", a: "Choose WebP, JPEG or PNG. AVIF appears only when the current browser confirms that it can encode AVIF." },
      { q: "Does image compression reduce quality?", a: "JPEG, WebP and AVIF are lossy formats, so stronger compression can reduce detail. PNG is lossless, but its file size may remain larger; compare the preview before downloading." },
      { q: "Can I compress multiple images together?", a: "Yes. Add a batch within the image count and per-file limits shown for your plan. Download completed files individually or together in a ZIP." },
      { q: "Are my images uploaded?", a: "No. Image decoding, resizing and compression run in your browser. The original file is not overwritten; CleanExif creates a separate optimized copy." },
    ],
  },
  cleaner: {
    eyebrow: "INSPECT BEFORE YOU SHARE",
    title: "Inspect and Remove Image Metadata Online",
    intro: "Review readable EXIF, GPS, camera, date and other metadata in a JPEG, PNG or WebP image. Create a separate re-encoded copy designed to omit common embedded metadata.",
    features: [
      { title: "Review readable metadata", text: "Inspect available GPS coordinates, camera and device details, capture dates and other fields returned by the image parser." },
      { title: "Create a separate clean copy", text: "Re-encode supported image pixels and export a new file. Your selected original is not overwritten." },
      { title: "Check the exported copy", text: "Review the post-export metadata check and independently inspect sensitive files with another reputable metadata reader." },
    ],
    steps: ["Choose a JPEG, PNG or WebP image", "Review the readable metadata fields", "Create, verify and download a separate copy"],
    formats: "JPEG, JPG, PNG and WebP. Per-file, batch and daily limits depend on your plan and are displayed in the tool.",
    privacy: "Image inspection and re-encoding run locally in your browser. Selected media is not uploaded to CleanExif application servers for processing. Parser checks are not a forensic guarantee for every proprietary or non-standard data structure.",
    faqs: [
      { q: "Which image formats can I clean?", a: "The Metadata Cleaner supports JPEG/JPG, PNG and WebP images. Check the current file-size and batch limits shown in the tool." },
      { q: "Does CleanExif remove GPS and EXIF data?", a: "The tool re-encodes the image to create a fresh copy designed to omit common embedded EXIF, GPS, IPTC and XMP metadata. Some proprietary or non-standard data may not be recognized." },
      { q: "Will cleaning overwrite my original image?", a: "No. CleanExif creates a separate output file. Your selected original remains unchanged." },
      { q: "Does a clean verification result prove that no metadata remains?", a: "No. It means the parser did not find readable privacy-related fields in the exported copy. For sensitive files, verify the downloaded image with another reputable metadata reader." },
    ],
  },
  gps: {
    eyebrow: "UNDERSTAND THE LOCATION DATA",
    title: "Remove GPS Location from Photos",
    intro: "Some image files contain location tags that can reveal where a photo was taken. Inspect the readable location fields, then create a separate, re-encoded copy without common embedded metadata.",
    features: [
      { title: "Review location tags", text: "Check readable GPS coordinates and related location fields before exporting." },
      { title: "Create a cleaner copy", text: "Re-encode the image to remove common embedded metadata, including readable GPS tags." },
      { title: "Keep the original", text: "The selected source file is not overwritten. Download the newly created copy separately." },
    ],
    steps: ["Choose a JPEG, PNG or WebP image", "Review readable GPS and metadata fields", "Create and download a separate clean copy"],
    formats: "JPEG, PNG and WebP. Per-file and batch limits depend on the plan and are shown in the tool before processing.",
    privacy: "Inspection and re-encoding run locally in your browser. Re-encoding may remove other metadata as well as GPS fields; it is not a forensic guarantee that every possible hidden-data format has been removed.",
    faqs: [
      { q: "Does every photo contain GPS location?", a: "No. GPS data is only present when the device or app records it and keeps it in the image file. The tool shows readable GPS fields when the parser finds them." },
      { q: "Does this remove only GPS data?", a: "The export re-encodes image pixels and removes common embedded metadata. Other metadata may be removed too." },
      { q: "Will my original photo be changed?", a: "No. CleanExif creates a separate output file; your selected original remains unchanged." },
    ],
  },
  scanner: {
    eyebrow: "KNOW WHAT YOUR IMAGE CONTAINS",
    title: "Scan Images for Privacy-Related Metadata",
    intro: "Review metadata that an image parser can read, including possible location, camera, date and identity details. The scanner is read-only and helps you decide what to check before sharing.",
    features: [
      { title: "Readable metadata overview", text: "See how many metadata fields were read from the selected image." },
      { title: "Privacy-related findings", text: "Highlight fields associated with GPS, camera, dates, author, device or other identifying details." },
      { title: "Export a text report", text: "Download a TXT report of the scan findings for your own review." },
    ],
    steps: ["Select a JPEG, PNG or WebP image", "Review readable metadata and privacy findings", "Export the scan report if needed"],
    formats: "JPEG, PNG and WebP. Per-file and batch limits depend on the plan and are shown in the tool before scanning.",
    privacy: "The scanner reads metadata in your browser and does not modify the selected image. Results are limited to fields readable by the parser; an empty result is not proof that a file contains no hidden data.",
    faqs: [
      { q: "What information can the scanner find?", a: "It can display readable metadata such as GPS, camera, date/time, author, copyright and other fields returned by the image parser." },
      { q: "Does scanning change my image?", a: "No. The scanner is read-only. It does not edit or re-export the source image." },
      { q: "Does an empty scan guarantee my image is private?", a: "No. The scanner reports metadata readable by its parser and is not a forensic inspection of every possible data structure." },
    ],
  },
  editor: {
    eyebrow: "UPDATE SUPPORTED JPEG FIELDS",
    title: "Edit EXIF Metadata in JPEG Images",
    intro: "Update a small set of common EXIF fields in a JPEG, then save a separate edited copy. CleanExif keeps the source file unchanged so you can compare the original and exported image.",
    features: [
      { title: "Edit the description", text: "Update the image description stored in the supported EXIF field." },
      { title: "Set author and copyright", text: "Edit the Artist / Author and Copyright fields." },
      { title: "Update capture date and time", text: "Set Date & Time using the required EXIF date format. GPS tags can optionally be removed when saving." },
    ],
    steps: ["Choose a JPEG image", "Edit Description, Artist / Author, Copyright or Date & Time", "Optionally remove GPS tags, then save the edited JPEG"],
    formats: "JPEG only. The editor supports the listed common EXIF fields; it does not offer full editing of every camera-specific or advanced metadata tag.",
    privacy: "Editing runs locally in your browser and exports a separate JPEG. Your original file is not overwritten. Always review the exported copy before using it for sensitive purposes.",
    faqs: [
      { q: "Can I edit PNG or WebP files?", a: "No. The EXIF Metadata Editor currently accepts JPEG files only." },
      { q: "Which fields can I change?", a: "The supported fields are Description, Artist / Author, Copyright and Date & Time. You can also choose to remove GPS tags when saving." },
      { q: "Will the original JPEG be overwritten?", a: "No. CleanExif creates a separate edited JPEG for you to download." },
    ],
  },
  watermark: {
    eyebrow: "MAKE YOUR IMAGE CREDIT VISIBLE",
    title: "Add a Repeating Watermark to Your Photos",
    intro: "Place a customizable text watermark across your image. Adjust the pattern in the live preview, then export watermarked copies from your browser.",
    features: [
      { title: "Customize the text", text: "Use a name, brand or copyright notice as your watermark." },
      { title: "Control the pattern", text: "Adjust opacity, text size, spacing, rotation and watermark color." },
      { title: "Process a batch", text: "Add multiple supported images, preview each one and export a ZIP of the watermarked files." },
    ],
    steps: ["Add JPEG, PNG or WebP images", "Set your watermark text and appearance", "Preview, apply and download the watermarked copies"],
    formats: "JPEG, PNG and WebP. Per-file, batch-size and daily limits depend on the plan and are shown in the editor.",
    privacy: "Images are processed locally in your browser. The watermark is drawn into the exported image pixels, so it is a visible mark rather than a removable metadata label. Keep your unwatermarked originals separately.",
    faqs: [
      { q: "Can I change how the watermark looks?", a: "Yes. You can change the text, opacity, size, spacing, rotation and choose white or dark charcoal." },
      { q: "Can I watermark multiple images?", a: "Yes. Add multiple images within your plan limits, preview them and export the batch as a ZIP." },
      { q: "Can I remove the watermark after export?", a: "The watermark is drawn into the exported pixels. Keep the original image if you may need an unwatermarked version later." },
    ],
  },
};

export default function ToolPageDetails({ tool }: { tool: ToolDetailsKey }) {
  const item = details[tool];
  return (
    <section className="ce-tool-details" aria-labelledby={`ce-tool-details-${tool}`}>
      <header className="ce-tool-details__heading">
        <span className="ce-tool-details__eyebrow"><Sparkles size={14} /> {item.eyebrow}</span>
        <h2 id={`ce-tool-details-${tool}`}>{item.title}</h2>
        <p>{item.intro}</p>
      </header>
      <div className="ce-tool-details__feature-grid">
        {item.features.map((feature, index) => (
          <article className="ce-tool-details__feature" key={feature.title}>
            <span className="ce-tool-details__icon">{index === 0 ? <FileImage size={19} /> : index === 1 ? <CheckCircle2 size={19} /> : <ShieldCheck size={19} />}</span>
            <h3>{feature.title}</h3>
            <p>{feature.text}</p>
          </article>
        ))}
      </div>
      <section className="ce-tool-details__workflow" aria-label="How this tool works">
        <div className="ce-tool-details__section-title"><span className="ce-tool-details__eyebrow">SIMPLE BY DESIGN</span><h2>How it works</h2></div>
        <ol>{item.steps.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, "0")}</span><p>{step}</p></li>)}</ol>
      </section>
      <div className="ce-tool-details__info-grid">
        <article className="ce-tool-details__info-card">
          <h3><FileImage size={18} /> Supported formats &amp; limits</h3>
          <p>{item.formats}</p>
        </article>
        <article className="ce-tool-details__info-card">
          <h3><ShieldCheck size={18} /> Privacy &amp; file handling</h3>
          <p>{item.privacy}</p>
        </article>
      </div>
      <section className="ce-tool-details__faqs" aria-label="Frequently asked questions">
        <div className="ce-tool-details__section-title"><span className="ce-tool-details__eyebrow">GOOD TO KNOW</span><h2>Frequently asked questions</h2></div>
        <div className="ce-tool-details__faq-list">
          {item.faqs.map((faq) => <details key={faq.q}><summary>{faq.q}</summary><p>{faq.a}</p></details>)}
        </div>
      </section>
    </section>
  );
}
