import assert from 'node:assert/strict'
import test from 'node:test'

import {
  calculateRentalQuote,
  dailyRateForDate,
  minimumChargeDays,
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

test('return date must be at least two calendar days after pickup', () => {
  assert.deepEqual(validateRentalDates('2026-08-10', '2026-08-11'), {
    valid: false,
    rentalDays: 1,
    minimumRentalDays: 2,
  })
  assert.deepEqual(validateRentalDates('2026-08-10', '2026-08-12'), {
    valid: true,
    rentalDays: 2,
    minimumRentalDays: 2,
  })
})

test('minimum charge is four days for compact cars and three for every other class', () => {
  assert.equal(minimumChargeDays({ category: 'Compact' }), 4)
  assert.equal(minimumChargeDays({ name: 'Compact' }), 4)
  assert.equal(minimumChargeDays(midSize), 3)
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
  assert.equal(quote.chargedRentalDays, 5)
  assert.equal(quote.vehicleDaysTotal, 305)
  assert.deepEqual(quote.dailyRates.map(({ date, rate }) => [date, rate]), [
    ['2026-08-10', 55],
    ['2026-08-11', 55],
    ['2026-08-12', 55],
    ['2026-08-13', 70],
    ['2026-08-14', 70],
  ])
})

test('two-day rentals remain selectable but use the vehicle minimum charge', () => {
  const regular = calculateRentalQuote({
    car: midSize,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-12',
    returnTime: '08:00',
    driverAge: 30,
  })
  const compact = calculateRentalQuote({
    car: { ...midSize, id: 'c1', name: 'Compact', category: 'Compact', pricePerDay: 39 },
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-12',
    returnTime: '08:00',
    driverAge: 30,
  })

  assert.equal(regular.actualRentalDays, 2)
  assert.equal(regular.chargedRentalDays, 3)
  assert.equal(regular.vehicleDaysTotal, 165)
  assert.equal(regular.minimumChargeApplied, true)
  assert.equal(compact.chargedRentalDays, 4)
  assert.equal(compact.vehicleDaysTotal, 156)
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
  assert.equal(quote.subtotal, 234)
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

  assert.equal(credit.subtotal, 165)
  assert.equal(credit.estimatedTax, 11.55)
  assert.equal(credit.creditCardFee, 6.18)
  assert.equal(credit.total, 182.73)
  assert.ok(credit.lineItems.some((item) => item.type === 'credit_card_fee' && item.total === 6.18))
  assert.equal(cash.creditCardFee, 0)
  assert.equal(cash.total, 176.55)
})
