import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowRight, ChevronDown, Eye, Fingerprint, Grid2X2, Home,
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
      { label: "Image Size Reducer", description: "Compress images to a target file size", href: "/image-size-reducer", icon: Minimize2 }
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
      { label: "View All Tools", description: "Explore all seven CleanExif tools", href: "/tools-guide", icon: Grid2X2 }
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
 const [mobileCategoriesOpen,setMobileCategoriesOpen]=useState(false);
 const [email,setEmail]=useState<string|null>(null);
 const navRef=useRef<HTMLElement|null>(null);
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
 const closeMobileCategories=()=>setMobileCategoriesOpen(false);
 useEffect(()=>{
  if(!mobileCategoriesOpen)return;
  const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")closeMobileCategories();};
  document.addEventListener("keydown",onKeyDown);
  return()=>document.removeEventListener("keydown",onKeyDown);
 },[mobileCategoriesOpen]);
 const isActive=(href:string)=>href==="/account"
  ? window.location.pathname.startsWith("/account")
  : href==="/"
    ? window.location.pathname==="/"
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
   <nav ref={navRef} className="ce-nav-links ce-desktop-nav" aria-label="Main navigation">
    <a className={"ce-main-nav-link"+(isActive("/")?" is-active":"")} href="/">Home</a>
    <div
      className={"ce-categories-wrap"+(categoriesOpen?" is-open":"")}
      onMouseEnter={()=>setCategoriesOpen(true)}
      onMouseLeave={()=>setCategoriesOpen(false)}
      onFocus={()=>setCategoriesOpen(true)}
      onBlur={(event)=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setCategoriesOpen(false);}}
    >
     <button className="ce-categories-trigger" type="button" aria-haspopup="true" aria-controls="cleanexif-categories-menu" aria-expanded={categoriesOpen} onClick={()=>setCategoriesOpen(true)}>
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
    <a className={"ce-main-nav-link"+(isActive("/plans")?" is-active":"")} href="/plans">Pricing</a>
    <a className={"ce-main-nav-link"+(isActive("/how-it-works")?" is-active":"")} href="/how-it-works">How It Works</a>
    <a className={"ce-main-nav-link"+(isActive("/blog")?" is-active":"")} href="/blog">Blog</a>
    <a className={"ce-main-nav-link"+(isActive("/faq")?" is-active":"")} href="/faq">FAQ</a>
    <div className="ce-account-actions ce-header-account">
     {email ? <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email}/></Suspense> : <a className="ce-login-link ce-header-login" href="/login">Login</a>}
     <a className="ce-signup-link ce-header-cta" href={email?"/metadata-cleaner#tool":"/signup"}>Get Started <ArrowRight size={16}/></a>
    </div>
   </nav>
  </div>
 </header>
 <nav className="ce-bottom-nav" aria-label="Mobile navigation">
   {bottomItem("Home","/",Home)}
   {bottomItem("Metadata","/metadata-cleaner",Eye)}
   <button className={"ce-bottom-nav-item ce-bottom-nav-categories"+(mobileCategoriesOpen?" is-active":"")} type="button" aria-label="Categories" aria-haspopup="dialog" aria-expanded={mobileCategoriesOpen} onClick={()=>setMobileCategoriesOpen(open=>!open)}>
    <span className="ce-bottom-nav-icon"><Grid2X2 size={22} strokeWidth={2}/></span>
    <span className="ce-bottom-nav-label">Categories</span>
   </button>
   {bottomItem("Converter","/converter",Repeat2)}
   <div className={"ce-bottom-nav-item ce-bottom-nav-profile"+(isActive("/account")?" is-active":"")}>
    <span className="ce-bottom-nav-icon ce-bottom-nav-account-icon">
     <Suspense fallback={<span className="ce-account-placeholder"/>}><AccountMenu email={email} mobileDock/></Suspense>
    </span>
    <span className="ce-bottom-nav-label">Profile</span>
   </div>
 </nav>
 {mobileCategoriesOpen&&<div className="ce-mobile-category-backdrop" role="presentation" onClick={closeMobileCategories}>
  <section className="ce-mobile-category-sheet" role="dialog" aria-modal="true" aria-label="CleanExif categories" onClick={event=>event.stopPropagation()}>
   <div className="ce-mobile-category-sheet-head">
    <div><strong>Categories</strong><small>Explore CleanExif tools</small></div>
    <button type="button" className="ce-mobile-category-close" aria-label="Close categories" onClick={closeMobileCategories}>×</button>
   </div>
   <a className="ce-mobile-category-all" href="/tools-guide" onClick={closeMobileCategories}><Grid2X2 size={18}/> View all tools <ArrowRight size={16}/></a>
   <div className="ce-mobile-category-groups">
    {categoryGroups.map(group=>{
     const GroupIcon=group.icon;
     return <section className="ce-mobile-category-group" key={group.title}>
      <div className="ce-mobile-category-group-title"><span><GroupIcon size={18}/></span><div><strong>{group.title}</strong><small>{group.description}</small></div></div>
      <div className="ce-mobile-category-items">
       {group.items.map(item=>{
        const Icon=item.icon;
        return <a key={item.href} href={item.href} onClick={closeMobileCategories}><span><Icon size={17}/></span><b>{item.label}</b><ArrowRight size={15}/></a>;
       })}
      </div>
     </section>;
    })}
   </div>
  </section>
 </div>}
 </>;
}

export function SiteFooter(){
 return <footer className="ce-site-footer reference-footer">
  <div className="container">
   <div className="ce-footer-columns">
    <section><h3>PRODUCT</h3><a href="/">Home</a><a href="/tools-guide">All tools</a><a href="/plans">Pricing</a><a href="/how-it-works">How it works</a><a href="/faq">FAQ</a></section>
    <section><h3>TOOLS</h3><a href="/metadata-cleaner">Metadata Cleaner</a><a href="/watermark">Watermark Maker</a><a href="/gps-remover">GPS Location Remover</a><a href="/privacy-scanner">Privacy Scanner</a><a href="/metadata-editor">EXIF Editor</a><a href="/converter">Converter</a><a href="/image-size-reducer">Image Size Reducer</a><a href="/tools-guide">Tool Guides & Security</a></section>
    <section><h3>RESOURCES</h3><a href="/privacy">Privacy by design</a><a href="/blog">Blog</a><a href="/account?tab=help">Account help</a><a href="/payment">Payment & activation</a></section>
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
