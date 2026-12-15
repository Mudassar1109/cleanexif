import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft, Camera, ChevronRight, CreditCard, HelpCircle, Image,
  LockKeyhole, LogOut, Mail, Menu, Settings, ShieldCheck, UserRound, X,
  Eye, EyeOff, Gauge, MapPin, ScanSearch, Fingerprint, Video, Minimize2
} from "lucide-react";
import { cleanexifSupabase, usePlanAccess } from "./planAccess";
import { SiteHeader, SiteFooter } from "./SiteChrome";

type View = "profile" | "subscription" | "settings" | "help";
type AuthMode = "signin" | "signup";
type UserShape = { id: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null; user_metadata?: Record<string, unknown> };
const avatarOf = (user: UserShape | null) => {
  const meta = user?.user_metadata ?? {};
  const value = meta.avatar_url ?? meta.picture;
  return typeof value === "string" ? value : "";
};
const safeReturnPath = (value: string | null): string | null => {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const resolved = new URL(value, window.location.origin);
    return resolved.origin === window.location.origin ? resolved.pathname + resolved.search + resolved.hash : null;
  } catch {
    return null;
  }
};

const initials = (name: string, email: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0]?.slice(0, 2) || email.slice(0, 2))).toUpperCase();
};


export default function AccountPage({ initialMode }: { initialMode?: AuthMode }) {
  const [user, setUser] = useState<UserShape | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const returnTo = safeReturnPath(new URLSearchParams(window.location.search).get("returnTo"));
  const [authMode, setAuthMode] = useState<AuthMode>(initialMode ?? "signup");
  const [view, setView] = useState<View>(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab === "subscription" || tab === "settings" || tab === "help" ? tab : "profile";
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [openHelp, setOpenHelp] = useState<number | null>(0);
  const metadata = usePlanAccess("metadata");
  const watermark = usePlanAccess("watermark");
  const gps = usePlanAccess("gps");
  const scanner = usePlanAccess("scanner");
  const editor = usePlanAccess("editor");
  const converter = usePlanAccess("converter");
  const compressor = usePlanAccess("compressor");

  useEffect(() => {
    if (!cleanexifSupabase) { setAuthLoading(false); return; }
    let active = true;
    let authStateHandled = false;
    const { data: { subscription } } = cleanexifSupabase.auth.onAuthStateChange((_event, session) => {
      authStateHandled = true;
      if (!active) return;
      const next = session?.user as UserShape ?? null;
      setUser(next);
      setAuthLoading(false);
      if (next) setFullName(String(next.user_metadata?.full_name ?? next.user_metadata?.name ?? ""));
    });
    void cleanexifSupabase.auth.getUser().then(({ data, error: authError }) => {
      if (!active || authStateHandled) return;
      if (authError) setError(authError.message);
      const next = data.user as UserShape | null;
      setUser(next);
      setAuthLoading(false);
      if (next) setFullName(String(next.user_metadata?.full_name ?? next.user_metadata?.name ?? ""));
    }).catch(error => {
      if (!active || authStateHandled) return;
      setError(error instanceof Error ? error.message : "Could not load your account session.");
      setUser(null);
      setAuthLoading(false);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const syncTabFromUrl = () => {
      const tab = new URLSearchParams(window.location.search).get("tab");
      setView(tab === "subscription" || tab === "settings" || tab === "help" ? tab : "profile");
    };
    window.addEventListener("popstate", syncTabFromUrl);
    return () => window.removeEventListener("popstate", syncTabFromUrl);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (view === "profile") url.searchParams.delete("tab");
    else url.searchParams.set("tab", view);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [view]);

  const userEmail = user?.email ?? "";
  const userEmailVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

  useEffect(() => {
    if (!authLoading && user && userEmailVerified && returnTo) {
      window.location.replace(returnTo);
    }
  }, [authLoading, user, userEmailVerified, returnTo]);
  const displayName = String(user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? "");
  const avatar = avatarOf(user);
  const initialsText = initials(displayName, userEmail);
  const tabLabel = view === "profile" ? "Profile" : view === "subscription" ? "Subscription" : view === "settings" ? "Settings" : "Help center";

  async function signInOrUp(event: FormEvent) {
    event.preventDefault();
    if (!cleanexifSupabase) { setError("Account service is not configured. Please contact support."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const cleanEmail = email.trim().toLowerCase();
      const result = authMode === "signup"
        ? await cleanexifSupabase.auth.signUp({ email: cleanEmail, password, options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin + "/account" + (returnTo ? "?returnTo=" + encodeURIComponent(returnTo) : "") } })
        : await cleanexifSupabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (result.error) setError(result.error.message);
      else if (authMode === "signup" && !result.data.session) setNotice("Account created. Check your email for a confirmation link, then sign in.");
      else { setPassword(""); setNotice("You are signed in. Your account is ready."); }
    } catch (e) { setError(e instanceof Error ? e.message : "Authentication failed. Please try again."); }
    finally { setBusy(false); }
  }

  async function googleSignIn() {
    if (!cleanexifSupabase) { setError("Account service is not configured."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: authError } = await cleanexifSupabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/account" + (returnTo ? "?returnTo=" + encodeURIComponent(returnTo) : ""), queryParams: { prompt: "select_account" } }
      });
      if (authError) setError(authError.message);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Google sign-in could not be started. Please try again.");
    } finally { setBusy(false); }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!cleanexifSupabase) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: updateError } = await cleanexifSupabase.auth.updateUser({ data: { full_name: fullName.trim() } });
      if (updateError) setError(updateError.message);
      else { setUser(data.user as UserShape); setNotice("Profile updated successfully."); }
    } catch (error) { setError(error instanceof Error ? error.message : "Could not update your profile. Please try again."); }
    finally { setBusy(false); }
  }

  async function updatePassword(event: FormEvent) {
    event.preventDefault();
    if (!cleanexifSupabase) return;
    if (newPassword.length < 8) { setError("Use at least 8 characters for your new password."); return; }
    if (newPassword !== confirmPassword) { setError("New password and confirmation do not match."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: updateError } = await cleanexifSupabase.auth.updateUser({ password: newPassword });
      if (updateError) setError(updateError.message);
      else { setNewPassword(""); setConfirmPassword(""); setNotice("Password changed successfully."); }
    } catch (error) { setError(error instanceof Error ? error.message : "Could not change your password. Please try again."); }
    finally { setBusy(false); }
  }

  async function resetPassword() {
    if (!cleanexifSupabase || !userEmail) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: resetError } = await cleanexifSupabase.auth.resetPasswordForEmail(userEmail, { redirectTo: window.location.origin + "/account?tab=settings" });
      if (resetError) setError(resetError.message);
      else setNotice("If the account is eligible, a password reset email has been sent.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not request a password reset. Please try again."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    if (!cleanexifSupabase) return;
    setBusy(true); setError("");
    try {
      const { error: signOutError } = await cleanexifSupabase.auth.signOut();
      if (signOutError) { setError(signOutError.message); return; }
      setUser(null);
      window.location.href = "/";
    } catch (error) { setError(error instanceof Error ? error.message : "Could not sign out. Please try again."); }
    finally { setBusy(false); }
  }

  if (authLoading) return <div className="account-auth-page"><SiteHeader /><div className="account-loading">Loading your secure account…</div><SiteFooter /></div>;

  if (!user) return <div className="account-auth-page">
    <SiteHeader />
    <main className="account-auth-layout">
      <section className="account-auth-story">
        <span className="account-kicker"><ShieldCheck size={15}/> YOUR PRIVATE WORKSPACE</span>
        <h1>One account.<br/><span>More control.</span></h1>
        <p>Manage your CleanExif profile, check your plan and keep track of each tool's independent daily allowance in one secure place.</p>
        <div className="account-story-points">
          <div><ShieldCheck/><span><b>Privacy-first</b><small>Your images stay in your browser during processing.</small></span></div>
          <div><Gauge/><span><b>Usage at a glance</b><small>See your current plan and daily limits.</small></span></div>
          <div><CreditCard/><span><b>Clear plan access</b><small>Review your subscription status and expiry.</small></span></div>
        </div>
      </section>
      <section className="account-auth-card">
        <div className="account-auth-card-head"><div className="account-auth-icon"><LockKeyhole/></div><span className="account-kicker">CLEANEXIF ACCOUNT</span><h2>{authMode === "signup" ? "Create your account" : "Welcome back"}</h2><p>{authMode === "signup" ? "Set up your account to manage your CleanExif access." : "Sign in to continue to your account."}</p></div>
        <div className="account-auth-switch"><button className={authMode === "signin" ? "active" : ""} onClick={() => {setAuthMode("signin");setError("");setNotice("");}}>Sign in</button><button className={authMode === "signup" ? "active" : ""} onClick={() => {setAuthMode("signup");setError("");setNotice("");}}>Create account</button></div>
        <button className="account-google" type="button" onClick={() => void googleSignIn()} disabled={busy}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.73 7.18l7.28 5.64c4.25-3.92 7.49-9.72 7.49-17.29z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.28-5.64c-2.02 1.35-4.6 2.15-8.62 2.15-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48z"/></svg>Continue with Google</button>
        <div className="account-auth-divider"><span>or use your email</span></div>
        <form onSubmit={signInOrUp}>
          {authMode === "signup" && <label>Full name<input value={fullName} onChange={e=>setFullName(e.target.value)} autoComplete="name" placeholder="Your name" required/></label>}
          <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required/></label>
          <label>Password<span className="account-password-wrap"><input type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} minLength={8} autoComplete={authMode==="signup"?"new-password":"current-password"} placeholder="At least 8 characters" required/><button type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
          <button className="account-submit" disabled={busy}>{busy?"Please wait…":authMode==="signup"?"Create account":"Sign in securely"}</button>
        </form>
        {authMode === "signin" && <button className="account-forgot" type="button" onClick={async()=>{if(!cleanexifSupabase||!email.trim()){setError("Enter your email address first.");return;}setBusy(true);setError("");const {error:e}=await cleanexifSupabase.auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:window.location.origin+"/account?tab=settings"});if(e)setError(e.message);else setNotice("If the account exists, a password reset email has been sent.");setBusy(false);}}>Forgot password?</button>}
        {error&&<p className="account-message error">{error}</p>}{notice&&<p className="account-message success">{notice}</p>}
        <p className="account-auth-foot">By continuing, you agree to use CleanExif responsibly. Your image files are processed locally in your browser.</p>
      </section>
    </main>
    <SiteFooter />
  </div>;

  const usage = [
    { label: "Metadata Cleaner", value: metadata.dailyUsage, loading: metadata.loading, email: metadata.email, icon: <Image size={18}/> },
    { label: "Watermark Maker", value: watermark.dailyUsage, loading: watermark.loading, email: watermark.email, icon: <Camera size={18}/> },
    { label: "GPS Location Remover", value: gps.dailyUsage, loading: gps.loading, email: gps.email, icon: <MapPin size={18}/> },
    { label: "Image Privacy Scanner", value: scanner.dailyUsage, loading: scanner.loading, email: scanner.email, icon: <ScanSearch size={18}/> },
    { label: "EXIF Metadata Editor", value: editor.dailyUsage, loading: editor.loading, email: editor.email, icon: <Fingerprint size={18}/> },
    { label: "Image & Video Converter", value: converter.dailyUsage, loading: converter.loading, email: converter.email, icon: <Video size={18}/> },
    { label: "Image Size Reducer", value: compressor.dailyUsage, loading: compressor.loading, email: compressor.email, icon: <Minimize2 size={18}/> }
  ];
  const menuItems: { id: View; label: string; icon: JSX.Element }[] = [
    { id: "profile", label: "Profile", icon: <UserRound size={19}/> },
    { id: "subscription", label: "Subscription", icon: <CreditCard size={19}/> },
    { id: "settings", label: "Settings", icon: <Settings size={19}/> }
  ];
  return <div className="account-page">
    <SiteHeader />
    <main className="account-dashboard">
      <aside className={"account-sidebar"+(mobileNav?" mobile-open":"")}>
        <div className="account-sidebar-user">{avatar?<img src={avatar} alt="Profile"/>:<span className="account-avatar-fallback">{initialsText}</span>}<div><b>{displayName||"CleanExif member"}</b><small>{userEmail}</small></div><button className="account-sidebar-close" onClick={()=>setMobileNav(false)} aria-label="Close menu"><X size={17}/></button></div>
        <nav>{menuItems.map(item=><button key={item.id} className={view===item.id?"active":""} onClick={()=>{setView(item.id);setMobileNav(false);window.history.replaceState({}, "", "/account"+(item.id==="profile"?"":"?tab="+item.id));}}>{item.icon}{item.label}</button>)}</nav>
        <div className="account-sidebar-bottom"><button className={view==="help"?"active":""} onClick={()=>{setView("help");setMobileNav(false);window.history.replaceState({}, "", "/account?tab=help");}}><HelpCircle size={18}/> Help center</button><button onClick={()=>void signOut()}><LogOut size={18}/> Sign out</button></div>
      </aside>
      <section className="account-content">
        <button className="account-mobile-menu" onClick={()=>setMobileNav(true)}><Menu size={18}/> Account menu</button>
        <div className="account-content-heading"><div><span className="account-kicker">YOUR ACCOUNT</span><h1>{tabLabel}</h1><p>Manage your CleanExif account and preferences.</p></div><a href="/" className="account-return"><ArrowLeft size={16}/> Back to CleanExif</a></div>
        {error&&<p className="account-message error">{error}</p>}{notice&&<p className="account-message success">{notice}</p>}
        {view==="profile"&&<div className="account-panel">
          <form onSubmit={saveProfile}>
            <div className="account-section-title"><div><h2>Personal information</h2><p>Keep your account details up to date.</p></div></div>
            <div className="account-profile-photo">{avatar?<img src={avatar} alt="Profile"/>:<span>{initialsText}</span>}<div><b>Profile photo</b><small>{avatar?"Photo provided by your connected sign-in provider.":"Your initials are shown until a profile photo is available."}</small></div></div>
            <label>Full name<input value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your name" autoComplete="name"/></label>
            <label>Email address<input value={userEmail} disabled readOnly/><small className="account-field-help">Your sign-in email is managed securely by your authentication provider.</small></label>
            <div className="account-form-actions"><button className="account-submit" disabled={busy}>{busy?"Saving…":"Save profile"}</button></div>
          </form>
        </div>}
        {view==="subscription"&&<div className="account-subscription-stack">
          <div className="account-plan-summary"><div><span className="account-kicker">CURRENT PLAN</span><h2>{metadata.limits.name}</h2><p>{metadata.limits.code==="free"?"You are currently using the free CleanExif plan.":"Your paid access is managed by CleanExif support."}</p></div><span className={"account-plan-badge "+(metadata.limits.code==="free"?"free":"paid")}>{metadata.limits.code.toUpperCase()}</span></div>
          {metadata.limits.expiresAt&&<div className="account-expiry"><CreditCard size={18}/><span><b>Plan expiry</b><small>{new Date(metadata.limits.expiresAt).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}</small></span></div>}
          <div className="account-usage-grid">{usage.map(item=><article key={item.label}><div>{item.icon}<span>{item.label}</span></div><strong>{item.loading?"Checking credits…":!item.email?"Sign in required":item.value?item.value.remaining+" / "+item.value.limit:"Allowance unavailable"}</strong><small>Independent daily credits · No rollover</small><div className="account-usage-track"><span style={{width:item.value&&item.value.limit>0?Math.max(0,Math.min(100,(item.value.remaining/item.value.limit)*100))+"%":"0%"}}/></div></article>)}</div>
          <div className="account-subscription-foot"><p>Need a higher daily allowance? Compare the available plans or contact us for activation.</p><a href="/plans">View plans <ChevronRight size={16}/></a></div>
        </div>}
        {view==="help"&&<div className="account-help-layout">
          <div className="account-help-intro"><span className="account-kicker">CLEANEXIF SUPPORT</span><h2>How can we help?</h2><p>Find answers about your account, subscription, image privacy and CleanExif tools.</p></div>
          <div className="account-help-card"><div className="account-help-card-head"><div><h2>Frequently asked questions</h2><p>Quick answers to common questions.</p></div><span><HelpCircle size={20}/></span></div>
            <div className="account-help-list">{[
              ["What is EXIF data?","EXIF (Exchangeable Image File Format) is metadata embedded in many photos. Depending on the camera and app, it can include the device and lens model, capture date and time, exposure settings, orientation and GPS coordinates. Images may also contain IPTC or XMP metadata such as author, copyright, captions and editing details. Not every image contains every field."],
              ["Does CleanExif upload my photos?","No. CleanExif's image tools process selected media locally in your browser. Your image files are not uploaded to CleanExif application servers for metadata inspection, cleaning, watermarking or compression. Your browser still needs to load the website and its normal account services, but those services do not need your photo file to manage your account or plan."],
              ["Can I remove GPS location from an image?","Yes. Open GPS Location Remover, select a supported image and export a cleaned copy. The export re-encodes the image and removes common embedded metadata, which can include GPS coordinates as well as camera and capture details. It does not edit your original file. Re-open the exported copy in Metadata Cleaner or another metadata reader to check the result. Parser and format limitations mean no tool can promise removal of every proprietary or non-standard data block."],
              ["Which image formats are supported?","The Metadata Cleaner, GPS Location Remover, Privacy Scanner, EXIF Metadata Editor, Watermark Maker and Image Size Reducer support JPEG, PNG and WebP images. HEIC, animated GIF and SVG are not supported by these image tools. The Image & Video Converter has its own format selector and supported input/output combinations; choose a file and check the available options in that tool before starting a conversion."],
              ["Does removing EXIF data affect image quality?","Metadata inspection is read-only and does not change image pixels. Cleaning creates a new image by re-encoding it: PNG export is lossless, while JPEG and WebP re-encoding can cause a small visual or file-size difference depending on the source and export settings. Your original file remains unchanged, so keep it if you need an untouched copy."],
              ["What is the difference between Metadata Cleaner, GPS Remover and Privacy Scanner?","Metadata Cleaner lets you inspect available metadata and create a cleaner image copy. GPS Location Remover focuses on location privacy, while its re-encoded output can also remove other common metadata. Privacy Scanner is read-only: it reports metadata the parser can read and does not edit or export the selected image. Use the scanner to review a file, then use a cleaner tool if you want a separate cleaned copy."],
              ["What does the EXIF Metadata Editor do?","The EXIF Metadata Editor is intended for editing supported metadata fields in an image. Available fields depend on the file and the editor's current controls. Not every proprietary, embedded or read-only metadata field can be changed. Keep an original copy before making edits and inspect the exported result."],
              ["How does the Watermark Maker work?","Choose a supported image, enter the text you want to display and adjust the available watermark settings in the editor. Preview the result before exporting. The watermark is drawn into the output image pixels; it is not a removable metadata label. Keep an untouched original if you may need an unwatermarked version."],
              ["How does the Image Size Reducer work?","Select a supported image and choose the available compression or resize settings. The tool creates a smaller or resized output copy in your browser. The final size depends on the source image, dimensions and export settings; a target size is not guaranteed for every image. Your original remains unchanged."],
              ["How do image and video conversions work?","Open Image & Video Converter, add your media and choose an output format from the options shown for that input. Not every input format can be converted to every output format, and converting a file to the same format may be unavailable or unnecessary. Video conversion can take longer than image conversion because it depends on file size, duration, browser performance and device resources. Keep the tab open while a conversion is running."],
              ["How do daily tool and conversion limits work?","Your plan has seven separate daily allowances: Metadata Cleaner, Watermark Maker, GPS Location Remover, Image Privacy Scanner, EXIF Metadata Editor, Image & Video Converter, and Image Size Reducer. Each tool has its own allowance, so using one tool does not deduct credits from another. Allowances reset daily at midnight Pakistan time (Asia/Karachi) and unused credits do not roll over. Your current remaining credits and limits are shown in Account → Subscription. The limits shown there are the ones that apply to your account."],
              ["Where can I see my plan, remaining credits and expiry date?","Sign in and open Account → Subscription. The page shows your current plan, each tool's remaining daily allowance and, when one is set, your plan expiry date. If usage or plan information is unavailable, refresh after signing in. If the issue continues, contact support and share the email address on your CleanExif account—never send your password."],
              ["How can I change or renew my subscription?","Open the Pricing page to compare the available plans. Paid plan activation and changes are handled by CleanExif support. Follow the payment instructions shown on the site, then contact support with your account email and payment reference so the team can verify the request. Do not send card PINs, passwords or one-time verification codes."],
              ["What happens when my paid plan expires?","Paid access is time-limited. Once the expiry date has passed, paid entitlements are no longer available and your account falls back to the Free plan limits. Open Account → Subscription to review the plan status and expiry date. Contact support if you believe the displayed date or access status is incorrect."],
              ["How do I create an account or sign in?","Open Get Started or Account. You can create an account with your email and password or continue with Google. If email confirmation is required, open the confirmation message sent to your inbox before signing in. Use the same account each time so your subscription and tool usage stay associated with the correct profile."],
              ["I forgot my password. How can I reset it?","On the sign-in screen, choose Forgot password and enter the email address linked to your account. You can also sign in, open Account → Settings and request a password reset email. Follow the link in the email. If it does not arrive, check spam or junk and make sure you entered the correct address."],
              ["I need more help. What should I send to support?","Use the WhatsApp support button on CleanExif. Include the email address associated with your account, the tool or page you were using, a short description of what happened, and the exact error message if one appeared. You can also mention your browser and device. Do not send passwords, one-time codes or private image files; support can usually troubleshoot account and plan issues without seeing your photos."]
            ].map(([question,answer],index)=><section className={"account-help-item"+(openHelp===index?" open":"")} key={question}><button type="button" onClick={()=>setOpenHelp(openHelp===index?null:index)} aria-expanded={openHelp===index}><span>{question}</span><ChevronRight size={17}/></button>{openHelp===index&&<p>{answer}</p>}</section>)}</div>
          </div>
          <div className="account-help-note"><ShieldCheck size={17}/><span><b>Your privacy matters.</b> Image processing stays in your browser; support does not need your image files to troubleshoot account or plan issues.</span></div>
        </div>}
        {view==="settings"&&<div className="account-panel">
          <form onSubmit={updatePassword}>
            <div className="account-section-title"><div><h2>Security</h2><p>Change your password for email and password sign-in.</p></div></div>
            <label>New password<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters"/></label>
            <label>Confirm new password<input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="Re-enter new password"/></label>
            <div className="account-form-actions"><button className="account-submit" disabled={busy}>{busy?"Updating…":"Update password"}</button></div>
          </form>
          <div className="account-settings-divider"/>
          <div className="account-section-title"><div><h2>Password recovery</h2><p>Send a password reset link to {userEmail}.</p></div></div>
          <button type="button" className="account-secondary-action" onClick={()=>void resetPassword()} disabled={busy}><Mail size={17}/> Send password reset email</button>
          <div className="account-settings-divider"/>
          <div className="account-section-title"><div><h2>Sign out</h2><p>End your current CleanExif session on this browser.</p></div></div>
          <button type="button" className="account-danger-action" onClick={()=>void signOut()}><LogOut size={17}/> Sign out</button>
        </div>}
      </section>
    </main>
    <SiteFooter />
  </div>;
}
