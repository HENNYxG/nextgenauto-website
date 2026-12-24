// Crash alerts: when the backup screen shows for a visitor, the browser sends
// one report here and the team gets an email and a phone alert.
import { pushToDevices } from './bookingAlerts.mjs'

const stateKey = 'crashAlerts'
const dayMs = 24 * 60 * 60 * 1000
// Anyone can call this address, so one day can never bring more than this.
const maxAlertsPerDay = 8
const maxRemembered = 40
const maxReportBytes = 12000
export const botPattern = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview/i

export function clean(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ')
    // An error text can quote what someone typed.
    .replace(/[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/gi, '[email]')
    .replace(/\+?\d[\d ().-]{7,}\d/g, '[number]')
    .slice(0, max)
    .trim()
}

export function normalizeCrashReport(body, userAgent = '') {
  const message = clean(body?.message, 500)
  const path = String(body?.path || '').split(/[?#]/)[0]
  if (!message || !/^\/[\w\-/]{0,150}$/.test(path)) {
    throw Object.assign(new Error('Invalid crash report.'), { statusCode: 400 })
  }
  return {
    message,
    path,
    language: ['es', 'nl'].includes(body.language) ? body.language : 'en',
    stack: clean(body.stack, 3000),
    componentStack: clean(body.componentStack, 1500),
    screen: /^\d{2,5}x\d{2,5}$/.test(body.screen) ? body.screen : '',
    pixelRatio: Number.isFinite(body.pixelRatio) ? body.pixelRatio : null,
    userAgent: String(userAgent).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 300),
  }
}

export function describeDevice(userAgent = '') {
  const device = /iPhone/.test(userAgent) ? 'iPhone'
    : /iPad/.test(userAgent) ? 'iPad'
      : /Android/.test(userAgent) ? (/Mobile/.test(userAgent) ? 'Android phone' : 'Android tablet')
        : /Macintosh/.test(userAgent) ? 'Mac'
          : /Windows/.test(userAgent) ? 'Windows computer'
            : 'Unknown device'
  const browser = /Edg(?:e|A|iOS)?\//.test(userAgent) ? 'Edge'
    : /SamsungBrowser\//.test(userAgent) ? 'Samsung Internet'
      : /Firefox\/|FxiOS\//.test(userAgent) ? 'Firefox'
        : /Chrome\/|CriOS\//.test(userAgent) ? 'Chrome'
          : /Safari\//.test(userAgent) ? 'Safari'
            : 'unknown browser'
  return `${device}, ${browser}`
}

// The same bug in English, Spanish and Dutch is one crash.
function crashId(report) {
  return `${report.path.replace(/^\/(es|nl)(?=\/|$)/, '') || '/'}|${report.message.slice(0, 200)}`
}

// Decides whether this report deserves an alert: the first time a crash is
// seen, then at most once a day while it keeps happening.
export function recordCrash(state, report, now) {
  const { state: next, entry, due } = recordAlert(state, crashId(report), now, maxAlertsPerDay)
  return { state: next, crash: entry, due }
}

export function recordAlert(state, id, now, maxPerDay) {
  const crashes = { ...(state?.crashes || {}) }
  const alerts = (state?.alerts || []).filter((at) => now - at < dayMs)
  const previous = crashes[id]
  const entry = { count: (previous?.count || 0) + 1, first: previous?.first || now, last: now, alertedAt: previous?.alertedAt || 0 }
  const due = now - entry.alertedAt >= dayMs && alerts.length < maxPerDay
  if (due) {
    entry.alertedAt = now
    alerts.push(now)
  }
  crashes[id] = entry
  const kept = Object.entries(crashes).sort(([, a], [, b]) => b.last - a.last).slice(0, maxRemembered)
  return { state: { crashes: Object.fromEntries(kept), alerts }, entry, due }
}

export function arubaTime(at) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Aruba', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at))
}

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export function renderCrashEmail(report, crash, host) {
  const facts = [
    ['Page', `${host}${report.path}`],
    ['When', `${arubaTime(crash.last)} (Aruba time)`],
    ['Device', describeDevice(report.userAgent)],
    ['Language', { en: 'English', es: 'Spanish', nl: 'Dutch' }[report.language]],
    ['Times seen', `${crash.count}${crash.count > 1 ? `, since ${arubaTime(crash.first)}` : ' (first time)'}`],
  ]
  const intro = 'The website crashed for a visitor. They saw the "Something went wrong" screen with reload and WhatsApp buttons.'
  const next = 'What to do: copy this whole email to Claude, so the cause can be found. You get at most one email a day about the same crash.'
  const technical = [
    report.message,
    `Screen ${report.screen || 'unknown'}, pixel ratio ${report.pixelRatio ?? 'unknown'}`,
    report.userAgent,
    report.stack,
    report.componentStack,
  ].filter(Boolean).join('\n\n')
  return {
    subject: `Website crash on ${report.path === '/' ? 'the homepage' : report.path}`,
    text: `${intro}\n\n${facts.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${next}\n\nTechnical details\n${technical}\n`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#111827;max-width:640px">
<h1 style="font-size:22px">The website crashed for a visitor</h1>
<p>${escapeHtml(intro.replace('The website crashed for a visitor. ', ''))}</p>
<table style="border-collapse:collapse">${facts.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6b7280">${k}</td><td style="padding:4px 0"><strong>${escapeHtml(v)}</strong></td></tr>`).join('')}</table>
<p>${escapeHtml(next)}</p>
<p style="color:#6b7280;margin-bottom:4px">Technical details</p>
<pre style="white-space:pre-wrap;word-break:break-word;background:#f3f4f6;padding:12px;border-radius:8px;font-size:12px">${escapeHtml(technical)}</pre>
</div>`,
  }
}

export async function readCrashReport(request) {
  const text = await request.text()
  if (text.length > maxReportBytes) throw Object.assign(new Error('Crash report is too large.'), { statusCode: 413 })
  let body
  try { body = JSON.parse(text) } catch { throw Object.assign(new Error('Invalid crash report.'), { statusCode: 400 }) }
  return normalizeCrashReport(body, request.headers.get('User-Agent') || '')
}

export async function loadAlertState(db, key) {
  try {
    const row = await db.prepare('SELECT value FROM site_data WHERE key = ?').bind(key).first()
    return row ? JSON.parse(row.value) : {}
  } catch (error) {
    // Better one alert too many than a crash nobody hears about.
    console.error('crash_alert_state_unreadable', { reason: String(error?.message || error).slice(0, 200) })
    return {}
  }
}

export async function saveAlertState(db, key, state, now) {
  try {
    await db.prepare('INSERT INTO site_data (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
      .bind(key, JSON.stringify(state), new Date(now).toISOString()).run()
  } catch (error) {
    console.error('crash_alert_state_unsaved', { reason: String(error?.message || error).slice(0, 200) })
  }
}

export async function handleCrash(env, report, { emailer, host, now = Date.now() }) {
  // Always in the Worker logs, also when no alert goes out.
  console.error(JSON.stringify({ level: 'error', message: 'website_crash', ...report }))
  if (botPattern.test(report.userAgent)) return { alerted: false }
  const { state, crash, due } = recordCrash(await loadAlertState(env.DB, stateKey), report, now)
  await saveAlertState(env.DB, stateKey, state, now)
  if (!due) return { alerted: false }
  const results = await Promise.allSettled([
    emailer.sendCrashAlert({ ...renderCrashEmail(report, crash, host), idempotencyKey: `website-crash/${await digest(crashId(report))}/${new Date(now).toISOString().slice(0, 10)}` }),
    pushToDevices(env, {
      title: 'Website crash',
      body: `${report.path === '/' ? 'Homepage' : report.path} · ${describeDevice(report.userAgent)}\nDetails are in the reservations email.`,
      tag: 'website-crash',
      path: '/admin',
    }),
  ])
  for (const result of results) if (result.status === 'rejected') console.error('crash_alert_failed', { reason: String(result.reason?.message || result.reason).slice(0, 200) })
  return { alerted: true }
}

export async function digest(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return [...bytes.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
