import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { NOMORA_MESSAGES } from '../server/nomoraBackend.mjs'
import { resetSharedNomoraCache } from '../server/nomoraCache.mjs'
import worker from '../worker/index.mjs'

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/nomora/${name}.json`, import.meta.url), 'utf8'))
const bookingConfig = fixture('booking-config-compact')
const threeDays = fixture('pricing-quote-compact-3-days')
// The same answer once the Compact class has Nomora's $185 minimum: 165 of day
// charges, a 20 top-up inside the vehicle charge.
const threeDaysWithMinimum = {
  ...threeDays,
  quote: { ...threeDays.quote, minimumRentalCharge: 185, minimumChargeTopUp: 20, vehicleBaseCharge: 185, subtotal: 185, totalPrice: 185 },
}

const storedCars = [
  { id: 'c1', name: 'Compact', category: 'Compact', image: '/assets/fleet-compact.webp', transmission: 'Automatic', seats: 5, doors: 5, similarModels: 'Kia Picanto or similar', pricePerDay: 39, description: 'Stored description.', status: 'active', featured: true },
]

// D1 as the Worker sees it: site_data rows to read, and a log of every write.
function fakeD1() {
  const siteData = new Map([['cars', JSON.stringify(storedCars)]])
  const writes = []
  const statement = (sql, args = []) => ({
    bind: (...next) => statement(sql, next),
    async all() {
      return /FROM site_data/i.test(sql) ? { results: [...siteData].map(([key, value]) => ({ key, value })) } : { results: [] }
    },
    async first() { return null },
    async run() { writes.push({ sql, args }); return { success: true, meta: { changes: 1 } } },
  })
  return { DB: { prepare: (sql) => statement(sql), batch: async (statements) => Promise.all(statements.map((item) => item.run())) }, writes }
}

function jsonResponse(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

// Replaces global fetch for one test: Nomora is faked, every other host is
// recorded, so a test can prove Resend was or was not called.
async function withFetch(nomoraRoutes, run) {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url)
    const call = { host: url.hostname, path: url.pathname.replace(/^\/api\/public\/[^/]+\//, ''), query: Object.fromEntries(url.searchParams), method: init.method || 'GET', headers: init.headers || {}, body: typeof init.body === 'string' ? init.body : undefined }
    calls.push(call)
    if (url.hostname !== 'app.nomora.io') return jsonResponse(200, { id: 'other-host' })
    const route = nomoraRoutes[call.path]
    if (!route) return jsonResponse(404, { error: 'not mocked' })
    const result = await route(call)
    return typeof result?.status === 'number' && 'body' in result ? jsonResponse(result.status, result.body, result.headers) : jsonResponse(200, result)
  }
  resetSharedNomoraCache()
  try {
    return await run({ calls, nomoraCalls: (path) => calls.filter((call) => call.host === 'app.nomora.io' && (!path || call.path === path)) })
  } finally {
    globalThis.fetch = original
    resetSharedNomoraCache()
  }
}

const nomoraRoutes = {
  'vehicle-classes': () => ({ success: true, data: [{ slug: 'Compact', name: 'Compact', description: 'From Nomora.', image: '', seatRange: '5', minPricePerDay: 50, availableCount: 2, totalCount: 2, isAvailable: true }] }),
  'booking-config': () => bookingConfig,
  'pricing-quote': () => threeDaysWithMinimum,
  'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b0000000-0000-4000-8000-000000000001', bookingReference: 'KQ7M2XPA', kind: 'request', isInquiry: true, totalPrice: 197.95, fees: [] } }),
}

const nomoraEnv = (extra = {}) => ({
  ...fakeD1(),
  NOMORA_BACKEND: 'on',
  NOMORA_API_URL: 'https://app.nomora.io',
  NOMORA_OPERATOR_SLUG: 'next-gen-1793294730505784028',
  NOMORA_API_KEY: 'nmr_live_worker-test',
  RESEND_DRY_RUN: 'true',
  ...extra,
})

const bookingPayload = {
  booking: {
    id: 'a1b2c3d4-e5f',
    carId: 'c1',
    pickupDate: '2031-03-10',
    pickupTime: '10:00',
    returnDate: '2031-03-13',
    returnTime: '10:00',
    pickupLocation: 'NextGen Rental Office Walk-In',
    returnLocation: 'Return at our office',
    customerName: 'Jane Traveler',
    customerFirstName: 'Jane',
    customerLastName: 'Traveler',
    customerEmail: 'jane@example.com',
    customerWhatsapp: '+1 555 123 4567',
    driverAge: '34',
    passengerCount: 2,
    paymentMethod: 'Cash',
    preferredLanguage: 'English',
    // The total the form showed at review.
    totalPrice: 197.95,
  },
}

const post = (path, body, headers = {}) => new Request(`https://carsnextgen.com${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
const quoteTrip = { carId: 'c1', pickupDate: '2031-03-10', pickupTime: '10:00', returnDate: '2031-03-13', returnTime: '10:00', pickupLocation: 'NextGen Rental Office Walk-In', returnLocation: 'Return at our office', driverAge: '34', paymentMethod: 'Cash' }

