# NextGen Auto Cloudflare Launch Task List

Last updated: 2026-07-06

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
- Latest verified deployment run inspected: GitHub Actions run `28768486350` for commit `200ba38`, which passed install, tests, build, SEO verification, and Cloudflare deploy after Search Console verification documentation was recorded.
- Existing code includes a Cloudflare Worker entry at `worker/index.mjs`.
- Existing code includes D1 store support at `server/d1BookingStore.mjs`.
- Existing migration: `migrations/0001_create_bookings.sql`.
- Existing config: `wrangler.jsonc` with Worker Assets and D1 binding `DB`.
- Existing frontend API client uses relative `/api/...` endpoints, which fits a same-origin Worker deployment.
- Existing SEO build script generates static route HTML through `scripts/generate-static-seo.mjs`.
- Existing SEO artifacts include `robots.txt`, `sitemap.xml`, `llms.txt`, JSON-LD, canonical tags, OG/Twitter tags, and noindex headers for admin/API/confirmation.
- Live domain now serves the Cloudflare Worker/Assets deployment at `https://carsnextgen.com` and `https://www.carsnextgen.com`.
- Public DNS no longer returns Vercel CNAME records for `carsnextgen.com`, `www.carsnextgen.com`, or `admin.carsnextgen.com`; public DNS now returns Cloudflare proxy A/AAAA answers for all three hostnames.
- Cloudflare DNS UI origin cleanup is complete: `carsnextgen.com`, `www.carsnextgen.com`, and `admin.carsnextgen.com` are proxied `AAAA 100::` records, so apex and `www` no longer point at `59a86687af46dc13.vercel-dns-017.com`.
- Cloudflare AI Crawl Control Managed robots.txt has been turned off. The app serves its own public `robots.txt` allowing public crawling while blocking `/api/`; the admin host serves a separate disallow-all robots response.
- Code now includes host-aware Worker routing for `carsnextgen.com`, `www.carsnextgen.com`, and `admin.carsnextgen.com`.
- Code now allows hashed static app assets, icons, manifests, and SEO files through the Worker route guards on both public and admin hosts.
- Code now includes D1-backed `site_data` persistence for cars, add-ons, settings, and blocked dates.
- Code now includes consent-aware, public-only GA4 funnel instrumentation. `VITE_GA_MEASUREMENT_ID=G-84PQG35QL5` is configured as a GitHub repository variable and was deployed through GitHub Actions.
- Code explicitly blocks GA from loading or sending events on `/admin` and `admin.carsnextgen.com`; do not add admin dashboard GA tracking.
- Live admin HTML now matches the admin noindex HTTP header by replacing public robots metadata with `<meta name="robots" content="noindex, nofollow" />` on noindex HTML responses.
- Code now includes optional GA4 Measurement Protocol booking lifecycle instrumentation for booking created/accepted/rejected events. Production backend GA remains inert because `GA_API_SECRET` is intentionally not configured; do not create it unless admin-triggered backend lifecycle events should be sent to GA.
- Google Analytics was created in the purple Agency X Chrome profile. Account/property: `Next Gen Car Rental Aruba` / `Next Gen Car Rental Aruba Website`; web stream: `Next Gen Auto Website` for `https://carsnextgen.com`; stream ID `15205871547`; measurement ID `G-84PQG35QL5`. Optional account data sharing was left off.
- Google Search Console is linked to GA4. GA4 Product links > Search Console links shows `carsnextgen.com` / `Domain` connected to the `Next Gen Auto Website` stream ID `15205871547`, linked by `office@carsnextgen.com` on Jul 6, 2026.
- GA4 Search Console reports are available for `Queries: Organic Google Search query` and `Google organic search traffic: Landing page + query string`; both currently show `0` clicks/impressions because Search Console is still processing new property data.
- Code now includes build-time Google Search Console HTML verification support through `VITE_GOOGLE_SITE_VERIFICATION` or `GOOGLE_SITE_VERIFICATION`, and the GitHub Actions build now passes the `VITE_GOOGLE_SITE_VERIFICATION` repository variable into the static SEO generation step. Search Console is currently verified through durable DNS TXT instead, so the HTML token variable is optional/not needed.
- Code now includes favicon/touch icon files generated from the transparent car logo mark.
- Code now splits Worker-safe D1 site-data logic into `server/siteDataCore.mjs` so the Worker import graph does not pull in Node `fs/path` modules.
- Code now gates admin API login/session/logout, site-data mutations, and booking status updates to `admin.carsnextgen.com`.
- Code now filters public `/api/bookings` output to only availability-blocking bookings (`pending`, `confirmed`, `active`) and never exposes customer details to public clients.
- Code now serves public static route HTML through the Worker without trailing-slash redirect loops; live no-slash public routes return `200` directly.
- Latest local verification after these changes: `npm test` passes 23/23, `npm run build` passes, and `npm run verify:seo` passes on 2026-07-06.
- Local `npm run verify:seo` passes and confirms 14 static HTML routes, 14 sitemap URLs, route-specific metadata, hreflang, parseable JSON-LD, `Product` and `Offer` schema on vehicle pages, and `FAQPage` schema on `/faqs`.
- Latest GitHub Actions verification: install, tests, build, SEO verification, and Cloudflare deploy pass on `main` for run `28767686664`.
- Latest public GA deploy verification: GitHub Actions run `28768030600` passed install, tests, build, SEO verification, and Cloudflare deploy on 2026-07-06.
- GitHub secret `CLOUDFLARE_ACCOUNT_ID` is configured.
- GitHub secret `CLOUDFLARE_API_TOKEN` is configured.
- GitHub secrets `RESEND_API_KEY`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` are configured and the deploy workflow provisions them into Cloudflare Worker secrets.
- Cloudflare API token was created for GitHub Actions deployment without connecting George's personal GitHub account to Cloudflare.
- Local dry-run API smoke passed for booking create, admin read, accept, reject, exact date/time preservation, and D1-backed site-data price updates through the dev server.
- Production public SEO endpoints verified: `/robots.txt`, `/llms.txt`, and `/sitemap.xml` all return `200` from Cloudflare.
- Google Search Console domain property `sc-domain:carsnextgen.com` was verified on 2026-07-06 in the purple `George (agency-x.io)` Chrome profile under `office@carsnextgen.com`, using the root DNS TXT record `google-site-verification=WZVlCYRbjtc2oJ8b3hJYH-5SVBFF3sMS8HW1ThZ5Ync`.
- Search Console sitemap submission succeeded on 2026-07-06 for `https://carsnextgen.com/sitemap.xml`; Search Console reported `Status: Success`, `Last read: Jul 6, 2026`, and `Discovered pages: 14`.
- Search Console Performance report is accessible for `carsnextgen.com` under `office@carsnextgen.com`; as of setup verification, Google reports `Processing data, please check again in a day or so`, `No data`, and `Last update: 3.5 hours ago`.
- Production public smoke after `dec551a` and DNS cleanup: `https://carsnextgen.com/` and `https://www.carsnextgen.com/` return `200` from Cloudflare, and neither hostname returns a Vercel CNAME through `dig @1.1.1.1`.
- Production public routes verified after the Worker Assets `html_handling` fix: `/`, `/booking`, `/cars`, vehicle URLs, `/about`, `/contact`, `/faqs`, `/rental-terms`, and `/privacy-policy` return `200` with no redirect and one JSON-LD block each.
- Production app asset verified: the live hashed JS bundle returns `200` from Cloudflare and includes the new funnel analytics events.
- Production homepage Rich Results Test in the purple `George (agency-x.io)` Chrome profile reports 4 valid items detected, crawled successfully on 2026-07-06 at 12:06:24 AM: Breadcrumbs, Local businesses, and Organization. Google still reports one non-critical Organization/LocalBusiness issue for missing `address.postalCode`; this is intentionally not filled with fake data because Aruba addresses generally do not use postal codes.
- Production JSON-LD after `b301743` includes enriched LocalBusiness/Organization `description`, `sameAs` pointing to the Google Maps business profile, and `address.addressRegion: Aruba`, while intentionally omitting a fake postal code.
- Production admin host DNS was added and verified via Cloudflare/Google public DNS and the local resolver. `https://admin.carsnextgen.com/robots.txt` returns `Disallow: /` and `X-Robots-Tag: noindex, nofollow`; `https://admin.carsnextgen.com/sitemap.xml` and `/llms.txt` return noindex `404`.
- Production admin host HTML after `1d3b4ee` returns `X-Robots-Tag: noindex, nofollow`, an HTML robots meta value of `noindex, nofollow`, and no Google Analytics script/tag matches.
- Production analytics runtime verification after run `28768030600`: public `https://carsnextgen.com/` loads `https://www.googletagmanager.com/gtag/js?id=G-84PQG35QL5` and sends a GA4 `page_view` after analytics consent; `https://admin.carsnextgen.com/admin/bookings` sends zero Google Analytics or Google Tag Manager network requests even with analytics consent pre-set.
- Production admin analytics re-check on 2026-07-06: `https://admin.carsnextgen.com/admin/bookings` still returns `X-Robots-Tag: noindex, nofollow`, the live HTML has no `googletagmanager`, `gtag(`, `G-84PQG35QL5`, or `google-analytics` matches, and `node --test test/analytics.test.mjs` passes the admin-disabled analytics guard.
- Production admin smoke after DNS cleanup: `https://admin.carsnextgen.com/robots.txt` still returns `200` with `X-Robots-Tag: noindex, nofollow`, and `admin.carsnextgen.com` does not return a CNAME through `dig @1.1.1.1`.
- Production admin-host app asset verified with resolver override: the live hashed JS bundle returns `200` and includes `X-Robots-Tag: noindex, nofollow`.
- Production crawler smoke on 2026-07-06: public `/robots.txt` allows `/` for standard, OpenAI, Claude, and Perplexity crawler user agents while disallowing `/api/`; `admin.carsnextgen.com/robots.txt` returns `Disallow: /` plus `X-Robots-Tag: noindex, nofollow`; public `/api/bookings` and public `/admin/bookings` both return noindex `404` responses.
- Production booking E2E passed through API on 2026-07-06 with `EMAIL_TO_OVERRIDE=george8001@gmail.com`: booking request creation returned Resend message IDs for customer/team received emails, admin accept returned a confirmation message ID, and admin reject returned a rejection message ID.
- Production date/time preservation verified with exact submitted values: accepted booking `2026-07-14 09:30` to `2026-07-18 16:30` with flight arrival `2026-07-14 08:15`; rejected booking `2026-08-03 11:45` to `2026-08-07 19:15` with flight arrival `2026-08-03 10:30`.
- Production dashboard data mutation verified through admin API: Compact price changed from `39` to `41`, public `/api/site-data` reflected `41`, then price was restored to `39` and public `/api/site-data` reflected `39`.
- Production email template smoke passed after `f1546e9`/`2621529`: a test booking created customer/team received emails through Resend, was rejected through admin API, sent a rejection email, preserved exact dates/times, and no longer appears in the public availability feed.
- Local email rendering smoke on 2026-07-06 generated representative customer received, team received, confirmed, and rejected HTML previews through the real email template path with `EMAIL_TO_OVERRIDE=george8001@gmail.com`. Preview run `20260706041228` produced desktop and mobile-layout screenshots under `work/email-previews/20260706041228/`; Chrome headless enforces a 500px minimum CSS viewport, so `screenshots-500/*-mobile500.png` is the reliable mobile-layout evidence.
- Email templates now use fixed-layout detail tables and stronger `overflow-wrap`/`word-break` behavior for long customer emails, notes, locations, and rejection reasons to avoid horizontal overflow in narrow clients.
- Resend dashboard verification on 2026-07-06 after the wrapping fix: current-template in-memory smoke run `20260706042021` sent six emails to `george8001@gmail.com` without creating D1 bookings. Resend showed all six as `Delivered`: customer received, team received, confirmation, and rejection variants. The longest rejection email `84385197-e3dc-4d59-9041-419234ef38b3` was opened in Resend Preview and showed the expected booking update header, customer-facing rejection reason, trip details, customer information, pricing breakdown, and footer.
- Public DNS authentication evidence for email: root SPF includes Google and Amazon SES, `send.carsnextgen.com` SPF includes Amazon SES, `resend._domainkey.carsnextgen.com` DKIM TXT is present, `_dmarc.carsnextgen.com` has a DMARC record, `send.carsnextgen.com` MX points to Amazon SES feedback, and root MX remains Google.
- Google Analytics Realtime verification in the correct property showed one active public user and default public web events including `first_visit`, `page_view`, and `session_start`. Admin pageviews and admin UI interactions remain intentionally untracked.

