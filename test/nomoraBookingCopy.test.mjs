import assert from 'node:assert/strict'
import test from 'node:test'
import { applyBookingPatch, createBookingService } from '../server/bookingService.mjs'
import { getAdminBookingStatusPresentation } from '../src/lib/adminBookingPresentation.js'
import { NOMORA_RECORD_STATUS, isNomoraRecord } from '../src/lib/nomoraPricing.js'

// What the Nomora backend hands back for a booking Nomora took.
const nomoraBooking = {
  id: 'KQ7M2XPA',
  nomoraBookingId: 'b0000000-0000-4000-8000-000000000001',
  pricingSource: 'nomora',
  requestKind: 'request',
  status: 'pending',
  source: 'website',
  createdAt: '2026-12-02T20:00:00.000Z',
  updatedAt: '2026-12-02T20:00:00.000Z',
  carId: 'c1',
  vehicleName: 'Compact',
  pickupDate: '2026-12-20',
  pickupTime: '10:00',
  returnDate: '2026-12-24',
  returnTime: '10:00',
  pickupLocation: 'Aruba Airport (AUA) (Shuttle)',
  returnLocation: 'Office to Airport Shuttle',
  customerName: 'Jane Traveler',
  customerEmail: 'jane@example.com',
  preferredLanguage: 'English',
  totalPrice: 197.95,
}

function memoryStore() {
  const bookings = new Map()
  return {
    async create(booking) {
      if (bookings.has(booking.id)) throw Object.assign(new Error('A booking with this id already exists.'), { statusCode: 409 })
      bookings.set(booking.id, structuredClone(booking))
      return structuredClone(booking)
    },
    async get(id) { return bookings.has(id) ? structuredClone(bookings.get(id)) : null },
    async update(id, patch) {
      if (!bookings.has(id)) return null
      bookings.set(id, { ...bookings.get(id), ...structuredClone(patch) })
      return structuredClone(bookings.get(id))
    },
    async list() { return [...bookings.values()].map((booking) => structuredClone(booking)) },
  }
}

// An emailer that fails the test the moment anything is sent or scheduled.
const silentEmailer = new Proxy({}, {
  get: (_, name) => () => { throw new Error(`No email may go out for a Nomora booking (${String(name)}).`) },
})

function serviceWith(store, extra = {}) {
  return createBookingService({ store, emailer: silentEmailer, now: () => new Date('2026-12-02T20:00:05.000Z'), ...extra })
}

test('a Nomora booking is stored as a record: Nomora status, a link, no email, one alert', async () => {
  const store = memoryStore()
  const alerted = []
  const service = serviceWith(store, { onCreated: (booking) => { alerted.push(booking.id) } })

  const record = await service.recordNomoraBooking(nomoraBooking, { nomoraUrl: 'https://app.nomora.io/bookings/b0000000-0000-4000-8000-000000000001' })

  assert.equal(record.status, NOMORA_RECORD_STATUS)
  assert.equal(isNomoraRecord(record), true)
  assert.equal(record.nomoraUrl, 'https://app.nomora.io/bookings/b0000000-0000-4000-8000-000000000001')
  assert.deepEqual(record.events, [{ type: 'sent_to_nomora', at: '2026-12-02T20:00:00.000Z' }])
  assert.deepEqual(alerted, ['KQ7M2XPA'])
  const [listed] = await service.listBookings()
  assert.equal(listed.customerEmail, 'jane@example.com')
  assert.equal(listed.status, NOMORA_RECORD_STATUS)
  assert.deepEqual(getAdminBookingStatusPresentation(listed), { visualStatus: 'nomora', label: null })
})

test('a replayed Nomora booking stores nothing twice and alerts nobody again', async () => {
  const store = memoryStore()
  const alerted = []
  const service = serviceWith(store, { onCreated: (booking) => { alerted.push(booking.id) } })

  await service.recordNomoraBooking(nomoraBooking)
  assert.equal(await service.recordNomoraBooking(nomoraBooking), null)

  assert.equal((await store.list()).length, 1)
  assert.deepEqual(alerted, ['KQ7M2XPA'])
})

test('a Nomora record takes no status change, RC flag or pickup email here', async () => {
  const store = memoryStore()
  const service = serviceWith(store)
  await service.recordNomoraBooking(nomoraBooking)

  for (const payload of [
    { status: 'confirmed' },
    { status: 'rejected', rejectionReason: 'No cars.' },
    { status: 'cancelled', sendCancellationEmail: true },
    { status: 'active' },
    { action: 'rc_state', addedToRc: true },
    { action: 'pickup_instructions_schedule' },
    { action: 'pickup_instructions_send_now' },
  ]) {
    await assert.rejects(() => applyBookingPatch(service, 'KQ7M2XPA', payload), (error) => [400, 409].includes(error.statusCode), JSON.stringify(payload))
  }
  assert.equal((await store.get('KQ7M2XPA')).status, NOMORA_RECORD_STATUS)
})

test('a past Nomora record is not auto-completed and can still be noted and deleted', async () => {
  const store = memoryStore()
  const service = serviceWith(store, { now: () => new Date('2027-02-01T12:00:00.000Z') })
  await service.recordNomoraBooking(nomoraBooking)

  assert.equal((await service.listBookings())[0].status, NOMORA_RECORD_STATUS)
  const noted = await applyBookingPatch(service, 'KQ7M2XPA', { action: 'internal_note', internalNote: 'Called the customer.' })
  assert.equal(noted.internalNote, 'Called the customer.')
  const deleted = await service.deleteBooking('KQ7M2XPA', { actor: 'admin@example.com' })
  assert.equal(deleted.deletedBy, 'admin@example.com')
})
