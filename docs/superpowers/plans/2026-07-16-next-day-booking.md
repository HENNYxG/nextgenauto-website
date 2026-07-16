# Next-Day Booking Date Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make tomorrow the first selectable customer pickup date without changing today's calendar marker.

**Architecture:** Reuse the shared `DateInput` component's existing `min` behavior. Change only the three public pickup-date instances from `todayISO()` to `addDays(todayISO(), 1)`; return dates and admin calendars remain unchanged.

**Tech Stack:** React 19, Vite 8, Node.js 22, Cloudflare Workers, GitHub Actions

## Global Constraints

- Keep the existing `is-today` visual styling unchanged.
- Do not add backend validation, new dependencies, or unrelated refactors.
- Deploy through the existing push-to-`main` Cloudflare workflow.

---

### Task 1: Set Tomorrow as the Public Pickup Minimum

**Files:**
- Modify: `src/main.jsx:1733`
- Modify: `src/main.jsx:2666`
- Modify: `src/main.jsx:2886`

**Interfaces:**
- Consumes: existing `todayISO()`, `addDays(date, days)`, and `DateInput` `min` prop
- Produces: three public pickup calendars whose minimum selectable date is tomorrow

- [ ] **Step 1: Run a failing source assertion**

```bash
node -e "const fs=require('node:fs');const s=fs.readFileSync('src/main.jsx','utf8');const n=(s.match(/<DateInput[^>]*min=\\{addDays\\(todayISO\\(\\), 1\\)\\}/g)||[]).length;if(n!==3)throw new Error('Expected 3 next-day pickup minimums, found '+n)"
```

Expected: FAIL with `Expected 3 next-day pickup minimums, found 0`.

- [ ] **Step 2: Make the minimal implementation**

Change these three pickup fields:

```jsx
<DateInput id="pickup" value={pickup} min={addDays(todayISO(), 1)} onChange={(event) => setPickup(event.target.value)} className="h-12 rounded-xl" />
```

```jsx
<DateInput value={pickup} min={addDays(todayISO(), 1)} onChange={(event) => setPickup(event.target.value)} className="h-11 rounded-xl" />
```

```jsx
<DateInput value={trip.pickupDate} min={addDays(todayISO(), 1)} onChange={(event) => { setTrip({ ...trip, pickupDate: event.target.value, flightArrivalDate: trip.flightArrivalDate || event.target.value }); setPickup(event.target.value) }} className="h-11 rounded-xl" />
```

- [ ] **Step 3: Re-run the source assertion**

Run the command from Step 1.

Expected: PASS with exit code 0.

- [ ] **Step 4: Run project verification**

```bash
npm test
npm run build
npm run verify:seo
git diff --check
```

Expected: every command exits 0.

- [ ] **Step 5: Commit the implementation**

```bash
git add src/main.jsx docs/superpowers/plans/2026-07-16-next-day-booking.md
git commit -m "Require next-day pickup bookings"
```

Expected: a commit containing only the plan and the three pickup-minimum edits.

### Task 2: Deploy and Verify Production

**Files:**
- No file changes

**Interfaces:**
- Consumes: the existing `.github/workflows/deploy-cloudflare.yml` push trigger on `main`
- Produces: a successful Cloudflare production deployment for `carsnextgen.com`

- [ ] **Step 1: Push `main`**

```bash
git push origin main
```

Expected: the implementation commit is pushed and the Cloudflare workflow starts.

- [ ] **Step 2: Find and watch the deployment run**

```bash
gh run list --workflow=deploy-cloudflare.yml --branch main --limit 1 --json databaseId,headSha,status,conclusion,url
RUN_ID=$(gh run list --workflow=deploy-cloudflare.yml --branch main --limit 1 --json databaseId --jq '.[0].databaseId')
gh run watch "$RUN_ID" --exit-status
```

Expected: the run completes with conclusion `success` after tests, build, SEO verification, and Worker deployment.

- [ ] **Step 3: Confirm the production site responds**

```bash
curl -fsSI https://carsnextgen.com/ | sed -n '1,12p'
curl -fsSI https://carsnextgen.com/booking | sed -n '1,12p'
```

Expected: both requests return HTTP `200` from Cloudflare.
