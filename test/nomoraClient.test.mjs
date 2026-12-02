import assert from 'node:assert/strict'
import test from 'node:test'
import { NomoraError, createNomoraClient } from '../server/nomoraClient.mjs'
import { NOMORA_DEFAULT_API_URL, nomoraConfigFromEnv } from '../server/nomoraConfig.mjs'

function jsonResponse(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

function clientWith(handler) {
  const calls = []
  const client = createNomoraClient({
    apiUrl: 'https://app.nomora.io/',
    slug: 'next-gen-1793294730505784028',
    apiKey: 'nmr_live_test-key',
    fetch: async (url, init = {}) => {
      calls.push({ url: String(url), init })
      return handler(String(url), init)
    },
  })
  return { client, calls }
}

test('every Nomora call carries the organization key and goes to the operator path', async () => {
  const { client, calls } = clientWith(() => jsonResponse(200, { success: true, data: [], quote: {} }))

  await client.vehicleClasses({ startDate: '2026-12-02T08:00:00.000Z', endDate: '2026-12-05T08:00:00.000Z' })
  await client.bookingConfig('Mini-Van 8 Passenger')
  await client.pricingQuote({ vehicleClass: 'Compact', startDate: '2026-12-02T10:00:00.000Z', endDate: '2026-12-05T10:00:00.000Z', pickupLocationSlug: 'next-gen-office-pick-up', returnLocationSlug: '' })
  await client.locations()

  for (const call of calls) {
    assert.equal(call.init.headers.Authorization, 'Bearer nmr_live_test-key')
    assert.match(call.url, /^https:\/\/app\.nomora\.io\/api\/public\/next-gen-1793294730505784028\//)
  }
  assert.equal(new URL(calls[0].url).searchParams.get('startDate'), '2026-12-02T08:00:00.000Z')
  assert.equal(new URL(calls[1].url).searchParams.get('vehicleClass'), 'Mini-Van 8 Passenger')
  const quoteUrl = new URL(calls[2].url)
  assert.equal(quoteUrl.pathname.split('/').at(-1), 'pricing-quote')
  assert.equal(quoteUrl.searchParams.get('pickupLocationSlug'), 'next-gen-office-pick-up')
  assert.equal(quoteUrl.searchParams.has('returnLocationSlug'), false, 'an empty slug is left out')
  assert.equal(calls[2].init.method, 'GET')
})

test('a booking is posted with its Idempotency-Key and the customer address', async () => {
  const { client, calls } = clientWith(() => jsonResponse(201, { success: true, bookingReference: 'ABCD2345' }))

  const { answer, replayed } = await client.createClassBooking({ vehicleClassSlug: 'Compact' }, { idempotencyKey: 'a1b2c3d4-e5f', clientIp: '190.112.5.9' })
  assert.equal(replayed, false)

  assert.equal(answer.bookingReference, 'ABCD2345')
  const { init, url } = calls[0]
  assert.equal(init.method, 'POST')
  assert.match(url, /\/class-booking$/)
  assert.equal(init.headers.Authorization, 'Bearer nmr_live_test-key')
  assert.equal(init.headers['Idempotency-Key'], 'a1b2c3d4-e5f')
  assert.equal(init.headers['X-Nomora-Client-IP'], '190.112.5.9')
  assert.equal(init.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(init.body), { vehicleClassSlug: 'Compact' })
})

test('a refusal becomes a NomoraError with the status, code and Retry-After', async () => {
  const cases = [
    [jsonResponse(400, { error: "These dates can't be booked online", code: 'BOOKING_RULES' }), { status: 400, code: 'BOOKING_RULES', retryAfterSeconds: null }],
    [jsonResponse(409, { error: 'A request with this Idempotency-Key is still being processed', code: 'IDEMPOTENCY_KEY_IN_PROGRESS' }, { 'Retry-After': '2' }), { status: 409, code: 'IDEMPOTENCY_KEY_IN_PROGRESS', retryAfterSeconds: 2 }],
    [jsonResponse(429, { error: 'This website has sent too many bookings for now. Please try again later.', code: 'TOO_MANY_BOOKINGS' }, { 'Retry-After': '120' }), { status: 429, code: 'TOO_MANY_BOOKINGS', retryAfterSeconds: 120 }],
    [jsonResponse(401, { error: 'Invalid or revoked API key', code: 'INVALID_API_KEY' }), { status: 401, code: 'INVALID_API_KEY', retryAfterSeconds: null }],
    [new Response('<html>Bad gateway</html>', { status: 502 }), { status: 502, code: '', retryAfterSeconds: null }],
  ]
  for (const [response, expected] of cases) {
    const { client } = clientWith(() => response)
    await assert.rejects(client.createClassBooking({}, {}), (error) => {
      assert.ok(error instanceof NomoraError)
      assert.equal(error.status, expected.status)
      assert.equal(error.code, expected.code)
      assert.equal(error.retryAfterSeconds, expected.retryAfterSeconds)
      assert.equal(error.network, false)
      return true
    })
  }
})

test('a network failure and a 200 without JSON are errors, never an empty success', async () => {
  const offline = clientWith(() => { throw new TypeError('fetch failed') })
  await assert.rejects(offline.client.pricingQuote({ vehicleClass: 'Compact' }), (error) => error instanceof NomoraError && error.network === true && error.status === 0)

  const garbled = clientWith(() => new Response('ok', { status: 200 }))
  await assert.rejects(garbled.client.createClassBooking({}, {}), (error) => error instanceof NomoraError && error.network === true)
})

test('promo validation returns a refused code as an answer and rethrows real failures', async () => {
  const notFound = clientWith(() => jsonResponse(404, { valid: false, error: 'Promo code not found' }))
  assert.deepEqual(await notFound.client.validatePromo({ code: 'NOPE', classSlug: 'Compact', subtotal: 165 }), { valid: false, error: 'Promo code not found' })

  const expired = clientWith(() => jsonResponse(400, { valid: false, error: 'This promo code has expired' }))
  assert.deepEqual(await expired.client.validatePromo({ code: 'OLD', classSlug: 'Compact', subtotal: 165 }), { valid: false, error: 'This promo code has expired' })

  const malformed = clientWith(() => jsonResponse(400, { valid: false, error: 'Invalid request data' }))
  await assert.rejects(malformed.client.validatePromo({ code: 'X', classSlug: 'Compact', subtotal: 165 }), NomoraError)

  const down = clientWith(() => jsonResponse(500, { valid: false, error: 'Failed to validate promo code' }))
  await assert.rejects(down.client.validatePromo({ code: 'X', classSlug: 'Compact', subtotal: 165 }), (error) => error.status === 500)

  const valid = clientWith(() => jsonResponse(200, { valid: true, promoCodeId: 'p1', code: 'HOTELX', discountType: 'percentage', discountValue: 10, discountAmount: 16.5, rentalOnly: true }))
  const answer = await valid.client.validatePromo({ code: 'HOTELX', classSlug: 'Compact', subtotal: 185, rentalSubtotal: 165, bookingStart: '2026-12-02T10:00:00.000Z', bookingEnd: '2026-12-05T10:00:00.000Z' })
  assert.equal(answer.valid, true)
  assert.deepEqual(JSON.parse(valid.calls[0].init.body), { code: 'HOTELX', classSlug: 'Compact', subtotal: 185, rentalSubtotal: 165, bookingStart: '2026-12-02T10:00:00.000Z', bookingEnd: '2026-12-05T10:00:00.000Z' })
})

test('the switch is on only with NOMORA_BACKEND "on" and a key', () => {
  const key = { NOMORA_API_KEY: 'nmr_live_x', NOMORA_OPERATOR_SLUG: 'next-gen-1793294730505784028' }
  assert.equal(nomoraConfigFromEnv({}).enabled, false)
  assert.equal(nomoraConfigFromEnv({ ...key }).enabled, false)
  assert.equal(nomoraConfigFromEnv({ ...key, NOMORA_BACKEND: 'off' }).enabled, false)
  assert.equal(nomoraConfigFromEnv({ NOMORA_BACKEND: 'on', NOMORA_OPERATOR_SLUG: key.NOMORA_OPERATOR_SLUG }).enabled, false, 'no key, no Nomora')
  assert.equal(nomoraConfigFromEnv({ NOMORA_BACKEND: 'on', NOMORA_API_KEY: 'nmr_live_x' }).enabled, false, 'no slug, no Nomora')
  const on = nomoraConfigFromEnv({ ...key, NOMORA_BACKEND: 'on' })
  assert.equal(on.enabled, true)
  assert.equal(on.apiUrl, NOMORA_DEFAULT_API_URL)
  assert.equal(on.cardFeeId, '')
  assert.deepEqual(on.twinCodes, {})
})

test('the card fee id and the twin codes are read from vars', () => {
  const config = nomoraConfigFromEnv({
    NOMORA_BACKEND: 'on',
    NOMORA_API_KEY: 'nmr_live_x',
    NOMORA_OPERATOR_SLUG: 'slug',
    NOMORA_API_URL: 'https://staging.nomora.io/',
    NOMORA_CARD_FEE_ID: '0B9F3A52-6C1D-4E0A-9D1B-2F6F5A7C1E11',
    NOMORA_PROMO_TWIN_CODES: '{"hotelx":"hotelx0","EMPTY":""}',
  })
  assert.equal(config.apiUrl, 'https://staging.nomora.io')
  assert.equal(config.cardFeeId, '0b9f3a52-6c1d-4e0a-9d1b-2f6f5a7c1e11')
  assert.deepEqual(config.twinCodes, { HOTELX: 'HOTELX0' })

  const broken = nomoraConfigFromEnv({ NOMORA_BACKEND: 'on', NOMORA_API_KEY: 'k', NOMORA_OPERATOR_SLUG: 's', NOMORA_CARD_FEE_ID: 'card-fee', NOMORA_PROMO_TWIN_CODES: '{}' })
  assert.equal(broken.cardFeeId, '', 'a value that is not a fee id charges no card fee')
  assert.equal(broken.cardFeeIdInvalid, true)
})

test('a keyed request never follows a redirect: any 3xx is a failure', async () => {
  const redirected = clientWith(() => new Response(null, { status: 302, headers: { Location: 'https://elsewhere.example/api/public/x/pricing-quote' } }))
  await assert.rejects(redirected.client.pricingQuote({ vehicleClass: 'Compact' }), (error) => error instanceof NomoraError && error.network === true && error.status === 302)
  await assert.rejects(redirected.client.createClassBooking({}, { idempotencyKey: 'k' }), (error) => error instanceof NomoraError && error.status === 302)
  for (const call of redirected.calls) assert.equal(call.init.redirect, 'manual')
  assert.equal(redirected.calls.length, 2, 'the Location is never requested')

  const permanent = clientWith(() => new Response(JSON.stringify({ success: true }), { status: 308 }))
  await assert.rejects(permanent.client.locations(), NomoraError)

  // What a browser-style fetch hands back for a manual redirect.
  const opaque = clientWith(() => ({ type: 'opaqueredirect', status: 0, ok: false, headers: new Headers(), json: async () => ({}) }))
  await assert.rejects(opaque.client.bookingConfig('Compact'), (error) => error instanceof NomoraError && error.network === true)
})

test('a replayed booking answer is told apart by Nomora\'s Idempotent-Replayed header', async () => {
  const replay = clientWith(() => jsonResponse(201, { success: true, bookingReference: 'ABCD2345' }, { 'Idempotent-Replayed': 'true' }))
  assert.deepEqual(await replay.client.createClassBooking({}, { idempotencyKey: 'k' }), { answer: { success: true, bookingReference: 'ABCD2345' }, replayed: true })
  const first = clientWith(() => jsonResponse(201, { success: true, bookingReference: 'ABCD2345' }))
  assert.equal((await first.client.createClassBooking({}, { idempotencyKey: 'k' })).replayed, false)
  const odd = clientWith(() => jsonResponse(201, { success: true, bookingReference: 'ABCD2345' }, { 'Idempotent-Replayed': 'false' }))
  assert.equal((await odd.client.createClassBooking({}, { idempotencyKey: 'k' })).replayed, false)
})
