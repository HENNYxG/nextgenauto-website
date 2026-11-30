import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { NOMORA_MESSAGES, createNomoraBackend } from '../server/nomoraBackend.mjs'
import { createNomoraCache } from '../server/nomoraCache.mjs'
import { createNomoraClient } from '../server/nomoraClient.mjs'
import { findNomoraItem, nomoraConfigFromEnv } from '../server/nomoraConfig.mjs'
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
  // Figures the browser computed; the Worker must ignore all of them.
  totalPrice: 1,
  subtotalPrice: 1,
  estimatedTax: 0,
  pricingLineItems: [{ type: 'vehicle_days', label: 'Vehicle rental (3 days × $1)', total: 1 }],
  attribution: { last_touch: { source: 'google', medium: 'cpc', campaign: 'winter-2026' } },
}

// ── Catalogue ────────────────────────────────────────────────────────────

test('site data: Nomora cars, add-ons and service prices are laid over the stored content', async () => {
  const { backend, siteData, nomora } = backendWith()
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
  assert.equal(midSize.pricePerDay, 60)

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
    'vehicle-classes': () => ({ status: 403, body: { error: 'Booking website is not enabled for this operator' } }),
    'booking-config': () => { throw new TypeError('fetch failed') },
  })
  const { backend, siteData } = backendWith({ nomora })
  const overlaid = await backend.publicSiteData(sanitizeSiteData(siteData), siteData)
  assert.equal(overlaid.pricingSource, 'nomora')
  assert.equal(overlaid.cars.find((car) => car.id === 'c1').pricePerDay, 39)
  assert.equal(overlaid.addons.find((addon) => addon.id === 'child-seat').pricePerDay, 9)
  assert.equal(overlaid.settings.afterHoursFee, 99)
})

// ── Vehicle step ─────────────────────────────────────────────────────────

test('availability: one vehicle-classes call, a quote per class, cached per date pair', async () => {
  const nomora = fakeNomora({
    'vehicle-classes': () => ({ success: true, data: [{ ...vehicleClasses[0], availableCount: 0, isAvailable: false }, vehicleClasses[1]] }),
    'pricing-quote': (call) => call.query.vehicleClass === 'Full-Size' ? { status: 500, body: { error: 'Failed to calculate pricing quote' } } : threeDays,
  })
  const { backend } = backendWith({ nomora })

  const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })

  assert.deepEqual(answer.cars, [
    { id: 'c1', dailyRate: 55, soldOut: true }, // the class has cars, none free
    { id: 'c2', dailyRate: 55, soldOut: false },
    { id: 'c3', dailyRate: null, soldOut: false }, // not listed by Nomora: requestable
  ])
  assert.equal(nomora.count('vehicle-classes'), 1)
  assert.equal(nomora.count('pricing-quote'), 3)
  const classesCall = nomora.calls.find((call) => call.path === 'vehicle-classes')
  assert.deepEqual(classesCall.query, { startDate: '2026-12-02T08:00:00.000Z', endDate: '2026-12-05T08:00:00.000Z' })
  assert.equal(classesCall.headers.Authorization, 'Bearer nmr_live_test')

  await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
  assert.equal(nomora.count('vehicle-classes'), 1, 'the same dates are served from the cache')
  await backend.availability({ pickup: '2026-12-03', ret: '2026-12-05' })
  assert.equal(nomora.count('vehicle-classes'), 2)
})

test('availability: without free-unit data every car stays requestable; bad dates are refused', async () => {
  const nomora = fakeNomora({ 'vehicle-classes': () => ({ status: 403, body: { error: 'Booking website is not enabled for this operator' } }) })
  const { backend } = backendWith({ nomora })
  const answer = await backend.availability({ pickup: '2026-12-02', ret: '2026-12-05' })
  assert.deepEqual(answer.cars.map((car) => car.soldOut), [false, false, false])
  assert.equal(answer.cars[0].dailyRate, 55)

  await assert.rejects(backend.availability({ pickup: '2026-12-05', ret: '2026-12-05' }), (error) => error.statusCode === 400)
  await assert.rejects(backend.availability({ pickup: 'soon', ret: '2026-12-05' }), (error) => error.statusCode === 400)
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

test('promo: a code Nomora refuses is an error on the panel and a plain quote', async () => {
  const nomora = fakeNomora({ 'promo/validate': () => ({ status: 404, body: { valid: false, error: 'Promo code not found' } }) })
  const { backend } = backendWith({ nomora })
  await assert.rejects(backend.validateReferral({ code: 'NOPE', trip }), (error) => error.statusCode === 400 && error.message === NOMORA_MESSAGES.promoInvalid)

  const answer = await backend.quote({ trip: { ...trip, referralCode: 'NOPE' } })
  assert.equal(answer.referralError, NOMORA_MESSAGES.promoInvalid)
  assert.equal(answer.referral, null)
  assert.equal(answer.quote.vehicleDiscount, 0)
  assert.equal(answer.quote.total, 197.95)

  const restricted = backendWith({ nomora: fakeNomora({ 'promo/validate': () => ({ status: 400, body: { valid: false, error: 'This promo code is not valid for the selected dates' } }) }) })
  await assert.rejects(restricted.backend.validateReferral({ code: 'HOTELX', trip }), (error) => error.message === 'This promo code is not valid for the selected dates')

  await assert.rejects(backendWith().backend.validateReferral({ code: '', trip }), (error) => error.statusCode === 400)
  await assert.rejects(backendWith().backend.validateReferral({ code: 'HOTELX' }), (error) => error.statusCode === 400)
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
        'Flight arrival: 2026-12-02 09:15',
        'Driver age: 34',
        'Payment method: Cash',
        'Customer note: We travel with a toddler.',
        'Source: google / cpc',
        'Campaign: winter-2026',
      ].join('\n'),
    },
    pickupLocationId: 'aeromall-entrance-at-hyatt-place-aruba-airport-hotel',
    returnLocationId: 'office-airport-shuttle',
    language: 'en',
    flightNumber: 'AA 1021',
    numberOfPassengers: 2,
    luggageCount: 3,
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
  assert.equal(body.customer.notes, [
    'Driver age: 22',
    'Payment method: Credit',
    'Contact: phone, no WhatsApp',
  ].join('\n'))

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
  assert.equal(body.pickupAddress.length, 200)
  assert.equal('returnAddress' in body, false)
  assert.match(body.customer.notes, /Return accommodation: not decided yet/)
  assert.match(body.customer.notes, /Preferred language: Dutch/)
})

