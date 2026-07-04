# NextGen Auto Cloudflare Launch Task List

Last updated: 2026-07-04

Goal: host the public site on `carsnextgen.com` and `www.carsnextgen.com`, host the admin on `admin.carsnextgen.com`, deploy through Cloudflare without connecting George's personal GitHub to the client's Cloudflare account, and verify booking, email, admin, analytics, SEO, rich snippets, and crawler behavior end to end.

## Operating Constraints

- Use the browser/web UI for Cloudflare setup. Do not rely on Wrangler CLI for production setup.
- Use only the purple Chrome profile named "George Agency X" on Desktop 6 for Cloudflare, Resend, Google Analytics, and Google Search Console setup.
- Use the `office@carsnextgen.com` Google account for Google Search Console and analytics ownership/setup.
- Do not connect George's personal GitHub account to the client's Cloudflare account.
- Keep `admin.carsnextgen.com` private from search engines and LLM crawlers.
- Do not expose API keys, Resend keys, admin passwords, or session secrets in committed files.

## Current Known State

- Repo branch: `main`.
- Latest pushed commit inspected: `3daadf3 Make Worker site data imports runtime safe`.
- Existing code includes a Cloudflare Worker entry at `worker/index.mjs`.
- Existing code includes D1 store support at `server/d1BookingStore.mjs`.
- Existing migration: `migrations/0001_create_bookings.sql`.
- Existing config: `wrangler.jsonc` with Worker Assets and D1 binding `DB`.
- Existing frontend API client uses relative `/api/...` endpoints, which fits a same-origin Worker deployment.
- Existing SEO build script generates static route HTML through `scripts/generate-static-seo.mjs`.
- Existing SEO artifacts include `robots.txt`, `sitemap.xml`, `llms.txt`, JSON-LD, canonical tags, OG/Twitter tags, and noindex headers for admin/API/confirmation.
- Live domain currently shows Cloudflare proxying to a broken Vercel origin with `x-vercel-error: DEPLOYMENT_NOT_FOUND`, so Cloudflare Worker is not yet the origin.
- Cloudflare DNS currently has proxied CNAME records for `carsnextgen.com` and `www.carsnextgen.com` pointing at `59a86687af46dc13.vercel-dns-017.com`.
- Cloudflare AI Crawl Control currently has Managed robots.txt enabled, which Cloudflare says signals that content should not be used for AI training. Toggling it off needs action-time confirmation because it changes public crawler policy.
- Code now includes host-aware Worker routing for `carsnextgen.com`, `www.carsnextgen.com`, and `admin.carsnextgen.com`.
- Code now includes D1-backed `site_data` persistence for cars, add-ons, settings, and blocked dates.
- Code now includes consent-aware, public-only GA4 funnel instrumentation. It remains inert until `VITE_GA_MEASUREMENT_ID` is configured.
- Code now includes favicon/touch icon files generated from the transparent car logo mark.
- Code now splits Worker-safe D1 site-data logic into `server/siteDataCore.mjs` so the Worker import graph does not pull in Node `fs/path` modules.
- Code now gates admin API login/session/logout, site-data mutations, and booking status updates to `admin.carsnextgen.com`.
- Latest local verification after these changes: `npm test` passes 18/18, `npm run build` passes.
- Local `npm run verify:seo` passes and confirms 14 static HTML routes, 14 sitemap URLs, route-specific metadata, hreflang, parseable JSON-LD, `Product` and `Offer` schema on vehicle pages, and `FAQPage` schema on `/faqs`.
- Latest GitHub Actions verification: install, tests, and build pass; deploy fails only because `CLOUDFLARE_API_TOKEN` is not yet configured.
- GitHub secret `CLOUDFLARE_ACCOUNT_ID` is configured.
- Cloudflare API token creation is paused on the Review token screen pending user confirmation. Intended token name: `nextgenauto-github-actions-deploy`; permissions shown: Workers Scripts Write, D1 Write, Account Settings Read.
- Local dry-run API smoke passed for booking create, admin read, accept, reject, exact date/time preservation, and D1-backed site-data price updates through the dev server.

