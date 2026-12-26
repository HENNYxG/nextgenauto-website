import test from 'node:test'
import assert from 'node:assert/strict'
import { isHolidayPickup, isLastMinuteBooking } from '../src/lib/cancellationPolicy.js'

test('holiday cancellation window is pickups Dec 15 through Jan 31', () => {
  for (const date of ['2026-12-15', '2026-12-23', '2026-12-31', '2027-01-01', '2027-01-31']) assert.equal(isHolidayPickup(date), true, date)
  for (const date of ['2026-12-14', '2027-02-01', '2027-03-10', '', undefined, 'not-a-date']) assert.equal(isHolidayPickup(date), false, String(date))
})

test('the booking form makes the customer tick the cancellation policy before sending', async () => {
  const { readFile } = await import('node:fs/promises')
  const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
  assert.match(source, /<CancellationPolicyAgreement pickupDate=\{trip\.pickupDate\} pickupTime=\{trip\.pickupTime\}/)
  // Every booking must tick it (Mina, Dec 26 2026), not only last-minute ones.
  assert.match(source, /if \(!policyAgreed\) \{\s*setPolicyError\(true\)/)
  assert.match(source, /cancellationPolicyAccepted: true,/)
  const box = source.slice(source.indexOf('function CancellationPolicyAgreement('), source.indexOf('function BookingSummary('))
  assert.equal((box.match(/<input id="booking-policy-agree" type="checkbox"/g) || []).length, 1)
  assert.doesNotMatch(box, /if \(!(required|lastMinute)\) \{\s*return/)
})

test('bookings made within 7 days of pickup are last-minute (no free cancellation), high season included', () => {
  const bookedAt = new Date('2027-02-03T12:00:00-04:00')
  assert.equal(isLastMinuteBooking({ pickupDate: '2027-02-08', pickupTime: '10:00', bookedAt }), true)
  assert.equal(isLastMinuteBooking({ pickupDate: '2027-02-10', pickupTime: '12:00', bookedAt }), false)
  assert.equal(isLastMinuteBooking({ pickupDate: '2027-02-20', pickupTime: '10:00', bookedAt }), false)
  // High season: booked early gets the same 7-day free window; booked within 7 days is last-minute.
  assert.equal(isLastMinuteBooking({ pickupDate: '2027-01-20', pickupTime: '10:00', bookedAt: new Date('2026-12-15T12:00:00-04:00') }), false)
  assert.equal(isLastMinuteBooking({ pickupDate: '2026-12-20', pickupTime: '10:00', bookedAt: new Date('2026-12-15T12:00:00-04:00') }), true)
})
