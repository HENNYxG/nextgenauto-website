import test from 'node:test'
import assert from 'node:assert/strict'
import { isHolidayPickup } from '../src/lib/cancellationPolicy.js'

test('holiday cancellation window is pickups Dec 15 through Jan 31', () => {
  for (const date of ['2026-12-15', '2026-12-23', '2026-12-31', '2027-01-01', '2027-01-31']) assert.equal(isHolidayPickup(date), true, date)
  for (const date of ['2026-12-14', '2027-02-01', '2027-03-10', '', undefined, 'not-a-date']) assert.equal(isHolidayPickup(date), false, String(date))
})