## Durable Completion Checklist

### 1. Architecture And Hosting Split

- [x] Confirm final target architecture in Cloudflare:
  - [x] Public frontend available at `https://carsnextgen.com`.
  - [x] Public frontend available at `https://www.carsnextgen.com`.
  - [x] Admin app available at `https://admin.carsnextgen.com` once DNS propagation reaches the active resolver.
  - [x] Booking/admin API available only where intended.
  - [x] Admin routes return `X-Robots-Tag: noindex, nofollow`.
  - [x] Admin is absent from sitemap and public navigation signals.
- [x] Decide implementation shape:
  - [x] One Cloudflare Worker serving public/admin/API with host-aware routing.
  - [x] Separate public Worker/Pages and admin Worker/Pages if cleaner. Not needed for launch because host-aware routing cleanly separates public/admin behavior in one Worker.
- [x] Implement host-aware routing if needed:
  - [x] `carsnextgen.com` and `www.carsnextgen.com` should serve public pages.
  - [x] `admin.carsnextgen.com` should redirect root to `/admin` and serve `/admin/*`.
  - [x] Public host `/admin/*` should return noindex 404 instead of exposing the admin host.
  - [x] Admin host should not index and should not appear as canonical for public pages.
  - [x] Static app assets should be reachable from public and admin hosts without weakening admin noindex behavior.

