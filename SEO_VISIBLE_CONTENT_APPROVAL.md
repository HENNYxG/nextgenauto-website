# Visible SEO Content Recommendations For Approval

These changes would alter public-facing words or add new public pages, so I am keeping them out of the live site until approved.

## Recommended Page Structure

Add crawlable, content-rich landing pages for high-intent Aruba rental searches:

- `/aruba-car-rental`
- `/aruba-airport-car-rental`
- `/cheap-car-rental-aruba`
- `/hotel-car-delivery-aruba`
- `/long-term-car-rental-aruba`
- `/car-rental-oranjestad`
- `/economy-car-rental-aruba`
- `/suv-rental-aruba`
- `/van-rental-aruba`
- `/cruise-port-car-rental-aruba`

Each page should have a unique H1, booking widget above the fold, internal links to the fleet and booking page, 6-10 matching FAQs, visible pickup/delivery details, and vehicle cards relevant to the query.

## Homepage Copy Tweaks

Current homepage is polished, but the H1 is brand-friendly rather than search-targeted. Consider this if we want a stronger SEO homepage:

Current:
`Drive the island your way.`

Suggested:
`Next Gen Car Rental Aruba`

Supporting line could keep the existing tone while adding search terms:
`Book a clean, modern rental car in Aruba with airport pickup, hotel delivery, transparent pricing, and 24-hour booking request confirmation.`

## Fleet Page H1

Current:
`Our fleet`

Suggested:
`Rental Cars in Aruba`

This is a straightforward relevance improvement for the fleet page without changing the page layout.

## Booking Page H1

Suggested page title/H1 direction:
`Book a Car Rental in Aruba`

Keep the existing step-by-step booking flow, but anchor the page with this query phrase near the top.

## FAQ Expansion

Add visible FAQs covering the terms travelers and LLMs commonly ask:

- Do you offer Aruba airport pickup?
- Can you deliver a rental car to my hotel or Airbnb?
- What is the cheapest rental car category?
- Do you rent SUVs in Aruba?
- Do you offer weekly or monthly rental rates?
- Is there a security deposit?
- Can cruise passengers rent for one day?
- What areas of Aruba do you deliver to?
- What insurance is included?
- Can I book without WhatsApp?

## Compliant Review Display

Keep real Google reviews visible on the page and continue linking to the Google Business Profile. Do not add LocalBusiness `aggregateRating` schema for Google reviews unless Google policy and eligibility clearly support the exact implementation. The safer ranking strategy is to grow Google Business Profile reviews, keep NAP consistent, and validate structured data in Search Console after launch.

## Brand Naming

Use `Next Gen Auto` in the logo, nav, and friendly brand moments.

Use `Next Gen Car Rental Aruba` in SEO-sensitive placements where natural:

- page titles
- meta descriptions
- schema `name`
- `llms.txt`
- image alt text where accurate
- headings only after approval

## Future Technical Upgrade

For the strongest SEO version, move the public marketing/rental pages from a pure Vite SPA to crawlable static or SSR routes. The admin dashboard can remain a Vite app behind `/admin`, but Google should receive route-specific HTML for the public pages before JavaScript runs.
