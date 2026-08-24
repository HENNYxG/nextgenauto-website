import assert from 'node:assert/strict'
import test from 'node:test'

let getAdminBookingStatusPresentation
try {
  ({ getAdminBookingStatusPresentation } = await import('../src/lib/adminBookingPresentation.js'))
} catch {}

test('confirmed bookings added to RC get the distinct in-RC presentation', () => {
  assert.equal(typeof getAdminBookingStatusPresentation, 'function')
  assert.deepEqual(
    getAdminBookingStatusPresentation({ status: 'confirmed', addedToRc: true }),
    {
      visualStatus: 'confirmed-in-rc',
      label: 'Confirmed · In RC',
    },
  )
})

test('confirmed bookings not added to RC keep the plain confirmed presentation', () => {
  assert.equal(typeof getAdminBookingStatusPresentation, 'function')
  assert.deepEqual(
    getAdminBookingStatusPresentation({ status: 'confirmed', addedToRc: false }),
    {
      visualStatus: 'confirmed',
      label: null,
    },
  )
})

test('RC tracking does not recolor non-confirmed lifecycle statuses', () => {
  assert.equal(typeof getAdminBookingStatusPresentation, 'function')
  assert.deepEqual(
    getAdminBookingStatusPresentation({ status: 'active', addedToRc: true }),
    {
      visualStatus: 'active',
      label: null,
    },
  )
})
