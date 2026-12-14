import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, ChevronRight, Clock3, LockKeyhole, QrCode, ShieldCheck, WalletCards } from "lucide-react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { WhatsAppBrandIcon } from "./WhatsAppFloat";
import { cleanexifSupabase } from "./planAccess";
import { formatPkr, loadUsdPkrRate, type UsdPkrRate } from "./currency";
import "./payment.css";

const WHATSAPP_URL = "https://wa.me/923197013743";
type PaidPlan = { code: "pro" | "business"; name: string; price_monthly: number; price_annual?: number | null; sort_order: number };
const DEFAULT_PLANS: PaidPlan[] = [
  { code: "pro", name: "Pro", price_monthly: 4.99, price_annual: 41.99, sort_order: 1 },
  { code: "business", name: "Business", price_monthly: 12.99, price_annual: null, sort_order: 2 },
];
type PaymentMethod = { id: string; name: string; recipient: string; qr?: string; accent: string; available: boolean; note?: string };
const PAYMENT_METHODS: PaymentMethod[] = [
  { id: "jazzcash", name: "JazzCash", recipient: "Hamza Saeed", qr: "/payment-qr/jazzcash.svg", accent: "jazzcash", available: true },
  { id: "mashreq", name: "Mashreq (Raast)", recipient: "Muhammad Mudassar Elahi", qr: "/payment-qr/mashreq-raast.svg", accent: "mashreq", available: true },
  { id: "meezan", name: "Meezan Bank", recipient: "Muhammad Mudassar Ilahi", qr: "/payment-qr/meezan-bank.svg", accent: "meezan", available: true },
  { id: "nayapay", name: "NayaPay", recipient: "Muhammad Mudassar Elahi", accent: "nayapay", available: false, note: "The supplied Quick Pay QR shows a short expiry countdown. A permanent QR is needed before this method can accept payments." },
];

