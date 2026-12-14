import test from 'node:test'
import assert from 'node:assert/strict'
import { isHolidayPickup } from '../src/lib/cancellationPolicy.js'

test('holiday cancellation window is pickups Dec 15 through Jan 31', () => {
  for (const date of ['2026-12-15', '2026-12-23', '2026-12-31', '2027-01-01', '2027-01-31']) assert.equal(isHolidayPickup(date), true, date)
  for (const date of ['2026-12-14', '2027-02-01', '2027-03-10', '', undefined, 'not-a-date']) assert.equal(isHolidayPickup(date), false, String(date))
})

test('the booking form makes the customer tick the cancellation policy before sending', async () => {
  const { readFile } = await import('node:fs/promises')
  const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
  assert.match(source, /<CancellationPolicyAgreement pickupDate=\{trip\.pickupDate\}/)
  assert.match(source, /if \(!policyAgreed\) \{\s*setPolicyError\(true\)/)
  assert.match(source, /cancellationPolicyAccepted: true/)
})
