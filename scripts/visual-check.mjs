#!/usr/bin/env node
// Visual check: opens every calendar, dropdown and popup on the public site,
// on a phone (iPhone 13), the same phone in Safari's engine (WebKit) and a
// desktop (1440x900), in English, Spanish and Dutch, and flags anything that is covered, cut off or off the screen.
//
// Why: the 468 unit tests only check logic, and screenshots only showed pages
// at rest. A date picker that slid under a fixed booking bar went live because
// nothing ever opened it and looked.
//
// Usage:
//   npm run build && npm run visual-check
//   VISUAL_CHECK_ONLY=booking-trip npm run visual-check    (one scenario)
//   VISUAL_CHECK_BASE_URL=http://127.0.0.1:4173 ...        (use a running server)
//
// Output (visual-check-output/): sheet.png (one titled sheet of every popup,
// problems outlined in red), report.md, report.json, shots/*.png.
// Exit code 1 when a problem is found, 2 when the check itself could not run.

import { spawn } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium, devices, webkit } from 'playwright'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.resolve(process.env.VISUAL_CHECK_OUT || path.join(root, 'visual-check-output'))
const shotsDir = path.join(outDir, 'shots')
const apiOrigin = process.env.VISUAL_CHECK_API_ORIGIN || 'https://carsnextgen.com'
const only = (process.env.VISUAL_CHECK_ONLY || '').split(',').filter(Boolean)
const PORT = Number(process.env.VISUAL_CHECK_PORT || 4173)

const DEVICES = [
  { key: 'phone', label: 'Phone', image: 'phone', engine: chromium, options: devices['iPhone 13'] },
  // Every browser on an iPhone runs on Safari's engine. Playwright's WebKit is
  // that engine on Linux: close to a real iPhone, not identical.
  { key: 'safari', label: 'iPhone Safari', image: 'phone', engine: webkit, options: devices['iPhone 13'] },
  { key: 'desktop', label: 'Desktop', image: 'desktop', engine: chromium, options: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
]
const LOCALES = [
  { key: 'en', label: 'English', prefix: '', cookie: /^OK$/i },
  { key: 'es', label: 'Spanish', prefix: '/es', cookie: /^Aceptar$/i },
  { key: 'nl', label: 'Dutch', prefix: '/nl', cookie: /^Ok[ée]$/i },
]

// Anything that opens a calendar, list or popup. Accordions (FAQ "Read more")
// expand in place and are left out.
const TRIGGERS = [
  '[aria-haspopup]:not([disabled])',
  'button[aria-expanded][aria-label]:not([aria-haspopup]):not([disabled])',
  '.booking-mobile-pricebar button.underline',
].join(', ')

// ---------------------------------------------------------------- scenarios

async function dismissCookies(page, locale) {
  const button = page.getByRole('button', { name: locale.cookie }).first()
  if (await button.isVisible().catch(() => false)) await button.click()
}

async function settle(page, ms = 400) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(ms)
}

async function bookingToCars(page, locale) {
  await page.goto(url(locale, '/booking'))
  await settle(page)
  await dismissCookies(page, locale)
  await page.locator('input[type="number"][min="21"]').first().fill('30')
  await page.locator('.booking-date-card button.rounded-full').last().click()
  await page.locator('.booking-car-grid button').first().waitFor({ timeout: 30000 })
  await settle(page)
}

async function bookingToTrip(page, locale) {
  await bookingToCars(page, locale)
  await page.locator('.booking-car-grid button').first().click()
  await page.locator('.booking-trip-details-grid').waitFor({ timeout: 15000 })
  await settle(page)
}

// Fill every "Please select" list on the trip step, so Next unlocks.
async function fillTrip(page) {
  const empty = page.locator('.booking-flow button[aria-haspopup="listbox"]:has(.select-trigger-label.is-placeholder)')
  for (let guard = 0; guard < 6 && await empty.count(); guard++) {
    const trigger = empty.first()
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
    const options = trigger.locator('xpath=..').locator('[role="option"]:not([disabled])')
    const count = await options.count()
    if (!count) { await page.keyboard.press('Escape'); break }
    await options.nth(Math.min(4, count - 1)).click()
  }
  const noFlight = page.locator('.booking-flow input[type="checkbox"]').first()
  if (await noFlight.count() && !(await noFlight.isChecked())) await noFlight.check().catch(() => {})
}

async function bookingToDetails(page, locale) {
  await bookingToTrip(page, locale)
  await fillTrip(page)
  for (let target = 4; target <= 5; target++) {
    await page.locator('.booking-nav-top .booking-nav-next').click()
    await settle(page)
  }
  await page.locator('.booking-stepper > li:nth-child(5).is-active').waitFor({ timeout: 15000 })
}

