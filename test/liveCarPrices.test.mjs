import assert from 'node:assert/strict'
import test from 'node:test'
import { carPricesBySlug, withLiveCarPriceHtml, withLiveOfferPrices } from '../src/lib/liveCarPrices.js'
import { resetSharedNomoraCache } from '../server/nomoraCache.mjs'
import { carSlugById, getSeoHead, renderStaticSeoBody } from '../src/seo.js'
import worker from '../worker/index.mjs'

const compactPath = '/cars/compact-car-rental-aruba'

function offersIn(jsonLd) {
  const found = []
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit)
    if (!node || typeof node !== 'object') return
    if ([].concat(node['@type'] || []).includes('Offer')) found.push(node)
    Object.values(node).forEach(visit)
  }
  visit(jsonLd)
  return found
}

function prerendered(path) {
  const jsonLd = JSON.stringify(getSeoHead(path).jsonLd).replace(/</g, '\\u003c')
  return `<!doctype html><html><head><script type="application/ld+json" data-seo-jsonld="true">${jsonLd}</script></head><body>${renderStaticSeoBody(path)}</body></html>`
}

function jsonLdOf(html) {
  return JSON.parse(html.match(/<script type="application\/ld\+json" data-seo-jsonld="true">([\s\S]*?)<\/script>/)[1])
}

const liveCars = [
  { id: 'c1', status: 'active', pricePerDay: 50 },
  { id: 'c2', status: 'active', pricePerDay: 60.5 },
  { id: 'c3', status: 'inactive', pricePerDay: 65 },
  { id: 'c4', status: 'active', pricePerDay: 'n/a' },
  { id: 'c1794014097549', status: 'active', pricePerDay: 139 },
]

test('only active cars with a valid price and a car page get a live price', () => {
  assert.deepEqual(carPricesBySlug(liveCars, carSlugById), {
    'compact-car-rental-aruba': 50,
    'mid-size-car-rental-aruba': 60.5,
    // The Captiva is shown on the 7-seater page.
    '7-seater-suv-rental-aruba': 139,
  })
  assert.deepEqual(carPricesBySlug(null, carSlugById), {})
})

test('car offers carry the live price, or none when it is unknown', () => {
  const prices = carPricesBySlug(liveCars, carSlugById)
  const jsonLd = withLiveOfferPrices(getSeoHead(compactPath).jsonLd, prices)
  const offers = offersIn(jsonLd)
  assert.ok(offers.length > 0)
  for (const offer of offers) {
    const slug = new URL(offer.url).pathname.split('/').pop()
    if (prices[slug]) {
      assert.equal(offer.price, prices[slug])
      assert.equal(offer.priceCurrency, 'USD')
      if (offer.priceSpecification) assert.equal(offer.priceSpecification.price, prices[slug])
    } else {
      assert.equal('price' in offer, false, `${slug} keeps no build-time price`)
      assert.equal('priceSpecification' in offer, false)
    }
  }
  for (const offer of offersIn(withLiveOfferPrices(getSeoHead('/es/cars').jsonLd, null))) {
    assert.equal('price' in offer, false)
  }
})

test('the build-time JSON-LD itself is left unchanged', () => {
  const original = getSeoHead(compactPath).jsonLd
  const before = JSON.stringify(original)
  withLiveOfferPrices(original, { 'compact-car-rental-aruba': 77 })
  assert.equal(JSON.stringify(original), before)
})