test('switch off: no Nomora call, the Nomora routes are 404 and bookings still go to D1', async () => {
  for (const env of [
    { ...fakeD1(), RESEND_DRY_RUN: 'true' },
    nomoraEnv({ NOMORA_BACKEND: 'off' }),
    nomoraEnv({ NOMORA_API_KEY: '' }), // "on" without the key is off
    nomoraEnv({ NOMORA_BACKEND: 'ON ', NOMORA_OPERATOR_SLUG: '' }),
  ]) {
    await withFetch(nomoraRoutes, async ({ nomoraCalls }) => {
      const siteData = await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)).json()
      assert.equal('pricingSource' in siteData.siteData, false)
      assert.equal(siteData.siteData.cars[0].pricePerDay, 39)
      assert.equal(siteData.siteData.cars[0].description, 'Stored description.')

      assert.equal((await worker.fetch(post('/api/quote', { trip: quoteTrip }), env)).status, 404)
      assert.equal((await worker.fetch(new Request('https://carsnextgen.com/api/availability?pickup=2031-03-10&return=2031-03-13'), env)).status, 404)

      // No partners are stored, so the site's own check refuses the code.
      const referral = await worker.fetch(post('/api/referrals/validate', { code: 'HOTELX', trip: quoteTrip }), env)
      assert.equal(referral.status, 400)
      assert.equal((await referral.json()).error, 'This promo or referral code is invalid or no longer active.')

      const booked = await worker.fetch(post('/api/bookings', bookingPayload), env)
      assert.equal(booked.status, 201)
      assert.ok(env.writes.some((write) => /INSERT INTO bookings/i.test(write.sql)), 'the booking is stored in D1')
      assert.equal(nomoraCalls().length, 0)
    })
  }
})

test('switch on: site data says "nomora" and carries Nomora prices', async () => {
  await withFetch(nomoraRoutes, async ({ nomoraCalls }) => {
    const env = nomoraEnv()
    const response = await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)
    const { siteData } = await response.json()

    assert.equal(response.status, 200)
    assert.equal(siteData.pricingSource, 'nomora')
    assert.equal(siteData.cars[0].pricePerDay, 50)
    assert.equal(siteData.cars[0].description, 'From Nomora.')
    assert.equal(siteData.cars[0].image, '/assets/fleet-compact.webp')
    assert.equal(siteData.addons.find((addon) => addon.id === 'beach-chairs').pricePerDay, 5)
    assert.equal(siteData.settings.afterHoursFee, 25)
    for (const call of nomoraCalls()) assert.equal(call.headers.Authorization, 'Bearer nmr_live_worker-test')

    // A second page load is served from the cache.
    const before = nomoraCalls().length
    await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)
    assert.equal(nomoraCalls().length, before)
  })
})

test('switch on: /api/quote and /api/availability answer from Nomora', async () => {
  await withFetch(nomoraRoutes, async () => {
    const env = nomoraEnv()
    const quoted = await worker.fetch(post('/api/quote', { trip: quoteTrip }), env)
    assert.equal(quoted.status, 200)
    assert.equal(quoted.headers.get('cache-control'), 'no-store')
    const { quote } = await quoted.json()
    assert.equal(quote.pricingSource, 'nomora')
    assert.equal(quote.total, 197.95)

    assert.equal((await worker.fetch(new Request('https://carsnextgen.com/api/quote'), env)).status, 405)

    const availability = await worker.fetch(new Request('https://carsnextgen.com/api/availability?pickup=2031-03-10&return=2031-03-13'), env)
    assert.equal(availability.status, 200)
    assert.deepEqual((await availability.json()).cars, [{ id: 'c1', dailyRate: 55, soldOut: false }])
  })
})

