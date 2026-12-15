import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { getPlanPresentation, sizeLabel, WORKING_TOOLS } from "./planPresentation";
import { BrandLockup } from "./SiteChrome";
import { LogOut, ShieldCheck, Users, CreditCard, Package, Plus, RefreshCw, Search, X, CheckCircle2, AlertCircle, Check, ExternalLink } from "lucide-react";


type Plan = { id:string; code:string; name:string; description:string|null; price_monthly:number; watermark_images_per_batch:number; watermark_total_mb:number; max_file_mb:number; max_image_file_mb:number; max_video_file_mb:number; daily_images_limit:number; active:boolean; sort_order:number };
type Customer = { id:string|null; user_id:string|null; email:string; whatsapp:string|null; plan_id:string; status:"active"|"expired"|"cancelled"|"pending"|"free"; starts_at:string; expires_at:string|null; notes:string|null; created_at:string; cleanexif_plans?:{name:string;code:string} };
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase: SupabaseClient | null = url && anon ? createClient(url,anon,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}) : null;
const money = (n:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
const dateLabel = (s:string|null) => s ? new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date(s)) : "No expiry";
const planLimitSummary = (plan:Plan) => {
 const details=getPlanPresentation(plan);
 return `${details.dailyCredits} daily credits per tool · Images ${details.imageLimit} · Videos ${details.videoLimit}`;
};
const expiryCountdownLabel = (s:string|null) => {
 if(!s)return "Lifetime access";
 const remaining=new Date(s).getTime()-Date.now();
 if(remaining<=0)return "Expired";
 const days=Math.floor(remaining/86400000);
 const hours=Math.floor((remaining%86400000)/3600000);
 return days>0?`Expires in ${days}d ${hours}h`:`Expires in ${hours}h`;
};
const todayPakistanInput = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const pakistanDateInput = (s:string|null) => s ? new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(s)) : "";


function AdminBrandBar(){return <header className="admin-brand-bar"><div className="container"><BrandLockup compact/><div className="admin-brand-actions"><span>ADMIN PANEL</span><a href="/" className="admin-site-link">View website <ExternalLink size={14}/></a></div></div></header>;}

