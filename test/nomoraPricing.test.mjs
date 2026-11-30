import assert from 'node:assert/strict'
import test from 'node:test'
import * as bookingApi from '../src/lib/bookingApi.js'
import { translateText } from '../src/lib/i18n.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { NOMORA_RECEIPT_KEY, PENDING_BOOKING_KEY, availabilityQuery, cardFeeNotice, carsWithRemoteAvailability, clearPendingBookingId, isInquiry, pendingBookingId, pendingRemoteQuote, readNomoraReceipt, remoteQuoteTrip, saveNomoraReceipt, usesNomoraPricing } from '../src/lib/nomoraPricing.js'
import { NOMORA_MESSAGES } from '../server/nomoraBackend.mjs'

test('the frontend is in Nomora mode only when site data says so', () => {
  assert.equal(usesNomoraPricing('nomora'), true)
  assert.equal(usesNomoraPricing(''), false)
  assert.equal(usesNomoraPricing(undefined), false)
  assert.equal(usesNomoraPricing('d1'), false)
})

test('the pending quote has every field the summary reads, all at zero', () => {
  const pending = pendingRemoteQuote({ minimumRentalCharge: 185, actualRentalDays: 3 })
  const local = calculateRentalQuote({ car: { pricePerDay: 55 }, pickupDate: '2026-12-02', returnDate: '2026-12-05' })
  for (const key of Object.keys(local)) assert.ok(key in pending, `pending.${key} is present`)
  assert.equal(pending.pending, true)
  assert.equal(pending.total, 0)
  assert.deepEqual(pending.lineItems, [])
  assert.equal(pending.actualRentalDays, 3)
  assert.equal(pending.minimumChargeApplied, false, 'no minimum notice before a price exists')
})

test('the quote request is stable for one trip and changes with anything that moves the price', () => {
  const base = { carId: 'c1', pickupDate: '2026-12-02', pickupTime: '10:00', returnDate: '2026-12-05', returnTime: '10:00', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Return at our office', driverAge: 30, paymentMethod: 'Cash', addons: ['beach-chairs', 'child-seat'], addonQuantities: { 'beach-chairs': 2, stale: 9 } }
  const first = JSON.stringify(remoteQuoteTrip(base))
  const reordered = JSON.stringify(remoteQuoteTrip({ ...base, addons: ['child-seat', 'beach-chairs', 'child-seat'] }))
  assert.equal(first, reordered, 'the order of ticking add-ons does not ask for a new price')
  assert.deepEqual(remoteQuoteTrip(base).addonQuantities, { 'beach-chairs': 2, 'child-seat': 1 })
  assert.equal(remoteQuoteTrip(base).driverAge, '30')

  for (const change of [{ returnTime: '18:00' }, { paymentMethod: 'Credit' }, { driverAge: 23 }, { addonQuantities: { 'beach-chairs': 3 } }, { luggageTransferPickup: true }, { referralCode: 'HOTELX' }, { returnLocation: 'Hotel/Airbnb Pick-up' }]) {
    assert.notEqual(JSON.stringify(remoteQuoteTrip({ ...base, ...change })), first, `${Object.keys(change)[0]} changes the request`)
  }
  assert.equal(remoteQuoteTrip({ ...base, carId: '' }), null)
  assert.equal(remoteQuoteTrip({ ...base, pickupTime: '', returnTime: '' }).pickupTime, '08:00')
})

test('vehicle availability marks sold-out cars and carries the day rate', () => {
  const cars = [{ id: 'c1', pricePerDay: 50, soldOut: true }, { id: 'c2', pricePerDay: 60 }, { id: 'c3', pricePerDay: 69 }]
  const marked = carsWithRemoteAvailability(cars, { cars: [{ id: 'c1', dailyRate: 55, soldOut: false }, { id: 'c2', dailyRate: null, soldOut: true }] })
  assert.deepEqual(marked.map((car) => [car.id, car.soldOut, car.remoteDailyRate]), [['c1', false, 55], ['c2', true, null], ['c3', false, null]])
  // Before the answer arrives nothing is sold out.
  assert.deepEqual(carsWithRemoteAvailability(cars, null).map((car) => car.soldOut), [false, false, false])
})

// A stand-in for the browser's sessionStorage.
function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => { values.set(key, String(value)) },
    removeItem: (key) => { values.delete(key) },
    values,
  }
}
const blockedStorage = {
  getItem() { throw new Error('blocked') },
  setItem() { throw new Error('blocked') },
  removeItem() { throw new Error('blocked') },
}