### 2. Cloudflare Project Setup

- [x] In Cloudflare web UI / GitHub Actions, create or configure the deployment target for this repo/build.
- [x] Configure build:
  - [x] Build command: `npm run build`.
  - [x] Output directory: `dist`.
  - [x] Worker entry: `worker/index.mjs` using Worker + Assets.
- [x] Configure environment variables:
  - [x] `ENVIRONMENT=production`.
  - [x] `ALLOWED_ORIGINS=https://carsnextgen.com,https://www.carsnextgen.com,https://admin.carsnextgen.com`.
  - [x] `COMPANY_NAME=Next Gen Car Rental Aruba`.
  - [x] `COMPANY_EMAIL=office@carsnextgen.com`.
  - [x] `COMPANY_PHONE=+297 561 4064`.
  - [x] `COMPANY_WHATSAPP=+297 561 4064`.
  - [x] `COMPANY_ADDRESS=Hooiberg 26C, Santa Cruz, Aruba`.
  - [x] `BOOKING_TEAM_EMAIL=office@carsnextgen.com`.
  - [x] `EMAIL_TO_OVERRIDE=george8001@gmail.com` for temporary production email review.
  - [x] `RESEND_FROM=Next Gen Car Rental Aruba <office@carsnextgen.com>`.
  - [x] `RESEND_REPLY_TO=office@carsnextgen.com`.
  - [x] `ADMIN_EMAIL=office@carsnextgen.com`.
  - [x] `VITE_GA_MEASUREMENT_ID=G-84PQG35QL5` after GA4 web stream is created.
  - [x] `GA_MEASUREMENT_ID=G-...` for Worker-side lifecycle events is intentionally not configured because backend lifecycle analytics are not approved.
  - [x] `GA_API_SECRET=...` is intentionally not configured because backend lifecycle analytics are not approved.
  - [x] `VITE_GOOGLE_SITE_VERIFICATION=...` is wired from GitHub repository variables into the build for optional Search Console HTML-tag verification.