test('switch on: availability sends the narrow window, then the customer\'s times', async () => {
  await withFetch(nomoraRoutes, async ({ nomoraCalls }) => {
    const env = nomoraEnv()
    const windows = () => nomoraCalls('vehicle-classes').map((call) => call.query).filter((query) => query.startDate)
    await worker.fetch(new Request('https://carsnextgen.com/api/availability?pickup=2031-03-10&return=2031-03-13'), env)
    assert.deepEqual(windows().at(-1), { startDate: '2031-03-10T23:59:00.000Z', endDate: '2031-03-13T00:01:00.000Z' })
    const timed = await worker.fetch(new Request('https://carsnextgen.com/api/availability?pickup=2031-03-10&return=2031-03-13&pickupTime=09:30&returnTime=16:00'), env)
    assert.equal((await timed.json()).window, 'times')
    assert.deepEqual(windows().at(-1), { startDate: '2031-03-10T09:30:00.000Z', endDate: '2031-03-13T16:00:00.000Z' })
  })
})

test('switch on: a 401 or 403 on availability is an error the vehicle step can show, not a list of bookable cars', async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const refusal of [
      { status: 403, body: { error: 'Booking website is not enabled for this operator' } },
      { status: 401, body: { error: 'Invalid or revoked API key', code: 'INVALID_API_KEY' } },
    ]) {
      await withFetch({ ...nomoraRoutes, 'vehicle-classes': () => refusal }, async () => {
        const response = await worker.fetch(new Request('https://carsnextgen.com/api/availability?pickup=2031-03-10&return=2031-03-13'), nomoraEnv())
        assert.equal(response.status, 503)
        assert.deepEqual(await response.json(), { error: NOMORA_MESSAGES.offline, code: 'NOMORA_REFUSED_ACCESS' })
      })
    }
    // A 5xx keeps the cars requestable.
    await withFetch({ ...nomoraRoutes, 'vehicle-classes': () => ({ status: 502, body: { error: 'Bad gateway' } }) }, async () => {
      const response = await worker.fetch(new Request('https://carsnextgen.com/api/availability?pickup=2031-03-10&return=2031-03-13'), nomoraEnv())
      assert.equal(response.status, 200)
      assert.deepEqual((await response.json()).cars, [{ id: 'c1', dailyRate: 55, soldOut: false }])
    })
  } finally {
    console.error = original
  }
})

test('switch on: a price that moved since review books nothing and answers 409 with the new quote', async () => {
  await withFetch(nomoraRoutes, async ({ nomoraCalls }) => {
    const env = nomoraEnv()
    const response = await worker.fetch(post('/api/bookings', { booking: { ...bookingPayload.booking, totalPrice: 176.55 } }), env)
    const body = await response.json()
    assert.equal(response.status, 409)
    assert.equal(body.error, NOMORA_MESSAGES.priceChanged)
    assert.equal(body.code, 'PRICE_CHANGED')
    assert.equal(body.quote.total, 197.95)
    assert.equal(body.quote.subtotal, 185)
    assert.ok(Array.isArray(body.quote.lineItems))
    assert.equal('booking' in body, false)
    assert.equal(nomoraCalls('class-booking').length, 0)
    assert.equal(env.writes.length, 0)
  })
})

test('switch on: a booking goes to Nomora and a copy is stored in D1 as "nomora": no Resend email', async () => {
  await withFetch(nomoraRoutes, async ({ calls, nomoraCalls }) => {
    const env = nomoraEnv({ RESEND_API_KEY: 're_test', RESEND_DRY_RUN: 'false' })
    const waiting = []
    const response = await worker.fetch(post('/api/bookings', bookingPayload, { 'CF-Connecting-IP': '190.112.5.9' }), env, { waitUntil: (task) => waiting.push(task) })
    await Promise.all(waiting)

    assert.equal(response.status, 201)
    const { booking } = await response.json()
    assert.equal(booking.id, 'KQ7M2XPA')
    assert.equal(booking.totalPrice, 197.95)
    assert.equal(booking.status, 'pending')

    const [sent] = nomoraCalls('class-booking')
    assert.equal(sent.method, 'POST')
    assert.equal(sent.headers.Authorization, 'Bearer nmr_live_worker-test')
    assert.equal(sent.headers['Idempotency-Key'], 'a1b2c3d4-e5f')
    assert.equal(sent.headers['X-Nomora-Client-IP'], '190.112.5.9')
    assert.equal(JSON.parse(sent.body).vehicleClassSlug, 'Compact')

    // The dashboard's copy: one row, under the Nomora status, which no accept
    // or email action touches. The customer's own answer still says pending.
    assert.equal(env.writes.length, 1)
    const [copy] = env.writes
    assert.match(copy.sql, /INSERT INTO bookings/i)
    assert.equal(copy.args[0], 'KQ7M2XPA')
    assert.equal(copy.args[19], 'nomora')
    const stored = JSON.parse(copy.args[23])
    assert.equal(stored.status, 'nomora')
    assert.equal(stored.customerEmail, 'jane@example.com')
    assert.equal(stored.totalPrice, 197.95)
    assert.equal(stored.nomoraUrl, 'https://app.nomora.io/bookings/b0000000-0000-4000-8000-000000000001')
    assert.deepEqual(stored.events.map((event) => event.type), ['sent_to_nomora'])
    assert.equal(calls.some((call) => /resend/i.test(call.host)), false, 'no Resend email')
  })
})

