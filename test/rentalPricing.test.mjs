import assert from 'node:assert/strict'
import test from 'node:test'

import {
  calculateRentalQuote,
  dailyRateForDate,
  validateRentalDates,
} from '../src/lib/rentalPricing.js'

const midSize = {
  id: 'c2',
  category: 'Mid-Size',
  pricePerDay: 55,
  hourlyRate: 10,
  gracePeriodHours: 2,
  under25FeeEnabled: true,
  under25FeePerDay: 18,
  dynamicPricing: [],
}

test('return date must be at least one calendar day after pickup', () => {
  assert.deepEqual(validateRentalDates('2026-08-10', '2026-08-11'), {
    valid: true,
    rentalDays: 1,
    minimumRentalDays: 1,
  })
  assert.deepEqual(validateRentalDates('2026-08-10', '2026-08-12'), {
    valid: true,
    rentalDays: 2,
    minimumRentalDays: 1,
  })
})

test('dynamic rates apply only to rental days inside each configured date range', () => {
  const car = {
    ...midSize,
    dynamicPricing: [
      { id: 'summer', startDate: '2026-08-13', endDate: '2026-08-14', pricePerDay: 70 },
    ],
  }
  assert.equal(dailyRateForDate(car, '2026-08-12'), 55)
  assert.equal(dailyRateForDate(car, '2026-08-13'), 70)
  assert.equal(dailyRateForDate(car, '2026-08-15'), 55)

  const quote = calculateRentalQuote({
    car,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-15',
    returnTime: '08:00',
    driverAge: 30,
  })

  assert.equal(quote.actualRentalDays, 5)
  assert.equal(quote.vehicleDaysTotal, 305)
  assert.equal(quote.vehicleRentalTotal, 305)
  assert.equal(quote.minimumChargeApplied, false)
  assert.deepEqual(quote.dailyRates.map(({ date, rate }) => [date, rate]), [
    ['2026-08-10', 55],
    ['2026-08-11', 55],
    ['2026-08-12', 55],
    ['2026-08-13', 70],
    ['2026-08-14', 70],
  ])
})

test('minimum charge adds a separate adjustment without changing the selected rental days', () => {
  const regular = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-12',
    returnTime: '08:00',
    driverAge: 30,
  })
  const aboveMinimum = calculateRentalQuote({
    car: { ...midSize, id: 'c5', name: 'Mini-Van', category: 'Mini-Van', pricePerDay: 119 },
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-12',
    returnTime: '08:00',
    driverAge: 30,
  })

  assert.equal(regular.actualRentalDays, 2)
  assert.equal(regular.dailyRates.length, 2)
  assert.equal(regular.vehicleDaysTotal, 110)
  assert.equal(regular.minimumRentalCharge, 185)
  assert.equal(regular.minimumChargeAdjustment, 75)
  assert.equal(regular.vehicleRentalTotal, 185)
  assert.equal(regular.minimumChargeApplied, true)
  assert.deepEqual(
    regular.lineItems.filter((item) => item.type === 'minimum_charge'),
    [{
      type: 'minimum_charge',
      label: 'Minimum charge adjustment (to $185)',
      quantity: 1,
      unitPrice: 75,
      total: 75,
    }],
  )
  assert.equal(aboveMinimum.vehicleDaysTotal, 238)
  assert.equal(aboveMinimum.minimumChargeAdjustment, 0)
  assert.equal(aboveMinimum.vehicleRentalTotal, 238)
  assert.equal(aboveMinimum.minimumChargeApplied, false)
  assert.equal(aboveMinimum.lineItems.some((item) => item.type === 'minimum_charge'), false)
})

