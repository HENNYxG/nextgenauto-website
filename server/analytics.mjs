import { createMetaConversions } from './metaConversions.mjs'

const collectEndpoint = 'https://www.google-analytics.com/mp/collect'

function clean(value, { max = 100 } = {}) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function numberValue(value) {
  const next = Number(value)
  return Number.isFinite(next) ? next : undefined
}

function rentalDays(booking = {}) {
  const explicit = numberValue(booking.days)
  if (explicit && explicit > 0) return explicit
  const start = Date.parse(`${booking.pickupDate || ''}T00:00:00.000Z`)
  const end = Date.parse(`${booking.returnDate || ''}T00:00:00.000Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return undefined
  return Math.ceil((end - start) / 86400000)
}

function addonCount(booking = {}) {
  if (Array.isArray(booking.addons)) return booking.addons.length
  if (Array.isArray(booking.addonDetails)) return booking.addonDetails.length
  return 0
}

function locationType(value) {
  const text = clean(value).toLowerCase()
  if (!text) return undefined
  if (text.includes('airport')) return 'airport'
  if (text.includes('hotel') || text.includes('airbnb')) return 'hotel_airbnb'
  if (text.includes('office')) return 'office'
  return 'other'
}

function bookingParams(booking = {}, extra = {}) {
  const firstTouch = booking.attribution?.first_touch || {}
  const lastTouch = booking.attribution?.last_touch || {}
  return {
    booking_id: clean(booking.id, { max: 40 }) || undefined,
    booking_status: clean(booking.status, { max: 40 }) || undefined,
    vehicle_id: clean(booking.carId, { max: 40 }) || undefined,
    vehicle_name: clean(booking.vehicleName || booking.carName, { max: 100 }) || undefined,
    vehicle_category: clean(booking.vehicleCategory, { max: 80 }) || undefined,
    pickup_date: clean(booking.pickupDate, { max: 20 }) || undefined,
    return_date: clean(booking.returnDate, { max: 20 }) || undefined,
    duration_days: rentalDays(booking),
    pickup_location_type: locationType(booking.pickupLocation),
    return_location_type: locationType(booking.returnLocation),
    addon_count: addonCount(booking),
    value: numberValue(booking.totalPrice),
    currency: 'USD',
    booking_origin: clean(booking.source || 'website', { max: 80 }) || undefined,
    preferred_language: clean(booking.preferredLanguage, { max: 40 }) || undefined,
    traffic_source: clean(lastTouch.source, { max: 80 }) || undefined,
    traffic_medium: clean(lastTouch.medium, { max: 80 }) || undefined,
    traffic_campaign: clean(lastTouch.campaign, { max: 100 }) || undefined,
    traffic_campaign_id: clean(lastTouch.utm_id, { max: 100 }) || undefined,
    traffic_term: clean(lastTouch.term, { max: 100 }) || undefined,
    traffic_content: clean(lastTouch.content, { max: 100 }) || undefined,
    traffic_source_platform: clean(lastTouch.utm_source_platform, { max: 100 }) || undefined,
    traffic_creative_format: clean(lastTouch.utm_creative_format, { max: 100 }) || undefined,
    traffic_marketing_tactic: clean(lastTouch.utm_marketing_tactic, { max: 100 }) || undefined,
    click_id_type: clean(lastTouch.click_id_type, { max: 40 }) || undefined,
    initial_traffic_source: clean(firstTouch.source, { max: 80 }) || undefined,
    initial_traffic_medium: clean(firstTouch.medium, { max: 80 }) || undefined,
    initial_traffic_campaign: clean(firstTouch.campaign, { max: 100 }) || undefined,
    initial_traffic_campaign_id: clean(firstTouch.utm_id, { max: 100 }) || undefined,
    initial_traffic_source_platform: clean(firstTouch.utm_source_platform, { max: 100 }) || undefined,
    initial_landing_page: clean(firstTouch.landing_page, { max: 120 }) || undefined,
    initial_referrer_host: clean(firstTouch.referrer_host, { max: 100 }) || undefined,
    last_landing_page: clean(lastTouch.landing_page, { max: 120 }) || undefined,
    last_referrer_host: clean(lastTouch.referrer_host, { max: 100 }) || undefined,
    ...extra,
  }
}

function compactParams(params) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''))
}

export function createServerAnalytics(env = {}, fetchImpl = globalThis.fetch) {
  const measurementId = clean(env.GA_MEASUREMENT_ID || env.VITE_GA_MEASUREMENT_ID)
  const apiSecret = clean(env.GA_API_SECRET)
  const debugMode = env.GA_DEBUG_MODE === 'true'
  const gaEnabled = Boolean(measurementId && apiSecret && fetchImpl)
  const meta = createMetaConversions(env, fetchImpl)
  const enabled = gaEnabled || meta.enabled

  async function sendGa(name, booking, extra = {}) {
    if (!gaEnabled) return { skipped: true, reason: 'not_configured' }
    const bookingCreatedAt = Date.parse(booking?.createdAt || '')
    if (Number.isFinite(bookingCreatedAt) && Date.now() - bookingCreatedAt > 24 * 60 * 60 * 1000) {
      return { skipped: true, reason: 'session_attribution_expired' }
    }
    const clientId = clean(booking?.analyticsClientId || booking?.clientId || booking?.attribution?.client_id, { max: 120 })
    const sessionId = Number(booking?.analyticsSessionId || booking?.attribution?.session_id)
    if (!clientId || !Number.isSafeInteger(sessionId) || sessionId <= 0) {
      return { skipped: true, reason: 'missing_client_session' }
    }
    const params = compactParams({
      ...bookingParams(booking, extra),
      session_id: sessionId,
      engagement_time_msec: 1,
      ...(debugMode ? { debug_mode: true } : {}),
    })
    const response = await fetchImpl(`${collectEndpoint}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        non_personalized_ads: (booking?.analyticsConsent || booking?.attribution?.consent)?.ad_personalization !== 'granted',
        events: [{ name, params }],
      }),
    })
    if (!response.ok) throw new Error(`GA4 Measurement Protocol failed with ${response.status}`)
    return { sent: true, status: response.status }
  }

  async function fanOut(...operations) {
    const results = await Promise.allSettled(operations)
    const failed = results.find((result) => result.status === 'rejected')
    if (failed) throw failed.reason
    return results.map((result) => result.value).find((result) => result?.sent)
      || results[0]?.value
      || { skipped: true, reason: 'not_configured' }
  }

  return {
    enabled,
    trackBookingRequestCreated: (booking, tracking) => fanOut(
      sendGa('booking_request_created', booking),
      meta.trackBookingRequestCreated(booking, tracking),
    ),
    trackBookingRequestAccepted: async (booking) => {
      return fanOut(
        (async () => {
          await sendGa('booking_request_accepted', booking)
          return sendGa('qualify_lead', booking, { lead_type: 'booking_request' })
        })(),
        meta.trackBookingRequestAccepted(booking),
      )
    },
    trackBookingRequestRejected: (booking) => sendGa('booking_request_rejected', booking, {
      rejection_category: clean(booking?.rejectionCategory, { max: 80 }) || undefined,
    }),
    trackBookingPickedUp: (booking) => sendGa('booking_picked_up', booking),
    trackBookingCompleted: (booking) => sendGa('booking_completed', booking),
    trackBookingCancelled: (booking) => sendGa('booking_cancelled', booking),
  }
}
