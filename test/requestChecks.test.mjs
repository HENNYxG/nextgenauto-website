import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { REQUEST_LIMITS, connectionOf, enforceRequestLimit } from '../server/requestLimits.mjs'
import { requireRobotCheck } from '../server/robotCheck.mjs'
import { translateText } from '../src/lib/i18n.js'
import worker from '../worker/index.mjs'

// Real SQL, so the counting statement itself is tested.
function sqliteD1() {
  const db = new DatabaseSync(':memory:')
  const statement = (sql, args = []) => ({
    bind: (...next) => statement(sql, next),
    async first() { return db.prepare(sql).get(...args) ?? null },
    async all() { return { results: db.prepare(sql).all(...args) } },
    async run() { return db.prepare(sql).run(...args) },
  })
  return { db, DB: { prepare: (sql) => statement(sql) } }
}

const from = (ip, headers = {}) => new Request('https://carsnextgen.com/', { headers: { 'CF-Connecting-IP': ip, ...headers } })
const now = Date.parse('2026-12-31T12:01:00Z')

test('a connection is limited on its own and again free in the next window', async () => {
  const env = sqliteD1()
  const { max, windowMs } = REQUEST_LIMITS.booking[0]
  for (let i = 0; i < max; i += 1) await enforceRequestLimit(env, from('190.112.5.9'), 'booking', now)
  await assert.rejects(enforceRequestLimit(env, from('190.112.5.9'), 'booking', now), (error) => error.statusCode === 429 && error.retryAfter > 0)
  await enforceRequestLimit(env, from('190.112.5.10'), 'booking', now)
  await enforceRequestLimit(env, from('190.112.5.9'), 'contact', now)
  await enforceRequestLimit(env, from('190.112.5.9'), 'booking', now + windowMs)
  const rows = env.db.prepare('SELECT key FROM request_limits').all()
  assert.equal(rows.some((row) => row.key.includes('190.112')), false)
  assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM request_limits WHERE expires_at < ?').get(now + windowMs).n, 0)
})

test('the day limit holds across short windows', async () => {
  const env = sqliteD1()
  const [short, long] = REQUEST_LIMITS.booking
  const start = Date.parse('2026-12-31T00:00:00Z')
  let refused = 0
  for (let i = 0; i < long.max + 1; i += 1) {
    await enforceRequestLimit(env, from('1.2.3.4'), 'booking', start + i * short.windowMs).catch(() => { refused += 1 })
  }
  assert.equal(refused, 1)
})

test('one IPv6 network is one connection', () => {
  assert.equal(connectionOf('2001:db8:1:2:aaaa::1'), connectionOf('2001:0db8:0001:0002:ffff:1:2:3'))
  assert.equal(connectionOf('2001:db8::1'), '2001:db8:0:0')
  assert.notEqual(connectionOf('2001:db8:1:2::1'), connectionOf('2001:db8:1:3::1'))
})

test('a database fault lets the request through', async () => {
  await enforceRequestLimit({ DB: { prepare() { throw new Error('down') } } }, from('1.2.3.4'), 'booking', now)
})

test('the worker limits each public form and the staff login', async () => {
  for (const [url, scope] of [
    ['https://carsnextgen.com/api/bookings', 'booking'],
    ['https://carsnextgen.com/api/contact', 'contact'],
    ['https://carsnextgen.com/api/crash-report', 'report'],
    ['https://carsnextgen.com/api/booking-problem', 'report'],
    ['https://admin.carsnextgen.com/api/admin/login', 'login'],
  ]) {
    const env = sqliteD1()
    const send = () => worker.fetch(new Request(url, {
      method: 'POST', body: '{}',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '9.9.9.9', origin: new URL(url).origin },
    }), env)
    for (let i = 0; i < REQUEST_LIMITS[scope][0].max; i += 1) assert.notEqual((await send()).status, 429, url)
    const refused = await send()
    assert.equal(refused.status, 429, url)
    assert.ok(Number(refused.headers.get('Retry-After')) > 0)
    const { error } = await refused.json()
    for (const locale of ['es', 'nl']) assert.notEqual(translateText(error, locale), error)
  }
})

test('an oversized or broken form body is refused', async () => {
  const send = (body) => worker.fetch(new Request('https://carsnextgen.com/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }), {})
  assert.equal((await send(JSON.stringify({ notes: 'x'.repeat(70000) }))).status, 413)
  assert.equal((await send('{')).status, 400)
})

test('the robot check is off by default, and refuses only a real no', async () => {
  const answer = (body) => async () => new Response(JSON.stringify(body))
  const never = () => { throw new Error('called') }
  const on = { TURNSTILE_MODE: 'on', TURNSTILE_SECRET_KEY: 's' }
  const withToken = from('1.1.1.1', { 'X-Robot-Check': 't' })
  await requireRobotCheck({}, from('1.1.1.1'), 'booking', never)
  await requireRobotCheck({ TURNSTILE_MODE: 'on' }, from('1.1.1.1'), 'booking', never)
  await requireRobotCheck(on, withToken, 'booking', answer({ success: true, action: 'booking' }))
  await requireRobotCheck(on, withToken, 'booking', never)
  await requireRobotCheck(on, withToken, 'booking', answer({ success: false, 'error-codes': ['internal-error'] }))
  const refused = (error) => error.statusCode === 403 && translateText(error.message, 'es') !== error.message
  await assert.rejects(requireRobotCheck(on, from('1.1.1.1'), 'booking', never), refused)
  await assert.rejects(requireRobotCheck(on, withToken, 'booking', answer({ success: true, action: 'contact' })), refused)
  await assert.rejects(requireRobotCheck(on, withToken, 'booking', answer({ success: false, 'error-codes': ['timeout-or-duplicate'] })), refused)
})
