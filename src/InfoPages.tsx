import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight, CheckCircle2, ChevronDown, Download, FileImage, Fingerprint,
  Gauge, Globe2, Image as ImageIcon, LockKeyhole, MapPin, Minimize2, ScanSearch,
  Search, ShieldCheck, UploadCloud, Video, Eye, FileText, Monitor
} from "lucide-react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import "./info-pages.css";
import "./mobile-first.css";

export type InfoPageType = "how-it-works" | "privacy" | "faq" | "tools-guide" | "about" | "contact";

const workingTools = [
  {
    name: "Image Metadata Cleaner",
    href: "/metadata-cleaner",
    formats: "JPEG · PNG · WebP",
    icon: Eye,
    intro: "Inspect readable metadata, create a fresh cleaned copy and re-check the export.",
    features: ["View readable camera, date, GPS and other metadata fields", "Create a separate re-encoded image copy", "Verify readable privacy fields and export multiple images in a ZIP"],
    steps: ["Choose supported images", "Inspect the metadata and select Remove metadata", "Review the check and download a clean copy or ZIP"],
  },
  {
    name: "Watermark Maker",
    href: "/watermark",
    formats: "JPEG · PNG · WebP",
    icon: ImageIcon,
    intro: "Apply repeating text across your images and preview the result before exporting.",
    features: ["Set watermark text, opacity, size, spacing and rotation", "Choose white or dark charcoal text", "Export one image or a batch ZIP"],
    steps: ["Add one or more images", "Customize your repeating text watermark", "Preview and export watermarked copies"],
  },
  {
    name: "GPS Location Remover",
    href: "/gps-remover",
    formats: "JPEG · PNG · WebP",
    icon: MapPin,
    intro: "Review readable GPS tags and create a separate re-encoded image copy without common embedded metadata.",
    features: ["Inspect readable GPS and location fields", "Re-encode the image to remove common embedded metadata", "Keep the selected original file unchanged"],
    steps: ["Choose an image", "Review available GPS fields", "Create and download the separate clean copy"],
  },
  {
    name: "Image Privacy Scanner",
    href: "/privacy-scanner",
    formats: "JPEG · PNG · WebP · TXT report",
    icon: ScanSearch,
    intro: "Run a read-only scan for metadata that the image parser can read.",
    features: ["Review GPS, camera, author and capture-time fields", "See privacy-related findings and readable field counts", "Download a TXT scan report"],
    steps: ["Select a supported image", "Review readable metadata and privacy findings", "Export the TXT report if needed"],
  },
  {
    name: "EXIF Metadata Editor",
    href: "/metadata-editor",
    formats: "JPEG only",
    icon: Fingerprint,
    intro: "Edit selected standard EXIF fields in a JPEG and save a separate edited copy.",
    features: ["Edit Description and Artist / Author", "Edit Copyright and Date & Time", "Optionally remove GPS tags when saving"],
    steps: ["Choose a JPEG image", "Edit the supported fields", "Save and download the separate edited JPEG"],
  },
  {
    name: "Image & Video Converter",
    href: "/converter",
    formats: "Image · Video · supported outputs",
    icon: Video,
    intro: "Choose Images or Video, select a source and output format, then convert locally in your browser.",
    features: ["Image outputs: JPG / JPEG, PNG and WebP; AVIF where browser export is supported", "Video outputs: MP4, MOV, WebM, MKV, OGV and animated GIF", "Search formats and see unsupported options marked Coming Soon"],
    steps: ["Choose Images or Video and select From / To formats", "Add a supported file and set quality where available", "Convert and download a separate output copy"],
  },
  {
    name: "Image Size Reducer",
    href: "/image-size-reducer",
    formats: "JPG · PNG · WebP · AVIF · browser-supported images",
    icon: Minimize2,
    intro: "Compress images to a fixed or custom size for online forms, websites and document uploads.",
    features: ["Choose a preset, enter a custom KB / MB target or reduce by percentage", "Adjust output quality and maximum dimensions to control file size", "Compare before and after, download images individually or as a ZIP"],
    steps: ["Add one image or a batch within your per-image plan limit", "Choose a preset or enter a custom target size", "Review the output size and download the optimized copy"],
  },
];