// Homepage after a search: the booking steps open under the hero, so the
// search box calendars sit right above the "Step 3 of 5" bar. This is where
// the Dec 2026 calendar slid under that bar.
async function homeToTrip(page, locale) {
  await page.goto(url(locale, '/'))
  await settle(page)
  await dismissCookies(page, locale)
  await page.locator('input[type="number"][min="21"]').first().fill('30')
  await page.locator('.home-search-grid button.w-full:not([aria-haspopup])').last().click()
  const car = page.locator('#home-search-results .booking-car-grid button').first()
  await car.waitFor({ timeout: 30000 })
  await settle(page)
  await car.click()
  await page.locator('#home-search-results .booking-trip-details-grid').waitFor({ timeout: 15000 })
  await settle(page)
}

// The backup screen (src/CrashScreen.jsx). A broken car list makes the app
// crash for real, so this also proves that a crash is caught and reported.
async function crashedPage(page, locale) {
  const reports = []
  page.on('request', (request) => { if (request.url().endsWith('/api/crash-report')) reports.push(request.method()) })
  await page.route('**/api/site-data', (route) => route.fulfill({ json: { siteData: { cars: [null] } } }))
  await page.goto(url(locale, '/booking'))
  await page.locator('.crash-screen').waitFor({ timeout: 15000 })
  await settle(page)
  if (reports.length !== 1) throw new Error(`the crash was reported ${reports.length} times instead of once`)
}

const SCENARIOS = [
  { key: 'home', title: 'Homepage search', setup: async (page, locale) => { await page.goto(url(locale, '/')); await settle(page); await dismissCookies(page, locale) } },
  // Only the search box here: the booking-step fields are checked below.
  { key: 'home-booking', title: 'Homepage after search (Step 3 open below)', setup: homeToTrip, scope: '.home-search-grid' },
  { key: 'booking-dates', title: 'Booking step 1 (Dates)', setup: async (page, locale) => { await page.goto(url(locale, '/booking')); await settle(page); await dismissCookies(page, locale) } },
  { key: 'booking-trip', title: 'Booking step 3 (Trip details)', setup: bookingToTrip },
  { key: 'booking-details', title: 'Booking step 5 (Your details)', setup: bookingToDetails },
  { key: 'contact', title: 'Contact page', setup: async (page, locale) => { await page.goto(url(locale, '/contact')); await settle(page); await dismissCookies(page, locale) } },
  { key: 'crash-screen', title: 'Backup screen after a crash', setup: crashedPage, crashes: true },
]

let baseUrl = process.env.VISUAL_CHECK_BASE_URL || `http://127.0.0.1:${PORT}`
function url(locale, pathname) {
  return baseUrl + (pathname === '/' && locale.prefix ? locale.prefix : locale.prefix + pathname)
}

// ------------------------------------------------------------- in-page checks
// These run inside the browser. They take the popup element and report
// problems as plain objects.

