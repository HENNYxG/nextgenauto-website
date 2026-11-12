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
- Resend delivers booking and contact emails using the sender configured in Wrangler. Sender authentication is managed in Cloudflare DNS.

After a release, check the workflow result, public home and booking pages, `/sitemap.xml`, and the admin sign-in page. Exercise booking and email changes locally with dry-run email before merging.
