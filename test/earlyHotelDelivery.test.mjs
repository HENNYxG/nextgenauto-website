import test from 'node:test'
import assert from 'node:assert/strict'
import { HOTEL_DELIVERY, pickupLocationOptions } from '../src/lib/bookingLocations.js'
import { afterHoursSelectionCount, isAfterHoursPickup, isEarlyHotelDelivery } from '../src/lib/rentalPricing.js'
import { createBookingService } from '../server/bookingService.mjs'
import { translateText } from '../src/lib/i18n.js'

test('hotel and Airbnb delivery before 8:30 takes the after-hours fee; other pickup places from 8:00 do not', () => {
  assert.ok(pickupLocationOptions.includes(HOTEL_DELIVERY))
  for (const time of ['00:00', '07:30', '08:00', '08:15', '17:30']) assert.equal(isAfterHoursPickup(time, HOTEL_DELIVERY), true, time)
  for (const time of ['08:30', '12:00', '17:00', '', undefined]) assert.equal(isAfterHoursPickup(time, HOTEL_DELIVERY), false, String(time))
  for (const place of pickupLocationOptions.filter((option) => option !== HOTEL_DELIVERY)) {
    assert.equal(isAfterHoursPickup('08:00', place), false, place)
    assert.equal(isAfterHoursPickup('07:30', place), true, place)
  }
  // The "we open at 8 AM" note is only for early deliveries, not evening ones.
  assert.equal(isEarlyHotelDelivery('08:00', HOTEL_DELIVERY), true)
  assert.equal(isEarlyHotelDelivery('17:30', HOTEL_DELIVERY), false)
  assert.equal(isEarlyHotelDelivery('07:30', 'NextGen Rental Office Walk-In'), false)
  // Collection at 8:00 on the return leg is still free, and the fee is per leg.
  assert.equal(afterHoursSelectionCount({ pickupLocation: HOTEL_DELIVERY, pickupTime: '08:00', returnTime: '08:00' }), 1)
  assert.equal(afterHoursSelectionCount({ pickupLocation: HOTEL_DELIVERY, pickupTime: '08:00', returnTime: '18:00' }), 2)
})

test('an 8:00 hotel delivery request is saved with the $25 fee, 8:30 without it', async () => {
  const site = { cars: [{ id: 'c1', status: 'active', name: 'Compact', pricePerDay: 80 }], addons: [], settings: { afterHoursFee: 25 } }
  let row
  const service = createBookingService({ store: { create: async (b) => (row = b), update: async (id, p) => (row = { ...row, ...p }) }, emailer: { sendBookingReceived: async () => ({}) }, getSiteData: async () => site, now: () => new Date('2026-11-14T12:00:00Z') })
  const base = { id: 'early', carId: 'c1', pickupDate: '2026-12-01', returnDate: '2026-12-05', returnTime: '08:00', pickupLocation: HOTEL_DELIVERY, returnLocation: 'Return at our office', pickupAccommodationName: 'Hotel', pickupAccommodationAddress: 'Street 1', customerName: 'Test', customerEmail: 'test@example.com', paymentMethod: 'Cash', preferredLanguage: 'English' }
  const early = await service.createBookingRequest({ ...base, pickupTime: '08:00' })
  const normal = await service.createBookingRequest({ ...base, pickupTime: '08:30' })
  assert.equal(early.afterHoursPickup, true)
  assert.equal(normal.afterHoursPickup, false)
  assert.equal(early.subtotalPrice - normal.subtotalPrice, 25)
})

test('the delivery fee text exists in Spanish and Dutch', () => {
  for (const text of ['Delivery before 8:30 AM or after 5 PM adds', 'We open at 8 AM, so delivery before 8:30 AM adds', 'To avoid the fee, choose a time from 8:30 AM to 5 PM.']) {
    for (const locale of ['es', 'nl']) assert.notEqual(translateText(text, locale), text, `${locale}: ${text}`)
  }
})
