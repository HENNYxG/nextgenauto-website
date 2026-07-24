import assert from 'node:assert/strict'
import test from 'node:test'

import { createMetaConversions } from '../server/metaConversions.mjs'

const booking = {
  id: 'booking-123',
  carId: 'c4',
  vehicleName: 'SUV',
  vehicleCategory: 'SUV',
  customerEmail: ' Test.Person+Meta@Example.com ',
  customerWhatsapp: '+297 742 8545',
  pickupDate: '2026-08-10',
  returnDate: '2026-08-14',
  totalPrice: 420,
  preferredLanguage: 'English',
}

test('Conversions API sends a consented Lead with hashed matching data and browser dedup ID', async () => {
  const calls = []
  const meta = createMetaConversions({
    META_DATASET_ID: '987654321098765',
    META_CONVERSIONS_API_ACCESS_TOKEN: 'test-secret',
    META_GRAPH_API_VERSION: 'v25.0',
    META_TEST_EVENT_CODE: 'TEST12345',
  }, async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) })
    return new Response(JSON.stringify({ events_received: 1 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  const result = await meta.trackBookingRequestCreated(booking, {
    consent: true,
    eventId: 'lead-event-123',
    fbp: 'fb.1.1720000000.123456789',
    fbc: 'fb.1.1720000000.click-id',
    eventSourceUrl: 'https://carsnextgen.com/booking',
    clientIp: '203.0.113.10',
    clientUserAgent: 'Meta CAPI test agent',
  })

  assert.equal(result.sent, true)
  assert.equal(calls.length, 1)
  assert.match(calls[0].url, /^https:\/\/graph\.facebook\.com\/v25\.0\/987654321098765\/events\?access_token=/)
  assert.equal(calls[0].body.test_event_code, 'TEST12345')
  const event = calls[0].body.data[0]
  assert.equal(event.event_name, 'Lead')
  assert.equal(event.event_id, 'lead-event-123')
  assert.equal(event.action_source, 'website')
  assert.equal(event.user_data.fbp, 'fb.1.1720000000.123456789')
  assert.equal(event.user_data.fbc, 'fb.1.1720000000.click-id')
  assert.match(event.user_data.em[0], /^[a-f0-9]{64}$/)
  assert.match(event.user_data.ph[0], /^[a-f0-9]{64}$/)
  assert.notEqual(event.user_data.em[0], booking.customerEmail.trim().toLowerCase())
  assert.equal(JSON.stringify(calls[0].body).includes('Test.Person+Meta@Example.com'), false)
  assert.equal(JSON.stringify(calls[0].body).includes('+297 742 8545'), false)
  assert.equal(event.custom_data.content_ids[0], 'c4')
  assert.equal(event.custom_data.value, 420)
  assert.equal(event.custom_data.pickup_date, undefined)
  assert.equal(event.custom_data.return_date, undefined)
})

test('Conversions API skips browser lifecycle events without recorded marketing consent', async () => {
  let calls = 0
  const meta = createMetaConversions({
    META_DATASET_ID: '987654321098765',
    META_CONVERSIONS_API_ACCESS_TOKEN: 'test-secret',
  }, async () => {
    calls += 1
    return new Response('{}', { status: 200 })
  })

  const result = await meta.trackBookingRequestCreated(booking, {
    consent: false,
    eventId: 'must-not-send',
  })
  assert.deepEqual(result, { skipped: true, reason: 'marketing_consent_required' })
  assert.equal(calls, 0)
})

test('Conversions API reports a confirmed request as a QualifiedLead without blocking on browser cookies', async () => {
  const calls = []
  const meta = createMetaConversions({
    META_DATASET_ID: '987654321098765',
    META_CONVERSIONS_API_ACCESS_TOKEN: 'test-secret',
  }, async (_url, options) => {
    calls.push(JSON.parse(options.body))
    return new Response(JSON.stringify({ events_received: 1 }), { status: 200 })
  })

  await meta.trackBookingRequestAccepted({
    ...booking,
    metaMarketingConsent: true,
    metaLeadEventId: 'lead-event-123',
  })

  assert.equal(calls[0].data[0].event_name, 'QualifiedLead')
  assert.equal(calls[0].data[0].event_id, 'lead-event-123-qualified')
  assert.match(calls[0].data[0].user_data.em[0], /^[a-f0-9]{64}$/)
})