const FAQ_GROUPS = [
  {
    title: "Getting started",
    items: [
      ["What is CleanExif?", "CleanExif is a browser-based media privacy workspace with seven working tools: Metadata Cleaner, Watermark Maker, GPS Location Remover, Image Privacy Scanner, EXIF Metadata Editor, Image & Video Converter and Image Size Reducer."],
      ["Do I need an account?", "You can explore the site and plan information without paying. Sign in is required for account-based daily credit checks and actions that consume credits."],
      ["Are the tools free?", "A Free plan is available with a daily allowance. Pro and Business increase the available daily credits and file or batch limits. Each tool has its own separate daily counter."],
      ["How are daily credits used?", "One successful file action uses one credit from that tool's own allowance. Batch cleaning, watermarking and image compression count each successfully processed image. Failed operations do not consume a credit."],
      ["When do daily credits reset?", "Daily allowances reset at midnight Pakistan time. Unused daily credits do not roll over to the next day."],
      ["Where can I see my limits and usage?", "The relevant tool page shows its daily allowance, while your Account page displays the separate usage counters. The Plans page lists each plan's image, video and batch limits."]
    ]
  },
  {
    title: "Image Metadata Cleaner",
    items: [
      ["Which files can the Metadata Cleaner process?", "The cleaner accepts JPEG / JPG, PNG and WebP images. Other formats are not accepted by this tool."],
      ["What does cleaning do?", "CleanExif creates a fresh image copy by decoding and re-encoding the supported image, then checks the exported copy for readable metadata. This is not a forensic guarantee that every possible hidden data structure has been removed."],
      ["Can I clean multiple images together?", "Yes. Add multiple supported images within your plan's per-file, image-count and combined batch-size limits. The cleaned images are bundled into a ZIP download."]
    ]
  },
  {
    title: "Watermark Maker",
    items: [
      ["What can I customize in a watermark?", "You can set the text, opacity, text size, pattern spacing, rotation and watermark colour (white or dark charcoal). The preview shows the repeating pattern before export."],
      ["Can I watermark a batch?", "Yes. Add supported JPEG, PNG or WebP images, preview them and export the processed images in a ZIP. Your plan controls the image count and combined batch size."],
      ["Does a watermark remove metadata?", "No. A visible watermark changes the image pixels. It does not replace metadata inspection or metadata removal."]
    ]
  },
  {
    title: "GPS Location Remover",
    items: [
      ["Does every photo contain GPS data?", "No. GPS fields appear only when a device or app records location data and keeps it in the file. CleanExif displays GPS fields that its parser can read."],
      ["Does the GPS remover remove only location tags?", "The tool re-encodes image pixels to create a separate copy and is designed to remove common embedded metadata, including readable GPS fields. Other metadata may also be removed."],
      ["Will it overwrite my original image?", "No. The selected original stays unchanged. CleanExif creates a separate output file for download."]
    ]
  },
  {
    title: "Image Privacy Scanner",
    items: [
      ["What information can the Scanner find?", "It can display parser-readable fields such as GPS coordinates, camera or device details, author, copyright, dates, times and other metadata returned by the image parser."],
      ["Does scanning change my image?", "No. The Scanner is read-only. It inspects the selected image and does not edit or re-export it."],
      ["What does the TXT report contain?", "The downloadable report contains the file name, scan time, readable metadata count and privacy-related findings the parser returned."],
      ["Does an empty scan prove the file has no hidden data?", "No. The Scanner only reports fields readable by its parser. An empty scan is not a forensic guarantee that every hidden or proprietary data structure is absent."]
    ]
  },
  {
    title: "EXIF Metadata Editor",
    items: [
      ["Which formats does the EXIF Editor support?", "The editor currently supports JPEG / JPG files only. PNG and WebP editing are not available in this tool."],
      ["Which EXIF fields can I edit?", "You can edit Description, Artist / Author, Copyright and Date & Time. The date must use YYYY:MM:DD HH:MM:SS format."],
      ["Can I remove GPS while editing?", "Yes. The editor includes an optional setting to remove GPS tags when saving the edited JPEG."],
      ["Will my original JPEG be changed?", "No. The editor creates a separate edited JPEG for download. Your original file is not overwritten."]
    ]
  },
  {
    title: "Image Size Reducer",
    items: [
      ["Can I choose an exact target file size?", "Yes. Choose a preset such as 1 MB or 500 KB, or enter a custom target in KB or MB. The target is treated as a maximum output size; some images cannot reach an unusually small target without reducing dimensions or quality."],
      ["What are the per-image upload limits?", "The Image Size Reducer allows up to 25 MB per image on Free, 150 MB on Pro and 500 MB on Business. These limits are per image, not the combined batch size."],
      ["Are images uploaded to CleanExif?", "No. Image decoding, resizing and compression run locally in your browser. Very large images can still require substantial memory and may exceed your device or browser capabilities."]
    ]
  },
  {
    title: "Image & Video Converter",
    items: [
      ["Which image formats can I export?", "The currently enabled image outputs are JPG / JPEG, PNG and WebP. AVIF export is enabled only when the browser supports it. Other listed formats remain disabled and are marked Coming Soon."],
      ["Which video formats can I export?", "The currently enabled video outputs are MP4, MOV, WebM, MKV, OGV and animated GIF. Other options remain disabled until their conversion support is added."],
      ["Are animated GIF and APNG images preserved?", "No. When an animated GIF or APNG is imported into the image converter, it is processed as a still image using the first frame. Animation is not preserved."],
      ["Does video conversion require an internet connection?", "The video conversion engine is loaded on demand from jsDelivr the first time you use video conversion. The video file itself is processed in your browser and is not uploaded to CleanExif."],
      ["Can every device convert a 1 GB video?", "No guarantee. The Business plan can allow selecting a video up to 1 GB, but browser-based conversion may use several times the source file size in temporary memory. Available device memory, browser and codec support affect whether a large file completes."],
      ["Do failed conversions use a credit?", "No. A converter credit is consumed only after a successful conversion. The converter has its own daily allowance, separate from the other tools."]
    ]
  },
  {
    title: "Privacy and files",
    items: [
      ["Are my selected images and videos uploaded?", "Media processing runs locally in your browser. Selected media files and generated copies are not uploaded to CleanExif application servers."],
      ["What account information is used?", "CleanExif uses Supabase authentication and plan/usage records to verify your account, subscription status and daily credit allowance. This account traffic is separate from your media files."],
      ["Where are converted or cleaned files stored?", "Generated files are held temporarily in your browser session for preview and download. They are not saved to a CleanExif media library or account."],
      ["Can I rely on a clean export for sensitive or legal evidence?", "CleanExif is a general utility, not a forensic sanitization or evidence-validation tool. Metadata formats vary. Review exported files independently when handling sensitive or evidentiary material."]
    ]
  }
] as const;

