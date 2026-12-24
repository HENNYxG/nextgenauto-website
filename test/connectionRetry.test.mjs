import test from 'node:test'
import assert from 'node:assert/strict'
import { createBookingRequest, fetchRentalQuote, fetchVehicleAvailability, sendContactMessage } from '../src/lib/bookingApi.js'

const trip = { pickup: '2026-12-25', ret: '2026-12-26' }

// Runs `action` with a fetch that drops the first `drops` requests the way Safari does.
async function withDrops(drops, action) {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    if (calls <= drops) throw new TypeError('Load failed')
    return new Response(JSON.stringify({ cars: [], quote: {} }), { status: 200 })
  }
  try {
    const outcome = await action().then(() => 'ok', (error) => error.code || error.message)
    return { calls, outcome }
  } finally {
    globalThis.fetch = original
  }
}

test('availability and price survive a dropped request, and give up after three tries', async () => {
  assert.deepEqual(await withDrops(1, () => fetchVehicleAvailability(trip)), { calls: 2, outcome: 'ok' })
  assert.deepEqual(await withDrops(2, () => fetchRentalQuote({ carId: 'c6' })), { calls: 3, outcome: 'ok' })
  assert.deepEqual(await withDrops(9, () => fetchVehicleAvailability(trip)), { calls: 3, outcome: 'CONNECTION_LOST' })
})

test('a booking or a message is never sent twice by itself', async () => {
  assert.deepEqual(await withDrops(1, () => createBookingRequest({})), { calls: 1, outcome: 'CONNECTION_LOST' })
  assert.deepEqual(await withDrops(1, () => sendContactMessage({})), { calls: 1, outcome: 'CONNECTION_LOST' })
})

test('a request the page cancelled is not tried again', async () => {
  const controller = new AbortController()
  const result = await withDrops(9, () => {
    const pending = fetchVehicleAvailability(trip, controller.signal)
    controller.abort()
    return pending
  })
  assert.equal(result.calls, 1)
})
