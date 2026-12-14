import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowRight, ChevronDown, Eye, Fingerprint, Grid2X2, Home, Menu, X,
  Image as ImageIcon, Layers3, MapPin, Minimize2, Repeat2,
  ScanSearch, ShieldCheck, Sparkles, Video, WandSparkles
} from "lucide-react";
import { cleanexifSupabase } from "./planAccess";
const AccountMenu = lazy(() => import("./AccountMenu").then(module => ({ default: module.AccountMenu })));

const categoryGroups = [
  {
    title: "Privacy & Metadata",
    description: "Remove, view and edit image metadata.",
    icon: Layers3,
    items: [
      { label: "Metadata Cleaner", description: "Inspect and remove readable EXIF data", href: "/metadata-cleaner", icon: Eye },
      { label: "GPS Location Remover", description: "Remove common location metadata", href: "/gps-remover", icon: MapPin },
      { label: "Privacy Scanner", description: "Review camera, GPS and author fields", href: "/privacy-scanner", icon: ScanSearch },
      { label: "EXIF Editor", description: "Edit supported JPEG metadata", href: "/metadata-editor", icon: Fingerprint }
    ]
  },
  {
    title: "Convert & Optimize",
    description: "Change formats and reduce image size.",
    icon: Repeat2,
    items: [
      { label: "Image Converter", description: "Convert supported image and video formats", href: "/converter", icon: Video },
      { label: "Image Size Reducer", description: "Compress images to a target file size", href: "/image-size-reducer", icon: Minimize2 },
      { label: "Image Resizer", description: "Change image dimensions in pixels", href: "/image-resizer", icon: Minimize2 }
    ]
  },
  {
    title: "Edit & Enhance",
    description: "Add branding and customize your images.",
    icon: ImageIcon,
    items: [
      { label: "Watermark Maker", description: "Add repeating text watermarks", href: "/watermark", icon: WandSparkles }
    ]
  },
  {
    title: "All Tools",
    description: "Access the complete collection of tools.",
    icon: Grid2X2,
    items: [
      { label: "View All Tools", description: "Explore all eight CleanExif tools", href: "/tools-guide", icon: Grid2X2 }
    ]
  }
];

export function BrandLockup({ compact = false }: { compact?: boolean }) {
 return <a className={"brand"+(compact?" brand--compact":"")} href="/" aria-label="CleanExif home">
  <img className="brand-logo-image" src="/favicon.ico?v=2" alt="" aria-hidden="true" width={44} height={44} decoding="async"/>
  <span className="brand-wordmark">
   <span className="brand-wordmark-title"><span>Clean</span><span className="brand-wordmark-accent">Exif</span></span>
   <small className="brand-tagline">Image Privacy Tools</small>
  </span>
 </a>;
}

