import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { dropoffLocationOptions, pickupLocationOptions } from '../src/lib/bookingLocations.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { nomoraPickupLocationSlug, nomoraReturnLocationSlug } from '../server/nomoraBackend.mjs'
import { NOMORA_CUSTOMER_ADDONS, NOMORA_RULE_ITEMS, findNomoraItem } from '../server/nomoraConfig.mjs'
import { applyVatOnTop, priceQuotableFees, quoteFeeBaseAmounts } from '../server/nomoraMoney.mjs'
import { composeNomoraQuote } from '../server/nomoraQuote.mjs'

// Answers Nomora's production API gave on 2026-11-30 (GET, read-only).
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/nomora/${name}.json`, import.meta.url), 'utf8'))
const bookingConfig = fixture('booking-config-compact').data
const equipment = bookingConfig.equipment
const threeDays = fixture('pricing-quote-compact-3-days')
const threeDaysLate = fixture('pricing-quote-compact-3-days-late-return')
const threeDaysWithAddons = fixture('pricing-quote-compact-3-days-with-addons')
const oneDay = fixture('pricing-quote-compact-1-day')
const seasonHotel = fixture('pricing-quote-compact-season-hotel')
const locations = fixture('locations').data

const itemId = (name) => findNomoraItem(equipment, name).id
const settings = {
  minimumRentalCharge: 185,
  hotelDeliveryIncluded: true,
  hotelCollectionIncluded: false,
  hotelDeliveryFee: 20,
  hotelCollectionFee: 20,
  hotelServiceSeasons: [{ id: 'high', startDate: '2026-12-10', endDate: '2027-01-10', deliveryFee: 25, collectionFee: 25, enabled: true }],
}
const officeTrip = {
  pickupDate: '2026-12-02',
  pickupTime: '10:00',
  returnDate: '2026-12-05',
  returnTime: '10:00',
  pickupLocation: 'NextGen Rental Office Walk-In',
  returnLocation: 'Return at our office',
  driverAge: '30',
  paymentMethod: 'Cash',
}
const cardFee = {
  feeId: '0b9f3a52-6c1d-4e0a-9d1b-2f6f5a7c1e11',
  description: 'Card fee (3.5%)',
  calculation: 'percentage',
  rate: 3.5,
  appliesTo: ['rent', 'addons', 'insurance', 'location', 'charges'],
  fixedAmount: null,
  onlinePaymentOnly: false,
}

function compose(trip = {}, options = {}) {
  return composeNomoraQuote({ trip: { ...officeTrip, ...trip }, car: {}, pricing: threeDays, equipment, settings, ...options })
}

const addonsSent = (result) => Object.fromEntries(result.nomora.addons.map((addon) => [addon.itemId, addon.quantity]))
const lines = (result) => result.quote.lineItems.map((line) => [line.type, line.label, line.total])

test('the config tables cover every pickup and return option, with slugs Nomora has', () => {
  const known = new Set(locations.map((location) => location.id))
  for (const option of pickupLocationOptions) {
    assert.ok(known.has(nomoraPickupLocationSlug(option)), `pickup option "${option}" maps to a Nomora location`)
  }
  for (const option of dropoffLocationOptions) {
    assert.ok(known.has(nomoraReturnLocationSlug(option)), `return option "${option}" maps to a Nomora location`)
  }
  assert.equal(nomoraReturnLocationSlug('Hotel/Airbnb Pickup'), 'hotel-airbnb-pick-up-2', 'the older spelling still maps')
  assert.equal(nomoraPickupLocationSlug('Somewhere else'), '')
})

test('every add-on and rule item in the config table exists in Nomora by name', () => {
  for (const name of Object.values(NOMORA_RULE_ITEMS)) assert.ok(findNomoraItem(equipment, name), `Nomora has "${name}"`)
  for (const addon of NOMORA_CUSTOMER_ADDONS) assert.ok(findNomoraItem(equipment, addon.item), `Nomora has "${addon.item}"`)
  assert.equal(findNomoraItem(equipment, 'Child Seat').name, 'Child Seat (Subject To Availability)')
  assert.equal(findNomoraItem(equipment, 'Hotel Collection').name, 'Hotel Collection (Dec 10 – Jan 10)')
  assert.equal(findNomoraItem(equipment, 'Delivery').name, 'Delivery', 'the plain name wins over "Hotel Delivery (…)"')
  assert.equal(findNomoraItem(equipment, 'Snorkel set'), null)
})

test('tax and totals match what Nomora itself answered for the same trips', () => {
  // With no site charge on top, the total is Nomora's own totalWithFees.
  for (const pricing of [threeDays, threeDaysLate, oneDay, seasonHotel]) {
    const { quote } = composeNomoraQuote({ trip: officeTrip, pricing, equipment, settings: { ...settings, minimumRentalCharge: 0 } })
    assert.equal(quote.subtotal, pricing.quote.totalPrice)
    assert.equal(quote.estimatedTax, pricing.vatOnTop.vatAmount)
    assert.equal(quote.total, pricing.totalWithFees)
  }
  // Add-on lines priced here equal the lines Nomora priced for the same picks.
  const withAddons = composeNomoraQuote({
    trip: { ...officeTrip, pickupTime: '07:00' },
    selectedAddonIds: ['beach-chairs'],
    pricing: threeDays,
    equipment,
    settings: { ...settings, minimumRentalCharge: 0 },
  })
  assert.equal(withAddons.quote.addonTotal, threeDaysWithAddons.quote.equipmentTotal)
  assert.equal(withAddons.quote.subtotal, threeDaysWithAddons.quote.totalPrice)
  assert.equal(withAddons.quote.total, threeDaysWithAddons.totalWithFees)
})

test('a plain rental shows Nomora day lines and tops up to the minimum with the $1 item', () => {
  const result = compose()

  assert.deepEqual(lines(result), [
    ['vehicle_days', 'Vehicle rental (3 days × $55)', 165],
    ['minimum_charge', 'Minimum charge adjustment (to $185)', 20],
  ])
  assert.deepEqual(addonsSent(result), { [itemId('Minimum rental charge')]: 20 })
  assert.equal(result.quote.vehicleDaysTotal, 165)
  assert.equal(result.quote.minimumChargeTotal, 185)
  assert.equal(result.quote.minimumChargeApplied, true)
  assert.equal(result.quote.vehicleRentalTotal, 185)
  assert.equal(result.quote.subtotal, 185)
  assert.equal(result.quote.estimatedTax, 12.95)
  assert.equal(result.quote.total, 197.95)
  assert.equal(result.quote.actualRentalDays, 3)
  assert.deepEqual(result.quote.dailyRates, [
    { date: '2026-12-02', rate: 55 },
    { date: '2026-12-03', rate: 55 },
    { date: '2026-12-04', rate: 55 },
  ])
  assert.deepEqual(result.quote.cancellationCharge, { vehicleRate: 55, tax: 3.85, total: 58.85 })
  assert.deepEqual(result.missingItems, [])
})

test('the answer has every field calculateRentalQuote returns', () => {
  const local = calculateRentalQuote({ car: { pricePerDay: 55 }, pickupDate: '2026-12-02', returnDate: '2026-12-05' })
  const remote = compose().quote
  for (const key of Object.keys(local)) assert.ok(key in remote, `quote.${key} is present`)
})

test('a rental at or above the minimum takes no minimum item', () => {
  const result = composeNomoraQuote({ trip: { ...officeTrip, pickupDate: '2026-12-12', returnDate: '2026-12-15' }, pricing: seasonHotel, equipment, settings })
  assert.equal(result.quote.vehicleDaysTotal, 201)
  assert.equal(result.quote.minimumChargeAdjustment, 0)
  assert.equal(result.quote.minimumChargeApplied, false)
  assert.deepEqual(addonsSent(result), {})
})

test('a shortfall with cents is rounded up to a whole dollar', () => {
  // 10% off 165 leaves 148.50 of day charges: 36.50 short, so 37 of the $1 item.
  const result = compose({}, { promo: { code: 'HOTELX', promoCodeId: 'promo-1', discountType: 'percentage', discountValue: 10, rentalOnly: true } })

  assert.equal(result.quote.vehicleDiscount, 16.5)
  assert.equal(result.quote.minimumChargeAdjustment, 37)
  assert.deepEqual(addonsSent(result), { [itemId('Minimum rental charge')]: 37 })
  // The label states what the day charges really come to, not the $185 setting.
  assert.deepEqual(lines(result), [
    ['vehicle_days', 'Vehicle rental (3 days × $55)', 165],
    ['minimum_charge', 'Minimum charge adjustment (to $185.50)', 37],
    ['referral_discount', 'Referral discount (HOTELX)', -16.5],
  ])
  assert.equal(result.quote.minimumChargeTotal, 185.5)
  assert.equal(result.quote.minimumRentalCharge, 185)
  assert.equal(result.quote.subtotal, 185.5)
  assert.equal(result.quote.estimatedTax, 12.99)
  assert.equal(result.quote.total, 198.49)
  assert.equal(result.quote.vehicleRentalAfterDiscount, 185.5)
  assert.equal(result.quote.referralDiscountEligible, true)
  assert.equal(result.quote.referralDiscountLimitedByMinimum, true, 'the panel says the minimum took the discount back')
  assert.equal(result.nomora.promoCodeId, 'promo-1')
})

test('a discount on a rental above the minimum is kept in full', () => {
  const result = composeNomoraQuote({
    trip: { ...officeTrip, pickupDate: '2026-12-12', returnDate: '2026-12-15' },
    pricing: { ...seasonHotel, quote: { ...seasonHotel.quote, vehicleBaseCharge: 400, perUnitBreakdown: seasonHotel.quote.perUnitBreakdown.map((entry, index) => ({ ...entry, effectiveRate: index === 0 ? 134 : 133 })) } },
    equipment,
    settings,
    promo: { code: 'TENOFF', promoCodeId: 'promo-2', discountType: 'percentage', discountValue: 10, rentalOnly: true },
  })
  assert.equal(result.quote.vehicleDiscount, 40)
  assert.equal(result.quote.minimumChargeAdjustment, 0)
  assert.equal(result.quote.referralDiscountLimitedByMinimum, false)
  assert.equal(result.quote.subtotal, 360)
  assert.equal(result.quote.total, 385.2)
  assert.deepEqual(lines(result).slice(0, 2), [
    ['vehicle_days', 'Vehicle rental (1 day × $134)', 134],
    ['vehicle_days', 'Vehicle rental (2 days × $133)', 266],
  ])
})

test('a zero-discount twin code records the referral and discounts nothing', () => {
  const result = compose({}, { promo: { code: 'HOTELX', sentCode: 'HOTELX0', twinApplied: true, promoCodeId: 'twin-1', discountType: 'percentage', discountValue: 0, rentalOnly: true } })
  assert.equal(result.quote.vehicleDiscount, 0)
  assert.equal(result.quote.referralDiscountEligible, false)
  assert.equal(result.quote.total, 197.95)
  assert.equal(result.nomora.promoCodeId, 'twin-1')
  assert.equal(result.quote.lineItems.some((line) => line.type === 'referral_discount'), false)
})

test('a code that is not rental-only discounts the whole quote total, as class-booking does', () => {
  const result = compose({}, { promo: { code: 'TEN', promoCodeId: 'promo-3', discountType: 'fixed', discountValue: 10, rentalOnly: false } })
  assert.equal(result.quote.vehicleDiscount, 10)
  assert.equal(result.quote.minimumChargeAdjustment, 30)
  assert.equal(result.quote.subtotal, 185)
})

test('a whole-booking percentage code also discounts the top-up, so the top-up is solved for', () => {
  const wholeBooking = { code: 'ALL10', promoCodeId: 'promo-4', discountType: 'percentage', discountValue: 10, rentalOnly: false }
  // 165 of day charges. With q top-up units the quote total is 165 + q and
  // the discount a tenth of it. q = 40 leaves 184.50, q = 41 leaves 185.40.
  const plain = compose({}, { promo: wholeBooking })
  assert.equal(plain.quote.minimumChargeAdjustment, 41)
  assert.equal(plain.quote.vehicleDiscount, 20.6)
  assert.equal(plain.quote.minimumChargeTotal, 185.4)
  assert.ok(plain.quote.minimumChargeTotal >= 185, 'the day charges are never left below the minimum')
  assert.equal(plain.quote.subtotal, 185.4)
  assert.equal(plain.quote.total, 198.38)
  assert.equal(plain.quote.lineItems[1].label, 'Minimum charge adjustment (to $185.40)')
  assert.deepEqual(addonsSent(plain), { [itemId('Minimum rental charge')]: 41 })
  // One unit fewer would have left the day charges short.
  assert.ok(165 + 40 - Math.round((165 + 40) * 10) / 100 < 185)

  // Add-ons raise the discount too: quote total 219 + q, so q = 47.
  const withFee = compose({ driverAge: '23' }, { promo: wholeBooking })
  assert.equal(withFee.quote.minimumChargeAdjustment, 47)
  assert.equal(withFee.quote.vehicleDiscount, 26.6)
  assert.equal(withFee.quote.minimumChargeTotal, 185.4)
  assert.equal(withFee.quote.subtotal, 239.4)

  // A rental-only code of the same rate needs fewer units: 37.
  const rentalOnly = compose({}, { promo: { ...wholeBooking, rentalOnly: true } })
  assert.equal(rentalOnly.quote.minimumChargeAdjustment, 37)

  // A code that discounts the whole booking away cannot be topped up.
  const everything = compose({}, { promo: { ...wholeBooking, discountValue: 100 } })
  assert.equal(everything.quote.minimumChargeAdjustment, 0)
  assert.equal(everything.quote.subtotal, 0)
})

test('add-on lines are multiplied and summed unrounded, as Nomora does, and rounded once', () => {
  const chairs = itemId('Beach Chairs')
  const cooler = itemId('Beach Cooler')
  // Two rates with a third decimal. Nomora rounds the sum of the raw lines;
  // rounding each line first would give a different cent.
  const pricing = { ...threeDays, addonRates: { ...threeDays.addonRates, [chairs]: 1.115, [cooler]: 2.225 } }
  const result = compose({}, { selectedAddonIds: ['beach-chairs', 'beach-cooler'], pricing, settings: { ...settings, minimumRentalCharge: 0 } })
  const nomoraSum = Math.round((2.225 * 3 * 1 + 1.115 * 3 * 1) * 100) / 100
  const lineByLine = Math.round(2.225 * 3 * 100) / 100 + Math.round(1.115 * 3 * 100) / 100
  assert.notEqual(nomoraSum, Math.round(lineByLine * 100) / 100, 'the two ways of rounding disagree here')
  assert.equal(result.quote.subtotal, Math.round((165 + nomoraSum) * 100) / 100)
  assert.equal(result.quote.subtotal, 175.02)
  // Shown figures are rounded for display only.
  assert.deepEqual(result.addonDetails.map((addon) => [addon.id, addon.pricePerDay]), [['beach-cooler', 2.23], ['beach-chairs', 1.12]])
})

test('a driver aged 21 to 24 takes the Under 25 Fee per billed day', () => {
  for (const age of ['21', '24']) {
    const result = compose({ driverAge: age })
    assert.equal(result.quote.under25FeePerDay, 18)
    assert.equal(result.quote.under25FeeTotal, 54)
    assert.equal(addonsSent(result)[itemId('Under 25 Fee')], 1)
    assert.ok(lines(result).some(([type, label, total]) => type === 'under_25' && label === 'Under 25 fee (3 days × $18)' && total === 54))
    assert.equal(result.quote.subtotal, 239)
    assert.equal(result.quote.total, 255.73)
  }
  for (const age of ['25', '60', '']) {
    const result = compose({ driverAge: age })
    assert.equal(result.quote.under25FeeTotal, 0)
    assert.equal(itemId('Under 25 Fee') in addonsSent(result), false)
  }
  assert.equal(composeNomoraQuote({ trip: { ...officeTrip, driverAge: '22' }, car: { under25FeeEnabled: false }, pricing: threeDays, equipment, settings }).quote.under25FeeTotal, 0)
})

test('pickup or return outside 08:00 to 17:00 takes After Hours once per leg', () => {
  const afterHours = itemId('After Hours Pickup/Dropoff')
  assert.equal(afterHours in addonsSent(compose({ pickupTime: '08:00', returnTime: '17:00' })), false)

  const one = compose({ pickupTime: '07:30' })
  assert.equal(addonsSent(one)[afterHours], 1)
  assert.deepEqual(one.addonDetails[0], { id: 'after-hours', name: 'After Hours Pickup/Dropoff', label: 'After Hours Pickup/Dropoff (1 × $25)', quantity: 1, billingType: 'per-service', pricePerDay: 25, total: 25 })

  const both = compose({ pickupTime: '07:30', returnTime: '17:30' })
  assert.equal(addonsSent(both)[afterHours], 2)
  assert.ok(lines(both).some(([type, label, total]) => type === 'addon' && label === 'After Hours Pickup/Dropoff (2 × $25)' && total === 50))
  assert.equal(both.quote.addonTotal, 50)
  assert.equal(both.quote.subtotal, 235)
})

test('hotel collection outside the window is Pick-up/Drop-off; delivery is included', () => {
  const result = compose({ pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up' })

  assert.equal(result.quote.hotelDeliveryFee, 0)
  assert.equal(result.quote.hotelPickupFee, 20)
  assert.deepEqual(addonsSent(result), { [itemId('Pick-up/Drop-off')]: 1, [itemId('Minimum rental charge')]: 20 })
  assert.deepEqual(lines(result).slice(2), [
    ['hotel_delivery', 'Hotel/Airbnb car delivery — Included', 0],
    ['hotel_pickup', 'Hotel/Airbnb car collection', 20],
  ])
  assert.equal(result.quote.total, 219.35)
})

test('inside the window the season items go on: Hotel Delivery by pickup date, Hotel Collection by return date', () => {
  const trip = { ...officeTrip, pickupDate: '2026-12-12', pickupTime: '18:00', returnDate: '2026-12-15', returnTime: '07:00', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up' }
  const result = composeNomoraQuote({ trip, pricing: seasonHotel, equipment, settings })

  assert.deepEqual(addonsSent(result), {
    [itemId('After Hours Pickup/Dropoff')]: 2,
    [itemId('Hotel Delivery')]: 1,
    [itemId('Hotel Collection')]: 1,
  })
  assert.equal(result.quote.hotelDeliveryFee, 25)
  assert.equal(result.quote.hotelPickupFee, 25)
  assert.equal(result.quote.subtotal, 301)
  assert.equal(result.quote.estimatedTax, 21.07)
  assert.equal(result.quote.total, 322.07)

  // The window is per leg: pickup before it, return inside it.
  const straddling = composeNomoraQuote({ trip: { ...trip, pickupDate: '2026-12-09' }, pricing: seasonHotel, equipment, settings })
  assert.equal(straddling.quote.hotelDeliveryFee, 0)
  assert.equal(straddling.quote.hotelPickupFee, 25)

  // A switched-off window charges nothing extra.
  const off = composeNomoraQuote({ trip, pricing: seasonHotel, equipment, settings: { ...settings, hotelServiceSeasons: [{ ...settings.hotelServiceSeasons[0], enabled: false }] } })
  assert.equal(off.quote.hotelDeliveryFee, 0)
  assert.equal(off.quote.hotelPickupFee, 20)
})

test('the included switches still decide the standard hotel charges', () => {
  const charged = compose({ pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up' }, { settings: { ...settings, hotelDeliveryIncluded: false, hotelCollectionIncluded: true } })
  assert.equal(charged.quote.hotelDeliveryFee, 20)
  assert.equal(charged.quote.hotelPickupFee, 0)
  assert.equal(addonsSent(charged)[itemId('Delivery')], 1)
  assert.equal(itemId('Pick-up/Drop-off') in addonsSent(charged), false)
})

test('customer add-ons carry their quantities and bill per day or once, as Nomora types them', () => {
  const result = compose({}, {
    selectedAddonIds: ['beach-chairs', 'child-seat', 'additional-driver', 'beach-package', 'after-hours', 'unknown-addon'],
    addonQuantities: { 'beach-chairs': 2, 'beach-package': 3, 'child-seat': 'x' },
  })

  assert.deepEqual(addonsSent(result), {
    [itemId('Child Seat')]: 1,
    [itemId('Additional Driver')]: 1,
    [itemId('Beach Chairs')]: 2,
    [itemId('Beach Package')]: 1, // no quantity on this item in Nomora
    [itemId('Minimum rental charge')]: 20,
  })
  assert.deepEqual(result.addonDetails.map((addon) => [addon.id, addon.label, addon.quantity, addon.billingType, addon.total]), [
    ['child-seat', 'Child Seat (Subject To Availability) (3 days)', 1, 'daily', 15],
    ['additional-driver', 'Additional Driver (one-time)', 1, 'one-time', 0],
    ['beach-chairs', 'Beach Chairs x2 (3 days)', 2, 'daily', 30],
    ['beach-package', 'Beach Package (3 days)', 1, 'daily', 30],
  ])
  assert.equal(result.quote.addonTotal, 75)
  assert.equal(result.quote.subtotal, 260)
  assert.equal(result.quote.total, 278.2)
})

test('an add-on rate comes from addonRates, not from the catalogue price', () => {
  const chairs = itemId('Beach Chairs')
  const result = compose({}, { selectedAddonIds: ['beach-chairs'], pricing: { ...threeDays, addonRates: { ...threeDays.addonRates, [chairs]: 4 } } })
  assert.equal(result.addonDetails[0].total, 12)
  assert.equal(result.addonDetails[0].pricePerDay, 4)
})

test('an add-on the class does not offer is left out and reported', () => {
  const result = compose({}, { selectedAddonIds: ['beach-cooler'], equipment: equipment.filter((item) => item.name !== 'Beach Cooler') })
  assert.deepEqual(result.notices, [{ code: 'ADDON_UNAVAILABLE', addonId: 'beach-cooler', name: 'Beach Cooler' }])
  assert.equal(result.quote.addonTotal, 0)
})

test('luggage transfer: one way per direction, the round-trip item once for both', () => {
  const oneWay = itemId('Luggage Transfer (one way)')
  const roundTrip = itemId('Luggage Transfer (round trip)')

  const pickupOnly = compose({ luggageTransferPickup: true }, { luggageAddonId: 'a1788481865272' })
  assert.equal(addonsSent(pickupOnly)[oneWay], 1)
  assert.deepEqual(pickupOnly.addonDetails[0], {
    id: 'a1788481865272', name: 'Luggage Transfer', label: 'Luggage transfer (At pickup; 1 × $20)', quantity: 1, billingType: 'per-service', pricePerDay: 20, total: 20, directions: { pickup: true, return: false },
  })

  const returnOnly = compose({ luggageTransferReturn: true })
  assert.equal(returnOnly.addonDetails[0].label, 'Luggage transfer (At return; 1 × $20)')

  const both = compose({ luggageTransferPickup: true, luggageTransferReturn: true })
  assert.equal(addonsSent(both)[roundTrip], 1)
  assert.equal(oneWay in addonsSent(both), false)
  assert.equal(both.addonDetails[0].label, 'Luggage transfer (At pickup + At return; round trip — $35)')
  assert.equal(both.addonDetails[0].total, 35)
  assert.equal(both.quote.total, 235.4)

  // No round-trip item in Nomora: two one-way transfers instead.
  const noRoundTrip = compose({ luggageTransferPickup: true, luggageTransferReturn: true }, { equipment: equipment.filter((item) => item.id !== roundTrip) })
  assert.equal(addonsSent(noRoundTrip)[oneWay], 2)
  assert.equal(noRoundTrip.addonDetails[0].total, 40)
})

test('a later return is priced by Nomora: two free hours, then its hourly rate, and no site charge', () => {
  // 10:00 to 15:00 three days later. The car's own hourly settings are ignored.
  const result = composeNomoraQuote({
    trip: { ...officeTrip, returnTime: '15:00' },
    car: { hourlyRate: 99, gracePeriodHours: 0 },
    pricing: threeDaysLate,
    equipment,
    settings,
  })

  assert.equal(result.quote.vehicleDaysTotal, 165)
  assert.equal(result.quote.hourlyTotal, 33)
  assert.equal(result.quote.hourlyRate, 11)
  assert.equal(result.quote.billableExtraHours, 3)
  assert.equal(result.quote.freeGraceHours, 2)
  assert.equal(result.quote.hourlyDailyMaximumApplied, false)
  assert.deepEqual(lines(result), [
    ['vehicle_days', 'Vehicle rental (3 days × $55)', 165],
    ['minimum_charge', 'Minimum charge adjustment (to $185)', 20],
    ['free_hours', '2 hours → FREE', 0],
    ['paid_hours', '3 hours × $11', 33],
  ])
  // The hours are in Nomora's vehicle charge; nothing is sent for them.
  assert.deepEqual(addonsSent(result), { [itemId('Minimum rental charge')]: 20 })
  assert.equal(result.quote.subtotal, threeDaysLate.quote.vehicleBaseCharge + 20)
  assert.equal(result.quote.total, 233.26)
})

test('the minimum looks at the day charges, hours excluded', () => {
  // Days 165 + hours 33 = 198, above 185, yet the day charges alone are short.
  const result = composeNomoraQuote({ trip: { ...officeTrip, returnTime: '15:00' }, pricing: threeDaysLate, equipment, settings })
  assert.equal(result.quote.minimumChargeAdjustment, 20)
})

test('hours inside the grace period show as free, and hours Nomora made a day show as a day', () => {
  const grace = compose({ returnTime: '12:00' })
  assert.equal(grace.quote.freeGraceHours, 2)
  assert.ok(lines(grace).some(([type, label]) => type === 'free_hours' && label === '2 hours → FREE'))

  // A long gap Nomora did not bill (an answer by calendar dates) claims no free hours.
  const unbilled = compose({ returnTime: '18:00' })
  assert.equal(unbilled.quote.freeGraceHours, 0)
  assert.equal(unbilled.quote.lineItems.some((line) => line.type === 'free_hours'), false)

  // Return 8 hours later: Nomora answers one more day, not hours.
  const fourDays = { ...threeDays, quote: { ...threeDays.quote, unitQuantity: 4, addonBillableDays: 4, vehicleBaseCharge: 220, perUnitBreakdown: [...threeDays.quote.perUnitBreakdown, { ...threeDays.quote.perUnitBreakdown[2], date: '2026-12-05' }] } }
  const rolled = composeNomoraQuote({ trip: { ...officeTrip, returnTime: '18:00', driverAge: '22' }, pricing: fourDays, equipment, settings })
  assert.equal(rolled.quote.actualRentalDays, 4)
  assert.equal(rolled.quote.freeGraceHours, 0)
  assert.equal(rolled.quote.billableExtraHours, 0)
  assert.equal(rolled.quote.under25FeeTotal, 72, 'per-day add-ons bill the days Nomora bills')
  assert.equal(rolled.quote.lineItems[0].label, 'Vehicle rental (4 days × $55)')
})

test('the card fee is the configured fee from optionalFees, priced on the net parts after tax', () => {
  const result = compose({ paymentMethod: 'Credit' }, { pricing: { ...threeDays, optionalFees: [cardFee] }, cardFeeId: cardFee.feeId.toUpperCase() })

  // 3.5% of rent 165 + add-ons 20 (the minimum item); tax is not in the base.
  assert.equal(result.quote.creditCardFee, 6.48)
  assert.equal(result.quote.subtotal, 185)
  assert.equal(result.quote.estimatedTax, 12.95)
  assert.equal(result.quote.total, 204.43)
  assert.deepEqual(result.nomora.feeIds, [cardFee.feeId])
  assert.deepEqual(result.quote.cardFee, { requested: true, applied: true, reason: '' })
  assert.deepEqual(result.quote.lineItems.at(-1), { type: 'credit_card_fee', label: 'Credit card processing fee (3.5%)', quantity: 1, unitPrice: 0.035, total: 6.48, feeId: cardFee.feeId })

  const cash = compose({ paymentMethod: 'Cash' }, { pricing: { ...threeDays, optionalFees: [cardFee] }, cardFeeId: cardFee.feeId })
  assert.equal(cash.quote.creditCardFee, 0)
  assert.deepEqual(cash.nomora.feeIds, [])
  assert.equal(cash.quote.total, 197.95)
})

test('the card fee base follows the discount, as Nomora prices it', () => {
  const promo = { code: 'HOTELX', promoCodeId: 'promo-1', discountType: 'percentage', discountValue: 10, rentalOnly: true }
  const result = compose({ paymentMethod: 'Credit' }, { pricing: { ...threeDays, optionalFees: [cardFee] }, cardFeeId: cardFee.feeId, promo })
  // rent 165 - 16.50 = 148.50, add-ons 37: 3.5% of 185.50 = 6.49.
  assert.equal(result.quote.creditCardFee, 6.49)
  assert.equal(result.quote.total, 204.98)
})

test('with no card fee id configured, card pays no fee online and the answer says so', () => {
  const result = compose({ paymentMethod: 'Credit' }, { pricing: { ...threeDays, optionalFees: [cardFee] } })
  assert.equal(result.quote.creditCardFee, 0)
  assert.deepEqual(result.nomora.feeIds, [])
  assert.deepEqual(result.quote.cardFee, { requested: true, applied: false, reason: 'not_configured' })
  assert.equal(result.quote.total, 197.95)
})

test('a live answer without optionalFees is tolerated: no fee, no fee id sent', () => {
  assert.equal('optionalFees' in threeDays, false, 'production does not send optionalFees yet')
  const result = compose({ paymentMethod: 'Credit' }, { cardFeeId: cardFee.feeId })
  assert.equal(result.quote.creditCardFee, 0)
  assert.deepEqual(result.nomora.feeIds, [])
  assert.equal(result.quote.cardFee.reason, 'not_supported')

  const notListed = compose({ paymentMethod: 'Credit' }, { pricing: { ...threeDays, optionalFees: [] }, cardFeeId: cardFee.feeId })
  assert.equal(notListed.quote.cardFee.reason, 'not_offered')
})

test('fees every request takes are added after tax; online-only ones are not', () => {
  const cleaning = { feeId: 'aaaaaaaa-0000-4000-8000-000000000001', description: 'Cleaning', calculation: 'per_booking', rate: 12, appliesTo: [], fixedAmount: null, onlinePaymentOnly: false }
  const onlineOnly = { ...cardFee, onlinePaymentOnly: true }
  const result = compose({}, { pricing: { ...threeDays, fees: [cleaning, onlineOnly] } })
  assert.equal(result.quote.subtotal, 185)
  assert.equal(result.quote.total, 209.95)
  assert.deepEqual(result.quote.lineItems.at(-1), { type: 'fee', label: 'Cleaning', quantity: 1, unitPrice: 12, total: 12, feeId: cleaning.feeId })
  assert.deepEqual(result.nomora.feeIds, [], 'a mandatory fee goes on by itself')

  // The card fee may be an online-only mandatory fee: it can be asked for by id.
  const asked = compose({ paymentMethod: 'Credit' }, { pricing: { ...threeDays, fees: [onlineOnly], optionalFees: [] }, cardFeeId: cardFee.feeId })
  assert.deepEqual(asked.nomora.feeIds, [cardFee.feeId])
  assert.equal(asked.quote.creditCardFee, 6.48)
})

test('a rule item missing in Nomora is reported and not charged', () => {
  const without = equipment.filter((item) => !['Under 25 Fee', 'After Hours Pickup/Dropoff'].includes(item.name))
  const result = compose({ driverAge: '22', pickupTime: '06:00' }, { equipment: without })
  assert.deepEqual(result.missingItems, ['Under 25 Fee', 'After Hours Pickup/Dropoff'])
  assert.equal(result.quote.under25FeeTotal, 0)
  assert.equal(result.quote.total, 197.95)
})

test('a rental Nomora bills by the hour alone still gets a vehicle line and the minimum', () => {
  const hourly = {
    ...oneDay,
    quote: { ...oneDay.quote, billingUnit: 'hourly', unitQuantity: 6, quotedHourlyRate: 11, vehicleBaseCharge: 66, totalPrice: 66, perUnitBreakdown: Array.from({ length: 6 }, () => ({ date: 'hourly', effectiveRate: 11 })) },
  }
  const result = composeNomoraQuote({ trip: { ...officeTrip, pickupTime: '23:00', returnDate: '2026-12-03', returnTime: '05:00' }, pricing: hourly, equipment, settings: { ...settings, minimumRentalCharge: 185 } })
  assert.deepEqual(lines(result).filter(([type]) => type !== 'addon'), [
    ['minimum_charge', 'Minimum charge adjustment (to $185)', 119],
    ['paid_hours', '6 hours × $11', 66],
  ])
  assert.equal(result.quote.actualRentalDays, 1)
})

test('the money helpers match Nomora on the cents that matter', () => {
  assert.deepEqual(applyVatOnTop(165, 7), { netTotal: 165, ratePercent: 7, vatAmount: 11.55, grossTotal: 176.55 })
  assert.deepEqual(applyVatOnTop(198, 7), { netTotal: 198, ratePercent: 7, vatAmount: 13.86, grossTotal: 211.86 })
  const amounts = quoteFeeBaseAmounts({ vehicleTotal: 165, discountAmount: 200, equipmentTotal: 20 })
  assert.equal(amounts.rent, 0, 'rent after discount never goes below zero')
  const [perDay, fixed, typed] = priceQuotableFees({
    fees: [
      { feeId: '1', description: 'Per day', calculation: 'per_day', rate: 2.5, appliesTo: [] },
      { feeId: '2', description: 'Flat', calculation: 'per_booking', rate: 7, appliesTo: [] },
      { feeId: null, description: 'Typed in', calculation: 'percentage', rate: null, appliesTo: ['rent'], fixedAmount: 4.2 },
    ],
    amounts,
    days: 3,
  })
  assert.equal(perDay.amount, 7.5)
  assert.equal(fixed.amount, 7)
  assert.equal(typed.amount, 4.2)
})
