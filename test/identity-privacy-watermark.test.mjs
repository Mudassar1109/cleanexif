import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [migration, auditMigration, app, infoPages, readme, indexHtml, prerender] = await Promise.all([
  readFile(new URL("../supabase/migrations/202611300001_identity_expiry_privacy_hardening.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/202611300002_allow_system_expiry_audit.sql", import.meta.url), "utf8"),
  readFile(new URL("../src/App.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/InfoPages.tsx", import.meta.url), "utf8"),
  readFile(new URL("../README.md", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../scripts/prerender-routes.mjs", import.meta.url), "utf8"),
]);

test("paid entitlements and all daily tool quotas use Supabase Auth user IDs", () => {
  assert.match(migration, /a\.user_id\s*=\s*auth\.uid\(\)/);
  assert.equal((migration.match(/a\.user_id\s*=\s*v_user_id/g) || []).length, 2);
  assert.doesNotMatch(migration, /a\.email\s*=\s*v_email/);
  assert.doesNotMatch(migration, /v_email\s*text/);
  assert.match(migration, /grant execute on function public\.cleanexif_get_my_access\(\) to authenticated/i);
  assert.match(migration, /grant execute on function public\.cleanexif_consume_daily_image\(text\) to authenticated/i);
});

test("expiry synchronization is idempotent and has an optional pg_cron schedule", () => {
  assert.match(migration, /where status='active'[\s\S]*?expires_at<=now\(\)/i);
  assert.match(migration, /insert into public\.cleanexif_subscriptions[\s\S]*?'expired'/i);
  assert.match(migration, /cleanexif_expire_due_customer_access/);
  assert.match(migration, /cron\.schedule\([\s\S]*?'\*\/5 \* \* \* \*'/i);
  assert.match(migration, /from pg_extension where extname='pg_cron'/i);
  assert.match(migration, /create extension pg_cron/i);
});

test("scheduled expiry keeps system audit events without inventing a human actor", () => {
  assert.match(auditMigration, /alter column actor drop not null/i);
  assert.match(auditMigration, /actor_id uuid := auth\.uid\(\)/i);
  assert.match(auditMigration, /actor_kind := case when actor_id is null then 'system' else 'user' end/i);
  assert.match(auditMigration, /insert into public\.cleanexif_admin_audit\(actor,action,entity_type,entity_id,details\)/i);
});

test("watermark batches retain successful files and report individual failures", () => {
  assert.match(app, /const \[exportFailures, setExportFailures\]/);
  assert.match(app, /failedFiles\.push\(/);
  assert.match(app, /const usedZipNames = new Set<string>\(\)/);
  assert.match(app, /uniqueZipFilename\("watermarked-" \+ item\.file\.name, usedZipNames\)/);
  assert.match(app, /zip\.remove\(entryName\)/);
  assert.match(app, /Files skipped \(/);
  assert.match(app, /Review the failed-file report below/);
});

test("image exports reject browser MIME fallbacks instead of mislabeling downloaded files", async () => {
  const privacyTools = await readFile(new URL("../src/PrivacyTools.tsx", import.meta.url), "utf8");
  assert.match(app, /if \(output\.type !== mime\)/);
  assert.match(app, /Your browser cannot export this image in its original format/);
  assert.match(privacyTools, /if\(blob\.type!==mime\)/);
});

test("formal legal pages disclose paid plans, Supabase account data and persistent sessions", () => {
  assert.match(app, /optional paid plans, including Pro and Business/i);
  assert.match(app, /Supabase Authentication and its database/i);
  assert.match(app, /WhatsApp number/i);
  assert.match(app, /persisted in browser storage/i);
  assert.match(app, /CleanExif may display advertising provided by Google AdSense/i);
  assert.match(app, /Last updated: November 30, 2026/);
  assert.match(infoPages, /Account and subscription records/);
});

test("README accurately documents the active AdSense integration", () => {
  assert.match(readme, /Google AdSense Auto ads are enabled through the site shell/i);
  assert.match(readme, /advertising and cookie disclosures are maintained in the Privacy and Cookie policies/i);
  assert.match(indexHtml, /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/i);
  assert.match(app, /CleanExif may display advertising provided by Google AdSense/i);
  assert.match(app, /The site may load Google AdSense to display advertisements/i);
  assert.match(readme, /202611300001_identity_expiry_privacy_hardening\.sql/);
});

test("prerendered legal metadata matches the current policy pages", () => {
  assert.doesNotMatch(prerender, /Google AdSense|Advertising Choices|advertising resources/i);
  assert.match(prerender, /Cookie Policy \\| CleanExif/);
  assert.match(prerender, /optional paid plans/i);
});


test("metadata cleaner and watermark accept valid image extensions when browser MIME is blank", () => {
  assert.match(app, /const imageMimeForFile = \(file: File\)/);
  assert.match(app, /extension === "jpg" \|\| extension === "jpeg"/);
  assert.match(app, /ACCEPTED\.includes\(imageMimeForFile\(file\)\)/);
  assert.match(app, /canvas\.toBlob\([\s\S]*?mime, 0\.94\)/);
  assert.match(app, /const mime = imageMimeForFile\(item\.file\)/);
  assert.doesNotMatch(app, /canvas\.toBlob\([\s\S]*?item\.file\.type/);
});
