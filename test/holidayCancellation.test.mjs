import test from 'node:test'
import assert from 'node:assert/strict'
import { isHolidayPickup, needsPolicyAgreement } from '../src/lib/cancellationPolicy.js'

test('holiday cancellation window is pickups Dec 15 through Jan 31', () => {
  for (const date of ['2026-12-15', '2026-12-23', '2026-12-31', '2027-01-01', '2027-01-31']) assert.equal(isHolidayPickup(date), true, date)
  for (const date of ['2026-12-14', '2027-02-01', '2027-03-10', '', undefined, 'not-a-date']) assert.equal(isHolidayPickup(date), false, String(date))
})

test('the booking form makes the customer tick the cancellation policy before sending', async () => {
  const { readFile } = await import('node:fs/promises')
  const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
  assert.match(source, /<CancellationPolicyAgreement pickupDate=\{trip\.pickupDate\} pickupTime=\{trip\.pickupTime\}/)
  assert.match(source, /if \(policyRequired && !policyAgreed\) \{\s*setPolicyError\(true\)/)
  assert.match(source, /cancellationPolicyAccepted: policyRequired \? true : undefined/)
})

test('the tick box is required for bookings made within 7 days of pickup, high season included', () => {
  const bookedAt = new Date('2027-02-03T12:00:00-04:00')
  assert.equal(needsPolicyAgreement({ pickupDate: '2027-02-08', pickupTime: '10:00', bookedAt }), true)
  assert.equal(needsPolicyAgreement({ pickupDate: '2027-02-10', pickupTime: '12:00', bookedAt }), false)
  assert.equal(needsPolicyAgreement({ pickupDate: '2027-02-20', pickupTime: '10:00', bookedAt }), false)
  // High season: booked early gets the same 7-day free window; booked within 7 days must tick.
  assert.equal(needsPolicyAgreement({ pickupDate: '2027-01-20', pickupTime: '10:00', bookedAt: new Date('2026-12-15T12:00:00-04:00') }), false)
  assert.equal(needsPolicyAgreement({ pickupDate: '2026-12-20', pickupTime: '10:00', bookedAt: new Date('2026-12-15T12:00:00-04:00') }), true)
})