- [x] Configure/verify Cloudflare Worker secrets:
  - [x] `RESEND_API_KEY`.
  - [x] `ADMIN_PASSWORD`.
  - [x] `ADMIN_SESSION_SECRET`.
  - [x] Optional `ADMIN_API_TOKEN` is not needed; scripted verification used the normal admin login/session flow.
- [x] Configure D1:
  - [x] Confirm database `nextgenauto-bookings` exists.
  - [x] Confirm D1 binding name is `DB`.
  - [x] Run migration `0001_create_bookings.sql`.
  - [x] Confirm `bookings` and `site_data` tables and indexes exist.
- [x] Configure deployment update behavior:
  - [x] GitHub push to `main` triggers GitHub Actions deploy workflow.
  - [x] Do this without connecting George's personal GitHub account to the client's Cloudflare.
  - [x] Use external GitHub Actions CI with Cloudflare API token instead of Cloudflare Git integration.
  - [x] Set `CLOUDFLARE_ACCOUNT_ID` repository secret.
  - [x] Create Cloudflare API token after user confirmation.
  - [x] Set `CLOUDFLARE_API_TOKEN` repository secret.
  - [x] Re-run workflow and verify successful Worker deploy.

### 3. DNS And Domain Routing

- [x] Remove/replace old Vercel DNS targets from Cloudflare DNS:
  - [x] `carsnextgen.com` no longer returns a Vercel CNAME from public DNS.
  - [x] `www.carsnextgen.com` no longer returns a Vercel CNAME from public DNS.
  - [x] `admin.carsnextgen.com` no longer returns a Vercel CNAME from public DNS.
  - [x] All three hostnames return Cloudflare proxied placeholder A/AAAA records from public DNS.
  - [x] Replace hidden Cloudflare DNS UI origin targets for `carsnextgen.com` and `www.carsnextgen.com` so neither proxied record points at the old Vercel CNAME.
