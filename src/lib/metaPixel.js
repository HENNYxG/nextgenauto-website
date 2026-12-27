import { safeLocalStorage } from './browserStorage.js'
import { consentDefaults, consentStorageKey, normalizeConsentChoice } from './consent.js'
import { isStaffDevice } from './staffDevice.js'

const viteEnv = import.meta.env || {}
const metaScriptUrl = 'https://connect.facebook.net/en_US/fbevents.js'
let loaded = false
let initialized = false

const standardEventMap = {
  home_search_submit: 'Search',
  select_item: 'ViewContent',
  begin_checkout: 'InitiateCheckout',
  generate_lead: 'Lead',
  whatsapp_click: 'Contact',
  contact_form_submit: 'Contact',
}

const customEventMap = {
  booking_form_start: 'BookingFlowStarted',
  booking_step_viewed: 'BookingStepViewed',
  booking_step_completed: 'BookingStepCompleted',
  booking_dates_selected: 'BookingDatesSelected',
  booking_addon_selected: 'BookingAddonSelected',
  booking_addon_quantity_changed: 'BookingAddonQuantityChanged',
  booking_review_opened: 'BookingReviewOpened',
  booking_confirm_clicked: 'BookingConfirmClicked',
  booking_submit_failed: 'BookingSubmitFailed',
  booking_no_vehicle_available: 'BookingNoVehicleAvailable',
}

function configuredPixelId() {
  return String(
    viteEnv.VITE_META_PIXEL_ID
    || globalThis.NGA_META_PIXEL_ID
    || globalThis.document?.querySelector?.('meta[name="nga-meta-pixel-id"]')?.content
    || '',
  ).trim()
}

function isAdminSurface(pathname = globalThis.location?.pathname || '') {
  return pathname.startsWith('/admin') || globalThis.location?.hostname === 'admin.carsnextgen.com'
}

function visitorCountry() {
  return globalThis.document?.querySelector?.('meta[name="nga-country"]')?.content
    || globalThis.NGA_GEO_COUNTRY
    || ''
}

function storedConsentChoice() {
  try {
    return normalizeConsentChoice(safeLocalStorage.getItem(consentStorageKey))
  } catch {
    return ''
  }
}

export function hasMarketingConsent() {
  const consent = consentDefaults({
    country: visitorCountry(),
    choice: storedConsentChoice(),
  })
  return consent.ad_storage === 'granted'
    && consent.ad_user_data === 'granted'
    && consent.ad_personalization === 'granted'
}

function installFacebookQueue() {
  if (globalThis.fbq) return globalThis.fbq
  const fbq = function facebookQueue() {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments)
    else fbq.queue.push(arguments)
  }
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  globalThis.fbq = fbq
  globalThis._fbq = fbq
  return fbq
}

function ensureMetaPixel(pathname = globalThis.location?.pathname || '') {
  const pixelId = configuredPixelId()
  if (viteEnv.VITE_BOOKING_PREVIEW === 'true' || !pixelId || isAdminSurface(pathname) || isStaffDevice() || !hasMarketingConsent()) return false
  const fbq = installFacebookQueue()
  if (!loaded) {
    const existingScript = document.querySelector?.(`script[src="${metaScriptUrl}"]`)
    if (!existingScript) {
      const script = document.createElement('script')
      script.async = true
      script.src = metaScriptUrl
      document.head.appendChild(script)
    }
    loaded = true
  }
  fbq('consent', 'grant')
  if (!initialized) {
    fbq('init', pixelId)
    initialized = true
  }
  return true
}

function cleanText(value, max = 100) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function finiteNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function compact(params) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''))
}

function metaParams(params = {}) {
  const contentId = cleanText(params.vehicle_id || params.item_id || params.car_id, 80)
  return compact({
    content_ids: contentId ? [contentId] : undefined,
    content_name: cleanText(params.vehicle_name || params.item_name, 100) || undefined,
    content_category: cleanText(params.vehicle_category || params.item_category, 80) || undefined,
    content_type: contentId ? 'product' : undefined,
    currency: cleanText(params.currency, 3).toUpperCase() || undefined,
    value: finiteNumber(params.value),
    num_items: finiteNumber(params.addon_count),
    search_string: cleanText(params.search_term || params.vehicle_category, 100) || undefined,
  })
}

function customParams(params = {}) {
  return compact({
    booking_id: cleanText(params.booking_id, 60) || undefined,
    vehicle_id: cleanText(params.vehicle_id, 80) || undefined,
    vehicle_category: cleanText(params.vehicle_category, 80) || undefined,
    step: finiteNumber(params.step),
    step_name: cleanText(params.step_name, 80) || undefined,
    duration_days: finiteNumber(params.duration_days),
    addon_count: finiteNumber(params.addon_count),
    currency: cleanText(params.currency, 3).toUpperCase() || undefined,
    value: finiteNumber(params.value),
  })
}

export function trackMetaPageView(pathname = globalThis.location?.pathname || '') {
  if (!ensureMetaPixel(pathname)) return false
  globalThis.fbq('track', 'PageView')
  if (/^(?:\/(?:es|nl))?\/cars\/[^/]+\/?$/.test(pathname)) {
    globalThis.fbq('track', 'ViewContent', {
      content_category: 'vehicle',
      content_type: 'product',
    })
  }
  return true
}

export function trackMetaEvent(name, params = {}, { eventId = '' } = {}) {
  const pathname = globalThis.location?.pathname || ''
  if (!ensureMetaPixel(pathname)) return false
  const standardName = standardEventMap[name]
  if (standardName) {
    const options = eventId ? { eventID: cleanText(eventId, 120) } : undefined
    if (options) globalThis.fbq('track', standardName, metaParams(params), options)
    else globalThis.fbq('track', standardName, metaParams(params))
  }
  const customName = customEventMap[name]
  if (customName) globalThis.fbq('trackCustom', customName, customParams(params))
  return Boolean(standardName || customName)
}

function readCookie(name) {
  const cookie = String(globalThis.document?.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)).slice(0, 200) : ''
}

function pageUrlWithoutQuery() {
  try {
    const url = new URL(globalThis.location?.href || '')
    return `${url.origin}${url.pathname}`.slice(0, 500)
  } catch {
    return ''
  }
}

export function createMetaEventId(prefix = 'nga') {
  const random = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${cleanText(prefix, 24)}-${random}`.slice(0, 120)
}

export function getMetaTrackingSnapshot({ eventId = '' } = {}) {
  if (viteEnv.VITE_BOOKING_PREVIEW === 'true' || !configuredPixelId() || isAdminSurface() || isStaffDevice() || !hasMarketingConsent()) return null
  return compact({
    consent: true,
    eventId: cleanText(eventId, 120) || createMetaEventId('lead'),
    fbp: readCookie('_fbp') || undefined,
    fbc: readCookie('_fbc') || undefined,
    eventSourceUrl: pageUrlWithoutQuery() || undefined,
  })
}

export function notifyMetaConsentChanged() {
  if (hasMarketingConsent()) {
    ensureMetaPixel()
    globalThis.fbq?.('consent', 'grant')
  } else {
    globalThis.fbq?.('consent', 'revoke')
  }
}