function PageShell({children}:{children:ReactNode}) {
  return <div className="info-page-shell"><SiteHeader/><main className="info-page-main">{children}</main><SiteFooter/></div>;
}

function PageHero({eyebrow,title,lead}:{eyebrow:string;title:string;lead:string}) {
  return <header className="info-page-hero"><div className="container"><span className="eyebrow"><ShieldCheck size={15}/>{eyebrow}</span><h1>{title}</h1><p>{lead}</p></div></header>;
}

function HowItWorksPage() {
  return <PageShell>
    <PageHero eyebrow="SIMPLE, PRIVATE WORKFLOWS" title="How CleanExif works" lead="Choose the task you need, process supported media in your browser and download a separate result. Each tool has a clear purpose and its own daily credit allowance."/>
    <section className="info-section container">
      <div className="info-section-heading"><span className="eyebrow">YOUR WORKFLOW</span><h2>Three simple steps</h2><p>Most CleanExif workflows follow the same pattern.</p></div>
      <div className="info-steps-grid">
        <article><span>01</span><UploadCloud/><h3>Select a file</h3><p>Choose a supported image or video from your device. The selected media stays in the browser for processing.</p></article>
        <article><span>02</span><Eye/><h3>Review and process</h3><p>Inspect metadata, adjust watermark or EXIF settings, or choose the source and output format.</p></article>
        <article><span>03</span><Download/><h3>Download your result</h3><p>Save the separate cleaned, edited, watermarked, scanned or converted output. Your original file is not overwritten.</p></article>
      </div>
    </section>
    <section className="info-section info-section-tinted">
      <div className="container">
        <div className="info-section-heading"><span className="eyebrow">CHOOSE YOUR TOOL</span><h2>Seven tools, seven clear jobs</h2><p>Open the tool that matches what you want to do.</p></div>
        <div className="info-tool-grid">{workingTools.map(tool=>{const Icon=tool.icon;return <article className="info-tool-card" key={tool.name}>
          <div className="info-tool-card-top"><span><Icon size={19}/></span><small>{tool.formats}</small></div>
          <h3>{tool.name}</h3><p>{tool.intro}</p>
          <ol>{tool.steps.map(step=><li key={step}>{step}</li>)}</ol>
          <a className="info-card-link" href={tool.href}>Open tool <ArrowRight size={15}/></a>
        </article>;})}</div>
      </div>
    </section>
    <section className="info-section container">
      <div className="info-callout"><div><span className="eyebrow">PLAN-AWARE USAGE</span><h2>Know your limits before processing</h2><p>Each working tool has its own daily credit balance. Supported file types, maximum file sizes and batch limits depend on the selected plan and are shown on the relevant tool page.</p></div><a className="button button-primary" href="/plans">Compare plans <ArrowRight size={16}/></a></div>
    </section>
  </PageShell>;
}

