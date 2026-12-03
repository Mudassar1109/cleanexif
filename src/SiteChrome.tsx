import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowRight, ChevronDown, CircleHelp, Grid2X2, Home, Image as ImageIcon, Eye, Fingerprint, MapPin,
  Menu, Minimize2, PlayCircle, Repeat2, ScanSearch, Tag, Video, X, WandSparkles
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
 const [open,setOpen]=useState(false);
 const [moreOpen,setMoreOpen]=useState(false);
 const [email,setEmail]=useState<string|null>(null);
 const navRef=useRef<HTMLElement|null>(null);
 const toggleRef=useRef<HTMLButtonElement|null>(null);
 const railRef=useRef<HTMLElement|null>(null);
 useEffect(()=>{if(!cleanexifSupabase)return;cleanexifSupabase.auth.getSession().then(({data})=>setEmail(data.session?.user.email??null));const {data:{subscription}}=cleanexifSupabase.auth.onAuthStateChange((_event,session)=>setEmail(session?.user.email??null));return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{
  if(!open&&!moreOpen)return;
  const onPointerDown=(event:PointerEvent)=>{
   const target=event.target;
   const insideAccountPopover = target instanceof Element && target.closest(".account-popover");
   if(target instanceof Node&&!insideAccountPopover&&!navRef.current?.contains(target)&&!toggleRef.current?.contains(target)&&!railRef.current?.contains(target)){setOpen(false);setMoreOpen(false);}
  };
  const onKeyDown=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){
    if(moreOpen){setMoreOpen(false);return;}
    setOpen(false);
    toggleRef.current?.focus();
   }
  };
  document.addEventListener("pointerdown",onPointerDown);
  document.addEventListener("keydown",onKeyDown);
  return()=>{document.removeEventListener("pointerdown",onPointerDown);document.removeEventListener("keydown",onKeyDown);};
 },[open,moreOpen]);
 const closeMenus=()=>{setOpen(false);setMoreOpen(false);};
 const isActive=(href:string)=>window.location.pathname===(href.split("#")[0]||"/");
 const featuredLinks = [
  {label:"Metadata Cleaner",href:"/metadata-cleaner",icon:Home},
  {label:"Image Size Reducer",href:"/image-size-reducer",icon:ImageIcon},
  {label:"Converter",href:"/converter",icon:Repeat2}
 ];
 const openMoreTools=()=>{setOpen(true);setMoreOpen(true);};
 return <header className={"site-header ce-site-header reference-header"+(open?" is-mobile-nav-open":"")}>
  <div className="container nav-inner ce-nav-inner">
   <BrandLockup />
   <nav ref={navRef} id="cleanexif-main-navigation" className={"ce-nav-links"+(open?" ce-nav-open":"")} aria-label="Main navigation">
    <div className="ce-mobile-nav-heading"><span>EXPLORE CLEANEXIF</span><small>Choose a tool or learn more</small></div>
    {featuredLinks.map(item=>{const Icon=item.icon;return <a key={item.href} className={"ce-featured-nav"+(isActive(item.href)?" is-active":"")} href={item.href} onClick={closeMenus}>
      <span className="ce-mobile-nav-icon"><Icon size={19}/></span><span>{item.label}</span>
    </a>;})}
    <div className={"ce-more-apps-wrap"+(moreOpen?" is-open":"")}>
     <button className="ce-more-apps-trigger" type="button" aria-haspopup="true" aria-controls="cleanexif-more-tools" aria-expanded={moreOpen} onClick={()=>setMoreOpen(v=>!v)}>
      <span className="ce-mobile-nav-icon"><Grid2X2 size={19}/></span><span className="ce-more-tools-label">More Tools</span><ChevronDown className="ce-more-apps-chevron" size={16}/>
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
    <a className="ce-secondary-nav" href="/how-it-works" onClick={closeMenus}><span className="ce-mobile-nav-icon"><PlayCircle size={19}/></span><span>How it works</span></a>
    <a className="ce-secondary-nav" href="/plans" onClick={closeMenus}><span className="ce-mobile-nav-icon"><Tag size={19}/></span><span>Pricing</span></a>
    <a className="ce-secondary-nav" href="/faq" onClick={closeMenus}><span className="ce-mobile-nav-icon"><CircleHelp size={19}/></span><span>FAQ</span></a>
    <div className="ce-account-actions ce-header-account">
     {email ? <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email}/></Suspense> : <><a className="ce-login-link" href="/login" onClick={closeMenus}>Login</a><a className="ce-signup-link" href="/signup" onClick={closeMenus}>Sign up</a></>}
    </div>
   </nav>
   {open&&<button className="ce-nav-backdrop" type="button" aria-label="Close navigation menu" onClick={closeMenus}/>}
   <button ref={toggleRef} className="ce-mobile-launcher" type="button" aria-label={open?"Close navigation":"Open navigation"} aria-controls="cleanexif-main-navigation" aria-expanded={open} onClick={()=>{setOpen(v=>!v);setMoreOpen(false);}}>
    {open?<X size={21}/>:<Menu size={21}/>}
   </button>
   <aside ref={railRef} className={"ce-mobile-rail"+(open?" is-open":"")} aria-label="Quick navigation">
    <div className="ce-rail-primary">
     {featuredLinks.map(item=>{const Icon=item.icon;return <a key={item.href} href={item.href} className={"ce-rail-link"+(isActive(item.href)?" is-active":"")} aria-label={item.label} title={item.label} onClick={closeMenus}><Icon size={21}/></a>;})}
    </div>
    <div className="ce-rail-divider"/>
    <button className={"ce-rail-link ce-rail-more"+(moreOpen?" is-active":"")} type="button" aria-label="More Tools" title="More Tools" aria-expanded={moreOpen} onClick={()=>{if(!open) openMoreTools();else setMoreOpen(v=>!v);}}>
     <Grid2X2 size={21}/>
    </button>
    <div className="ce-rail-spacer"/>
    <div className="ce-rail-secondary">
     <a className="ce-rail-link" href="/how-it-works" aria-label="How it works" title="How it works" onClick={closeMenus}><PlayCircle size={21}/></a>
     <a className="ce-rail-link" href="/plans" aria-label="Pricing" title="Pricing" onClick={closeMenus}><Tag size={21}/></a>
     <a className="ce-rail-link" href="/faq" aria-label="FAQ" title="FAQ" onClick={closeMenus}><CircleHelp size={21}/></a>
    </div>
    <div className="ce-rail-profile" aria-label="Account profile">
     <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email} mobileRail/></Suspense>
    </div>
   </aside>
  </div>
 </header>;
}