test('booking: flight not booked and a cruise ship are written into the notes', async () => {
  const flight = backendWith()
  await flight.backend.createBooking({ booking: { ...bookingInput, flightNotBooked: true, flightNumber: '', airline: '' } })
  const flightBody = flight.nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.match(flightBody.customer.notes, /Flight: not booked yet, details pending/)
  assert.equal('flightNumber' in flightBody, false)
  assert.doesNotMatch(flightBody.customer.notes, /Airline:/)

  const cruise = backendWith()
  await cruise.backend.createBooking({ booking: { ...bookingInput, pickupLocation: 'Cruise ship terminal', returnLocation: 'Cruise ship terminal', cruiseShipName: 'Carnival Horizon', luggageCount: undefined } })
  const cruiseBody = cruise.nomora.calls.find((entry) => entry.path === 'class-booking').body
  assert.match(cruiseBody.customer.notes, /Cruise ship: Carnival Horizon/)
  assert.equal(cruiseBody.pickupLocationId, 'cruise-ship-terminal')
  assert.equal('flightNumber' in cruiseBody, false)
  assert.equal('luggageCount' in cruiseBody, false)
  assert.doesNotMatch(cruiseBody.customer.notes, /Flight arrival/)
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

test('booking: when Nomora saves another total, that figure is shown and the difference is logged', async () => {
  const nomora = fakeNomora({
    'class-booking': () => ({ status: 201, body: { success: true, bookingId: 'b3', bookingReference: 'TOTAL001', totalPrice: 203.3, fees: [], vatOnTop: { ratePercent: 7, netTotal: 190, vatAmount: 13.3, grossTotal: 203.3 } } }),
  })
  const { backend } = backendWith({ nomora })
  const logged = []
  const original = console.error
  console.error = (line) => logged.push(String(line))
  let booking
  try {
    booking = await backend.createBooking({ booking: bookingInput })
  } finally {
    console.error = original
  }
  assert.equal(booking.totalPrice, 203.3)
  assert.equal(booking.subtotalPrice, 190)
  assert.equal(booking.estimatedTax, 13.3)
  const entry = logged.map((line) => JSON.parse(line)).find((line) => line.message === 'nomora_total_mismatch')
  assert.deepEqual({ quoted: entry.quoted, saved: entry.saved, bookingReference: entry.bookingReference }, { quoted: 197.95, saved: 203.3, bookingReference: 'TOTAL001' })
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

  const other = await refusal(() => ({ status: 400, body: { error: 'One of the selected add-ons is no longer available' } }))
  assert.deepEqual([other.error.statusCode, other.error.message], [400, 'One of the selected add-ons is no longer available'])

  for (const result of [rules, past, fee, other]) assert.equal(result.error.expose, true)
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
  assert.match(stock.error.message, /Insufficient stock/)
})

test('refusals: 429 passes on with its Retry-After; a reused key asks for a fresh send', async () => {
  const limited = await refusal(() => ({ status: 429, headers: { 'Retry-After': '600' }, body: { error: 'This website has sent too many bookings for now. Please try again later.', code: 'TOO_MANY_BOOKINGS' } }))
  assert.deepEqual([limited.error.statusCode, limited.error.publicCode, limited.error.message, limited.error.retryAfter], [429, 'TOO_MANY_BOOKINGS', NOMORA_MESSAGES.tooMany, 600])
  assert.equal(limited.nomora.count('class-booking'), 1)

  const reused = await refusal(() => ({ status: 422, body: { error: 'This Idempotency-Key was already used with a different request', code: 'IDEMPOTENCY_KEY_REUSED' } }))
  assert.deepEqual([reused.error.statusCode, reused.error.publicCode, reused.error.message], [409, 'IDEMPOTENCY_KEY_REUSED', NOMORA_MESSAGES.changed])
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
