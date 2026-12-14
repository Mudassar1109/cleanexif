import { ArrowRight } from "lucide-react";

const PLAN_CARDS = [
  { name: "Free", subtitle: "Get started", tone: "free" },
  { name: "Pro", subtitle: "More features", tone: "pro" },
  { name: "Business", subtitle: "Higher daily quotas", tone: "business" },
] as const;

export default function HomepagePricing() {
  return (
    <section className="ce-home-pricing" id="pricing" aria-label="CleanExif plans">
      <div className="container">
        <div className="ce-home-pricing-grid">
          {PLAN_CARDS.map((plan) => (
            <a className={`ce-home-pricing-card is-${plan.tone}`} href="/pricing" key={plan.name}>
              <span className="ce-home-pricing-name">{plan.name}</span>
              <span className="ce-home-pricing-subtitle">{plan.subtitle}</span>
              <span className="ce-home-pricing-pill">{plan.name}</span>
            </a>
          ))}
        </div>
        <a className="ce-home-pricing-cta" href="/plans">
          Explore All Plans <ArrowRight size={17} aria-hidden="true" />
        </a>
        <p className="ce-home-pricing-note">
          View plan pricing, features and limits on the plans page.
        </p>
      </div>
    </section>
  );
}
