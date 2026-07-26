import assert from 'node:assert/strict'
import test from 'node:test'

function resetBrowserGlobals() {
  delete globalThis.document
  delete globalThis.localStorage
  delete globalThis.location
  delete globalThis.fbq
  delete globalThis._fbq
  delete globalThis.NGA_META_PIXEL_ID
}

async function importMetaPixel() {
  const moduleUrl = new URL(`../src/lib/metaPixel.js?cache=${Date.now()}-${Math.random()}`, import.meta.url)
  return import(moduleUrl.href)
}

function browserFixture({ choice = 'accepted', country = 'AW' } = {}) {
  const scripts = []
  const storage = new Map(choice ? [['nga.cookieConsent', choice]] : [])
  globalThis.NGA_META_PIXEL_ID = '123456789012345'
  globalThis.location = {
    hostname: 'carsnextgen.com',
    href: 'https://carsnextgen.com/booking?fbclid=test-click-id',
    pathname: '/booking',
    search: '?fbclid=test-click-id',
  }
  globalThis.localStorage = {
    getItem(key) {
      return storage.get(key) || null
    },
  }
  globalThis.document = {
    title: 'Book a Car',
    cookie: '_fbp=fb.1.1720000000.123456789; _fbc=fb.1.1720000000.test-click-id',
    querySelector(selector) {
      if (selector === 'meta[name="nga-country"]') return { content: country }
      return null
    },
    createElement(tagName) {
      return { tagName }
    },
    head: {
      appendChild(node) {
        scripts.push(node)
      },
    },
  }
  return { scripts }
}

test('Meta Pixel is not loaded or initialized when marketing consent is denied', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)
  const { scripts } = browserFixture({ choice: 'rejected', country: 'NL' })
  const meta = await importMetaPixel()

  assert.equal(meta.hasMarketingConsent(), false)
  assert.equal(meta.trackMetaPageView('/nl/booking'), false)
  assert.equal(scripts.length, 0)
  assert.equal(globalThis.fbq, undefined)
})

test('new Aruba visitors load Meta Pixel with marketing approved by default', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)
  const { scripts } = browserFixture({ choice: '', country: 'AW' })
  const meta = await importMetaPixel()

  assert.equal(meta.hasMarketingConsent(), true)
  assert.equal(meta.trackMetaPageView('/booking'), true)
  assert.equal(scripts.length, 1)
  assert.ok(globalThis.fbq.queue.some((entry) => entry[0] === 'consent' && entry[1] === 'grant'))
  assert.ok(globalThis.fbq.queue.some((entry) => entry[0] === 'track' && entry[1] === 'PageView'))
})

test('Meta Pixel loads once and maps the booking funnel to standard and custom events', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)
  const { scripts } = browserFixture()
  const meta = await importMetaPixel()

  assert.equal(meta.trackMetaPageView('/booking'), true)
  meta.trackMetaEvent('begin_checkout', {
    vehicle_id: 'c4',
    vehicle_name: 'SUV',
    vehicle_category: 'SUV',
    value: 420,
    currency: 'USD',
  })
  meta.trackMetaEvent('booking_step_viewed', { step: 3, step_name: 'Customer details' })
  meta.trackMetaEvent('generate_lead', {
    booking_id: 'book-123',
    vehicle_id: 'c4',
    vehicle_name: 'SUV',
    value: 420,
    currency: 'USD',
  }, { eventId: 'lead-event-123' })

  assert.equal(scripts.length, 1)
  assert.equal(scripts[0].src, 'https://connect.facebook.net/en_US/fbevents.js')
  assert.ok(globalThis.fbq.queue.some((entry) => entry[0] === 'init' && entry[1] === '123456789012345'))
  assert.ok(globalThis.fbq.queue.some((entry) => entry[0] === 'track' && entry[1] === 'PageView'))
  assert.ok(globalThis.fbq.queue.some((entry) => entry[0] === 'track' && entry[1] === 'InitiateCheckout'))
  assert.ok(globalThis.fbq.queue.some((entry) => entry[0] === 'trackCustom' && entry[1] === 'BookingStepViewed'))
  const lead = globalThis.fbq.queue.find((entry) => entry[0] === 'track' && entry[1] === 'Lead')
  assert.deepEqual(lead[3], { eventID: 'lead-event-123' })
  assert.equal(lead[2].content_ids[0], 'c4')
})

test('every WhatsApp contact intent maps to one Meta Contact event', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)
  browserFixture()
  const meta = await importMetaPixel()

  assert.equal(meta.trackMetaEvent('whatsapp_click', { placement: 'footer' }), true)
  assert.equal(meta.trackMetaEvent('whatsapp_booking_click', { placement: 'floating_widget' }), false)

  const contacts = globalThis.fbq.queue.filter((entry) => entry[0] === 'track' && entry[1] === 'Contact')
  assert.equal(contacts.length, 1)
})

test('Meta tracking snapshot is consent-gated and returns only dedup and Meta cookie identifiers', async (t) => {
  resetBrowserGlobals()
  t.after(resetBrowserGlobals)
  browserFixture()
  const meta = await importMetaPixel()
  const snapshot = meta.getMetaTrackingSnapshot({ eventId: 'lead-event-456' })

  assert.deepEqual(snapshot, {
    consent: true,
    eventId: 'lead-event-456',
    fbp: 'fb.1.1720000000.123456789',
    fbc: 'fb.1.1720000000.test-click-id',
    eventSourceUrl: 'https://carsnextgen.com/booking',
  })
})