test('the pending booking id survives retries and a reload, until a booking comes back', () => {
  let counter = 0
  const generate = () => `id-${++counter}`
  const storage = memoryStorage()
  const first = pendingBookingId(storage, generate)
  assert.equal(first, 'id-1')
  assert.equal(storage.values.get(PENDING_BOOKING_KEY), 'id-1')
  // A retry, a changed request and a reload (a new page reading the same
  // storage) all get the same id: no new one is started.
  assert.equal(pendingBookingId(storage, generate), 'id-1')
  assert.equal(pendingBookingId(memoryStorage(Object.fromEntries(storage.values)), generate), 'id-1')
  assert.equal(counter, 1)

  // Only a definite answer ends it.
  clearPendingBookingId(storage)
  assert.equal(storage.values.has(PENDING_BOOKING_KEY), false)
  assert.equal(pendingBookingId(storage, generate), 'id-2')

  // A stored value that could not be an Idempotency-Key is replaced.
  assert.equal(pendingBookingId(memoryStorage({ [PENDING_BOOKING_KEY]: 'has space' }), generate), 'id-3')
  // Blocked storage still yields an id; the form keeps it in memory.
  assert.equal(pendingBookingId(blockedStorage, generate), 'id-4')
  assert.equal(pendingBookingId(null, generate), 'id-5')
  assert.doesNotThrow(() => clearPendingBookingId(blockedStorage))
})

test('the receipt is kept in its own storage entry and read back only for its own id', () => {
  const storage = memoryStorage()
  const receipt = { id: 'KQ7M2XPA', customerEmail: 'jane@example.com', totalPrice: 197.95, requestKind: 'request', pricingLineItems: [{ type: 'vehicle_days', label: 'Vehicle rental (3 days × $55)', total: 165 }] }
  saveNomoraReceipt(storage, receipt)
  assert.ok(storage.values.has(NOMORA_RECEIPT_KEY))
  // A reload: the stored booking list no longer has it, the entry does.
  assert.deepEqual(readNomoraReceipt(memoryStorage(Object.fromEntries(storage.values)), 'KQ7M2XPA'), receipt)
  assert.equal(readNomoraReceipt(storage, 'OTHER123'), null)
  assert.equal(readNomoraReceipt(storage, ''), null)
  assert.equal(readNomoraReceipt(memoryStorage(), 'KQ7M2XPA'), null, 'switch off: nothing was stored, nothing is read')
  assert.equal(readNomoraReceipt(memoryStorage({ [NOMORA_RECEIPT_KEY]: '{broken' }), 'KQ7M2XPA'), null)
  assert.equal(readNomoraReceipt(blockedStorage, 'KQ7M2XPA'), null)
  assert.doesNotThrow(() => saveNomoraReceipt(blockedStorage, receipt))
  saveNomoraReceipt(storage, { totalPrice: 1 })
  assert.equal(readNomoraReceipt(storage, 'KQ7M2XPA').totalPrice, 197.95, 'a receipt without an id replaces nothing')
})

test('availability asks by dates until the times are known, then by times', () => {
  const trip = { pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '08:00', returnTime: '08:00' }
  assert.deepEqual(availabilityQuery({ ...trip, timesKnown: false }), { pickup: '2026-12-02', ret: '2026-12-05' })
  assert.deepEqual(availabilityQuery({ ...trip, timesKnown: true }), { pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '08:00', returnTime: '08:00' })
  // A change of either time is a new question.
  const key = (query) => JSON.stringify(availabilityQuery(query))
  assert.notEqual(key({ ...trip, timesKnown: true, returnTime: '17:30' }), key({ ...trip, timesKnown: true }))
  assert.notEqual(key({ ...trip, timesKnown: true, pickupTime: '09:00' }), key({ ...trip, timesKnown: true }))
  assert.equal(key({ ...trip, timesKnown: false, returnTime: '17:30' }), key({ ...trip, timesKnown: false }))
  // One missing time is not "both known".
  assert.deepEqual(availabilityQuery({ ...trip, pickupTime: '', timesKnown: true }), { pickup: '2026-12-02', ret: '2026-12-05' })
  assert.equal(availabilityQuery({ pickup: '', ret: '2026-12-05' }), null)
})

test('an inquiry is told apart from a request by Nomora\'s kind', () => {
  assert.equal(isInquiry({ requestKind: 'inquiry' }), true)
  assert.equal(isInquiry({ requestKind: 'request' }), false)
  assert.equal(isInquiry({}), false, 'a stored D1 booking is never an inquiry')
  assert.equal(isInquiry(null), false)
})

