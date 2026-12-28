import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { dropoffLocationOptions, pickupLocationOptions } from '../src/lib/bookingLocations.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { nomoraPickupLocationSlug, nomoraReturnLocationSlug } from '../server/nomoraBackend.mjs'
import { NOMORA_CUSTOMER_ADDONS, NOMORA_RULE_ITEMS, findNomoraItem } from '../server/nomoraConfig.mjs'
import { applyVatOnTop, priceQuotableFees, quoteFeeBaseAmounts } from '../server/nomoraMoney.mjs'
import { UNPRICED_RULE_NOTICES, composeNomoraQuote } from '../server/nomoraQuote.mjs'
import { buildBookingAddonDetails } from '../src/lib/addonPricing.js'
import { translateText } from '../src/lib/i18n.js'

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
const cents = (value) => Math.round(value * 100)
// The rows a customer reads above "Subtotal" must add up to it, to the cent.
function assertRowsAddUp(result) {
  const { quote } = result
  const preTax = quote.lineItems.filter((line) => !['fee', 'credit_card_fee'].includes(line.type))
  assert.equal(preTax.reduce((sum, line) => sum + cents(line.total), 0), cents(quote.subtotal), 'the rows add up to the subtotal')
  const afterTax = quote.lineItems.filter((line) => ['fee', 'credit_card_fee'].includes(line.type))
  assert.equal(cents(quote.subtotal) + cents(quote.estimatedTax) + afterTax.reduce((sum, line) => sum + cents(line.total), 0), cents(quote.total), 'subtotal, tax and fees add up to the total')
}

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

  assertRowsAddUp(plain)
  assertRowsAddUp(withFee)
})

test('a code that puts the minimum out of reach is not usable, and is found without searching', () => {
  const wholeBooking = { code: 'ALL', promoCodeId: 'promo-5', discountType: 'percentage', discountValue: 100, rentalOnly: false }
  const started = Date.now()
  // 100% off the whole booking discounts every top-up away.
  assert.deepEqual(compose({}, { promo: wholeBooking }), { promoUnusable: 'minimum' })
  assert.deepEqual(compose({}, { promo: { ...wholeBooking, discountValue: 250 } }), { promoUnusable: 'minimum' })
  // A top-up item that caps its quantity below what the code would need.
  const capped = equipment.map((item) => item.name === 'Minimum rental charge' ? { ...item, maxQuantity: 30 } : item)
  assert.deepEqual(compose({}, { equipment: capped, promo: { ...wholeBooking, discountType: 'fixed', discountValue: 5000 } }), { promoUnusable: 'minimum' })
  assert.deepEqual(compose({}, { equipment: capped, promo: { ...wholeBooking, discountValue: 10, rentalOnly: true } }), { promoUnusable: 'minimum' }, '37 units needed, 30 allowed')
  assert.ok(Date.now() - started < 200, 'detected directly, with no search over quantities')

  // The same codes are fine where the minimum is not in play.
  const above = { ...seasonHotel, quote: { ...seasonHotel.quote, vehicleBaseCharge: 4000, totalPrice: 4000, perUnitBreakdown: seasonHotel.quote.perUnitBreakdown.map((entry, index) => ({ ...entry, effectiveRate: index === 0 ? 1334 : 1333 })) } }
  const rentalOnlyFull = composeNomoraQuote({ trip: officeTrip, pricing: above, equipment, settings, promo: { ...wholeBooking, discountValue: 50, rentalOnly: true } })
  assert.equal(rentalOnlyFull.quote.vehicleDiscount, 2000)
  assert.equal(rentalOnlyFull.quote.minimumChargeAdjustment, 0)

  // A large fixed whole-booking code is reachable when the item allows it:
  // 165 + q - 500 >= 185 needs q = 520.
  const fixed = compose({}, { promo: { ...wholeBooking, discountType: 'fixed', discountValue: 500 } })
  assert.equal(fixed.quote.minimumChargeAdjustment, 520)
  assert.equal(fixed.quote.vehicleDiscount, 500)
  assert.equal(fixed.quote.minimumChargeTotal, 185)
  assert.equal(fixed.quote.subtotal, 185)
  assertRowsAddUp(fixed)

  // A high percentage is worked out directly too: 99% off the whole booking.
  const steep = compose({}, { promo: { ...wholeBooking, discountValue: 99 } })
  assert.ok(steep.quote.minimumChargeTotal >= 185 && steep.quote.minimumChargeTotal < 186, `day charges land just above the minimum: ${steep.quote.minimumChargeTotal}`)
  // 165 + q - 0.99 x (165 + q) >= 185 gives q = 18,335.
  assert.equal(steep.quote.minimumChargeAdjustment, 18335)
  assert.equal(steep.quote.minimumChargeTotal, 185)
  assertRowsAddUp(steep)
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
  // Shown rates are rounded for display only.
  assert.deepEqual(result.addonDetails.map((addon) => [addon.id, addon.pricePerDay]), [['beach-cooler', 2.23], ['beach-chairs', 1.12]])
})

