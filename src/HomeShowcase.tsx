import type { CSSProperties } from "react";
import {
  ArrowRight, Check, ChevronDown, Eye, FileImage, Fingerprint,
  Image as ImageIcon, LockKeyhole, MapPin, Minimize2, Repeat2,
  ScanSearch, ShieldCheck, Sparkles, Video, WandSparkles, Zap
} from "lucide-react";

const tools = [
  { id:"metadata", name:"Metadata Cleaner", href:"/metadata-cleaner", Icon:Eye, tag:"PRIVACY" },
  { id:"watermark", name:"Watermark Maker", href:"/watermark", Icon:WandSparkles, tag:"CREATE" },
  { id:"gps", name:"GPS Location Remover", href:"/gps-remover", Icon:MapPin, tag:"LOCATION" },
  { id:"scanner", name:"Privacy Scanner", href:"/privacy-scanner", Icon:ScanSearch, tag:"INSPECT" },
  { id:"editor", name:"EXIF Editor", href:"/metadata-editor", Icon:Fingerprint, tag:"EDIT" },
  { id:"converter", name:"Image & Video Converter", href:"/converter", Icon:Repeat2, tag:"CONVERT" },
  { id:"reducer", name:"Image Size Reducer", href:"/image-size-reducer", Icon:Minimize2, tag:"OPTIMIZE" },
];