function PrivacyPage() {
  const points=[
    {icon:LockKeyhole,title:"Your media is processed locally",text:"CleanExif uses browser-based image and video processing. Selected media files and generated copies are not uploaded to CleanExif application servers. The file work happens on your device."},
    {icon:Gauge,title:"Account and daily-credit checks are separate",text:"When you sign in or use a credit-consuming action, CleanExif uses Supabase authentication and plan/usage records to verify your account, active plan, expiry and remaining daily credits. This account traffic does not include your selected media file."},
    {icon:FileText,title:"Account and subscription records",text:"Supabase stores the account email and Auth user ID, optional profile name, plan access and expiry details, subscription history, and separate daily usage counters for each tool. For manual paid-plan activation, an administrator may also record an optional WhatsApp number and private activation notes. These records are kept separate from selected media files."},
    {icon:Globe2,title:"Some page resources come from third parties",text:"Vercel hosts the website and Supabase provides authentication and account services. The site also requests the Inter typeface from Google Fonts and may load the video conversion engine from jsDelivr. These providers may receive standard connection information under their own policies; your selected media is not sent to Google Fonts or jsDelivr for conversion."},
    {icon:FileImage,title:"Files and results are temporary",text:"Selected files and generated copies are held in browser memory and temporary object URLs so the page can preview and download them. They are not stored in a CleanExif media library or attached to your account. Refreshing or closing the tab may clear access to temporary results."},
    {icon:ShieldCheck,title:"Metadata checks have limits",text:"Metadata differs by file format and software. The Scanner reports fields readable by its parser; the cleaner and GPS remover re-encode supported images and verify readable fields. This is not a forensic guarantee that every proprietary or hidden data structure has been removed."},
    {icon:Monitor,title:"Your browser and device matter",text:"Available memory, browser codec support and device performance affect processing. Especially large video conversions may fail on some devices even when the file is within the plan's size limit."}
  ];
  return <PageShell>
    <PageHero eyebrow="YOUR FILES, YOUR DEVICE" title="Privacy is built into the workflow" lead="CleanExif is designed so selected images and videos are processed in your browser. Here is what happens to your media, your account information and the resources the site uses."/>
    <section className="info-section container">
      <div className="info-section-heading"><span className="eyebrow">WHAT HAPPENS TO YOUR DATA</span><h2>Separate media processing from account services</h2><p>Your media files stay in the browser. Account and usage services verify your plan separately.</p></div>
      <div className="info-privacy-grid">{points.map(point=>{const Icon=point.icon;return <article key={point.title}><span><Icon size={20}/></span><div><h3>{point.title}</h3><p>{point.text}</p></div></article>;})}</div>
    </section>
    <section className="info-section info-section-tinted">
      <div className="container info-privacy-bottom">
        <div><span className="eyebrow">GOOD TO KNOW</span><h2>What CleanExif does not claim</h2><p>CleanExif is a general-purpose utility. An empty metadata scan or a clean-copy verification is not proof that every possible metadata format, hidden payload or proprietary data structure is absent. Always inspect exported files independently when privacy is especially important.</p></div>
        <div className="info-privacy-links"><a href="/privacy-policy"><FileText size={17}/> Read the full Privacy Policy <ArrowRight size={14}/></a><a href="/cookie-policy"><Globe2 size={17}/> Read the Cookie Policy <ArrowRight size={14}/></a><a href="/disclaimer"><ShieldCheck size={17}/> Read the Disclaimer <ArrowRight size={14}/></a></div>
      </div>
    </section>
  </PageShell>;
}