export function SiteFooter(){
 return <footer className="ce-site-footer reference-footer">
  <div className="container">
   <div className="ce-footer-columns">
    <section><h3>PRODUCT</h3><a href="/">Home</a><a href="/#all-tools">All tools</a><a href="/plans">Pricing</a><a href="/how-it-works">How it works</a><a href="/faq">FAQ</a></section>
    <section><h3>TOOLS</h3><a href="/metadata-cleaner">Metadata Cleaner</a><a href="/watermark">Watermark Maker</a><a href="/gps-remover">GPS Location Remover</a><a href="/privacy-scanner">Privacy Scanner</a><a href="/metadata-editor">EXIF Editor</a><a href="/converter">Converter</a><a href="/image-size-reducer">Image Size Reducer</a></section>
    <section><h3>RESOURCES</h3><a href="/privacy">Privacy by design</a><a href="/blog">Photo privacy guides</a><a href="/account?tab=help">Account help</a><a href="/payment">Payment & activation</a></section>
    <section><h3>LEGAL</h3><a href="/privacy-policy">Privacy Policy</a><a href="/terms">Terms of Service</a><a href="/disclaimer">Disclaimer</a><a href="/cookie-policy">Cookie Policy</a></section>
   </div>
   <div className="ce-footer-bottom">
    <BrandLockup compact/>
    <span>© 2026 CleanExif · Private image processing in your browser</span>
    <span className="ce-footer-bottom-links"><a href="/privacy-policy">Privacy</a><a href="/terms">Terms</a><a href="/disclaimer">Disclaimer</a></span>
   </div>
  </div>
 </footer>;
}
