# Google review totals

The homepage reads rating and total review count from `/api/google-reviews`.
The existing highlighted review cards, popup and responsive scrolling are retained;
this integration does not import review text. Total reviews are not labelled five-star reviews.

## Connection and release prerequisites

1. Obtain Google Business Profile API access for the business's Google Cloud project:
   https://developers.google.com/my-business/content/prereqs
2. After approval, configure Google's OAuth consent and client for the owner account.
   The reviews endpoint requires `https://www.googleapis.com/auth/business.manage`.
   This scope is broad; obtain the owner's approval before granting access. Application
   code only reads the aggregate review endpoint and never edits the listing or replies.
   OAuth apps left in external Testing mode can have expiring refresh tokens;
   complete the appropriate production/internal consent setup for a durable connection.
3. Discover the authorized account/location resource and set server-only variables:
   `GOOGLE_BUSINESS_CLIENT_ID`, `GOOGLE_BUSINESS_CLIENT_SECRET`,
   `GOOGLE_BUSINESS_REFRESH_TOKEN`, `GOOGLE_BUSINESS_PROFILE_LOCATION`.
   The resource has form `accounts/ACCOUNT_ID/locations/LOCATION_ID`.
   Never put credentials in VITE variables, source control, logs or frontend fields.
4. Use existing secure deployment secret management for production. Do not publish
   without the owner's explicit production instruction. No paid Places API is used.
5. In Settings, verify the Google connection, click Refresh from Google, reload and
   compare the returned count/rating to Google before release. Also verify the real
   deployed scheduled refresh and authenticated manual refresh after release.

The API is free: https://developers.google.com/my-business/content/pricing
Aggregate response: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list

## Storage and refresh

The existing daily Worker cron (13:00 UTC / 09:00 Aruba) refreshes aggregates.
Reminder processing and Google refresh run independently. Visitor requests read cached
numbers and never call Google. Settings permits an authenticated forced refresh.
The worker stores a separate `googleReviewSummary` row in existing D1 `site_data`;
normal company settings saves do not overwrite it. No schema migration is required.
Only rating, count, fetchedAt and location are stored. Responses never expose credentials.

Local development refreshes on startup and every 24 hours and uses a separate atomic
JSON file (`data/google-reviews.json`, or `GOOGLE_REVIEWS_STORAGE_FILE`).
A failed refresh retains the last successful data for up to seven days. Invalid,
future-dated, older or different-location data is hidden. Without valid data the
homepage shows a neutral Google review link and existing cards, with no invented totals.

## Current local preview

The isolated fixture under ignored `output/google-review-sync/preview-summary.json`
uses 598 reviews / 5.0 solely to demonstrate the interface. It is not an API result.
Original edited files and browser evidence are under `output/google-review-sync/`.
Google approval, OAuth connection and real refresh verification remain required.

Checks: `npm test`, `npm run build`, `npm run verify:seo`; browser desktop/mobile,
EN/ES/NL, changed aggregates, missing-data fallback and retained review interaction.

## Verified local connection — November 19, 2026

Google approved project 1073262558309 (case 6-1053000041353). The owner explicitly
authorized the required API terms and Business Profile OAuth scope. Google My Business,
Account Management and Business Information APIs were enabled. A dedicated web client
uses only a loopback callback; only the owner account is an approved test user.

Actual token refresh, correct Next Gen Car Rental Aruba location discovery and review
aggregate retrieval succeeded: 599 reviews / 5.0 at the time of testing. The local
dashboard Refresh from Google succeeded, wrote a new timestamp and survived reload.
Desktop1440 and mobile390 displayed real totals without horizontal overflow. Original
cards and layout remain unchanged. 457 tests, build and 42 SEO routes pass.

Private client/token/env files are kept outside the website checkout at
`~/.config/nextgenauto/google-reviews/` (directory700/files600), not in source or public
assets. Local dev uses its connected-preview.env; aggregate cache only remains at
ignored output/google-review-sync/live-summary.json. The temporary authorization
server has been stopped; the website preview continues on5208 with hot reload.

## Google connection moved out of Testing — November 19, 2026

At the owner's explicit request, Google Auth Platform publishing status was changed
from Testing to In production. This publishes only the OAuth connection configuration;
the website has not been deployed. Branding uses the existing website home, privacy
policy and rental terms pages, with carsnextgen.com as its authorized domain. No logo,
additional OAuth scope, or public website sign-in feature was added.

After the mode change, the existing owner grant was renewed through a loopback
state/PKCE flow, yielding a new refresh token. Google returned no
refresh_token_expires_in. A token refresh and actual review fetch succeeded; then the
local server was restarted with the renewed private env file and its authenticated
Settings refresh succeeded again (599 reviews / 5.0 at the time of testing).
The seven-day Testing limitation no longer applies. As with any OAuth connection,
revocation or other Google token invalidation can still require reauthorization.
The original Testing token/env and prior branding/audience snapshots were preserved
privately. The one-time authorization server is stopped; website hot reload remains
on5208. No Cloudflare secrets, production website, live listing data or customer
messages were changed.