function FaqPage() {
  const [search,setSearch]=useState("");
  const [openKey,setOpenKey]=useState("Getting started-0");
  const query=search.trim().toLowerCase();
  const filtered=useMemo(()=>FAQ_GROUPS.map(group=>({
    ...group,
    items:group.items.filter(([question,answer])=>!query||(question+" "+answer).toLowerCase().includes(query))
  })).filter(group=>group.items.length>0),[query]);
  const total=FAQ_GROUPS.reduce((sum,group)=>sum+group.items.length,0);
  return <PageShell>
    <PageHero eyebrow="CLEANEXIF HELP CENTRE" title="Frequently asked questions" lead="Answers about all seven working tools, supported formats, daily credits, account limits and privacy."/>
    <section className="info-section container info-faq-section">
      <div className="info-faq-search"><Search size={18}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search questions about tools, formats, credits or privacy" aria-label="Search FAQs"/>{search&&<button type="button" onClick={()=>setSearch("")}>Clear</button>}</div>
      <p className="info-faq-count">Showing {filtered.reduce((sum,group)=>sum+group.items.length,0)} of {total} questions</p>
      {filtered.length?filtered.map(group=><section className="info-faq-group" key={group.title}>
        <h2>{group.title}</h2>
        <div className="info-faq-list">{group.items.map(([question,answer])=>{
          const key=group.title+"-"+FAQ_GROUPS.find(g=>g.title===group.title)!.items.findIndex(item=>item[0]===question);
          const isOpen=openKey===key;
          return <article className={"info-faq-item"+(isOpen?" is-open":"")} key={key}>
            <button type="button" onClick={()=>setOpenKey(isOpen?"":key)} aria-expanded={isOpen}><span>{question}</span><ChevronDown size={18}/></button>
            {isOpen&&<p>{answer}</p>}
          </article>;
        })}</div>
      </section>):<div className="info-faq-empty"><Search size={24}/><b>No matching questions</b><span>Try another search term, such as “credits”, “JPEG” or “video”.</span></div>}
    </section>
    <section className="info-section info-section-tinted"><div className="container info-callout"><div><span className="eyebrow">NEED MORE DETAIL?</span><h2>Explore how CleanExif works</h2><p>Read the tool workflows or review the full privacy information.</p></div><a className="button button-primary" href="/how-it-works">How it works <ArrowRight size={16}/></a></div></section>
  </PageShell>;
}


