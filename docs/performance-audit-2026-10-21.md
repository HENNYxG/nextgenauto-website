# Responsiveness audit and fixes — October 21, 2026

Implemented and tested locally, then **deployed October 21, 2026**, version `69eea59d-a959-46d6-959d-54d82ae13e76`. Live post-deployment checks passed; see [deployment verification](deployment-2026-10-21.md). Existing unrelated booking and SEO edits were preserved. The baseline was the working tree at the start of this task, not Git HEAD.

## What the supplied report means

The screenshot reports desktop LCP 1.5 s, CLS 0.02, and INP 223 ms. INP is the failing metric: Google's good threshold is 200 ms or below. These are historical real-user measurements, not Lighthouse scores. [Google's explanation](https://developers.google.com/speed/docs/insights/v5/about) describes the rolling 28-day collection window; a successful local test does not establish a production field pass.

The PageSpeed API returned HTTP 429 (quota exhausted). A separate Chrome Lighthouse run against production completed; local before/after builds and actual browser interactions were then tested. Production and local scores are not a controlled before/after comparison: production has live inventory, uploaded images, geographic settings, and tracking configuration.

## Changes

- Isolated homepage date/location state in `HomeSearch`, avoiding reconciliation of fleet, reviews, and animated sections on each selection.
- Changed the ES/NL mutation observer to translate added or changed nodes once per subtree, skip detached nodes, and ignore removal-only updates. The initial full translation is retained.
- Reused date formatters and stopped constructing calendar day cells while the calendar is closed.
- Deferred phone example generation until a country is actually used, rather than formatting every country's example at startup.
- Memoized booking quotes and add-on details with their pricing inputs, avoiding recalculation when unrelated customer fields change.
- Set intrinsic logo dimensions and allowed fleet/booking image decoding asynchronously.
- Fixed an existing mobile booking blocker discovered in testing: the cookie banner covered the final send button. Dialogs now sit above the banner, and the entrance animation releases its opacity stacking context when complete. Consent behavior is unchanged.

## Controlled interaction results

Same Chrome browser, 4× CPU slowdown, 1440×1000 desktop and 390×844 mobile viewports. Tested calendar open/month navigation/date selection, pickup location selection, search, and car selection. Public APIs used local fixture responses; external analytics requests were blocked for this comparison to isolate UI work. Analytics and consent remain covered by automated tests.

These are maximum observed Event Timing durations in one scripted sequence per configuration, **not production INP measurements or statistical guarantees**. One ES mobile result increased by 8 ms; all sampled results were below 200 ms.

| Scenario | Before | After | Elements returned by wildcard scans |
|---|---:|---:|---:|
| EN desktop | 104 ms | 64 ms | 281 → 281 |
| ES desktop | 80 ms | 72 ms | 8003 → 730 |
| NL desktop | 72 ms | 64 ms | 8003 → 730 |
| EN mobile | 176 ms | 64 ms | 281 → 281 |
| ES mobile | 64 ms | 72 ms | 8003 → 730 |
| NL mobile | 64 ms | 56 ms | 8003 → 730 |

Wildcard scan counts include consistent automation overhead. The reduced ES/NL traversal is direct evidence of less work, independently of timing variance. Raw results: [comparison.json](../output/performance-2026-10-21/comparison.json).

## Lighthouse loading checks

| Run | Performance | SEO | LCP | Blocking time | CLS |
|---|---:|---:|---:|---:|---:|
| Production desktop (reference only) | 83 | 100 | 2.6 s | 0 ms | 0.007 |
| Local desktop before | 92 | 100 | 1.8 s | 0 ms | 0 |
| Local desktop after | 98 | 100 | 1.0 s | 0 ms | 0.003 |
| Local mobile before | 77 | 100 | 5.4 s | 10 ms | 0 |
| Local mobile after | 76 | 100 | 5.4 s | 10 ms | 0 |

Scores vary with host and network conditions. Desktop improved in these runs; mobile loading remains below the green range. Remaining load-time opportunities include the 428 KB hero JPEG, render-blocking fonts/styles, the large shared app bundle, and production vehicle uploads approaching 1 MB each. These remain follow-up work; this patch does not claim to resolve every Lighthouse warning. Existing accessibility/third-party-cookie warnings are also distinct from the supplied INP failure.

## Regression verification

- `npm run build`: passed.
- `npm test`: **152 passed**, including new translation mutation regression tests and existing pricing, booking, analytics, consent, and SEO tests.
- `npm run verify:seo`: passed for **42 public routes and 42 sitemap URLs**.
- Compared all **43 generated HTML files**, including the fallback page: identical to the task baseline after normalizing the JS bundle filename. Titles, descriptions, headings, canonicals, hreflang, structured data, and crawlable content were preserved.
- `robots.txt`, all four sitemap files, and `llms.txt`: byte-identical to the baseline.
- Homepage rendered title, H1, canonical, and alternate-language links matched before/after for all six language/viewport combinations.
- Seven complete browser booking scenarios: baseline EN desktop, then updated EN/ES/NL on desktop and mobile. Covered dates, vehicle selection, add-ons, customer details, Aruba country selection and phone formatting, credit-card fees, notes, review, and confirmation. The cookie banner stayed visible. NL mobile also used normal motion rather than reduced motion.
- Booking requests were intercepted locally: **no real reservations or emails were sent**. The seven-day compact booking with the tested add-on retained its **$357.71** total and **$12.10** credit-card fee in every scenario.
- Eleven public/admin-login routes rendered successfully; booking scenarios produced no browser page errors and no horizontal overflow.
- `git diff --check`: passed.

Evidence and reusable browser harnesses are in [the audit folder](../output/performance-2026-10-21/). Harnesses accept `PLAYWRIGHT_MODULE` for a local Playwright module. The comparison harness expects the baseline build on port 4174 and the updated build on port 4173. The installed skill wrapper lacked the `playwright-cli` executable, so browser checks used the already available Playwright library directly.

Live booking and metadata were verified after deployment. Assess fresh real-user INP as Google's collection window rolls forward. The historical 223 ms result cannot be marked fixed from local tests alone.
