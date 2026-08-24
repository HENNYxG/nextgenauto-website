# About page redesign, home island scene, fleet action cards

Date: 2026-07-25
Source: Claude Design project `1fa1a3c0-48a6-4e18-8b69-f0426384e02b`, file `NextGen Redesign.dc.html`

## Goal

Port the About page from the Claude design into the live site, move the design's island
animation onto the home page in place of the existing route-map illustration, and redesign
the three action cards at the top of the fleet page. Keep the site's own header, footer,
background colour, and every other page untouched.

## Constraints discovered

1. `public/assets/styles-CzqK8pAd.css` is a **prebuilt Tailwind bundle** committed to
   `public/`. `npm run build` runs `vite build` plus `scripts/generate-static-seo.mjs`; it
   does not regenerate that stylesheet. A Tailwind class that is not already present in the
   bundle silently does nothing. All new styling therefore lives in
   `public/assets/site-custom.css` as semantic classes.
2. Translation is **DOM-walking**: `translatePublicDom` in `src/lib/i18n.js` rewrites text
   nodes by exact English-string lookup. New copy is invisible to `es`/`nl` until entries
   are added to both maps.
3. `src/seo.js` renders static crawler HTML for `/cars` using `bookingLabel`, `termsLabel`,
   and `whatsappLabel` as anchor text. Those keys must survive the fleet card redesign.

## Design tokens

The Claude file's palette maps onto existing tokens rather than being hardcoded:

| Design   | Site token              |
| -------- | ----------------------- |
| `#FFD43B`| `var(--primary)`        |
| `#14181d`| `var(--foreground)`     |
| `#ECE9E1`| `var(--border)`         |
| `#F7F5EF`| `var(--secondary)`      |
| `#FBFAF6`| `var(--background)` (white — the site keeps its own) |

`--font-display` is already Space Grotesk and both fonts are already loaded by `index.html`.

## About page (`AboutPage`, `src/main.jsx`)

Five sections:

1. **Hero** — `ABOUT US` pill, `Bon bini to Next Gen Auto.`, lede, and two CTAs: *Book your
   car →* (primary pill, `/booking`) and *Message on WhatsApp* using the site's existing
   green WhatsApp treatment and real `WhatsAppIcon`. Single column: the design's right-hand
   island scene moves to the home page.
