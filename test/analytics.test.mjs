import assert from 'node:assert/strict'
import test from 'node:test'

function resetBrowserGlobals() {
  delete globalThis.document
  delete globalThis.localStorage
  delete globalThis.location
  delete globalThis.gtag
  delete globalThis.dataLayer
  delete globalThis.NGA_GA_MEASUREMENT_ID
}

async function importAnalytics() {
  const moduleUrl = new URL(`../src/lib/analytics.js?cache=${Date.now()}-${Math.random()}`, import.meta.url)
  return import(moduleUrl.href)
}

test('analytics stays disabled on the admin dashboard even when configured and consented', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  const appendedScripts = []
  globalThis.NGA_GA_MEASUREMENT_ID = 'G-ADMINBLOCK'
  globalThis.location = {
    hostname: 'admin.carsnextgen.com',
    href: 'https://admin.carsnextgen.com/admin/bookings',
    pathname: '/admin/bookings',
  }
  globalThis.localStorage = {
    getItem(key) {
      return key === 'nga.cookieConsent' ? 'accepted' : null
    },
  }
  globalThis.document = {
    title: 'Admin Bookings',
    cookie: '_ga=GA1.1.12345.67890',
    createElement(tagName) {
      return { tagName }
    },
    head: {
      appendChild(node) {
        appendedScripts.push(node)
      },
    },
  }

  const analytics = await importAnalytics()
  analytics.trackPageView('/admin/bookings', '')
  analytics.trackEvent('admin_test_event')

  assert.equal(analytics.isAdminSurface('/admin/bookings'), true)
  assert.equal(analytics.getAnalyticsClientId(), '')
  assert.equal(appendedScripts.length, 0)
  assert.equal(globalThis.gtag, undefined)
})