test('the displayed rows add up to the subtotal: the last add-on row takes the rounding cent', () => {
  const chairs = itemId('Beach Chairs')
  const cooler = itemId('Beach Cooler')
  const pricing = { ...threeDays, addonRates: { ...threeDays.addonRates, [chairs]: 1.115, [cooler]: 2.225 } }
  const result = compose({}, { selectedAddonIds: ['beach-chairs', 'beach-cooler'], pricing, settings: { ...settings, minimumRentalCharge: 0 } })
  // Rounded each on its own the rows are 6.68 and 3.35, a cent over Nomora's
  // 10.02. The last row carries the cent.
  assert.deepEqual(result.addonDetails.map((addon) => [addon.id, addon.total]), [['beach-cooler', 6.68], ['beach-chairs', 3.34]])
  assert.equal(result.quote.addonTotal, 10.02)
  assert.equal(result.quote.subtotal, 175.02)
  assertRowsAddUp(result)

  // With several rounding rows the gap can reach two cents.
  const seat = itemId('Child Seat')
  const three = compose({ driverAge: '22', pickupTime: '07:00' }, {
    selectedAddonIds: ['beach-chairs', 'beach-cooler', 'child-seat'],
    pricing: { ...threeDays, addonRates: { ...threeDays.addonRates, [chairs]: 1.115, [cooler]: 2.225, [seat]: 0.335 } },
  })
  assertRowsAddUp(three)
  // Every scenario in this file adds up, with and without odd rates.
  for (const scenario of [
    compose(),
    compose({ driverAge: '23', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', luggageTransferPickup: true, luggageTransferReturn: true, paymentMethod: 'Credit' }, { selectedAddonIds: ['beach-package'], pricing: { ...threeDays, optionalFees: [cardFee] }, cardFeeId: cardFee.feeId }),
    compose({}, { promo: { code: 'HOTELX', promoCodeId: 'promo-1', discountType: 'percentage', discountValue: 10, rentalOnly: true } }),
    composeNomoraQuote({ trip: { ...officeTrip, returnTime: '15:00' }, pricing: threeDaysLate, equipment, settings }),
  ]) assertRowsAddUp(scenario)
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
  assert.deepEqual(one.addonDetails[0], { id: 'after-hours', name: 'After Hours Pickup/Dropoff', label: 'After-hours pickup/return (1 × $25)', quantity: 1, billingType: 'per-service', pricePerDay: 25, total: 25 })

  const both = compose({ pickupTime: '07:30', returnTime: '17:30' })
  assert.equal(addonsSent(both)[afterHours], 2)
  assert.ok(lines(both).some(([type, label, total]) => type === 'addon' && label === 'After-hours pickup/return (2 × $25)' && total === 50))
  assertRowsAddUp(both)
  assert.equal(both.quote.addonTotal, 50)
  assert.equal(both.quote.subtotal, 235)
})

test('hotel delivery at 08:00 sends After Hours to Nomora and adds it to the total; 08:30 and the office do not', () => {
  const afterHours = itemId('After Hours Pickup/Dropoff')
  const delivery = { pickupLocation: 'Hotel/Airbnb Drop Off', returnTime: '10:00' }
  const early = compose({ ...delivery, pickupTime: '08:00' })
  const normal = compose({ ...delivery, pickupTime: '08:30' })
  assert.equal(addonsSent(early)[afterHours], 1)
  assert.equal(afterHours in addonsSent(normal), false)
  assert.equal(early.quote.subtotal - normal.quote.subtotal, 25)
  assertRowsAddUp(early)
  assert.equal(afterHours in addonsSent(compose({ returnTime: '10:00', pickupTime: '08:00' })), false)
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
    ['child-seat', 'Child Seat (Subject To Availability) (3 days × $5)', 1, 'daily', 15],
    ['additional-driver', 'Additional Driver (one-time $0)', 1, 'one-time', 0],
    ['beach-chairs', 'Beach Chairs × 2 (3 days × $5)', 2, 'daily', 30],
    ['beach-package', 'Beach Package (3 days × $10)', 1, 'daily', 30],
  ])
  assertRowsAddUp(result)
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
    ['paid_hours', 'Extra hours (3 × $11)', 33],
  ])
  assertRowsAddUp(result)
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

