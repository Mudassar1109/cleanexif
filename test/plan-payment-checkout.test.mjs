import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("paid plan buttons open the dedicated payment checkout", async () => {
  const plans = await read("../src/PlansPage.tsx");
  assert.match(plans, /window\.location\.assign\("\/payment\?plan="/);
  assert.match(plans, /Upgrade to Pro →/);
  assert.match(plans, /Get Business →/);
  assert.doesNotMatch(plans, /Upgrade via WhatsApp/);
});

test("the payment route is registered and marked noindex for search engines", async () => {
  const app = await read("../src/App.tsx");
  const prerender = await read("../scripts/prerender-routes.mjs");
  assert.match(app, /legalPath === "payment"/);
  assert.match(prerender, /path: "payment".*noindex: true/);
});

test("checkout lists the confirmed recipients and requires a verified account email for WhatsApp proof", async () => {
  const page = await read("../src/PaymentPage.tsx");
  assert.match(page, /recipient: "Hamza Saeed"/);
  assert.match(page, /recipient: "Muhammad Mudassar Elahi"/);
  assert.match(page, /recipient: "Muhammad Mudassar Ilahi"/);
  assert.match(page, /if \(!email \|\| !emailVerified\)/);
  assert.match(page, /Registered CleanExif email/);
  assert.match(page, /attaching my payment screenshot/);
});

test("temporary NayaPay Quick Pay QR is not enabled as a permanent payment method", async () => {
  const page = await read("../src/PaymentPage.tsx");
  assert.match(page, /id: "nayapay".*available: false/);
  assert.match(page, /short expiry countdown/);
});

test("Plans page displays a cached USD-to-PKR estimate without treating it as the final amount", async () => {
  const plans = await read("../src/PlansPage.tsx");
  const payment = await read("../src/PaymentPage.tsx");
  const currency = await read("../src/currency.ts");
  assert.match(plans, /pricing-pkr-equivalent/);
  assert.match(payment, /Indicative USD\/PKR reference rate/);
  assert.match(payment, /Confirm the final PKR amount before transfer/);
  assert.match(currency, /CACHE_TTL = 24 \* 60 \* 60 \* 1000/);
  assert.match(currency, /api\.frankfurter\.dev\/v2\/rate\/USD\/PKR/);
});


test("payment CTA uses the same original WhatsApp brand icon as the floating support button", async () => {
  const page = await read("../src/PaymentPage.tsx");
  const original = await read("../src/WhatsAppFloat.tsx");
  const css = await read("../src/payment.css");
  assert.match(page, /WhatsAppBrandIcon className="payment-whatsapp-brand-icon"/);
  assert.match(original, /export function WhatsAppBrandIcon/);
  assert.match(original, /<WhatsAppBrandIcon \/>/);
  assert.match(css, /background:#25D366/);
});
