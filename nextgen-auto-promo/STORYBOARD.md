# Storyboard

**Format:** 1920x1080 landscape
**Audio:** TTS voiceover with optional warm travel underscore in preview/render.
**VO direction:** Confident, friendly local service. Calm but energetic enough for a product promo.
**Style basis:** DESIGN.md, captured site tokens, real Next Gen Auto imagery and fleet assets.

## Asset Audit

| Asset | Type | Assign to Beat | Role |
| --- | --- | --- | --- |
| `assets/hero-aruba-DGl7Lcx5.jpg` | Hero photo | Beat 1 | Coastal Aruba opening background with slow zoom |
| `assets/next-gen-logo-mark.png` | Logo mark | Beat 1, Beat 4 | Brand anchor |
| `assets/next-gen-logo-wordmark.png` | Wordmark | Beat 1, Beat 4 | Brand identity |
| `assets/fleet-compact.webp` | Vehicle | Beat 2 | Entry price vehicle |
| `assets/fleet-mid-size.webp` | Vehicle | Beat 2 | Fleet choice |
| `assets/fleet-full-size.webp` | Vehicle | Beat 2 | Fleet choice |
| `assets/fleet-suv.webp` | Vehicle | Beat 2, Beat 3 | Hero vehicle and route-map car |
| `assets/fleet-mini-van.webp` | Vehicle | Beat 2 | Group option |
| `assets/fleet-sprinter-van.webp` | Vehicle | Beat 2 | Twelve-seat group option |

## Beat 1 - Hook (0.00-4.70s)

**VO:** "Your Aruba trip should move the moment you land."

**Concept:** The viewer starts above a sunlit Aruba road, already in motion. The hero image drifts forward while the brand mark and headline resolve into a clean booking mindset: arrival should feel easy.

**Visual:** Full-bleed coastal road photo with a white wash on the left, the logo anchored top-left, amber pill "Aruba's modern car rental", oversized line "Move the moment you land", and a compact booking bar sliding up from the bottom. Soft amber route lines draw across the frame.

**Techniques:** Ken Burns image motion, SVG path drawing, kinetic typography.

**Transition:** Warm light-leak wipe into the fleet cards.

## Beat 2 - Fleet And Price (4.70-10.35s)

**VO:** "Next Gen Auto keeps rental simple: compact cars, SUVs, and twelve-seat vans from thirty nine dollars a day."

**Concept:** The fleet becomes a fast, organized product showcase. Vehicles behave like clean UI cards on a bright showroom surface, proving there is a practical option for every Aruba trip.

**Visual:** Six fleet cards cascade into a curved carousel. The Compact card locks forward with "$39/day"; SUV and Sprinter cards scale up as the VO names them. Metadata chips show automatic, five seats, and twelve seats. Amber buttons pulse subtly.

**Techniques:** CSS 3D card staging, counter animation, staggered card choreography.

**Transition:** Zoom-through into the benefit map.

## Beat 3 - Benefits And Proof (10.35-16.05s)

**VO:** "Free pickup options, insurance included, no hidden fees. Backed by three hundred five five-star drivers."

**Concept:** The spot shifts from choice to confidence. The island-route map draws itself, benefits snap onto the route, and social proof appears as a warm, trustworthy review wall.

**Visual:** A pale map field fills the left side with water and sand patches. A dotted route draws from AUA to Beach Stop while the SUV glides along it. Benefit chips appear: Free pickup, Insurance included, No hidden fees. On the right, a Google review stat card counts up to 305+ and five amber stars fill.

**Techniques:** SVG path drawing, vehicle motion path, stat counter, star fill choreography.

**Transition:** Blur crossfade to dark CTA panel.

## Beat 4 - CTA (16.05-20.00s)

**VO:** "Book your car. Drive the island your way."

**Concept:** The final beat borrows the website's dark booking panel, giving the promo a crisp closing ask. It feels like the decision is obvious and low-friction.

**Visual:** Dark rounded CTA panel expands over a white surface. Logo and five stars sit above a concise testimonial. The amber "Book your car" button glows once, and the wordmark resolves beside the line "Drive the island your way."

**Techniques:** Focus-pull entrance, amber glow pulse, final typography lockup.

**Transition:** Gentle fade to black at the end.

## Production Architecture

```
nextgen-auto-promo/
├── index.html
├── DESIGN.md
├── SCRIPT.md
├── STORYBOARD.md
├── narration.txt
├── narration.wav
├── transcript.json
├── assets/
├── capture/
└── snapshots/
```
