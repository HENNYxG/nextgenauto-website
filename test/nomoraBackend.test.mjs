import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { NOMORA_MESSAGES, createNomoraBackend } from '../server/nomoraBackend.mjs'
import { createNomoraCache } from '../server/nomoraCache.mjs'
import { createNomoraClient } from '../server/nomoraClient.mjs'
import { NOMORA_BOOKING_FIELDS, findNomoraItem, nomoraConfigFromEnv } from '../server/nomoraConfig.mjs'
import { normalizeSiteData, sanitizeSiteData } from '../server/siteDataCore.mjs'

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/nomora/${name}.json`, import.meta.url), 'utf8'))
const bookingConfig = fixture('booking-config-compact')
const equipment = bookingConfig.data.equipment
const threeDays = fixture('pricing-quote-compact-3-days')
const itemId = (name) => findNomoraItem(equipment, name).id

const cardFee = {
  feeId: '0b9f3a52-6c1d-4e0a-9d1b-2f6f5a7c1e11',
  description: 'Card fee (3.5%)',
  calculation: 'percentage',
  rate: 3.5,
  appliesTo: ['rent', 'addons', 'insurance', 'location', 'charges'],
  fixedAmount: null,
  onlinePaymentOnly: false,
}

// vehicle-classes answers 403 in production until cutover, so this answer is
// built from the route's source: one entry per class that has cars.
const vehicleClasses = [
  { slug: 'Compact', name: 'Compact', description: 'Small, easy to park, light on fuel.', image: 'https://files.nomora.io/compact.webp', seatRange: '5', features: [], category: 'automobiliai', minPricePerDay: 50, availableCount: 3, totalCount: 3, isAvailable: true, minRentalDays: 1, displayOrder: 1 },
  { slug: 'Mid-Size', name: 'Mid-Size', description: '', image: '', seatRange: '5-7', features: [], category: 'automobiliai', minPricePerDay: 60, availableCount: 2, totalCount: 2, isAvailable: true, minRentalDays: 1, displayOrder: 2 },
]

function storedSiteData() {
  return normalizeSiteData({
    cars: [
      { id: 'c1', name: 'Compact', category: 'Compact', image: '/assets/fleet-compact.webp', transmission: 'Automatic', seats: 4, doors: 5, similarModels: 'Kia Picanto or similar', pricePerDay: 39, description: 'Stored description.', status: 'active', featured: true, soldOut: true, soldOutRanges: [{ startDate: '2026-12-01', endDate: '2026-12-31' }], dynamicPricing: [{ startDate: '2026-12-01', endDate: '2026-12-09', pricePerDay: 55 }] },
      { id: 'c2', name: 'Mid-Size', category: 'Mid-Size', image: '/assets/fleet-mid-size.webp', transmission: 'Automatic', seats: 5, doors: 5, similarModels: 'Kia Rio or similar', pricePerDay: 55, description: 'Stored mid-size description.', status: 'active', featured: true },
      { id: 'c3', name: 'Full-Size', category: 'Full-Size', image: '/assets/fleet-full-size.webp', transmission: 'Automatic', seats: 5, doors: 5, similarModels: 'Hyundai Sonata or similar', pricePerDay: 69, description: 'Stored full-size description.', status: 'active', featured: false },
      { id: 'c9', name: 'Retired', pricePerDay: 10, status: 'inactive' },
    ],
    addons: [
      { id: 'child-seat', name: 'Child Seat', description: 'Stored child seat text.', pricePerDay: 9, icon: 'Baby' },
      { id: 'a1788481865272', serviceType: 'luggage-transfer', name: 'Luggage Transfer', description: 'Stored luggage text.', pricePerDay: 99, roundTripPrice: 150, roundTripEnabled: true, icon: 'Package' },
    ],
    blocks: [{ id: 'b1', carId: 'c1', startDate: '2026-12-01', endDate: '2026-12-05' }],
    partners: [
      { id: 'p-hotelx', name: 'Hotel X', code: 'HOTELX', enabled: true, discountEnabled: true, discountType: 'percent', discountValue: 10, commissionPercent: 5, discountBlackouts: [{ startDate: '2026-12-20', endDate: '2027-01-05' }] },
    ],
    settings: {
      phone: '+297 7428545',
      hours: 'Mon-Sun · 8:00 AM - 5:00 PM',
      policies: 'Stored policies.',
      minimumRentalCharge: 185,
      afterHoursFee: 99,
      hotelDeliveryIncluded: true,
      hotelDeliveryFee: 99,
      hotelCollectionIncluded: false,
      hotelCollectionFee: 99,
      hotelServiceSeasons: [{ id: 'high', startDate: '2026-12-10', endDate: '2027-01-10', deliveryFee: 99, collectionFee: 99, enabled: true }],
    },
  })
}

function jsonResponse(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

// A fake Nomora: routes by the last path segments, records every call.
function fakeNomora(overrides = {}) {
  const calls = []
  const routes = {
    'vehicle-classes': () => ({ success: true, data: vehicleClasses }),
    'booking-config': () => bookingConfig,
    'pricing-quote': () => ({ ...threeDays, optionalFees: [cardFee] }),
    'promo/validate': () => ({ valid: true, promoCodeId: '11111111-1111-4111-8111-111111111111', code: 'HOTELX', discountType: 'percentage', discountValue: 10, discountAmount: 16.5, rentalOnly: true }),
    // The answer of the route as deployed today: no totalPrice, no fees.
    'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b0000000-0000-4000-8000-000000000001', bookingReference: 'KQ7M2XPA', kind: 'request', isInquiry: true } }),
    ...overrides,
  }
  const fetch = async (url, init = {}) => {
    const parsed = new URL(url)
    const path = parsed.pathname.replace(/^\/api\/public\/[^/]+\//, '')
    const call = { path, method: init.method || 'GET', query: Object.fromEntries(parsed.searchParams), headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : undefined }
    calls.push(call)
    if (!routes[path]) return jsonResponse(404, { error: 'not mocked' })
    const result = await routes[path](call, calls.filter((entry) => entry.path === path).length)
    if (result && typeof result.status === 'number' && 'body' in result) return jsonResponse(result.status, result.body, result.headers)
    return jsonResponse(200, result)
  }
  return { fetch, calls, count: (path) => calls.filter((call) => call.path === path).length }
}

function backendWith({ nomora = fakeNomora(), env = {}, siteData = storedSiteData(), clock = { at: Date.parse('2026-11-30T12:00:00.000Z') }, analytics = null } = {}) {
  const config = nomoraConfigFromEnv({ NOMORA_BACKEND: 'on', NOMORA_API_KEY: 'nmr_live_test', NOMORA_OPERATOR_SLUG: 'next-gen-test', ...env })
  const sleeps = []
  const backend = createNomoraBackend({
    config,
    client: createNomoraClient({ apiUrl: config.apiUrl, slug: config.slug, apiKey: config.apiKey, fetch: nomora.fetch }),
    cache: createNomoraCache({ now: () => clock.at }),
    getSiteData: async () => siteData,
    analytics,
    now: () => new Date(clock.at),
    sleep: async (ms) => { sleeps.push(ms) },
    uuid: () => 'generated-request-id',
  })
  return { backend, nomora, clock, sleeps, siteData }
}

const trip = {
  carId: 'c1',
  pickupDate: '2026-12-02',
  pickupTime: '10:00',
  returnDate: '2026-12-05',
  returnTime: '10:00',
  pickupLocation: 'NextGen Rental Office Walk-In',
  returnLocation: 'Return at our office',
  driverAge: '30',
  paymentMethod: 'Cash',
  addons: [],
  addonQuantities: {},
  luggageTransferPickup: false,
  luggageTransferReturn: false,
  referralCode: '',
}

const bookingInput = {
  id: 'a1b2c3d4-e5f',
  carId: 'c1',
  vehicleName: 'Compact',
  vehicleCategory: 'Compact',
  pickupDate: '2026-12-02',
  pickupTime: '10:00',
  returnDate: '2026-12-05',
  returnTime: '10:00',
  pickupLocation: 'Aruba Airport (AUA) (Shuttle)',
  returnLocation: 'Office → Airport Shuttle',
  addons: [],
  addonQuantities: {},
  luggageTransferPickup: false,
  luggageTransferReturn: false,
  customerName: 'Jane Traveler',
  customerFirstName: 'Jane',
  customerLastName: 'Traveler',
  customerEmail: 'jane@example.com',
  customerWhatsapp: '+1 555 123 4567',
  driverAge: '34',
  flightArrivalDate: '2026-12-02',
  flightArrivalTime: '09:15',
  flightNumber: 'AA 1021',
  airline: 'American Airlines',
  passengerCount: 2,
  luggageCount: 3,
  paymentMethod: 'Cash',
  preferredLanguage: 'English',
  notes: 'We travel with a toddler.',
  // The total the customer approved at review. The Worker checks it against
  // its own price; every other figure the browser computed is ignored.
  totalPrice: 197.95,
  subtotalPrice: 1,
  estimatedTax: 0,
  pricingLineItems: [{ type: 'vehicle_days', label: 'Vehicle rental (3 days × $1)', total: 1 }],
  attribution: { last_touch: { source: 'google', medium: 'cpc', campaign: 'winter-2026' } },
}

// ── Catalogue ────────────────────────────────────────────────────────────

// A quote whose days carry the class's base daily rate.
const quoteWithBaseRate = (baseRate) => ({
  ...threeDays,
  quote: { ...threeDays.quote, perUnitBreakdown: threeDays.quote.perUnitBreakdown.map((entry) => ({ ...entry, baseRate, effectiveRate: baseRate * 1.35 })) },
})
const baseRates = { Compact: 50, 'Mid-Size': 59.5 }

test('site data: Nomora cars, add-ons and service prices are laid over the stored content', async () => {
  // minPricePerDay is the cheapest long-rental tier; the cards show the
  // regular one-day price, the quote's base rate.
  const { backend, siteData, nomora } = backendWith({ nomora: fakeNomora({
    'vehicle-classes': () => ({ success: true, data: vehicleClasses.map((entry) => ({ ...entry, minPricePerDay: 25 })) }),
    'pricing-quote': (call) => quoteWithBaseRate(baseRates[call.query.vehicleClass]),
  }) })
  const overlaid = await backend.publicSiteData(sanitizeSiteData(siteData), siteData)

  assert.equal(overlaid.pricingSource, 'nomora')
  const compact = overlaid.cars.find((car) => car.id === 'c1')
  assert.equal(compact.name, 'Compact')
  assert.equal(compact.description, 'Small, easy to park, light on fuel.')
  assert.equal(compact.image, 'https://files.nomora.io/compact.webp')
  assert.equal(compact.seats, 5)
  assert.equal(compact.pricePerDay, 50)
  // Fields Nomora lacks stay as stored.
  assert.equal(compact.transmission, 'Automatic')
  assert.equal(compact.doors, 5)
  assert.equal(compact.similarModels, 'Kia Picanto or similar')
  assert.equal(compact.category, 'Compact')
  assert.equal(compact.featured, true)
  // Stored sold-out switches and date prices no longer apply.
  assert.equal(compact.soldOut, false)
  assert.deepEqual(compact.soldOutRanges, [])
  assert.deepEqual(compact.dynamicPricing, [])
  assert.equal(compact.under25FeePerDay, 18)

  const midSize = overlaid.cars.find((car) => car.id === 'c2')
  assert.equal(midSize.description, 'Stored mid-size description.', 'an empty Nomora text keeps the stored one')
  assert.equal(midSize.image, '/assets/fleet-mid-size.webp', 'no Nomora image keeps the stored one')
  assert.equal(midSize.seats, '5-7')
  assert.equal(midSize.pricePerDay, 60, 'a base rate with cents is shown in whole dollars, as Nomora bills it')

  // A class Nomora does not list (no cars yet) stays, with its stored content.
  const fullSize = overlaid.cars.find((car) => car.id === 'c3')
  assert.equal(fullSize.pricePerDay, 69)
  assert.equal(fullSize.description, 'Stored full-size description.')
  assert.equal(overlaid.cars.some((car) => car.id === 'c9'), false, 'inactive cars stay hidden')

  assert.deepEqual(overlaid.addons.map((addon) => [addon.id, addon.name, addon.pricePerDay, addon.billingType, addon.quantity]), [
    ['child-seat', 'Child Seat (Subject To Availability)', 5, 'daily', true],
    ['additional-driver', 'Additional Driver', 0, 'one-time', false],
    ['beach-cooler', 'Beach Cooler', 5, 'daily', true],
    ['beach-chairs', 'Beach Chairs', 5, 'daily', true],
    ['beach-package', 'Beach Package', 10, 'daily', false],
    ['a1788481865272', 'Luggage Transfer', 20, 'per-service', false],
  ])
  const luggage = overlaid.addons.at(-1)
  assert.equal(luggage.serviceType, 'luggage-transfer')
  assert.equal(luggage.roundTripPrice, 35)
  assert.equal(luggage.roundTripEnabled, true)
  assert.equal(overlaid.addons.some((addon) => /Under 25|After Hours|Minimum|Late Fee|NO SHOW/.test(addon.name)), false, 'staff-only items are not offered')

  // Settings text stays; the prices the labels quote are Nomora's.
  assert.equal(overlaid.settings.phone, '+297 7428545')
  assert.equal(overlaid.settings.policies, 'Stored policies.')
  assert.equal(overlaid.settings.minimumRentalCharge, 185)
  assert.equal(overlaid.settings.afterHoursFee, 25)
  assert.equal(overlaid.settings.hotelDeliveryFee, 20)
  assert.equal(overlaid.settings.hotelCollectionFee, 20)
  assert.equal(overlaid.settings.hotelDeliveryIncluded, true)
  assert.equal(overlaid.settings.hotelCollectionIncluded, false)
  assert.deepEqual(overlaid.settings.hotelServiceSeasons, [{ id: 'high', startDate: '2026-12-10', endDate: '2027-01-10', deliveryFee: 25, collectionFee: 25, enabled: true }])
  assert.deepEqual(overlaid.blocks, [])
  assert.equal('partners' in overlaid, false)

  assert.equal(nomora.count('vehicle-classes'), 1)
  assert.equal(nomora.count('booking-config'), 1)
  assert.equal(nomora.calls.find((call) => call.path === 'booking-config').query.vehicleClass, 'Compact')
})

test('site data: a class whose base rate cannot be read keeps its stored price, never the long-rental tier', async () => {
  const { backend, siteData, nomora } = backendWith({ nomora: fakeNomora({
    'vehicle-classes': () => ({ success: true, data: vehicleClasses.map((entry) => ({ ...entry, minPricePerDay: 25 })) }),
    'pricing-quote': (call) => (call.query.vehicleClass === 'Compact' ? quoteWithBaseRate(50) : { status: 500, body: { error: 'down' } }),
  }) })
  const overlaid = await backend.publicSiteData(sanitizeSiteData(siteData), siteData)
  assert.equal(overlaid.cars.find((car) => car.id === 'c1').pricePerDay, 50)
  const storedMidSize = siteData.cars.find((car) => car.id === 'c2').pricePerDay
  assert.equal(overlaid.cars.find((car) => car.id === 'c2').pricePerDay, storedMidSize)
  // The quote asks for the class's minimum rental, 30 days ahead.
  const compactQuote = nomora.calls.find((call) => call.path === 'pricing-quote' && call.query.vehicleClass === 'Compact')
  assert.equal(compactQuote.query.startDate, '2026-12-30T10:00:00.000Z')
  assert.equal(compactQuote.query.endDate, '2026-12-31T10:00:00.000Z')
})

test('site data: Nomora reads are cached for a few minutes, then refreshed', async () => {
  const { backend, siteData, nomora, clock } = backendWith()
  const publicData = sanitizeSiteData(siteData)
  await backend.publicSiteData(publicData, siteData)
  await backend.publicSiteData(publicData, siteData)
  clock.at += 4 * 60 * 1000
  await backend.publicSiteData(publicData, siteData)
  assert.equal(nomora.count('vehicle-classes'), 1)
  assert.equal(nomora.count('booking-config'), 1)

  clock.at += 2 * 60 * 1000
  await backend.publicSiteData(publicData, siteData)
  assert.equal(nomora.count('vehicle-classes'), 2)
  assert.equal(nomora.count('booking-config'), 2)
})

test('site data: the last good copy is served while Nomora is down', async () => {
  let down = false
  const nomora = fakeNomora({
    'vehicle-classes': () => down ? { status: 503, body: { error: 'down' } } : { success: true, data: vehicleClasses },
    'booking-config': () => down ? { status: 503, body: { error: 'down' } } : bookingConfig,
  })
  const { backend, siteData, clock } = backendWith({ nomora })
  const publicData = sanitizeSiteData(siteData)
  await backend.publicSiteData(publicData, siteData)

  down = true
  clock.at += 30 * 60 * 1000
  const stale = await backend.publicSiteData(publicData, siteData)
  assert.equal(stale.cars.find((car) => car.id === 'c1').pricePerDay, 50)
  assert.equal(stale.addons.length, 6)
  assert.equal(stale.pricingSource, 'nomora')
})

test('site data: with Nomora down and nothing cached, the stored catalogue is served', async () => {
  const nomora = fakeNomora({
    'vehicle-classes': () => ({ status: 502, body: { error: 'Bad gateway' } }),
    'booking-config': () => { throw new TypeError('fetch failed') },
  })
  const { backend, siteData } = backendWith({ nomora })
  const overlaid = await backend.publicSiteData(sanitizeSiteData(siteData), siteData)
  assert.equal(overlaid.pricingSource, 'nomora')
  assert.equal(overlaid.cars.find((car) => car.id === 'c1').pricePerDay, 39)
  assert.equal(overlaid.addons.find((addon) => addon.id === 'child-seat').pricePerDay, 9)
  assert.equal(overlaid.settings.afterHoursFee, 99)
})

test('site data: a 401 or 403 is a configuration fault, and no old Nomora copy covers it', async () => {
  let refused = false
  const nomora = fakeNomora({
    'vehicle-classes': () => refused ? { status: 403, body: { error: 'Booking website is not enabled for this operator' } } : { success: true, data: vehicleClasses },
    'booking-config': () => refused ? { status: 401, body: { error: 'Invalid or revoked API key', code: 'INVALID_API_KEY' } } : bookingConfig,
  })
  const { backend, siteData, clock } = backendWith({ nomora })
  const publicData = sanitizeSiteData(siteData)
  assert.equal((await backend.publicSiteData(publicData, siteData)).cars.find((car) => car.id === 'c1').pricePerDay, 50)

  refused = true
  clock.at += 30 * 60 * 1000
  const logged = []
  const original = console.error
  console.error = (line) => logged.push(JSON.parse(line))
  let answer
  try {
    answer = await backend.publicSiteData(publicData, siteData)
  } finally {
    console.error = original
  }
  // The page still renders, from the stored content, and the fault is logged.
  assert.equal(answer.pricingSource, 'nomora')
  assert.equal(answer.cars.find((car) => car.id === 'c1').pricePerDay, 39)
  assert.equal(answer.addons.find((addon) => addon.id === 'child-seat').pricePerDay, 9)
  assert.deepEqual(logged.map((entry) => [entry.message, entry.part, entry.status]).sort(), [
    ['nomora_catalogue_refused', 'booking-config', 401],
    ['nomora_catalogue_refused', 'vehicle-classes', 403],
  ])
})

// ── Vehicle step ─────────────────────────────────────────────────────────

test('availability: before the times are known, free units are checked for the narrowest window', async () => {
  const nomora = fakeNomora({
    'vehicle-classes': () => ({ success: true, data: [{ ...vehicleClasses[0], availableCount: 0, isAvailable: false }, vehicleClasses[1]] }),
    'pricing-quote': (call) => call.query.vehicleClass === 'Full-Size' ? { status: 500, body: { error: 'Failed to calculate pricing quote' } } : threeDays,
  })
  const { backend } = backendWith({ nomora })

  const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })

  assert.equal(answer.window, 'dates')
  assert.deepEqual(answer.cars, [
    { id: 'c1', dailyRate: 55, soldOut: true }, // the class has cars, none free
    { id: 'c2', dailyRate: 55, soldOut: false }, // 2 of 2 free: not scarce
    { id: 'c3', dailyRate: null, soldOut: false }, // not listed by Nomora: requestable
  ])
  assert.equal(nomora.count('vehicle-classes'), 1)
  assert.equal(nomora.count('pricing-quote'), 3)
  // Pickup last thing on the pickup date, return first thing on the return
  // date: sold out here means no time of day could work.
  const classesCall = nomora.calls.find((call) => call.path === 'vehicle-classes')
  assert.deepEqual(classesCall.query, { startDate: '2026-12-02T23:59:00.000Z', endDate: '2026-12-05T00:01:00.000Z' })
  assert.equal(classesCall.headers.Authorization, 'Bearer nmr_live_test')
  // The day rate is asked per date pair, at a neutral time.
  const rateCall = nomora.calls.find((call) => call.path === 'pricing-quote')
  assert.equal(rateCall.query.startDate, '2026-12-02T10:00:00.000Z')
  assert.equal(rateCall.query.endDate, '2026-12-05T10:00:00.000Z')

  await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
  assert.equal(nomora.count('vehicle-classes'), 1, 'the same dates are served from the cache')
  assert.equal(nomora.count('pricing-quote'), 4, 'only the class whose quote failed is asked again')
  await backend.availability({ pickup: '2026-12-03', ret: '2026-12-05' })
  assert.equal(nomora.count('vehicle-classes'), 2)
})

test('availability: once both times are known they are sent, and a change of either asks again', async () => {
  const { backend, nomora } = backendWith()
  const classesCalls = () => nomora.calls.filter((call) => call.path === 'vehicle-classes').map((call) => call.query)

  const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '09:00', returnTime: '16:30' })
  assert.equal(answer.window, 'times')
  assert.deepEqual(classesCalls().at(-1), { startDate: '2026-12-02T09:00:00.000Z', endDate: '2026-12-05T16:30:00.000Z' })

  await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '09:00', returnTime: '16:30' })
  assert.equal(classesCalls().length, 1, 'the same times are served from the cache')
  await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '09:00', returnTime: '18:00' })
  await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '11:00', returnTime: '18:00' })
  assert.equal(classesCalls().length, 3)
  assert.deepEqual(classesCalls().at(-1), { startDate: '2026-12-02T11:00:00.000Z', endDate: '2026-12-05T18:00:00.000Z' })
  // Day rates belong to the date pair: one quote per class, whatever the times.
  assert.equal(nomora.count('pricing-quote'), 3)

  // One time alone is not "both known": the narrow window is used.
  await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '09:00' })
  assert.deepEqual(classesCalls().at(-1), { startDate: '2026-12-02T23:59:00.000Z', endDate: '2026-12-05T00:01:00.000Z' })
})

test('availability: a 401 or 403 from vehicle-classes is an error, and no car is offered', async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const refusal of [
      { status: 403, body: { error: 'Booking website is not enabled for this operator' } },
      { status: 401, body: { error: 'Invalid or revoked API key', code: 'INVALID_API_KEY' } },
      { status: 403, body: { error: 'This API key does not have the availability:read scope', code: 'API_KEY_SCOPE_MISSING' } },
    ]) {
      const { backend } = backendWith({ nomora: fakeNomora({ 'vehicle-classes': () => refusal }) })
      await assert.rejects(backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' }), (error) => {
        assert.deepEqual([error.statusCode, error.expose, error.publicCode, error.message], [503, true, 'NOMORA_REFUSED_ACCESS', NOMORA_MESSAGES.offline])
        return true
      })
    }

    // A refusal is not covered by an earlier good answer either.
    let refused = false
    const nomora = fakeNomora({ 'vehicle-classes': () => refused ? { status: 403, body: { error: 'Booking website is not enabled for this operator' } } : { success: true, data: vehicleClasses } })
    const { backend, clock } = backendWith({ nomora })
    await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
    refused = true
    clock.at += 5 * 60 * 1000
    await assert.rejects(backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' }), (error) => error.statusCode === 503)
  } finally {
    console.error = original
  }
})

test('availability: a network failure or 5xx serves the last good answer, else every car stays requestable', async () => {
  const original = [console.error, console.warn]
  console.error = () => {}
  console.warn = () => {}
  try {
    for (const failure of [() => ({ status: 503, body: { error: 'down' } }), () => { throw new TypeError('fetch failed') }]) {
      const { backend } = backendWith({ nomora: fakeNomora({ 'vehicle-classes': failure }) })
      const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
      assert.deepEqual(answer.cars.map((car) => car.soldOut), [false, false, false])
      assert.equal(answer.cars[0].dailyRate, 55)
    }

    // With a good answer on record, that one stands in while Nomora is down.
    let down = false
    const nomora = fakeNomora({
      'vehicle-classes': () => down ? { status: 500, body: { error: 'down' } } : { success: true, data: [{ ...vehicleClasses[0], availableCount: 0, isAvailable: false }] },
    })
    const { backend, clock } = backendWith({ nomora })
    await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
    down = true
    clock.at += 5 * 60 * 1000
    const stale = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
    assert.equal(stale.cars[0].soldOut, true)

    // Nothing at all from Nomora, prices included: an error, not a guess.
    const dark = backendWith({ nomora: fakeNomora({ 'vehicle-classes': () => ({ status: 500, body: {} }), 'pricing-quote': () => ({ status: 500, body: {} }) }) })
    await assert.rejects(dark.backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' }), (error) => error.statusCode === 502 && error.message === NOMORA_MESSAGES.unavailable)
  } finally {
    [console.error, console.warn] = original
  }
})

test('availability: a refused price read is the same error as a refused vehicle-classes read', async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const refusal of [
      { status: 401, body: { error: 'Invalid or revoked API key', code: 'INVALID_API_KEY' } },
      { status: 403, body: { error: 'Guest booking is not enabled for this operator' } },
      { status: 404, body: { error: 'Operator not found' } },
    ]) {
      // One class refused is enough: the fault is the configuration's.
      const { backend } = backendWith({ nomora: fakeNomora({ 'pricing-quote': (call) => call.query.vehicleClass === 'Mid-Size' ? refusal : threeDays }) })
      await assert.rejects(backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' }), (error) => {
        assert.deepEqual([error.statusCode, error.publicCode, error.message], [503, 'NOMORA_REFUSED_ACCESS', NOMORA_MESSAGES.offline])
        return true
      })
    }
    // A price read that failed for a passing reason: that car has no day rate
    // (the stored catalogue price is not shown as Nomora's), the others do.
    for (const passing of [{ status: 500, body: { error: 'Failed to calculate pricing quote' } }, { status: 429, body: { error: 'Slow down' } }]) {
      const { backend } = backendWith({ nomora: fakeNomora({ 'pricing-quote': (call) => call.query.vehicleClass === 'Mid-Size' ? passing : threeDays }) })
      const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
      assert.deepEqual(answer.cars.map((car) => [car.id, car.dailyRate]), [['c1', 55], ['c2', null], ['c3', 55]])
    }
  } finally {
    console.error = original
  }
})

test('availability: bad dates are refused', async () => {
  const { backend } = backendWith()
  await assert.rejects(backend.availability({ pickup: '2026-12-05', ret: '2026-12-04' }), (error) => error.statusCode === 400)
  await assert.rejects(backend.availability({ pickup: 'soon', ret: '2026-12-05' }), (error) => error.statusCode === 400)
})

// ── Day trips from the cruise terminal ───────────────────────────────────
const cruiseTrip = { ...trip, returnDate: trip.pickupDate, pickupTime: '09:00', returnTime: '15:00', pickupLocation: 'Cruise ship terminal', returnLocation: 'Cruise ship terminal' }
// What Nomora answers for six hours in a class with a $185 minimum, and for
// the one-day quote the cancellation fee is read from.
const byTheHour = (call) => {
  const oneDay = fixture('pricing-quote-compact-1-day')
  if (call.query.startDate?.slice(0, 10) !== call.query.endDate?.slice(0, 10)) return { ...oneDay, quote: { ...oneDay.quote, vehicleBaseCharge: 185, minimumRentalCharge: 185, minimumChargeTopUp: 130, subtotal: 185, totalPrice: 185 } }
  return { ...oneDay, quote: { ...oneDay.quote, billingUnit: 'hourly', unitQuantity: 6, quotedHourlyRate: 10, perUnitBreakdown: Array.from({ length: 6 }, () => ({ date: 'hourly', effectiveRate: 10 })), vehicleBaseCharge: 185, minimumRentalCharge: 185, minimumChargeTopUp: 125, subtotal: 185, totalPrice: 185 } }
}

test('day trip: a cruise passenger is quoted the minimum for the hours, with a one-day cancellation fee', async () => {
  const { backend, nomora } = backendWith({ nomora: fakeNomora({ 'pricing-quote': byTheHour }) })
  const { quote } = await backend.quote({ trip: cruiseTrip })
  assert.equal(quote.valid, true)
  assert.equal(quote.actualRentalDays, 1)
  assert.equal(quote.subtotal, 185)
  assert.equal(quote.total, 197.95)
  assert.equal(quote.cancellationCharge.vehicleRate, 55)
  assert.deepEqual(quote.lineItems.slice(0, 2).map((line) => line.label), ['Vehicle rental (6 hours × $10)', 'Minimum charge adjustment (to $185)'])
  assert.equal(nomora.count('pricing-quote'), 2)
})

test('day trip: refused for other pickups, for a return before the pickup, and for a class whose hours are not priced as a day', async () => {
  const { backend } = backendWith({ nomora: fakeNomora({ 'pricing-quote': byTheHour }) })
  await assert.rejects(backend.quote({ trip: { ...cruiseTrip, pickupLocation: trip.pickupLocation } }), /at least 1 day/)
  await assert.rejects(backend.quote({ trip: { ...cruiseTrip, returnTime: '09:00' } }), /later than the pickup time/)
  // The Sprinter in high season: seven hours at $170.
  const sprinter = backendWith({ nomora: fakeNomora({ 'pricing-quote': (call) => { const answer = byTheHour(call); return answer.quote.billingUnit === 'hourly' ? { ...answer, quote: { ...answer.quote, vehicleBaseCharge: 1190 } } : answer } }) })
  await assert.rejects(sprinter.backend.quote({ trip: cruiseTrip }), (error) => error.statusCode === 400 && error.message === NOMORA_MESSAGES.noDayTrip)
})

test('day trip: the request reaches Nomora on one date with both times', async () => {
  const { backend, nomora } = backendWith({ nomora: fakeNomora({ 'pricing-quote': byTheHour }) })
  const input = { ...bookingInput, returnDate: bookingInput.pickupDate, pickupTime: '09:00', returnTime: '15:00', pickupLocation: 'Cruise ship terminal', returnLocation: 'Cruise ship terminal', cruiseShipName: 'Sample Ship', totalPrice: 197.95 }
  const booking = await backend.createBooking({ booking: input })
  assert.equal(booking.days, 1)
  const { body } = nomora.calls.find((call) => call.path === 'class-booking')
  assert.deepEqual([body.startDate, body.startTime, body.endDate, body.endTime], ['2026-12-02', '09:00', '2026-12-02', '15:00'])
  assert.match(body.customer.notes, /Cruise ship: Sample Ship/)
  await assert.rejects(backend.createBooking({ booking: { ...input, returnTime: undefined } }), /later than the pickup time/)
})

test('day trip: the vehicle step checks midday and leaves out a class whose hours are not priced as a day', async () => {
  const { backend, nomora } = backendWith({ nomora: fakeNomora({ 'pricing-quote': (call) => {
    const answer = byTheHour(call)
    return call.query.vehicleClass === 'Mid-Size' && answer.quote.billingUnit === 'hourly' ? { ...answer, quote: { ...answer.quote, vehicleBaseCharge: 1190 } } : answer
  } }) })
  const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-02' })
  const { query } = nomora.calls.find((call) => call.path === 'vehicle-classes')
  assert.match(query.startDate, /^2026-12-02T12:00/)
  assert.match(query.endDate, /^2026-12-02T13:00/)
  const compact = answer.cars.find((car) => car.id === 'c1')
  assert.deepEqual([compact.dailyRate, compact.soldOut], [55, false])
  assert.equal(answer.cars.find((car) => car.id === 'c2').soldOut, true)
})

// ── Quote ────────────────────────────────────────────────────────────────

test('quote: prices the trip from Nomora with wall-clock times and the mapped locations', async () => {
  const { backend, nomora } = backendWith()
  const answer = await backend.quote({ trip: { ...trip, pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', driverAge: '23', addons: ['beach-chairs'], addonQuantities: { 'beach-chairs': 2 } } })

  const quoteCall = nomora.calls.find((call) => call.path === 'pricing-quote')
  assert.deepEqual(quoteCall.query, {
    vehicleClass: 'Compact',
    startDate: '2026-12-02T10:00:00.000Z',
    endDate: '2026-12-05T10:00:00.000Z',
    pickupLocationSlug: 'hotel-airbnb-drop-off',
    returnLocationSlug: 'hotel-airbnb-pick-up-2',
  })
  // 165 + minimum 20 + collection 20 + under-25 54 + chairs 30 = 289; 7% tax.
  assert.equal(answer.quote.subtotal, 289)
  assert.equal(answer.quote.estimatedTax, 20.23)
  assert.equal(answer.quote.total, 309.23)
  assert.equal(answer.quote.pricingSource, 'nomora')
  assert.deepEqual(answer.addonDetails.map((addon) => addon.id), ['beach-chairs'])
  assert.equal(answer.referral, null)
  assert.equal('nomora' in answer, false, 'Nomora item ids stay on the server')
})

test('quote: repeated quotes of one trip reuse the Nomora answers for a minute', async () => {
  const { backend, nomora, clock } = backendWith()
  await backend.quote({ trip })
  await backend.quote({ trip: { ...trip, addons: ['child-seat'] } })
  assert.equal(nomora.count('pricing-quote'), 1)
  assert.equal(nomora.count('booking-config'), 1)
  clock.at += 61 * 1000
  await backend.quote({ trip })
  assert.equal(nomora.count('pricing-quote'), 2)
})

test('quote: refuses an unknown car, bad dates and bad times with a 400', async () => {
  const { backend } = backendWith()
  await assert.rejects(backend.quote({ trip: { ...trip, carId: 'c404' } }), (error) => error.statusCode === 400 && error.message === NOMORA_MESSAGES.vehicleUnavailable)
  await assert.rejects(backend.quote({ trip: { ...trip, carId: 'c9' } }), (error) => error.statusCode === 400)
  await assert.rejects(backend.quote({ trip: { ...trip, returnDate: '2026-12-02' } }), (error) => error.statusCode === 400)
  await assert.rejects(backend.quote({ trip: { ...trip, pickupTime: '25:00' } }), (error) => error.statusCode === 400)
})

test('quote: Nomora down is a clear 502, never a made-up price', async () => {
  const nomora = fakeNomora({ 'pricing-quote': () => ({ status: 500, body: { error: 'Failed to calculate pricing quote' } }) })
  const { backend } = backendWith({ nomora })
  await assert.rejects(backend.quote({ trip }), (error) => error.statusCode === 502 && error.expose === true && error.message === NOMORA_MESSAGES.unavailable && error.publicCode === 'NOMORA_UNAVAILABLE')

  const refused = backendWith({ nomora: fakeNomora({ 'pricing-quote': () => ({ status: 401, body: { error: 'Invalid or revoked API key', code: 'INVALID_API_KEY' } }) }) })
  await assert.rejects(refused.backend.quote({ trip }), (error) => error.statusCode === 503 && error.message === NOMORA_MESSAGES.offline)
})

// ── Promo codes ──────────────────────────────────────────────────────────

test('promo: the code is validated by Nomora against the vehicle charge and the dates', async () => {
  const { backend, nomora } = backendWith()
  const answer = await backend.validateReferral({ code: ' hotelx ', trip })

  assert.deepEqual(answer.referral, { code: 'HOTELX', name: 'Hotel X', discountEnabled: true, discountType: 'percent', discountValue: 10, discountApplies: true, discountAmount: 16.5 })
  const promoCall = nomora.calls.find((call) => call.path === 'promo/validate')
  assert.equal(promoCall.method, 'POST')
  assert.deepEqual(promoCall.body, {
    code: 'HOTELX',
    classSlug: 'Compact',
    subtotal: 185, // vehicle 165 plus the minimum top-up, before the discount
    rentalSubtotal: 165,
    bookingStart: '2026-12-02T10:00:00.000Z',
    bookingEnd: '2026-12-05T10:00:00.000Z',
  })
})

test('promo: the quote carries the discount and the promo id goes on the booking', async () => {
  const { backend } = backendWith()
  const answer = await backend.quote({ trip: { ...trip, referralCode: 'HOTELX' } })
  assert.equal(answer.quote.vehicleDiscount, 16.5)
  assert.equal(answer.quote.total, 198.49)
  assert.equal(answer.referral.code, 'HOTELX')
  assert.equal(answer.referral.discountApplies, true)
})

test('promo: a 50-character Nomora code needs no local partner and reaches the booking by id', async () => {
  const code = 'SUMMER'.padEnd(50, 'X')
  const promoCodeId = '22222222-2222-4222-8222-222222222222'
  const nomora = fakeNomora({
    'promo/validate': (call) => {
      assert.equal(call.body.code, code)
      return { valid: true, promoCodeId, code, discountType: 'percentage', discountValue: 10, discountAmount: 16.5, rentalOnly: true }
    },
  })
  const { backend } = backendWith({ nomora })
  const { referral } = await backend.validateReferral({ code: code.toLowerCase(), trip })
  assert.equal(referral.code, code)
  const { quote } = await backend.quote({ trip: { ...trip, referralCode: referral.code } })
  assert.equal(quote.vehicleDiscount, 16.5)
  await backend.createBooking({ booking: { ...bookingInput, referralCode: referral.code, quotedVehicleDiscount: quote.vehicleDiscount, totalPrice: quote.total } })
  assert.equal(nomora.calls.find((call) => call.path === 'class-booking').body.promoCodeId, promoCodeId)
})

test('promo: a code Nomora refuses is an error on the panel and a plain quote', async () => {
  const nomora = fakeNomora({ 'promo/validate': () => ({ status: 404, body: { valid: false, error: 'Promo code not found' } }) })
  const { backend } = backendWith({ nomora })
  await assert.rejects(backend.validateReferral({ code: 'NOPE', trip }), (error) => error.statusCode === 400 && error.message === NOMORA_MESSAGES.promoInvalid)

  const answer = await backend.quote({ trip: { ...trip, referralCode: 'NOPE' } })
  assert.equal(answer.referralError, NOMORA_MESSAGES.promoInvalid)
  assert.equal(answer.referral, null)
  assert.equal(answer.quote.vehicleDiscount, 0)
  assert.equal(answer.quote.total, 197.95)

  // Nomora's own refusal texts map to short messages; none is passed on raw.
  for (const [nomoraText, message] of [
    ['This promo code is not valid for your booking dates', NOMORA_MESSAGES.promoWrongDates],
    ['This promo code does not apply to the selected vehicle class', NOMORA_MESSAGES.promoWrongVehicle],
    ['This promo code has expired', NOMORA_MESSAGES.promoInvalid],
    ['This promo code has reached its usage limit', NOMORA_MESSAGES.promoInvalid],
    ['Some refusal nobody has seen before', NOMORA_MESSAGES.promoInvalid],
  ]) {
    const restricted = backendWith({ nomora: fakeNomora({ 'promo/validate': () => ({ status: 400, body: { valid: false, error: nomoraText } }) }) })
    await assert.rejects(restricted.backend.validateReferral({ code: 'HOTELX', trip }), (error) => error.statusCode === 400 && error.message === message)
  }

  await assert.rejects(backendWith().backend.validateReferral({ code: '', trip }), (error) => error.statusCode === 400)
  await assert.rejects(backendWith().backend.validateReferral({ code: 'HOTELX' }), (error) => error.statusCode === 400)
})

test('promo: a code that makes the minimum rental charge unreachable is not usable, and says so', async () => {
  const everything = { valid: true, promoCodeId: '33333333-3333-4333-8333-333333333333', code: 'FREE100', discountType: 'percentage', discountValue: 100, discountAmount: 185, rentalOnly: false }
  const { backend, nomora } = backendWith({ nomora: fakeNomora({ 'promo/validate': () => everything }) })

  await assert.rejects(backend.validateReferral({ code: 'FREE100', trip }), (error) => {
    assert.deepEqual([error.statusCode, error.publicCode, error.message], [400, 'PROMO_INVALID', NOMORA_MESSAGES.promoMinimum])
    return true
  })
  assert.match(NOMORA_MESSAGES.promoMinimum, /cannot be combined with the minimum rental charge online/)

  // The trip keeps its price without the code; nothing is quoted at $0.
  const answer = await backend.quote({ trip: { ...trip, referralCode: 'FREE100' } })
  assert.equal(answer.referralError, NOMORA_MESSAGES.promoMinimum)
  assert.equal(answer.referral, null)
  assert.equal(answer.quote.vehicleDiscount, 0)
  assert.equal(answer.quote.total, 197.95)

  await assert.rejects(backend.createBooking({ booking: { ...bookingInput, referralCode: 'FREE100' } }), (error) => error.statusCode === 409 && error.message === NOMORA_MESSAGES.promoMinimum)
  assert.equal(nomora.count('class-booking'), 0)
})

test('promo: on a partner blackout date the zero-discount twin code is sent', async () => {
  const blackoutTrip = { ...trip, pickupDate: '2026-12-22', returnDate: '2026-12-25' }
  const twinAnswer = { valid: true, promoCodeId: '22222222-2222-4222-8222-222222222222', code: 'HOTELX0', discountType: 'percentage', discountValue: 0, discountAmount: 0, rentalOnly: true }
  const nomora = fakeNomora({ 'promo/validate': (call) => call.body.code === 'HOTELX0' ? twinAnswer : { status: 404, body: { valid: false, error: 'Promo code not found' } } })
  const { backend } = backendWith({ nomora, env: { NOMORA_PROMO_TWIN_CODES: '{"HOTELX":"HOTELX0"}' } })

  const answer = await backend.validateReferral({ code: 'HOTELX', trip: blackoutTrip })

  assert.equal(nomora.calls.find((call) => call.path === 'promo/validate').body.code, 'HOTELX0')
  // The customer still sees the code they typed, with no discount.
  assert.deepEqual(answer.referral, { code: 'HOTELX', name: 'Hotel X', discountEnabled: true, discountType: 'percent', discountValue: 0, discountApplies: false, discountAmount: 0 })
  const quoted = await backend.quote({ trip: { ...blackoutTrip, referralCode: 'HOTELX' } })
  assert.equal(quoted.quote.vehicleDiscount, 0)
  assert.equal(quoted.quote.referralDiscountEligible, false)
})

test('promo: outside the blackout, or with no twin configured, the code goes as typed', async () => {
  const outside = backendWith({ env: { NOMORA_PROMO_TWIN_CODES: '{"HOTELX":"HOTELX0"}' } })
  await outside.backend.validateReferral({ code: 'HOTELX', trip })
  assert.equal(outside.nomora.calls.find((call) => call.path === 'promo/validate').body.code, 'HOTELX')

  const noTwin = backendWith()
  await noTwin.backend.validateReferral({ code: 'HOTELX', trip: { ...trip, pickupDate: '2026-12-22', returnDate: '2026-12-25' } })
  assert.equal(noTwin.nomora.calls.find((call) => call.path === 'promo/validate').body.code, 'HOTELX')
})

// ── Booking ──────────────────────────────────────────────────────────────

test('booking: the request goes to class-booking with the mapped body and both headers', async () => {
  const nomora = fakeNomora({
    'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b0000000-0000-4000-8000-000000000001', bookingReference: 'KQ7M2XPA', kind: 'request', isInquiry: true, totalPrice: 197.95, fees: [], vatOnTop: { ratePercent: 7, netTotal: 185, vatAmount: 12.95, grossTotal: 197.95 } } }),
  })
  const { backend } = backendWith({ nomora })
  const booking = await backend.createBooking({ booking: bookingInput }, { clientIp: '190.112.5.9' })

  const call = nomora.calls.find((entry) => entry.path === 'class-booking')
  assert.equal(call.method, 'POST')
  assert.equal(call.headers.Authorization, 'Bearer nmr_live_test')
  assert.equal(call.headers['Idempotency-Key'], 'a1b2c3d4-e5f')
  assert.equal(call.headers['X-Nomora-Client-IP'], '190.112.5.9')
  assert.deepEqual(call.body, {
    vehicleClassSlug: 'Compact',
    startDate: '2026-12-02',
    startTime: '10:00',
    endDate: '2026-12-05',
    endTime: '10:00',
    addons: [{ itemId: itemId('Minimum rental charge'), quantity: 20 }],
    customer: {
      firstName: 'Jane',
      lastName: 'Traveler',
      email: 'jane@example.com',
      phone: '+1 555 123 4567',
      notes: [
        'Airline: American Airlines',
        'We travel with a toddler.',
      ].join('\n'),
    },
    pickupLocationId: 'aeromall-entrance-at-hyatt-place-aruba-airport-hotel',
    returnLocationId: 'office-airport-shuttle',
    language: 'en',
    flightNumber: 'AA 1021',
    airline: 'American Airlines',
    // Passengers, luggage, driver age and payment method are booking fields
    // in Nomora; the source and campaign go nowhere.
    // The ids of the fields made in Next Gen's Nomora organization,
    // written out so a mix-up in the config fails here.
    customFields: {
      'b9066357-ca1b-4aa0-902e-a7f11b9736b0': 2, // Passengers
      'd2f2bf3e-b79c-4f17-a196-cc4ebd8ffcb9': 3, // Luggage
      '1f3ec28b-db05-4617-858b-2de45bcaa2da': 34, // Driver age
      'e5875a6a-b1e6-47a7-b4e3-c829ed75a725': 'Cash', // Payment method
    },
    // The total the customer approved: Nomora books at this amount or not at all.
    expectedTotal: 197.95,
  })

  // The receipt: Nomora's reference and Nomora's money, not the browser's.
  assert.equal(booking.id, 'KQ7M2XPA')
  assert.equal(booking.nomoraBookingId, 'b0000000-0000-4000-8000-000000000001')
  assert.equal(booking.websiteRequestId, 'a1b2c3d4-e5f')
  assert.equal(booking.status, 'pending')
  assert.equal(booking.pricingSource, 'nomora')
  assert.equal(booking.totalPrice, 197.95)
  assert.equal(booking.subtotalPrice, 185)
  assert.equal(booking.estimatedTax, 12.95)
  assert.equal(booking.carTotal, 185)
  assert.equal(booking.days, 3)
  assert.deepEqual(booking.pricingLineItems.map((line) => [line.label, line.total]), [
    ['Vehicle rental (3 days × $55)', 165],
    ['Minimum charge adjustment (to $185)', 20],
  ])
  assert.equal(booking.customerEmail, 'jane@example.com')
  assert.equal(booking.vehicleName, 'Compact')
  assert.equal(booking.referral, null)
  assert.equal(booking.createdAt, '2026-11-30T12:00:00.000Z')
  assert.equal('quotedVehicleDiscount' in booking, false)
})

test('booking: site rules, add-ons, promo, card fee, hotel addresses and Spanish all reach Nomora', async () => {
  const nomora = fakeNomora({
    'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b2', bookingReference: 'ZZ99ZZ99', kind: 'request', isInquiry: true, totalPrice: 430.4, fees: [{ feeId: cardFee.feeId, description: 'Card fee (3.5%)', amount: 13.63 }] } }),
  })
  const { backend } = backendWith({ nomora, env: { NOMORA_CARD_FEE_ID: cardFee.feeId } })
  const input = {
    ...bookingInput,
    totalPrice: 430.4,
    pickupTime: '07:00',
    returnTime: '07:00',
    pickupLocation: 'Hotel/Airbnb Drop Off',
    returnLocation: 'Hotel/Airbnb Pick-up',
    pickupAccommodationName: 'Sunset Suites',
    pickupAccommodationAddress: 'J.E. Irausquin Blvd 250, Noord',
    returnAccommodationSameAsPickup: true,
    customerWhatsapp: undefined,
    customerPhone: '+297 555 0000',
    driverAge: '22',
    paymentMethod: 'Credit',
    preferredLanguage: 'Spanish',
    addons: ['after-hours', 'beach-chairs', 'child-seat', 'a1788481865272'],
    addonQuantities: { 'beach-chairs': 2 },
    luggageTransferPickup: true,
    luggageTransferReturn: true,
    referralCode: 'hotelx',
    quotedVehicleDiscount: 16.5,
    flightNumber: '',
    airline: '',
    flightArrivalTime: '',
    notes: '',
    attribution: undefined,
  }

  const booking = await backend.createBooking({ booking: input }, { clientIp: '190.112.5.9' })
  const body = nomora.calls.find((entry) => entry.path === 'class-booking').body

  assert.deepEqual(Object.fromEntries(body.addons.map((addon) => [addon.itemId, addon.quantity])), {
    [itemId('Under 25 Fee')]: 1,
    [itemId('After Hours Pickup/Dropoff')]: 2,
    [itemId('Pick-up/Drop-off')]: 1,
    [itemId('Child Seat')]: 1,
    [itemId('Beach Chairs')]: 2,
    [itemId('Luggage Transfer (round trip)')]: 1,
    [itemId('Minimum rental charge')]: 37,
  })
  assert.equal(body.promoCodeId, '11111111-1111-4111-8111-111111111111')
  assert.deepEqual(body.feeIds, [cardFee.feeId])
  assert.equal(body.pickupLocationId, 'hotel-airbnb-drop-off')
  assert.equal(body.returnLocationId, 'hotel-airbnb-pick-up-2')
  assert.equal(body.pickupAddress, 'Sunset Suites, J.E. Irausquin Blvd 250, Noord')
  assert.equal(body.returnAddress, 'Sunset Suites, J.E. Irausquin Blvd 250, Noord')
  assert.equal(body.language, 'es')
  assert.equal(body.customer.phone, '+297 555 0000')
  assert.equal('flightNumber' in body, false)
  assert.equal(body.customer.notes, 'Contact: phone, no WhatsApp')
  assert.equal(body.customFields[NOMORA_BOOKING_FIELDS.driverAge], 22)
  assert.equal(body.customFields[NOMORA_BOOKING_FIELDS.paymentMethod], 'Credit')

  // 165 - 16.50 + 37 min + 54 under-25 + 50 after hours + 20 collection + 15 seat + 30 chairs + 35 luggage = 389.50,
  // tax 27.27, card fee 3.5% of 389.50 = 13.63.
  assert.equal(booking.subtotalPrice, 389.5)
  assert.equal(booking.estimatedTax, 27.27)
  assert.equal(booking.totalPrice, 430.4)
  assert.equal(booking.referral.code, 'HOTELX')
  assert.equal(booking.referral.partnerName, 'Hotel X')
  assert.equal(booking.referral.discountAmount, 16.5)
  assert.equal(booking.vehicleDiscount, 16.5)
  assert.equal(booking.creditCardFee, 13.63, 'the fee line Nomora saved')
  assert.deepEqual(booking.addons, ['after-hours', 'child-seat', 'beach-chairs', 'a1788481865272'])
  assert.equal(booking.afterHoursPickup, true)
  assert.equal(booking.returnAccommodationName, 'Sunset Suites')
})

test('booking: Dutch sends no language; long addresses are cut to 200; an undecided return has no address', async () => {
  const { backend, nomora } = backendWith()
  await backend.createBooking({ booking: {
    ...bookingInput,
    totalPrice: 219.35, // the collection at the return hotel adds $20 before tax
    preferredLanguage: 'Dutch',
    pickupLocation: 'Hotel/Airbnb (Pick-Up → Office)',
    returnLocation: 'Hotel/Airbnb Pick-up',
    pickupAccommodationName: 'A'.repeat(150),
    pickupAccommodationAddress: 'B'.repeat(150),
    returnAccommodationNotKnown: true,
    flightNotBooked: false,
  } })
  const body = nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.equal('language' in body, false)
  assert.equal(body.pickupLocationId, 'hotel-airbnb-pick-up')
  // 150 + ", " + 150 characters do not fit Nomora's 200: the field gets the
  // cut value, the notes the whole name and address.
  assert.equal(body.pickupAddress, `${'A'.repeat(150)}, ${'B'.repeat(48)}`)
  assert.equal(body.pickupAddress.length, 200)
  assert.ok(body.customer.notes.includes(`Pickup accommodation: ${'A'.repeat(150)}, ${'B'.repeat(150)}`))
  // Nomora requires an address at a hotel location, so an undecided return
  // hotel goes out as this text instead of no address.
  assert.equal(body.returnAddress, 'Not decided yet')
  assert.match(body.customer.notes, /Return accommodation: not decided yet/)
  assert.match(body.customer.notes, /Preferred language: Dutch/)
})

test('booking: a hotel name and address that fit are sent whole and not repeated in the notes', async () => {
  const { backend, nomora } = backendWith()
  await backend.createBooking({ booking: {
    ...bookingInput,
    totalPrice: 219.35,
    pickupLocation: 'Hotel/Airbnb Drop Off',
    returnLocation: 'Hotel/Airbnb Pick-up',
    pickupAccommodationName: 'Sunset Suites',
    pickupAccommodationAddress: 'J.E. Irausquin Blvd 250, Noord',
    returnAccommodationName: 'R'.repeat(120),
    returnAccommodationAddress: 'S'.repeat(120),
  } })
  const body = nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.equal(body.pickupAddress, 'Sunset Suites, J.E. Irausquin Blvd 250, Noord')
  assert.doesNotMatch(body.customer.notes, /Pickup accommodation:/)
  // The return one is too long: cut in the field, whole in the notes.
  assert.equal(body.returnAddress.length, 200)
  assert.ok(body.customer.notes.includes(`Return accommodation: ${'R'.repeat(120)}, ${'S'.repeat(120)}`))
})

test('booking: flight not booked and a cruise ship are written into the notes', async () => {
  const flight = backendWith()
  await flight.backend.createBooking({ booking: { ...bookingInput, flightNotBooked: true, flightNumber: '', airline: '' } })
  const flightBody = flight.nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.match(flightBody.customer.notes, /Flight: not booked yet, details pending/)
  assert.equal('flightNumber' in flightBody, false)
  assert.equal('airline' in flightBody, false)
  assert.doesNotMatch(flightBody.customer.notes, /Airline:/)

  const cruise = backendWith()
  await cruise.backend.createBooking({ booking: { ...bookingInput, pickupLocation: 'Cruise ship terminal', returnLocation: 'Cruise ship terminal', cruiseShipName: 'Carnival Horizon', luggageCount: undefined } })
  const cruiseBody = cruise.nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.match(cruiseBody.customer.notes, /Cruise ship: Carnival Horizon/)
  assert.equal(cruiseBody.pickupLocationId, 'cruise-ship-terminal')
  assert.equal('flightNumber' in cruiseBody, false)
  assert.equal('airline' in cruiseBody, false)
  assert.equal('luggageCount' in cruiseBody, false)
  assert.equal(NOMORA_BOOKING_FIELDS.luggage in cruiseBody.customFields, false)
  assert.doesNotMatch(cruiseBody.customer.notes, /Flight arrival/)
})

test('booking: the airline goes to Nomora only beside a flight number', async () => {
  // Ticking "not booked yet" after typing a flight drops both, whatever the boxes still hold.
  const unbooked = backendWith()
  await unbooked.backend.createBooking({ booking: { ...bookingInput, flightNotBooked: true, flightNumber: '768', airline: 'Copa' } })
  const unbookedBody = unbooked.nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.equal('flightNumber' in unbookedBody, false)
  assert.equal('airline' in unbookedBody, false)

  // An airline with no number stays a notes line for staff.
  const airlineOnly = backendWith()
  await airlineOnly.backend.createBooking({ booking: { ...bookingInput, flightNumber: '', airline: 'Copa' } })
  const airlineOnlyBody = airlineOnly.nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.equal('flightNumber' in airlineOnlyBody, false)
  assert.equal('airline' in airlineOnlyBody, false)
  assert.match(airlineOnlyBody.customer.notes, /(^|\n)Airline: Copa(\n|$)/)
})

test('booking: an id that cannot be an Idempotency-Key is replaced', async () => {
  const { backend, nomora } = backendWith()
  await backend.createBooking({ booking: { ...bookingInput, id: 'has space' } })
  assert.equal(nomora.calls.find((entry) => entry.path === 'class-booking').headers['Idempotency-Key'], 'generated-request-id')
})

test('booking: the price is recomputed from Nomora, not taken from the cache or the browser', async () => {
  const { backend, nomora } = backendWith()
  await backend.quote({ trip: { ...trip, pickupLocation: bookingInput.pickupLocation, returnLocation: bookingInput.returnLocation, driverAge: '34' } })
  assert.equal(nomora.count('pricing-quote'), 1)
  await backend.createBooking({ booking: bookingInput })
  assert.equal(nomora.count('pricing-quote'), 2)
})

test('booking: the customer must have approved the price; if it moved, nothing is booked and the new quote goes back', async () => {
  for (const approved of [150, '197.90', undefined, null, '', 'abc']) {
    const { backend, nomora } = backendWith()
    await assert.rejects(backend.createBooking({ booking: { ...bookingInput, totalPrice: approved } }), (error) => {
      assert.deepEqual([error.statusCode, error.expose, error.publicCode, error.message], [409, true, 'PRICE_CHANGED', NOMORA_MESSAGES.priceChanged])
      // The refreshed quote, in the shape /api/quote answers.
      assert.equal(error.publicBody.quote.total, 197.95)
      assert.equal(error.publicBody.quote.pricingSource, 'nomora')
      assert.ok(Array.isArray(error.publicBody.addonDetails))
      assert.equal(error.publicBody.referral, null)
      return true
    })
    assert.equal(nomora.count('class-booking'), 0, `approved=${String(approved)}: no booking is created`)
  }

  // The comparison is in exact cents: one cent off is a changed price.
  for (const approved of [197.96, 197.94, 197.944, 197.956]) {
    const { backend, nomora } = backendWith()
    await assert.rejects(backend.createBooking({ booking: { ...bookingInput, totalPrice: approved } }), (error) => error.publicCode === 'PRICE_CHANGED')
    assert.equal(nomora.count('class-booking'), 0)
  }
  // The same amount written another way is the same amount.
  assert.equal((await backendWith().backend.createBooking({ booking: { ...bookingInput, totalPrice: '197.95' } })).totalPrice, 197.95)
  assert.equal((await backendWith().backend.createBooking({ booking: { ...bookingInput, totalPrice: 197.95000000000002 } })).id, 'KQ7M2XPA')
})

test('booking: every price input is read fresh at submission, with no cached quote, add-on list or promo answer', async () => {
  const { backend, nomora } = backendWith()
  const quoted = { ...trip, pickupLocation: bookingInput.pickupLocation, returnLocation: bookingInput.returnLocation, driverAge: '34', referralCode: 'HOTELX' }
  // The form quoted this trip a moment ago: everything is in the cache.
  const shown = await backend.quote({ trip: quoted })
  await backend.quote({ trip: quoted })
  assert.deepEqual([nomora.count('pricing-quote'), nomora.count('booking-config'), nomora.count('promo/validate')], [1, 1, 1])

  await backend.createBooking({ booking: { ...bookingInput, referralCode: 'HOTELX', quotedVehicleDiscount: 16.5, totalPrice: shown.quote.total } })
  assert.deepEqual([nomora.count('pricing-quote'), nomora.count('booking-config'), nomora.count('promo/validate')], [2, 2, 2])
  assert.equal(nomora.calls.find((entry) => entry.path === 'class-booking').body.expectedTotal, shown.quote.total)
})

test('booking: a submission does not fall back to an older add-on list when Nomora cannot be read', async () => {
  let down = false
  const nomora = fakeNomora({ 'booking-config': () => down ? { status: 503, body: { error: 'down' } } : bookingConfig })
  const { backend } = backendWith({ nomora })
  await backend.quote({ trip })
  down = true
  const original = [console.error, console.warn]
  console.error = () => {}
  console.warn = () => {}
  try {
    // A quote may still use the last good list; a booking may not.
    assert.equal((await backend.quote({ trip: { ...trip, addons: ['child-seat'] } })).quote.pricingSource, 'nomora')
    await assert.rejects(backend.createBooking({ booking: bookingInput }), (error) => error.statusCode === 502 && error.message === NOMORA_MESSAGES.unavailable)
    assert.equal(nomora.count('class-booking'), 0)
  } finally {
    [console.error, console.warn] = original
  }
})

test('booking: Nomora\'s own STALE_PRICING refusal reprices once, fresh, and answers the form like the Worker\'s check', async () => {
  // The price moves after the Worker priced the trip and before Nomora saved it.
  let rate = 55
  const pricingFor = () => ({ ...threeDays, quote: { ...threeDays.quote, vehicleBaseCharge: rate * 3, subtotal: rate * 3, totalPrice: rate * 3, perUnitBreakdown: threeDays.quote.perUnitBreakdown.map((entry) => ({ ...entry, effectiveRate: rate })) } })
  const nomora = fakeNomora({
    'pricing-quote': () => pricingFor(),
    'class-booking': (call) => {
      rate = 70 // from here on Nomora prices the car at 70 a day: 210 + 7% = 224.70
      return call.body.expectedTotal === 224.7
        ? { status: 201, body: { success: true, bookingId: 'b9', bookingReference: 'STALE001', kind: 'request', totalPrice: 224.7 } }
        : { status: 409, body: { error: 'The booking price changed. Please review the updated total and try again.', code: 'STALE_PRICING', totalPrice: 224.7 } }
    },
  })
  const { backend } = backendWith({ nomora })
  const original = console.error
  console.error = () => {}
  try {
    await assert.rejects(backend.createBooking({ booking: bookingInput }), (error) => {
      assert.deepEqual([error.statusCode, error.expose, error.publicCode, error.message], [409, true, 'PRICE_CHANGED', NOMORA_MESSAGES.priceChanged])
      assert.equal(error.publicBody.quote.total, 224.7)
      assert.equal(error.publicBody.quote.lineItems[0].label, 'Vehicle rental (3 days × $70)')
      return true
    })
    assert.equal(nomora.count('class-booking'), 1, 'the refused request is not sent again by itself')
    assert.equal(nomora.count('pricing-quote'), 2, 'one fresh reprice')
    assert.equal(nomora.calls.find((entry) => entry.path === 'class-booking').body.expectedTotal, 197.95)

    // The customer approves the new total: the booking goes through at it.
    const booking = await backend.createBooking({ booking: { ...bookingInput, totalPrice: 224.7 } })
    assert.deepEqual([booking.id, booking.totalPrice], ['STALE001', 224.7])
    assert.equal(booking.pricingLineItems.some((line) => line.label === 'Price adjustment'), false)
  } finally {
    console.error = original
  }
})

test('booking: when Nomora refuses a total this site keeps quoting, the customer is not asked in a loop', async () => {
  const nomora = fakeNomora({
    'class-booking': () => ({ status: 409, body: { error: 'The booking price changed. Please review the updated total and try again.', code: 'STALE_PRICING', totalPrice: 201.16 } }),
  })
  const { backend } = backendWith({ nomora })
  const logged = []
  const original = console.error
  console.error = (line) => logged.push(JSON.parse(line))
  try {
    await assert.rejects(backend.createBooking({ booking: bookingInput }), (error) => {
      assert.deepEqual([error.statusCode, error.publicCode, error.message], [409, 'PRICE_UNCONFIRMED', NOMORA_MESSAGES.refused])
      assert.equal(error.publicBody, undefined)
      return true
    })
  } finally {
    console.error = original
  }
  const entry = logged.find((line) => line.message === 'nomora_total_mismatch')
  assert.deepEqual([entry.quoted, entry.nomora], [197.95, 201.16])
})

test('booking: a replayed answer sends no GA or Meta event again', async () => {
  const tracked = []
  const analytics = { trackBookingRequestCreated: async (booking, tracking) => { tracked.push({ id: booking.id, eventId: tracking.eventId }) } }
  const tracking = { consent: true, eventId: 'booking-lead.777', eventSourceUrl: 'https://carsnextgen.com/booking' }
  const answer = { success: true, bookingId: 'b8', bookingReference: 'REPLAY01', kind: 'request', totalPrice: 197.95 }

  const first = backendWith({ analytics, nomora: fakeNomora({ 'class-booking': () => ({ status: 201, body: answer }) }) })
  assert.equal((await first.backend.createBooking({ booking: bookingInput, tracking })).id, 'REPLAY01')
  assert.deepEqual(tracked, [{ id: 'REPLAY01', eventId: 'booking-lead.777' }])

  // The browser never got that answer and sends the request again: Nomora
  // replays it, marked, and the lead events are not sent a second time.
  const replay = backendWith({ analytics, nomora: fakeNomora({ 'class-booking': () => ({ status: 201, headers: { 'Idempotent-Replayed': 'true' }, body: answer }) }) })
  const again = await replay.backend.createBooking({ booking: bookingInput, tracking })
  assert.equal(again.id, 'REPLAY01')
  assert.equal(again.totalPrice, 197.95)
  assert.equal(tracked.length, 1)
})

// The last defence, for a Nomora that answers 201 with another total (one
// without `expectedTotal`): the receipt still adds up.
test('booking: when Nomora saves another total, the receipt shows it with a Price adjustment row that makes the rows add up', async () => {
  const receiptFor = async (savedTotal) => {
    const nomora = fakeNomora({
      'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b3', bookingReference: 'TOTAL001', kind: 'request', totalPrice: savedTotal, fees: [], vatOnTop: { ratePercent: 7, netTotal: 190, vatAmount: 13.3, grossTotal: savedTotal } } }),
    })
    const { backend } = backendWith({ nomora })
    const logged = []
    const original = console.error
    console.error = (line) => logged.push(JSON.parse(line))
    try {
      return { booking: await backend.createBooking({ booking: bookingInput }), logged }
    } finally {
      console.error = original
    }
  }
  const addsUp = (booking) => {
    const preTax = booking.pricingLineItems.filter((line) => !['fee', 'credit_card_fee'].includes(line.type)).reduce((sum, line) => sum + line.total, 0)
    const afterTax = booking.pricingLineItems.filter((line) => line.type === 'fee').reduce((sum, line) => sum + line.total, 0)
    assert.equal(Math.round(preTax * 100) / 100, booking.subtotalPrice, 'the lines add up to the subtotal')
    assert.equal(Math.round((booking.subtotalPrice + booking.estimatedTax + afterTax + booking.creditCardFee) * 100) / 100, booking.totalPrice, 'subtotal, tax and fee rows add up to the total')
  }

  const higher = await receiptFor(203.3)
  assert.equal(higher.booking.totalPrice, 203.3)
  assert.equal(higher.booking.subtotalPrice, 185)
  assert.equal(higher.booking.estimatedTax, 12.95)
  assert.equal(higher.booking.priceAdjustment, 5.35)
  assert.deepEqual(higher.booking.pricingLineItems.at(-1), { type: 'fee', label: 'Price adjustment', quantity: 1, unitPrice: 5.35, total: 5.35 })
  addsUp(higher.booking)
  const entry = higher.logged.find((line) => line.message === 'nomora_total_mismatch')
  assert.deepEqual({ quoted: entry.quoted, saved: entry.saved, bookingReference: entry.bookingReference }, { quoted: 197.95, saved: 203.3, bookingReference: 'TOTAL001' })

  // A lower saved total, and a single cent, are adjusted the same way.
  const lower = await receiptFor(190)
  assert.equal(lower.booking.totalPrice, 190)
  assert.equal(lower.booking.pricingLineItems.at(-1).total, -7.95)
  addsUp(lower.booking)
  const cent = await receiptFor(197.96)
  assert.equal(cent.booking.totalPrice, 197.96)
  assert.equal(cent.booking.pricingLineItems.at(-1).total, 0.01)
  addsUp(cent.booking)

  // The same total: no adjustment line, nothing logged.
  const same = await receiptFor(197.95)
  assert.equal(same.booking.totalPrice, 197.95)
  assert.equal(same.booking.pricingLineItems.some((line) => line.label === 'Price adjustment'), false)
  assert.equal('priceAdjustment' in same.booking, false)
  assert.equal(same.logged.some((line) => line.message === 'nomora_total_mismatch'), false)
  addsUp(same.booking)
})

test('booking: Nomora\'s kind reaches the receipt, so an inquiry is not promised an email', async () => {
  const kindFor = async (answer) => {
    const nomora = fakeNomora({ 'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b6', bookingReference: 'KIND0001', ...answer } }) })
    return (await backendWith({ nomora }).backend.createBooking({ booking: bookingInput })).requestKind
  }
  assert.equal(await kindFor({ kind: 'inquiry', isInquiry: true }), 'inquiry')
  assert.equal(await kindFor({ kind: 'request', isInquiry: true }), 'request')
  assert.equal(await kindFor({ kind: 'booking', isInquiry: false }), 'booking')
  assert.equal(await kindFor({}), 'request')
})

test('booking: a booking field Nomora refuses books again without the fields, the values back in the notes', async () => {
  const nomora = fakeNomora({
    'class-booking': (call, count) => count === 1
      ? { status: 400, body: { error: '"Payment method" must be one of its options', code: 'invalid-option', definitionId: NOMORA_BOOKING_FIELDS.paymentMethod } }
      : { status: 201, body: { success: true, bookingId: 'b0000000-0000-4000-8000-000000000001', bookingReference: 'KQ7M2XPA', kind: 'request', isInquiry: true } },
  })
  const { backend } = backendWith({ nomora })
  const booking = await backend.createBooking({ booking: bookingInput })

  assert.equal(booking.id, 'KQ7M2XPA')
  const [first, second] = nomora.calls.filter((entry) => entry.path === 'class-booking')
  assert.equal(second.headers['Idempotency-Key'], first.headers['Idempotency-Key'])
  assert.ok(first.body.customFields)
  assert.equal('customFields' in second.body, false)
  assert.equal(second.body.numberOfPassengers, 2)
  assert.equal(second.body.luggageCount, 3)
  assert.match(second.body.customer.notes, /\nDriver age: 34\nPayment method: Cash\n/)
})

test('booking: a retry whose fieldless booking was saved replays it; an edited submission is still refused', async () => {
  // Nomora as it stands after an earlier try was booked without the fields
  // and its answer lost: the key replays that body and refuses any other.
  const bound = (call) => 'customFields' in call.body
    ? { status: 422, body: { error: 'This Idempotency-Key was already used with a different request', code: 'IDEMPOTENCY_KEY_REUSED' } }
    : { status: 201, body: { success: true, bookingId: 'b0000000-0000-4000-8000-000000000001', bookingReference: 'KQ7M2XPA', kind: 'request', isInquiry: true }, headers: { 'Idempotent-Replayed': 'true' } }
  const nomora = fakeNomora({ 'class-booking': bound })
  const { backend } = backendWith({ nomora })
  const booking = await backend.createBooking({ booking: bookingInput })
  assert.equal(booking.id, 'KQ7M2XPA')
  assert.equal(nomora.count('class-booking'), 2)

  const edited = fakeNomora({ 'class-booking': () => ({ status: 422, body: { error: 'This Idempotency-Key was already used with a different request', code: 'IDEMPOTENCY_KEY_REUSED' } }) })
  const other = backendWith({ nomora: edited })
  await assert.rejects(other.backend.createBooking({ booking: bookingInput }), (error) => error.publicCode === 'IDEMPOTENCY_KEY_REUSED')
  assert.equal(edited.count('class-booking'), 2)

  // The replay itself fails: the customer still gets the reused-key answer.
  const down = fakeNomora({ 'class-booking': (call) => 'customFields' in call.body
    ? { status: 422, body: { error: 'This Idempotency-Key was already used with a different request', code: 'IDEMPOTENCY_KEY_REUSED' } }
    : { status: 503, body: { error: 'Service unavailable' } } })
  const third = backendWith({ nomora: down })
  await assert.rejects(third.backend.createBooking({ booking: bookingInput }), (error) => error.publicCode === 'IDEMPOTENCY_KEY_REUSED')
})

test('booking: the flight arrival is a notes line only when a time came without a flight number', async () => {
  const notesFor = async (changes) => {
    const { backend, nomora } = backendWith()
    await backend.createBooking({ booking: { ...bookingInput, ...changes } })
    return nomora.calls.find((entry) => entry.path === 'class-booking').body.customer.notes
  }
  // A flight number goes to Nomora's flight field, which tracks the landing.
  assert.doesNotMatch(await notesFor({}), /Flight arrival/)
  // Without one, the time the customer picked is the only landing time staff get.
  assert.match(await notesFor({ flightNumber: '' }), /(^|\n)Flight arrival: 2026-12-02 09:15(\n|$)/)
  // A date alone is the pickup date the form pre-fills.
  assert.doesNotMatch(await notesFor({ flightNumber: '', flightArrivalTime: '' }), /Flight arrival/)
  // A flight not booked yet has no landing time to keep.
  assert.doesNotMatch(await notesFor({ flightNumber: '', flightNotBooked: true }), /Flight arrival/)
})

test('booking: a driver age that is not a whole number stays in the notes', async () => {
  const { backend, nomora } = backendWith()
  await backend.createBooking({ booking: { ...bookingInput, driverAge: '30s' } })
  const body = nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.equal(NOMORA_BOOKING_FIELDS.driverAge in body.customFields, false)
  assert.match(body.customer.notes, /\nDriver age: 30s\n/)
})

test('booking: the customer note is kept whole, up to 1,000 characters, with its line breaks', async () => {
  const note = `Line one about the toddler seat.\r\nLine two: we land late.\n\nLine four after a blank line.\n${'x'.repeat(905)}`
  const { backend, nomora } = backendWith()
  await backend.createBooking({ booking: { ...bookingInput, notes: note.slice(0, 1000) } })
  const sent = nomora.calls.find((entry) => entry.path === 'class-booking').body.customer.notes
  const expected = note.slice(0, 1000).replace(/\r\n/g, '\n').trim()
  assert.ok(sent.endsWith(`\n${expected}`), 'the whole note ends the booking notes, without a label')
  assert.doesNotMatch(sent, /Customer note:|Flight arrival/)
  assert.ok(sent.includes('Line one about the toddler seat.\nLine two: we land late.\n\nLine four after a blank line.\n'))
  assert.ok(expected.length > 990)
  // The labelled lines around it are still there.
  assert.match(sent, /^Airline: American Airlines\n/)
  assert.doesNotMatch(sent, /Source:|Campaign:/)

  // Control characters are dropped; the text is not otherwise rewritten.
  const odd = backendWith()
  await odd.backend.createBooking({ booking: { ...bookingInput, notes: 'Tab\there, bell\u0007 gone.   \n  Indented line' } })
  assert.ok(odd.nomora.calls.find((entry) => entry.path === 'class-booking').body.customer.notes.endsWith('\nTab here, bell gone.\n  Indented line'))
})

test('booking: an answer without totalPrice (the live route today) falls back to the quote', async () => {
  const nomora = fakeNomora({ 'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b4', bookingReference: 'LIVE0001', kind: 'request', isInquiry: true } }) })
  const { backend } = backendWith({ nomora })
  const booking = await backend.createBooking({ booking: bookingInput })
  assert.equal(booking.id, 'LIVE0001')
  assert.equal(booking.totalPrice, 197.95)
})

test('booking: the GA and Meta lead events still fire, with the Nomora reference', async () => {
  const tracked = []
  const analytics = { trackBookingRequestCreated: async (booking, tracking) => { tracked.push({ booking, tracking }) } }
  const { backend } = backendWith({ analytics })
  await backend.createBooking({
    booking: bookingInput,
    tracking: { consent: true, eventId: 'booking-lead.123', eventSourceUrl: 'https://carsnextgen.com/booking', fbp: 'fb.1.123', clientIp: '190.112.5.9', clientUserAgent: 'test-agent' },
  })
  assert.equal(tracked.length, 1)
  assert.equal(tracked[0].booking.id, 'KQ7M2XPA')
  assert.equal(tracked[0].booking.totalPrice, 197.95)
  assert.equal(tracked[0].booking.metaLeadEventId, 'booking-lead.123')
  assert.equal(tracked[0].tracking.eventId, 'booking-lead.123')

  // A tracking failure never fails a booking Nomora confirmed.
  const failing = backendWith({ analytics: { trackBookingRequestCreated: async () => { throw new Error('ga down') } } })
  const original = console.warn
  console.warn = () => {}
  try {
    assert.equal((await failing.backend.createBooking({ booking: bookingInput })).id, 'KQ7M2XPA')
  } finally {
    console.warn = original
  }
})

test('booking: the form checks still apply before anything is sent', async () => {
  const { backend, nomora } = backendWith()
  await assert.rejects(backend.createBooking({ booking: { ...bookingInput, customerEmail: '' } }), (error) => error.statusCode === 400 && /customerEmail/.test(error.message))
  await assert.rejects(backend.createBooking({ booking: { ...bookingInput, pickupDate: '2026-11-29', returnDate: '2026-11-30' } }), (error) => error.statusCode === 400)
  await assert.rejects(backend.createBooking({ booking: { ...bookingInput, customerWhatsapp: '', customerPhone: '' } }), (error) => error.statusCode === 400 && error.message === NOMORA_MESSAGES.phoneRequired)
  await assert.rejects(backend.createBooking({ booking: { ...bookingInput, customerFirstName: 'Cher', customerLastName: '', customerName: 'Cher' } }), (error) => error.statusCode === 400)
  await assert.rejects(backend.createBooking({ booking: { ...bookingInput, referralCode: 'HOTELX', quotedVehicleDiscount: 99 } }), (error) => error.statusCode === 409 && error.message === NOMORA_MESSAGES.discountChanged)
  assert.equal(nomora.count('class-booking'), 0)
})

// ── Refusals ─────────────────────────────────────────────────────────────

async function refusal(route, input = bookingInput) {
  const nomora = fakeNomora({ 'class-booking': route })
  const context = backendWith({ nomora })
  const original = console.error
  console.error = () => {}
  let error = null
  try {
    await context.backend.createBooking({ booking: input })
  } catch (caught) {
    error = caught
  } finally {
    console.error = original
  }
  return { error, ...context }
}

test('refusals: Nomora codes reach the customer as a 400 with the code', async () => {
  const rules = await refusal(() => ({ status: 400, body: { error: "These dates can't be booked online", code: 'BOOKING_RULES', bookingRules: { outcome: 'block' } } }))
  assert.deepEqual([rules.error.statusCode, rules.error.publicCode, rules.error.message], [400, 'BOOKING_RULES', NOMORA_MESSAGES.bookingRules])

  const past = await refusal(() => ({ status: 400, body: { error: 'Start date cannot be in the past', code: 'PICKUP_IN_PAST' } }))
  assert.deepEqual([past.error.statusCode, past.error.publicCode, past.error.message], [400, 'PICKUP_IN_PAST', NOMORA_MESSAGES.pickupInPast])

  const fee = await refusal(() => ({ status: 400, body: { error: 'One of the selected fees is not available', code: 'INVALID_FEE', feeIds: ['x'] } }))
  assert.deepEqual([fee.error.statusCode, fee.error.publicCode, fee.error.message], [400, 'INVALID_FEE', NOMORA_MESSAGES.invalidFee])

  for (const result of [rules, past, fee]) assert.equal(result.error.expose, true)
})

test('refusals: every text the routes write maps to a short message, and nothing raw gets through', async () => {
  // [status, Nomora's body, the message the customer reads]
  const cases = [
    [400, { error: 'Promo code not found' }, NOMORA_MESSAGES.promoInvalid],
    [400, { error: 'This promo code has expired' }, NOMORA_MESSAGES.promoInvalid],
    [400, { error: 'This promo code is not active' }, NOMORA_MESSAGES.promoInvalid],
    [400, { error: 'This promo code has reached its usage limit' }, NOMORA_MESSAGES.promoInvalid],
    [400, { error: 'This promo code does not apply to the selected vehicle class' }, NOMORA_MESSAGES.promoWrongVehicle],
    [400, { error: 'This promo code is not valid for your booking dates' }, NOMORA_MESSAGES.promoWrongDates],
    [400, { error: 'One of the selected add-ons is no longer available' }, NOMORA_MESSAGES.addonUnavailable],
    [400, { error: 'Invalid add-on option for this vehicle class' }, NOMORA_MESSAGES.addonUnavailable],
    [409, { error: 'Insufficient stock for Child Seat. Total: 2, Available: 0, Requested: 1' }, NOMORA_MESSAGES.addonOutOfStock],
    [400, { error: "These dates can't be booked online", code: 'BOOKING_RULES' }, NOMORA_MESSAGES.bookingRules],
    [400, { error: "Rentals longer than 90 days can't be booked online. Please contact the rental company.", code: 'RENTAL_TOO_LONG' }, NOMORA_MESSAGES.bookingRules],
    [400, { error: "Pickup can't be more than 540 days ahead.", code: 'PICKUP_TOO_FAR_AHEAD' }, NOMORA_MESSAGES.bookingRules],
    [400, { error: 'Start date cannot be in the past', code: 'PICKUP_IN_PAST' }, NOMORA_MESSAGES.pickupInPast],
    // Unknown refusals: one general sentence.
    [400, { error: 'Pickup address is required for selected location' }, NOMORA_MESSAGES.refused],
    [400, { error: 'Expected HH:MM (24h)' }, NOMORA_MESSAGES.refused],
    [409, { error: 'Something new that conflicts' }, NOMORA_MESSAGES.refused],
    [422, { error: 'Unprocessable for a reason nobody mapped', code: 'SOMETHING_ELSE' }, NOMORA_MESSAGES.refused],
  ]
  for (const [status, body, message] of cases) {
    const result = await refusal(() => ({ status, body }))
    assert.equal(result.error.message, message, body.error)
    assert.notEqual(result.error.message, body.error, 'Nomora\'s own text is never shown')
    assert.equal(result.error.expose, true)
    assert.ok(result.error.statusCode >= 400 && result.error.statusCode < 500)
    assert.equal(result.nomora.count('class-booking'), 1)
  }
  const stock = await refusal(() => ({ status: 409, body: { error: 'Insufficient stock for Child Seat. Total: 2, Available: 0, Requested: 1' } }))
  assert.equal(stock.error.statusCode, 409)
})

test('refusals: a 409 with Retry-After is retried once after the wait, then succeeds', async () => {
  const { error, nomora, sleeps } = await refusal((call, attempt) => attempt === 1
    ? { status: 409, headers: { 'Retry-After': '2' }, body: { error: 'A request with this Idempotency-Key is still being processed', code: 'IDEMPOTENCY_KEY_IN_PROGRESS' } }
    : { status: 201, body: { success: true, bookingId: 'b5', bookingReference: 'RETRY001', totalPrice: 197.95, fees: [] } })
  assert.equal(error, null)
  assert.equal(nomora.count('class-booking'), 2)
  assert.deepEqual(sleeps, [2000])
  const [first, second] = nomora.calls.filter((call) => call.path === 'class-booking')
  assert.equal(first.headers['Idempotency-Key'], second.headers['Idempotency-Key'])
  assert.deepEqual(first.body, second.body)
})

test('refusals: a 409 that persists is reported as "try again", after one retry only', async () => {
  const { error, nomora, sleeps } = await refusal(() => ({ status: 409, headers: { 'Retry-After': '30' }, body: { error: 'A request with this Idempotency-Key is still being processed', code: 'IDEMPOTENCY_KEY_IN_PROGRESS' } }))
  assert.equal(nomora.count('class-booking'), 2)
  assert.deepEqual(sleeps, [5000], 'the wait is capped')
  assert.deepEqual([error.statusCode, error.publicCode, error.message, error.retryAfter], [409, 'IDEMPOTENCY_KEY_IN_PROGRESS', NOMORA_MESSAGES.inProgress, 30])

  const stock = await refusal(() => ({ status: 409, body: { error: 'Insufficient stock for Child Seat. Total: 2, Available: 0, Requested: 1' } }))
  assert.equal(stock.nomora.count('class-booking'), 1, 'a 409 without Retry-After is not retried')
  assert.equal(stock.error.statusCode, 409)
  assert.equal(stock.error.message, NOMORA_MESSAGES.addonOutOfStock)
})

test('refusals: 429 passes on with its Retry-After; a reused key sends the customer to the office', async () => {
  const limited = await refusal(() => ({ status: 429, headers: { 'Retry-After': '600' }, body: { error: 'This website has sent too many bookings for now. Please try again later.', code: 'TOO_MANY_BOOKINGS' } }))
  assert.deepEqual([limited.error.statusCode, limited.error.publicCode, limited.error.message, limited.error.retryAfter], [429, 'TOO_MANY_BOOKINGS', NOMORA_MESSAGES.tooMany, 600])
  assert.equal(limited.nomora.count('class-booking'), 1)

  const reused = await refusal(() => ({ status: 422, body: { error: 'This Idempotency-Key was already used with a different request', code: 'IDEMPOTENCY_KEY_REUSED' } }))
  assert.deepEqual([reused.error.statusCode, reused.error.publicCode, reused.error.message], [409, 'IDEMPOTENCY_KEY_REUSED', NOMORA_MESSAGES.earlierRequest])
  assert.match(reused.error.message, /earlier request may already have reached us/)
  // One more try under the same key, without the booking fields, in case an
  // earlier try was booked that way; never a try under another id.
  const tries = reused.nomora.calls.filter((entry) => entry.path === 'class-booking')
  assert.equal(tries.length, 2)
  assert.equal(new Set(tries.map((entry) => entry.headers['Idempotency-Key'])).size, 1)
  assert.equal('customFields' in tries[1].body, false)
})

test('refusals: a 5xx, a network failure and a bad key all fail the submission clearly', async () => {
  const serverError = await refusal(() => ({ status: 500, body: { error: 'Failed to create booking' } }))
  assert.deepEqual([serverError.error.statusCode, serverError.error.message, serverError.error.expose], [502, NOMORA_MESSAGES.notSent, true])

  const offline = await refusal(() => { throw new TypeError('fetch failed') })
  assert.deepEqual([offline.error.statusCode, offline.error.message], [502, NOMORA_MESSAGES.notSent])

  const key = await refusal(() => ({ status: 401, body: { error: 'Invalid or revoked API key', code: 'INVALID_API_KEY' } }))
  assert.deepEqual([key.error.statusCode, key.error.message], [503, NOMORA_MESSAGES.offline])

  const disabled = await refusal(() => ({ status: 403, body: { error: 'Booking website is not enabled for this operator' } }))
  assert.deepEqual([disabled.error.statusCode, disabled.error.message], [503, NOMORA_MESSAGES.offline])
})

test('refusals: a 2xx that confirms no booking is not a success', async () => {
  const noReference = await refusal(() => ({ status: 201, body: { success: true } }))
  assert.deepEqual([noReference.error.statusCode, noReference.error.message], [502, NOMORA_MESSAGES.notSent])
  const notSuccess = await refusal(() => ({ status: 200, body: { success: false, bookingReference: 'X' } }))
  assert.equal(notSuccess.error.statusCode, 502)
})

test('setup: a payment mode other than inquiry only is logged once per read from Nomora, and changes no price', async () => {
  const withMode = (paymentMode) => ({ ...bookingConfig, data: { ...bookingConfig.data, paymentMode } })
  const run = async (paymentMode) => {
    const { backend, clock, nomora } = backendWith({ nomora: fakeNomora({ 'booking-config': () => withMode(paymentMode) }) })
    const logged = []
    const original = console.error
    console.error = (line) => logged.push(JSON.parse(line))
    try {
      const first = await backend.quote({ trip })
      await backend.quote({ trip: { ...trip, addons: ['child-seat'] } }) // same class, still cached: no second read
      clock.at += 6 * 60 * 1000
      await backend.quote({ trip }) // a new read from Nomora
      return { total: first.quote.total, reads: nomora.count('booking-config'), entries: logged.filter((line) => line.message === 'nomora_payment_mode_unsupported') }
    } finally {
      console.error = original
    }
  }

  assert.equal(bookingConfig.data.paymentMode, 'inquiry_only', 'the organization is set to inquiry only today')
  const supported = await run('inquiry_only')
  assert.deepEqual([supported.reads, supported.entries.length, supported.total], [2, 0, 197.95])

  for (const mode of ['online_optional', 'online_required', undefined]) {
    const other = await run(mode)
    assert.equal(other.reads, 2)
    assert.equal(other.entries.length, 2, `${mode}: one entry per read, none for a cached answer`)
    assert.deepEqual(other.entries[0], { level: 'error', message: 'nomora_payment_mode_unsupported', vehicleClass: 'Compact', paymentMode: mode ?? null, expected: 'inquiry_only' })
    assert.equal(other.total, 197.95, 'the price is the same')
  }

  // The catalogue read reports it too.
  const { backend, siteData } = backendWith({ nomora: fakeNomora({ 'booking-config': () => withMode('online_optional') }) })
  const logged = []
  const original = console.error
  console.error = (line) => logged.push(JSON.parse(line))
  try {
    await backend.publicSiteData(sanitizeSiteData(siteData), siteData)
    await backend.publicSiteData(sanitizeSiteData(siteData), siteData)
  } finally {
    console.error = original
  }
  assert.equal(logged.filter((line) => line.message === 'nomora_payment_mode_unsupported').length, 1)

  // The cutover guide states the requirement.
  const guide = readFileSync(new URL('../docs/deployment.md', import.meta.url), 'utf8')
  assert.match(guide, /payment mode on \*\*inquiry only\*\*/)
  assert.match(guide, /nomora_payment_mode_unsupported/)
})

test('booking: luggage legs the customer asked for are in the notes when the transfer is not charged', async () => {
  const notesFor = async (input, equipmentFilter = () => true) => {
    const config = { ...bookingConfig, data: { ...bookingConfig.data, equipment: equipment.filter(equipmentFilter) } }
    const { backend, nomora } = backendWith({ nomora: fakeNomora({ 'booking-config': () => config }) })
    const original = console.error
    console.error = () => {}
    try {
      await backend.createBooking({ booking: { ...bookingInput, ...input } })
    } finally {
      console.error = original
    }
    return nomora.calls.find((entry) => entry.path === 'class-booking').body
  }
  const noLuggage = (item) => !item.name.startsWith('Luggage Transfer')

  // Neither luggage item exists in Nomora: the transfer is not charged, and
  // the legs would be lost without the note.
  const pickupOnly = await notesFor({ luggageTransferPickup: true }, noLuggage)
  assert.ok(pickupOnly.customer.notes.includes('Luggage transfer requested, not charged online: at pickup'))
  assert.equal(pickupOnly.addons.some((addon) => addon.itemId === itemId('Luggage Transfer (one way)')), false)
  const returnOnly = await notesFor({ luggageTransferReturn: true }, noLuggage)
  assert.ok(returnOnly.customer.notes.includes('Luggage transfer requested, not charged online: at return'))
  const both = await notesFor({ luggageTransferPickup: true, luggageTransferReturn: true }, noLuggage)
  assert.ok(both.customer.notes.includes('Luggage transfer requested, not charged online: at pickup and at return'))
  assert.ok(both.customer.notes.includes('Not charged online, item missing in Nomora: Luggage Transfer (one way)'))

  // Charged transfers need no such line: the add-on on the booking says it.
  const charged = await notesFor({ luggageTransferPickup: true, totalPrice: 219.35 })
  assert.doesNotMatch(charged.customer.notes, /Luggage transfer requested/)
  assert.ok(charged.addons.some((addon) => addon.itemId === itemId('Luggage Transfer (one way)')))
  // No luggage asked for, no line.
  assert.doesNotMatch((await notesFor({}, noLuggage)).customer.notes, /Luggage transfer requested/)
})

test('booking: the receipt carries the tax rate of the quote', async () => {
  const booking = await backendWith().backend.createBooking({ booking: bookingInput })
  assert.equal(booking.taxRatePercent, 7)
  assert.equal(booking.pricingSource, 'nomora')

  const sixPercent = fakeNomora({ 'pricing-quote': () => ({ ...threeDays, vatOnTop: { ratePercent: 6, vatAmount: 9.9, grossTotal: 174.9 } }) })
  const other = await backendWith({ nomora: sixPercent }).backend.createBooking({ booking: { ...bookingInput, totalPrice: 196.1 } })
  assert.deepEqual([other.taxRatePercent, other.subtotalPrice, other.estimatedTax, other.totalPrice], [6, 185, 11.1, 196.1])
})

// ── The minimum rental charge Nomora applies itself ──
// pricing-quote once the Compact class has Nomora's $185 minimum: 165 of day
// charges, a 20 top-up inside the vehicle charge.
const threeDaysWithMinimum = {
  ...threeDays,
  quote: { ...threeDays.quote, minimumRentalCharge: 185, minimumChargeTopUp: 20, vehicleBaseCharge: 185, subtotal: 185, totalPrice: 185 },
}

test('Nomora minimum: promo/validate gets the cap as maxDiscount, and the code takes nothing off a topped-up trip', async () => {
  const nomora = fakeNomora({
    'pricing-quote': () => ({ ...threeDaysWithMinimum, optionalFees: [cardFee] }),
    'promo/validate': (call) => ({ valid: true, promoCodeId: '11111111-1111-4111-8111-111111111111', code: 'HOTELX', discountType: 'percentage', discountValue: 10, discountAmount: Math.min(18.5, call.body.maxDiscount ?? Infinity), rentalOnly: true }),
  })
  const { backend } = backendWith({ nomora })
  const answer = await backend.validateReferral({ code: 'HOTELX', trip })

  assert.deepEqual(answer.referral, { code: 'HOTELX', name: 'Hotel X', discountEnabled: true, discountType: 'percent', discountValue: 10, discountApplies: false, discountAmount: 0 })
  assert.deepEqual(nomora.calls.find((call) => call.path === 'promo/validate').body, {
    code: 'HOTELX',
    classSlug: 'Compact',
    subtotal: 185,
    rentalSubtotal: 185, // Nomora's vehicle charge, its top-up inside
    bookingStart: '2026-12-02T10:00:00.000Z',
    bookingEnd: '2026-12-05T10:00:00.000Z',
    maxDiscount: 0,
  })

  const quoted = await backend.quote({ trip: { ...trip, referralCode: 'HOTELX' } })
  assert.equal(quoted.referralError, undefined)
  assert.equal(quoted.quote.vehicleDiscount, 0)
  assert.equal(quoted.quote.minimumChargeAdjustment, 20)
  assert.equal(quoted.quote.total, 197.95)
})

test('Nomora minimum: a 100% code is no longer refused; it is booked at the minimum', async () => {
  const nomora = fakeNomora({
    'pricing-quote': () => threeDaysWithMinimum,
    'promo/validate': () => ({ valid: true, promoCodeId: '33333333-3333-4333-8333-333333333333', code: 'FREE100', discountType: 'percentage', discountValue: 100, discountAmount: 0, rentalOnly: false }),
  })
  const { backend } = backendWith({ nomora })
  const answer = await backend.validateReferral({ code: 'FREE100', trip })
  assert.equal(answer.referral.discountAmount, 0)
  const quoted = await backend.quote({ trip: { ...trip, referralCode: 'FREE100' } })
  assert.equal(quoted.referralError, undefined)
  assert.equal(quoted.quote.total, 197.95)
})

test('Nomora minimum: the booking carries no "Minimum rental charge" add-on, and the receipt keeps the minimum line', async () => {
  const nomora = fakeNomora({
    'pricing-quote': () => threeDaysWithMinimum,
    'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b0000000-0000-4000-8000-000000000001', bookingReference: 'KQ7M2XPA', kind: 'request', isInquiry: true, totalPrice: 197.95, fees: [] } }),
  })
  const { backend } = backendWith({ nomora })
  const booking = await backend.createBooking({ booking: { ...bookingInput, referralCode: 'HOTELX', quotedVehicleDiscount: 0 } })

  const call = nomora.calls.find((entry) => entry.path === 'class-booking')
  assert.deepEqual(call.body.addons, [], 'Nomora tops up itself; the add-on would charge the minimum twice')
  assert.equal(call.body.promoCodeId, '11111111-1111-4111-8111-111111111111')
  assert.equal(call.body.expectedTotal, 197.95)
  assert.equal(booking.totalPrice, 197.95)
  assert.equal(booking.minimumRentalCharge, 185)
  assert.equal(booking.minimumChargeAdjustment, 20)
  assert.equal(booking.vehicleDiscount, 0)
  assert.deepEqual(booking.pricingLineItems.map((line) => [line.label, line.total]), [
    ['Vehicle rental (3 days × $55)', 165],
    ['Minimum charge adjustment (to $185)', 20],
  ])
})

test('availability: a class with only 1 or 2 of several cars free says how many are left', async () => {
  const nomora = fakeNomora({
    'vehicle-classes': () => ({ success: true, data: [{ ...vehicleClasses[0], availableCount: 1, totalCount: 28 }, { ...vehicleClasses[1], availableCount: 2, totalCount: 24 }] }),
    'pricing-quote': () => threeDays,
  })
  const { backend } = backendWith({ nomora })
  const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
  assert.deepEqual(answer.cars.map((car) => [car.id, car.fewLeft]), [['c1', 1], ['c2', 2], ['c3', undefined]])

  const plenty = fakeNomora({
    'vehicle-classes': () => ({ success: true, data: [{ ...vehicleClasses[0], availableCount: 3, totalCount: 28 }, { ...vehicleClasses[1], availableCount: 1, totalCount: 1 }] }),
    'pricing-quote': () => threeDays,
  })
  const other = await backendWith({ nomora: plenty }).backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
  // Three free is not scarce, and a one-car class is never shown as scarce.
  assert.deepEqual(other.cars.map((car) => car.fewLeft), [undefined, undefined, undefined])
})

test('booking: a ticked cancellation policy box is written in the notes for the staff', async () => {
  const { backend, nomora } = backendWith()
  await backend.createBooking({ booking: { ...bookingInput, cancellationPolicyAccepted: true } })
  const body = nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.match(body.customer.notes, /Cancellation policy agreed online: booked within 7 days/)
})

test('booking: an early booking that ticks the box gets its free-until date and fee in the notes', async () => {
  const { backend, nomora } = backendWith()
  await backend.createBooking({ booking: { ...bookingInput, pickupDate: '2026-12-20', returnDate: '2026-12-23', flightArrivalDate: '2026-12-20', cancellationPolicyAccepted: true } })
  const body = nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.match(body.customer.notes, /Cancellation policy agreed online: free cancellation until 2026-12-13 10:00 Aruba time, then high season US\$150 fee/)
})
