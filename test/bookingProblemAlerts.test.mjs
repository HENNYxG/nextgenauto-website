import assert from 'node:assert/strict'
import test from 'node:test'
import worker from '../worker/index.mjs'
import { normalizeBookingProblem, renderBookingProblemEmail } from '../server/bookingProblemAlerts.mjs'
import { buildBookingProblemReport, shouldReportBookingProblem } from '../src/lib/bookingProblemReport.js'

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const view = { location: { pathname: '/booking' }, innerWidth: 402, innerHeight: 700 }
const problem = {
  stage: 'send', message: 'We could not send this request online.', code: 'REFUSED', status: 409, requestId: 'abc-123',
  trip: { vehicle: 'Mini-Van 8 Passenger', pickup: '2027-01-01 13:00', ret: '2027-01-10 12:30', pickupLocation: 'Airport', returnLocation: 'Office', total: '$2,477.05' },
  customer: { name: 'Jane <b>Doe</b>', email: 'jane@example.com', phone: '+14165550147' },
}
const report = buildBookingProblemReport(problem, view)

function fakeEnv() {
  const rows = new Map()
  const statement = (sql, args = []) => ({
    bind: (...next) => statement(sql, next),
    async first() { return rows.has(args[0]) ? { value: rows.get(args[0]) } : null },
    async all() { return { results: [] } },
    async run() { rows.set(args[0], args[1]); return { success: true } },
  })
  return { ENVIRONMENT: 'production', RESEND_API_KEY: 'test', ALLOWED_ORIGINS: 'https://carsnextgen.com', RESEND_TEMPLATE_MODE: 'hosted', DB: { prepare: (sql) => statement(sql) }, rows }
}
const send = (env, body, headers = {}) => worker.fetch(new Request('https://carsnextgen.com/api/booking-problem', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://carsnextgen.com', 'User-Agent': iphone, ...headers },
  body: JSON.stringify(body),
}), env)
function mockEmails(t) {
  const sent = []
  const logs = []
  t.mock.method(console, 'error', (...args) => logs.push(JSON.stringify(args)))
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://api.resend.com/emails')
    sent.push(JSON.parse(init.body))
    return Response.json({ id: 'email-1' })
  })
  return { sent, logs }
}

test('each failed request emails the team once, with what they need to call back', async (t) => {
  const { sent, logs } = mockEmails(t)
  const env = fakeEnv()
  assert.equal((await send(env, report)).status, 202)
  assert.equal((await send(env, report)).status, 202)
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0].to, ['reservations@carsnextgen.com'])
  assert.equal(sent[0].subject, 'Booking request failed: Mini-Van 8 Passenger')
  for (const text of ['+14165550147', 'jane@example.com', '2027-01-01 13:00', 'iPhone, Safari', 'REFUSED']) assert.ok(sent[0].text.includes(text), text)
  assert.ok(!sent[0].html.includes('<b>Doe'))
  await send(env, { ...report, requestId: 'def-456' })
  assert.equal(sent.length, 2)
  // Contact details go into the email only, not the logs or the saved history.
  assert.ok(![...logs, ...env.rows.values()].join('').match(/jane|4165550147/))
})

test('a day has a maximum', async (t) => {
  const { sent } = mockEmails(t)
  const env = fakeEnv()
  for (let i = 0; i < 30; i++) await send(env, { ...report, requestId: `r-${i}` })
  assert.equal(sent.length, 20)
})

test('other websites, bots and malformed reports send nothing', async (t) => {
  const { sent } = mockEmails(t)
  const env = fakeEnv()
  assert.equal((await send(env, report, { Origin: 'https://example.com' })).status, 403)
  assert.equal((await send(env, { ...report, stage: 'other' })).status, 400)
  assert.equal((await send(env, null)).status, 400)
  assert.equal((await send(env, { ...report, message: 'x'.repeat(7000) })).status, 413)
  assert.equal((await send(env, report, { 'User-Agent': 'Googlebot/2.1' })).status, 202)
  assert.equal(sent.length, 0)
})

test('contact details are only passed on once the customer tapped Send', () => {
  const early = buildBookingProblemReport({ ...problem, stage: 'price' }, view)
  assert.equal(early.customer, undefined)
  assert.equal(normalizeBookingProblem({ ...report, stage: 'price' }).customer.email, '')
})

test('things the customer can fix are not reported', () => {
  for (const code of ['PRICE_CHANGED', 'DISCOUNT_CHANGED', 'PROMO_INVALID']) assert.equal(shouldReportBookingProblem({ code }), false)
  for (const code of ['CONNECTION_LOST', 'REFUSED', '', undefined]) assert.equal(shouldReportBookingProblem({ code }), true)
})

test('after a dropped connection the email says the request may have arrived', () => {
  const email = renderBookingProblemEmail(normalizeBookingProblem({ ...report, code: 'CONNECTION_LOST' }, iphone), 0, 'carsnextgen.com')
  assert.match(email.text, /may still have arrived/)
})
