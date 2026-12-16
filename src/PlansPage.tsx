import { useEffect,useState,type FormEvent } from "react";
import { Check,ShieldCheck,LogIn,LogOut,MessageCircle,Sparkles,LockKeyhole,CreditCard } from "lucide-react";
import {cleanexifSupabase,usePlanAccess} from "./planAccess";
import { getPlanPresentation, WORKING_TOOLS } from "./planPresentation";
import "./plans.css";
import "./mobile-first.css";
import { SiteHeader, SiteFooter } from "./SiteChrome";

type PricingPlan={id?:string;code:string;name:string;description:string|null;price_monthly:number;watermark_images_per_batch:number;watermark_total_mb:number;max_file_mb:number;max_image_file_mb:number;max_video_file_mb:number;daily_images_limit:number;active:boolean;sort_order:number};
const DEFAULT_PLANS:PricingPlan[]=[
 {code:"free",name:"Free",description:"For personal image privacy, essential cleanup and everyday media conversions.",price_monthly:0,watermark_images_per_batch:10,watermark_total_mb:100,max_file_mb:25,max_image_file_mb:25,max_video_file_mb:100,daily_images_limit:15,active:true,sort_order:0},
 {code:"pro",name:"Pro",description:"For creators who need more daily credits and larger media files.",price_monthly:4.99,watermark_images_per_batch:50,watermark_total_mb:500,max_file_mb:50,max_image_file_mb:50,max_video_file_mb:500,daily_images_limit:50,active:true,sort_order:1},
 {code:"business",name:"Business",description:"For professional workflows with the highest available limits.",price_monthly:12.99,watermark_images_per_batch:100,watermark_total_mb:1000,max_file_mb:100,max_image_file_mb:100,max_video_file_mb:1024,daily_images_limit:200,active:true,sort_order:2}
];