export default function AdminPage(){
 const [session,setSession]=useState<Session|null>(null),[email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [plans,setPlans]=useState<Plan[]>([]),[customers,setCustomers]=useState<Customer[]>([]),[history,setHistory]=useState<any[]>([]);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const [query,setQuery]=useState(""),[tab,setTab]=useState<"customers"|"plans"|"history">("customers"),[showForm,setShowForm]=useState(false);
 const [editingPlan,setEditingPlan]=useState<Plan|null>(null),[editingCustomer,setEditingCustomer]=useState<Customer|null>(null);
 const [planForm,setPlanForm]=useState({code:"",name:"",description:"",price_monthly:"0",watermark_images_per_batch:"10",watermark_total_mb:"100",max_file_mb:"25",max_image_file_mb:"25",max_video_file_mb:"100",daily_images_limit:"15",active:true,sort_order:"0"});
 const [customerForm,setCustomerForm]=useState({email:"",whatsapp:"",plan_id:"",status:"active" as Customer["status"],starts_at:todayPakistanInput(),expires_at:"",notes:""});
 const [showPassword,setShowPassword]=useState(false);
 const adminReady=!!supabase;
 useEffect(()=>{ if(!supabase){setLoading(false);return;} supabase.auth.getSession().then(({data})=>setSession(data.session)).finally(()=>setLoading(false)); const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s)); return ()=>subscription.unsubscribe(); },[]);
 useEffect(()=>{ if(session) void loadData(); },[session]);
 async function loadData(){
  if(!supabase)return; setLoading(true);setError("");
  try{
   const [p,c,h]=await Promise.all([supabase.from("cleanexif_plans").select("*").order("sort_order"),supabase.rpc("cleanexif_admin_list_customer_access"),supabase.rpc("cleanexif_admin_list_subscription_history")]);
   if(p.error||c.error||h.error)setError(p.error?.message||c.error?.message||h.error?.message||"Could not load admin data.");
   else {setPlans(p.data||[]);setCustomers((c.data||[]).map((row:any)=>({...row,cleanexif_plans:{name:row.plan_name,code:row.plan_code}})));setHistory(h.data||[]);}
  }catch(error){setError(error instanceof Error?error.message:"Could not load admin data.");}
  finally{setLoading(false);}
 }
 async function signIn(e:FormEvent){
  e.preventDefault();if(!supabase)return;setSaving(true);setError("");
  try{const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)setError(error.message);}
  catch(error){setError(error instanceof Error?error.message:"Could not sign in. Please try again.");}
  finally{setSaving(false);}
 }
 async function signOut(){
  if(!supabase)return;setSaving(true);setError("");
  try{
   const {error:signOutError}=await supabase.auth.signOut();
   if(signOutError){setError(signOutError.message);return;}
   setSession(null);setPlans([]);setCustomers([]);setHistory([]);
  }catch(error){setError(error instanceof Error?error.message:"Could not sign out. Please try again.");}
  finally{setSaving(false);}
 }
 async function savePlan(e:FormEvent){
  e.preventDefault();if(!supabase)return;setError("");setNotice("");
  const code=planForm.code.trim().toLowerCase().replace(/[^a-z0-9-]/g,"-");
  const name=planForm.name.trim();
  const price=Number(planForm.price_monthly),daily=Number(planForm.daily_images_limit);
  const batchImages=Number(planForm.watermark_images_per_batch),batchTotal=Number(planForm.watermark_total_mb);
  const imageFile=Number(planForm.max_image_file_mb),videoFile=Number(planForm.max_video_file_mb),sortOrder=Number(planForm.sort_order);
  if(!code||!name){setError("Enter a valid plan name and plan code.");return;}
  if(!Number.isFinite(price)||price<0||!Number.isInteger(daily)||daily<1||!Number.isInteger(batchImages)||batchImages<1||!Number.isInteger(batchTotal)||batchTotal<1||!Number.isInteger(imageFile)||imageFile<1||imageFile>1024||!Number.isInteger(videoFile)||videoFile<1||videoFile>1024||!Number.isInteger(sortOrder)||sortOrder<0){
   setError("Check the plan values: price must be zero or higher; daily credits, batch counts and sizes must be positive whole numbers; file limits must be 1–1024 MB.");return;
  }
  setSaving(true);
  const payload={code,name,description:planForm.description.trim()||null,price_monthly:price,watermark_images_per_batch:batchImages,watermark_total_mb:batchTotal,max_file_mb:imageFile,max_image_file_mb:imageFile,max_video_file_mb:videoFile,daily_images_limit:daily,active:planForm.active,sort_order:sortOrder};
  try{
   const result=editingPlan?await supabase.from("cleanexif_plans").update(payload).eq("id",editingPlan.id):await supabase.from("cleanexif_plans").insert(payload);
   if(result.error)setError(result.error.message);else{setNotice(editingPlan?"Plan updated.":"Plan created.");setShowForm(false);setEditingPlan(null);await loadData();}
  }catch(error){setError(error instanceof Error?error.message:"Could not save the plan. Please try again.");}
  finally{setSaving(false);}
 }
 async function saveCustomer(e:FormEvent){
  e.preventDefault();if(!supabase)return;setError("");setNotice("");
  const emailValue=customerForm.email.trim().toLowerCase();
  const startsDate=new Date(customerForm.starts_at+"T00:00:00+05:00");
  const expiresDate=customerForm.expires_at?new Date(customerForm.expires_at+"T23:59:59+05:00"):null;
  if(!emailValue||!customerForm.plan_id||!customerForm.starts_at||Number.isNaN(startsDate.getTime())){setError("Enter a valid customer email, plan and start date.");return;}
  if(expiresDate&& (Number.isNaN(expiresDate.getTime())||expiresDate.getTime()<startsDate.getTime())){setError("The expiry date must be on or after the plan start date.");return;}
  const payload={email:emailValue,whatsapp:customerForm.whatsapp.trim()||null,plan_id:customerForm.plan_id,status:customerForm.status,starts_at:startsDate.toISOString(),expires_at:expiresDate?.toISOString()??null,notes:customerForm.notes.trim()||null};
  setSaving(true);
  try{
   const {error:saveError}=await supabase.rpc("cleanexif_admin_save_customer_access",{
    p_email:payload.email,p_whatsapp:payload.whatsapp,p_plan_id:payload.plan_id,p_status:payload.status,
    p_starts_at:payload.starts_at,p_expires_at:payload.expires_at,p_notes:payload.notes,p_access_id:editingCustomer?.id??null
   });
   if(saveError)setError(saveError.message);else{setNotice(editingCustomer?"Customer plan updated.":"Plan activated for customer.");setShowForm(false);setEditingCustomer(null);await loadData();}
  }catch(error){setError(error instanceof Error?error.message:"Could not save customer access. Please try again.");}
  finally{setSaving(false);}
 }
 function openNewCustomer(){setEditingCustomer(null);setEditingPlan(null);setCustomerForm({email:"",whatsapp:"",plan_id:plans.find(p=>p.active)?.id||"",status:"active",starts_at:todayPakistanInput(),expires_at:"",notes:""});setShowForm(true);}
 function openEditCustomer(c:Customer){setEditingCustomer(c);setEditingPlan(null);setCustomerForm({email:c.email,whatsapp:c.whatsapp||"",plan_id:c.plan_id,status:c.status==="free"?"active":c.status,starts_at:pakistanDateInput(c.starts_at),expires_at:pakistanDateInput(c.expires_at),notes:c.notes||""});setShowForm(true);}
 function openNewPlan(){setEditingPlan(null);setEditingCustomer(null);setPlanForm({code:"",name:"",description:"",price_monthly:"0",watermark_images_per_batch:"10",watermark_total_mb:"100",max_file_mb:"25",max_image_file_mb:"25",max_video_file_mb:"100",daily_images_limit:"15",active:true,sort_order:String(plans.length)});setShowForm(true);}
 function openEditPlan(p:Plan){setEditingPlan(p);setEditingCustomer(null);setPlanForm({code:p.code,name:p.name,description:p.description||"",price_monthly:String(p.price_monthly),watermark_images_per_batch:String(p.watermark_images_per_batch),watermark_total_mb:String(p.watermark_total_mb),max_file_mb:String(p.max_file_mb),max_image_file_mb:String(p.max_image_file_mb??p.max_file_mb??25),max_video_file_mb:String(p.max_video_file_mb??100),daily_images_limit:String(p.daily_images_limit??15),active:p.active,sort_order:String(p.sort_order)});setShowForm(true);}
 const filtered=useMemo(()=>customers.filter(c=>c.email.includes(query.toLowerCase())||(c.whatsapp||"").includes(query)),[customers,query]);
 const activeCount=customers.filter(c=>c.status==="active"&&new Date(c.starts_at)<=new Date()&&(!c.expires_at||new Date(c.expires_at)>new Date())).length;
 const pendingCount=customers.filter(c=>c.status==="pending").length;
 const selectedPlan=plans.find(p=>p.id===customerForm.plan_id)||null;
 const selectedPlanPresentation=selectedPlan?getPlanPresentation(selectedPlan):null;
 if(!adminReady)return <div className="admin-page"><AdminBrandBar/><main className="admin-narrow"><ShieldCheck size={34}/><h1>Admin setup required</h1><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your Vercel environment variables, then redeploy. Apply the SQL migration in the project first.</p></main></div>;
 if(loading&&!session)return <div className="admin-page"><AdminBrandBar/><div className="admin-loading">Loading secure admin…</div></div>;
 if(!session)return <div className="admin-page"><AdminBrandBar/><main className="admin-login"><div className="admin-login-icon"><ShieldCheck size={25}/></div><span className="eyebrow">PRIVATE ADMIN AREA</span><h1>CleanExif Admin</h1><p>Sign in with your authorized administrator account.</p><form onSubmit={signIn}><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/></label><label>Password<input type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label><label className="admin-check"><input type="checkbox" checked={showPassword} onChange={e=>setShowPassword(e.target.checked)}/> Show password</label>{error&&<p className="admin-error"><AlertCircle size={15}/>{error}</p>}<button className="button button-primary" disabled={saving}>{saving?"Signing in…":"Sign in securely"}</button></form><small>Access is restricted by database-level admin permissions.</small></main></div>;
 return <div className="admin-page"><AdminBrandBar/><div className="admin-toolbar"><span className="admin-secure"><ShieldCheck size={14}/> Secure admin</span><button className="admin-logout" onClick={signOut}><LogOut size={15}/> Sign out</button></div>
 <main className="admin-main"><div className="admin-title-row"><div><span className="eyebrow">CONTROL CENTER</span><h1>CleanExif Admin</h1><p>Manage website plan offers, customer access and manual WhatsApp activations.</p></div>{(tab==="customers"||tab==="plans")&&<button className="button button-primary" onClick={tab==="customers"?openNewCustomer:openNewPlan}><Plus size={16}/>{tab==="customers"?"Activate customer plan":"Create plan"}</button>}</div>
 <div className="admin-stats"><article><Users/><span>Customers</span><b>{customers.length}</b></article><article><CheckCircle2/><span>Active subscriptions</span><b>{activeCount}</b></article><article><Package/><span>Available plans</span><b>{plans.filter(p=>p.active).length}</b></article><article><CreditCard/><span>Pending requests</span><b>{pendingCount}</b></article></div>
 <div className="admin-toolbar"><div className="admin-tabs"><button className={tab==="customers"?"active":""} onClick={()=>{setTab("customers");setShowForm(false)}}>Customers & activations</button><button className={tab==="plans"?"active":""} onClick={()=>{setTab("plans");setShowForm(false)}}>Plan settings</button><button className={tab==="history"?"active":""} onClick={()=>{setTab("history");setShowForm(false)}}>Subscription history</button></div><button className="admin-refresh" onClick={()=>void loadData()}><RefreshCw size={15}/> Refresh</button></div>
 {error&&<p className="admin-error admin-alert"><AlertCircle size={15}/>{error}</p>}{notice&&<p className="admin-success"><CheckCircle2 size={15}/>{notice}</p>}
 {showForm&&<section className="admin-form-card"><div className="admin-form-head"><h2>{editingPlan?"Edit plan":editingCustomer?"Edit customer access":tab==="plans"?"Create plan":"Activate customer plan"}</h2><button onClick={()=>setShowForm(false)} aria-label="Close"><X/></button></div>
 {tab==="plans"?<form className="admin-plan-form" onSubmit={savePlan}>
  <section className="admin-form-section">
   <div className="admin-form-section-heading"><div><span className="eyebrow">WEBSITE PRICING</span><h3>Plan identity & price</h3><p>These values appear on the public CleanExif Plans page.</p></div></div>
   <div className="admin-form-grid">
    <label>Plan name<input required value={planForm.name} onChange={e=>setPlanForm({...planForm,name:e.target.value})} placeholder="Pro"/></label>
    <label>Plan code<input required value={planForm.code} onChange={e=>setPlanForm({...planForm,code:e.target.value})} placeholder="pro"/></label>
    <label className="span-two">Website description<input value={planForm.description} onChange={e=>setPlanForm({...planForm,description:e.target.value})} placeholder="Short description shown on the public plan card"/></label>
    <label>Monthly price (USD)<input type="number" min="0" step="0.01" value={planForm.price_monthly} onChange={e=>setPlanForm({...planForm,price_monthly:e.target.value})}/><small className="admin-field-help">Shown as the plan price on the website.</small></label>
    <label>Display order<input type="number" value={planForm.sort_order} onChange={e=>setPlanForm({...planForm,sort_order:e.target.value})}/></label>
    <label className="admin-check span-two"><input type="checkbox" checked={planForm.active} onChange={e=>setPlanForm({...planForm,active:e.target.checked})}/> Plan available for customer activation and public pricing</label>
   </div>
  </section>
  <section className="admin-form-section">
   <div className="admin-form-section-heading"><div><span className="eyebrow">DAILY ALLOWANCE</span><h3>Credits & batch limits</h3><p>These are the same allowances displayed on the website plan cards.</p></div></div>
   <div className="admin-form-grid">
    <label>Daily credits per working tool<input type="number" min="1" value={planForm.daily_images_limit} onChange={e=>setPlanForm({...planForm,daily_images_limit:e.target.value})}/><small className="admin-field-help">Each of the seven working tools gets its own separate daily balance. It is not one shared pool.</small></label>
    <label>Images per batch (Cleaner, Watermark & Size Reducer)<input type="number" min="1" value={planForm.watermark_images_per_batch} onChange={e=>setPlanForm({...planForm,watermark_images_per_batch:e.target.value})}/><small className="admin-field-help">Applies to Metadata Cleaner, Watermark Maker and Image Size Reducer batches.</small></label>
    <label className="span-two">Combined cleaner/watermark batch size (MB)<input type="number" min="1" value={planForm.watermark_total_mb} onChange={e=>setPlanForm({...planForm,watermark_total_mb:e.target.value})}/><small className="admin-field-help">Maximum combined size of an image batch for Metadata Cleaner, Watermark Maker and Image Size Reducer.</small></label>
   </div>
  </section>
  <section className="admin-form-section">
   <div className="admin-form-section-heading"><div><span className="eyebrow">MEDIA FILES</span><h3>Per-file size limits</h3><p>Image and video limits shown on the website and enforced by the tools.</p></div></div>
   <div className="admin-form-grid">
    <label>Maximum image file size (MB)<input type="number" min="1" max="1024" value={planForm.max_image_file_mb} onChange={e=>setPlanForm({...planForm,max_image_file_mb:e.target.value})}/></label>
    <label>Maximum video file size (MB)<input type="number" min="1" max="1024" value={planForm.max_video_file_mb} onChange={e=>setPlanForm({...planForm,max_video_file_mb:e.target.value})}/><small className="admin-field-help">Used by the Image & Video Converter.</small></label>
   </div>
  </section>
  <p className="admin-form-note">Each successful action consumes one credit from that tool's own balance. Failed operations do not consume credits; unused credits do not roll over. Daily allowances reset at midnight Pakistan time.</p>
  <div className="admin-form-actions"><button type="button" className="button button-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving?"Saving…":"Save plan"}</button></div>
 </form>
 :<form className="admin-form-grid" onSubmit={saveCustomer}><label>Customer email<input type="email" required value={customerForm.email} onChange={e=>setCustomerForm({...customerForm,email:e.target.value})} placeholder="customer@example.com"/></label><label>WhatsApp number<input value={customerForm.whatsapp} onChange={e=>setCustomerForm({...customerForm,whatsapp:e.target.value})} placeholder="+92…"/></label><label>Plan<select required value={customerForm.plan_id} onChange={e=>setCustomerForm({...customerForm,plan_id:e.target.value})}><option value="">Select plan</option>{plans.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{p.name} · {money(p.price_monthly)}</option>)}</select></label>{selectedPlan&&selectedPlanPresentation&&<section className="admin-selected-plan span-two"><div className="admin-selected-plan-head"><div><span className="eyebrow">PUBLIC WEBSITE PLAN DETAILS</span><h3>{selectedPlanPresentation.title}</h3><p>{selectedPlan.description||"Clean images privately in your browser with plan-specific allowances."}</p></div><strong>{selectedPlanPresentation.price}<small>{selectedPlanPresentation.pricePeriod}</small></strong></div><div className="admin-selected-plan-grid"><div><span>Daily credits</span><b>{selectedPlanPresentation.dailyCredits} / tool</b></div><div><span>Image file</span><b>{selectedPlanPresentation.imageLimit}</b></div><div><span>Video file</span><b>{selectedPlanPresentation.videoLimit}</b></div><div><span>Images per batch</span><b>{selectedPlanPresentation.batchImages} images</b></div><div><span>Combined batch size</span><b>{selectedPlanPresentation.batchTotal}</b></div></div><p>Credits are separate for each working tool: Metadata Cleaner, Watermark Maker, GPS Remover, Privacy Scanner, EXIF Editor, Converter and Image Size Reducer.</p></section>}<label>Status<select value={customerForm.status} onChange={e=>setCustomerForm({...customerForm,status:e.target.value as Customer["status"]})}><option value="active">Active</option><option value="pending">Pending</option><option value="expired">Expired</option><option value="cancelled">Cancelled</option></select></label><label>Start date<input type="date" required value={customerForm.starts_at} onChange={e=>setCustomerForm({...customerForm,starts_at:e.target.value})}/></label><label>Expiry date (optional)<input type="date" value={customerForm.expires_at} onChange={e=>setCustomerForm({...customerForm,expires_at:e.target.value})}/></label><label className="span-two">Admin notes<textarea rows={2} value={customerForm.notes} onChange={e=>setCustomerForm({...customerForm,notes:e.target.value})} placeholder="Payment reference or WhatsApp context (private to admins)"/></label><div className="span-two admin-form-actions"><button type="button" className="button button-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="button button-primary" disabled={saving||!plans.some(p=>p.id===customerForm.plan_id&&p.active)}>{saving?"Saving…":editingCustomer?"Update access":"Activate plan"}</button></div></form>}</section>}
 {tab==="customers"?<section className="admin-table-card"><div className="admin-table-head"><h2>Customer subscriptions</h2><label className="admin-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search email or WhatsApp"/></label></div><div className="admin-table-scroll"><table><thead><tr><th>Customer</th><th>Plan</th><th>Status</th><th>Expires</th><th>WhatsApp</th><th></th></tr></thead><tbody>{filtered.map(c=><tr key={c.id||c.user_id||c.email}><td data-label="Customer"><b>{c.email}</b><small>Added {dateLabel(c.created_at)}</small></td><td data-label="Plan">{(()=>{const plan=plans.find(p=>p.id===c.plan_id);return <><b>{c.cleanexif_plans?.name||plan?.name||"—"}</b>{plan&&<small>{planLimitSummary(plan)} · Batch {plan.watermark_images_per_batch} images / {sizeLabel(plan.watermark_total_mb)}</small>}</>;})()}</td><td data-label="Status"><span className={"admin-status status-"+(c.status==="active"&&c.expires_at&&new Date(c.expires_at)<=new Date()?"expired":c.status)}>{c.status==="active"&&c.expires_at&&new Date(c.expires_at)<=new Date()?"expired":c.status}</span></td><td data-label="Expires"><b>{dateLabel(c.expires_at)}</b><small>{expiryCountdownLabel(c.expires_at)}</small></td><td data-label="WhatsApp">{c.whatsapp||"—"}</td><td data-label="Action"><button className="admin-edit" onClick={()=>openEditCustomer(c)}>Manage</button></td></tr>)}{!filtered.length&&<tr><td colSpan={6} className="admin-empty">No customer records found.</td></tr>}</tbody></table></div></section>
 :tab==="plans"?<><section className="admin-plan-grid admin-pricing-grid">{plans.map(p=>{
  const presentation=getPlanPresentation(p);
  return <article className={"pricing-card "+(presentation.code==="pro"?"pricing-featured":"")} key={p.id}>
   {presentation.popularBadge&&<span className="pricing-tag">{presentation.popularBadge}</span>}
   <div className="admin-pricing-controls">
    <span className={p.active?"admin-status status-active":"admin-status status-expired"}>{p.active?"Available":"Disabled"}</span>
    <button className="admin-edit" onClick={()=>openEditPlan(p)}>Edit</button>
   </div>
   <div className="pricing-topline">
    <span className="pricing-name">{presentation.title}</span>
    {presentation.cornerBadge&&<span className="pricing-current">{presentation.cornerBadge}</span>}
   </div>
   <div className="pricing-price-row"><div className="pricing-price-current"><h2>{presentation.price}</h2><small>{presentation.pricePeriod}</small></div>{presentation.marketBenchmark&&<div className="pricing-market-inline"><span className="pricing-market-discount">{presentation.marketBenchmark.label}</span><span className="pricing-market-was"><s>{presentation.marketBenchmark.formattedPrice}</s><small>vs {presentation.marketBenchmark.name}</small></span></div>}</div>
   <p>{p.description||"Clean images privately in your browser with plan-specific allowances."}</p>
   <div className="pricing-fit">{presentation.featureHighlight}</div>
   <ul>{presentation.bullets.map(item=><li key={item}><Check size={16}/>{item}</li>)}</ul>
  </article>;
})}{!plans.length&&<p className="admin-empty">No plans yet. Create your first plan.</p>}</section>
 <section className="admin-working-tools"><div className="admin-section-heading"><div><span className="eyebrow">PUBLIC WEBSITE CONTENT</span><h2>Working tools covered by these plans</h2><p>This list is shared with the public Plans page so names, formats and descriptions stay consistent.</p></div><span className="admin-tool-count">{WORKING_TOOLS.length} working tools</span></div><div className="admin-working-grid">{WORKING_TOOLS.map(tool=><article className="admin-working-card" key={tool.name}><div><b>{tool.name}</b><small>{tool.formats}</small></div><p>{tool.description}</p></article>)}</div></section>
 <section className="admin-credit-rules"><div><span className="eyebrow">WEBSITE CREDIT RULES</span><h2>One successful file action uses one credit</h2><p>Each working tool has its own daily credit balance. Cleaner, Watermark and Image Size Reducer batches use one credit for every successfully processed image. A successful scan, GPS export, EXIF save or conversion uses one credit. Failed operations do not consume credits. Unused credits do not roll over and each allowance resets at midnight Pakistan time.</p></div></section></>:tab==="history"?<section className="admin-table-card"><div className="admin-table-head"><h2>Subscription history</h2><span className="admin-muted">{history.length} events</span></div><div className="admin-table-scroll"><table><thead><tr><th>Customer</th><th>Plan</th><th>Event</th><th>Status</th><th>Period</th><th>Changed</th></tr></thead><tbody>{history.map((h:any)=><tr key={h.id}><td data-label="Customer"><b>{h.email}</b></td><td data-label="Plan">{h.plan_name}</td><td data-label="Event">{h.event}</td><td data-label="Status"><span className={"admin-status status-"+h.status}>{h.status}</span></td><td data-label="Period">{dateLabel(h.starts_at)} – {dateLabel(h.expires_at)}</td><td data-label="Changed">{dateLabel(h.changed_at)}</td></tr>)}{!history.length&&<tr><td colSpan={6} className="admin-empty">No subscription history yet.</td></tr>}</tbody></table></div></section> :null}
 <p className="admin-footnote"><ShieldCheck size={14}/> Plan names, pricing, credits and media limits are read from the same plan records used by the public website. Admin changes remain protected by Supabase Auth and database Row Level Security.</p></main></div>;
}
