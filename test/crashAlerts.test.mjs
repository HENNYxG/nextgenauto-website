import assert from 'node:assert/strict'
import test from 'node:test'
import worker from '../worker/index.mjs'
import { describeDevice, normalizeCrashReport, recordCrash, renderCrashEmail } from '../server/crashAlerts.mjs'
import { buildCrashReport } from '../src/lib/crashReport.js'

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const crash = { message: 'Minified React error #185', path: '/booking', language: 'en', screen: '390x844', pixelRatio: 3, stack: 'at x', componentStack: 'at App' }
const day = 24 * 60 * 60 * 1000

function fakeEnv(extra = {}) {
  const rows = new Map()
  const statement = (sql, args = []) => ({
    bind: (...next) => statement(sql, next),
    async first() { return rows.has(args[0]) ? { value: rows.get(args[0]) } : null },
    async all() { return { results: [] } },
    async run() { rows.set(args[0], args[1]); return { success: true } },
  })
  return { ENVIRONMENT: 'production', RESEND_API_KEY: 'test', ALLOWED_ORIGINS: 'https://carsnextgen.com', RESEND_TEMPLATE_MODE: 'hosted', DB: { prepare: (sql) => statement(sql) }, rows, ...extra }
}

const send = (env, body, headers = {}) => worker.fetch(new Request('https://carsnextgen.com/api/crash-report', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://carsnextgen.com', 'User-Agent': iphone, ...headers },
  body: JSON.stringify(body),
}), env)

function mockEmails(t) {
  const sent = []
  t.mock.method(console, 'error', () => {})
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://api.resend.com/emails')
    sent.push(JSON.parse(init.body))
    return Response.json({ id: 'email-1' })
  })
  return sent
}

test('a crash emails the team once, not once per visitor', async (t) => {
  const sent = mockEmails(t)
  const env = fakeEnv()
  assert.equal((await send(env, crash)).status, 202)
  assert.equal((await send(env, crash)).status, 202)
  assert.equal((await send(env, { ...crash, path: '/es/booking', language: 'es' })).status, 202)
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0].to, ['reservations@carsnextgen.com'])
  assert.equal(sent[0].subject, 'Website crash on /booking')
  assert.match(sent[0].text, /iPhone, Safari/)
  assert.equal(Object.values(JSON.parse(env.rows.get('crashAlerts')).crashes)[0].count, 3)
})

test('a crash is still alerted when its history cannot be read or saved', async (t) => {
  const sent = mockEmails(t)
  const broken = { bind: () => broken, first: async () => { throw new Error('down') }, run: async () => { throw new Error('down') } }
  assert.equal((await send(fakeEnv({ DB: { prepare: () => broken } }), crash)).status, 202)
  assert.equal(sent.length, 1)
})

test('other websites, bots and malformed reports send nothing', async (t) => {
  const sent = mockEmails(t)
  const env = fakeEnv()
  assert.equal((await send(env, crash, { Origin: 'https://example.com' })).status, 403)
  assert.equal((await send(env, { ...crash, path: 'https://example.com' })).status, 400)
  assert.equal((await send(env, { ...crash, stack: 'x'.repeat(20000) })).status, 413)
  assert.equal((await send(env, null)).status, 400)
  assert.equal((await send(env, crash, { 'User-Agent': 'Googlebot/2.1' })).status, 202)
  assert.equal(sent.length, 0)
})

test('the same crash is repeated daily while it lasts, and a day has a maximum', () => {
  const report = normalizeCrashReport(crash)
  let result = recordCrash({}, report, day)
  assert.equal(result.due, true)
  result = recordCrash(result.state, report, day * 1.5)
  assert.equal(result.due, false)
  result = recordCrash(result.state, report, day * 2)
  assert.equal(result.due, true)
  assert.equal(result.crash.count, 3)

  let state = {}
  let alerts = 0
  for (let i = 0; i < 100; i++) {
    const next = recordCrash(state, { ...report, message: `error ${i}` }, day + i)
    state = next.state
    if (next.due) alerts++
  }
  assert.equal(alerts, 8)
  assert.ok(Object.keys(state.crashes).length <= 40)
})

test('reports leave out personal details and email text is escaped', () => {
  const view = { location: { pathname: '/booking', search: '?email=jane@example.com' }, innerWidth: 390, innerHeight: 700, devicePixelRatio: 3 }
  assert.ok(!JSON.stringify(buildCrashReport(new Error('x'), '', view)).includes('jane'))
  const report = normalizeCrashReport({ ...crash, message: '<b>bad</b> jane@example.com +1 555 123 4567' })
  assert.equal(report.message, '<b>bad</b> [email] [number]')
  const email = renderCrashEmail(report, { count: 1, first: day, last: day }, 'carsnextgen.com')
  assert.ok(email.html.includes('&lt;b&gt;'))
  assert.ok(!email.html.includes('<b>bad'))
})

test('devices are named in plain words', () => {
  assert.equal(describeDevice(iphone), 'iPhone, Safari')
  assert.equal(describeDevice('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36'), 'Android phone, Chrome')
})