test('the card fee notice shows only when card is chosen and no fee is in the total', () => {
  assert.equal(cardFeeNotice({ cardFee: { requested: false, applied: false } }), '')
  assert.equal(cardFeeNotice({ cardFee: { requested: true, applied: true } }), '')
  assert.equal(cardFeeNotice({}), '')
  assert.match(cardFeeNotice({ cardFee: { requested: true, applied: false, reason: 'not_configured' } }), /not included in this total/)
})

test('the browser API sends the trip with a promo check only in Nomora mode, and exposes error codes', async () => {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init })
    if (String(url).startsWith('/api/quote')) return new Response(JSON.stringify({ error: 'Slow down', code: 'TOO_MANY_BOOKINGS' }), { status: 429 })
    return new Response(JSON.stringify({ referral: { code: 'HOTELX' }, cars: [] }), { status: 200 })
  }
  try {
    await bookingApi.validateReferralCode('HOTELX')
    assert.equal(calls[0].init.body, JSON.stringify({ code: 'HOTELX' }), 'unchanged with the switch off')
    await bookingApi.validateReferralCode('HOTELX', { carId: 'c1' })
    assert.deepEqual(JSON.parse(calls[1].init.body), { code: 'HOTELX', trip: { carId: 'c1' } })

    await bookingApi.fetchVehicleAvailability({ pickup: '2026-12-02', ret: '2026-12-05' })
    assert.equal(calls[2].url, '/api/availability?pickup=2026-12-02&return=2026-12-05')

    await assert.rejects(bookingApi.fetchRentalQuote({ carId: 'c1' }), (error) => error.message === 'Slow down' && error.code === 'TOO_MANY_BOOKINGS' && error.status === 429 && error.body.code === 'TOO_MANY_BOOKINGS')
    await bookingApi.fetchVehicleAvailability({ pickup: '2026-12-02', ret: '2026-12-05', pickupTime: '09:00', returnTime: '17:30' })
    assert.equal(calls[4].url, '/api/availability?pickup=2026-12-02&return=2026-12-05&pickupTime=09%3A00&returnTime=17%3A30')
    assert.deepEqual(JSON.parse(calls[3].init.body), { trip: { carId: 'c1' } })
  } finally {
    globalThis.fetch = original
  }
})

test('Spanish and Dutch have every new string, and price lines keep translating', () => {
  const strings = [
    ...Object.values(NOMORA_MESSAGES),
    'Updating price…',
    'Updating prices…',
    'We could not load the price. Please try again.',
    'The price is still updating. Please try again in a moment.',
    'The card processing fee is not included in this total. It is added when you pay by card.',
    'One of the selected extras is not available for this vehicle and was left out of the total.',
    'We could not check availability. Please try again.',
    'Try again',
    'This vehicle may not be free at your times. You can still send the request and our team will contact you.',
    'We received your request. Our team will contact you to confirm availability.',
    'Request received. Our team will contact you to confirm availability.',
    'Adjustment',
    'Choose your dates and vehicle before applying a code.',
    'Choose a vehicle first.',
    'Choose valid pickup and return times.',
    'First name and last name are required.',
    'Promo code',
  ]
  for (const text of strings) {
    for (const locale of ['es', 'nl']) assert.notEqual(translateText(text, locale), text, `${locale}: "${text}"`)
  }
  assert.equal(translateText('3 hours × $11', 'es'), '3 horas × $11')
  assert.equal(translateText('1 hour × $11', 'es'), '1 hora × $11')
  assert.equal(translateText('3 hours × $11', 'nl'), '3 uur × $11')
  assert.equal(translateText('2 hours × $10 (Daily maximum)', 'es'), '2 horas × $10 (máximo diario)')
  assert.equal(translateText('Credit card processing fee (3.5%)', 'es'), 'Cargo por procesamiento de tarjeta de crédito (3,5 %)')
  assert.equal(translateText('Credit card processing fee (4%)', 'nl'), 'Creditcardverwerkingskosten (4%)')
  assert.equal(translateText('Vehicle rental (3 days × $55)', 'es'), 'Alquiler del vehículo (3 días × $55)')
  assert.equal(translateText('Referral discount (HOTELX)', 'nl'), 'Korting via code (HOTELX)')
  // The minimum line now quotes the real figure, cents included.
  assert.equal(translateText('Minimum charge adjustment (to $185.50)', 'es'), 'Ajuste por cargo mínimo (hasta $185.50)')
  assert.equal(translateText('Minimum charge adjustment (to $185.50)', 'nl'), 'Aanpassing minimumtarief (tot $185.50)')
  assert.equal(translateText('This 3-day request is priced at our $185.50 minimum vehicle charge.', 'es'), 'Esta solicitud de 3 días se calcula con nuestro cargo mínimo de $185.50 por vehículo.')
})
