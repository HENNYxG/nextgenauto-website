# Google Tag Manager installation — October 24, 2026

Installed container `GTM-MF748QNR` and deployed production version `18381d5c-c687-4686-811f-8456fddc321d` of `nextgenauto-website` using `wrangler deploy --keep-vars`.

Cloudflare authentication was verified as `soliman95m@gmail.com`, account `3b44cf721cb343a32959ad32e5d70a83`, matching the project's configured account. Previous production version: `69eea59d-a959-46d6-959d-54d82ae13e76`.

The asynchronous container bootstrap is near the top of the shared head, after the character encoding declaration. The noscript iframe is immediately after the opening body tag. Generated localized pages inherit both. Existing regional consent defaults and saved choices are queued before the container starts; subsequent preferences continue through the existing consent update mechanism. Admin HTML strips both snippets, and the bootstrap also guards admin surfaces. Booking confirmation pages retain GTM and receive regional metadata before initialization.

Existing GA4 property `G-84PQG35QL5` and its page views, booking events, attribution, and consent updates remain managed by the app. Coordinate any GA4 migration with the SEO partner to avoid adding duplicate tracking for this property through GTM. Tags configured inside GTM must honor the relevant consent requirements; this installation does not edit the container's tags or triggers.

Validation:

- All 158 automated tests passed, including regional and saved consent settings, admin exclusion, and confirmation pages.
- Production build, SEO verification for all 42 indexed routes, and Worker dry run passed.
- Live checks passed on all 42 indexed pages and three localized confirmation pages: one head bootstrap, correct iframe placement, and regional metadata present before initialization.
- Live admin dashboard remained accessible and noindexed, with both GTM snippets absent.
- Google's container script endpoint returned HTTP 200.

[Live verification results](../output/gtm-2026-10-24/live-verification.json). These checks verify installation and delivery; they do not establish that each tag configured inside the partner's GTM container fires correctly.