// screenWidth is the device's real width: on phones the browser widens the
// page to fit anything that sticks out, so window.innerWidth can't be trusted.
function inspectPopup(popup, screenWidth) {
  const vw = screenWidth || window.innerWidth
  const vh = window.innerHeight
  const problems = []
  const marks = []
  // Name things by their class, not their text, so the same problem in
  // English, Spanish and Dutch reads the same and is listed once.
  const describe = (el) => {
    if (!el) return 'nothing'
    const named = el.closest('[class*="booking-"], [class*="contact-"], [class*="cookie"], [class*="whatsapp"], header, footer, nav, [role="dialog"], section') || el
    const cls = (named.className?.baseVal ?? named.className ?? '').toString().split(/\s+/)
      .filter((c) => /^[a-z][\w-]*$/.test(c) && !/^(flex|grid|items|justify|gap|p[xytblr]?|m[xytblr]?|w|h|text|bg|border|rounded|shadow|z|mt|mb|space|relative|absolute|fixed|sticky|overflow|min|max|inset|top|left|right|bottom|block|hidden|inline|lg|md|sm)(-|$)/.test(c))
      .slice(0, 2)
    return `the ${cls.length ? cls.join(' ') : named.tagName.toLowerCase()} box`
  }
  const rect = popup.getBoundingClientRect()
  if (rect.width < 2 || rect.height < 2) return { problems: [{ kind: 'hidden', detail: 'popup opened but has no size' }], marks, rect: null }

  // 1. Off the side of the screen (people can't scroll sideways to reach it).
  if (rect.left < -1 || rect.right > vw + 1) {
    problems.push({ kind: 'off-screen', detail: `sticks out of the screen on the ${rect.left < -1 ? 'left' : 'right'} by ${Math.round(rect.left < -1 ? -rect.left : rect.right - vw)}px` })
    marks.push({ left: Math.max(0, rect.left), top: rect.top, width: Math.min(vw, rect.right) - Math.max(0, rect.left), height: rect.height })
  }

  // 2. Cut off by a parent box that hides overflow.
  for (let el = popup.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el)
    if (style.position === 'fixed' && el.tagName === 'DIALOG') break
    if (!/(hidden|clip|auto|scroll)/.test(style.overflowX + style.overflowY)) continue
    const box = el.getBoundingClientRect()
    const cut = {
      top: /(hidden|clip|auto|scroll)/.test(style.overflowY) ? box.top - rect.top : 0,
      bottom: /(hidden|clip|auto|scroll)/.test(style.overflowY) ? rect.bottom - box.bottom : 0,
      left: /(hidden|clip|auto|scroll)/.test(style.overflowX) ? box.left - rect.left : 0,
      right: /(hidden|clip|auto|scroll)/.test(style.overflowX) ? rect.right - box.right : 0,
    }
    const [side, px] = Object.entries(cut).sort((a, b) => b[1] - a[1])[0]
    if (px > 2) {
      problems.push({ kind: 'cut-off', detail: `${side} edge cut off by ${Math.round(px)}px (${describe(el)} hides what doesn't fit)` })
      marks.push({ left: rect.left, top: rect.top, width: rect.width, height: rect.height })
      break
    }
  }

  // 3. Covered by something else: sample a grid of points over the popup and
  //    ask the browser what is on top at each one.
  const coveredBy = new Map()
  // Keep test points away from rounded corners, where the box is see-through.
  const radius = parseFloat(getComputedStyle(popup).borderTopLeftRadius) || 0
  const inset = Math.max(4, Math.ceil(radius * 0.6))
  const cols = 9
  const rows = 9
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = rect.left + inset + (rect.width - 2 * inset) * (i / (cols - 1))
      const y = rect.top + inset + (rect.height - 2 * inset) * (j / (rows - 1))
      if (x < 0 || y < 0 || x >= vw || y >= vh) continue
      const top = document.elementFromPoint(x, y)
      if (!top || popup.contains(top)) continue
      if (top.contains(popup)) continue // a clipping parent, reported above
      // The round WhatsApp button is meant to float over everything.
      if (top.closest('.whatsapp-widget')) continue
      const key = describe(top)
      const entry = coveredBy.get(key) || { count: 0, box: null }
      entry.count++
      const b = top.getBoundingClientRect()
      entry.box = { left: Math.max(rect.left, b.left), top: Math.max(rect.top, b.top), right: Math.min(rect.right, b.right), bottom: Math.min(rect.bottom, b.bottom) }
      coveredBy.set(key, entry)
    }
  }
  for (const [who, { count, box }] of coveredBy) {
    problems.push({ kind: 'covered', detail: `partly covered by ${who} (${count} of ${cols * rows} test points)` })
    if (box) marks.push({ left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top })
  }

  return { problems, marks, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } }
}

// Text that doesn't fit its box and is cut ("..." or clipped). Wrapped text is
// fine; cut-off text is not.
function inspectTruncation(scope) {
  const problems = []
  const marks = []
  const els = [...scope.querySelectorAll('*')].filter((el) => el.getClientRects().length && el.childNodes.length)
  for (const el of els) {
    const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()
    if (!ownText) continue
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || el.closest('[aria-hidden="true"], .sr-only')) continue
    const clipsX = style.textOverflow === 'ellipsis' || /(hidden|clip)/.test(style.overflowX)
    const clipsY = /(hidden|clip)/.test(style.overflowY) || Number(style.webkitLineClamp) > 0
    const overX = el.scrollWidth > el.clientWidth + 1
    const overY = el.scrollHeight > el.clientHeight + 2
    if ((clipsX && overX) || (clipsY && overY && el.clientHeight > 0)) {
      const r = el.getBoundingClientRect()
      if (r.bottom < 0 || r.top > window.innerHeight) continue
      problems.push({ kind: 'text-cut', detail: `text cut off: "${ownText.replace(/\s+/g, ' ').slice(0, 60)}"` })
      marks.push({ left: r.left, top: r.top, width: r.width, height: r.height })
    }
  }
  return { problems, marks }
}

// Phones with a fractional pixel ratio, or with the page zoomed. Positions are
// not whole pixels there, and in Dec 2026 that sent the calendar into an endless
// loop that blanked the page. Playwright's emulated devices round positions, so
// this needs a real browser window with a real scale factor.
const SCALED_PHONES = [
  { scale: 2.75, width: 360 },
  { scale: 2.625, width: 375 },
  { scale: 3.75, width: 384 },
  { scale: 1.15, width: 390 },
]

