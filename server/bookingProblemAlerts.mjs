// Booking problem alerts: when a customer's request could not be sent, the
// browser reports it here and the team gets an email and a phone alert, so
// somebody can call the customer and the cause can be found.
import { pushToDevices } from './bookingAlerts.mjs'
import { arubaTime, botPattern, clean, describeDevice, digest, escapeHtml, loadAlertState, recordAlert, saveAlertState } from './crashAlerts.mjs'

const stateKey = 'bookingProblemAlerts'
// Every customer counts here, unlike a crash that repeats, but anyone can
// call this address, so a day still has a maximum.
const maxAlertsPerDay = 20
const maxReportBytes = 6000

// One line, without control characters. Contact details stay readable: the
// team needs them to call back.
const line = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, max).trim()

export function normalizeBookingProblem(body, userAgent = '') {
  const message = clean(body?.message, 300)
  const path = String(body?.path || '').split(/[?#]/)[0]
  if (!message || !['send', 'price'].includes(body?.stage) || !/^\/[\w\-/]{0,150}$/.test(path)) {
    throw Object.assign(new Error('Invalid booking problem report.'), { statusCode: 400 })
  }
  const trip = body.trip || {}
  const customer = body.stage === 'send' ? body.customer || {} : {}
  return {
    stage: body.stage,
    message,
    path,
    code: /^[A-Z_]{1,60}$/.test(body.code) ? body.code : '',
    status: Number.isInteger(body.status) && body.status > 0 && body.status < 600 ? body.status : 0,
    requestId: /^[\w-]{1,60}$/.test(body.requestId) ? body.requestId : '',
    language: ['es', 'nl'].includes(body.language) ? body.language : 'en',
    screen: /^\d{2,5}x\d{2,5}$/.test(body.screen) ? body.screen : '',
    userAgent: line(userAgent, 300),
    trip: {
      vehicle: line(trip.vehicle, 80),
      pickup: line(trip.pickup, 40),
      ret: line(trip.ret, 40),
      pickupLocation: line(trip.pickupLocation, 100),
      returnLocation: line(trip.returnLocation, 100),
      total: line(trip.total, 20),
    },
    customer: { name: line(customer.name, 120), email: line(customer.email, 160), phone: line(customer.phone, 40) },
  }
}

export function renderBookingProblemEmail(report, at, host) {
  const { trip, customer } = report
  const sent = report.stage === 'send'
  const intro = sent
    ? 'A customer tapped "Send booking request" and it did not go through.'
    : 'A customer could not continue to the last booking step.'
  const next = report.code === 'CONNECTION_LOST'
    ? 'Their connection dropped while sending, so the request may still have arrived. Check Nomora first, then contact the customer.'
    : sent
      ? 'They may have tried again since. Check Nomora first, then contact the customer.'
      : 'We do not have their contact details, because the request was never sent.'
  const facts = [
    ['Name', customer.name],
    ['Phone', customer.phone],
    ['Email', customer.email],
    ['Vehicle', trip.vehicle],
    ['Pickup', [trip.pickup, trip.pickupLocation].filter(Boolean).join(', ')],
    ['Return', [trip.ret, trip.returnLocation].filter(Boolean).join(', ')],
    ['Total', trip.total],
    ['What they were told', report.message],
    ['When', `${arubaTime(at)} (Aruba time)`],
    ['Device', describeDevice(report.userAgent)],
    ['Language', { en: 'English', es: 'Spanish', nl: 'Dutch' }[report.language]],
  ].filter(([, value]) => value)
  const technical = [
    `Step: ${report.stage}, code: ${report.code || 'none'}, status: ${report.status || 'none'}, request: ${report.requestId || 'none'}`,
    `Page: ${host}${report.path}, screen: ${report.screen || 'unknown'}`,
    report.userAgent,
  ].join('\n')
  return {
    subject: `Booking request failed: ${trip.vehicle || 'website'}`,
    text: `${intro}\n${next}\n\n${facts.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nTechnical details\n${technical}\n`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#111827;max-width:640px">
<h1 style="font-size:22px">A booking request failed</h1>
<p>${escapeHtml(intro)}</p>
<p><strong>${escapeHtml(next)}</strong></p>
<table style="border-collapse:collapse">${facts.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6b7280;vertical-align:top">${k}</td><td style="padding:4px 0"><strong>${escapeHtml(v)}</strong></td></tr>`).join('')}</table>
<p style="color:#6b7280;margin-bottom:4px">Technical details</p>
<pre style="white-space:pre-wrap;word-break:break-word;background:#f3f4f6;padding:12px;border-radius:8px;font-size:12px">${escapeHtml(technical)}</pre>
</div>`,
  }
}

export async function readBookingProblem(request) {
  const text = await request.text()
  if (text.length > maxReportBytes) throw Object.assign(new Error('Booking problem report is too large.'), { statusCode: 413 })
  let body
  try { body = JSON.parse(text) } catch { throw Object.assign(new Error('Invalid booking problem report.'), { statusCode: 400 }) }
  return normalizeBookingProblem(body, request.headers.get('User-Agent') || '')
}

export async function handleBookingProblem(env, report, { emailer, host, now = Date.now() }) {
  // In the Worker logs too, without the customer's details.
  const { customer, ...loggable } = report
  console.error(JSON.stringify({ level: 'error', message: 'booking_request_failed', reason: report.message, code: report.code, status: report.status, stage: report.stage, requestId: report.requestId, vehicle: loggable.trip.vehicle, path: report.path }))
  if (botPattern.test(report.userAgent)) return { alerted: false }
  // The same request trying again is one problem. The id is a hash, so the
  // saved history holds nobody's details.
  const id = await digest(report.stage === 'send'
    ? `send|${report.requestId || `${customer.email}|${customer.phone}`}|${report.code || report.message}`
    : `price|${report.code || report.message}|${report.trip.vehicle}`)
  const { state, due } = recordAlert(await loadAlertState(env.DB, stateKey), id, now, maxAlertsPerDay)
  await saveAlertState(env.DB, stateKey, state, now)
  if (!due) return { alerted: false }
  const results = await Promise.allSettled([
    emailer.sendBookingProblemAlert({ ...renderBookingProblemEmail(report, now, host), idempotencyKey: `booking-problem/${id}/${new Date(now).toISOString().slice(0, 10)}` }),
    pushToDevices(env, {
      title: 'Booking request failed',
      body: `${report.trip.vehicle || 'Website'} · ${describeDevice(report.userAgent)}\nDetails are in the reservations email.`,
      tag: `booking-problem-${id}`,
      path: '/admin',
    }),
  ])
  for (const result of results) if (result.status === 'rejected') console.error('booking_problem_alert_failed', { reason: String(result.reason?.message || result.reason).slice(0, 200) })
  return { alerted: true }
}