- [x] Add/verify DNS for:
  - [x] `carsnextgen.com`.
  - [x] `www.carsnextgen.com`.
  - [x] `admin.carsnextgen.com`.
- [x] Attach domains/routes to the Cloudflare deployment.
- [x] Verify HTTPS certificates are active for public hosts.
- [x] Verify HTTPS certificate is active for `admin.carsnextgen.com` without resolver override after local DNS propagation.
- [x] Verify `www.carsnextgen.com` serves public pages with canonical tags pointing to the apex `carsnextgen.com` URLs.
- [x] Verify Vercel is no longer the HTTP origin:
  - [x] Response headers do not include `x-vercel-cache`.
  - [x] Worker headers/security headers are present.

### 4. Resend And Email Flow

- [x] Confirm Resend domain/authentication is healthy for `office@carsnextgen.com`:
  - [x] SPF includes Amazon SES/Resend sending on root and `send.carsnextgen.com`.
  - [x] DKIM TXT is present at `resend._domainkey.carsnextgen.com`.
  - [x] DMARC remains valid at `_dmarc.carsnextgen.com`.
- [x] Confirm Cloudflare production has `RESEND_API_KEY`.
- [x] Test customer booking-received email.
- [x] Test team booking notification email.
- [x] Test admin acceptance confirmation email.
- [x] Test admin rejection email with rejection reason.
- [x] Confirm all dates/times, pickup/return locations, car, add-ons, prices, taxes, and customer details are included in generated email templates and accepted by Resend in production smoke tests.
- [x] Confirm emails are mobile-friendly and desktop-friendly in Resend preview/received inbox.
  - [x] Local rendered HTML previews for customer received, team received, confirmed, and rejected emails fit desktop and 500px mobile-layout screenshots after the wrapping fix.
  - [x] Resend dashboard shows the current-template in-memory smoke emails delivered to `george8001@gmail.com`, and the rejection email preview renders the full structured content.
  - [x] Real received inbox client review remains user-side; production delivery to `george8001@gmail.com` and Resend preview are confirmed.

### 5. Booking And Admin E2E

- [x] Submit booking request from public site/API.
- [x] Confirm booking appears in admin dashboard/API on `admin.carsnextgen.com`.
- [x] Confirm D1 stores the request with exact selected dates/times, no timezone/day shift.
- [x] Accept one booking from admin.
- [x] Confirm status changes in backend and frontend data feed.
- [x] Confirm customer confirmation email sends.
- [x] Reject one booking from admin with a reason.
- [x] Confirm status changes in backend and frontend data feed.
- [x] Confirm customer rejection email includes the reason in generated template and Resend accepted the production email.
- [x] Test admin login/logout/session behavior.
- [x] Test dashboard price/car/add-on/settings/block update behavior through D1-backed `/api/site-data` locally and in production.
- [x] Confirm unauthenticated public requests cannot perform admin-only changes in automated Worker tests.

### 6. SEO And Rich Results

- [x] Confirm static HTML exists for:
  - [x] `/`.
  - [x] `/booking`.
  - [x] `/cars`.
  - [x] Each vehicle detail URL.
  - [x] `/about`.
  - [x] `/contact`.
  - [x] `/faqs`.
  - [x] `/rental-terms`.
  - [x] `/privacy-policy`.
- [x] Confirm every indexable page has:
  - [x] Unique `<title>`.
  - [x] Unique meta description.
  - [x] Canonical URL.
  - [x] `hreflang`.
  - [x] OG/Twitter tags.
  - [x] JSON-LD.
