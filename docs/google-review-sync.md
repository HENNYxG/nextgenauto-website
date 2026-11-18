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
