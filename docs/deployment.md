# Deployment guide

## Local development

Use Node.js 22 or later. For a fresh checkout, install dependencies, copy the [environment template](../.env.example), and start the local server.

```sh
npm ci
cp .env.example .env
node --env-file=.env server/dev.mjs
```

Use local values for `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` to test the dashboard. The dev server uses JSON storage under `data/`. The template enables email dry run so booking tests can exercise the email flow locally.

## Production releases

A push or merge to `main` starts the [Deploy to Cloudflare workflow](../.github/workflows/deploy-cloudflare.yml). The workflow installs dependencies, runs `npm test`, builds the site and its static SEO pages into `dist/`, then runs `npm run verify:seo`. Wrangler deploys the Worker and assets after those checks pass. Use GitHub Actions to follow a run or start one manually on `main`.

GitHub Actions reads `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from its secrets and provisions `RESEND_API_KEY`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` as Worker secrets. Use GitHub Actions variables for the build settings `VITE_GA_MEASUREMENT_ID` and the optional `VITE_GOOGLE_SITE_VERIFICATION`. See the [GTM installation note](gtm-deployment-2026-10-24.md) for public analytics and consent behavior.

## Cloudflare resources

[Wrangler configuration](../wrangler.jsonc) defines the `nextgenauto-website` Worker, the routes for `carsnextgen.com`, `www.carsnextgen.com`, and `admin.carsnextgen.com`, and the storage bindings. The Worker serves the public site, authenticated dashboard, and same-origin API. Keep the host records proxied in Cloudflare. The Worker supplies public crawler rules and marks the admin host `noindex`.

- `DB` binds to the `nextgenauto-bookings` D1 database. The [migrations](../migrations/) create the bookings, site settings, and admin password hash tables. Wrangler records applied migrations per database. Apply pending schema migrations separately from the Worker deployment.
- `CAR_IMAGES` binds to the `nextgenauto-car-images` R2 bucket for fleet uploads.
- When the app crashes for a visitor, `src/CrashScreen.jsx` shows a backup screen and sends one report to `/api/crash-report`. `server/crashAlerts.mjs` emails `BOOKING_TEAM_EMAIL` and alerts the phones with booking alerts on: once per crash per day, eight a day at most. Every report is in the Worker logs as `website_crash`. The alert history is the `crashAlerts` row of `site_data`, so there is no migration.
- Resend delivers booking and contact emails using the sender configured in Wrangler. Sender authentication is managed in Cloudflare DNS.

After a release, check the workflow result, public home and booking pages, `/sitemap.xml`, and the admin sign-in page. Exercise booking and email changes locally with dry-run email before merging.

## Nomora backend

The rental system Nomora can be the backend for prices, the add-on catalogue, promo codes, availability and bookings. One Worker var switches it: `NOMORA_BACKEND` in [Wrangler configuration](../wrangler.jsonc). It is `"on"` for Next Gen since 2 December 2026. Set to `"off"`, the site prices and stores bookings in D1 as before.

To switch it on:

1. Create a website API key in Nomora (Settings, Channels, Website, API keys) and store it as a Worker secret: `npx wrangler secret put NOMORA_API_KEY`. The key never goes in the repository.
2. In Nomora, switch the booking website on for the organization. Until then `vehicle-classes` and `class-booking` answer 403. Keep the organization's payment mode on **inquiry only**. The Worker prices on the assumption that every website booking arrives in Nomora as a request with no online payment, and that is true only in that mode. In any other mode Nomora can add online-only fees and a payment step the site does not price. The Worker logs `nomora_payment_mode_unsupported` each time it reads a class's booking configuration from Nomora and finds another mode.
3. Set `NOMORA_CARD_FEE_ID` to the id of the card fee in Nomora's fee list. Left empty, a customer who picks Credit pays no card fee online and the summary says the fee is added at payment.
4. Set `NOMORA_PROMO_TWIN_CODES` to a JSON object that maps each partner code with a high-season blackout to its zero-discount twin code in Nomora, for example `{"HOTELX":"HOTELX0"}`.
5. Set `NOMORA_BACKEND` to `"on"` and release.

`NOMORA_BACKEND` set to anything else, or a missing key, puts every route back on D1 without a new build: `GET /api/site-data` tells the browser which mode is live.

Change these vars in `wrangler.jsonc`, not only in the Cloudflare dashboard. Every push to `main` deploys with the values in that file, so a value set in the dashboard lasts until the next push. The `NOMORA_API_KEY` secret is not in the file. The deploy workflow uploads it from the repository's Actions secret of the same name on every deploy, so replace a key there. To switch back in a hurry, set `NOMORA_BACKEND` to `off` in the dashboard, then commit the same value before anyone pushes.

[`server/nomoraConfig.mjs`](../server/nomoraConfig.mjs) holds the tables that tie the site to the Nomora organization: site car id to vehicle class, pickup and return option to Nomora location, and the Nomora add-on that carries each site charge (under-25 fee, after hours, hotel delivery and collection, luggage transfer, minimum rental charge). Prices are read from Nomora, never from that file. A car added in the dashboard maps to the Nomora class with the same name.

The minimum rental charge works one of two ways. When a vehicle class has its own minimum in Nomora, Nomora's quote carries it, Nomora tops the rental up and stops promo codes at the minimum, and the site only prints the minimum line. The site then sends no "Minimum rental charge" add-on. For a class without one, the site tops up to its own `minimumRentalCharge` setting with that add-on, as before.

In Nomora mode a new request goes to Nomora, which holds the booking and sends its emails. The Worker also stores a copy in D1, so the dashboard still lists the booking and alerts the team's phones. The copy has the status `nomora` (shown as **In Nomora**). Nobody accepts, rejects or cancels it in the dashboard, and no email goes out from there: the team does that in Nomora, and the copy links to the booking. The copy is written once and does not follow later changes in Nomora. A failed copy is logged as `nomora_booking_copy_failed` and the customer still gets the booking.

A booking Nomora holds that has no copy (taken before the copies existed, or while one failed) is added by a signed-in admin: `POST /api/admin/nomora-bookings` on the dashboard host with `{ "bookings": [...] }`, at most 50. Each entry is a booking in this site's own shape with `id` set to the Nomora booking reference and `nomoraBookingId` to the Nomora booking id. Every entry is checked before anything is stored, a booking already in D1 is skipped, and no phone alert or email goes out. The answer lists the ids as `stored` and `skipped`.
