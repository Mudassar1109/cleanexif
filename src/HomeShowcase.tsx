import { useState } from "react";
import HomepagePricing from "./HomepagePricing";
import "./homepage-pricing.css";
import {
  ArrowRight, Check, ChevronDown, Eye, FileImage, Fingerprint,
  Image as ImageIcon, LockKeyhole, MapPin, Minimize2, Repeat2,
  ScanSearch, ShieldCheck, Video, WandSparkles, Zap
} from "lucide-react";


const workflowGroups = [
  { id: "deep-clean", label: "Deep Clean", description: "Create a fresh image copy with common EXIF and GPS details removed.", tools: [
    { name: "Metadata Cleaner", detail: "Remove common EXIF, IPTC and XMP fields", href: "/metadata-cleaner", Icon: ShieldCheck },
    { name: "GPS Location Remover", detail: "Remove readable location tags", href: "/gps-remover", Icon: MapPin }
  ]},
  { id: "inspect-edit", label: "Inspect & Edit EXIF", description: "Understand what a photo contains and edit supported JPEG fields.", tools: [
    { name: "Privacy Scanner", detail: "Inspect GPS, camera, date and author fields", href: "/privacy-scanner", Icon: ScanSearch },
    { name: "EXIF Metadata Editor", detail: "Edit supported JPEG metadata tags", href: "/metadata-editor", Icon: Fingerprint }
  ]},
  { id: "optimize", label: "Compress, Convert & Watermark", description: "Prepare smaller, resized, converted and branded image copies.", tools: [
    { name: "Image Size Reducer", detail: "Reduce file size to a KB or MB target", href: "/image-size-reducer", Icon: Minimize2 },
    { name: "Image & Video Converter", detail: "Convert formats supported by your browser", href: "/converter", Icon: Repeat2 },
    { name: "Watermark Maker", detail: "Add repeating text branding", href: "/watermark", Icon: WandSparkles },
    { name: "Image Resizer", detail: "Set custom image dimensions", href: "/image-resizer", Icon: ImageIcon }
  ]}
];

function UnifiedWorkflowTabs(){
  const [activeId,setActiveId]=useState("deep-clean");
  const active=workflowGroups.find(group=>group.id===activeId)??workflowGroups[0];
  return <section className="ce-home-workspace container" aria-labelledby="ce-home-workspace-title">
    <div className="ce-home-workspace-heading"><span className="eyebrow">ONE PRIVATE WORKSPACE</span><h2 id="ce-home-workspace-title">Choose what you need to do.</h2><p>Eight core tools are grouped into three clear workflows.</p></div>
    <div className="ce-home-workspace-tabs" role="tablist" aria-label="Image workflow">
      {workflowGroups.map(group=><button key={group.id} type="button" role="tab" aria-selected={activeId===group.id} aria-controls={"ce-workflow-panel-"+group.id} className={activeId===group.id?"is-active":""} onClick={()=>setActiveId(group.id)}>{group.label}</button>)}
    </div>
    <div className="ce-home-workspace-panel" id={"ce-workflow-panel-"+active.id} role="tabpanel">
      <p>{active.description}</p>
      <div className="ce-home-workspace-tools">{active.tools.map(tool=><a key={tool.href} href={tool.href} className="ce-home-workspace-tool"><span className="ce-home-workspace-tool-icon"><tool.Icon size={20}/></span><span><b>{tool.name}</b><small>{tool.detail}</small></span><ArrowRight size={17}/></a>)}</div>
    </div>
  </section>;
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
        <h2>Eight core tools. Three clear workflows.</h2>
        <p>Eight core tools are grouped into three clear workflows.</p>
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
      <div className="ce-review-score-card ce-trust-proof-card">
        <div className="ce-trust-proof-grid"><span><ShieldCheck size={19}/><b>100%</b><small>Client-side processing</small></span><span><LockKeyhole size={19}/><b>Zero</b><small>Media uploads to CleanExif</small></span><span><Zap size={19}/><b>Instant</b><small>Browser re-encoding</small></span></div>
      </div>
    </div>
  </section>;
}

const faqs=[
  ["Are my images or videos uploaded to CleanExif?","No. Selected media is processed locally in your browser and is not uploaded to CleanExif application servers for processing. Account and plan checks are handled separately."],
  ["Which file formats are supported?","Support depends on the tool. Metadata Cleaner accepts JPEG, PNG and WebP; EXIF Editor supports JPEG only; converter outputs depend on the enabled format and your browser. See the full tool guide for details."],
  ["Does a clean scan prove that every hidden field is gone?","CleanExif creates a fresh browser-re-encoded copy designed to strip standard EXIF, GPS, IPTC and XMP metadata. Some formats can contain rare proprietary vendor-specific binary chunks that are not consistently exposed by browser parsers. For highly sensitive files, independently inspect the exported copy before sharing."],
  ["Will CleanExif change my original file?","No. The tools create a separate output copy for download. Your selected original file is not overwritten."],
  ["Do I need an account to use the tools?","You can start with a small guest allowance without creating an account. A free account provides a higher daily allowance and keeps your usage and plan details available across sessions."]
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

function MobileToolsGrid(){
  const tools=[
    {name:"Metadata Cleaner",desc:"Remove common photo metadata",href:"/metadata-cleaner",Icon:ShieldCheck},
    {name:"Watermark Maker",desc:"Add repeating brand marks",href:"/watermark",Icon:WandSparkles},
    {name:"GPS Location Remover",desc:"Remove readable location tags",href:"/gps-remover",Icon:MapPin},
    {name:"Privacy Scanner",desc:"Review camera and date fields",href:"/privacy-scanner",Icon:ScanSearch},
    {name:"EXIF Metadata Editor",desc:"Edit supported JPEG fields",href:"/metadata-editor",Icon:Fingerprint},
    {name:"Image & Video Converter",desc:"Convert supported media formats",href:"/converter",Icon:Repeat2},
    {name:"Image Size Reducer",desc:"Create smaller image copies",href:"/image-size-reducer",Icon:Minimize2},
    {name:"Image Resizer",desc:"Set custom pixel dimensions",href:"/image-resizer",Icon:ImageIcon}
  ];
  return <section className="ce-mobile-tools-grid container" aria-label="Eight core tools">
    {tools.map(tool=><a className="ce-mobile-tool-card" href={tool.href} key={tool.href}><span><tool.Icon size={17}/></span><b>{tool.name}</b><small>{tool.desc}</small></a>)}
  </section>;
}

export default function HomeShowcase(){
  return <>
    <UnifiedWorkflowTabs/>
    <MobileToolsGrid/>
    <ToolGuideBanner/>
    <FeaturedTools/>
    <HomepagePricing/>
    <ReviewPreview/>
    <HomeFaq/>
  </>;
}
