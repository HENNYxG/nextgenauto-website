import assert from 'node:assert/strict'
import test from 'node:test'
import { AIRPORT_SHUTTLE_PICKUP, FLIGHT_FOLLOWUP_MESSAGE, FLIGHT_NOT_BOOKED_LABEL, requiresAirportFlightNumber, airportFlightNumberError } from '../src/lib/airportFlight.js'
import { createBookingService } from '../server/bookingService.mjs'
import { bookingToRow, rowToBooking } from '../server/bookingRows.mjs'
import { renderBookingReceivedCustomerEmail, renderBookingReceivedTeamEmail } from '../server/emailTemplates.mjs'
import { translateText } from '../src/lib/i18n.js'

const now = new Date('2026-11-14T12:00:00Z')
const base = { carId: 'c1', pickupDate: '2026-11-16', pickupTime: '08:00', returnDate: '2026-11-19', returnTime: '08:00', pickupLocation: AIRPORT_SHUTTLE_PICKUP, returnLocation: 'Office → Airport Shuttle', customerName: 'Flight Test', customerEmail: 'flight-test@example.com', passengerCount: 2, luggageCount: 1, paymentMethod: 'Cash', preferredLanguage: 'English', driverAge: 30 }

function setup() {
  const records = new Map()
  const sent = []
  const store = {
    async create(booking) { records.set(booking.id, structuredClone(booking)); return booking },
    async get(id) { return structuredClone(records.get(id)) },
    async list() { return [...records.values()].map(b => structuredClone(b)) },
    async update(id, patch) { const next = { ...records.get(id), ...structuredClone(patch) }; records.set(id, next); return structuredClone(next) },
  }
  const service = createBookingService({ store, now: () => now, getSiteData: async () => ({ cars: [{ id: 'c1', status: 'active', name: 'Compact', pricePerDay: 55 }], addons: [] }), emailer: { async sendBookingReceived(payload) { sent.push(payload); return { customer: { skipped: true }, team: { skipped: true } } } } })
  return { service, records, sent }
}

test('airport flight number is required for 0–9 calendar days and optional at 10 or more', () => {
  for (const pickupDate of ['2026-11-14', '2026-11-15', '2026-11-23']) {
    assert.equal(requiresAirportFlightNumber({ ...base, pickupDate }, now), true)
    assert.match(airportFlightNumberError({ ...base, pickupDate, flightNumber: ' ' }, now), /flight number/)
  }
  for (const pickupDate of ['2026-11-24', '2026-11-25', '2027-01-01']) assert.equal(requiresAirportFlightNumber({ ...base, pickupDate }, now), false)
  assert.equal(requiresAirportFlightNumber({ ...base, flightNotBooked: true }, now), false)
  assert.equal(airportFlightNumberError({ ...base, flightNumber: 'AA123' }, now), '')
  assert.equal(requiresAirportFlightNumber({ ...base, pickupDate: '2026-11-13' }, now), false)
  assert.equal(requiresAirportFlightNumber({ ...base, pickupDate: 'bad' }, now), false)
})

test('boundary is based on Aruba midnight rather than UTC or the server time zone', () => {
  const input = { ...base, pickupDate: '2026-11-24' }
  assert.equal(requiresAirportFlightNumber(input, new Date('2026-11-15T03:59:59Z')), false)
  assert.equal(requiresAirportFlightNumber(input, new Date('2026-11-15T04:00:00Z')), true)
})

test('hotel, office walk-in and return-only airport locations do not trigger the airport requirement', () => {
  for (const pickupLocation of ['Hotel/Airbnb Drop Off', 'Hotel/Airbnb (Pick-Up → Office)', 'NextGen Rental Office Walk-In', '']) {
    assert.equal(requiresAirportFlightNumber({ ...base, pickupLocation, returnLocation: 'Office → Airport Shuttle' }, now), false)
  }
})

test('server blocks short-lead airport requests without a flight number or explicit exception before saving or emailing', async () => {
  const { service, records, sent } = setup()
  for (const flightNumber of [undefined, '', '   ']) await assert.rejects(service.createBookingRequest({ ...base, flightNumber }), /flight number/)
  await assert.rejects(service.createBookingRequest({ ...base, flightNotBooked: 'true' }), /true or false/)
  assert.equal(records.size, 0)
  assert.equal(sent.length, 0)
  const saved = await service.createBookingRequest({ ...base, id: 'provided', flightNumber: ' AA123 ' })
  assert.equal(saved.flightNumber, 'AA123')
  assert.equal(saved.flightNotBooked, false)
  assert.equal(sent.length, 1)
})

test('unbooked-flight exception persists, ignores stale typed numbers, and appears in customer and team emails', async () => {
  const { service, sent } = setup()
  const saved = await service.createBookingRequest({ ...base, id: 'unbooked', flightNotBooked: true, flightNumber: 'STALE123' })
  assert.equal(saved.flightNotBooked, true)
  assert.equal(saved.flightNumber, undefined)
  assert.equal(rowToBooking(bookingToRow(saved)).flightNotBooked, true)
  assert.equal((await service.listBookings())[0].flightNotBooked, true)
  assert.match(sent[0].teamEmail.text, /Flight not booked — details pending/)
  for (const render of [renderBookingReceivedCustomerEmail, renderBookingReceivedTeamEmail]) {
    const email = render(saved)
    assert.ok(email.text.includes(FLIGHT_NOT_BOOKED_LABEL))
    assert.ok(email.text.includes(FLIGHT_FOLLOWUP_MESSAGE))
    assert.ok(email.html.includes(FLIGHT_FOLLOWUP_MESSAGE))
    assert.doesNotMatch(email.text, /STALE123/)
  }
})

test('long-lead and non-airport requests can still submit without flight details', async () => {
  const { service } = setup()
  const longLead = await service.createBookingRequest({ ...base, id: 'ten-days', pickupDate: '2026-11-24', returnDate: '2026-11-27' })
  assert.equal(longLead.flightNumber, undefined)
  const office = await service.createBookingRequest({ ...base, id: 'office', pickupLocation: 'NextGen Rental Office Walk-In', flightNotBooked: true })
  assert.equal(office.flightNotBooked, false)
})

test('flight-pending notice is localized in the UI and customer emails', () => {
  for (const [locale, language] of [['es', 'Spanish'], ['nl', 'Dutch']]) {
    for (const text of [FLIGHT_NOT_BOOKED_LABEL, FLIGHT_FOLLOWUP_MESSAGE, "I haven't booked my flight yet", 'Flight number *']) assert.notEqual(translateText(text, locale), text)
    const email = renderBookingReceivedCustomerEmail({ ...base, flightNotBooked: true, preferredLanguage: language })
    assert.ok(!email.text.includes(FLIGHT_NOT_BOOKED_LABEL))
    assert.ok(!email.html.includes(FLIGHT_FOLLOWUP_MESSAGE))
    assert.ok(!email.text.includes(FLIGHT_FOLLOWUP_MESSAGE))
  }
})
