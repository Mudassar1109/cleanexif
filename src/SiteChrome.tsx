import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowRight, ChevronDown, CircleHelp, Home, Eye, Fingerprint, MapPin,
  Minimize2, PlayCircle, Repeat2, ScanSearch, Tag, Video, WandSparkles
} from "lucide-react";
import { cleanexifSupabase } from "./planAccess";
const AccountMenu = lazy(() => import("./AccountMenu").then(module => ({ default: module.AccountMenu })));

const toolGroups = [
  {
    title: "PRIVACY",
    items: [
      { label: "Image Metadata Cleaner", description: "Inspect and clean readable image metadata", href: "/metadata-cleaner", icon: Eye },
      { label: "GPS Location Remover", description: "Remove common embedded location tags", href: "/gps-remover", icon: MapPin },
      { label: "Image Privacy Scanner", description: "Review camera, GPS and identity fields", href: "/privacy-scanner", icon: ScanSearch }
    ]
  },
  {
    title: "CREATE",
    items: [
      { label: "Watermark Maker", description: "Add repeating text to image batches", href: "/watermark", icon: WandSparkles }
    ]
  },
  {
    title: "MODIFY",
    items: [
      { label: "EXIF Metadata Editor", description: "Edit supported JPEG metadata fields", href: "/metadata-editor", icon: Fingerprint }
    ]
  },
  {
    title: "CONVERT",
    items: [
      { label: "Image & Video Converter", description: "Convert supported image and video formats", href: "/converter", icon: Video }
    ]
  },
  {
    title: "OPTIMIZE",
    items: [
      { label: "Image Size Reducer", description: "Compress images to a custom KB or MB target", href: "/image-size-reducer", icon: Minimize2 }
    ]
  }
];

export function BrandLockup({ compact = false }: { compact?: boolean }) {
 return <a className={"brand"+(compact?" brand--compact":"")} href="/" aria-label="CleanExif home">
  <img className="brand-logo-image" src="/favicon.ico?v=2" alt="" aria-hidden="true" width={44} height={44} decoding="async"/>
  <span className="brand-wordmark"><span>Clean</span><span className="brand-wordmark-accent">Exif</span></span>
 </a>;
}

