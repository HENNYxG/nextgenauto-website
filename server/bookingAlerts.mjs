import { buildPushPayload } from '@block65/webcrypto-web-push'

export const sampleBooking = { id: 'sample-alert', vehicleName: 'Compact car', pickupDate: '2026-11-25', returnDate: '2026-11-29', totalPrice: 214 }
const dates = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
export function bookingAlert(booking, sample = false) {
  const range = dates.formatRange(new Date(booking.pickupDate), new Date(booking.returnDate))
  const amount = Number(booking.totalPrice).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return { title: sample ? 'Test booking request' : 'New booking request',
    body: booking.vehicleName + ' · ' + range + '\nTotal US$' + amount,
    tag: 'booking-' + booking.id, booking: booking.id, sample }
}
function fail(message, statusCode) { throw Object.assign(new Error(message), { statusCode }) }
function validateSubscription(sub) {
  let url
  try { url = new URL(sub?.endpoint) } catch { fail('Invalid device subscription.', 400) }
  const trusted = ['web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com', 'notify.windows.com']
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
    !trusted.some(host => url.hostname === host || url.hostname.endsWith('.' + host)) ||
    !/^[\w-]{87}$/.test(sub.keys?.p256dh) || !/^[\w-]{22}$/.test(sub.keys?.auth)) fail('Invalid device subscription.', 400)
  return { endpoint: url.href, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }
}
export async function deliverAlert(env, sub, data) {
  const payload = await buildPushPayload({ data, options: { ttl: 3600 } }, sub, {
    subject: 'mailto:office@carsnextgen.com', publicKey: env.PUSH_PUBLIC_KEY, privateKey: env.PUSH_PRIVATE_KEY,
  })
  const response = await fetch(sub.endpoint, { ...payload, redirect: 'manual' })
  console.info('booking_push_response', { bookingId: data.booking, sample: data.sample, provider: new URL(sub.endpoint).hostname, status: response.status })
  if ([404,410].includes(response.status)) await env.DB.prepare('DELETE FROM booking_push_devices WHERE endpoint=? AND subscription=?').bind(sub.endpoint, JSON.stringify(sub)).run()
  if (!response.ok) fail('The phone alert service declined delivery. Enable alerts again and retry.', 502)
}
export async function alertDevices(env, booking) {
  if (!env.PUSH_PRIVATE_KEY || !env.PUSH_PUBLIC_KEY) {
    console.error('booking_push_unconfigured', { bookingId: booking.id })
    return
  }
  const { results } = await env.DB.prepare('SELECT subscription FROM booking_push_devices').all()
  console.info('booking_push_attempt', { bookingId: booking.id, deviceCount: results.length })
  const statuses = await Promise.allSettled(results.map(row => deliverAlert(env, JSON.parse(row.subscription), bookingAlert(booking))))
  if (statuses.some(status => status.status === 'rejected')) console.error('booking_push_failure', { bookingId: booking.id, failedDeviceCount: statuses.filter(s => s.status === 'rejected').length })
}
// The same devices, for an alert that is not about a booking.
export async function pushToDevices(env, data) {
  if (!env.PUSH_PRIVATE_KEY || !env.PUSH_PUBLIC_KEY) return
  const { results } = await env.DB.prepare('SELECT subscription FROM booking_push_devices').all()
  await Promise.allSettled(results.map(row => deliverAlert(env, JSON.parse(row.subscription), data)))
}
export async function deviceAction(env, owner, action, body) {
  if (!env.PUSH_PRIVATE_KEY || !env.PUSH_PUBLIC_KEY) fail('Booking alerts are not configured.', 503)
  if (action === 'config') return { publicKey: env.PUSH_PUBLIC_KEY }
  const sub = validateSubscription(body)
  const db = env.DB
  if (action === 'enable') {
    await db.prepare('INSERT INTO booking_push_devices(endpoint, owner, subscription) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET owner=excluded.owner, subscription=excluded.subscription').bind(sub.endpoint, owner, JSON.stringify(sub)).run()
  } else if (action === 'disable') {
    await db.prepare('DELETE FROM booking_push_devices WHERE endpoint=? AND owner=?').bind(sub.endpoint, owner).run()
  } else {
    const row = await db.prepare('SELECT subscription FROM booking_push_devices WHERE endpoint=? AND owner=?').bind(sub.endpoint, owner).first()
    if (action === 'status') return { enabled: Boolean(row) }
    if (action !== 'test' || !row) fail('Enable booking alerts on this device first.', 400)
    await new Promise(resolve => setTimeout(resolve, 10000))
    await deliverAlert(env, JSON.parse(row.subscription), bookingAlert(sampleBooking, true))
  }
  return { ok: true }
}
