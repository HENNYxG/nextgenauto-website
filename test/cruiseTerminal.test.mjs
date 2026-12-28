import test from 'node:test'
import assert from 'node:assert/strict'
import { CRUISE_TERMINAL, pickupLocationOptions, dropoffLocationOptions, hasCruiseTerminal } from '../src/lib/bookingLocations.js'
import { createBookingService } from '../server/bookingService.mjs'
import { renderBookingReceivedCustomerEmail } from '../server/emailTemplates.mjs'
test('cruise terminal is offered for pickup and return without airport flight requirements', () => {
  assert.ok(pickupLocationOptions.includes(CRUISE_TERMINAL)); assert.ok(dropoffLocationOptions.includes(CRUISE_TERMINAL))
  assert.equal(hasCruiseTerminal({ returnLocation: CRUISE_TERMINAL }), true)
})
test('terminal booking saves ship details, omits stale ship data for other locations and localizes safe emails', async () => {
  let row
  const service = createBookingService({ store: { async create(b) { row = b; return b }, async update(id, patch) { row = { ...row, ...patch }; return row } }, now: () => new Date('2026-11-14T12:00:00Z'), emailer: { async sendBookingReceived() { return {} } } })
  const input = { id: 'cruise-demo', carId: 'c1', pickupDate: '2026-12-01', returnDate: '2026-12-03', pickupTime: '08:00', returnTime: '08:00', pickupLocation: CRUISE_TERMINAL, returnLocation: CRUISE_TERMINAL, customerName: 'Cruise Test', customerEmail: 'cruise@example.com', passengerCount: 2, luggageCount: 1, paymentMethod: 'Cash', preferredLanguage: 'English', cruiseShipName: '  Sample <Ship>  ', flightArrivalDate: '2026-12-01', flightNumber: 'STALE', airline: 'STALE' }
  const saved = await service.createBookingRequest(input); assert.equal(saved.cruiseShipName, 'Sample <Ship>'); assert.equal(row.pickupLocation, CRUISE_TERMINAL); assert.equal(saved.flightArrivalDate, undefined); assert.equal(saved.flightNumber, undefined); assert.equal(saved.airline, undefined)
  for (const [language, label] of [['English', 'Cruise ship'], ['Spanish', 'Crucero'], ['Dutch', 'Cruiseschip']]) {
    const email = renderBookingReceivedCustomerEmail({ ...saved, preferredLanguage: language })
    assert.ok(email.text.includes(label)); assert.ok(email.html.includes('Sample &lt;Ship&gt;')); assert.ok(!email.html.includes('Sample <Ship>'))
  }
  const other = await service.createBookingRequest({ ...input, pickupLocation: 'NextGen Rental Office Walk-In', returnLocation: 'Office → Airport Shuttle' }); assert.equal(other.cruiseShipName, undefined)
  await assert.rejects(service.createBookingRequest({ ...input, cruiseShipName: 'x'.repeat(121) }), /120 characters/)
})

test('terminal car delivery and collection are included and retain the existing minimum vehicle charge', async () => {
  const { calculateRentalQuote } = await import('../src/lib/rentalPricing.js')
  const { luggageCountError } = await import('../src/lib/luggageRequirements.js')
  const trip = { pickupLocation: CRUISE_TERMINAL, returnLocation: CRUISE_TERMINAL }
  const quote = calculateRentalQuote({ ...trip, car: { pricePerDay: 65 }, pickupDate: '2026-12-01', returnDate: '2026-12-02', minimumRentalCharge: 185, serviceSettings: { hotelDeliveryFee: 99, hotelDeliveryIncluded: false, hotelCollectionFee: 99, hotelCollectionIncluded: false } })
  assert.equal(quote.vehicleRentalTotal, 185); assert.equal(quote.hotelDeliveryFee, 0); assert.equal(quote.hotelPickupFee, 0); assert.equal(quote.subtotal, 185)
  assert.equal(luggageCountError(trip), '')
  assert.equal(luggageCountError({ ...trip, returnLocation: 'Office → Airport Shuttle' }), '')
  assert.equal(luggageCountError({ ...trip, luggageTransferPickup: true }), '')
})