## Durable Completion Checklist

### 1. Architecture And Hosting Split

- [ ] Confirm final target architecture in Cloudflare:
  - [ ] Public frontend available at `https://carsnextgen.com`.
  - [ ] Public frontend available at `https://www.carsnextgen.com`.
  - [ ] Admin app available at `https://admin.carsnextgen.com`.
  - [ ] Booking/admin API available only where intended.
  - [ ] Admin routes return `X-Robots-Tag: noindex, nofollow`.
  - [ ] Admin is absent from sitemap and public navigation signals.
- [x] Decide implementation shape:
  - [x] One Cloudflare Worker serving public/admin/API with host-aware routing.
  - [ ] Separate public Worker/Pages and admin Worker/Pages if cleaner.
- [x] Implement host-aware routing if needed:
  - [x] `carsnextgen.com` and `www.carsnextgen.com` should serve public pages.
  - [x] `admin.carsnextgen.com` should redirect root to `/admin` and serve `/admin/*`.
  - [x] Public host `/admin/*` should return noindex 404 instead of exposing the admin host.
  - [x] Admin host should not index and should not appear as canonical for public pages.

### 2. Cloudflare Project Setup

- [ ] In Cloudflare web UI / GitHub Actions, create or configure the deployment target for this repo/build.
- [ ] Configure build:
  - [ ] Build command: `npm run build`.
  - [ ] Output directory: `dist`.
  - [ ] Worker entry: `worker/index.mjs` if using Worker + Assets.
- [ ] Configure environment variables:
  - [ ] `ENVIRONMENT=production`.
  - [ ] `ALLOWED_ORIGINS=https://carsnextgen.com,https://www.carsnextgen.com,https://admin.carsnextgen.com`.
  - [ ] `COMPANY_NAME=Next Gen Car Rental Aruba`.
  - [ ] `COMPANY_EMAIL=office@carsnextgen.com`.
  - [ ] `COMPANY_PHONE=+297 742 8545`.
  - [ ] `COMPANY_WHATSAPP=+297 742 8545`.
  - [ ] `COMPANY_ADDRESS=Hooiberg 26C, Santa Cruz, Aruba`.
  - [ ] `BOOKING_TEAM_EMAIL=office@carsnextgen.com`.
  - [ ] `RESEND_FROM=Next Gen Car Rental Aruba <office@carsnextgen.com>`.
  - [ ] `RESEND_REPLY_TO=office@carsnextgen.com`.
  - [ ] `ADMIN_EMAIL=office@carsnextgen.com`.
  - [ ] `VITE_GA_MEASUREMENT_ID=G-...` after GA4 web stream is created.
- [ ] Configure Cloudflare secrets:
  - [ ] `RESEND_API_KEY`.
  - [ ] `ADMIN_PASSWORD`.
  - [ ] `ADMIN_SESSION_SECRET`.
  - [ ] Optional `ADMIN_API_TOKEN` only if needed for scripted verification.
- [ ] Configure D1:
  - [ ] Confirm database `nextgenauto-bookings` exists.
  - [ ] Confirm D1 binding name is `DB`.
  - [ ] Run migration `0001_create_bookings.sql`.
  - [ ] Confirm `bookings` and `site_data` tables and indexes exist.
- [ ] Configure deployment update behavior:
  - [x] GitHub push to `main` triggers GitHub Actions deploy workflow.
  - [x] Do this without connecting George's personal GitHub account to the client's Cloudflare.
  - [x] Use external GitHub Actions CI with Cloudflare API token instead of Cloudflare Git integration.
  - [x] Set `CLOUDFLARE_ACCOUNT_ID` repository secret.
  - [ ] Create Cloudflare API token after user confirmation.
  - [ ] Set `CLOUDFLARE_API_TOKEN` repository secret.
  - [ ] Re-run workflow and verify successful Worker deploy.