export function SiteHeader(){
 const [categoriesOpen,setCategoriesOpen]=useState(false);
 const [mobileOpen,setMobileOpen]=useState(false);
 const [guestUpgrade,setGuestUpgrade]=useState<"daily-limit"|"batch-limit"|null>(null);
 const [email,setEmail]=useState<string|null>(null);
 const navRef=useRef<HTMLElement|null>(null);
 useEffect(()=>{const onGuestUpgrade=(event:Event)=>{const detail=(event as CustomEvent<{reason?:"daily-limit"|"batch-limit"}>).detail;setGuestUpgrade(detail?.reason==="batch-limit"?"batch-limit":"daily-limit");};window.addEventListener("cleanexif:guest-upgrade",onGuestUpgrade);return()=>window.removeEventListener("cleanexif:guest-upgrade",onGuestUpgrade);},[]);
 useEffect(()=>{if(!guestUpgrade)return;const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")setGuestUpgrade(null);};document.addEventListener("keydown",onKeyDown);return()=>document.removeEventListener("keydown",onKeyDown);},[guestUpgrade]);
 useEffect(()=>{if(!cleanexifSupabase)return;cleanexifSupabase.auth.getSession().then(({data})=>setEmail(data.session?.user.email??null));const {data:{subscription}}=cleanexifSupabase.auth.onAuthStateChange((_event,session)=>setEmail(session?.user.email??null));return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{
  if(!categoriesOpen)return;
  const onPointerDown=(event:PointerEvent)=>{
   const target=event.target;
   if(target instanceof Node&&!navRef.current?.contains(target))setCategoriesOpen(false);
  };
  const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")setCategoriesOpen(false);};
  document.addEventListener("pointerdown",onPointerDown);
  document.addEventListener("keydown",onKeyDown);
  return()=>{document.removeEventListener("pointerdown",onPointerDown);document.removeEventListener("keydown",onKeyDown);};
 },[categoriesOpen]);
 const closeCategories=()=>setCategoriesOpen(false);
 const isActive=(href:string)=>href==="/account"
  ? window.location.pathname.startsWith("/account")
  : href==="/"
    ? window.location.pathname==="/"
    : window.location.pathname===(href.split("#")[0]||"/");
 return <>
 <header className="site-header ce-site-header reference-header">
  <div className="container nav-inner ce-nav-inner">
   <button className="ce-mobile-toggle" type="button" aria-label={mobileOpen?"Close navigation":"Open navigation"} aria-expanded={mobileOpen} aria-controls="cleanexif-mobile-menu" onClick={()=>setMobileOpen(value=>!value)}><span>{mobileOpen?<X size={22}/>:<Menu size={22}/>}</span></button>
   <BrandLockup />
   <div className="ce-mobile-header-actions">
    {email ? <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email}/></Suspense> : <a className="ce-mobile-login-pill" href="/login">Login <ArrowRight size={14}/></a>}
   </div>
   <nav ref={navRef} id="cleanexif-mobile-menu" className={"ce-nav-links ce-desktop-nav"+(mobileOpen?" ce-nav-open":"")} aria-label="Main navigation" onClick={event=>{if((event.target as HTMLElement).closest("a"))setMobileOpen(false);}}>
    <a className={"ce-main-nav-link"+(isActive("/")?" is-active":"")} href="/">Home</a>
    <div
      className={"ce-categories-wrap"+(categoriesOpen?" is-open":"")}
      onMouseEnter={()=>setCategoriesOpen(true)}
      onFocus={()=>setCategoriesOpen(true)}
      onBlur={(event)=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setCategoriesOpen(false);}}
    >
     <button className="ce-categories-trigger" type="button" aria-haspopup="true" aria-controls="cleanexif-categories-menu" aria-expanded={categoriesOpen} onClick={()=>setCategoriesOpen(value=>!value)}>
      <span>Categories</span><ChevronDown className="ce-categories-chevron" size={17}/>
     </button>
     {categoriesOpen&&<div className="ce-categories-menu" id="cleanexif-categories-menu" role="region" aria-label="CleanExif tool categories">
       <div className="ce-categories-promo">
        <div className="ce-categories-promo-art" aria-hidden="true">
         <span className="ce-categories-promo-shield"><ShieldCheck size={38}/></span>
         <span className="ce-categories-promo-image"><ImageIcon size={37}/></span>
         <Sparkles className="ce-categories-promo-spark" size={17}/>
        </div>
        <h2>All Image Tools</h2>
        <p>A complete toolkit to clean, convert, optimize and protect your images.</p>
        <a href="/tools-guide" onClick={closeCategories}>Explore All Tools <ArrowRight size={16}/></a>
       </div>
       {categoryGroups.map(group=>{
        const GroupIcon=group.icon;
        return <section className="ce-category-column" key={group.title}>
         <div className="ce-category-heading">
          <span className="ce-category-heading-icon"><GroupIcon size={23}/></span>
          <span><b>{group.title}</b><small>{group.description}</small></span>
         </div>
         <div className="ce-category-links">
          {group.items.map(item=>{
           const Icon=item.icon;
           return <a key={item.href} href={item.href} className={"ce-category-link"+(isActive(item.href)?" is-active":"")} onClick={closeCategories}>
            <span className="ce-category-link-icon"><Icon size={17}/></span>
            <span className="ce-category-link-copy"><b>{item.label}</b><small>{item.description}</small></span>
            <ArrowRight className="ce-category-link-arrow" size={16}/>
           </a>;
          })}
         </div>
        </section>;
       })}
     </div>}
    </div>
    <a className={"ce-main-nav-link"+(isActive("/pricing")?" is-active":"")} href="/pricing">Pricing</a>
    <a className={"ce-main-nav-link"+(isActive("/how-it-works")?" is-active":"")} href="/how-it-works">How It Works</a>
    <a className={"ce-main-nav-link"+(isActive("/blog")?" is-active":"")} href="/blog">Blog</a>
    <a className={"ce-main-nav-link"+(isActive("/faq")?" is-active":"")} href="/faq">FAQ</a>
    <div className="ce-mobile-extra-links" aria-label="All CleanExif pages">
     <b className="ce-drawer-group-title">Privacy & Metadata</b>
     <a href="/metadata-cleaner"><Eye size={17}/> Metadata Cleaner</a><a href="/gps-remover"><MapPin size={17}/> GPS Location Remover</a><a href="/privacy-scanner"><ScanSearch size={17}/> Privacy Scanner</a><a href="/metadata-editor"><Fingerprint size={17}/> EXIF Metadata Editor</a>
     <b className="ce-drawer-group-title">Convert, Optimize & Edit</b>
     <a href="/watermark"><WandSparkles size={17}/> Watermark Maker</a><a href="/converter"><Video size={17}/> Image & Video Converter</a><a href="/image-size-reducer"><Minimize2 size={17}/> Image Size Reducer</a><a href="/image-resizer"><ImageIcon size={17}/> Image Resizer</a>
     <b className="ce-drawer-group-title">Main Pages</b>
     <a href="/"><Home size={17}/> Home</a><a href="/pricing">Pricing</a><a href="/how-it-works">How It Works</a><a href="/blog">Blog</a><a href="/faq">FAQ</a><a href="/tools-guide">Tool Guides & Security</a><a href="/account?tab=help">Support & Help</a>
     <div className="ce-drawer-bottom-cta">{email?<a href="/plans">Upgrade your plan <ArrowRight size={16}/></a>:<a href="/signup">Create a free account <ArrowRight size={16}/></a>}<a href="/account">Account <ArrowRight size={16}/></a></div>
    </div>
    <div className="ce-account-actions ce-header-account">
     {email ? <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email}/></Suspense> : <a className="ce-login-link ce-header-login" href="/login">Login</a>}
     {email ? <a className="ce-signup-link ce-header-cta" href="/plans">Upgrade <ArrowRight size={16}/></a> : <a className="ce-signup-link ce-header-cta" href="/signup">Get Started <ArrowRight size={16}/></a>}
    </div>
   </nav>
  </div>
 </header>
 {guestUpgrade&&<div className="ce-guest-upgrade-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setGuestUpgrade(null);}}>
  <section className="ce-guest-upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="ce-guest-upgrade-title" aria-describedby="ce-guest-upgrade-description">
   <button className="ce-guest-upgrade-close" type="button" aria-label="Close upgrade dialog" onClick={()=>setGuestUpgrade(null)}><X size={20}/></button>
   <span className="ce-guest-upgrade-icon"><ShieldCheck size={25}/></span>
   <span className="eyebrow">KEEP YOUR WORKFLOW GOING</span>
   <h2 id="ce-guest-upgrade-title">{guestUpgrade==="batch-limit"?"Guest batch limit reached":"Your 5 free images for today are used"}</h2>
   <p id="ce-guest-upgrade-description">{guestUpgrade==="batch-limit"?"Guest sessions can process up to 3 images in one batch. Create a free account for a higher daily allowance, or choose Pro for larger batches.":"You have reached the guest allowance of 5 successfully processed images today. Create a free account for 15 images per tool each day."}</p>
   <a className="ce-guest-upgrade-free" href="/signup?source=guest-limit"><b>Option A · Free Account</b><span>Sign up free to unlock 15 images/day</span><ArrowRight size={17}/></a>
   <a className="ce-guest-upgrade-pro" href="/pricing"><b>Option B · Pro / One-Time Pass</b><span>Go Pro ($7/mo or $59/yr) for 200 images per tool each day and 100-image ZIP batches. One-time passes are also available.</span><ArrowRight size={17}/></a>
   <small>Original files stay on your device. Creating an account does not upload selected media.</small>
  </section>
 </div>}
 </>;
}

