const defaultGraphApiVersion = 'v25.0'

function clean(value, max = 120) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function compact(value) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== ''))
}

function numberValue(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function normalizeEmail(value) {
  return clean(value, 254).toLowerCase()
}

function normalizePhone(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, 20)
}

async function sha256(value) {
  if (!value) return ''
  const bytes = new TextEncoder().encode(value)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function userData(booking = {}, tracking = {}) {
  const email = normalizeEmail(booking.customerEmail)
  const phone = normalizePhone(booking.customerWhatsapp || booking.customerPhone)
  return compact({
    em: email ? [await sha256(email)] : undefined,
    ph: phone ? [await sha256(phone)] : undefined,
    client_ip_address: clean(tracking.clientIp, 80) || undefined,
    client_user_agent: clean(tracking.clientUserAgent, 500) || undefined,
    fbp: clean(tracking.fbp, 200) || undefined,
    fbc: clean(tracking.fbc, 200) || undefined,
  })
}

function customData(booking = {}, extra = {}) {
  const contentId = clean(booking.carId, 80)
  return compact({
    currency: 'USD',
    value: numberValue(booking.totalPrice),
    content_ids: contentId ? [contentId] : undefined,
    content_name: clean(booking.vehicleName || booking.carName, 100) || undefined,
    content_category: clean(booking.vehicleCategory, 80) || undefined,
    content_type: contentId ? 'product' : undefined,
    booking_status: clean(booking.status, 40) || undefined,
    preferred_language: clean(booking.preferredLanguage, 20) || undefined,
    ...extra,
  })
}

function eventTime(booking = {}) {
  const timestamp = Date.parse(booking.updatedAt || booking.createdAt || '')
  return Math.floor((Number.isFinite(timestamp) ? timestamp : Date.now()) / 1000)
}

export function createMetaConversions(env = {}, fetchImpl = globalThis.fetch) {
  const datasetId = clean(env.META_DATASET_ID || env.META_PIXEL_ID, 40)
  const accessToken = clean(env.META_CONVERSIONS_API_ACCESS_TOKEN, 500)
  const graphApiVersion = /^v\d+\.\d+$/.test(String(env.META_GRAPH_API_VERSION || ''))
    ? String(env.META_GRAPH_API_VERSION)
    : defaultGraphApiVersion
  const testEventCode = clean(env.META_TEST_EVENT_CODE, 80)
  const enabled = Boolean(datasetId && accessToken && fetchImpl)

  async function send(eventName, booking, tracking = {}, { eventId, extra = {} } = {}) {
    if (!enabled) return { skipped: true, reason: 'not_configured' }
    if (tracking.consent !== true) return { skipped: true, reason: 'marketing_consent_required' }
    const event = compact({
      event_name: eventName,
      event_time: eventTime(booking),
      event_id: clean(eventId, 120) || undefined,
      event_source_url: clean(tracking.eventSourceUrl, 500) || 'https://carsnextgen.com/booking',
      action_source: 'website',
      user_data: await userData(booking, tracking),
      custom_data: customData(booking, extra),
    })
    const body = {
      data: [event],
      ...(testEventCode ? { test_event_code: testEventCode } : {}),
    }
    const endpoint = `https://graph.facebook.com/${graphApiVersion}/${encodeURIComponent(datasetId)}/events?access_token=${encodeURIComponent(accessToken)}`
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`Meta Conversions API failed with ${response.status}`)
    return { sent: true, status: response.status }
  }

  return {
    enabled,
    trackBookingRequestCreated: (booking, tracking = {}) => send('Lead', booking, tracking, {
      eventId: tracking.eventId || booking.metaLeadEventId,
      extra: { lead_type: 'booking_request' },
    }),
    trackBookingRequestAccepted: (booking) => send('QualifiedLead', booking, {
      consent: booking.metaMarketingConsent === true,
      eventSourceUrl: 'https://carsnextgen.com/booking',
    }, {
      eventId: booking.metaLeadEventId ? `${booking.metaLeadEventId}-qualified` : `booking-${clean(booking.id, 60)}-qualified`,
      extra: { lead_type: 'booking_request', lead_status: 'qualified' },
    }),
  }
}