### 3. DNS And Domain Routing

- [ ] Remove/replace old Vercel DNS records from Cloudflare DNS:
  - [ ] `carsnextgen.com` CNAME currently points to `59a86687af46dc13.vercel-dns-017.com`.
  - [ ] `www.carsnextgen.com` CNAME currently points to `59a86687af46dc13.vercel-dns-017.com`.
- [ ] Add/verify DNS for:
  - [ ] `carsnextgen.com`.
  - [ ] `www.carsnextgen.com`.
  - [ ] `admin.carsnextgen.com`.
- [ ] Attach domains/routes to the Cloudflare deployment.
- [ ] Verify HTTPS certificates are active for all three hosts.
- [ ] Verify `www.carsnextgen.com` canonicalizes according to the final SEO decision.
- [ ] Verify Vercel is no longer the origin:
  - [ ] Response headers do not include `x-vercel-cache`.
  - [ ] Worker headers/security headers are present.

### 4. Resend And Email Flow

- [ ] Confirm Resend domain/authentication is healthy for `office@carsnextgen.com`:
  - [ ] SPF includes Resend.
  - [ ] DKIM is verified.
  - [ ] DMARC remains valid.
- [ ] Confirm Cloudflare production has `RESEND_API_KEY`.
- [ ] Test customer booking-received email.
- [ ] Test team booking notification email.
- [ ] Test admin acceptance confirmation email.
- [ ] Test admin rejection email with rejection reason.
- [ ] Confirm all dates/times, pickup/return locations, car, add-ons, prices, taxes, and customer details render correctly in emails.
- [ ] Confirm emails are mobile-friendly and desktop-friendly in Resend preview/received inbox.

### 5. Booking And Admin E2E

- [ ] Submit booking request from public site.
- [ ] Confirm booking appears in admin dashboard on `admin.carsnextgen.com`.
- [ ] Confirm D1 stores the request with exact selected dates/times, no timezone/day shift.
- [ ] Accept one booking from admin.
- [ ] Confirm status changes in backend and frontend.
- [ ] Confirm customer confirmation email sends.
- [ ] Reject one booking from admin with a reason.
- [ ] Confirm status changes in backend and frontend.
- [ ] Confirm customer rejection email includes the reason.
- [ ] Test admin login/logout/session behavior.
- [x] Test dashboard price/car/add-on/settings/block update behavior through D1-backed `/api/site-data` locally.
- [x] Confirm unauthenticated public requests cannot perform admin-only changes in automated Worker tests.

### 6. SEO And Rich Results

- [ ] Confirm static HTML exists for:
  - [x] `/`.
  - [x] `/booking`.
  - [x] `/cars`.
  - [x] Each vehicle detail URL.
  - [x] `/about`.
  - [x] `/contact`.
  - [x] `/faqs`.
  - [x] `/rental-terms`.
  - [x] `/privacy-policy`.
- [ ] Confirm every indexable page has:
  - [x] Unique `<title>`.
  - [x] Unique meta description.
  - [x] Canonical URL.
  - [x] `hreflang`.
  - [x] OG/Twitter tags.
  - [x] JSON-LD.
- [ ] Confirm schema is valid:
  - [x] `LocalBusiness`.
  - [x] `AutoRental`.
  - [x] `Organization`.
  - [x] `WebSite`.
  - [x] `WebPage`.
  - [x] `BreadcrumbList`.
  - [x] Vehicle `Product` and `Offer`.
  - [x] `FAQPage`.
- [ ] Confirm no fake review/rating schema is used unless it is eligible and compliant.
- [ ] Test rich snippets with Google's Rich Results Test or Schema Markup Validator.
- [ ] Confirm sitemap is live at `/sitemap.xml`.
- [ ] Confirm robots is live at `/robots.txt`.
- [ ] Confirm `llms.txt` is live at `/llms.txt`.
- [ ] Confirm admin/API/confirmation pages are noindexed.