function ShapeToolCard({tool,index}:{tool:typeof tools[number];index:number}) {
  const Icon=tool.Icon;
  return <a className="ce-shape-tool-card" data-tone={tool.id} href={tool.href} aria-label={tool.name+" — open tool"} style={{"--card-index":index} as CSSProperties}>
    <svg className="ce-shape-tool-svg" viewBox="0 0 300 210" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={"ce-shape-fill-"+tool.id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff"/>
          <stop offset="58%" stopColor="#fbfdff"/>
          <stop offset="100%" stopColor="#eaf3ff"/>
        </linearGradient>
        <linearGradient id={"ce-shape-line-"+tool.id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff"/>
          <stop offset="100%" stopColor="#cfe2fb"/>
        </linearGradient>
      </defs>
      <path className="ce-shape-tool-shadow" d="M22 14 C36 4 57 5 82 5 L226 5 C249 5 264 20 275 41 C286 62 279 81 254 96 L78 194 C45 213 8 191 8 157 L8 55 C8 35 10 22 22 14 Z"/>
      <path d="M22 14 C36 4 57 5 82 5 L226 5 C249 5 264 20 275 41 C286 62 279 81 254 96 L78 194 C45 213 8 191 8 157 L8 55 C8 35 10 22 22 14 Z" fill={"url(#ce-shape-fill-"+tool.id+")"} stroke={"url(#ce-shape-line-"+tool.id+")"} strokeWidth="2"/>
      <path className="ce-shape-tool-highlight" d="M25 18 C43 9 58 10 86 10 L218 10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".92"/>
    </svg>
    <span className="ce-shape-tool-icon"><Icon size={31} strokeWidth={1.8}/></span>
    <span className="ce-shape-tool-label">
      <small>{tool.tag}</small>
      <b>{tool.name}</b>
      <span>Explore tool <ArrowRight size={14}/></span>
    </span>
    <span className="ce-shape-tool-index">0{index+1}</span>
  </a>;
}

function ToolGuideBanner(){
  const icons=[Eye,ImageIcon,MapPin,ScanSearch,Fingerprint,Video,Minimize2];
  return <section className="ce-tool-guide-banner container" aria-label="CleanExif tool documentation">
    <div className="ce-guide-banner-icons" aria-hidden="true">
      {icons.map((Icon,index)=><span key={index}><Icon size={18}/></span>)}
    </div>
    <div className="ce-guide-banner-copy">
      <span className="eyebrow">KNOW YOUR TOOLS</span>
      <h2>Want to know exactly how each tool works?</h2>
      <p>Explore supported formats, step-by-step usage, browser processing and each tool’s security limitations in our detailed guide.</p>
    </div>
    <a href="/tools-guide" className="ce-guide-banner-link">Show details <ArrowRight size={16}/></a>
  </section>;
}

function FeaturePreview({type}:{type:"metadata"|"converter"|"reducer"}) {
  if(type==="metadata") return <div className="ce-feature-preview ce-preview-metadata" aria-hidden="true">
    <div className="ce-preview-windowbar"><span/><span/><span/><b>PHOTO INSPECTOR</b><i>LOCAL</i></div>
    <div className="ce-preview-metadata-body">
      <div className="ce-preview-photo"><ImageIcon size={40}/><span className="ce-preview-scanline"/></div>
      <div className="ce-preview-fields">
        <div><MapPin size={15}/><span><b>GPS location</b><small>Location data found</small></span><i/></div>
        <div><CameraIcon/><span><b>Camera details</b><small>Device information</small></span><i/></div>
        <div><Fingerprint size={15}/><span><b>EXIF metadata</b><small>Readable fields</small></span><i/></div>
      </div>
    </div>
    <div className="ce-preview-status"><ShieldCheck size={15}/> Review before sharing</div>
    <span className="ce-preview-orbit ce-orbit-one"/><span className="ce-preview-orbit ce-orbit-two"/>
  </div>;
  if(type==="converter") return <div className="ce-feature-preview ce-preview-converter" aria-hidden="true">
    <div className="ce-preview-windowbar"><span/><span/><span/><b>FORMAT CONVERTER</b><i>LOCAL</i></div>
    <div className="ce-convert-flow">
      <div className="ce-format-card"><span>FROM</span><b>JPG</b><small>Original image</small><ImageIcon size={25}/></div>
      <div className="ce-convert-arrow"><ArrowRight size={24}/><i/></div>
      <div className="ce-format-card ce-format-card-active"><span>TO</span><b>WEBP</b><small>New format</small><FileImage size={25}/></div>
    </div>
    <div className="ce-preview-status"><Zap size={15}/> Browser-based conversion</div>
    <div className="ce-convert-orbit"><Repeat2 size={24}/></div>
  </div>;
  return <div className="ce-feature-preview ce-preview-reducer" aria-hidden="true">
    <div className="ce-preview-windowbar"><span/><span/><span/><b>IMAGE SIZE REDUCER</b><i>LOCAL</i></div>
    <div className="ce-reducer-image"><ImageIcon size={44}/><span><ShieldCheck size={18}/></span></div>
    <div className="ce-reducer-meter"><div><span>ORIGINAL</span><b>Larger file</b><i><em/></i></div><ArrowRight size={21}/><div><span>OPTIMIZED</span><b>Smaller copy</b><i><em/></i></div></div>
    <div className="ce-preview-status"><Minimize2 size={15}/> Choose a target size</div>
  </div>;
}

function CameraIcon(){return <ImageIcon size={15}/>;}

const featured = [
  {
    type:"metadata" as const,
    id:"metadata",
    eyebrow:"01 · INSPECT & CLEAN",
    title:"Know what your photos carry before you share.",
    description:"Photos can contain readable camera, date, author and location details. Inspect what is present, create a separate clean copy and review the exported result.",
    bullets:["Inspect readable GPS, camera and EXIF fields","Create a separate re-encoded image copy","Review the metadata check before downloading"],
    cta:"Explore Metadata Cleaner",
    href:"/metadata-cleaner",
    reverse:false
  },
  {
    type:"converter" as const,
    id:"converter",
    eyebrow:"02 · CONVERT MEDIA",
    title:"Move between supported formats with control.",
    description:"Choose an image or video workflow, select an available output format and export a separate result from your browser.",
    bullets:["Choose image or video conversion","Select from formats currently enabled in the tool","Download a separate converted copy"],
    cta:"Explore Image & Video Converter",
    href:"/converter",
    reverse:true
  },
  {
    type:"reducer" as const,
    id:"reducer",
    eyebrow:"03 · OPTIMIZE FILES",
    title:"Make image files easier to upload and share.",
    description:"Set a preset or custom maximum size, adjust output quality and dimensions, then compare the result before downloading.",
    bullets:["Choose a preset or custom KB / MB target","Control quality and maximum dimensions","Keep your original file unchanged"],
    cta:"Explore Image Size Reducer",
    href:"/image-size-reducer",
    reverse:false
  }
];

function FeaturedTools(){
  return <section className="ce-featured-tools-section">
    <div className="container">
      <div className="ce-premium-section-heading">
        <span className="eyebrow">FEATURED WORKFLOWS</span>
        <h2>Three tools for everyday image tasks.</h2>
        <p>A closer look at the workflows CleanExif is built around.</p>
      </div>
      <div className="ce-featured-tools-list">
        {featured.map(item=><article className={"ce-feature-row"+(item.reverse?" is-reversed":"")} key={item.id}>
          <FeaturePreview type={item.type}/>
          <div className="ce-feature-arrow" aria-hidden="true"><span><ArrowRight size={24}/></span><i/></div>
          <div className="ce-feature-copy">
            <span className="eyebrow">{item.eyebrow}</span>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <ul>{item.bullets.map(b=><li key={b}><Check size={16}/>{b}</li>)}</ul>
            <a href={item.href}>{item.cta}<ArrowRight size={16}/></a>
          </div>
        </article>)}
      </div>
    </div>
  </section>;
}

function ReviewPreview(){
  return <section className="ce-review-section">
    <div className="container ce-review-inner">
      <div className="ce-review-copy">
        <span className="eyebrow">YOUR EXPERIENCE MATTERS</span>
        <h2>Simple tools. Clear privacy controls.</h2>
        <p>CleanExif is being shaped around practical workflows, transparent limits and processing that stays in your browser.</p>
      </div>
      <div className="ce-review-score-card">
        <div className="ce-review-score">4.8<span>/5</span></div>
        <div className="ce-review-stars" aria-label="Illustrative 4.8 out of 5 star rating">★★★★★</div>
        <b>Review score display</b>
        <small>Illustrative design preview only. Replace with verified customer feedback before presenting this as a live rating.</small>
      </div>
    </div>
  </section>;
}

const faqs=[
  ["Are my images or videos uploaded to CleanExif?","No. Selected media is processed locally in your browser and is not uploaded to CleanExif application servers for processing. Account and plan checks are handled separately."],
  ["Which file formats are supported?","Support depends on the tool. Metadata Cleaner accepts JPEG, PNG and WebP; EXIF Editor supports JPEG only; converter outputs depend on the enabled format and your browser. See the full tool guide for details."],
  ["Does a clean scan prove that every hidden field is gone?","No. CleanExif reports metadata fields readable by its parser. File formats and proprietary metadata vary, so a scan or clean-copy check is not a forensic guarantee."],
  ["Will CleanExif change my original file?","No. The tools create a separate output copy for download. Your selected original file is not overwritten."],
  ["Do I need an account to use the tools?","Sign-in is required for actions that use daily credits. Available credits, file sizes and batch limits depend on your plan and are shown on the tool and Plans pages."]
];

function HomeFaq(){
  return <section className="ce-home-faq-section">
    <div className="container ce-home-faq-layout">
      <div className="ce-home-faq-heading">
        <span className="eyebrow">QUICK ANSWERS</span>
        <h2>Questions, answered.</h2>
        <p>Need more detail? The full help centre covers every tool, supported format and privacy topic.</p>
        <a href="/faq">Visit the Help Centre <ArrowRight size={16}/></a>
      </div>
      <div className="ce-home-faq-list">
        {faqs.map(([question,answer],index)=><details className="ce-home-faq-card" key={question} open={index===0}>
          <summary><span><i>0{index+1}</i>{question}</span><ChevronDown size={18}/></summary>
          <p>{answer}</p>
        </details>)}
      </div>
    </div>
  </section>;
}

export default function HomeShowcase(){
  return <>
    <section className="ce-shape-tools-section section-pad" id="all-tools">
      <div className="container">
        <div className="ce-premium-section-heading ce-shape-tools-heading">
          <span className="eyebrow"><Sparkles size={13}/> THE CLEANEXIF TOOLKIT</span>
          <h2>One workspace. <span>Seven focused tools.</span></h2>
          <p>Choose a tool for the job. Each one has a clear purpose, a simple workflow and a separate result.</p>
        </div>
        <div className="ce-shape-tools-grid">
          {tools.map((tool,index)=><ShapeToolCard key={tool.id} tool={tool} index={index}/>)}
        </div>
      </div>
    </section>
    <ToolGuideBanner/>
    <FeaturedTools/>
    <ReviewPreview/>
    <HomeFaq/>
  </>;
}