test('prerendered pages get live prices in the crawlable text and the structured data', () => {
  const prices = { 'compact-car-rental-aruba': 50, 'mid-size-car-rental-aruba': 60.5 }
  const carPage = withLiveCarPriceHtml(prerendered(compactPath), prices)
  assert.match(carPage, /<p data-nga-car-price="compact-car-rental-aruba">USD \$50\/day<\/p>/)
  assert.doesNotMatch(carPage, /USD \$39\b/)
  assert.ok(offersIn(jsonLdOf(carPage)).some((offer) => offer.price === 50))

  const fleet = withLiveCarPriceHtml(prerendered('/nl/cars'), prices)
  assert.match(fleet, /USD \$60\.50\/dag/)
  assert.doesNotMatch(fleet, /data-nga-car-price="suv-rental-aruba"/, 'a car without a live price shows no price line')

  const unknown = withLiveCarPriceHtml(prerendered(compactPath), null)
  assert.doesNotMatch(unknown, /data-nga-car-price=/)
  assert.ok(offersIn(jsonLdOf(unknown)).every((offer) => !('price' in offer)))
})

function fakeD1(cars) {
  const rows = new Map([['cars', JSON.stringify(cars)]])
  const statement = (sql) => ({
    bind: () => statement(sql),
    async all() { return /FROM site_data/i.test(sql) ? { results: [...rows].map(([key, value]) => ({ key, value })) } : { results: [] } },
    async first() { return null },
    async run() { return { success: true, meta: { changes: 1 } } },
  })
  return { prepare: (sql) => statement(sql), batch: async (statements) => Promise.all(statements.map((item) => item.run())) }
}

const storedCompact = { id: 'c1', name: 'Compact', category: 'Compact', image: '/assets/fleet-compact.webp', transmission: 'Automatic', seats: 5, doors: 5, similarModels: 'Kia Picanto or similar', pricePerDay: 52, description: 'Stored.', status: 'active' }

function pageEnv(extra = {}) {
  return {
    ASSETS: { async fetch() { return new Response(prerendered(compactPath), { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) } },
    ...extra,
  }
}

const pageRequest = () => new Request(`https://carsnextgen.com${compactPath}`, { headers: { Accept: 'text/html' } })

test('the Worker serves car pages with the saved fleet price', async () => {
  const html = await (await worker.fetch(pageRequest(), pageEnv({ DB: fakeD1([storedCompact]) }))).text()
  assert.match(html, /USD \$52\/day/)
  assert.ok(offersIn(jsonLdOf(html)).some((offer) => offer.price === 52))
  assert.doesNotMatch(html, /"price":39\b/)
})

test('the Worker serves car pages with Nomora prices when Nomora prices the site', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async (input) => {
    const url = new URL(typeof input === 'string' ? input : input.url)
    const body = url.pathname.endsWith('/vehicle-classes')
      ? { success: true, data: [{ slug: 'Compact', name: 'Compact', description: 'From Nomora.', image: '', seatRange: '5', minPricePerDay: 45, availableCount: 2, totalCount: 2, isAvailable: true }] }
      : url.pathname.endsWith('/pricing-quote')
        ? { success: true, quote: { billingUnit: 'daily', perUnitBreakdown: [{ date: '2027-01-01', baseRate: 57, effectiveRate: 77 }] } }
        : { error: 'not mocked' }
    return new Response(JSON.stringify(body), { status: body.error ? 404 : 200, headers: { 'Content-Type': 'application/json' } })
  }
  resetSharedNomoraCache()
  try {
    const env = pageEnv({
      DB: fakeD1([storedCompact]),
      NOMORA_BACKEND: 'on',
      NOMORA_API_URL: 'https://app.nomora.io',
      NOMORA_OPERATOR_SLUG: 'next-gen-test',
      NOMORA_API_KEY: 'nmr_live_price-test',
    })
    const html = await (await worker.fetch(pageRequest(), env)).text()
    assert.match(html, /USD \$57\/day/)
    assert.ok(offersIn(jsonLdOf(html)).some((offer) => offer.price === 57))
  } finally {
    globalThis.fetch = original
    resetSharedNomoraCache()
  }
})

test('without saved data the Worker leaves prices out instead of the build-time numbers', async () => {
  const html = await (await worker.fetch(pageRequest(), pageEnv())).text()
  assert.doesNotMatch(html, /data-nga-car-price=/)
  assert.ok(offersIn(jsonLdOf(html)).every((offer) => !('price' in offer)))
})