test('a rule whose Nomora item is missing is shown as priced by the team, never as included or $0', () => {
  const ruleNames = ['Under 25 Fee', 'After Hours Pickup/Dropoff', 'Hotel Delivery', 'Hotel Collection', 'Luggage Transfer (one way)', 'Minimum rental charge']
  const without = equipment.filter((item) => !ruleNames.some((name) => item.name === name || item.name.startsWith(`${name} (`)))
  const trip = {
    pickupDate: '2026-12-12', returnDate: '2026-12-15', // inside the hotel window: both season items apply
    driverAge: '22', pickupTime: '06:00', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', luggageTransferPickup: true,
  }
  const result = compose(trip, { equipment: without })

  // Still bookable, at the price of what Nomora could price.
  assert.equal(result.quote.subtotal, 165)
  assert.equal(result.quote.total, 176.55)
  assert.deepEqual(result.nomora.addons, [])
  assert.deepEqual(result.missingItems, ['Under 25 Fee', 'After Hours Pickup/Dropoff', 'Hotel Delivery', 'Hotel Collection', 'Luggage Transfer (one way)', 'Minimum rental charge'])
  // Each rule is one row with no amount, and one notice.
  const unpricedRows = result.quote.lineItems.filter((line) => line.unpriced)
  assert.deepEqual(unpricedRows.map((line) => [line.type, line.label]), [
    ['minimum_charge', 'Minimum rental charge top-up'],
    ['hotel_delivery', 'Hotel/Airbnb car delivery'],
    ['hotel_pickup', 'Hotel/Airbnb car collection'],
    ['under_25', 'Under 25 fee'],
    ['addon', 'After Hours Pickup/Dropoff'],
    ['addon', 'Luggage transfer'],
  ])
  assert.equal(result.quote.lineItems.some((line) => / — Included$/.test(line.label)), false, 'nothing unpriced is called included')
  assert.equal(result.quote.lineItems.filter((line) => !line.unpriced && line.type !== 'vehicle_days').length, 0, 'no row shows $0 for a service')
  assert.deepEqual(result.notices, [
    { code: 'RULE_UNPRICED', rule: 'under25', message: UNPRICED_RULE_NOTICES.under25 },
    { code: 'RULE_UNPRICED', rule: 'afterHours', message: UNPRICED_RULE_NOTICES.afterHours },
    { code: 'RULE_UNPRICED', rule: 'hotelDelivery', message: UNPRICED_RULE_NOTICES.hotelDelivery },
    { code: 'RULE_UNPRICED', rule: 'hotelCollection', message: UNPRICED_RULE_NOTICES.hotelCollection },
    { code: 'RULE_UNPRICED', rule: 'luggage', message: UNPRICED_RULE_NOTICES.luggage },
    { code: 'RULE_UNPRICED', rule: 'minimumCharge', message: UNPRICED_RULE_NOTICES.minimumCharge },
  ])
  assert.equal(UNPRICED_RULE_NOTICES.hotelDelivery, 'Hotel delivery is not included in this total. Our team will confirm its price.')
  // Rows and notices read in Spanish and Dutch too.
  for (const locale of ['es', 'nl']) {
    for (const line of unpricedRows) assert.notEqual(translateText(line.label, locale), line.label, `${locale}: ${line.label}`)
    for (const notice of result.notices) assert.notEqual(translateText(notice.message, locale), notice.message, `${locale}: ${notice.message}`)
    assert.notEqual(translateText('Priced by our team', locale), 'Priced by our team')
  }
  assertRowsAddUp(result)

  // Delivery that the settings include, with its item present, is still "Included".
  const included = compose({ pickupLocation: 'Hotel/Airbnb Drop Off' })
  assert.ok(included.quote.lineItems.some((line) => line.label === 'Hotel/Airbnb car delivery — Included' && !line.unpriced))
  // One missing item marks one rule only.
  const oneMissing = compose({ driverAge: '22', pickupTime: '06:00' }, { equipment: equipment.filter((item) => item.name !== 'Under 25 Fee') })
  assert.deepEqual(oneMissing.missingItems, ['Under 25 Fee'])
  assert.deepEqual(oneMissing.notices.map((notice) => notice.rule), ['under25'])
  assert.equal(oneMissing.quote.under25FeeTotal, 0)
  assert.equal(oneMissing.addonDetails[0].total, 25)
})