async function checkScaledPhones(results) {
  const scenarios = SCENARIOS.filter((s) => ['home', 'booking-dates'].includes(s.key) && (!only.length || only.includes(s.key)))
  if (!scenarios.length) return
  await Promise.all(SCALED_PHONES.map(async ({ scale, width }) => {
    const browser = await chromium.launch({ args: [`--force-device-scale-factor=${scale}`, `--window-size=${width},800`] })
    try {
      for (const scenario of scenarios) {
        const context = await browser.newContext({ viewport: null })
        const page = await preparePage(context)
        const crashes = []
        page.on('pageerror', (error) => crashes.push(error.message.split(';')[0]))
        const problems = []
        try {
          await scenario.setup(page, LOCALES[0])
          const calendars = page.locator('.date-picker-trigger')
          const count = await calendars.count()
          if (!count) throw new Error('no calendar on the page')
          for (let index = 0; index < count; index++) {
            await calendars.nth(index).click({ timeout: 5000 })
            await page.locator('.date-picker-popover').waitFor({ timeout: 3000 })
            const found = await page.locator('.date-picker-popover').evaluate(inspectPopup, width)
            problems.push(...found.problems.filter((p) => p.kind === 'off-screen'))
            await page.keyboard.press('Escape')
          }
        } catch (error) {
          problems.push({ kind: 'error', detail: `calendar did not open at ${width}px, scale ${scale} (${crashes[0] || error.message.split('\n')[0]})` })
        }
        if (problems.length) results.push({ scenario, device: DEVICES[0], locale: LOCALES[0], index: -1, name: { label: 'Calendars on scaled or zoomed phones', kind: 'page' }, problems, shot: null })
        await context.close()
      }
    } finally {
      await browser.close()
    }
  }))
}

// -------------------------------------------------------------------- runner

async function startServer() {
  if (process.env.VISUAL_CHECK_BASE_URL) return null
  const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
  const child = spawn(process.execPath, [vite, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''
  child.stdout.on('data', (d) => { log += d })
  child.stderr.on('data', (d) => { log += d })
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(baseUrl + '/')).ok) return child } catch {}
    await new Promise((r) => setTimeout(r, 500))
  }
  child.kill()
  throw new Error('vite preview did not start. Run `npm run build` first.\n' + log)
}

// Text width depends on the computer's own fonts (the site uses the system
// font). GitHub's Linux machines use DejaVu Sans, which is wider than most.
// To see here what GitHub sees: VISUAL_CHECK_FONT="DejaVu Sans".
const forcedFont = process.env.VISUAL_CHECK_FONT || ''

async function preparePage(context) {
  const page = await context.newPage()
  if (forcedFont) {
    await page.addInitScript((font) => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style')
        style.textContent = `body, body * { font-family: "${font}", sans-serif !important; }`
        document.head.append(style)
      })
    }, forcedFont)
  }
  // Live prices and cars come from the real site. Nothing is ever sent: every
  // non-GET request (booking requests, analytics events) is dropped, and so
  // are Google/Meta tracking scripts, so the check never shows up in GA4.
  await context.route(/googletagmanager|google-analytics|doubleclick|facebook|connect\.facebook|clarity\.ms/, (route) => route.abort())
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    if (request.method() !== 'GET') return route.abort()
    const u = new URL(request.url())
    if (u.origin === apiOrigin) return route.continue()
    try {
      const response = await route.fetch({ url: apiOrigin + u.pathname + u.search, timeout: 30000 })
      await route.fulfill({ response })
    } catch {
      await route.abort()
    }
  })
  return page
}

async function closeAll(page) {
  await page.keyboard.press('Escape').catch(() => {})
  await page.evaluate(() => document.activeElement?.blur?.()).catch(() => {})
  await page.waitForTimeout(80)
}

async function drawMarks(page, marks, popupRect) {
  await page.evaluate(({ marks, popupRect }) => {
    const layer = document.createElement('div')
    layer.id = '__visual_check_marks'
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: 2147483647 })
    const add = (r, color, width) => {
      const box = document.createElement('div')
      Object.assign(box.style, { position: 'absolute', left: `${r.left - 3}px`, top: `${r.top - 3}px`, width: `${r.width + 6}px`, height: `${r.height + 6}px`, border: `${width}px solid ${color}`, borderRadius: '6px', boxSizing: 'border-box' })
      layer.append(box)
    }
    if (popupRect) add(popupRect, 'rgba(37,99,235,0.85)', 2)
    for (const m of marks) add(m, '#dc2626', 4)
    // dialogs live in the top layer, so put the marks inside the open one
    const dialog = [...document.querySelectorAll('dialog[open]')].pop()
    ;(dialog || document.body).append(layer)
  }, { marks, popupRect })
}

