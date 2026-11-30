import assert from 'node:assert/strict'
import test from 'node:test'
import * as bookingApi from '../src/lib/bookingApi.js'
import { translateText } from '../src/lib/i18n.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { NOMORA_RECEIPT_KEY, PENDING_BOOKING_KEY, availabilityQuery, cardFeeNotice, carsWithRemoteAvailability, clearNomoraReceipt, clearPendingBooking, isNomoraBooking, pendingBooking, promisesRequestEmail, taxLabel, pendingRemoteQuote, readNomoraReceipt, receiptForStorage, remoteQuoteTrip, saveNomoraReceipt, usesNomoraPricing } from '../src/lib/nomoraPricing.js'
import { NOMORA_MESSAGES } from '../server/nomoraBackend.mjs'
import { UNPRICED_RULE_NOTICES } from '../server/nomoraQuote.mjs'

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

test('the pending booking keeps its id and its lead event id across retries and a reload', () => {
  let ids = 0
  let events = 0
  const generateId = () => `id-${++ids}`
  const generateEventId = () => `booking-lead.${++events}`
  const storage = memoryStorage()
  const first = pendingBooking(storage, generateId, generateEventId)
  assert.deepEqual(first, { id: 'id-1', metaEventId: 'booking-lead.1' })
  assert.deepEqual(JSON.parse(storage.values.get(PENDING_BOOKING_KEY)), first)
  // A retry, a changed request and a reload (a new page reading the same
  // storage) all get the same pair: no new id, and the same Meta event id, so
  // the lead event after a retry matches the one the server already sent.
  assert.deepEqual(pendingBooking(storage, generateId, generateEventId), first)
  assert.deepEqual(pendingBooking(memoryStorage(Object.fromEntries(storage.values)), generateId, generateEventId), first)
  assert.deepEqual([ids, events], [1, 1])

  // Only a definite answer ends it; the next booking gets a new pair.
  clearPendingBooking(storage)
  assert.equal(storage.values.has(PENDING_BOOKING_KEY), false)
  assert.deepEqual(pendingBooking(storage, generateId, generateEventId), { id: 'id-2', metaEventId: 'booking-lead.2' })

  // A stored value that cannot be used is replaced.
  assert.equal(pendingBooking(memoryStorage({ [PENDING_BOOKING_KEY]: 'not json' }), generateId, generateEventId).id, 'id-3')
  assert.equal(pendingBooking(memoryStorage({ [PENDING_BOOKING_KEY]: JSON.stringify({ id: 'has space', metaEventId: 'x' }) }), generateId, generateEventId).id, 'id-4')
  assert.equal(pendingBooking(memoryStorage({ [PENDING_BOOKING_KEY]: JSON.stringify({ id: 'kept-id' }) }), generateId, generateEventId).id, 'id-5', 'an id without its event id is not half-reused')
  // Blocked storage still yields a pair; the form keeps it in memory.
  assert.equal(pendingBooking(blockedStorage, generateId, generateEventId).id, 'id-6')
  assert.equal(pendingBooking(null, generateId, generateEventId).id, 'id-7')
  assert.doesNotThrow(() => clearPendingBooking(blockedStorage))
})

