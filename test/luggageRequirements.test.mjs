import test from 'node:test'
import assert from 'node:assert/strict'
import { luggageCountRequired, luggageCountError } from '../src/lib/luggageRequirements.js'
import { createBookingService } from '../server/bookingService.mjs'
const hotel = { pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up' }
test('luggage count is optional when only the car is delivered and collected', () => {
  assert.equal(luggageCountRequired(hotel), false)
  for (const luggageCount of ['', null, undefined, '  ', 0, '2']) assert.equal(luggageCountError({ ...hotel, luggageCount }), '')
  for (const luggageCount of [-1, 1.5, 'abc', false]) assert.match(luggageCountError({ ...hotel, luggageCount }), /0 or more/)
})
test('either shuttle direction and either luggage-transfer leg require the count, including valid zero', () => {
  for (const trip of [{ ...hotel, pickupLocation: 'Aruba Airport (AUA) (Shuttle)' }, { ...hotel, returnLocation: 'Office → Airport Shuttle' }, { ...hotel, pickupLocation: 'Hotel/Airbnb (Pick-Up → Office)' }, { ...hotel, returnLocation: 'Office → Hotel/Airbnb Shuttle' }, { ...hotel, luggageTransferPickup: true }, { ...hotel, luggageTransferReturn: true }]) {
    assert.equal(luggageCountRequired(trip), true); assert.match(luggageCountError(trip), /required/)
    assert.equal(luggageCountError({ ...trip, luggageCount: 0 }), '')
  }
})
test('server saves an omitted hotel count as unknown, keeps real zero, and enforces transfer counts', async () => {
  const records = new Map()
  const store = { async create(b) { records.set(b.id, b); return b }, async get(id) { return records.get(id) }, async update(id, p) { const b = { ...records.get(id), ...p }; records.set(id, b); return b }, async list() { return [...records.values()] } }
  const service = createBookingService({ store, now: () => new Date('2026-11-14T12:00:00Z'), emailer: { async sendBookingReceived() { return {} } } })
  const base = { ...hotel, carId: 'c1', pickupDate: '2026-12-01', returnDate: '2026-12-05', pickupTime: '08:00', returnTime: '08:00', customerName: 'Local test', customerEmail: 'test@example.com', passengerCount: 2, paymentMethod: 'Cash', preferredLanguage: 'English', pickupAccommodationName: 'Demo', pickupAccommodationAddress: 'Demo address', returnAccommodationSameAsPickup: true }
  const delivery = await service.createBookingRequest({ ...base, id: 'car-only', passengerCount: undefined })
  assert.equal(delivery.passengerCount, undefined)
  for (const location of [{ pickupLocation: 'Hotel/Airbnb (Pick-Up → Office)' }, { returnLocation: 'Office → Airport Shuttle' }]) {
    await assert.rejects(service.createBookingRequest({ ...base, ...location, passengerCount: undefined, luggageCount: 0 }), /Passenger count/)
  }
  const saved = await service.createBookingRequest({ ...base, id: 'optional', luggageCount: '' }); assert.equal(saved.luggageCount, undefined)
  const zero = await service.createBookingRequest({ ...base, id: 'zero', luggageCount: 0 }); assert.equal(zero.luggageCount, 0)
  for (const change of [{ luggageTransferPickup: true }, { luggageTransferReturn: true }, { returnLocation: 'Office → Airport Shuttle' }]) await assert.rejects(service.createBookingRequest({ ...base, ...change, id: 'required' }), /luggage items is required/)
})