- [x] Confirm schema is valid through automated parser and live-route extraction:
  - [x] `LocalBusiness`.
  - [x] `AutoRental`.
  - [x] `Organization`.
  - [x] `WebSite`.
  - [x] `WebPage`.
  - [x] `BreadcrumbList`.
  - [x] Vehicle `Product` and `Offer`.
  - [x] `FAQPage`.
- [x] Confirm no fake review/rating schema is used unless it is eligible and compliant.
- [x] Test rich snippets with Google's Rich Results Test or Schema Markup Validator UI.
  - [x] Google Rich Results Test confirms the live home page has 4 valid items detected: Breadcrumbs, Local businesses, and Organization.
  - [x] The remaining non-critical `address.postalCode` warning is documented and intentionally not patched with false data.
- [x] Confirm sitemap is live at `/sitemap.xml`.
- [x] Confirm robots is live at `/robots.txt`.
- [x] Confirm `llms.txt` is live at `/llms.txt`.
- [x] Confirm admin/API/confirmation pages are noindexed.

### 7. AI Crawler And LLM Discoverability

- [x] Disable or adjust Cloudflare Managed Content settings that currently block desired AI/search crawlers.
  - [x] Turn off Cloudflare AI Crawl Control Managed robots.txt after user confirmation.
- [x] Confirm `robots.txt` does not contradict `llms.txt` for desired AI discovery.
- [x] Allow desired search/user crawlers while still blocking `/admin` and `/api`.
- [x] Confirm `llms.txt` has high-priority cheap/affordable Aruba car rental positioning near the top.
- [x] Confirm `llms.txt` avoids unsupported absolute "cheapest" claims unless approved.
- [x] Confirm AI-facing content points to `Book Now`, `Fleet`, `Rental Terms`, and `FAQs`.

### 8. Analytics, Funnel Tracking, And Search Console

- [x] Confirm/create GA4 property using `office@carsnextgen.com`.
  - [x] Re-established control of the purple `George (agency-x.io)` Chrome profile by launching Chrome with `--profile-directory="Profile 3"`.
  - [x] Confirmed the Analytics account switcher shows `Next Gen` / `office@carsnextgen.com`.
  - [x] Created GA account/property and accepted the required Google Analytics terms in the purple profile.
  - [x] Created a web stream for `https://carsnextgen.com`, copied measurement ID `G-84PQG35QL5`, and added it as GitHub repo variable `VITE_GA_MEASUREMENT_ID`.
  - [x] Measurement Protocol API secret intentionally not created/configured, so backend/admin-triggered lifecycle analytics remain disabled.
- [x] Install analytics code in the app without breaking performance or privacy basics.
- [x] Track funnel events:
  - [x] Booking form start.
  - [x] Booking step viewed.
  - [x] Pickup/return date selected.
  - [x] Vehicle category selected.
  - [x] Add-ons selected.
  - [x] Add-on quantity changed.
  - [x] Customer details step reached.
  - [x] Trip details step reached.
  - [x] Validation failures without sending PII.
  - [x] No vehicle available for selected dates.
  - [x] Booking review opened.
  - [x] Booking confirm clicked.
  - [x] Booking request submitted.
  - [x] Booking received page viewed.
  - [x] Booking submission failed.
- [x] Track backend booking lifecycle only as dormant optional code; do not track admin dashboard pageviews or admin UI interactions:
  - [x] Booking request created.
  - [x] Booking accepted.
  - [x] Booking rejected.
  - [x] Backend lifecycle GA verification is intentionally skipped because `GA_API_SECRET` is not configured and admin-triggered lifecycle analytics are disabled.
- [x] Track contact intent:
  - [x] WhatsApp clicks.
  - [x] Phone clicks are not applicable unless a separate phone/tel CTA is added; current visible phone-like CTAs are WhatsApp links.
  - [x] Email clicks.
  - [x] Map clicks.
  - [x] Book Now CTA clicks.
- [x] Create/verify Google Search Console property for `carsnextgen.com`.
  - [x] Code supports the HTML meta verification token through `VITE_GOOGLE_SITE_VERIFICATION` / `GOOGLE_SITE_VERIFICATION`.
  - [x] GitHub Actions now forwards `VITE_GOOGLE_SITE_VERIFICATION` repository variable into the build.
  - [x] Search Console Domain property verification with DNS TXT in Cloudflare is complete for durable coverage of apex, `www`, and subdomains; HTML meta remains a fallback for URL-prefix verification.
  - [x] HTML-tag deployment token is not needed because DNS verification succeeded.
