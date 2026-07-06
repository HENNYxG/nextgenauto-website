# Next Gen Auto Analytics Tracking Map

Last updated: 2026-07-06

## Current GA4 Scope

Analytics is public-site only. The admin dashboard, admin host, and admin UI interactions must stay untracked.

GA4 measurement ID:

- `G-84PQG35QL5`

## Organic Search Queries And Referring URLs

Google search queries are not available from GA4 alone. They come from Google Search Console. The Search Console domain property for `carsnextgen.com` is verified and linked to the GA4 property.

Once linked, use:

- Search Console > Performance: queries, pages, countries, devices, impressions, clicks, CTR, and average position.
- GA4 > Search Console reports: organic search queries and organic landing pages next to engagement and key-event behavior.

Search query data is aggregated by Google. It should not be expected to identify the exact private query for a specific individual booking. For completed booking attribution, use GA4 source/medium/campaign/referrer/landing-page parameters plus UTM-tagged campaigns.

2026-07-06 account-side status:

- Search Console property: `sc-domain:carsnextgen.com`.
- GA4 property: `Next Gen Car Rental Aruba Website`.
- GA4 web stream: `Next Gen Auto Website` (`https://carsnextgen.com`), stream ID `15205871547`.
- Link status: GA4 Search Console link table shows `carsnextgen.com` / `Domain`, linked by `office@carsnextgen.com` on Jul 6, 2026.
- GA4 reports available: `Queries: Organic Google Search query` and `Google organic search traffic: Landing page + query string`.
- Current data state: both GA4 Search Console reports show `0` clicks/impressions. Search Console Performance shows `Processing data, please check again in a day or so` with `No data` and last update `3.5 hours ago`.

## Public Events

Automatically or explicitly tracked:

- `page_view`: public page views with page path, title, source/medium/campaign/referrer context.
- `navigation_click`: internal public navigation clicks.
- `book_now_click`: booking CTA clicks.
- `home_search_submit`: homepage availability search.
- `booking_form_start`: booking flow opened.
- `booking_step_viewed`: each booking step viewed.
- `booking_step_completed`: each booking step completed before moving forward.
- `booking_dates_selected`: pickup/return dates selected.
- `booking_no_vehicle_available`: selected dates have no available cars.
- `select_item`: vehicle selected, using GA4 recommended ecommerce-style item fields.
- `booking_addon_selected`: add-on checked/unchecked.
- `booking_addon_quantity_changed`: add-on quantity changed.
- `booking_customer_step_reached`: customer details step reached.
- `booking_trip_step_reached`: trip details step reached.
- `booking_validation_failed`: validation drop-off reason and field group.
- `begin_checkout`: review modal opened, using GA4 recommended checkout event.
- `booking_review_opened`: review modal opened with booking context.
- `booking_confirm_clicked`: final confirm clicked.
- `generate_lead`: booking request successfully submitted.
- `booking_submit_failed`: booking submission failed.
- `booking_confirmed_page_viewed`: booking received/confirmation page viewed.
- `whatsapp_click`, `email_click`, `map_click`: contact intent.
- `contact_form_submit`: contact page form submit.

## Attribution Parameters

All public GA4 events are enriched after analytics consent with:

- `traffic_source`
- `traffic_medium`
- `traffic_campaign`
- `traffic_term`
- `traffic_content`
- `click_id_type`
- `initial_traffic_source`
- `initial_traffic_medium`
- `initial_traffic_campaign`
- `initial_landing_page`
- `initial_referrer_host`
- `initial_referrer_path`
- `last_landing_page`
- `last_referrer_host`

Completed booking records also include an `attribution` object when analytics consent exists, so the admin/backend record can show where a submitted form came from without adding admin analytics tracking.

Click IDs are detected by type only (`gclid`, `gbraid`, `wbraid`, `msclkid`, `fbclid`, `ttclid`, `li_fat_id`). The raw click ID values are not sent as custom GA parameters.

## Recommended GA4 Account Setup

- Link Search Console property `sc-domain:carsnextgen.com` to GA4 property `Next Gen Car Rental Aruba Website`. Completed 2026-07-06.
- Mark `generate_lead` as a key event.
- Consider marking `contact_form_submit` as a lower-priority key event.
- Create event-scoped custom dimensions for the attribution parameters above.
- Create event-scoped custom dimensions for booking funnel analysis:
  - `step_name`
  - `vehicle_category`
  - `pickup_location`
  - `return_location`
  - `duration_days`
  - `addon_count`
  - `reason`
- Build GA4 explorations:
  - Funnel: `booking_form_start` -> `booking_step_completed` step 1 -> step 2 -> step 3 -> step 4 -> `begin_checkout` -> `generate_lead`.
  - Lead source table: `traffic_source` / `traffic_medium` / `traffic_campaign` by `generate_lead`.
  - Drop-off table: `booking_validation_failed` by `step_name` and `reason`.
  - Vehicle demand: `select_item` and `generate_lead` by `vehicle_category`.
  - Landing page conversion: `initial_landing_page` by `generate_lead`.