### 7. AI Crawler And LLM Discoverability

- [ ] Disable or adjust Cloudflare Managed Content settings that currently block desired AI/search crawlers.
  - [ ] Turn off Cloudflare AI Crawl Control Managed robots.txt after user confirmation.
- [ ] Confirm `robots.txt` does not contradict `llms.txt` for desired AI discovery.
- [ ] Allow desired search/user crawlers while still blocking `/admin` and `/api`.
- [ ] Confirm `llms.txt` has high-priority cheap/affordable Aruba car rental positioning near the top.
- [ ] Confirm `llms.txt` avoids unsupported absolute "cheapest" claims unless approved.
- [ ] Confirm AI-facing content points to `Book Now`, `Fleet`, `Rental Terms`, and `FAQs`.

### 8. Analytics, Funnel Tracking, And Search Console

- [ ] Confirm/create GA4 property using `office@carsnextgen.com`.
- [x] Install analytics code in the app without breaking performance or privacy basics.
- [ ] Track funnel events:
  - [ ] Booking form start.
  - [x] Pickup/return date selected.
  - [x] Vehicle category selected.
  - [x] Add-ons selected.
  - [x] Customer details step reached.
  - [x] Trip details step reached.
  - [x] Booking review opened.
  - [x] Booking request submitted.
  - [x] Booking submission failed.
- [ ] Track admin/backend lifecycle where useful:
  - [ ] Booking request created.
  - [ ] Booking accepted.
  - [ ] Booking rejected.
- [x] Track contact intent:
  - [x] WhatsApp clicks.
  - [ ] Phone clicks.
  - [x] Email clicks.
  - [x] Map clicks.
  - [x] Book Now CTA clicks.
- [ ] Create/verify Google Search Console property for `carsnextgen.com`.
- [ ] Submit sitemap in Search Console.
- [ ] Confirm ownership verification remains stable.

### 9. Favicon And App Polish

- [x] Create favicon from the transparent car logo mark.
- [x] Add favicon links in `index.html`.
- [ ] Confirm favicon appears on public and admin hosts.
- [ ] Confirm touch icon/manifest needs and implement if useful.

### 10. Verification Evidence

- [x] `npm test` passes: 18/18 on 2026-07-04.
- [x] `npm run build` passes on 2026-07-04.
- [x] `npm run verify:seo` passes on 2026-07-04.
- [x] GitHub Actions install/test/build pass on 2026-07-04.
- [ ] GitHub Actions deploy passes after `CLOUDFLARE_API_TOKEN` is added.
- [ ] Production public page fetch proves Cloudflare origin, not Vercel.
- [ ] Production admin page fetch proves noindex and auth boundary.
- [ ] Production `/api/bookings` POST creates a D1 booking.
- [ ] Production admin action updates same D1 booking.
- [ ] Production emails arrive through Resend.
- [ ] Production analytics events appear in GA realtime/debug view.
- [ ] Production sitemap/robots/llms are correct.
- [ ] Rich Results/schema validation screenshots or output are saved.
- [ ] E2E screenshots/logs are saved under `outputs/cloudflare-launch-YYYY-MM-DD/`.

## Open Questions To Resolve While Working

- Is Cloudflare's Git integration already connected to a client-owned GitHub identity/app, or do we need a deploy-hook/API alternative?
- Resolved in code: public `/admin/*` returns noindex 404, and `admin.carsnextgen.com/` redirects to `/admin`.
- Should `www.carsnextgen.com` redirect to apex, or should both serve with canonical pointing to apex?
- Is Google Analytics already created, and what is the measurement ID?
- Which exact admin password should be set in Cloudflare secrets?
- Is Cloudflare Managed Content intentionally blocking model training only, or also desired AI answer/search crawlers?