export function SiteFooter(){
 return <footer className="ce-site-footer reference-footer">
  <div className="container">
   <div className="ce-footer-columns">
    <section><h3>PRODUCT</h3><a href="/">Home</a><a href="/tools-guide">All tools</a><a href="/pricing">Pricing</a><a href="/how-it-works">How it works</a><a href="/faq">FAQ</a></section>
    <section className="ce-footer-tools"><h3>TOOLS</h3><div className="ce-footer-tools-list"><a href="/metadata-cleaner">Metadata Cleaner</a><a href="/watermark">Watermark Maker</a><a href="/gps-remover">GPS Location Remover</a><a href="/privacy-scanner">Privacy Scanner</a><a href="/metadata-editor">EXIF Editor</a><a href="/converter">Converter</a><a href="/image-size-reducer">Image Size Reducer</a><a href="/image-resizer">Image Resizer</a><a href="/tools-guide">Tool Guides & Security</a></div></section>
    <section><h3>RESOURCES</h3><a href="/privacy">Privacy by design</a><a href="/blog">Blog</a><a href="/account?tab=help">Account help</a><a href="/payment">Payment & activation</a></section>
    <section><h3>LEGAL</h3><a href="/privacy-policy">Privacy Policy</a><a href="/terms">Terms of Service</a><a href="/disclaimer">Disclaimer</a><a href="/cookie-policy">Cookie Policy</a></section>
   </div>
   <div className="ce-footer-bottom">
    <BrandLockup compact/>
    <span>© 2026 CleanExif · Private image processing in your browser</span>
    <span className="ce-footer-bottom-links"><a href="/privacy-policy">Privacy</a><a href="/terms">Terms</a><a href="/disclaimer">Disclaimer</a><a href="/account?tab=help">Support & Feedback</a></span>
   </div>
  </div>
 </footer>;
}