2. **Team photo band** — full-width rounded card, existing `about-team-CZ2Waz1d.jpg`
   (byte-identical to the design's asset), gradient scrim, `Santa Cruz, Aruba` badge,
   "A local team that treats your trip personally."
3. **Family-owned, island-ready** — two columns. Left: heading, two paragraphs, and the
   *How renting works* card with a 1-2-3 dotted-connector timeline. Right: *Renter benefits*
   card and the dark *Our rental standard* card, four tiles each.
4. **Local knowledge** — soft tinted band with hairline top/bottom borders so it separates
   from the white page. Badge, heading, paragraph, then the Aruba map beside four tip cards.
5. **Ready to explore Aruba?** — dark card, radial primary glow, *Book your car →* plus a
   WhatsApp button, and the vehicle convoy crossing a dashed road beneath.

### The map is data, not decoration

Both island SVG paths, the offshore-rock path, the dashed route path, and all eight pin
positions are copied verbatim from the design file. The percentages encode real
latitude/longitude:

| Pin              | left    | top    |
| ---------------- | ------- | ------ |
| Lighthouse       | 15.95%  | 10.4%  |
| Palm Beach       | 15.6%   | 26%    |
| Bushiribana Ruins| 39.78%  | 31.2%  |
| Eagle Beach      | 13.9%   | 34.5%  |
| Oranjestad       | 17%     | 44.9%  |
| Flamingo Island  | 25.6%   | 61.6%  |
| Arikok Park      | 57.9%   | 58.2%  |
| Baby Beach       | 81.7%   | 83.6%  |

Pin sizing stays in container-query units so pins scale with the map, not the viewport.

## Home page

`RenterRouteIllustration` and its ~290 lines of `.renter-route-*` CSS are deleted. The
island scene takes its slot inside "Explore Aruba without the fine print": gradient sky,
pulsing sun, drifting clouds, swaying divi-divi tree, bobbing *One Happy Island* chip, and
the road with the looping four-vehicle convoy. The "Special pricing is available." WhatsApp
callout below it is unchanged.

## Fleet action cards (`/cars`)

The three flat blocks become a coherent set: white card, hairline border, accent icon tile,
uppercase eyebrow, Space Grotesk title, supporting line, and an action row whose arrow
slides on hover. Accent colour differentiates them (primary / neutral / WhatsApp green)
without flooding the whole card. New copy is added to `fleetPageContent` in `src/seo.js`
for all three locales; the existing `*Label` keys remain as the action-row text so the
static SEO anchors are unchanged.

## Motion

Every animation is reproduced to match the design file's timing and feel.

| Keyframe    | Property        | Timing                     |
| ----------- | --------------- | -------------------------- |
| `ngSun`     | scale + opacity | 6s ease-in-out infinite    |
| `ngDrift`   | translateX      | 12s ease-in-out infinite   |
| `ngSway`    | rotate          | 5.5s ease-in-out infinite  |
| `ngBob`     | translateY      | 5s ease-in-out infinite    |
| `ngPing`    | scale + opacity | 2.6s ease-out infinite     |
| `ngConvoy`  | translateX      | 17s linear infinite        |

The design's runtime staggers `bob`/`drift`/`ping` by `(index % 5) * 0.4s` over document
order. Those resolve to: cloud A 0.4s, cloud B 0.8s, island chip 1.6s, Lighthouse ping 0.4s,
Arikok ping 0.8s. Those values are set explicitly so the stagger survives the port.

### `ngConvoy` rewrite

The design animates `left` between `50%`, `115%`, and `-15%` while holding `transform`,
which forces layout on every frame. `left` percentages resolve against the containing block
(width `C`), whereas `translateX` percentages resolve against the element's own width (`W`),
so a naive swap changes the motion. The scenes already declare `container-type: inline-size`
on the convoy's containing block, so `cqw` and the original `%` share a basis and the
positions convert exactly:

| Design                              | Ported                                  |
| ----------------------------------- | --------------------------------------- |
| `left:50%; translateX(-50%)`        | `translateX(calc(50cqw - 50%))`         |
| `left:115%; translateX(0)`          | `translateX(115cqw)`                    |
| `left:-15%; translateX(-100%)`      | `translateX(calc(-15cqw - 100%))`       |

Same path, same 17s, same visibility flips at 38.02%/38.98% for the off-screen wrap — but
composited instead of laying out. The design's segment timing is deliberately uneven (38%
of the cycle to exit right, 61% to travel back to centre) and that asymmetry is preserved.

### Reveals

One module-level `IntersectionObserver` (threshold 0.1, `rootMargin 0px 0px -6% 0px`) drives
every reveal and unobserves on first intersection. The hidden state is a CSS class, not an
inline style written on mount, so there is no flash and no forced reflow. Transition matches
the design: `opacity .7s` / `transform .85s` on `cubic-bezier(.22,1,.36,1)` from
`translateY(30px)`.

### Other performance work

- The four vehicle SVGs are a single `<symbol>` sprite referenced by `<use>`, defined once
  per page rather than inlined per vehicle per scene.
- A second observer pauses scene animations (`animation-play-state: paused`) while the scene
  is off-screen. Invisible to the viewer; removes compositor work while scrolling past.
- `prefers-reduced-motion: reduce` settles every scene into a static state and reveals
  everything immediately.
- `will-change` is applied only to continuously animating elements.
- Both scenes and the map are inline SVG plus CSS: no new network requests, no images, no
  JavaScript animation loop.

`content-visibility: auto` was considered and rejected: skipped subtrees do not reliably
deliver `IntersectionObserver` notifications to descendants, which is exactly how the
reveals are driven. The animation pausing above delivers the equivalent win without the
correctness risk.

## Verification

Build, then check `/about`, `/es/about`, `/nl/about`, `/`, and `/cars` at 390, 768, 1024,
and 1440 px. Confirm map pins hold position across all four widths, no horizontal overflow,
animations visually match the design file, `node --test` passes, and Lighthouse mobile does
not regress.

## Out of scope

The design's header, footer, mobile menu, and entire "Explore section" view; the site
background colour; all other pages.
