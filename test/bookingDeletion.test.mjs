import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { partitionBookings } from '../src/lib/bookingDeletion.js'
import { getAdminBookingStatusPresentation } from '../src/lib/adminBookingPresentation.js'
import { createBookingService } from '../server/bookingService.mjs'
import { createFileBookingStore } from '../server/storage.mjs'
import { toAvailabilityBookings } from '../server/publicBookings.mjs'

test('Deleted is separate from normal bookings and public availability regardless of lifecycle status', () => {
  const records = ['pending', 'confirmed', 'active', 'completed', 'rejected', 'cancelled'].flatMap(status => [
    { id: status, status },
    { id: `${status}-deleted`, status, deletedAt: '2026-11-14T12:00:00Z', addedToRc: true },
  ])
  const views = partitionBookings(records)
  assert.equal(views.bookings.length, 6)
  assert.equal(views.deletedBookings.length, 6)
  assert.ok(views.bookings.every(booking => !booking.deletedAt))
  assert.ok(toAvailabilityBookings(records).every(booking => ['pending', 'confirmed', 'active'].includes(booking.status)))
  assert.equal(toAvailabilityBookings(records).length, 3)
  for (const booking of views.deletedBookings) assert.deepEqual(getAdminBookingStatusPresentation(booking), { visualStatus: 'deleted', label: 'Deleted' })
})

test('file-backed deletion and restoration survive reloads with the original record intact', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nextgen-deleted-bookings-'))
  try {
    const path = join(dir, 'bookings.json')
    const original = { id: 'deleted-preview', status: 'cancelled', customerName: 'Test Customer', totalPrice: 215, internalNote: 'Keep this', addedToRc: true }
    const store = createFileBookingStore(path)
    await store.create(original)
    const service = createBookingService({ store, emailer: {}, now: () => new Date('2026-11-14T12:00:00Z') })
    await service.deleteBooking(original.id)
    const reloaded = createFileBookingStore(path)
    const deleted = await reloaded.get(original.id)
    assert.equal(deleted.deletedAt, '2026-11-14T12:00:00.000Z')
    assert.equal(partitionBookings(await reloaded.list()).bookings.length, 0)
    await createBookingService({ store: reloaded, emailer: {} }).restoreBooking(original.id)
    const restored = await createFileBookingStore(path).get(original.id)
    assert.equal(restored.deletedAt, null)
    for (const key of Object.keys(original)) assert.deepEqual(restored[key], original[key])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
