# Agent discoverability response fix — October 21, 2026

Implemented and verified locally, then **deployed October 21, 2026**, version `69eea59d-a959-46d6-959d-54d82ae13e76`. The live catalog URL now returns 404 and the Lighthouse audit reports `notApplicable: true`.

The production URL `https://carsnextgen.com/.well-known/ai-catalog.json` returned HTTP 200 with `Content-Type: text/html` and the homepage document. There is no catalog file in the repository. Cloudflare's single-page application asset fallback supplied the homepage for the missing resource. Lighthouse interpreted the successful response as a published catalog and failed JSON parsing, reproducing the screenshot exactly.

The site currently publishes a booking website and `llms.txt`; it does not publish an AI agent or MCP service. A catalog is optional when none is advertised. The appropriate response for this absent resource is HTTP 404, rather than adding a fictitious capability or an empty catalog just to satisfy the audit.

## Implementation

`worker/index.mjs` rejects HTML fallback responses for resource URLs (JSON, JavaScript, CSS, images, XML, etc.) and returns HTTP 404 with a plain-text body, a short cache duration, and `X-Robots-Tag: noindex, nofollow`. HEAD responses have no body. Genuine resource responses remain intact, as do public HTML pages and admin SPA navigation. Upstream 503 errors retain their original status.

This handles both `/.well-known/ai-catalog.json` and `/.well-known/ard.json`, as well as other missing resource URLs. No page content, titles, canonicals, hreflang, schema markup, sitemap, robots rules, booking logic, or analytics behavior changed in this follow-up.

## Verification

- `npm test`: **155 tests passed**. New regression coverage exercises GET and HEAD on the public/admin hosts, both catalog paths, other missing resources, valid JSON/JS/CSS/XML/text, public pages, admin navigation, and upstream failures.
- `npm run build`: passed.
- `npm run verify:seo`: passed, 42 public routes / 42 sitemap URLs.
- Ran Lighthouse 13.5.0's actual `ArdSchema.audit` implementation against the fetched production response and the corrected production Worker handler with a simulated SPA asset fallback. The production body reproduced the exact `Unexpected token '<'` failure. The corrected response yielded `score: 1, notApplicable: true`.
- This initial check was a targeted audit-code verification. Following deployment, the same check against the real production response also returned `score: 1, notApplicable: true`.

[Raw Lighthouse audit result](../output/agent-discovery-2026-10-21/lighthouse-ard-check.json).

Lighthouse explicitly marks the check not applicable when no catalog discovery signal exists and the well-known URL does not return HTTP 200: [audit implementation](https://github.com/GoogleChrome/lighthouse/blob/main/core/audits/agentic/ard-schema.js). The [ARD specification](https://github.com/ards-project/ard-spec/blob/main/spec/ard.md) describes the current `ard.json` path and predecessor `ai-catalog.json` path.

Post-deployment verification confirmed HTTP 404 and the expected Lighthouse result on the live catalog URL. If an actual agent service is introduced later, publish and validate its real manifest; valid JSON resource responses continue to work with this fix.
