import assert from 'node:assert/strict'
import test from 'node:test'
import { createServerAnalytics } from '../server/analytics.mjs'

function sampleBooking(overrides = {}) {
  return {
    id: 'ga-attribution-test',
    carId: 'c1',
    vehicleName: 'Compact',
    pickupDate: '2026-08-10',
    returnDate: '2026-08-14',
    pickupLocation: 'Aruba Airport (AUA) (Shuttle)',
    returnLocation: 'Office to Airport Shuttle',
    totalPrice: 200,
    createdAt: new Date().toISOString(),
    analyticsClientId: '12345.67890',
    attribution: {
      first_touch: {
        source: 'google',
        medium: 'organic',
        landing_page: '/cars',
        utm_id: 'gbp-profile',
        utm_source_platform: 'google_business_profile',
      },
      last_touch: {
        source: 'google',
        medium: 'organic',
        campaign: 'google_business_profile',
        landing_page: '/booking',
        utm_id: 'gbp-profile',
        utm_source_platform: 'google_business_profile',
        utm_creative_format: 'business_listing',
        utm_marketing_tactic: 'local_discovery',
      },
      session_id: '1753567890',
      consent: {
        analytics_storage: 'granted',
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
      },
    },
    ...overrides,
  }
}

test('Measurement Protocol booking events attach to the browser session without overriding source', async () => {
  const calls = []
  const analytics = createServerAnalytics({
    GA_MEASUREMENT_ID: 'G-TEST123',
    GA_API_SECRET: 'secret',
  }, async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) })
    return new Response('{}', { status: 200 })
  })

  const result = await analytics.trackBookingRequestCreated(sampleBooking())

  assert.equal(result.sent, true)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].body.client_id, '12345.67890')
  assert.equal(calls[0].body.events[0].params.session_id, 1753567890)
  assert.equal(calls[0].body.events[0].params.engagement_time_msec, 1)
  assert.equal(calls[0].body.events[0].params.source, undefined)
  assert.equal(calls[0].body.events[0].params.traffic_source, 'google')
  assert.equal(calls[0].body.events[0].params.traffic_campaign_id, 'gbp-profile')
  assert.equal(calls[0].body.events[0].params.traffic_source_platform, 'google_business_profile')
  assert.equal(calls[0].body.events[0].params.traffic_creative_format, 'business_listing')
  assert.equal(calls[0].body.events[0].params.traffic_marketing_tactic, 'local_discovery')
  assert.equal(calls[0].body.events[0].params.initial_traffic_campaign_id, 'gbp-profile')
  assert.equal(calls[0].body.events[0].params.initial_traffic_source_platform, 'google_business_profile')
  assert.equal(calls[0].body.non_personalized_ads, false)
})

test('Measurement Protocol skips events that cannot be attributed to a real browser session', async () => {
  let requests = 0
  const analytics = createServerAnalytics({
    GA_MEASUREMENT_ID: 'G-TEST123',
    GA_API_SECRET: 'secret',
  }, async () => {
    requests += 1
    return new Response('{}', { status: 200 })
  })

  const result = await analytics.trackBookingRequestCreated(sampleBooking({
    analyticsClientId: undefined,
    attribution: {
      first_touch: {},
      last_touch: {},
    },
  }))

  assert.deepEqual(result, { skipped: true, reason: 'missing_client_session' })
  assert.equal(requests, 0)
})

test('Measurement Protocol does not create unattributed lifecycle traffic after the session window', async () => {
  let requests = 0
  const analytics = createServerAnalytics({
    GA_MEASUREMENT_ID: 'G-TEST123',
    GA_API_SECRET: 'secret',
  }, async () => {
    requests += 1
    return new Response('{}', { status: 200 })
  })

  const result = await analytics.trackBookingCompleted(sampleBooking({
    createdAt: new Date(Date.now() - (25 * 60 * 60 * 1000)).toISOString(),
  }))

  assert.deepEqual(result, { skipped: true, reason: 'session_attribution_expired' })
  assert.equal(requests, 0)
})
