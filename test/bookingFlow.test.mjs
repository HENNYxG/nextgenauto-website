import assert from 'node:assert/strict'
import test from 'node:test'
import { driverAgeValidationMessage } from '../src/lib/bookingFlow.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'

test('age validation covers missing, underage and malformed values before showing a quote', () => {
  for (const age of ['', undefined, null]) assert.match(driverAgeValidationMessage(age), /required/)
  for (const age of [20, '18', 0]) assert.match(driverAgeValidationMessage(age), /at least 21/)
  for (const age of [21.5, 'bad', 100, Infinity]) assert.match(driverAgeValidationMessage(age), /valid driver age/)
  for (const age of [21, '24', 25, 99]) assert.equal(driverAgeValidationMessage(age), '')
})

test('an early quote includes age-based fees, tax and the selected payment fee', () => {
  const input = { car: { pricePerDay: 55, under25FeeEnabled: true, under25FeePerDay: 18 }, pickupDate: '2027-01-01', returnDate: '2027-01-04', pickupTime: '08:00', returnTime: '08:00', driverAge: 24 }
  const cash = calculateRentalQuote(input)
  const credit = calculateRentalQuote({ ...input, paymentMethod: 'Credit' })
  assert.equal(cash.under25FeeTotal, 54)
  assert.equal(cash.subtotal, 239)
  assert.equal(cash.total, 255.73)
  assert.equal(credit.total, 264.68)
  assert.equal(calculateRentalQuote({ ...input, driverAge: 25 }).under25FeeTotal, 0)
})
