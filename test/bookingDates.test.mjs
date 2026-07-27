import assert from 'node:assert/strict'
import test from 'node:test'

import {
  defaultReturnDate,
  earliestPickupDate,
  defaultPickupDate,
  isLastMinutePickup,
  isShortLeadPickup,
  normalizeRentalDates,
  minimumReturnDate,
  pickupLeadTimeHours,
} from '../src/lib/bookingDates.js'

test('pickup allows next-day booking', () => {
  assert.equal(earliestPickupDate('2026-07-24'), '2026-07-25')
})

test('return date is at least two days after pickup', () => {
  assert.equal(minimumReturnDate('2026-07-26'), '2026-07-28')
})

test('return date defaults to three days after pickup', () => {
  assert.equal(defaultReturnDate('2026-07-26'), '2026-07-29')
  assert.deepEqual(
    normalizeRentalDates({
      pickup: '2026-07-26',
      ret: '',
      today: '2026-07-24',
    }),
    {
      pickup: '2026-07-26',
      ret: '2026-07-29',
    },
  )
})

test('last-minute pickup detects requests within 16 hours in Aruba time', () => {
  const now = new Date('2026-07-24T20:00:00-04:00')
  assert.equal(pickupLeadTimeHours('2026-07-25', '08:00', now), 12)
  assert.equal(isLastMinutePickup('2026-07-25', '08:00', 16, now), true)
  assert.equal(isLastMinutePickup('2026-07-25', '13:00', 16, now), false)
})

test('changing pickup automatically moves an invalid return date', () => {
  assert.deepEqual(
    normalizeRentalDates({
      pickup: '2026-08-10',
      ret: '2026-08-11',
      today: '2026-07-24',
    }),
    {
      pickup: '2026-08-10',
      ret: '2026-08-13',
    },
  )
})

test('normalization preserves an already valid rental range', () => {
  assert.deepEqual(
    normalizeRentalDates({
      pickup: '2026-08-10',
      ret: '2026-08-15',
      today: '2026-07-24',
    }),
    {
      pickup: '2026-08-10',
      ret: '2026-08-15',
    },
  )
})

test('pickup defaults to two days out but next-day stays selectable', () => {
  assert.equal(defaultPickupDate('2026-07-24'), '2026-07-26')
  // The minimum a guest may choose is unchanged, so last-minute rentals are
  // still possible — they are only flagged, never blocked.
  assert.equal(earliestPickupDate('2026-07-24'), '2026-07-25')

  // Nothing supplied: fall back to the comfortable default.
  assert.equal(normalizeRentalDates({ today: '2026-07-24' }).pickup, '2026-07-26')

  // An explicit next-day request survives normalisation rather than being
  // bumped forward to the default.
  assert.equal(normalizeRentalDates({ pickup: '2026-07-25', today: '2026-07-24' }).pickup, '2026-07-25')

  // Anything before the minimum is clamped to the minimum, not the default.
  assert.equal(normalizeRentalDates({ pickup: '2026-07-20', today: '2026-07-24' }).pickup, '2026-07-25')
})

test('choosing a date sooner than the two-day default flags a short-lead request', () => {
  // Next day and same day are both short-lead regardless of the time of day,
  // which is what makes the notice appear as soon as the guest moves the date.
  assert.equal(isShortLeadPickup('2026-07-25', '2026-07-24'), true)
  assert.equal(isShortLeadPickup('2026-07-24', '2026-07-24'), true)
  // The default itself, and anything later, is normal lead time.
  assert.equal(isShortLeadPickup('2026-07-26', '2026-07-24'), false)
  assert.equal(isShortLeadPickup('2026-08-10', '2026-07-24'), false)
  assert.equal(isShortLeadPickup('', '2026-07-24'), false)
})
