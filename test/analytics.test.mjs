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

test('public analytics stores attribution and enriches lead events after consent', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  const storage = new Map([['nga.cookieConsent', 'accepted']])
  const appendedScripts = []
  globalThis.NGA_GA_MEASUREMENT_ID = 'G-PUBLICATTR'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/booking?utm_source=google&utm_medium=cpc&utm_campaign=aruba-rental&utm_term=cheap%20aruba%20car%20rental&gclid=redacted',
    pathname: '/booking',
    search: '?utm_source=google&utm_medium=cpc&utm_campaign=aruba-rental&utm_term=cheap%20aruba%20car%20rental&gclid=redacted',
  }
  globalThis.localStorage = {
    getItem(key) {
      return storage.has(key) ? storage.get(key) : null
    },
    setItem(key, value) {
      storage.set(key, value)
    },
  }
  globalThis.document = {
    title: 'Book a Car',
    cookie: '_ga=GA1.1.12345.67890',
    referrer: 'https://www.google.com/search?q=cheap+car+rental+aruba',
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
  analytics.trackPageView('/booking', globalThis.location.search)
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/cars',
    pathname: '/cars',
    search: '',
  }
  globalThis.document.referrer = ''
  analytics.trackPageView('/cars', '')
  analytics.trackEvent('generate_lead', { booking_id: 'abc123', value: 120, currency: 'USD' })

  assert.equal(appendedScripts.length, 1)
  const eventCalls = globalThis.dataLayer.filter((entry) => entry[0] === 'event')
  const leadCall = eventCalls.find((entry) => entry[1] === 'generate_lead')
  assert.ok(leadCall)
  assert.equal(leadCall[2].traffic_source, 'google')
  assert.equal(leadCall[2].traffic_medium, 'cpc')
  assert.equal(leadCall[2].traffic_campaign, 'aruba-rental')
  assert.equal(leadCall[2].traffic_term, 'cheap aruba car rental')
  assert.equal(leadCall[2].click_id_type, 'gclid')
  assert.equal(leadCall[2].initial_landing_page, '/booking')
  assert.equal(leadCall[2].initial_referrer_host, 'google.com')

  const snapshot = analytics.getAttributionSnapshot()
  assert.equal(snapshot.first_touch.source, 'google')
  assert.equal(snapshot.last_touch.medium, 'cpc')
  assert.equal(snapshot.last_touch.landing_query_keys.includes('utm_source'), true)
})

test('Consent Mode loads measurement with denied defaults in consent-required regions', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  const appendedScripts = []
  globalThis.NGA_GA_MEASUREMENT_ID = 'G-CONSENTMODE'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/es',
    pathname: '/es',
    search: '',
  }
  globalThis.localStorage = {
    getItem() {
      return null
    },
  }
  globalThis.document = {
    title: 'Alquiler de autos en Aruba',
    cookie: '',
    referrer: '',
    querySelector(selector) {
      if (selector === 'meta[name="nga-country"]') return { content: 'ES' }
      return null
    },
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
  analytics.trackPageView('/es', '')

  assert.equal(analytics.hasAnalyticsConsent(), false)
  assert.equal(appendedScripts.length, 1)
  const consentCall = globalThis.dataLayer.find((entry) => entry[0] === 'consent' && entry[1] === 'default')
  assert.ok(consentCall)
  assert.equal(consentCall[2].analytics_storage, 'denied')
  assert.equal(consentCall[2].ad_storage, 'denied')
  assert.equal(consentCall[2].ad_user_data, 'denied')
  assert.equal(consentCall[2].ad_personalization, 'denied')
  const consentUpdate = globalThis.dataLayer.find((entry) => entry[0] === 'consent' && entry[1] === 'update')
  assert.ok(consentUpdate)
  assert.equal(consentUpdate[2].analytics_storage, 'denied')
  assert.equal(consentUpdate[2].ad_storage, 'denied')
  assert.equal(consentUpdate[2].ad_user_data, 'denied')
  assert.equal(consentUpdate[2].ad_personalization, 'denied')
  assert.ok(globalThis.dataLayer.some((entry) => entry[0] === 'event' && entry[1] === 'page_view'))
})

test('new Aruba visitors load GA with analytics and advertising approved by default', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  const appendedScripts = []
  globalThis.NGA_GA_MEASUREMENT_ID = 'G-DEFAULTGRANTED'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/',
    pathname: '/',
    search: '',
  }
  globalThis.localStorage = {
    getItem() {
      return null
    },
    setItem() {},
  }
  globalThis.document = {
    title: 'Next Gen Auto',
    cookie: '',
    referrer: '',
    querySelector(selector) {
      if (selector === 'meta[name="nga-country"]') return { content: 'AW' }
      return null
    },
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
  analytics.trackPageView('/', '')

  assert.equal(analytics.hasAnalyticsConsent(), true)
  assert.equal(appendedScripts.length, 1)
  const consentCall = globalThis.dataLayer.find((entry) => entry[0] === 'consent' && entry[1] === 'default')
  assert.equal(consentCall[2].analytics_storage, 'granted')
  assert.equal(consentCall[2].ad_storage, 'granted')
  assert.equal(consentCall[2].ad_user_data, 'granted')
  assert.equal(consentCall[2].ad_personalization, 'granted')
  const consentUpdate = globalThis.dataLayer.find((entry) => entry[0] === 'consent' && entry[1] === 'update')
  assert.ok(consentUpdate)
  assert.equal(consentUpdate[2].analytics_storage, 'granted')
  assert.equal(consentUpdate[2].ad_storage, 'granted')
  assert.equal(consentUpdate[2].ad_user_data, 'granted')
  assert.equal(consentUpdate[2].ad_personalization, 'granted')
})
