import test from 'node:test'
import assert from 'node:assert/strict'
import { isHolidayPickup, prepareHostedEmail, renderBookingConfirmedEmail, renderBookingReceivedCustomerEmail } from '../server/emailTemplates.mjs'

const base = { id: 'NG-1', status: 'confirmed', customerFirstName: 'Alex', customerName: 'Alex Sample', customerEmail: 'alex@example.test', pickupDate: '2026-12-23', pickupTime: '10:00', returnDate: '2026-12-30', returnTime: '10:00', pickupLocation: 'Aruba Airport (AUA) (Shuttle)', preferredLanguage: 'English', events: [] }

test('holiday window is Dec 15 through Jan 31 by pickup date', () => {
  for (const date of ['2026-12-15', '2026-12-23', '2026-12-31', '2027-01-01', '2027-01-31']) assert.equal(isHolidayPickup(date), true, date)
  for (const date of ['2026-12-14', '2027-02-01', '2026-07-04', '', undefined]) assert.equal(isHolidayPickup(date), false, String(date))
})

for (const [preferredLanguage, phrase] of [['English', 'US$150 cancellation fee'], ['Spanish', 'cargo de cancelación de US$150'], ['Dutch', 'US$150 annuleringskosten']]) {
  test(`${preferredLanguage} accepted email shows the holiday fee box for holiday pickups only`, () => {
    const holiday = renderBookingConfirmedEmail({ ...base, preferredLanguage })
    assert.ok(holiday.html.includes(phrase))
    assert.ok(holiday.text.includes(phrase))
    const hosted = prepareHostedEmail('booking-confirmed', { ...base, preferredLanguage }, {})
    assert.ok(Object.values(hosted.variables).join('').includes(phrase))
    const regular = renderBookingConfirmedEmail({ ...base, preferredLanguage, pickupDate: '2027-03-10', returnDate: '2027-03-15' })
    assert.ok(!regular.html.includes('US$150'))
    const regularHosted = prepareHostedEmail('booking-confirmed', { ...base, preferredLanguage, pickupDate: '2027-03-10', returnDate: '2027-03-15' }, {})
    assert.ok(!Object.values(regularHosted.variables).join('').includes('US$150'))
  })
}

test('other emails do not show the holiday box', () => {
  assert.ok(!renderBookingReceivedCustomerEmail(base).html.includes('US$150'))
  assert.ok(!Object.values(prepareHostedEmail('booking-received-customer', base, {}).variables).join('').includes('US$150'))
})
