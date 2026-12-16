import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("paid plan buttons open the dedicated payment checkout", async () => {
  const plans = await read("../src/PlansPage.tsx");
  assert.match(plans, /window\.location\.assign\("\/payment\?plan="/);
  assert.match(plans, /Choose bank & pay/);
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

test("Pricing cards stay clean while payment checkout retains the cached USD-to-PKR estimate", async () => {
  const plans = await read("../src/PlansPage.tsx");
  const payment = await read("../src/PaymentPage.tsx");
  const currency = await read("../src/currency.ts");
  assert.doesNotMatch(plans, /pricing-pkr-equivalent|plans-fx-rate-note/);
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


test("payment flow refuses to send proof when live plan pricing cannot be verified", async () => {
  const payment = await readFile(new URL("../src/PaymentPage.tsx", import.meta.url), "utf8");
  assert.match(payment, /plansLoaded/);
  assert.match(payment, /disabled=\{!plansLoaded \|\| !!plansError\}/);
  assert.match(payment, /Current plan prices could not be verified/);
  assert.match(payment, /if \(!plansLoaded \|\| plansError \|\| !selectedMethod\?\.available\) return/);
  assert.match(payment, /disabled=\{!selectedMethod\?\.available \|\| authLoading \|\| !plansLoaded \|\| !!plansError\}/);
});

test("converter keeps actionable guidance when its daily-credit migration is unavailable", async () => {
  const converter = await read("../src/ConverterPage.tsx");
  assert.match(converter, /converter credit service is not ready yet/);
  assert.match(converter, /converter daily-credit SQL migration first/);
  assert.match(converter, /If the migration is already applied, refresh the page/);
  assert.doesNotMatch(converter, /Daily conversion allowance is unavailable/);
});