test('only a cruise terminal pickup may come back the same day, and the dates follow the pickup location', async () => {
  const { allowsSameDayReturn, returnLocationFor } = await import('../src/lib/bookingLocations.js')
  const { datesForPickupLocation, minimumReturnDate, normalizeRentalDates, returnTimeFollowsPickup } = await import('../src/lib/bookingDates.js')
  const { validateRentalDates, calculateRentalQuote } = await import('../src/lib/rentalPricing.js')
  assert.deepEqual(pickupLocationOptions.filter(allowsSameDayReturn), [CRUISE_TERMINAL])
  assert.equal(returnLocationFor(CRUISE_TERMINAL, dropoffLocationOptions[0]), CRUISE_TERMINAL)
  assert.equal(returnLocationFor(CRUISE_TERMINAL, 'Return at our office'), 'Return at our office')
  assert.equal(returnLocationFor(pickupLocationOptions[0], CRUISE_TERMINAL), dropoffLocationOptions[0])

  assert.equal(minimumReturnDate('2027-01-13', { sameDay: true }), '2027-01-13')
  // Untouched default dates become a day trip; chosen dates stay; leaving the terminal undoes it.
  assert.equal(datesForPickupLocation({ pickup: '2027-01-13', ret: '2027-01-16', sameDay: true }).ret, '2027-01-13')
  assert.equal(datesForPickupLocation({ pickup: '2027-01-13', ret: '2027-01-15', sameDay: true }).ret, '2027-01-15')
  assert.equal(datesForPickupLocation({ pickup: '2027-01-13', ret: '2027-01-13', sameDay: false }).ret, '2027-01-16')
  // A day trip stays one when its date moves either way.
  for (const pickup of ['2027-01-10', '2027-01-20']) {
    assert.deepEqual(normalizeRentalDates({ pickup, ret: '2027-01-13', previousPickup: '2027-01-13', sameDay: true, today: '2027-01-01' }), { pickup, ret: pickup })
  }

  const day = { pickupDate: '2027-01-13', returnDate: '2027-01-13', pickupTime: '09:00' }
  assert.equal(returnTimeFollowsPickup({ ...day, returnTime: '09:00' }), false)
  assert.equal(returnTimeFollowsPickup({ ...day, returnTime: '16:00' }), true)
  assert.equal(returnTimeFollowsPickup({ ...day, returnDate: '2027-01-14', returnTime: '08:00' }), true)
  assert.equal(validateRentalDates('2027-01-13', '2027-01-13').valid, false)
  assert.deepEqual(validateRentalDates('2027-01-13', '2027-01-13', { sameDay: true }), { valid: true, rentalDays: 1, minimumRentalDays: 1 })
  const quote = calculateRentalQuote({ car: { pricePerDay: 50 }, ...day, returnTime: '16:00', pickupLocation: CRUISE_TERMINAL, returnLocation: CRUISE_TERMINAL })
  assert.equal(quote.subtotal, 185)
  assert.equal(quote.extraHours, 0)
})

test('a day trip is priced 8 to 5 until both times are chosen', async () => {
  const { availabilityQuery, remoteQuoteTrip } = await import('../src/lib/nomoraPricing.js')
  const trip = { carId: 'c1', pickupDate: '2027-01-13', returnDate: '2027-01-13' }
  const times = (extra) => { const { pickupTime, returnTime } = remoteQuoteTrip({ ...trip, ...extra }); return [pickupTime, returnTime] }
  assert.deepEqual(times({}), ['08:00', '17:00'])
  assert.deepEqual(times({ pickupTime: '10:00' }), ['10:00', '17:00'])
  assert.deepEqual(times({ pickupTime: '10:00', returnTime: '15:30' }), ['10:00', '15:30'])
  assert.deepEqual(availabilityQuery({ pickup: '2027-01-13', ret: '2027-01-13', pickupTime: '10:00', returnTime: '', timesKnown: true }), { pickup: '2027-01-13', ret: '2027-01-13' })
})
