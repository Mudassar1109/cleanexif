# CleanExif

Privacy-conscious image metadata inspector, cleaner and watermark tool.

## Stack

- React 18 + TypeScript + Vite
- Tailwind CSS v4
- Supabase Auth and Postgres RPCs for accounts, plan access, usage quotas and admin-managed data
- `exifr` for reading supported image metadata
- Browser Canvas API for local image re-encoding
- `jszip` for batch downloads
- Google AdSense Auto ads are enabled through the site shell; advertising and cookie disclosures are maintained in the Privacy and Cookie policies. No analytics tracker is currently configured.

## Run locally

```bash
npm install
npm run dev
```

## Environment variables

The application expects these Vite variables for Supabase-backed account and plan features:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Use the existing CleanExif Supabase project values from the approved deployment environment. Do not commit secrets or service-role keys. The publishable/anon key is intended for browser use and must be protected by correct database grants and Row Level Security.

## Production build

```bash
npm run build
npm run preview
```

## Privacy and processing model

Selected image files are decoded, inspected, re-encoded and verified in the user's browser. The image-processing workflow does not intentionally upload selected photo files to CleanExif application servers. This does not mean the website has no backend: Supabase is used for authentication and account/plan/usage functionality. The current site shell loads Google Fonts and the video converter may load its WebAssembly engine from jsDelivr. Vercel hosts the site and Supabase provides authentication and account services. These providers may process standard connection or browser information under their own policies. The site shell loads Google AdSense for Auto ads. Google and its advertising partners may use cookies or similar technologies for ad delivery, measurement and personalization where permitted by the user's region and consent choices. The Privacy and Cookie policies describe this integration. No analytics tracker is currently configured.

Avoid describing the entire website as tracker-free or backend-free. Any public privacy statement should accurately disclose the active third-party scripts and account services.

## Supported image workflow

The current metadata workflow accepts JPEG, PNG and WebP. The UI and plan-access code apply per-file, batch and daily usage limits; check the current application and active plan configuration rather than relying on hard-coded limits in this document. HEIC/HEIF, animated GIF and SVG are not supported by the metadata cleaning workflow.

## Metadata handling and limitations

The cleaner draws the decoded image to a browser canvas and exports a fresh image blob. This is designed to omit common embedded metadata in supported browser export paths. It is not a forensic sanitization guarantee for every proprietary or non-standard metadata structure. JPEG and WebP are re-encoded at a quality setting of 0.94 and may have small quality or file-size changes. PNG is exported as PNG. Users should verify output before sharing sensitive material.

## Deployment

The project is configured for Vercel with the Vite preset. Build command: `npm run build`; output directory: `dist`. Configure the two Supabase environment variables for the correct existing CleanExif project in the relevant Vercel environments. Never replace the project URL or credentials without verifying the target project and its existing user data.

## Audit notes

- Keep the sitemap blog URLs synchronized with the actual `blogArticles` slugs in `src/App.tsx`.
- Verify Supabase migrations, RLS policies, grants, RPCs and triggers against the live project before changing database schema.
- Test representative JPEG, PNG (including transparency) and WebP files across current desktop and mobile browsers.
- Confirm metadata removal with an independent metadata inspector.
- Review legal copy and third-party provider disclosures before public launch.

## Account data and plan access

Supabase Authentication and Postgres support customer accounts, plan entitlements, subscription history and independent daily usage counters for each tool. Account records can include an Auth user ID, email, an optional profile name, plan/status/start/expiry details and usage counts. For manually managed plan activations, an administrator may also record an optional WhatsApp number and private operational notes. These account records are separate from selected media files.

The Supabase client persists the authentication session in browser storage and refreshes tokens. Users can sign out or clear the site's browser storage to remove the local session. Do not describe the site as entirely backend-free: media processing is client-side, but account and plan services use Supabase.

## Expiry synchronization

The migration `supabase/migrations/202611300001_identity_expiry_privacy_hardening.sql` binds plan and credit checks to `auth.uid()` and adds a database expiry synchronization function. The follow-up migration `supabase/migrations/202611300002_allow_system_expiry_audit.sql` allows scheduled expiry transitions to write system-attributed audit events without inventing a human actor. The first migration schedules a five-minute pg_cron job only when the `pg_cron` extension is available and scheduling permission allows it. Entitlement checks continue to reject access after `expires_at` even when a scheduled status update is unavailable. Verify that both migrations are applied and that the cron job is active in the intended Supabase project before relying on scheduled synchronization.
