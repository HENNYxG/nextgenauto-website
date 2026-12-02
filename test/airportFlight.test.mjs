import assert from 'node:assert/strict'
import test from 'node:test'
import { AIRPORT_SHUTTLE_PICKUP, FLIGHT_FOLLOWUP_MESSAGE, FLIGHT_NOT_BOOKED_LABEL, deferredFlightNotice } from '../src/lib/airportFlight.js'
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

test('airport requests accept empty flight fields and counts at every lead time, in English and Spanish', async () => {
  for (const preferredLanguage of ['Spanish', 'English']) {
    for (const pickupDate of ['2026-11-14', '2026-11-15', '2026-11-23', '2026-11-24']) {
      const { service } = setup()
      const saved = await service.createBookingRequest({ ...base, pickupDate, pickupTime: '15:00', returnDate: '2026-11-28', preferredLanguage, flightNumber: '', airline: '', flightNotBooked: false, passengerCount: undefined, luggageCount: undefined })
      assert.equal(saved.flightNumber, undefined)
      assert.equal(saved.airline, undefined)
      assert.equal(saved.flightNotBooked, false)
    }
  }
})

test('server accepts a short-lead airport request with a flight number and no airline', async () => {
  const { service, records, sent } = setup()
  await assert.rejects(service.createBookingRequest({ ...base, flightDetailsLater: 'true' }), /true or false/)
  await assert.rejects(service.createBookingRequest({ ...base, flightNotBooked: 'true' }), /true or false/)
  assert.equal(records.size, 0)
  assert.equal(sent.length, 0)
  const saved = await service.createBookingRequest({ ...base, id: 'provided', flightNumber: ' AA123 ', airline: ' American Airlines ' })
  assert.equal(saved.flightNumber, 'AA123')
  assert.equal(saved.airline, 'American Airlines')
  assert.equal(rowToBooking(bookingToRow(saved)).airline, 'American Airlines')
  assert.equal(saved.flightNotBooked, false)
  assert.equal(sent.length, 1)
  const noAirline = await service.createBookingRequest({ ...base, id: 'no-airline', flightNumber: 'AA1234' })
  assert.equal(noAirline.airline, undefined)
  assert.equal(noAirline.flightNumber, 'AA1234')
})

test('unbooked-flight exception persists, ignores stale airline and flight number, and appears in customer and team emails', async () => {
  const { service, sent } = setup()
  const saved = await service.createBookingRequest({ ...base, id: 'unbooked', flightNotBooked: true, flightNumber: 'STALE123', airline: 'Stale Airways' })
  assert.equal(saved.flightNotBooked, true)
  assert.equal(saved.flightNumber, undefined)
  assert.equal(saved.airline, undefined)
  assert.equal(rowToBooking(bookingToRow(saved)).flightNotBooked, true)
  assert.equal((await service.listBookings())[0].flightNotBooked, true)
  assert.match(sent[0].teamEmail.text, /Flight not booked — details pending/)
  for (const render of [renderBookingReceivedCustomerEmail, renderBookingReceivedTeamEmail]) {
    const email = render(saved)
    assert.ok(email.text.includes(FLIGHT_NOT_BOOKED_LABEL))
    assert.ok(email.text.includes(FLIGHT_FOLLOWUP_MESSAGE))
    assert.ok(email.html.includes(FLIGHT_FOLLOWUP_MESSAGE))
    assert.doesNotMatch(email.text, /STALE123|Stale Airways/)
  }
})

test('send-later choice survives storage and gives staff and renters the right follow-up', async () => {
  const { service, sent } = setup()
  const booking = await service.createBookingRequest({ ...base, flightDetailsLater: true, flightNumber: 'STALE123', airline: 'Stale Airways' })
  const saved = rowToBooking(bookingToRow(booking))
  assert.equal(saved.flightDetailsLater, true)
  assert.equal(saved.flightNotBooked, false)
  assert.equal(saved.flightNumber, undefined)
  assert.equal(saved.airline, undefined)
  assert.equal((await service.listBookings())[0].flightDetailsLater, true)
  for (const email of [sent[0].teamEmail, renderBookingReceivedCustomerEmail(saved)]) {
    assert.ok(email.text.includes(deferredFlightNotice.label))
    assert.ok(email.text.includes(deferredFlightNotice.message))
    assert.doesNotMatch(email.text, /STALE123|Stale Airways|Flight not booked/)
  }
})

test('long-lead and non-airport requests can still submit without flight details', async () => {
  const { service } = setup()
  const longLead = await service.createBookingRequest({ ...base, id: 'ten-days', pickupDate: '2026-11-24', returnDate: '2026-11-27' })
  assert.equal(longLead.flightNumber, undefined)
  assert.equal(longLead.airline, undefined)
  const office = await service.createBookingRequest({ ...base, id: 'office', pickupLocation: 'NextGen Rental Office Walk-In', flightNotBooked: true, flightDetailsLater: true })
  assert.equal(office.flightNotBooked, false)
  assert.equal(office.flightDetailsLater, false)
  assert.equal(office.airline, undefined)
})

test('Spanish form explains optional flight fields and missing locations', () => {
  assert.equal(translateText("Optional — we'll confirm your flight via WhatsApp", 'es'), 'Opcional — confirmaremos tu vuelo por WhatsApp')
  assert.equal(translateText('Pickup location is required.', 'es'), 'Selecciona el lugar de recogida.')
  assert.equal(translateText('Return location is required.', 'es'), 'Selecciona el lugar de devolución.')
})

test('flight-pending notice is localized in the UI and customer emails', () => {
  for (const [locale, language] of [['es', 'Spanish'], ['nl', 'Dutch']]) {
    for (const text of [FLIGHT_NOT_BOOKED_LABEL, FLIGHT_FOLLOWUP_MESSAGE, deferredFlightNotice.label, deferredFlightNotice.message, 'I’ll send my flight details later', 'Flight number *', 'Airline (optional)']) assert.notEqual(translateText(text, locale), text)
    const email = renderBookingReceivedCustomerEmail({ ...base, flightNotBooked: true, preferredLanguage: language })
    assert.ok(!email.text.includes(FLIGHT_NOT_BOOKED_LABEL))
    assert.ok(!email.html.includes(FLIGHT_FOLLOWUP_MESSAGE))
    assert.ok(!email.text.includes(FLIGHT_FOLLOWUP_MESSAGE))
    const deferred = renderBookingReceivedCustomerEmail({ ...base, flightDetailsLater: true, preferredLanguage: language })
    assert.ok(deferred.text.includes(translateText(deferredFlightNotice.label, locale)))
    assert.ok(deferred.text.includes(translateText(deferredFlightNotice.message, locale)))
  }
})