test('minimum charge applies to the vehicle only and per-day fees use the actual duration', () => {
  const quote = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-12',
    returnTime: '08:00',
    returnLocation: 'Hotel/Airbnb Pick-up',
    driverAge: 24,
    addonDetails: [{ id: 'child-seat', label: 'Child Seat (2 days)', pricePerDay: 5, quantity: 1, total: 10 }],
  })

  assert.equal(quote.vehicleRentalTotal, 185)
  assert.equal(quote.under25FeeTotal, 36)
  assert.equal(quote.hotelPickupFee, 15)
  assert.equal(quote.addonTotal, 10)
  assert.equal(quote.subtotal, 246)
  assert.match(quote.lineItems.find((item) => item.type === 'under_25').label, /2 days/)
})

test('late-return pricing shows free grace hours separately and caps paid hours at the daily rate', () => {
  const freeOnly = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '10:00',
    driverAge: 30,
  })
  const capped = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '23:00',
    driverAge: 30,
  })

  assert.equal(freeOnly.freeGraceHours, 2)
  assert.equal(freeOnly.billableExtraHours, 0)
  assert.equal(freeOnly.hourlyTotal, 0)
  assert.equal(capped.freeGraceHours, 2)
  assert.equal(capped.billableExtraHours, 13)
  assert.equal(capped.hourlyTotal, 55)
  assert.equal(capped.hourlyDailyMaximumApplied, true)
  assert.match(capped.lineItems.find((item) => item.type === 'paid_hours').label, /Daily maximum/)
})

test('hotel pickup and enabled under-25 charges are included as distinct line items', () => {
  const quote = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '08:00',
    returnLocation: 'Hotel/Airbnb Pick-up',
    driverAge: 24,
  })

  assert.equal(quote.hotelPickupFee, 15)
  assert.equal(quote.under25FeeTotal, 54)
  assert.equal(quote.subtotal, 254)
  assert.ok(quote.lineItems.some((item) => item.type === 'hotel_pickup' && item.total === 15))
  assert.ok(quote.lineItems.some((item) => item.type === 'under_25' && item.total === 54))

  const disabled = calculateRentalQuote({
    car: { ...midSize, under25FeeEnabled: false },
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '08:00',
    driverAge: 21,
  })
  assert.equal(disabled.under25FeeTotal, 0)
})

test('credit card payment adds a 3.5% processing fee after estimated tax', () => {
  const credit = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '08:00',
    driverAge: 30,
    paymentMethod: 'Credit',
  })
  const cash = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '08:00',
    driverAge: 30,
    paymentMethod: 'Cash',
  })

  assert.equal(credit.subtotal, 185)
  assert.equal(credit.estimatedTax, 12.95)
  assert.equal(credit.creditCardFee, 6.93)
  assert.equal(credit.total, 204.88)
  assert.ok(credit.lineItems.some((item) => item.type === 'credit_card_fee' && item.total === 6.93))
  assert.equal(cash.creditCardFee, 0)
  assert.equal(cash.total, 197.95)
})

test('disabling cash tax removes tax only from cash payments', () => {
  const cash = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '08:00',
    driverAge: 30,
    paymentMethod: 'Cash',
    chargeTaxForCashPayments: false,
  })
  const credit = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '08:00',
    driverAge: 30,
    paymentMethod: 'Credit',
    chargeTaxForCashPayments: false,
  })

  assert.equal(cash.subtotal, 185)
  assert.equal(cash.estimatedTax, 0)
  assert.equal(cash.creditCardFee, 0)
  assert.equal(cash.total, 185)
  assert.equal(credit.subtotal, 185)
  assert.equal(credit.estimatedTax, 12.95)
  assert.equal(credit.creditCardFee, 6.93)
  assert.equal(credit.total, 204.88)
})

test('one-day rentals retain the existing minimum vehicle charge', () => {
  const quote = calculateRentalQuote({ car: midSize, pickupDate: '2026-08-10', returnDate: '2026-08-11', minimumRentalCharge: 185 })
  assert.equal(quote.actualRentalDays, 1)
  assert.equal(quote.minimumChargeAdjustment, 130)
  assert.equal(quote.vehicleRentalTotal, 185)
  assert.equal(validateRentalDates('2026-08-10', '2026-08-10').valid, false)
})
