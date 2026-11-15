import test from 'node:test'
import assert from 'node:assert/strict'
import { CRUISE_TERMINAL, pickupLocationOptions, dropoffLocationOptions, hasCruiseTerminal } from '../src/lib/bookingLocations.js'
import { airportFlightErrors } from '../src/lib/airportFlight.js'
import { createBookingService } from '../server/bookingService.mjs'
import { renderBookingReceivedCustomerEmail } from '../server/emailTemplates.mjs'
test('cruise terminal is offered for pickup and return without airport flight requirements', () => {
  assert.ok(pickupLocationOptions.includes(CRUISE_TERMINAL)); assert.ok(dropoffLocationOptions.includes(CRUISE_TERMINAL))
  assert.equal(hasCruiseTerminal({ returnLocation: CRUISE_TERMINAL }), true)
  assert.deepEqual(airportFlightErrors({ pickupLocation: CRUISE_TERMINAL, pickupDate: '2026-11-15' }, new Date('2026-11-14T12:00:00Z')), {})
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
  const { luggageCountRequired } = await import('../src/lib/luggageRequirements.js')
  const trip = { pickupLocation: CRUISE_TERMINAL, returnLocation: CRUISE_TERMINAL }
  const quote = calculateRentalQuote({ ...trip, car: { pricePerDay: 65 }, pickupDate: '2026-12-01', returnDate: '2026-12-02', minimumRentalCharge: 185, serviceSettings: { hotelDeliveryFee: 99, hotelDeliveryIncluded: false, hotelCollectionFee: 99, hotelCollectionIncluded: false } })
  assert.equal(quote.vehicleRentalTotal, 185); assert.equal(quote.hotelDeliveryFee, 0); assert.equal(quote.hotelPickupFee, 0); assert.equal(quote.subtotal, 185)
  assert.equal(luggageCountRequired(trip), false)
  assert.equal(luggageCountRequired({ ...trip, returnLocation: 'Office → Airport Shuttle' }), true)
  assert.equal(luggageCountRequired({ ...trip, luggageTransferPickup: true }), true)
})