async function clearMarks(page) {
  await page.evaluate(() => document.getElementById('__visual_check_marks')?.remove()).catch(() => {})
}

function findPopupHandle(page, trigger) {
  return trigger.evaluateHandle((el) => {
    const parent = el.parentElement
    const local = parent?.querySelector(':scope > [role="listbox"], :scope > [role="dialog"]') || parent?.querySelector(':scope > div.absolute')
    if (local && local.getClientRects().length) return local
    const panel = [...document.querySelectorAll('dialog[open] .modal-panel')].pop()
    return panel || null
  })
}

async function triggerName(trigger) {
  return trigger.evaluate((el) => {
    const field = el.closest('label, .space-y-2, [class*="field"], div')
    const ownLabel = el.getAttribute('aria-label')
    const byFor = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)
    let label = ownLabel || byFor?.innerText
    if (!label) {
      for (let p = el.parentElement, i = 0; p && i < 4 && !label; p = p.parentElement, i++) {
        const l = p.querySelector(':scope > label, :scope > span.text-sm, :scope > .text-sm.font-medium')
        if (l && !l.contains(el)) label = l.innerText
      }
    }
    label = (label || el.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim()
    const kind = el.getAttribute('aria-haspopup') === 'dialog' ? 'calendar' : el.getAttribute('aria-haspopup') === 'listbox' ? 'list' : 'popup'
    void field
    return { label: label.slice(0, 40), kind }
  })
}

