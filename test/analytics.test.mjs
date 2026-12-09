import assert from 'node:assert/strict'
import test from 'node:test'

function resetBrowserGlobals() {
  delete globalThis.document
  delete globalThis.localStorage
  delete globalThis.location
  delete globalThis.gtag
  delete globalThis.dataLayer
  delete globalThis.NGA_GA_MEASUREMENT_ID
  delete globalThis.NGA_GOOGLE_CONSENT_INITIALIZED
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

test('SPA route changes do not reuse the external document referrer as a new landing touch', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  const storage = new Map([['nga.cookieConsent', 'accepted']])
  globalThis.NGA_GA_MEASUREMENT_ID = 'G-SPAREFERRER'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/cars',
    pathname: '/cars',
    search: '',
  }
  globalThis.localStorage = {
    getItem(key) {
      return storage.get(key) || null
    },
    setItem(key, value) {
      storage.set(key, value)
    },
  }
  globalThis.document = {
    title: 'Aruba Car Rentals',
    cookie: '_ga=GA1.1.12345.67890',
    referrer: 'https://www.google.com/search?q=aruba+car+rentals',
    createElement(tagName) {
      return { tagName }
    },
    head: { appendChild() {} },
  }

  const analytics = await importAnalytics()
  analytics.trackPageView('/cars', '')
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/booking',
    pathname: '/booking',
    search: '',
  }
  analytics.trackPageView('/booking', '')

  const snapshot = analytics.getAttributionSnapshot()
  assert.equal(snapshot.first_touch.source, 'google')
  assert.equal(snapshot.first_touch.landing_page, '/cars')
  assert.equal(snapshot.last_touch.source, 'google')
  assert.equal(snapshot.last_touch.landing_page, '/cars')
})

test('complete campaign tags are preserved for downstream booking attribution', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  const storage = new Map([['nga.cookieConsent', 'accepted']])
  const search = '?utm_id=gbp-profile&utm_source=google&utm_medium=organic&utm_campaign=google_business_profile&utm_content=website_button&utm_source_platform=google_business_profile&utm_creative_format=business_listing&utm_marketing_tactic=local_discovery'
  globalThis.NGA_GA_MEASUREMENT_ID = 'G-CAMPAIGNDETAIL'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: `https://carsnextgen.com/${search}`,
    pathname: '/',
    search,
  }
  globalThis.localStorage = {
    getItem(key) {
      return storage.get(key) || null
    },
    setItem(key, value) {
      storage.set(key, value)
    },
  }
  globalThis.document = {
    title: 'Next Gen Car Rental Aruba',
    cookie: '_ga=GA1.1.12345.67890',
    referrer: 'https://www.google.com/',
    createElement(tagName) {
      return { tagName }
    },
    head: { appendChild() {} },
  }

  const analytics = await importAnalytics()
  analytics.trackPageView('/', search)
  const snapshot = analytics.getAttributionSnapshot()

  assert.equal(snapshot.last_touch.utm_id, 'gbp-profile')
  assert.equal(snapshot.last_touch.utm_source_platform, 'google_business_profile')
  assert.equal(snapshot.last_touch.utm_creative_format, 'business_listing')
  assert.equal(snapshot.last_touch.utm_marketing_tactic, 'local_discovery')
  assert.equal(snapshot.last_touch.campaign, 'google_business_profile')
})

test('custom events cannot overwrite GA traffic-source attribution fields', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  globalThis.NGA_GA_MEASUREMENT_ID = 'G-ATTRIBUTIONSAFE'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/booking',
    pathname: '/booking',
    search: '',
  }
  globalThis.localStorage = {
    getItem(key) {
      return key === 'nga.cookieConsent' ? 'accepted' : null
    },
    setItem() {},
  }
  globalThis.document = {
    title: 'Book a Car',
    cookie: '_ga=GA1.1.12345.67890',
    referrer: '',
    createElement(tagName) {
      return { tagName }
    },
    head: { appendChild() {} },
  }

  const analytics = await importAnalytics()
  analytics.trackEvent('booking_form_start', {
    source: 'booking_page',
    medium: 'not_set',
    campaign: 'internal',
  })

  const eventCall = globalThis.dataLayer.find((entry) => entry[0] === 'event' && entry[1] === 'booking_form_start')
  assert.ok(eventCall)
  assert.equal(eventCall[2].source, undefined)
  assert.equal(eventCall[2].medium, undefined)
  assert.equal(eventCall[2].campaign, undefined)
  assert.equal(eventCall[2].form_origin, 'booking_page')
})

test('GA session ID is read from both current and legacy GA4 cookies', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  globalThis.NGA_GA_MEASUREMENT_ID = 'G-84PQG35QL5'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/booking',
    pathname: '/booking',
    search: '',
  }
  globalThis.localStorage = {
    getItem(key) {
      return key === 'nga.cookieConsent' ? 'accepted' : null
    },
  }
  globalThis.document = {
    cookie: '_ga=GA1.1.12345.67890; _ga_84PQG35QL5=GS2.1.s1753567890$o4$g1$t1753567999$j60$l0$h123',
  }

  const analytics = await importAnalytics()
  assert.equal(analytics.getAnalyticsSessionId(), '1753567890')

  globalThis.document.cookie = '_ga=GA1.1.12345.67890; _ga_84PQG35QL5=GS1.1.1753567000.4.1.1753567999.0.0.0'
  assert.equal(analytics.getAnalyticsSessionId(), '1753567000')
})

