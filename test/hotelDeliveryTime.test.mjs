import test from 'node:test'
import assert from 'node:assert/strict'
import { HOTEL_DELIVERY, HOTEL_DELIVERY_TOO_EARLY_MESSAGE, isTooEarlyForHotelDelivery, pickupLocationOptions } from '../src/lib/bookingLocations.js'
import { validateBookingRequestInput } from '../server/bookingService.mjs'
import { translateText } from '../src/lib/i18n.js'

const now = new Date('2026-11-14T12:00:00Z')
const base = { carId: 'c1', pickupDate: '2026-12-01', returnDate: '2026-12-05', returnTime: '08:00', pickupAccommodationName: 'Hotel', pickupAccommodationAddress: 'Street 1', pickupLocation: HOTEL_DELIVERY, returnLocation: 'Return at our office', customerName: 'Test', customerEmail: 'test@example.com', paymentMethod: 'Cash', preferredLanguage: 'English' }

test('hotel and Airbnb deliveries start at 8:30, other pickup places keep every time', () => {
  assert.ok(pickupLocationOptions.includes(HOTEL_DELIVERY))
  for (const time of ['00:00', '07:30', '08:00']) assert.equal(isTooEarlyForHotelDelivery(HOTEL_DELIVERY, time), true, time)
  for (const time of ['08:30', '09:00', '18:00', '']) assert.equal(isTooEarlyForHotelDelivery(HOTEL_DELIVERY, time), false, time)
  for (const place of pickupLocationOptions.filter((option) => option !== HOTEL_DELIVERY)) assert.equal(isTooEarlyForHotelDelivery(place, '08:00'), false, place)
})

test('the server refuses a hotel delivery before 8:30 from an old open page', () => {
  assert.throws(() => validateBookingRequestInput({ ...base, pickupTime: '08:00' }, now), { message: HOTEL_DELIVERY_TOO_EARLY_MESSAGE, statusCode: 400 })
  assert.doesNotThrow(() => validateBookingRequestInput({ ...base, pickupTime: '08:30' }, now))
  assert.doesNotThrow(() => validateBookingRequestInput({ ...base, pickupLocation: 'NextGen Rental Office Walk-In', pickupTime: '08:00' }, now))
})

test('the delivery time texts exist in Spanish and Dutch', () => {
  for (const text of [HOTEL_DELIVERY_TOO_EARLY_MESSAGE, 'Hotel and Airbnb delivery: 8:30 AM–5 PM.', 'Delivery after 5 PM adds']) {
    for (const locale of ['es', 'nl']) assert.notEqual(translateText(text, locale), text, `${locale}: ${text}`)
  }
})
