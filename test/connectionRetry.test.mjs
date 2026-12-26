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

// The first `failures` answers are `status` with `body`, the rest succeed.
async function withServerErrors(failures, status, body, action) {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return calls <= failures ? new Response(body, { status }) : new Response('{"cars":[],"quote":{}}', { status: 200 })
  }
  try {
    const outcome = await action().then(() => 'ok', ({ message, status: seen, code }) => ({ message, status: seen, code }))
    return { calls, outcome }
  } finally {
    globalThis.fetch = original
  }
}

const crash = '{"error":"Unexpected server error."}'

test('availability and price survive a one-off server error', async () => {
  assert.deepEqual(await withServerErrors(1, 500, crash, () => fetchRentalQuote({ carId: 'c3' })), { calls: 2, outcome: 'ok' })
  assert.deepEqual(await withServerErrors(2, 503, '<html>', () => fetchVehicleAvailability(trip)), { calls: 3, outcome: 'ok' })
})

test('a lasting server error leaves the wording to the form, which has it in every language', async () => {
  assert.deepEqual(await withServerErrors(9, 500, crash, () => fetchRentalQuote({ carId: 'c3' })), { calls: 3, outcome: { message: '', status: 500, code: '' } })
})

test('an answer meant for the customer is shown at once, not asked again', async () => {
  const body = '{"error":"Prices are not available right now.","code":"NOMORA_UNAVAILABLE"}'
  assert.deepEqual(await withServerErrors(9, 502, body, () => fetchRentalQuote({ carId: 'c3' })), { calls: 1, outcome: { message: 'Prices are not available right now.', status: 502, code: 'NOMORA_UNAVAILABLE' } })
})

test('a booking is not sent again after a server error', async () => {
  assert.equal((await withServerErrors(1, 500, crash, () => createBookingRequest({}))).calls, 1)
})
