import assert from 'node:assert/strict'
import test from 'node:test'

let isCarAvailable
try {
  ({ isCarAvailable } = await import('../src/lib/availability.js'))
} catch {}

test('overlapping reservations do not consume category inventory', () => {
  assert.equal(typeof isCarAvailable, 'function')

  const bookings = [
    {
      id: 'existing-booking',
      carId: 'compact',
      pickupDate: '2026-08-10',
      returnDate: '2026-08-15',
      status: 'confirmed',
    },
  ]

  assert.equal(
    isCarAvailable('compact', '2026-08-11', '2026-08-14', bookings, []),
    true,
  )
})

test('an explicit admin block makes a category unavailable for overlapping dates', () => {
  assert.equal(typeof isCarAvailable, 'function')

  const blocks = [
    {
      id: 'maintenance',
      carId: 'compact',
      startDate: '2026-08-10',
      endDate: '2026-08-15',
    },
  ]

  assert.equal(
    isCarAvailable('compact', '2026-08-11', '2026-08-14', [], blocks),
    false,
  )
  assert.equal(
    isCarAvailable('compact', '2026-08-16', '2026-08-18', [], blocks),
    true,
  )
})
