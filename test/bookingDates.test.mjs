import assert from 'node:assert/strict'
import test from 'node:test'

import {
  defaultReturnDate,
  earliestPickupDate,
  normalizeRentalDates,
  minimumReturnDate,
} from '../src/lib/bookingDates.js'

test('pickup requires two full days of advance notice', () => {
  assert.equal(earliestPickupDate('2026-07-24'), '2026-07-26')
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