export default function PaymentPage() {
  const initialCode = new URLSearchParams(window.location.search).get("plan");
  const [selectedCode, setSelectedCode] = useState<"pro" | "business">(initialCode === "business" ? "business" : "pro");
  const [billingCycle] = useState<"monthly" | "annual">(new URLSearchParams(window.location.search).get("cycle") === "annual" && initialCode !== "business" ? "annual" : "monthly");
  const [plans, setPlans] = useState<PaidPlan[]>(DEFAULT_PLANS);
  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [fxRate, setFxRate] = useState<UsdPkrRate | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const selectedPlan = useMemo(() => plans.find((item) => item.code === selectedCode) ?? DEFAULT_PLANS.find((item) => item.code === selectedCode)!, [plans, selectedCode]);
  const selectedMethod = PAYMENT_METHODS.find((method) => method.id === selectedMethodId) ?? null;
  const selectedPrice = billingCycle === "annual" ? Number(selectedPlan.price_annual ?? 41.99) : selectedPlan.price_monthly;
  const selectedPeriod = billingCycle === "annual" ? "year" : "month";
  const estimatedPkr = fxRate ? formatPkr(selectedPrice * fxRate.rate) : null;

  useEffect(() => {
    let active = true;
    void loadUsdPkrRate().then((rate) => { if (active) setFxRate(rate); });
    if (!cleanexifSupabase) { setAuthLoading(false); return () => { active = false; }; }
    void cleanexifSupabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user ?? null;
      setEmail(user?.email ?? null);
      setEmailVerified(Boolean(user?.email_confirmed_at || user?.confirmed_at));
      setAuthLoading(false);
    });
    const { data: { subscription } } = cleanexifSupabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setEmail(user?.email ?? null);
      setEmailVerified(Boolean(user?.email_confirmed_at || user?.confirmed_at));
      setAuthLoading(false);
    });
    void cleanexifSupabase.from("cleanexif_plans")
      .select("code,name,price_monthly,price_annual,sort_order,active")
      .eq("active", true).in("code", ["pro", "business"]).order("sort_order")
      .then(({ data, error }) => {
        if (!active || error || !data?.length) return;
        const next = data.filter((row: any) => row.code === "pro" || row.code === "business")
          .map((row: any) => ({ code: row.code as "pro" | "business", name: String(row.name), price_monthly: row.code === "pro" ? 4.99 : 12.99, price_annual: row.code === "pro" ? 41.99 : null, sort_order: Number(row.sort_order ?? 0) }))
          .filter((row: PaidPlan) => Number.isFinite(row.price_monthly) && row.price_monthly >= 0);
        if (next.length) { setPlans(next); if (!next.some((item) => item.code === selectedCode)) setSelectedCode(next[0].code); }
      });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    document.title = "Complete Your CleanExif Payment | CleanExif";
    const description = "Choose a CleanExif paid plan, select a supported local QR payment method and send payment proof for manual activation.";
    let meta = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    meta.content = description;
  }, []);

  function openAccount() {
    const returnTo = "/payment?plan=" + encodeURIComponent(selectedCode) + "&cycle=" + billingCycle;
    window.location.assign("/account?returnTo=" + encodeURIComponent(returnTo));
  }

  function sharePaymentProof() {
    if (!selectedMethod?.available) return;
    if (!email || !emailVerified) { openAccount(); return; }
    const lines = [
      "Hi CleanExif Support, I have completed payment for my plan.",
      "Selected plan: " + selectedPlan.name + " (" + selectedPeriod + ")",
      "Plan price: $" + selectedPrice.toFixed(2) + " USD / " + selectedPeriod,
      "Approximate PKR display: " + (estimatedPkr ? "PKR " + estimatedPkr : "Please confirm the current PKR amount"),
      "Payment method: " + selectedMethod.name,
      "Registered CleanExif email: " + email,
      "I am attaching my payment screenshot. Please verify the payment and activate my plan.",
    ];
    window.location.assign(WHATSAPP_URL + "?text=" + encodeURIComponent(lines.join("\n")));
  }

  return <div className="plans-page payment-page">
    <SiteHeader />
    <main className="container payment-main">
      <a className="payment-back-link" href="/plans"><ArrowLeft size={15} /> Back to plans</a>
      <header className="payment-hero">
        <span className="eyebrow"><ShieldCheck size={14} /> SECURE MANUAL ACTIVATION</span>
        <h1>Complete your <span>CleanExif payment.</span></h1>
        <p>Choose a plan and one of the currently available payment methods. Local bank transfers are verified manually; share the receipt with your registered CleanExif email to activate access.</p>
        <p className="payment-manual-note">Local bank / wallet payments and WhatsApp-assisted activation are available on this step. International card checkout is not currently enabled.</p>
        <div className="payment-steps"><span><b>01</b> Select plan</span><span><b>02</b> Choose bank</span><span><b>03</b> Share proof</span></div>
      </header>

      <section className="payment-section" aria-labelledby="payment-plan-heading">
        <div className="payment-section-heading"><span className="eyebrow">STEP 01</span><h2 id="payment-plan-heading">Choose your plan</h2><p>You can change your selection before making a payment.</p></div>
        <div className="payment-plan-options">
          {plans.map((item) => {
            const active = item.code === selectedCode;
            return <button key={item.code} type="button" className={"payment-plan-option" + (active ? " is-active" : "")} aria-pressed={active} onClick={() => { setSelectedCode(item.code); setSelectedMethodId(null); }}>
              <span className="payment-plan-option-top"><b>{item.name}</b>{active && <CheckCircle2 size={17} />}</span>
              <strong>{"$" + (billingCycle === "annual" && item.code === "pro" ? Number(item.price_annual ?? 41.99) : item.price_monthly).toFixed(2)} <small>/ {billingCycle === "annual" && item.code === "pro" ? "year" : "month"}</small></strong>
              <span className="payment-plan-pkr">{fxRate ? "≈ PKR " + formatPkr((billingCycle === "annual" && item.code === "pro" ? Number(item.price_annual ?? 41.99) : item.price_monthly) * fxRate.rate) + (billingCycle === "annual" && item.code === "pro" ? " / year" : " / month") : "PKR reference rate unavailable"}</span>
            </button>;
          })}
        </div>
        <p className="payment-rate-note">{fxRate ? "Indicative USD/PKR reference rate: 1 USD = PKR " + fxRate.rate.toFixed(2) + " · " + fxRate.date + " · " + fxRate.source + ". Confirm the final PKR amount before transfer." : "The daily exchange rate could not be loaded. Confirm the exact PKR amount with CleanExif before transferring."}</p>
      </section>

      <section className="payment-section" aria-labelledby="payment-method-heading">
        <div className="payment-section-heading"><span className="eyebrow">STEP 02</span><h2 id="payment-method-heading">Select a bank or wallet</h2><p>Choose a payment method to display its QR code and recipient name.</p></div>
        <div className="payment-method-options">
          {PAYMENT_METHODS.map((method) => <button type="button" key={method.id}
            className={"payment-method-option payment-method--" + method.accent + (selectedMethodId === method.id ? " is-active" : "") + (!method.available ? " is-disabled" : "")}
            aria-pressed={selectedMethodId === method.id} disabled={!method.available}
            onClick={() => setSelectedMethodId(method.id)}>
            <span className="payment-method-mark"><WalletCards size={18} /></span>
            <span className="payment-method-copy"><b>{method.name}</b><small>{method.recipient}{!method.available ? " · Temporary QR" : ""}</small></span>
            {method.available ? <ChevronRight size={17} /> : <span className="payment-coming-soon">Unavailable</span>}
          </button>)}
        </div>
        {selectedMethod?.available && <div className={"payment-selected-method payment-selected--" + selectedMethod.accent}>
          <div className="payment-selected-heading"><span className="eyebrow"><QrCode size={14} /> SELECTED PAYMENT METHOD</span>
            <h3>{selectedMethod.name}</h3><span className="payment-recipient-label">Recipient / merchant name</span><strong className="payment-recipient-name">{selectedMethod.recipient}</strong>
          </div>
          <div className="payment-qr-frame"><img src={selectedMethod.qr} alt={selectedMethod.name + " QR code"} width="360" height="360" /><span>Scan this QR code with your banking app</span></div>
          <p className="payment-recipient-check"><ShieldCheck size={16} /> Check that the name shown in your banking app matches the recipient name above before confirming.</p>
        </div>}
        {!selectedMethod && <p className="payment-select-hint">Choose one of the available payment methods above to view its QR code.</p>}
      </section>

      <section className="payment-proof-panel" aria-labelledby="payment-proof-heading">
        <div className="payment-proof-top"><span className="eyebrow">STEP 03</span><h2 id="payment-proof-heading">Send your payment screenshot</h2>
          <p>After payment, share the transaction screenshot and the Gmail address registered with your CleanExif account on WhatsApp.</p>
        </div>
        <div className="payment-proof-details">
          <div><span>Plan</span><strong>{selectedPlan.name} · {"$" + selectedPrice.toFixed(2)} / {selectedPeriod}</strong></div>
          <div><span>Registered Gmail</span><strong>{email ?? (authLoading ? "Checking account…" : "Sign in to add your account email")}</strong></div>
          <div><span>Payment method</span><strong>{selectedMethod?.available ? selectedMethod.name : "Select a bank above"}</strong></div>
        </div>
        <button type="button" className="payment-whatsapp-button" onClick={sharePaymentProof} disabled={!selectedMethod?.available || authLoading}>
          <WhatsAppBrandIcon className="payment-whatsapp-brand-icon" /> {!email || !emailVerified ? "Sign in to send payment proof" : "Send screenshot on WhatsApp"}
        </button>
        <p className="payment-attach-note">WhatsApp will open with your plan and registered Gmail prepared. Attach the payment screenshot before sending the message.</p>
        <p className="payment-activation-note"><Clock3 size={16} /> After payment is received and verified, activation is usually completed within 2–3 minutes during support hours.</p>
        {email && !emailVerified && <p className="payment-verification-note"><LockKeyhole size={15} /> Verify your CleanExif email before requesting paid-plan activation.</p>}
      </section>
      <p className="payment-security-note"><ShieldCheck size={15} /> Never transfer until the recipient name and final PKR amount have been confirmed. Payments are checked manually; showing a QR code does not automatically activate a plan.</p>
    </main>
    <SiteFooter />
  </div>;
}
