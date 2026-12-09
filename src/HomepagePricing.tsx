import { useEffect, useState } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { cleanexifSupabase } from "./planAccess";
import { getPlanPresentation } from "./planPresentation";

type PricingPlan = {
  id?: string;
  code: string;
  name: string;
  description: string | null;
  price_monthly: number;
  watermark_images_per_batch: number;
  watermark_total_mb: number;
  max_file_mb: number;
  max_image_file_mb: number;
  max_video_file_mb: number;
  daily_images_limit: number;
  active: boolean;
  sort_order: number;
};

const DEFAULT_PLANS: PricingPlan[] = [
  { code: "free", name: "Free", description: "For personal image privacy, essential cleanup and everyday media conversions.", price_monthly: 0, watermark_images_per_batch: 10, watermark_total_mb: 100, max_file_mb: 25, max_image_file_mb: 25, max_video_file_mb: 100, daily_images_limit: 10, active: true, sort_order: 0 },
  { code: "pro", name: "Pro", description: "For creators who need more daily credits and larger media files.", price_monthly: 4.99, watermark_images_per_batch: 50, watermark_total_mb: 500, max_file_mb: 50, max_image_file_mb: 50, max_video_file_mb: 500, daily_images_limit: 50, active: true, sort_order: 1 },
  { code: "business", name: "Business", description: "For professional workflows with the highest available limits.", price_monthly: 12.99, watermark_images_per_batch: 100, watermark_total_mb: 1000, max_file_mb: 100, max_image_file_mb: 100, max_video_file_mb: 1024, daily_images_limit: 200, active: true, sort_order: 2 }
];

export default function HomepagePricing() {
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PLANS);

  useEffect(() => {
    if (!cleanexifSupabase) return;
    let cancelled = false;
    void cleanexifSupabase.from("cleanexif_plans")
      .select("*")
      .eq("active", true)
      .order("sort_order")
      .then(({ data, error }) => {
        if (cancelled || error || !data?.length) return;
        const normalized = data.map((row: any) => {
          const defaults = DEFAULT_PLANS.find(plan => plan.code === row.code);
          if (defaults && (row.max_image_file_mb == null || row.max_video_file_mb == null)) {
            return { ...defaults, ...row,
              watermark_images_per_batch: defaults.watermark_images_per_batch,
              watermark_total_mb: defaults.watermark_total_mb,
              max_file_mb: defaults.max_file_mb,
              max_image_file_mb: defaults.max_image_file_mb,
              max_video_file_mb: defaults.max_video_file_mb,
              daily_images_limit: defaults.daily_images_limit,
              description: row.description || defaults.description
            };
          }
          return { ...row,
            max_image_file_mb: Number(row.max_image_file_mb ?? row.max_file_mb ?? 25),
            max_video_file_mb: Number(row.max_video_file_mb ?? (row.code === "business" ? 1024 : row.code === "pro" ? 500 : 100))
          };
        }) as PricingPlan[];
        if (!cancelled) setPlans(normalized);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <section className="ce-home-pricing" id="pricing" aria-labelledby="ce-home-pricing-title">
      <div className="container">
        <div className="ce-home-pricing-heading">
          <span className="eyebrow"><Sparkles size={14} /> SIMPLE, TRANSPARENT PLANS</span>
          <h2 id="ce-home-pricing-title">Choose the plan that fits your workflow.</h2>
          <p>Start free, or get more daily credits and larger file limits as your needs grow.</p>
        </div>
        <div className="ce-home-pricing-grid">
          {plans.map(plan => {
            const presentation = getPlanPresentation(plan);
            return (
              <article className={"ce-home-pricing-card" + (plan.code === "pro" ? " is-featured" : "")} key={plan.id || plan.code}>
                {presentation.popularBadge && <span className="ce-home-pricing-badge">{presentation.popularBadge}</span>}
                <div className="ce-home-pricing-plan">{presentation.title}</div>
                <div className="ce-home-pricing-price">{presentation.price}<small>{presentation.pricePeriod}</small></div>
                <p className="ce-home-pricing-description">{plan.description || "Image tools with plan-specific allowances."}</p>
                <div className="ce-home-pricing-highlight">{presentation.featureHighlight}</div>
                <ul>
                  {presentation.bullets.map(item => <li key={item}><Check size={15} />{item}</li>)}
                </ul>
                <a className={plan.code === "pro" ? "ce-home-pricing-cta primary" : "ce-home-pricing-cta"} href={plan.code === "free" ? "/watermark" : "/plans"}>
                  {plan.code === "free" ? "Continue free" : "View plan details"} <ArrowRight size={15} />
                </a>
              </article>
            );
          })}
        </div>
        <p className="ce-home-pricing-footnote">Every working tool has its own separate daily credit balance. Media processing stays in your browser. Paid plans are activated manually after payment verification.</p>
        <div className="ce-home-pricing-more"><a href="/plans">Compare all plan details <ArrowRight size={16} /></a></div>
      </div>
    </section>
  );
}
