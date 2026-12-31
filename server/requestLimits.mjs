// How often one connection may call the public forms and the staff login.
// Counts live in D1, so they hold across every Cloudflare location. The
// address itself is never stored, only a keyed hash of it.

const minute = 60 * 1000
const day = 24 * 60 * minute

// Roomy enough for a family or an office behind one connection, and for a
// customer who has to send again after a price change.
export const REQUEST_LIMITS = {
  booking: [{ max: 8, windowMs: 10 * minute }, { max: 25, windowMs: day }],
  contact: [{ max: 5, windowMs: 10 * minute }, { max: 15, windowMs: day }],
  login: [{ max: 10, windowMs: 15 * minute }],
  report: [{ max: 10, windowMs: 10 * minute }, { max: 30, windowMs: day }],
}

export const LIMIT_MESSAGES = {
  booking: 'We are receiving too many booking requests right now. Please try again in a few minutes.',
  default: 'Too many attempts. Please try again in a few minutes.',
}

const createTableSql = 'CREATE TABLE IF NOT EXISTS request_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL)'
const countSql = `INSERT INTO request_limits (key, count, expires_at) VALUES (?, 1, ?)
  ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count`

// One IPv6 customer owns a whole /64, so those addresses count as one.
export function connectionOf(ip) {
  const text = String(ip || '').trim().toLowerCase()
  if (!text.includes(':')) return text
  const [head, tail] = text.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
  return groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, '')).join(':')
}

async function connectionHash(env, ip) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.ADMIN_SESSION_SECRET || 'request-limits'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(connectionOf(ip))))
  return [...bytes.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function count(db, key, expiresAt) {
  const run = () => db.prepare(countSql).bind(key, expiresAt).first()
  try {
    return await run()
  } catch (error) {
    if (!/no such table/i.test(String(error?.message))) throw error
    await db.prepare(createTableSql).run()
    return run()
  }
}

// Throws a 429 once a connection is over a limit. If the counting itself
// fails, the request goes through: a customer is worth more than a count.
export async function enforceRequestLimit(env, request, scope, now = Date.now()) {
  const ip = request.headers.get('CF-Connecting-IP')
  if (!ip || !env.DB) return
  let retryAt = 0
  try {
    const connection = await connectionHash(env, ip)
    for (const { max, windowMs } of REQUEST_LIMITS[scope]) {
      const start = Math.floor(now / windowMs) * windowMs
      const row = await count(env.DB, `${scope}|${windowMs}|${start}|${connection}`, start + windowMs)
      if (Number(row?.count) > max) retryAt = Math.max(retryAt, start + windowMs)
      // The first request of a window also clears what has run out.
      if (Number(row?.count) === 1) await env.DB.prepare('DELETE FROM request_limits WHERE expires_at < ?').bind(now).run()
    }
  } catch (error) {
    console.error(JSON.stringify({ level: 'error', message: 'request_limit_unavailable', scope, reason: String(error?.message || error).slice(0, 200) }))
    return
  }
  if (!retryAt) return
  console.warn(JSON.stringify({ level: 'warn', message: 'request_limited', scope }))
  throw Object.assign(new Error(LIMIT_MESSAGES[scope] || LIMIT_MESSAGES.default), {
    statusCode: 429, expose: true, publicCode: 'TOO_MANY_REQUESTS', retryAfter: (retryAt - now) / 1000,
  })
}