const toolSecurityNotes: Record<string,string> = {
  "/metadata-cleaner": "The cleaner reads supported image metadata in your browser, creates a fresh re-encoded copy and checks fields readable by its parser. The check is not a forensic guarantee that every proprietary or hidden data structure has been removed.",
  "/watermark": "Watermarking changes visible image pixels by adding a repeating text pattern. It is a branding feature, not a metadata-removal or redaction guarantee. Inspect the exported file before publishing sensitive content.",
  "/gps-remover": "The GPS remover creates a separate re-encoded image copy designed to remove common embedded metadata, including readable GPS fields. Other metadata may also be removed. Metadata formats vary, so independently inspect sensitive exports.",
  "/privacy-scanner": "The Scanner is read-only and reports only fields returned by its metadata parser. It does not modify the selected image. An empty report does not prove that every hidden or proprietary data structure is absent.",
  "/metadata-editor": "The Editor currently accepts JPEG / JPG files and writes only the supported fields shown in the tool. It can optionally remove GPS tags when saving. The original file remains unchanged; review the saved copy before sharing.",
  "/converter": "Image and video conversion runs in your browser. The video conversion engine is loaded on demand from jsDelivr; this downloads the conversion engine code, not your selected video. Output availability depends on enabled formats, browser and codec support.",
  "/image-size-reducer": "Image decoding and compression run locally in your browser and create a separate optimized copy. Very large images can use substantial device memory. A very small target may require lowering quality or dimensions and cannot be guaranteed for every image."
};

function ToolsGuidePage() {
  const ids=workingTools.map(tool=>tool.href.slice(1));
  return <PageShell>
    <header className="ce-tools-guide-hero">
      <div className="container">
        <span className="eyebrow"><ShieldCheck size={15}/> CLEANEXIF TOOL DOCUMENTATION</span>
        <h1>Every tool. Fully explained.</h1>
        <p>Explore what each CleanExif tool does, which formats it supports, how to use it and what its browser-based security model does—and does not—promise.</p>
        <nav className="ce-tools-guide-nav" aria-label="Jump to a tool">
          {workingTools.map(tool=>{const Icon=tool.icon;return <a key={tool.href} href={"#"+tool.href.slice(1)}><Icon size={14}/>{tool.name}</a>;})}
        </nav>
      </div>
    </header>
    <section className="container ce-tools-guide-content">
      {workingTools.map((tool,index)=>{
        const Icon=tool.icon;
        const id=ids[index];
        return <article className="ce-tool-guide-detail" id={id} key={tool.href}>
          <header className="ce-tool-guide-detail-head">
            <span className="ce-tool-guide-detail-icon"><Icon size={23}/></span>
            <div><small>TOOL {String(index+1).padStart(2,"0")} OF 07</small><h2>{tool.name}</h2><p>{tool.intro}</p></div>
          </header>
          <div className="ce-tool-guide-detail-body">
            <section>
              <h3>What this tool can do</h3>
              <ul className="ce-tool-guide-feature-list">{tool.features.map(feature=><li key={feature}><CheckCircle2 size={15}/>{feature}</li>)}</ul>
            </section>
            <aside className="ce-tool-guide-security">
              <h3><ShieldCheck size={16}/> Security & limitations</h3>
              <p>{toolSecurityNotes[tool.href]}</p>
            </aside>
          </div>
          <section className="ce-tool-guide-steps">
            {tool.steps.map((step,stepIndex)=><div className="ce-tool-guide-step" key={step}><b>{stepIndex+1}</b><span>{step}</span></div>)}
          </section>
          <div className="ce-tool-guide-actions">
            <a className="ce-tool-guide-open" href={tool.href}>Open {tool.name} <ArrowRight size={15}/></a>
            <span className="ce-tool-guide-format">Supported formats: {tool.formats}</span>
          </div>
        </article>;
      })}
    </section>
    <section className="container ce-tools-security-overview">
      <span className="eyebrow">HOW CLEANEXIF HANDLES YOUR DATA</span>
      <h2>Media processing and account services are separate.</h2>
      <p>CleanExif processes selected images and videos in your browser. Selected media files and generated copies are not uploaded to CleanExif application servers for processing. Authentication, plan access and daily usage checks are handled separately by Supabase. Temporary media previews and outputs use browser memory and object URLs; they are not saved to a CleanExif media library.</p>
      <div className="ce-tools-security-grid">
        <article className="ce-tools-security-card"><span><LockKeyhole size={17}/></span><b>Your media stays local</b><p>Image and video processing is performed in the browser. Closing or refreshing the tab may clear access to temporary results.</p></article>
        <article className="ce-tools-security-card"><span><Globe2 size={17}/></span><b>Some resources are loaded online</b><p>The site uses Vercel for hosting, Supabase for account services, Google Fonts for Inter and jsDelivr for the on-demand video conversion engine. These services may receive normal connection/request information.</p></article>
        <article className="ce-tools-security-card"><span><ScanSearch size={17}/></span><b>Checks have a defined scope</b><p>Metadata results are limited to fields readable by the relevant parser or export check. CleanExif is a general utility, not a forensic sanitization guarantee.</p></article>
      </div>
      <div className="ce-tools-guide-cta">
        <div><h2>Read the complete privacy policy</h2><p>For account data, hosting, third-party resources, temporary files and service limitations, review the full policy.</p></div>
        <a className="ce-tool-guide-open" href="/privacy-policy">Privacy Policy <ArrowRight size={15}/></a>
      </div>
    </section>
  </PageShell>;
}


