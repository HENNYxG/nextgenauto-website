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
import * as bookingDates from '../src/lib/bookingDates.js'

test('pickup instructions are scheduled for 8 AM Aruba time two calendar days before pickup', () => {
  assert.equal(typeof bookingDates.pickupInstructionsSendAt, 'function')
  assert.equal(
    bookingDates.pickupInstructionsSendAt('2026-08-10'),
    '2026-08-08T12:00:00.000Z',
  )
})

test('pickup allows same-day booking', () => {
  assert.equal(earliestPickupDate('2026-07-24'), '2026-07-24')
})

test('same-day pickup requires at least six hours of lead time', () => {
  assert.equal(typeof bookingDates.hasMinimumPickupLeadTime, 'function')
  const now = new Date('2026-07-24T10:00:00-04:00')
  assert.equal(bookingDates.hasMinimumPickupLeadTime('2026-07-24', '15:59', 6, now), false)
  assert.equal(bookingDates.hasMinimumPickupLeadTime('2026-07-24', '16:00', 6, now), true)
  assert.equal(bookingDates.hasMinimumPickupLeadTime('2026-07-25', '08:00', 6, now), true)
})

test('booking date boundaries use Aruba local time', () => {
  assert.equal(typeof bookingDates.arubaTodayIso, 'function')
  assert.equal(bookingDates.arubaTodayIso(new Date('2026-07-25T02:00:00.000Z')), '2026-07-24')
  assert.equal(bookingDates.arubaTodayIso(new Date('2026-07-25T04:00:00.000Z')), '2026-07-25')
})

test('flight arrival times run from 7 AM through 10 PM in 15-minute intervals', () => {
  const options = bookingDates.flightArrivalTimeOptions
  assert.ok(Array.isArray(options))
  assert.equal(options.length, 61)
  assert.deepEqual(options[0], { value: '07:00', label: '7:00 AM' })
  assert.deepEqual(options[1], { value: '07:15', label: '7:15 AM' })
  assert.deepEqual(options.at(-1), { value: '22:00', label: '10:00 PM' })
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

test('pickup defaults to two days out but same-day stays selectable', () => {
  assert.equal(defaultPickupDate('2026-07-24'), '2026-07-26')
  // The minimum a guest may choose is unchanged, so last-minute rentals are
  // still possible — they are only flagged, never blocked.
  assert.equal(earliestPickupDate('2026-07-24'), '2026-07-24')

  // Nothing supplied: fall back to the comfortable default.
  assert.equal(normalizeRentalDates({ today: '2026-07-24' }).pickup, '2026-07-26')

  // An explicit same-day request survives normalisation rather than being
  // bumped forward to the default.
  assert.equal(normalizeRentalDates({ pickup: '2026-07-24', today: '2026-07-24' }).pickup, '2026-07-24')
  assert.equal(normalizeRentalDates({ pickup: '2026-07-25', today: '2026-07-24' }).pickup, '2026-07-25')

  // Anything before the minimum is clamped to the minimum, not the default.
  assert.equal(normalizeRentalDates({ pickup: '2026-07-20', today: '2026-07-24' }).pickup, '2026-07-24')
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
