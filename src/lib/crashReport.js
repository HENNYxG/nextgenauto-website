import { localeFromPath } from './i18n.js'

export const defaultCrashContact = Object.freeze({ phone: '+297 7428545', email: 'reservations@carsnextgen.com' })
let crashContact = defaultCrashContact

// The backup screen is drawn when the app itself is broken, so it can't read
// the app's settings. The app leaves the current phone and email here instead.
export function rememberCrashContact(settings) {
  crashContact = {
    phone: String(settings?.phone || defaultCrashContact.phone).trim(),
    email: String(settings?.email || defaultCrashContact.email).trim(),
  }
}

export function getCrashContact() {
  return crashContact
}

// Only what is needed to find the bug: never the query string or form contents.
export function buildCrashReport(error, componentStack, view) {
  return {
    message: String(error?.message || error || 'Unknown error').slice(0, 500),
    stack: String(error?.stack || '').slice(0, 3000),
    componentStack: String(componentStack || '').slice(0, 1500),
    path: view.location.pathname,
    language: localeFromPath(view.location.pathname),
    screen: `${view.innerWidth}x${view.innerHeight}`,
    pixelRatio: view.devicePixelRatio,
  }
}

let reported = false

// One report per page load. Reporting must never cause a second failure.
export function reportCrash(error, componentStack) {
  if (reported) return
  reported = true
  try {
    fetch('/api/crash-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildCrashReport(error, componentStack, window)),
      keepalive: true,
    }).catch(() => {})
  } catch {}
}