function AboutPage() {
  return <PageShell>
    <PageHero eyebrow="ABOUT CLEANEXIF" title="A clearer way to handle photo privacy" lead="CleanExif is an independently developed browser-based workspace for inspecting image metadata, creating cleaner image copies and handling everyday image tasks with clear privacy information." />
    <section className="info-section container">
      <div className="info-section-heading"><span className="eyebrow">WHY IT EXISTS</span><h2>Make hidden image information easier to understand</h2><p>A photo can reveal more than its visible pixels. CleanExif helps people inspect that information before deciding what to share.</p></div>
      <div className="info-privacy-grid">
        <article><span><Eye size={20}/></span><div><h3>Understand before exporting</h3><p>Review readable camera, date, author and location fields where they are present in a supported image.</p></div></article>
        <article><span><LockKeyhole size={20}/></span><div><h3>Browser-based media processing</h3><p>Selected media is processed in your browser. Account, plan and usage checks are handled separately through Supabase.</p></div></article>
        <article><span><FileImage size={20}/></span><div><h3>Separate output files</h3><p>Supported workflows create a new output copy. The selected original is not intentionally overwritten by CleanExif.</p></div></article>
        <article><span><ShieldCheck size={20}/></span><div><h3>Honest limitations</h3><p>Metadata readers and re-encoding workflows have limits. CleanExif does not claim to provide forensic sanitization or certification.</p></div></article>
      </div>
    </section>
    <section className="info-section info-section-tinted"><div className="container info-callout"><div><span className="eyebrow">EXPLORE THE WORKSPACE</span><h2>See what each tool is designed to do</h2><p>Read supported formats, workflows, plan limits and security notes before choosing a tool.</p></div><a className="button button-primary" href="/tools-guide">Explore tool guides <ArrowRight size={16}/></a></div></section>
  </PageShell>;
}

