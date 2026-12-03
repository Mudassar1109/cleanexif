import "./home-feature-banners.css";
import {
  ArrowRight, ChevronDown, Eye, Fingerprint,
  Image as ImageIcon, MapPin, Minimize2, ScanSearch, Video
} from "lucide-react";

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

const featured = [
  {
    id:"metadata",
    href:"/metadata-cleaner",
    banner:"/homepage-banners/homepage-metadata.svg",
    alt:"CleanExif full-width banner: View and Remove Hidden Metadata, with the EXIF photo comparison and privacy call to action."
  },
  {
    id:"converter",
    href:"/converter",
    banner:"/homepage-banners/homepage-converter.svg",
    alt:"CleanExif full-width banner: Convert Images and Videos with Ease, showing the format conversion visual and converter call to action."
  },
  {
    id:"reducer",
    href:"/image-size-reducer",
    banner:"/homepage-banners/homepage-reducer.svg",
    alt:"CleanExif full-width banner: Reduce Image Size for Easier Sharing, showing original and optimized image previews with size and quality controls."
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
      <div className="ce-featured-tools-list ce-featured-banners">
        {featured.map((item,index)=><a
          className="ce-feature-banner"
          href={item.href}
          aria-label={item.alt}
          key={item.id}
        >
          <img
            src={item.banner}
            alt={item.alt}
            width={1600}
            height={900}
            loading={index===0?"eager":"lazy"}
            fetchPriority={index===0?"high":"auto"}
            decoding="async"
          />
        </a>)}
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
    <ToolGuideBanner/>
    <FeaturedTools/>
    <ReviewPreview/>
    <HomeFaq/>
  </>;
}