async function run() {
  await rm(outDir, { recursive: true, force: true })
  await mkdir(shotsDir, { recursive: true })
  const server = await startServer()
  const browser = await chromium.launch()
  const browsers = new Map([[chromium, browser]])
  const results = []
  const failures = []
  try {
    for (const { engine } of DEVICES) if (!browsers.has(engine)) browsers.set(engine, await engine.launch())
    const jobs = SCENARIOS.filter((s) => !only.length || only.includes(s.key))
      .flatMap((scenario) => DEVICES.flatMap((device) => LOCALES.map((locale) => ({ scenario, device, locale }))))
    // A few pages at once; each one has its own browser window.
    const workers = Math.max(1, Number(process.env.VISUAL_CHECK_WORKERS || 3))
    let next = 0
    await Promise.all(Array.from({ length: workers }, async () => {
      while (next < jobs.length) {
        const { scenario, device, locale } = jobs[next++]
        {
          const tag = `${scenario.key}/${device.key}/${locale.key}`
          const context = await browsers.get(device.engine).newContext({ ...device.options, locale: locale.key })
          const page = await preparePage(context)
          try {
            await scenario.setup(page, locale)
          } catch (error) {
            failures.push(`${tag}: could not reach this page state (${error.message.split('\n')[0]})`)
            await page.screenshot({ path: path.join(shotsDir, `${tag.replaceAll('/', '_')}_setup-failed.png`) }).catch(() => {})
            await context.close()
            continue
          }
          // Page at rest: horizontal scroll and cut-off text.
          const rest = await page.evaluate(`(${inspectTruncation})(document.body)`)
          const screenWidth = (device.options.viewport || device.options.screen).width
          const wide = await page.evaluate((w) => document.documentElement.scrollWidth - w, screenWidth)
          if (wide > 1) rest.problems.push({ kind: 'off-screen', detail: `page is ${wide}px wider than the screen (sideways scrolling)` })
          if (rest.problems.length) {
            results.push({ scenario, device, locale, index: -1, name: { label: 'Page at rest', kind: 'page' }, problems: rest.problems, shot: null })
          }

          if (scenario.crashes) {
            const shot = `${tag.replaceAll('/', '_')}.png`
            await page.screenshot({ path: path.join(shotsDir, shot) })
            results.push({ scenario, device, locale, index: 0, name: { label: 'Backup screen', kind: '' }, problems: [], shot })
            await context.close()
            continue
          }

          const triggers = scenario.scope ? page.locator(scenario.scope).first().locator(TRIGGERS) : page.locator(TRIGGERS)
          const count = await triggers.count()
          for (let index = 0; index < count; index++) {
            const trigger = triggers.nth(index)
            if (!(await trigger.isVisible().catch(() => false))) continue
            const name = await triggerName(trigger)
            const shot = `${tag.replaceAll('/', '_')}_${index}.png`
            const problems = []
            try {
              await closeAll(page)
              // Put the field in the lower middle of the screen, where people
              // usually tap it, then open it.
              await trigger.evaluate((el) => {
                const r = el.getBoundingClientRect()
                window.scrollBy(0, r.top - window.innerHeight * 0.45)
              })
              await page.waitForTimeout(120)
              await trigger.click({ timeout: 5000 })
              await page.waitForTimeout(350)
              const handle = await findPopupHandle(page, trigger)
              const popup = handle.asElement()
              if (!popup) {
                problems.push({ kind: 'hidden', detail: 'tapped it, but no popup opened' })
              } else {
                // Scroll just enough that the whole popup can be seen (what a
                // person does to see the bottom of a calendar), unless it is in
                // a fixed dialog.
                await popup.evaluate((el) => {
                  if (el.closest('dialog[open]')) return
                  const r = el.getBoundingClientRect()
                  const overflow = r.bottom - window.innerHeight + 8
                  if (overflow > 0) window.scrollBy(0, Math.min(overflow, Math.max(0, r.top - 8)))
                })
                await page.waitForTimeout(150)
                const found = await popup.evaluate(inspectPopup, screenWidth)
                const text = await popup.evaluate(inspectTruncation)
                problems.push(...found.problems, ...text.problems)
                await drawMarks(page, [...found.marks, ...text.marks], found.rect)
              }
              await page.screenshot({ path: path.join(shotsDir, shot) })
              await clearMarks(page)
            } catch (error) {
              problems.push({ kind: 'error', detail: `could not open it (${error.message.split('\n')[0]})` })
              await page.screenshot({ path: path.join(shotsDir, shot) }).catch(() => {})
            }
            const crashed = await page.locator('.crash-screen').count()
            if (crashed) problems.push({ kind: 'crash', detail: 'opening it crashed the page' })
            results.push({ scenario, device, locale, index, name, problems, shot })
            if (crashed) break
            await closeAll(page)
            // A modal (price breakdown) needs its own close.
            if (await page.locator('dialog[open]').count()) await page.locator('dialog[open] button[aria-label="Close"]').last().click().catch(() => {})
          }
          await context.close()
        }
      }
    }))
    await checkScaledPhones(results)
    const order = (r) => [SCENARIOS.indexOf(r.scenario), DEVICES.indexOf(r.device), LOCALES.indexOf(r.locale), r.index]
    results.sort((x, y) => { const a = order(x); const b = order(y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0 })
    failures.sort()
    await writeReport(browser, results, failures)
  } finally {
    await Promise.all([...browsers.values()].map((item) => item.close()))
    server?.kill()
  }
  const { fresh, known, fixedKnown } = groupProblems(results)
  console.log(`\nVisual check: ${results.filter((r) => r.index >= 0).length} popups opened.`)
  console.log(`  New problems: ${fresh.length}. Known, not fixed yet: ${known.length}. Pages not reached: ${failures.length}.`)
  for (const g of fresh) console.log(`  ❌ ${g.text}`)
  for (const g of known) console.log(`  🟡 ${g.text}`)
  for (const k of fixedKnown) console.log(`  ✅ Fixed, remove from scripts/visual-check-known.json: ${k.id}`)
  console.log(`Sheet: ${path.join(outDir, 'sheet.png')}`)
  if (failures.length) process.exitCode = 2
  else if (fresh.length) process.exitCode = 1
}

// ------------------------------------------------------------ known issues
// Problems already on the live site when this check was added. They still
// show on the sheet (yellow), but don't block a deploy. Delete an entry once
// it is fixed; the check prints which entries no longer happen.

const knownIssues = JSON.parse(await readFile(path.join(root, 'scripts', 'visual-check-known.json'), 'utf8').catch(() => '[]'))

function knownFor(r, problem) {
  return knownIssues.find(({ match }) => (
    (!match.scenario || match.scenario === r.scenario.key) &&
    (!match.device || [match.device].flat().includes(r.device.key)) &&
    (!match.kind || match.kind === problem.kind) &&
    (!match.detail || problem.detail.includes(match.detail))
  ))
}

// One line per problem, merging languages and fields that share it, so the
// summary reads "Pickup date, Return date calendars (phone, EN/ES/NL): ...".
function groupProblems(results) {
  const englishLabel = new Map()
  for (const r of results) if (r.locale.key === 'en') englishLabel.set(`${r.scenario.key}:${r.device.key}:${r.index}`, r.name)
  const groups = new Map()
  for (const r of results) {
    for (const problem of r.problems) {
      const knownIssue = knownFor(r, problem)
      problem.known = knownIssue?.id || null
      const key = [r.scenario.key, r.device.key, problem.detail.replace(/\(\d+ of \d+ test points\)/, ''), problem.known].join('|')
      const name = englishLabel.get(`${r.scenario.key}:${r.device.key}:${r.index}`) || r.name
      const group = groups.get(key) || { scenario: r.scenario, device: r.device, detail: problem.detail.replace(/ \(\d+ of \d+ test points\)/, ''), known: knownIssue, names: new Map(), locales: new Set() }
      group.names.set(`${titleCase(name.label)} ${name.kind === 'page' ? '' : name.kind}`.trim(), true)
      group.locales.add(r.locale.key.toUpperCase())
      groups.set(key, group)
    }
  }
  const all = [...groups.values()].map((g) => ({
    ...g,
    text: `${g.scenario.title}: ${[...g.names.keys()].join(', ')} (${g.device.key}, ${[...g.locales].join('/')}): ${g.detail}`,
  }))
  const seen = new Set(all.filter((g) => g.known).map((g) => g.known.id))
  return {
    fresh: all.filter((g) => !g.known),
    known: all.filter((g) => g.known),
    fixedKnown: knownIssues.filter((k) => !seen.has(k.id) && (!only.length || !k.match.scenario || only.includes(k.match.scenario))),
  }
}

function titleCase(text) {
  return /[a-z]/.test(text) ? text : text.charAt(0) + text.slice(1).toLowerCase()
}

// ------------------------------------------------------------------- report

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

async function writeReport(browser, results, failures) {
  const { fresh, known, fixedKnown } = groupProblems(results)
  const opened = results.filter((r) => r.index >= 0).length
  const lines = ['# Visual check', '', `Opened ${opened} calendars, lists and popups on phone (iPhone 13), iPhone Safari engine and desktop (1440x900) in English, Spanish and Dutch.`, '']
  if (!fresh.length && !failures.length) lines.push(known.length ? '**No new problems.** Only the known ones below, which are already on the live site.' : '**No problems found.** Nothing is covered, cut off or off the screen.', '')
  for (const f of failures) lines.push(`- ⚠️ Could not check ${f}`)
  for (const g of fresh) lines.push(`- ❌ ${g.text}`)
  if (known.length) lines.push('', '**Known, not fixed yet** (don\'t block a deploy):')
  for (const g of known) lines.push(`- 🟡 ${g.text}`)
  for (const k of fixedKnown) lines.push(`- ✅ No longer happens, remove from scripts/visual-check-known.json: \`${k.id}\``)
  await writeFile(path.join(outDir, 'report.md'), lines.join('\n') + '\n')
  await writeFile(path.join(outDir, 'report.json'), JSON.stringify({
    failures,
    newProblems: fresh.map((g) => g.text),
    knownProblems: known.map((g) => g.text),
    fixedKnown: fixedKnown.map((k) => k.id),
    results: results.map((r) => ({ scenario: r.scenario.key, device: r.device.key, locale: r.locale.key, index: r.index, label: r.name.label, kind: r.name.kind, problems: r.problems, shot: r.shot })),
  }, null, 2))

  // One titled sheet: the summary at the top, then one row per popup with
  // every device in all three languages.
  const columns = DEVICES.flatMap((device) => LOCALES.map((locale) => ({ device, locale })))
  const rows = []
  for (const scenario of SCENARIOS) {
    for (const device of DEVICES) {
      const own = results.filter((r) => r.scenario === scenario && r.device === device && r.index >= 0)
      const indexes = [...new Set(own.map((r) => r.index))].sort((a, b) => a - b)
      for (const index of indexes) {
        const list = own.filter((r) => r.index === index)
        const en = list.find((r) => r.locale.key === 'en') || list[0]
        rows.push({ scenario, device, title: `${scenario.title}: ${titleCase(en.name.label)} ${en.name.kind}`, list })
      }
    }
  }
  // Same field on phone and desktop goes on one row when both exist.
  const merged = []
  for (const row of rows) {
    const twin = merged.find((m) => m.title === row.title && m.scenario === row.scenario && !m.devices.has(row.device))
    if (twin) { twin.list.push(...row.list); twin.devices.add(row.device) } else merged.push({ ...row, list: [...row.list], devices: new Set([row.device]) })
  }
  const date = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
  const commit = (process.env.GITHUB_SHA || '').slice(0, 7)
  const cell = (r, col) => {
    const cap = `${col.device.label}, ${col.locale.label}`
    if (!r) return `<td class="empty"><div class="cap">${esc(cap)}</div>not on this screen</td>`
    const state = !r.problems.length ? 'ok' : r.problems.every((p) => p.known) ? 'known' : 'bad'
    const mark = { ok: '✓ OK', known: '🟡 known', bad: '❌ problem' }[state]
    return `<td class="${state}"><div class="cap">${esc(cap)} · ${mark}</div>${r.shot ? `<img src="${pathToFileURL(path.join(shotsDir, r.shot)).href}" class="${col.device.image}">` : ''}${r.problems.length ? `<ul>${r.problems.map((p) => `<li>${p.known ? '(known) ' : ''}${esc(p.detail)}</li>`).join('')}</ul>` : ''}</td>`
  }
  const status = failures.length ? 'fail' : fresh.length ? 'fail' : known.length ? 'warn' : 'pass'
  const headline = failures.length
    ? `Could not finish: ${failures.length} page(s) not reached`
    : fresh.length
      ? `${fresh.length} new problem${fresh.length > 1 ? 's' : ''} found`
      : known.length ? 'No new problems (only known ones, listed in yellow)' : 'No problems found: nothing is covered, cut off or off the screen'
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{font:15px/1.4 -apple-system,Segoe UI,Roboto,sans-serif;margin:0;padding:28px;background:#f4f5f7;color:#111827;width:max-content}
    h1{margin:0 0 6px;font-size:30px} .sub{color:#4b5563;margin-bottom:18px}
    .summary{padding:14px 18px;border-radius:14px;margin-bottom:10px;font-size:19px;font-weight:700;max-width:1500px}
    .summary.pass{background:#dcfce7;color:#14532d}.summary.fail{background:#fee2e2;color:#7f1d1d}.summary.warn{background:#fef9c3;color:#713f12}
    .summary ul{font-weight:500;font-size:15px;margin:8px 0 0;padding-left:20px} .summary li{margin:3px 0}
    .knownbox{background:#fef9c3;color:#713f12;padding:10px 18px;border-radius:14px;max-width:1500px;margin-bottom:10px}
    .knownbox ul{margin:6px 0 0;padding-left:20px}
    h2{font-size:19px;margin:26px 0 8px;background:#111827;color:#fff;padding:8px 14px;border-radius:10px;display:inline-block}
    table{border-collapse:separate;border-spacing:10px 0} td{vertical-align:top;background:#fff;border-radius:12px;padding:8px;border:3px solid #e5e7eb}
    td.bad{border-color:#dc2626} td.known{border-color:#eab308} td.empty{color:#9ca3af;font-size:13px;width:150px}
    .cap{font-weight:700;font-size:13px;margin-bottom:6px} td.bad .cap{color:#b91c1c} td.known .cap{color:#854d0e} td.ok .cap{color:#15803d}
    img.phone{width:195px;display:block;border-radius:8px;border:1px solid #e5e7eb} img.desktop{width:400px;display:block;border-radius:8px;border:1px solid #e5e7eb}
    td ul{margin:6px 0 0;padding-left:16px;max-width:400px;font-size:12px;color:#991b1b} td.known ul{color:#854d0e}
  </style>
  <h1>Visual check: every calendar, list and popup</h1>
  <div class="sub">Phone (iPhone 13), iPhone Safari engine and desktop (1440x900) · English, Spanish, Dutch · ${opened} popups opened · ${esc(date)}${commit ? ` · commit ${commit}` : ''}<br>Blue outline = the open popup · red outline = the part that is covered, cut off or off the screen</div>
  <div class="summary ${status}">${esc(headline)}
  ${failures.length || fresh.length ? `<ul>${failures.map((f) => `<li>⚠️ Could not check ${esc(f)}</li>`).join('')}${fresh.map((g) => `<li>${esc(g.text)}</li>`).join('')}</ul>` : ''}</div>
  ${known.length ? `<div class="knownbox"><b>Known, already on the live site, not fixed yet:</b><ul>${known.map((g) => `<li>${esc(g.text)}</li>`).join('')}</ul></div>` : ''}
  ${fixedKnown.length ? `<div class="summary pass" style="font-size:15px">Fixed since last time: ${fixedKnown.map((k) => esc(k.id)).join(', ')}</div>` : ''}
  ${merged.map((row) => `<h2>${esc(row.title)}</h2><table><tr>${columns.filter((col) => row.devices.has(col.device)).map((col) => cell(row.list.find((r) => r.device === col.device && r.locale === col.locale), col)).join('')}</tr></table>`).join('\n')}
  `
  const htmlPath = path.join(outDir, 'sheet.html')
  await writeFile(htmlPath, html)
  const page = await browser.newPage({ viewport: { width: 2100, height: 900 }, deviceScaleFactor: 1 })
  await page.goto(pathToFileURL(htmlPath).href)
  await page.waitForLoadState('load')
  await page.screenshot({ path: path.join(outDir, 'sheet.png'), fullPage: true })
  // A smaller copy that is easy to send in a chat.
  await page.screenshot({ path: path.join(outDir, 'sheet.jpg'), fullPage: true, type: 'jpeg', quality: 72 })
  await page.close()
}

run().catch((error) => {
  console.error(error)
  process.exit(2)
})