test('the stored receipt holds only what the confirmation page prints, and only for its own id', () => {
  const storage = memoryStorage()
  const saved = {
    id: 'KQ7M2XPA',
    requestKind: 'inquiry',
    carId: 'c1',
    vehicleName: 'Compact',
    pickupDate: '2026-12-02',
    pickupTime: '10:00',
    returnDate: '2026-12-05',
    returnTime: '10:00',
    pickupLocation: 'NextGen Rental Office Walk-In',
    returnLocation: 'Return at our office',
    customerName: 'Jane Traveler',
    customerEmail: 'jane@example.com',
    customerWhatsapp: '+1 555 123 4567',
    driverAge: '34',
    passengerCount: 2,
    paymentMethod: 'Cash',
    preferredLanguage: 'English',
    notes: 'Line one\nLine two',
    referral: { partnerName: 'Hotel X', code: 'HOTELX', discountAmount: 16.5, commissionAmount: 9 },
    addons: ['after-hours', 'beach-chairs'],
    pricingLineItems: [
      { type: 'vehicle_days', label: 'Vehicle rental (3 days × $55)', quantity: 3, unitPrice: 55, total: 165, startDate: '2026-12-02', endDate: '2026-12-04' },
      { type: 'hotel_delivery', label: 'Hotel/Airbnb car delivery', quantity: 1, unitPrice: 0, total: 0, unpriced: true },
      { type: 'credit_card_fee', label: 'Credit card processing fee (3.5%)', quantity: 1, unitPrice: 0.035, total: 6.48, feeId: 'fee-1' },
    ],
    subtotalPrice: 185,
    estimatedTax: 12.95,
    creditCardFee: 6.48,
    totalPrice: 204.43,
    carTotal: 185,
    days: 3,
    // Not printed on the receipt: none of this may reach browser storage.
    nomoraBookingId: 'b0000000-0000-4000-8000-000000000001',
    websiteRequestId: 'a1b2c3d4-e5f',
    analyticsClientId: 'GA1.2.123.456',
    attribution: { last_touch: { source: 'google', medium: 'cpc' }, client_id: 'GA1.2.123.456' },
    metaLeadEventId: 'booking-lead.1',
    metaMarketingConsent: true,
    dailyRates: [{ date: '2026-12-02', rate: 55 }],
    cancellationPolicy: { cutoffHours: 72 },
    addonDetails: [{ id: 'beach-chairs', total: 15 }],
    vehicleImage: '/assets/fleet-compact.webp',
  }
  saveNomoraReceipt(storage, saved)
  const stored = JSON.parse(storage.values.get(NOMORA_RECEIPT_KEY))
  for (const dropped of ['nomoraBookingId', 'websiteRequestId', 'analyticsClientId', 'attribution', 'metaLeadEventId', 'metaMarketingConsent', 'dailyRates', 'cancellationPolicy', 'addonDetails', 'vehicleImage']) {
    assert.equal(dropped in stored, false, `${dropped} is not stored`)
  }
  assert.deepEqual(stored.referral, { partnerName: 'Hotel X', code: 'HOTELX' })
  assert.deepEqual(stored.pricingLineItems, [
    { type: 'vehicle_days', label: 'Vehicle rental (3 days × $55)', total: 165 },
    { type: 'hotel_delivery', label: 'Hotel/Airbnb car delivery', total: 0, unpriced: true },
    { type: 'credit_card_fee', label: 'Credit card processing fee (3.5%)', total: 6.48, feeId: 'fee-1' },
  ])
  assert.deepEqual(stored, receiptForStorage(saved))
  for (const kept of ['id', 'requestKind', 'customerName', 'customerEmail', 'customerWhatsapp', 'notes', 'totalPrice', 'subtotalPrice', 'estimatedTax', 'creditCardFee', 'pickupDate', 'returnTime', 'paymentMethod']) {
    assert.deepEqual(stored[kept], saved[kept], `${kept} is kept for the receipt`)
  }

  // A reload: the stored booking list does not have it, the entry does.
  assert.deepEqual(readNomoraReceipt(memoryStorage(Object.fromEntries(storage.values)), 'KQ7M2XPA'), stored)
  assert.equal(readNomoraReceipt(storage, 'OTHER123'), null)
  assert.equal(readNomoraReceipt(storage, ''), null)
  assert.equal(readNomoraReceipt(memoryStorage(), 'KQ7M2XPA'), null, 'switch off: nothing was stored, nothing is read')
  assert.equal(readNomoraReceipt(memoryStorage({ [NOMORA_RECEIPT_KEY]: '{broken' }), 'KQ7M2XPA'), null)
  assert.equal(readNomoraReceipt(blockedStorage, 'KQ7M2XPA'), null)
  assert.doesNotThrow(() => saveNomoraReceipt(blockedStorage, saved))
  saveNomoraReceipt(storage, { totalPrice: 1 })
  assert.equal(readNomoraReceipt(storage, 'KQ7M2XPA').totalPrice, 204.43, 'a receipt without an id replaces nothing')

  // A new booking drops it.
  clearNomoraReceipt(storage)
  assert.equal(storage.values.has(NOMORA_RECEIPT_KEY), false)
  assert.equal(readNomoraReceipt(storage, 'KQ7M2XPA'), null)
  assert.doesNotThrow(() => clearNomoraReceipt(blockedStorage))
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

test('the request email is promised only when Nomora\'s kind is request', () => {
  // The request email is promised for Nomora's `request` only.
  assert.equal(promisesRequestEmail({ pricingSource: 'nomora', requestKind: 'request' }), true)
  assert.equal(promisesRequestEmail({ pricingSource: 'nomora', requestKind: 'inquiry' }), false)
  assert.equal(promisesRequestEmail({ pricingSource: 'nomora', requestKind: 'booking' }), false)
  // A booking the site stored itself has no kind: its receipt reads as before.
  assert.equal(promisesRequestEmail({ id: 'abc123', status: 'pending' }), true)
  assert.equal(promisesRequestEmail(null), true)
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
    'Check again',
    'Priced by our team',
    'Price in the next step',
    'Price adjustment',
    'Location fee',
    ...Object.values(UNPRICED_RULE_NOTICES),
    'This vehicle may not be free at your times. You can still send the request and our team will contact you.',
    'We received your request. Our team will contact you to confirm availability.',
    'Request received. Our team will contact you to confirm availability.',
    'Choose your dates and vehicle before applying a code.',
    'Choose a vehicle first.',
    'Choose valid pickup and return times.',
    'First name and last name are required.',
    'Promo code',
  ]
  for (const text of strings) {
    for (const locale of ['es', 'nl']) assert.notEqual(translateText(text, locale), text, `${locale}: "${text}"`)
  }
  // The hours row of the stored-price site was English on these pages and stays so.
  assert.equal(translateText('3 hours × $11', 'es'), '3 hours × $11')
  assert.equal(translateText('3 hours × $11', 'nl'), '3 hours × $11')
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

test('where a saved booking is kept follows the answer, not the mode the page loaded with', () => {
  // A tab that loaded before the switch gets a Nomora answer: it is a Nomora
  // booking all the same, so it stays out of the stored booking list.
  assert.equal(isNomoraBooking({ id: 'KQ7M2XPA', pricingSource: 'nomora' }), true)
  // A tab that loaded in Nomora mode gets a stored booking back (switch turned
  // off since): it goes into the list as it always did.
  assert.equal(isNomoraBooking({ id: 'abc123', status: 'pending', source: 'website' }), false)
  assert.equal(isNomoraBooking({ id: 'abc123', pricingSource: 'd1' }), false)
  assert.equal(isNomoraBooking(null), false)
  assert.equal(isNomoraBooking(undefined), false)
})

test('the tax row carries the quote\'s rate in Nomora mode and stays "Taxes (7%)" on the stored-price site', () => {
  // Nomora mode: the rate on the quote, and on the receipt.
  assert.equal(taxLabel({ pricingSource: 'nomora', taxRatePercent: 7 }), 'Taxes (7%)')
  assert.equal(taxLabel({ pricingSource: 'nomora', taxRatePercent: 6 }), 'Taxes (6%)')
  assert.equal(taxLabel({ pricingSource: 'nomora', taxRatePercent: 7.5 }), 'Taxes (7.5%)')
  assert.equal(taxLabel(receiptForStorage({ id: 'KQ7M2XPA', pricingSource: 'nomora', taxRatePercent: 6, pricingLineItems: [] })), 'Taxes (6%)')
  // The site's own quote has no source and no rate field: the label is as before.
  const local = calculateRentalQuote({ car: { pricePerDay: 55 }, pickupDate: '2026-12-02', returnDate: '2026-12-05' })
  assert.equal(taxLabel(local), 'Taxes (7%)')
  assert.equal(taxLabel({ id: 'abc123', estimatedTax: 12.95 }), 'Taxes (7%)')
  assert.equal(taxLabel({ taxRatePercent: 6 }), 'Taxes (7%)', 'a rate alone does not make it a Nomora quote')
  assert.equal(taxLabel({ pricingSource: 'nomora', taxRatePercent: 0 }), 'Taxes (7%)')
  assert.equal(taxLabel(null), 'Taxes (7%)')

  // The 7% label translates as it did; another rate now translates too.
  assert.equal(translateText('Taxes (7%)', 'es'), 'Impuestos (7%)')
  assert.equal(translateText('Taxes (7%)', 'nl'), 'Belastingen (7%)')
  assert.equal(translateText('Taxes (6%)', 'es'), 'Impuestos (6%)')
  assert.equal(translateText('Taxes (6%)', 'nl'), 'Belastingen (6%)')
  assert.equal(translateText('Taxes (7.5%)', 'es'), 'Impuestos (7.5%)')
})
