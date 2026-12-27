import { safeLocalStorage } from './browserStorage.js'
import { consentDefaults, consentStorageKey, normalizeConsentChoice } from './consent.js'
import { notifyMetaConsentChanged, trackMetaEvent, trackMetaPageView } from './metaPixel.js'
import { isStaffDevice } from './staffDevice.js'

const viteEnv = import.meta.env || {}
const measurementId = viteEnv.VITE_GA_MEASUREMENT_ID || globalThis.NGA_GA_MEASUREMENT_ID || 'G-84PQG35QL5'
const attributionKey = 'nga.attribution.v1'
const attributionParamNames = [
  'utm_id',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_source_platform',
  'utm_creative_format',
  'utm_marketing_tactic',
  'gclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'fbclid',
  'ttclid',
  'li_fat_id',
]
const reservedTrafficParamNames = new Set([
  'source',
  'medium',
  'campaign',
  'term',
  'content',
])
let loaded = false
let pendingFirstTouch = null
let pendingLastTouch = null
let capturedDocumentReferrer = false

export function isAdminSurface(pathname = globalThis.location?.pathname || '') {
  return pathname.startsWith('/admin') || globalThis.location?.hostname === 'admin.carsnextgen.com'
}

export function hasAnalyticsConsent() {
  try {
    const choice = normalizeConsentChoice(safeLocalStorage.getItem(consentStorageKey))
    return consentDefaults({ country: visitorCountry(), choice }).analytics_storage === 'granted'
  } catch {
    return consentDefaults({ country: visitorCountry() }).analytics_storage === 'granted'
  }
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

function currentConsentDefaults() {
  return consentDefaults({ country: visitorCountry(), choice: storedConsentChoice() })
}

export function getAnalyticsConsentState() {
  return { ...currentConsentDefaults() }
}

function canMeasure(pathname) {
  return viteEnv.VITE_BOOKING_PREVIEW !== 'true' && Boolean(measurementId) && !isAdminSurface(pathname) && !isStaffDevice()
}

function cleanText(value, max = 120) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function safeUrl(value) {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

function compactParams(params) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''))
}

function attributionSafeEventParams(params = {}) {
  const safeParams = {}
  Object.entries(params).forEach(([name, value]) => {
    if (!reservedTrafficParamNames.has(name)) {
      safeParams[name] = value
      return
    }
    if (name === 'source' && !safeParams.form_origin) safeParams.form_origin = value
  })
  return safeParams
}

function runtimeMeasurementParams(search = globalThis.location?.search || '') {
  const params = new URLSearchParams(search || '')
  const isQaTraffic = params.has('qa_ga') || params.get('utm_source')?.toLowerCase() === 'qa'
  return isQaTraffic
    ? { traffic_type: 'internal', debug_mode: true }
    : {}
}

function referrerParts(referrer = globalThis.document?.referrer || '') {
  const parsed = safeUrl(referrer)
  if (!parsed) return {}
  return {
    referrer: `${parsed.origin}${parsed.pathname}`.slice(0, 180),
    referrer_host: parsed.hostname.replace(/^www\./, '').slice(0, 100),
    referrer_path: parsed.pathname.slice(0, 120),
  }
}

function inferSource({ params, referrerHost }) {
  if (params.get('utm_source')) return params.get('utm_source')
  if (params.get('gclid') || params.get('gbraid') || params.get('wbraid')) return 'google'
  if (params.get('msclkid')) return 'bing'
  if (params.get('fbclid')) return 'facebook'
  if (params.get('ttclid')) return 'tiktok'
  if (params.get('li_fat_id')) return 'linkedin'
  if (!referrerHost) return 'direct'
  if (/(^|\.)google\./.test(referrerHost)) return 'google'
  if (/(^|\.)bing\.com$/.test(referrerHost)) return 'bing'
  if (/(^|\.)yahoo\.com$/.test(referrerHost)) return 'yahoo'
  if (/(^|\.)duckduckgo\.com$/.test(referrerHost)) return 'duckduckgo'
  return referrerHost
}

function inferMedium({ params, referrerHost }) {
  if (params.get('utm_medium')) return params.get('utm_medium')
  if (params.get('gclid') || params.get('gbraid') || params.get('wbraid') || params.get('msclkid')) return 'cpc'
  if (params.get('fbclid') || params.get('ttclid') || params.get('li_fat_id')) return 'social'
  if (!referrerHost) return 'direct'
  if (/(^|\.)google\.|(^|\.)bing\.com$|(^|\.)yahoo\.com$|(^|\.)duckduckgo\.com$/.test(referrerHost)) return 'organic'
  return 'referral'
}