export function SiteHeader(){
 const [moreOpen,setMoreOpen]=useState(false);
 const [email,setEmail]=useState<string|null>(null);
 const navRef=useRef<HTMLElement|null>(null);
 useEffect(()=>{if(!cleanexifSupabase)return;cleanexifSupabase.auth.getSession().then(({data})=>setEmail(data.session?.user.email??null));const {data:{subscription}}=cleanexifSupabase.auth.onAuthStateChange((_event,session)=>setEmail(session?.user.email??null));return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{
  if(!moreOpen)return;
  const onPointerDown=(event:PointerEvent)=>{
   const target=event.target;
   if(target instanceof Node&&!navRef.current?.contains(target))setMoreOpen(false);
  };
  const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")setMoreOpen(false);};
  document.addEventListener("pointerdown",onPointerDown);
  document.addEventListener("keydown",onKeyDown);
  return()=>{document.removeEventListener("pointerdown",onPointerDown);document.removeEventListener("keydown",onKeyDown);};
 },[moreOpen]);
 const closeMenus=()=>setMoreOpen(false);
 const isActive=(href:string)=>href==="/account"
  ? window.location.pathname.startsWith("/account")
  : window.location.pathname===(href.split("#")[0]||"/");
 const bottomItem=(label:string,href:string,Icon:typeof Home)=>(
  <a key={href} className={"ce-bottom-nav-item"+(isActive(href)?" is-active":"")} href={href} aria-label={label} aria-current={isActive(href)?"page":undefined}>
   <span className="ce-bottom-nav-icon"><Icon size={22} strokeWidth={2}/></span>
   <span className="ce-bottom-nav-label">{label}</span>
  </a>
 );
 return <>
 <header className="site-header ce-site-header reference-header">
  <div className="container nav-inner ce-nav-inner">
   <BrandLockup />
   <nav ref={navRef} className="ce-nav-links" aria-label="Main navigation">
    <a className={"ce-featured-nav"+(isActive("/metadata-cleaner")?" is-active":"")} href="/metadata-cleaner">METADATA CLEANER</a>
    <a className={"ce-featured-nav"+(isActive("/image-size-reducer")?" is-active":"")} href="/image-size-reducer">IMAGE SIZE REDUCER</a>
    <a className={"ce-featured-nav"+(isActive("/converter")?" is-active":"")} href="/converter">CONVERTER</a>
    <div className={"ce-more-apps-wrap"+(moreOpen?" is-open":"")}>
     <button className="ce-more-apps-trigger" type="button" aria-haspopup="true" aria-controls="cleanexif-more-tools" aria-expanded={moreOpen} onClick={()=>setMoreOpen(v=>!v)}>
      <span className="ce-more-tools-label">More Tools</span><ChevronDown className="ce-more-apps-chevron" size={16}/>
     </button>
     {moreOpen&&<div className="ce-more-apps-menu reference-mega-menu" id="cleanexif-more-tools">
       {toolGroups.map(group=><section className="ce-mega-group" key={group.title}>
         <h3>{group.title}</h3>
         {group.items.map(item=>{const Icon=item.icon;return <a key={item.href} href={item.href} className={isActive(item.href)?"is-active":""} onClick={closeMenus}>
           <span className="ce-more-apps-icon"><Icon size={17}/></span>
           <span className="ce-more-apps-copy"><b>{item.label}</b><small>{item.description}</small></span>
         </a>;})}
       </section>)}
       <a className="ce-mega-all-tools" href="/#all-tools" onClick={closeMenus}>Browse all seven tools <ArrowRight size={15}/></a>
     </div>}
    </div>
    <a className="ce-secondary-nav" href="/how-it-works"><span className="ce-mobile-nav-icon"><PlayCircle size={19}/></span><span>How it works</span></a>
    <a className="ce-secondary-nav" href="/plans"><span className="ce-mobile-nav-icon"><Tag size={19}/></span><span>Pricing</span></a>
    <a className="ce-secondary-nav" href="/faq"><span className="ce-mobile-nav-icon"><CircleHelp size={19}/></span><span>FAQ</span></a>
    <div className="ce-account-actions ce-header-account">
     {email ? <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email}/></Suspense> : <><a className="ce-login-link" href="/login">Login</a><a className="ce-signup-link" href="/signup">Sign up</a></>}
    </div>
   </nav>
  </div>
 </header>
 <nav className="ce-bottom-nav" aria-label="Mobile navigation">
   {bottomItem("Home","/",Home)}
   {bottomItem("Metadata","/metadata-cleaner",Eye)}
   {bottomItem("Reducer","/image-size-reducer",Minimize2)}
   {bottomItem("Converter","/converter",Repeat2)}
   <div className={"ce-bottom-nav-item ce-bottom-nav-profile"+(isActive("/account")?" is-active":"")}>
    <span className="ce-bottom-nav-icon ce-bottom-nav-account-icon">
     <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email} mobileDock/></Suspense>
    </span>
    <span className="ce-bottom-nav-label">Profile</span>
   </div>
  </nav>
 </>;
}

export function SiteFooter(){
 return <footer className="ce-site-footer reference-footer">
  <div className="container">
   <div className="ce-footer-columns">
    <section><h3>PRODUCT</h3><a href="/">Home</a><a href="/#all-tools">All tools</a><a href="/plans">Pricing</a><a href="/how-it-works">How it works</a><a href="/faq">FAQ</a></section>
    <section><h3>TOOLS</h3><a href="/metadata-cleaner">Metadata Cleaner</a><a href="/watermark">Watermark Maker</a><a href="/gps-remover">GPS Location Remover</a><a href="/privacy-scanner">Privacy Scanner</a><a href="/metadata-editor">EXIF Editor</a><a href="/converter">Converter</a><a href="/image-size-reducer">Image Size Reducer</a><a href="/tools-guide">Tool Guides & Security</a></section>
    <section><h3>RESOURCES</h3><a href="/privacy">Privacy by design</a><a href="/blog">Photo privacy guides</a><a href="/account?tab=help">Account help</a><a href="/payment">Payment & activation</a></section>
    <section><h3>LEGAL</h3><a href="/privacy-policy">Privacy Policy</a><a href="/terms">Terms of Service</a><a href="/disclaimer">Disclaimer</a><a href="/cookie-policy">Cookie Policy</a></section>
   </div>
   <div className="ce-footer-bottom">
    <BrandLockup compact/>
    <span>© 2027 CleanExif · Private image processing in your browser</span>
    <span className="ce-footer-bottom-links"><a href="/privacy-policy">Privacy</a><a href="/terms">Terms</a><a href="/disclaimer">Disclaimer</a></span>
   </div>
  </div>
 </footer>;
}