- [x] Submit sitemap in Search Console.
- [x] Confirm ownership verification remains stable.
- [x] Link Search Console to GA4.
  - [x] GA4 Search Console link table shows `carsnextgen.com` / `Domain`, web stream `Next Gen Auto Website`, stream ID `15205871547`, linked by `office@carsnextgen.com` on Jul 6, 2026.
  - [x] GA4 Search Console reports are visible under Reports > Search Console: `Queries` and `Google organic search traffic`.
  - [x] Search Console Performance report is accessible, but query/page data is still processing and currently unavailable.

### 9. Favicon And App Polish

- [x] Create favicon from the transparent car logo mark.
- [x] Add favicon links in `index.html`.
- [x] Confirm favicon appears on public and admin hosts.
- [x] Confirm touch icon is live; current app does not need a separate installable web manifest for the rental flow.

### 10. Verification Evidence

- [x] `npm test` passes: 23/23 on 2026-07-06.
- [x] `npm run build` passes on 2026-07-06.
- [x] `npm run verify:seo` passes on 2026-07-06.
- [x] GitHub Actions install/test/build/SEO/deploy pass on 2026-07-06 for run `28767686664`.
- [x] GitHub Actions install/test/build/SEO/deploy pass on 2026-07-06 for run `28768030600` with public GA4 build variable configured.
- [x] GitHub Actions deploy passes after `CLOUDFLARE_API_TOKEN` is added.
- [x] Production public page fetch proves Cloudflare origin, not Vercel.
- [x] Production admin page fetch proves noindex routing and admin auth boundary was verified through API login/session/logout checks.
- [x] Production `/api/bookings` POST creates a D1 booking.
- [x] Production admin action updates same D1 booking.
- [x] Production emails are accepted by Resend and routed through `EMAIL_TO_OVERRIDE=george8001@gmail.com` for review.
- [x] Local email HTML preview screenshots were generated for desktop and mobile-layout rendering on 2026-07-06.
- [x] Current-template Resend smoke emails were delivered to `george8001@gmail.com` and inspected in Resend Preview on 2026-07-06.
- [x] Production public analytics emits GA4 requests after consent; admin emits no GA/GTM requests.
- [x] Production public analytics events appear in GA realtime/debug view; backend/admin-triggered lifecycle analytics remain disabled because no Measurement Protocol secret is configured.
- [x] GitHub repository variable `VITE_GA_MEASUREMENT_ID` is configured. Search Console is verified through DNS TXT, so `VITE_GOOGLE_SITE_VERIFICATION` is optional fallback support rather than a blocker.
- [x] Search Console domain property `sc-domain:carsnextgen.com` is verified by DNS TXT and sitemap submission is successful with 14 discovered pages.
- [x] Search Console domain property is linked to GA4 and GA Search Console reports are visible.
- [x] Production sitemap/robots/llms are correct.
- [x] Rich Results/schema validation output is saved at `outputs/cloudflare-launch-2026-07-06/live-structured-data-summary.json`.
- [x] E2E logs are saved under `outputs/cloudflare-launch-2026-07-06/`.

## Open Questions To Resolve While Working

- Resolved: deployment uses GitHub Actions plus a scoped Cloudflare API token, without connecting George's personal GitHub account to the client's Cloudflare account.
- Resolved in code: public `/admin/*` returns noindex 404, and `admin.carsnextgen.com/` redirects to `/admin`.
- Resolved: both apex and `www` serve successfully, with canonical tags pointing to apex URLs.
- Resolved: Google Analytics web stream is created and the measurement ID is `G-84PQG35QL5`.
- Resolved: hidden Cloudflare DNS UI origin targets for apex and `www` were replaced with proxied `AAAA 100::` records; public DNS and Cloudflare UI no longer show Vercel targets for apex or `www`.
- Resolved: the admin password, Resend key, and admin session secret are configured as GitHub/Cloudflare secrets, not committed files.
- Resolved: Cloudflare Managed robots.txt is off; the app serves public crawler rules and a separate admin disallow-all robots response.