function clickIdType(params) {
  return ['gclid', 'gbraid', 'wbraid', 'msclkid', 'fbclid', 'ttclid', 'li_fat_id'].find((name) => params.get(name)) || ''
}

function isMeaningfulTouch(touch = {}) {
  return Boolean(touch.landing_query_keys || (touch.medium && touch.medium !== 'direct') || touch.referrer_host)
}

function readStoredAttribution() {
  try {
    return JSON.parse(localStorage.getItem(attributionKey) || 'null')
  } catch {
    return null
  }
}

function writeStoredAttribution(value) {
  try {
    localStorage.setItem(attributionKey, JSON.stringify(value))
  } catch {
    // Storage can be unavailable in private modes; tracking still works without persistence.
  }
}

function buildTouch(pathname = globalThis.location?.pathname || '/', search = globalThis.location?.search || '', {
  includeDocumentReferrer = true,
} = {}) {
  const params = new URLSearchParams(search || '')
  const referrer = includeDocumentReferrer ? referrerParts() : {}
  const referrerHost = referrer.referrer_host || ''
  const landingPage = `${pathname || '/'}`
  const campaignParams = Object.fromEntries(attributionParamNames.map((name) => [name, cleanText(params.get(name), 100)]).filter(([, value]) => value))
  return compactParams({
    ...campaignParams,
    source: cleanText(inferSource({ params, referrerHost }), 80),
    medium: cleanText(inferMedium({ params, referrerHost }), 80),
    campaign: cleanText(params.get('utm_campaign'), 100),
    term: cleanText(params.get('utm_term'), 100),
    content: cleanText(params.get('utm_content'), 100),
    click_id_type: clickIdType(params),
    landing_page: cleanText(landingPage, 120),
    landing_query_keys: attributionParamNames.filter((name) => params.get(name)).join(','),
    ...referrer,
    captured_at: new Date().toISOString(),
  })
}

export function captureAttribution(pathname = globalThis.location?.pathname || '/', search = globalThis.location?.search || '') {
  if (isAdminSurface(pathname)) return null
  const touch = buildTouch(pathname, search, {
    includeDocumentReferrer: !capturedDocumentReferrer,
  })
  capturedDocumentReferrer = true
  pendingFirstTouch = pendingFirstTouch || touch
  pendingLastTouch = isMeaningfulTouch(touch) ? touch : (pendingLastTouch || touch)
  if (!hasAnalyticsConsent()) return null

  const stored = readStoredAttribution()
  const meaningful = isMeaningfulTouch(touch)
  const next = {
    first_touch: stored?.first_touch || pendingFirstTouch || touch,
    last_touch: meaningful ? touch : (stored?.last_touch || pendingLastTouch || touch),
  }
  writeStoredAttribution(next)
  return next
}

function currentAttribution() {
  if (!hasAnalyticsConsent() || isAdminSurface(globalThis.location?.pathname || '')) return null
  const stored = readStoredAttribution()
  if (stored?.first_touch && stored?.last_touch) return stored
  const touch = buildTouch()
  const firstTouch = pendingFirstTouch || touch
  const lastTouch = pendingLastTouch || (isMeaningfulTouch(touch) ? touch : firstTouch)
  const next = { first_touch: firstTouch, last_touch: lastTouch }
  writeStoredAttribution(next)
  return next
}

export function getAttributionSnapshot() {
  const attribution = currentAttribution()
  if (!attribution) return null
  return {
    ...attribution,
    client_id: getAnalyticsClientId() || undefined,
    session_id: getAnalyticsSessionId() || undefined,
    consent: getAnalyticsConsentState(),
  }
}

function attributionEventParams() {
  const attribution = currentAttribution()
  if (!attribution) return {}
  const first = attribution.first_touch || {}
  const last = attribution.last_touch || {}
  return compactParams({
    traffic_source: last.source,
    traffic_medium: last.medium,
    traffic_campaign: last.campaign,
    traffic_campaign_id: last.utm_id,
    traffic_term: last.term,
    traffic_content: last.content,
    traffic_source_platform: last.utm_source_platform,
    traffic_creative_format: last.utm_creative_format,
    traffic_marketing_tactic: last.utm_marketing_tactic,
    click_id_type: last.click_id_type,
    initial_traffic_source: first.source,
    initial_traffic_medium: first.medium,
    initial_traffic_campaign: first.campaign,
    initial_traffic_campaign_id: first.utm_id,
    initial_traffic_source_platform: first.utm_source_platform,
    initial_landing_page: first.landing_page,
    initial_referrer_host: first.referrer_host,
    initial_referrer_path: first.referrer_path,
    last_landing_page: last.landing_page,
    last_referrer_host: last.referrer_host,
  })
}