export default function PlansPage({accountOnly=false}:{accountOnly?:boolean}){
 const {limits,email,emailVerified,loading,expiryCountdown,isPlanExpired}=usePlanAccess();const [plans,setPlans]=useState<PricingPlan[]>([]),[plansLoaded,setPlansLoaded]=useState(false),[plansError,setPlansError]=useState("");const [authEmail,setAuthEmail]=useState(""),[password,setPassword]=useState("");
 const [mode,setMode]=useState<"signin"|"signup">("signup"),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const requestedUpgrade=new URLSearchParams(window.location.search).get("upgrade");
 const requestedUpgradeNotice=requestedUpgrade==="pro"||requestedUpgrade==="business"
  ?email&&emailVerified?<p className="plans-notice" role="status">Your email {email} is verified. Continue with the {requestedUpgrade==="pro"?"Pro":"Business"} activation button below.</p>
   :email?<p className="plans-note" role="status">Verify your account email before requesting a paid plan.</p>
   :<p className="plans-note" role="status">Sign in or create an account to continue your paid plan request.</p>
  :null;
 useEffect(()=>{
  if(!cleanexifSupabase){setPlans(DEFAULT_PLANS);setPlansLoaded(true);return;}
  let cancelled=false;
  void cleanexifSupabase.from("cleanexif_plans")
   .select("*")
   .eq("active",true).order("sort_order")
   .then(({data,error:queryError})=>{
    if(cancelled)return;
    if(queryError){setPlansError("Could not refresh plan details. Showing the last built-in defaults.");setPlans(DEFAULT_PLANS);}
    else setPlans((data||[]).map((row:any)=>{
      const defaults=DEFAULT_PLANS.find(plan=>plan.code===row.code);
      const mediaLimitsReady=row.max_image_file_mb!=null&&row.max_video_file_mb!=null;
      if(!mediaLimitsReady&&defaults){
       return {...row,watermark_images_per_batch:defaults.watermark_images_per_batch,watermark_total_mb:defaults.watermark_total_mb,max_file_mb:defaults.max_file_mb,max_image_file_mb:defaults.max_image_file_mb,max_video_file_mb:defaults.max_video_file_mb,daily_images_limit:defaults.daily_images_limit,description:defaults.description};
      }
      return {...row,max_image_file_mb:Number(row.max_image_file_mb??row.max_file_mb??25),max_video_file_mb:Number(row.max_video_file_mb??(row.code==="business"?1024:row.code==="pro"?500:100))};
     }) as PricingPlan[]);
    setPlansLoaded(true);
   },()=>{
    if(cancelled)return;
    setPlansError("Could not refresh plan details. Showing the last built-in defaults.");
    setPlans(DEFAULT_PLANS);
    setPlansLoaded(true);
   });
  return()=>{cancelled=true;};
 },[]);
 const displayPlans=plansLoaded?plans:DEFAULT_PLANS;
 const currentPlanOrder=displayPlans.find(plan=>plan.code===limits.code)?.sort_order;
 async function submit(e:FormEvent){
  e.preventDefault();
  if(!cleanexifSupabase){setError("Account service is not configured. Please contact support.");return;}
  setBusy(true);setError("");setNotice("");
  try{
   const cleanEmail=authEmail.trim().toLowerCase();
   const result=mode==="signup"
    ?await cleanexifSupabase.auth.signUp({email:cleanEmail,password,options:{emailRedirectTo:window.location.origin+"/"}})
    :await cleanexifSupabase.auth.signInWithPassword({email:cleanEmail,password});
   if(result.error){
    const msg=result.error.message;
    if(mode==="signin"&&/invalid login credentials/i.test(msg))setError("This email/password was not accepted. If you have not created and verified a CleanExif account yet, choose Create account first. Otherwise use Forgot password.");
    else if(/already registered|already been registered|user already registered/i.test(msg))setError("An account already exists with this email. Choose Sign in, or use Forgot password if needed.");
    else if(/email not confirmed/i.test(msg))setError("Your email is not verified yet. Open the confirmation email from Supabase, verify it, then sign in.");
    else setError(msg);
   }else if(mode==="signup"&&!result.data.session){
    setNotice("Account request received. Check your inbox and spam folder for the Supabase confirmation email. Verify it before signing in. If no email arrives, ask support to check Supabase email settings.");
   }else{
    setNotice("Successfully signed in. Your plan access is loading.");
    setPassword("");
   }
  }catch(err){
   setError(err instanceof Error?err.message:"Could not reach the account service. Check your internet connection and try again.");
  }finally{setBusy(false);}
 }
 async function signInWithGoogle(){
  if(!cleanexifSupabase){setError("Account service is not configured. Please contact support.");return;}
  setBusy(true);setError("");setNotice("");
  try{
   const {error}=await cleanexifSupabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+"/",queryParams:{access_type:"offline",prompt:"select_account"}}});
   if(error){setError(error.message);setBusy(false);}
  }catch(err){setError(err instanceof Error?err.message:"Google sign-in could not be started. Please try again.");setBusy(false);}
 }
 async function resetPassword(){
  if(!cleanexifSupabase){setError("Account service is not configured. Please contact support.");return;}
  if(!authEmail.trim()){setError("Enter your account email first, then choose Forgot password.");return;}
  setBusy(true);setError("");setNotice("");
  try{
   const {error}=await cleanexifSupabase.auth.resetPasswordForEmail(authEmail.trim().toLowerCase(),{redirectTo:window.location.origin+"/plans"});
   if(error)setError(error.message);else setNotice("If an account exists for this email, a password-reset link has been sent. Check your inbox and spam folder.");
  }catch(err){setError(err instanceof Error?err.message:"Password reset request failed. Please try again.");}
  finally{setBusy(false);}
 }
 return <div className="plans-page"><SiteHeader />
 <main className="container plans-main"><div className="plans-intro"><span className="eyebrow"><Sparkles size={14}/> SIMPLE, PRIVATE MEDIA TOOLS</span><h1>{accountOnly?"Your CleanExif account":<>Choose the plan that <span>fits your workflow.</span></>}</h1><p>{accountOnly?"Sign in or create an account to manage your CleanExif access.":"Choose the daily credit allowance and file sizes that match your workflow. Every working tool has its own separate daily balance. Supported image and video processing stays in your browser."}</p><div className="plans-trust-row"><span><ShieldCheck size={15}/> Private browser processing</span><span><Check size={15}/> No auto-renewal</span><span><MessageCircle size={15}/> WhatsApp-assisted activation</span></div></div>
 {!accountOnly&&<><div className="current-plan"><ShieldCheck size={18}/><span>{email?<>Signed in as <b>{email}</b> · Current access: <b>{limits.name}</b>{expiryCountdown&&<> · {isPlanExpired?"Previous subscription expired":"Plan expires in"}: <b>{expiryCountdown}</b></>}</>:<>You are using the <b>Free plan</b>. Create an account to connect a manually activated subscription.</>}</span></div>
 {plansError&&<p className="plans-note" role="status">{plansError}</p>}
 {!accountOnly&&requestedUpgradeNotice}
 {!accountOnly&&error&&<p className="plans-error" role="alert">{error}</p>}
 {!accountOnly&&notice&&<p className="plans-notice" role="status">{notice}</p>}
 <section className="plans-grid">{displayPlans.map(plan=>{
  const presentation=getPlanPresentation(plan);
  const {code,title,bullets}=presentation;
  const isIncluded=Boolean(email&&!isPlanExpired&&currentPlanOrder!==undefined&&Number(plan.sort_order)<=Number(currentPlanOrder));
  return <article className={"pricing-card "+(code==="pro"?"pricing-featured":"")} key={plan.id||plan.code}>
   {presentation.popularBadge&&<span className="pricing-tag">{presentation.popularBadge}</span>}
   <div className="pricing-topline"><span className="pricing-name">{title}</span>{presentation.cornerBadge&&<span className="pricing-current">{presentation.cornerBadge}</span>}</div>
      <div className="pricing-price-row">
       <div className="pricing-price-current"><h2>{presentation.price}</h2><small>{presentation.pricePeriod}</small></div>
      </div>
   <ul>{bullets.map(item=><li key={item}><Check size={16}/>{item}</li>)}</ul>
   {loading?<button className="button button-secondary" type="button" disabled>Checking current plan…</button>
    :isIncluded?<button className="button button-secondary" type="button" disabled aria-current={code===limits.code?"true":undefined}><LockKeyhole size={16}/>{code===limits.code?"Current plan":"Included in "+limits.name}</button>
    :code==="free"?<a className="button button-secondary" href="/watermark">Continue free</a>
    :<button className="button button-primary" type="button" onClick={()=>window.location.assign("/payment?plan="+encodeURIComponent(code))} disabled={busy}>
      <CreditCard size={16}/>
      {"Choose bank & pay"}
    </button>}
  </article>;
 })}{!displayPlans.length&&<p className="plans-note">No plans are currently available. Please contact support.</p>}</section>
 <section className="plans-comparison" aria-labelledby="plans-comparison-title">
  <div className="plans-section-heading">
   <span className="eyebrow">COMPARE PLANS</span>
   <h2 id="plans-comparison-title">Choose the right capacity</h2>
   <p>Compare the limits included with each plan.</p>
  </div>
  <div className="plans-comparison-table-wrap">
   <table className="plans-comparison-table">
    <thead><tr><th scope="col">Feature</th>{displayPlans.map(plan=><th scope="col" key={plan.code}>{plan.name}</th>)}</tr></thead>
    <tbody>
     <tr><th scope="row">Monthly price</th>{displayPlans.map(plan=><td key={plan.code}>{plan.price_monthly===0?"Free":"$"+Number(plan.price_monthly).toFixed(2)+" / month"}</td>)}</tr>
     <tr><th scope="row">Daily credits per tool</th>{displayPlans.map(plan=><td key={plan.code}>{plan.daily_images_limit}</td>)}</tr>
     <tr><th scope="row">Maximum image size</th>{displayPlans.map(plan=><td key={plan.code}>{Number(plan.max_image_file_mb??plan.max_file_mb)} MB</td>)}</tr>
     <tr><th scope="row">Maximum video size</th>{displayPlans.map(plan=><td key={plan.code}>{Number(plan.max_video_file_mb??(plan.code==="business"?1024:plan.code==="pro"?500:100))>=1024&&Number(plan.max_video_file_mb??1024)%1024===0?(Number(plan.max_video_file_mb??1024)/1024)+" GB":Number(plan.max_video_file_mb??(plan.code==="pro"?500:100))+" MB"}</td>)}</tr>
     <tr><th scope="row">Images per batch</th>{displayPlans.map(plan=><td key={plan.code}>{plan.watermark_images_per_batch}</td>)}</tr>
     <tr><th scope="row">Combined batch size</th>{displayPlans.map(plan=><td key={plan.code}>{Number(plan.watermark_total_mb)>=1024&&Number(plan.watermark_total_mb)%1024===0?(Number(plan.watermark_total_mb)/1024)+" GB":Number(plan.watermark_total_mb)+" MB"}</td>)}</tr>
     <tr><th scope="row">Private browser processing</th>{displayPlans.map(plan=><td key={plan.code}><Check size={16} aria-label="Included"/></td>)}</tr>
    </tbody>
   </table>
  </div>
 </section>
 <section className="plans-faq" aria-labelledby="plans-faq-title">
  <div className="plans-section-heading">
   <span className="eyebrow">NEED TO KNOW</span>
   <h2 id="plans-faq-title">Frequently asked questions</h2>
   <p>Clear answers about credits, upgrades and activation.</p>
  </div>
  <div className="plans-faq-list">
   <details><summary>What is a daily credit?</summary><p>One successful file action uses one credit. Each working tool has its own separate daily credit balance.</p></details>
   <details><summary>Do unused credits roll over?</summary><p>No. Daily credits reset at midnight Pakistan time and unused credits do not roll over.</p></details>
   <details><summary>Can I upgrade my plan?</summary><p>Yes. Choose Pro or Business from this page and follow the payment instructions. Your paid access starts after payment verification and manual activation.</p></details>
   <details><summary>How is my payment verified?</summary><p>Choose a supported payment method, send your payment details through the provided WhatsApp process, and our team will verify the payment before activating your plan.</p></details>
   <details><summary>Are my images uploaded to CleanExif servers?</summary><p>Image processing for the listed browser-based tools runs on your device. Your original image files are not sent to CleanExif servers for processing.</p></details>
   <details><summary>When does my paid plan expire?</summary><p>Your plan remains active until the expiry date recorded during activation. You can check your current access and expiry details from your account.</p></details>
  </div>
 </section>
 <section className="plans-working-tools">
   <div className="plans-section-heading"><span className="eyebrow">WHAT IS INCLUDED</span><h2>Tools that are working today</h2><p>Plan credits apply only to features currently available in CleanExif.</p></div>
   <div className="plans-working-grid">{WORKING_TOOLS.map(tool=><article className="plans-working-card" key={tool.name}>
    <div className="plans-working-card-top"><span><Check size={15}/></span><small>{tool.formats}</small></div>
    <h3>{tool.name}</h3><p>{tool.description}</p>
   </article>)}</div>
  </section>
  <section className="plans-tool-access"><div><span className="eyebrow">DAILY CREDIT RULES</span><h2>One successful file action uses one credit</h2><p>Each working tool has its own daily credit balance. Cleaner and watermark batches use one credit for every successfully processed image. A successful scan, GPS export, EXIF save or conversion uses one credit. Failed operations do not consume credits. Unused credits do not roll over and each allowance resets at midnight Pakistan time.</p></div><a href="/account">View your usage <span>→</span></a></section>
 </>}{accountOnly&&<section className="plans-account"><div><span className="eyebrow">CUSTOMER ACCOUNT</span><h2>{email?"Your CleanExif account":"Create an account before activation"}</h2><p>Create your account first, then message us on WhatsApp using the same email. After payment verification, an admin activates your plan and your limits update automatically.</p><div className="activation-steps"><span><b>01</b> Create your account</span><span><b>02</b> Contact us on WhatsApp</span><span><b>03</b> Admin verifies payment and activates access</span></div>{email&&<p className="plans-account-state">Signed in: {email}</p>}</div>{email?<button className="button button-secondary" onClick={()=>void cleanexifSupabase?.auth.signOut()}><LogOut size={16}/> Sign out</button>:<form onSubmit={submit}><div className="plans-auth-toggle"><button type="button" className={mode==="signup"?"active":""} onClick={()=>setMode("signup")}>Create account</button><button type="button" className={mode==="signin"?"active":""} onClick={()=>setMode("signin")}>Sign in</button></div><button type="button" className="google-auth-button" onClick={()=>void signInWithGoogle()} disabled={busy}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.73 7.18l7.28 5.64c4.25-3.92 7.49-9.72 7.49-17.29z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.28-5.64c-2.02 1.35-4.6 2.15-8.62 2.15-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48z"/></svg>Continue with Google</button><div className="auth-divider"><span>or continue with email</span></div><label>Email address<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required autoComplete="email"/></label><label>Password<input type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete={mode==="signup"?"new-password":"current-password"}/></label><button className="button button-primary" disabled={busy}><LogIn size={16}/>{busy?"Please wait…":mode==="signup"?"Create account":"Sign in"}</button>{error&&<p className="plans-error">{error}</p>}{mode==="signin"&&<button type="button" className="plans-forgot" onClick={()=>void resetPassword()} disabled={busy}>Forgot password?</button>}{notice&&<p className="plans-notice">{notice}</p>}</form>}</section>}
 {!accountOnly&&<p className="plans-note">File-size limits apply to each file. Image batch limits apply to the Metadata Cleaner and Watermark Maker. Very large browser-based videos can require several times the source size in device memory; the 1 GB Business limit does not guarantee every device can complete a 1 GB conversion. Paid plans are activated manually through WhatsApp after payment verification. Access expires on the date recorded by the admin.</p>}</main>
 <SiteFooter /></div>;
}
