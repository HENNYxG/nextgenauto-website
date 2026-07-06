const viteEnv = import.meta.env || {}
const measurementId = viteEnv.VITE_GA_MEASUREMENT_ID || globalThis.NGA_GA_MEASUREMENT_ID || ''
const consentKey = 'nga.cookieConsent'
let loaded = false

export function isAdminSurface(pathname = globalThis.location?.pathname || '') {
  return pathname.startsWith('/admin') || globalThis.location?.hostname === 'admin.carsnextgen.com'
}

function hasAnalyticsConsent() {
  try {
    return localStorage.getItem(consentKey) === 'accepted'
  } catch {
    return false
  }
}

function canTrack(pathname) {
  return Boolean(measurementId) && hasAnalyticsConsent() && !isAdminSurface(pathname)
}

export function getAnalyticsClientId() {
  if (!canTrack(globalThis.location?.pathname || '')) return ''
  const match = document.cookie.match(/(?:^|; )_ga=GA\d+\.\d+\.(\d+\.\d+)/)
  return match?.[1] || ''
}

function ensureGtag(pathname) {
  if (!canTrack(pathname)) return false
  globalThis.dataLayer = globalThis.dataLayer || []
  globalThis.gtag = globalThis.gtag || function gtag() {
    globalThis.dataLayer.push(arguments)
  }
  if (loaded) return true
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
  document.head.appendChild(script)
  globalThis.gtag('js', new Date())
  loaded = true
  return true
}

export function trackPageView(pathname, search = '') {
  if (!ensureGtag(pathname)) return
  globalThis.gtag('config', measurementId, {
    page_path: `${pathname}${search}`,
    page_location: globalThis.location?.href,
    page_title: document.title,
    send_page_view: false,
  })
  globalThis.gtag('event', 'page_view', {
    page_path: `${pathname}${search}`,
    page_title: document.title,
  })
}

export function trackEvent(name, params = {}) {
  const pathname = globalThis.location?.pathname || ''
  if (!ensureGtag(pathname)) return
  globalThis.gtag('event', name, params)
}

export function notifyAnalyticsConsentChanged() {
  globalThis.dispatchEvent(new CustomEvent('nga:analytics-consent-changed'))
}