function ContactPage() {
  return <PageShell>
    <PageHero eyebrow="CONTACT & SUPPORT" title="Contact the CleanExif team" lead="For help with a tool, account access, plan activation or a privacy question, use the support channel below and include enough detail for us to understand the issue." />
    <section className="info-section container">
      <div className="info-privacy-grid">
        <article><span><Globe2 size={20}/></span><div><h3>Tool and technical support</h3><p>Tell us which tool you were using, your browser and device, the file format and the exact message you saw. Avoid sending private images or sensitive metadata in a support message.</p></div></article>
        <article><span><FileText size={20}/></span><div><h3>Account and plan questions</h3><p>For account or activation questions, provide the email address associated with your CleanExif account. Never share your password or one-time sign-in code.</p></div></article>
        <article><span><LockKeyhole size={20}/></span><div><h3>Privacy requests</h3><p>Describe the page or account record involved. Selected media processing is separate from account, plan and usage records.</p></div></article>
        <article><span><ShieldCheck size={20}/></span><div><h3>Before contacting support</h3><p>Check the FAQ and tool guide first. They explain supported formats, plan limits, browser requirements and processing limitations.</p></div></article>
      </div>
      <div className="info-callout" style={{marginTop:28}}><div><span className="eyebrow">SUPPORT CHANNEL</span><h2>WhatsApp support</h2><p>Use the CleanExif support link to ask a question about the website or your account.</p></div><a className="button button-primary" href="https://wa.me/923197013743?text=Hi%20CleanExif%2C%20I%20need%20support." target="_blank" rel="noopener noreferrer">Contact support <ArrowRight size={16}/></a></div>
    </section>
  </PageShell>;
}

export default function InfoPages({type}:{type:InfoPageType}) {
  useEffect(()=>{
    const title=type==="how-it-works"?"How CleanExif Works":type==="privacy"?"Your Privacy at CleanExif":type==="tools-guide"?"CleanExif Tool Guides & Security":type==="about"?"About CleanExif":type==="contact"?"Contact CleanExif":"CleanExif FAQ";
    const description=type==="how-it-works"
      ?"Learn how to use CleanExif's seven image and video tools, from selecting media to downloading your result."
      :type==="privacy"
        ?"Understand how CleanExif processes media locally, handles account and daily-credit checks, and uses third-party resources."
        :type==="tools-guide"
          ?"Explore all seven CleanExif tools, their supported formats, step-by-step usage, browser processing and security limitations."
          :"Answers about CleanExif's Metadata Cleaner, Watermark Maker, GPS Remover, Privacy Scanner, EXIF Editor, Converter, Image Size Reducer, credits and privacy.";
    document.title=title+" | CleanExif";
    const pageDescription=type==="about"?"Learn why CleanExif was built, how its browser-based media workflows work and what limitations users should understand.":type==="contact"?"Contact CleanExif support for tool, account, plan activation and privacy questions.":type==="tools-guide"?"Explore all seven CleanExif tools, their supported formats, workflows and security limitations.":type==="faq"?"Find answers about CleanExif tools, supported formats, daily credits, account services and privacy.":type==="privacy"?"Understand how CleanExif processes media locally, handles account and daily-credit checks, and uses third-party resources.":"Learn how to use CleanExif’s seven image and video tools, from selecting media to downloading your result.";
    let meta=document.head.querySelector('meta[name="description"]') as HTMLMetaElement|null;
    if(!meta){meta=document.createElement("meta");meta.name="description";document.head.appendChild(meta);}
    meta.content=pageDescription;
    let canonical=document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement|null;
    if(!canonical){canonical=document.createElement("link");canonical.rel="canonical";document.head.appendChild(canonical);}
    canonical.href=window.location.origin+window.location.pathname;
  },[type]);
  if(type==="how-it-works")return <HowItWorksPage/>;
  if(type==="privacy")return <PrivacyPage/>;
  if(type==="tools-guide")return <ToolsGuidePage/>;
  if(type==="about")return <AboutPage/>;
  if(type==="contact")return <ContactPage/>;
  return <FaqPage/>;
}