test('a rental Nomora bills by the hour alone still gets a vehicle line and the minimum', () => {
  const hourly = {
    ...oneDay,
    quote: { ...oneDay.quote, billingUnit: 'hourly', unitQuantity: 6, quotedHourlyRate: 11, vehicleBaseCharge: 66, totalPrice: 66, perUnitBreakdown: Array.from({ length: 6 }, () => ({ date: 'hourly', effectiveRate: 11 })) },
  }
  const result = composeNomoraQuote({ trip: { ...officeTrip, pickupTime: '23:00', returnDate: '2026-12-03', returnTime: '05:00' }, pricing: hourly, equipment, settings: { ...settings, minimumRentalCharge: 185 } })
  assert.deepEqual(lines(result).filter(([type]) => type !== 'addon'), [
    ['minimum_charge', 'Minimum charge adjustment (to $185)', 119],
    ['paid_hours', 'Extra hours (6 × $11)', 66],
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

test('a fee that lists the tax part takes its percentage from the total with tax', () => {
  const vat = applyVatOnTop(500, 7)
  const amounts = quoteFeeBaseAmounts({ vehicleTotal: 500, discountAmount: 0, equipmentTotal: 0, taxTotal: vat.vatAmount })
  const withTax = { ...cardFee, appliesTo: [...cardFee.appliesTo, 'tax'] }
  const [net, gross] = priceQuotableFees({ fees: [cardFee, withTax], amounts, days: 3 })
  assert.equal(net.amount, 17.5, 'without the tax part the fee stays on the net parts')
  assert.equal(gross.base, 535)
  assert.equal(gross.amount, 18.73)
})

test('a discount bigger than the rent comes off a tax-inclusive fee base, and a part counts once', () => {
  // Rent 100, add-ons 50, discount 120: the customer pays 30 + 7% tax.
  const vat = applyVatOnTop(30, 7)
  const amounts = quoteFeeBaseAmounts({ vehicleTotal: 100, discountAmount: 120, equipmentTotal: 50, taxTotal: vat.vatAmount })
  const withTax = { ...cardFee, appliesTo: [...cardFee.appliesTo, 'tax', 'tax'] }
  const [net, gross] = priceQuotableFees({ fees: [cardFee, withTax], amounts, days: 1 })
  assert.equal(net.base, 50, 'a fee without the tax part is priced as before')
  assert.equal(gross.base, vat.grossTotal)
})

test('a card booking prices a tax-inclusive card fee from the total with tax', () => {
  const withTax = { ...cardFee, appliesTo: [...cardFee.appliesTo, 'tax'] }
  const pricing = { ...threeDays, optionalFees: [withTax] }
  const plain = composeNomoraQuote({ trip: { ...officeTrip, paymentMethod: 'Credit' }, car: {}, pricing: { ...threeDays, optionalFees: [cardFee] }, equipment, settings, cardFeeId: cardFee.feeId })
  const result = composeNomoraQuote({ trip: { ...officeTrip, paymentMethod: 'Credit' }, car: {}, pricing, equipment, settings, cardFeeId: cardFee.feeId })
  const q = result.quote
  assert.equal(cents(q.creditCardFee), Math.round((cents(q.subtotal) + cents(q.estimatedTax)) * 0.035))
  assert.ok(q.creditCardFee > plain.quote.creditCardFee)
  assert.equal(cents(q.total), cents(q.subtotal) + cents(q.estimatedTax) + cents(q.creditCardFee))
})

test('every row a Nomora quote can print reads in Spanish and Dutch', () => {
  const everything = composeNomoraQuote({
    trip: { ...officeTrip, pickupDate: '2026-12-12', pickupTime: '07:00', returnDate: '2026-12-15', returnTime: '12:00', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', driverAge: '22', paymentMethod: 'Credit', luggageTransferPickup: true, luggageTransferReturn: true },
    selectedAddonIds: ['child-seat', 'additional-driver', 'beach-cooler', 'beach-chairs', 'beach-package'],
    addonQuantities: { 'beach-chairs': 2, 'child-seat': 3 },
    pricing: { ...threeDaysLate, optionalFees: [{ ...cardFee, rate: 4 }], quote: { ...threeDaysLate.quote, pickupSurcharge: 10 } },
    equipment,
    settings,
    promo: { code: 'HOTELX', promoCodeId: 'promo-1', discountType: 'percentage', discountValue: 10, rentalOnly: true },
    cardFeeId: cardFee.feeId,
  })
  const oneWayLuggage = compose({ luggageTransferReturn: true, returnTime: '12:00', pickupLocation: 'Hotel/Airbnb Drop Off' })
  const labels = [...everything.quote.lineItems, ...oneWayLuggage.quote.lineItems].map((line) => line.label)
  // The set this test is about: every kind of row is in it.
  for (const expected of [
    'Vehicle rental (3 days × $55)', 'Minimum charge adjustment (to $185.20)', 'Referral discount (HOTELX)', '2 hours → FREE', 'Extra hours (3 × $11)',
    'Hotel/Airbnb car delivery', 'Hotel/Airbnb car delivery — Included', 'Hotel/Airbnb car collection', 'Under 25 fee (3 days × $18)',
    'After-hours pickup/return (1 × $25)', 'Child Seat (Subject To Availability) × 3 (3 days × $5)', 'Additional Driver (one-time $0)',
    'Beach Cooler (3 days × $5)', 'Beach Chairs × 2 (3 days × $5)', 'Beach Package (3 days × $10)',
    'Luggage transfer (At pickup + At return; round trip — $35)', 'Luggage transfer (At return; 1 × $20)', 'Location fee', 'Credit card processing fee (4%)',
  ]) assert.ok(labels.includes(expected), `the quote prints "${expected}"`)

  const spanish = Object.fromEntries(labels.map((label) => [label, translateText(label, 'es')]))
  const dutch = Object.fromEntries(labels.map((label) => [label, translateText(label, 'nl')]))
  for (const label of labels) {
    assert.notEqual(spanish[label], label, `es: ${label}`)
    assert.notEqual(dutch[label], label, `nl: ${label}`)
    for (const english of [' days', ' day ', 'one-time', 'hours', 'After-hours', 'pickup', 'return', 'Beach', 'Child', 'Driver', 'Luggage']) {
      assert.equal(spanish[label].includes(english), false, `es keeps "${english}" in: ${spanish[label]}`)
      assert.equal(dutch[label].includes(english), false, `nl keeps "${english}" in: ${dutch[label]}`)
    }
  }
  assert.equal(spanish['After-hours pickup/return (1 × $25)'], 'Recogida/devolución fuera de horario (1 × $25)')
  assert.equal(dutch['After-hours pickup/return (1 × $25)'], 'Ophalen/inleveren buiten openingstijden (1 × $25)')
  assert.equal(spanish['Extra hours (3 × $11)'], 'Horas adicionales (3 × $11)')
  assert.equal(dutch['Extra hours (3 × $11)'], 'Extra uren (3 × $11)')
  assert.equal(spanish['Beach Chairs × 2 (3 days × $5)'], 'Sillas de playa × 2 (3 días × $5)')
  assert.equal(dutch['Beach Chairs × 2 (3 days × $5)'], 'Strandstoelen × 2 (3 dagen × $5)')
  assert.equal(spanish['Child Seat (Subject To Availability) × 3 (3 days × $5)'], 'Asiento infantil (sujeto a disponibilidad) × 3 (3 días × $5)')
  assert.equal(dutch['Additional Driver (one-time $0)'], 'Extra bestuurder (eenmalig $0)')
  assert.equal(spanish['Additional Driver (one-time $0)'], 'Conductor adicional (cargo único $0)')
})

test('the same paid-hours trip in both modes: the stored-price site reads as before, Nomora mode has its own row', () => {
  // Switch off: the site's own formula, 10:00 to 15:00 with a $10 hourly rate.
  const local = calculateRentalQuote({ car: { pricePerDay: 55, hourlyRate: 10, gracePeriodHours: 2 }, pickupDate: '2026-12-02', pickupTime: '10:00', returnDate: '2026-12-05', returnTime: '15:00', minimumRentalCharge: 0 })
  const localRow = local.lineItems.find((line) => line.type === 'paid_hours')
  assert.equal(localRow.label, '3 hours × $10')
  // Spanish and Dutch pages showed this row in English before, and still do.
  assert.equal(translateText(localRow.label, 'es'), '3 hours × $10')
  assert.equal(translateText(localRow.label, 'nl'), '3 hours × $10')
  assert.equal(translateText('1 hour × $10', 'es'), '1 hour × $10')
  // The capped variant kept its existing translation.
  assert.equal(translateText('12 hours × $10 (Daily maximum)', 'es'), '12 horas × $10 (máximo diario)')

  // Switch on: the same trip, priced by Nomora, in a row of its own wording.
  const remote = composeNomoraQuote({ trip: { ...officeTrip, returnTime: '15:00' }, pricing: threeDaysLate, equipment, settings: { ...settings, minimumRentalCharge: 0 } })
  const remoteRow = remote.quote.lineItems.find((line) => line.type === 'paid_hours')
  assert.equal(remoteRow.label, 'Extra hours (3 × $11)')
  assert.notEqual(remoteRow.label, localRow.label)
  assert.equal(translateText(remoteRow.label, 'es'), 'Horas adicionales (3 × $11)')
  assert.equal(translateText(remoteRow.label, 'nl'), 'Extra uren (3 × $11)')
})

test('no translation added for Nomora mode touches a row the stored-price site prints', () => {
  // The rows the switch-off site builds for a trip with every kind of charge.
  const addons = [
    { id: 'child-seat', name: 'Child Seat (Subject To Availability)', pricePerDay: 5, billingType: 'daily', quantity: true },
    { id: 'additional-driver', name: 'Additional Driver', pricePerDay: 0 },
    { id: 'beach-chairs', name: 'Beach Chairs', pricePerDay: 5, quantity: true },
    { id: 'gps', name: 'GPS', pricePerDay: 12, billingType: 'one-time' },
    { id: 'luggage-transfer', serviceType: 'luggage-transfer', name: 'Luggage Transfer', pricePerDay: 20, roundTripEnabled: true, roundTripPrice: 35 },
  ]
  const trip = { pickupTime: '07:00', returnTime: '18:00', luggageTransferPickup: true, luggageTransferReturn: false }
  const addonDetails = buildBookingAddonDetails({ addons, selectedAddonIds: ['child-seat', 'additional-driver', 'beach-chairs', 'gps'], addonQuantities: { 'beach-chairs': 2 }, trip, settings: { afterHoursFee: 25 }, days: 3 })
  const local = calculateRentalQuote({
    car: { pricePerDay: 55, hourlyRate: 10, gracePeriodHours: 2 }, pickupDate: '2026-12-02', pickupTime: '07:00', returnDate: '2026-12-05', returnTime: '12:00',
    pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', serviceSettings: settings, driverAge: '22', paymentMethod: 'Credit', addonDetails,
    referral: { code: 'HOTELX', enabled: true, discountEnabled: true, discountType: 'percent', discountValue: 10 },
  })
  // What origin/main's dictionary made of each row (checked against main when
  // this test was written). English in, same Spanish and Dutch out as before.
  const before = {
    'Vehicle rental (3 days × $55)': ['Alquiler del vehículo (3 días × $55)', 'Autohuur (3 dagen × $55)'],
    'Minimum charge adjustment (to $185)': ['Ajuste por cargo mínimo (hasta $185)', 'Aanpassing minimumtarief (tot $185)'],
    '2 hours → FREE': ['2 horas → GRATIS', '2 uur → GRATIS'],
    '3 hours × $10': ['3 hours × $10', '3 hours × $10'],
    'Hotel/Airbnb car delivery — Included': ['Entrega del vehículo en hotel/Airbnb — Incluido', 'Auto bezorgen bij hotel/Airbnb — Inbegrepen'],
    'Hotel/Airbnb car collection': ['Recogida del vehículo en hotel/Airbnb', 'Auto ophalen bij hotel/Airbnb'],
    'Under 25 fee (3 days × $18)': ['Cargo para menores de 25 años (3 días × $18)', 'Toeslag jonger dan 25 (3 dagen × $18)'],
    'After Hours Pickup/Dropoff (2 × $25)': ['After Hours Pickup/Dropoff (2 × $25)', 'After Hours Pickup/Dropoff (2 × $25)'],
    'Child Seat (Subject To Availability) (3 days)': ['Child Seat (Subject To Availability) (3 days)', 'Child Seat (Subject To Availability) (3 days)'],
    'Additional Driver (3 days)': ['Additional Driver (3 days)', 'Additional Driver (3 days)'],
    'Beach Chairs x2 (3 days)': ['Beach Chairs x2 (3 days)', 'Beach Chairs x2 (3 days)'],
    'GPS (one-time)': ['GPS (cargo único)', 'GPS (eenmalig)'],
    'Luggage transfer (At pickup; 1 × $20)': ['Traslado de equipaje (Al recoger; 1 × $20)', 'Bagagevervoer (Bij ophalen; 1 × $20)'],
    'Credit card processing fee (3.5%)': ['Cargo por procesamiento de tarjeta de crédito (3,5 %)', 'Creditcardverwerkingskosten (3,5%)'],
  }
  const printed = local.lineItems.map((line) => line.label)
  for (const label of printed) assert.ok(label in before, `this test knows the row "${label}"`)
  for (const [label, [spanish, dutch]] of Object.entries(before)) {
    if (label !== '3 hours × $10') assert.ok(printed.includes(label), `the stored-price site prints "${label}"`)
    assert.equal(translateText(label, 'es'), spanish)
    assert.equal(translateText(label, 'nl'), dutch)
  }
  // Messages of the stored-price path that had no translation keep none.
  for (const text of ['Selected vehicle is not available.', 'Try again', 'Adjustment']) {
    assert.equal(translateText(text, 'es'), text)
    assert.equal(translateText(text, 'nl'), text)
  }
})

test('the rounding cent goes on the last add-on row that has a price; a free row stays at zero', () => {
  const seat = itemId('Child Seat')
  const under25 = itemId('Under 25 Fee')
  // Under-25 6.68 and the seat 3.35 are a cent over Nomora's 10.02. The last
  // row is Additional Driver, which is free.
  const result = compose({ driverAge: '22' }, {
    selectedAddonIds: ['child-seat', 'additional-driver'],
    pricing: { ...threeDays, addonRates: { ...threeDays.addonRates, [under25]: 2.225, [seat]: 1.115 } },
    settings: { ...settings, minimumRentalCharge: 0 },
  })
  assert.deepEqual(result.addonDetails.map((addon) => [addon.id, addon.total]), [['child-seat', 3.34], ['additional-driver', 0]])
  assert.equal(result.quote.under25FeeTotal, 6.68)
  assert.equal(result.quote.lineItems.find((line) => line.id === 'additional-driver').total, 0)
  assert.equal(result.quote.lineItems.find((line) => line.id === 'additional-driver').label, 'Additional Driver (one-time $0)')
  assert.equal(result.quote.subtotal, 175.02)
  assertRowsAddUp(result)

  // With only free rows after it, the under-25 row takes the cent.
  const feeOnly = compose({ driverAge: '22' }, {
    selectedAddonIds: ['additional-driver'],
    pricing: { ...threeDays, addonRates: { ...threeDays.addonRates, [under25]: 0.335 } },
    settings: { ...settings, minimumRentalCharge: 0 },
  })
  assert.equal(feeOnly.addonDetails[0].total, 0)
  assertRowsAddUp(feeOnly)
})

// ── The minimum rental charge Nomora applies itself ──
// Once a vehicle class has a minimum in Nomora, pricing-quote carries
// `minimumRentalCharge` and puts the top-up inside `vehicleBaseCharge`, with
// `minimumChargeTopUp` saying how much of it is top-up. The day lines in
// perUnitBreakdown and dailyBaseCharge stay without it. This builds that
// answer the way Nomora's minimum-rental-charge.ts does.
function withNomoraMinimum(pricing, minimum = 185) {
  const q = pricing.quote
  const dayCharges = q.billingUnit === 'mixed' && typeof q.dailyBaseCharge === 'number' ? q.dailyBaseCharge : q.vehicleBaseCharge
  const topUp = Math.max(0, Math.round((minimum - dayCharges) * 100) / 100)
  const plus = (value) => Math.round((value + topUp) * 100) / 100
  return {
    ...pricing,
    quote: {
      ...q,
      minimumRentalCharge: minimum,
      ...(topUp > 0 ? { minimumChargeTopUp: topUp } : {}),
      vehicleBaseCharge: plus(q.vehicleBaseCharge),
      subtotal: plus(q.subtotal),
      totalPrice: plus(q.totalPrice),
    },
  }
}

// A Compact for `days` days at `rate`, from 2026-12-02 10:00, as Nomora prices it.
function compactDays(days, rate = 55) {
  const perUnitBreakdown = Array.from({ length: days }, (_, index) => ({
    ...threeDays.quote.perUnitBreakdown[0],
    date: `2026-12-${String(2 + index).padStart(2, '0')}`,
    effectiveRate: rate,
  }))
  const charge = days * rate
  return {
    ...threeDays,
    quote: { ...threeDays.quote, unitQuantity: days, addonBillableDays: days, perUnitBreakdown, vehicleBaseCharge: charge, subtotal: charge, totalPrice: charge },
  }
}

const returnAfter = (days) => `2026-12-${String(2 + days).padStart(2, '0')}`
function composeWithNomoraMinimum(days, options = {}, trip = {}) {
  const { rate = 55, minimum = 185, ...rest } = options
  return composeNomoraQuote({
    trip: { ...officeTrip, returnDate: returnAfter(days), ...trip },
    car: {},
    pricing: withNomoraMinimum(compactDays(days, rate), minimum),
    equipment,
    settings,
    ...rest,
  })
}

test('Nomora minimum: a 2-day Compact at $55 shows Nomora\'s $75 top-up, and no add-on is sent', () => {
  // The site's own setting is not what is charged: Nomora's minimum is.
  const result = composeWithNomoraMinimum(2, { settings: { ...settings, minimumRentalCharge: 150 } })

  assert.deepEqual(lines(result), [
    ['vehicle_days', 'Vehicle rental (2 days × $55)', 110],
    ['minimum_charge', 'Minimum charge adjustment (to $185)', 75],
  ])
  assert.deepEqual(addonsSent(result), {}, 'the "Minimum rental charge" add-on stays off the booking')
  assert.deepEqual(result.missingItems, [])
  assert.deepEqual(result.notices, [])
  assert.equal(result.quote.vehicleDaysTotal, 110, 'the day rows hold the days only')
  assert.equal(result.quote.hourlyTotal, 0)
  assert.equal(result.quote.minimumRentalCharge, 185)
  assert.equal(result.quote.minimumChargeAdjustment, 75)
  assert.equal(result.quote.minimumChargeApplied, true)
  assert.equal(result.quote.minimumChargeTotal, 185)
  assert.equal(result.quote.vehicleRentalTotal, 185)
  assert.equal(result.quote.addonTotal, 0)
  // What class-booking charges: vehicle charge (top-up inside), then tax.
  assert.equal(result.nomora.quoteTotal, 185)
  assert.equal(result.quote.subtotal, 185)
  assert.equal(result.quote.estimatedTax, 12.95)
  assert.equal(result.quote.total, 197.95)
  assert.equal(result.nomora.total, 197.95)
  assert.equal(result.nomora.maxDiscount, 0, 'a code takes nothing off a topped-up rental')
  assertRowsAddUp(result)
})

test('Nomora minimum: a 5-day trip above the minimum has no minimum line', () => {
  const result = composeWithNomoraMinimum(5)
  assert.deepEqual(lines(result), [['vehicle_days', 'Vehicle rental (5 days × $55)', 275]])
  assert.equal(result.quote.minimumChargeAdjustment, 0)
  assert.equal(result.quote.minimumChargeApplied, false)
  assert.equal(result.quote.minimumRentalCharge, 185)
  assert.deepEqual(addonsSent(result), {})
  assert.equal(result.quote.subtotal, 275)
  assert.equal(result.quote.total, 294.25)
  assert.equal(result.nomora.maxDiscount, 90)
  assertRowsAddUp(result)
})

test('Nomora minimum: a 10% code on a short trip discounts nothing, and is not refused', () => {
  const promo = { code: 'HOTELX', promoCodeId: 'promo-1', discountType: 'percentage', discountValue: 10, rentalOnly: true }
  const result = composeWithNomoraMinimum(2, { promo })

  assert.equal(result.promoUnusable, undefined)
  assert.equal(result.quote.vehicleDiscount, 0)
  assert.equal(result.quote.minimumChargeAdjustment, 75)
  assert.equal(result.quote.total, 197.95)
  assert.equal(result.quote.lineItems.some((line) => line.type === 'referral_discount'), false)
  // The panel reads "at the minimum charge; no discount applies".
  assert.equal(result.quote.referralDiscountEligible, true)
  assert.equal(result.quote.referralDiscountLimitedByMinimum, false)
  assert.equal(result.nomora.promoCodeId, 'promo-1', 'the code still goes on the booking, for the referral')
  assert.deepEqual(addonsSent(result), {})

  // The codes the site's own minimum had to refuse are usable too.
  for (const code of [
    { ...promo, discountValue: 100, rentalOnly: false },
    { ...promo, discountType: 'fixed', discountValue: 5000, rentalOnly: false },
  ]) {
    const free = composeWithNomoraMinimum(2, { promo: code })
    assert.equal(free.promoUnusable, undefined)
    assert.equal(free.quote.vehicleDiscount, 0)
    assert.equal(free.quote.total, 197.95)
  }
})

test('Nomora minimum: a code on a long trip is capped so the day charges stay at the minimum', () => {
  const tenPercent = { code: 'HOTELX', promoCodeId: 'promo-1', discountType: 'percentage', discountValue: 10, rentalOnly: true }

  // 7 days, 385: 10% is 38.50, well inside the 200 above the minimum.
  const week = composeWithNomoraMinimum(7, { promo: tenPercent })
  assert.equal(week.quote.vehicleDiscount, 38.5)
  assert.equal(week.quote.referralDiscountLimitedByMinimum, false)
  assert.equal(week.quote.minimumChargeTotal, 346.5)
  assert.ok(week.quote.minimumChargeTotal >= 185)
  assert.equal(week.nomora.maxDiscount, 200)
  assertRowsAddUp(week)

  // 4 days at $50, 200: 10% would be 20, but only 15 lies above the minimum.
  const close = composeWithNomoraMinimum(4, { rate: 50, promo: tenPercent })
  assert.equal(close.nomora.maxDiscount, 15)
  assert.equal(close.quote.vehicleDiscount, 15)
  assert.equal(close.quote.minimumChargeTotal, 185)
  assert.equal(close.quote.minimumChargeAdjustment, 0)
  assert.equal(close.quote.referralDiscountLimitedByMinimum, true, 'the panel says the minimum limited the discount')
  assert.equal(close.quote.subtotal, 185)
  assert.equal(close.quote.total, 197.95)
  assert.deepEqual(lines(close), [
    ['vehicle_days', 'Vehicle rental (4 days × $50)', 200],
    ['referral_discount', 'Referral discount (HOTELX)', -15],
  ])
  assertRowsAddUp(close)

  // A whole-booking code is capped the same way, add-ons and all: 5 days,
  // 275 + Under 25 fee; 50% of the whole quote would be far over the 90.
  const wholeBooking = composeWithNomoraMinimum(5, { promo: { ...tenPercent, discountValue: 50, rentalOnly: false } }, { driverAge: '23' })
  assert.equal(wholeBooking.quote.vehicleDiscount, 90)
  assert.equal(wholeBooking.quote.minimumChargeTotal, 185)
  assert.equal(wholeBooking.quote.subtotal, Math.round((275 + wholeBooking.quote.under25FeeTotal - 90) * 100) / 100)
  assert.deepEqual(addonsSent(wholeBooking), { [itemId('Under 25 Fee')]: 1 })
  assertRowsAddUp(wholeBooking)
})

test('Nomora minimum: the top-up looks at the day charges only, and the hour rows stay as Nomora priced them', () => {
  // Days 165 + hours 33: Nomora tops the days up by 20, inside the charge.
  const pricing = withNomoraMinimum(threeDaysLate)
  assert.equal(pricing.quote.vehicleBaseCharge, 218)
  const result = composeNomoraQuote({ trip: { ...officeTrip, returnTime: '15:00' }, pricing, equipment, settings })
  assert.deepEqual(lines(result), [
    ['vehicle_days', 'Vehicle rental (3 days × $55)', 165],
    ['minimum_charge', 'Minimum charge adjustment (to $185)', 20],
    ['free_hours', '2 hours → FREE', 0],
    ['paid_hours', 'Extra hours (3 × $11)', 33],
  ])
  assert.equal(result.quote.vehicleDaysTotal, 165)
  assert.equal(result.quote.hourlyTotal, 33)
  assert.deepEqual(addonsSent(result), {})
  assert.equal(result.quote.subtotal, 218)
  assert.equal(result.quote.total, 233.26, 'the same total the add-on gave')
  assertRowsAddUp(result)
})

test('Nomora minimum: the add-on rounding cent still lands on the last priced add-on row', () => {
  const chairs = itemId('Beach Chairs')
  const cooler = itemId('Beach Cooler')
  const base = withNomoraMinimum(compactDays(3))
  const pricing = { ...base, addonRates: { ...base.addonRates, [chairs]: 1.115, [cooler]: 2.225 } }
  const result = composeNomoraQuote({ trip: officeTrip, selectedAddonIds: ['beach-chairs', 'beach-cooler'], pricing, equipment, settings })
  // Rounded each on its own the rows are 6.68 and 3.35, a cent over Nomora's
  // 10.02; the top-up is no add-on row, so the chairs row carries the cent.
  assert.deepEqual(result.addonDetails.map((addon) => [addon.id, addon.total]), [['beach-cooler', 6.68], ['beach-chairs', 3.34]])
  assert.equal(result.quote.addonTotal, 10.02)
  assert.equal(result.quote.minimumChargeAdjustment, 20)
  assert.equal(result.quote.subtotal, 195.02)
  assert.deepEqual(addonsSent(result), { [chairs]: 1, [cooler]: 1 })
  assertRowsAddUp(result)
})

test('without minimumRentalCharge on the quote the site\'s add-on top-up is unchanged', () => {
  for (const pricing of [
    threeDays,
    { ...threeDays, quote: { ...threeDays.quote, minimumRentalCharge: null } },
    { ...threeDays, quote: { ...threeDays.quote, minimumRentalCharge: 0, minimumChargeTopUp: 0 } },
  ]) {
    const result = compose({}, { pricing })
    assert.deepEqual(addonsSent(result), { [itemId('Minimum rental charge')]: 20 })
    assert.equal(result.quote.minimumChargeAdjustment, 20)
    assert.equal(result.quote.total, 197.95)
    assert.equal(result.nomora.maxDiscount, null, 'no cap is sent to promo/validate')
  }
})

test('Nomora minimum: a mixed quote without dailyBaseCharge reads the day rows as its day charges', () => {
  const pricing = withNomoraMinimum(threeDaysLate)
  delete pricing.quote.dailyBaseCharge
  const result = composeNomoraQuote({ trip: { ...officeTrip, returnTime: '15:00' }, pricing, equipment, settings })
  // Day charges 165 + top-up 20 − minimum 185: nothing left to discount,
  // although the hours (33) sit inside the vehicle charge.
  assert.equal(result.nomora.maxDiscount, 0)
})

test('Nomora minimum: a rental billed by the hour alone keeps a positive rental after discount', () => {
  const hourly = withNomoraMinimum({
    ...oneDay,
    quote: { ...oneDay.quote, billingUnit: 'hourly', unitQuantity: 6, quotedHourlyRate: 35, vehicleBaseCharge: 210, totalPrice: 210, perUnitBreakdown: Array.from({ length: 6 }, () => ({ date: 'hourly', effectiveRate: 35 })) },
  })
  const result = composeNomoraQuote({ trip: { ...officeTrip, pickupTime: '23:00', returnDate: '2026-12-03', returnTime: '05:00' }, pricing: hourly, equipment, settings })
  assert.equal(result.quote.vehicleRentalTotal, 210)
  assert.ok(result.quote.vehicleRentalAfterDiscount >= 185)
})