export function getAnalyticsClientId() {
  if (!canMeasure(globalThis.location?.pathname || '') || !hasAnalyticsConsent()) return ''
  const match = document.cookie.match(/(?:^|; )_ga=GA\d+\.\d+\.(\d+\.\d+)/)
  return match?.[1] || ''
}

export function getAnalyticsSessionId() {
  if (!canMeasure(globalThis.location?.pathname || '') || !hasAnalyticsConsent()) return ''
  const cookieSuffix = measurementId.replace(/^G-/i, '').replace(/[^A-Z0-9]/gi, '')
  if (!cookieSuffix) return ''
  const cookieName = `_ga_${cookieSuffix}`
  const rawCookie = String(document.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1)
  if (!rawCookie) return ''
  const value = decodeURIComponent(rawCookie)
  const currentFormat = value.match(/(?:^|[.$])s(\d{8,})(?:$|[.$])/)
  if (currentFormat) return currentFormat[1]
  const legacyFormat = value.match(/^GS\d+\.\d+\.(\d{8,})(?:\.|$)/)
  return legacyFormat?.[1] || ''
}

function ensureGtag(pathname) {
  if (!canMeasure(pathname)) return false
  globalThis.dataLayer = globalThis.dataLayer || []
  globalThis.gtag = globalThis.gtag || function gtag() {
    globalThis.dataLayer.push(arguments)
  }
  if (loaded) return true
  const consentState = currentConsentDefaults()
  if (!globalThis.NGA_GOOGLE_CONSENT_INITIALIZED) {
    globalThis.gtag('consent', 'default', {
      ...consentState,
      wait_for_update: 500,
    })
    globalThis.NGA_GOOGLE_CONSENT_INITIALIZED = true
  }
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
  document.head.appendChild(script)
  globalThis.gtag('js', new Date())
  // Emit an explicit v2 state on every fresh page load before config/events.
  // This gives Google Analytics an unambiguous consent signal while still
  // preserving regional defaults and every visitor's saved opt-out choice.
  globalThis.gtag('consent', 'update', consentState)
  loaded = true
  return true
}

function pageLocationFor(pathname, search = '') {
  const origin = globalThis.location?.origin || ''
  const query = search ? (search.startsWith('?') ? search : `?${search}`) : ''
  return `${origin}${pathname}${query}`
}

export function trackPageView(pathname, search = '') {
  captureAttribution(pathname, search)
  trackMetaPageView(pathname)
  if (!ensureGtag(pathname)) return
  const attribution = attributionEventParams()
  const runtimeParams = runtimeMeasurementParams(search)
  // GA4 reads the page from page_location only. Do not also send page_path:
  // GA4 would combine it with the query in page_location and record the
  // query twice (e.g. /booking?car=c3?car=c3), and a page_path set through
  // config sticks to later events after in-site navigation.
  const pageLocation = pageLocationFor(pathname, search)
  globalThis.gtag('config', measurementId, {
    page_location: pageLocation,
    page_title: document.title,
    send_page_view: false,
    ...runtimeParams,
  })
  globalThis.gtag('event', 'page_view', {
    page_location: pageLocation,
    page_title: document.title,
    ...attribution,
    ...runtimeParams,
  })
}

export function trackEvent(name, params = {}, options = {}) {
  const pathname = globalThis.location?.pathname || ''
  trackMetaEvent(name, params, options)
  if (!ensureGtag(pathname)) return
  globalThis.gtag('event', name, {
    ...attributionEventParams(),
    ...runtimeMeasurementParams(),
    ...attributionSafeEventParams({ ...params, ...options.googleParams }),
  })
}

export function notifyAnalyticsConsentChanged() {
  const pathname = globalThis.location?.pathname || ''
  if (ensureGtag(pathname)) {
    globalThis.gtag('consent', 'update', currentConsentDefaults())
  }
  captureAttribution(pathname)
  notifyMetaConsentChanged()
  if (canMeasure(pathname) && !isAdminSurface(pathname)) trackMetaPageView(pathname)
  globalThis.dispatchEvent(new CustomEvent('nga:analytics-consent-changed'))
}