test('switch on: the customer still gets the booking when the D1 copy fails', async () => {
  await withFetch(nomoraRoutes, async () => {
    const env = nomoraEnv()
    const prepare = env.DB.prepare
    env.DB.prepare = (sql) => {
      if (/INSERT INTO bookings/i.test(sql)) throw new Error('D1 is down')
      return prepare(sql)
    }
    const errors = []
    const original = console.error
    console.error = (line) => errors.push(String(line))
    try {
      const response = await worker.fetch(post('/api/bookings', bookingPayload), env)
      assert.equal(response.status, 201)
      assert.equal((await response.json()).booking.id, 'KQ7M2XPA')
    } finally {
      console.error = original
    }
    assert.ok(errors.some((line) => line.includes('nomora_booking_copy_failed')), 'the failure is logged')
  })
})

test('switch on: the public booking list leaves the Nomora copies out', async () => {
  await withFetch(nomoraRoutes, async () => {
    const env = nomoraEnv()
    const prepare = env.DB.prepare
    env.DB.prepare = (sql) => (/FROM bookings/i.test(sql)
      ? { all: async () => ({ results: [{ id: 'KQ7M2XPA', status: 'nomora', car_id: 'c1', pickup_date: '2031-03-10', return_date: '2031-03-13', customer_name: 'Jane Traveler', customer_email: 'jane@example.com', raw_payload: '{}', created_at: '2031-01-01T00:00:00.000Z' }] }) }
      : prepare(sql))
    const response = await worker.fetch(new Request('https://carsnextgen.com/api/bookings'), env)
    assert.deepEqual((await response.json()).bookings, [])
  })
})