test('explicit QA sessions are marked as internal debug traffic', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  globalThis.NGA_GA_MEASUREMENT_ID = 'G-QA'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/?qa_ga=attribution-audit',
    pathname: '/',
    search: '?qa_ga=attribution-audit',
  }
  globalThis.localStorage = {
    getItem(key) {
      return key === 'nga.cookieConsent' ? 'accepted' : null
    },
    setItem() {},
  }
  globalThis.document = {
    title: 'Next Gen Auto',
    cookie: '',
    referrer: '',
    createElement(tagName) {
      return { tagName }
    },
    head: { appendChild() {} },
  }

  const analytics = await importAnalytics()
  analytics.trackPageView('/', globalThis.location.search)

  const configCall = globalThis.dataLayer.find((entry) => entry[0] === 'config')
  const pageViewCall = globalThis.dataLayer.find((entry) => entry[0] === 'event' && entry[1] === 'page_view')
  assert.equal(configCall[2].traffic_type, 'internal')
  assert.equal(configCall[2].debug_mode, true)
  assert.equal(pageViewCall[2].traffic_type, 'internal')
  assert.equal(pageViewCall[2].debug_mode, true)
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

test('page views send the query string exactly once and no page_path', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  globalThis.NGA_GA_MEASUREMENT_ID = 'G-PAGEURL'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    origin: 'https://carsnextgen.com',
    href: 'https://carsnextgen.com/booking?car=c3',
    pathname: '/booking',
    search: '?car=c3',
  }
  globalThis.localStorage = {
    getItem(key) {
      return key === 'nga.cookieConsent' ? 'accepted' : null
    },
    setItem() {},
  }
  globalThis.document = {
    title: 'Book',
    cookie: '',
    referrer: '',
    createElement(tagName) {
      return { tagName }
    },
    head: { appendChild() {} },
  }

  const analytics = await importAnalytics()
  analytics.trackPageView('/booking', '?car=c3')
  // In-site navigation: the browser address moves on, the next page view must follow it.
  Object.assign(globalThis.location, { href: 'https://carsnextgen.com/booking/confirmed?id=CQFZ6NDY', pathname: '/booking/confirmed', search: '?id=CQFZ6NDY' })
  analytics.trackPageView('/booking/confirmed', '?id=CQFZ6NDY')

  const configs = globalThis.dataLayer.filter((entry) => entry[0] === 'config')
  const pageViews = globalThis.dataLayer.filter((entry) => entry[0] === 'event' && entry[1] === 'page_view')
  assert.deepEqual(pageViews.map((entry) => entry[2].page_location), [
    'https://carsnextgen.com/booking?car=c3',
    'https://carsnextgen.com/booking/confirmed?id=CQFZ6NDY',
  ])
  assert.deepEqual(configs.map((entry) => entry[2].page_location), pageViews.map((entry) => entry[2].page_location))
  for (const [, , params] of [...configs, ...pageViews]) {
    assert.equal('page_path' in params, false)
    assert.equal(params.page_location.split('?').length, 2)
  }
})

test('staff devices marked with ?staff=on are never tracked, and ?staff=off restores tracking', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)

  const store = new Map([['nga.cookieConsent', 'accepted']])
  const appendedScripts = []
  globalThis.NGA_GA_MEASUREMENT_ID = 'G-STAFFTEST'
  globalThis.location = { hostname: 'carsnextgen.com', origin: 'https://carsnextgen.com', pathname: '/', search: '?staff=on' }
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  }
  globalThis.document = {
    title: 'Home',
    cookie: '_ga=GA1.1.12345.67890',
    referrer: '',
    querySelector: () => null,
    createElement: (tagName) => ({ tagName }),
    head: { appendChild: (node) => appendedScripts.push(node) },
  }

  const analytics = await importAnalytics()
  analytics.trackPageView('/', '?staff=on')
  analytics.trackEvent('generate_lead')
  assert.equal(store.get('nga.staffDevice'), '1')
  assert.equal(appendedScripts.length, 0)
  assert.equal(analytics.getAnalyticsClientId(), '')

  globalThis.location = { ...globalThis.location, pathname: '/booking', search: '' }
  analytics.trackPageView('/booking', '')
  assert.equal(appendedScripts.length, 0)

  globalThis.location = { ...globalThis.location, search: '?staff=off' }
  analytics.trackPageView('/booking', '?staff=off')
  assert.equal(store.has('nga.staffDevice'), false)
  assert.equal(appendedScripts.length, 1)
  assert.equal(analytics.getAnalyticsClientId(), '12345.67890')
})
