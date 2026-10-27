# Production deployment — October 21, 2026

Deployed the tested working tree using the existing authenticated Cloudflare account and `wrangler deploy --keep-vars`. This preserves remote variables not declared in the configuration. No secrets were changed or database migrations run.

- Worker: `nextgenauto-website`
- Current version: `69eea59d-a959-46d6-959d-54d82ae13e76`
- Previous version recorded before deployment: `7f75d8de-bfad-4b55-942d-303e92060c61`
- Routes: `carsnextgen.com/*`, `www.carsnextgen.com/*`, `admin.carsnextgen.com/*`
- App bundle verified live: `/assets/index-BKk9hZY3.js`

## Checks

- All 155 automated tests passed; production build and SEO verifier passed.
- All 42 public SEO routes returned 200, the new bundle, their expected canonical URL, language alternates, and parseable JSON-LD.
- Six complete live browser booking flows passed: EN, ES, NL on desktop and mobile. Production public data was read normally; booking POST requests were intercepted in the browser. No real reservations or emails were created. External tracking requests were blocked for these test flows.
- No page errors or horizontal overflow occurred in those booking scenarios.
- `/.well-known/ai-catalog.json` and `/.well-known/ard.json` returned plain-text 404 responses. Lighthouse's own catalog audit against the actual production response returned `score: 1, notApplicable: true`.
- Sitemap files, robots.txt, llms.txt, current JS, and updated CSS all returned 200.
- Admin sign-in remained accessible and noindexed; admin robots disallows crawling. Public `/admin` returned 404.
- www redirected to the canonical HTTPS homepage; an unknown public page and missing JavaScript resource returned 404.

[Deployment log](../output/deployment-2026-10-21/deploy.log), [live route verification](../output/deployment-2026-10-21/live-verification.json), [live booking smoke results](../output/deployment-2026-10-21/live-booking-smoke.json), [live catalog audit](../output/deployment-2026-10-21/live-ard-audit.json).

These checks establish deployment and functional/SEO verification. They do not establish a Core Web Vitals field pass: the real-user INP result must be assessed as new post-deployment samples enter Google's rolling collection window.