test('the import of Nomora bookings is for a signed-in admin on the dashboard host only', async () => {
  await withFetch(nomoraRoutes, async ({ nomoraCalls }) => {
    const body = { bookings: [{ id: 'RHNUX8QL', nomoraBookingId: 'b0000000-0000-4000-8000-000000000002', carId: 'c1', pickupDate: '2031-03-10', returnDate: '2031-03-13', pickupLocation: 'NextGen Rental Office Walk-In', customerName: 'Sam Traveler', customerEmail: 'sam@example.com', createdAt: '2026-12-02T17:06:05.281Z' }] }
    for (const host of ['carsnextgen.com', 'admin.carsnextgen.com']) {
      const env = nomoraEnv()
      const response = await worker.fetch(new Request(`https://${host}/api/admin/nomora-bookings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env)
      assert.ok([401, 403, 404].includes(response.status), `${host} answered ${response.status}`)
      assert.equal(env.writes.filter((write) => /INSERT INTO bookings/i.test(write.sql)).length, 0)
    }
    assert.equal(nomoraCalls().length, 0)
  })
})

test('switch on: a signed-in admin\'s import stores the copy in D1 and sends nothing anywhere', async () => {
  await withFetch(nomoraRoutes, async ({ calls }) => {
    const admin = { ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token', RESEND_API_KEY: 're_test', RESEND_DRY_RUN: 'false' }
    const body = { bookings: [{ id: 'RHNUX8QL', nomoraBookingId: 'b0000000-0000-4000-8000-000000000002', carId: 'c1', pickupDate: '2031-03-10', returnDate: '2031-03-13', pickupLocation: 'NextGen Rental Office Walk-In', customerName: 'Sam Traveler', customerEmail: 'sam@example.com', createdAt: '2026-12-02T17:06:05.281Z', totalPrice: 913.78 }] }
    const send = (env) => worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/nomora-bookings', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin-token' }, body: JSON.stringify(body) }), env, { waitUntil: () => { throw new Error('An import alerts no phone.') } })

    const env = nomoraEnv(admin)
    const response = await send(env)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { stored: ['RHNUX8QL'], skipped: [] })
    assert.equal(env.writes.length, 1)
    const [copy] = env.writes
    assert.match(copy.sql, /INSERT INTO bookings/i)
    assert.equal(copy.args[0], 'RHNUX8QL')
    assert.equal(copy.args[19], 'nomora')
    const stored = JSON.parse(copy.args[23])
    assert.equal(stored.nomoraUrl, 'https://app.nomora.io/bookings/b0000000-0000-4000-8000-000000000002')
    assert.equal(stored.createdAt, '2026-12-02T17:06:05.281Z')
    assert.deepEqual(stored.events.map((event) => event.type), ['sent_to_nomora', 'copied_from_nomora'])
    assert.equal(calls.length, 0, 'no call to Nomora, Resend or anything else')

    // Off: bookings live in D1 alone, so there is nothing to import.
    const off = nomoraEnv({ ...admin, NOMORA_BACKEND: 'off' })
    assert.equal((await send(off)).status, 409)
    assert.equal(off.writes.length, 0)
  })
})

test('switch on: a booking Nomora did not confirm is an error with a clear message', async () => {
  const cases = [
    [() => ({ status: 500, body: { error: 'Failed to create booking' } }), 502, NOMORA_MESSAGES.notSent, 'NOMORA_UNAVAILABLE'],
    [() => { throw new TypeError('fetch failed') }, 502, NOMORA_MESSAGES.notSent, 'NOMORA_UNAVAILABLE'],
    [() => ({ status: 400, body: { error: "These dates can't be booked online", code: 'BOOKING_RULES' } }), 400, NOMORA_MESSAGES.bookingRules, 'BOOKING_RULES'],
    [() => ({ status: 429, headers: { 'Retry-After': '90' }, body: { error: 'Too many', code: 'TOO_MANY_BOOKINGS' } }), 429, NOMORA_MESSAGES.tooMany, 'TOO_MANY_BOOKINGS'],
  ]
  const original = console.error
  console.error = () => {}
  try {
    for (const [route, status, message, code] of cases) {
      await withFetch({ ...nomoraRoutes, 'class-booking': route }, async () => {
        const env = nomoraEnv()
        const response = await worker.fetch(post('/api/bookings', bookingPayload), env)
        const body = await response.json()
        assert.equal(response.status, status)
        assert.deepEqual(body, { error: message, code })
        assert.equal('booking' in body, false)
        if (status === 429) assert.equal(response.headers.get('retry-after'), '90')
        assert.equal(env.writes.length, 0)
      })
    }
  } finally {
    console.error = original
  }
})

test('switch on: Nomora\'s STALE_PRICING refusal reaches the form as 409 PRICE_CHANGED with the new quote', async () => {
  let rate = 55
  // Nomora's $185 minimum tops up the 165 at 55 a day; 210 at 70 needs none.
  const pricing = () => {
    const topUp = Math.max(0, 185 - rate * 3)
    const charge = rate * 3 + topUp
    return { ...threeDays, quote: { ...threeDays.quote, minimumRentalCharge: 185, ...(topUp > 0 ? { minimumChargeTopUp: topUp } : {}), vehicleBaseCharge: charge, subtotal: charge, totalPrice: charge, perUnitBreakdown: threeDays.quote.perUnitBreakdown.map((entry) => ({ ...entry, effectiveRate: rate })) } }
  }
  const routes = {
    ...nomoraRoutes,
    'pricing-quote': () => pricing(),
    'class-booking': () => {
      rate = 70
      return { status: 409, body: { error: 'The booking price changed. Please review the updated total and try again.', code: 'STALE_PRICING', totalPrice: 224.7 } }
    },
  }
  const original = console.error
  console.error = () => {}
  try {
    await withFetch(routes, async ({ nomoraCalls }) => {
      const env = nomoraEnv()
      const response = await worker.fetch(post('/api/bookings', bookingPayload), env)
      const body = await response.json()
      assert.equal(response.status, 409)
      assert.deepEqual([body.error, body.code], [NOMORA_MESSAGES.priceChanged, 'PRICE_CHANGED'])
      assert.equal(body.quote.total, 224.7)
      assert.equal('booking' in body, false)
      const [sent] = nomoraCalls('class-booking')
      assert.equal(JSON.parse(sent.body).expectedTotal, 197.95, 'the approved total goes to Nomora')
      assert.equal(env.writes.length, 0)
    })
  } finally {
    console.error = original
  }
})

test('switch on: the dashboard still reads and edits the stored catalogue', async () => {
  await withFetch(nomoraRoutes, async ({ nomoraCalls }) => {
    const env = nomoraEnv()
    const bookings = await worker.fetch(new Request('https://carsnextgen.com/api/bookings'), env)
    assert.equal(bookings.status, 200)
    assert.deepEqual(await bookings.json(), { bookings: [] })
    assert.equal(nomoraCalls().length, 0, 'the booking list stays on D1')
  })
})
