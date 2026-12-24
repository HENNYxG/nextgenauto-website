import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/index.mjs'
import { createAvailabilityPrefetch, PREFETCH_MAX_AGE_MS } from '../src/lib/availabilityPrefetch.js'
import { fetchSiteData } from '../src/lib/bookingApi.js'

const trip = { pickup: '2031-03-10', ret: '2031-03-13' }

test('a prefetched lookup is used once, for the same dates, and only while fresh', async () => {
  let clock = 0
  let calls = 0
  const cars = createAvailabilityPrefetch(async () => ({ call: ++calls }), { now: () => clock })
  cars.prefetch(trip)
  cars.prefetch({ ...trip })
  assert.equal(calls, 1, 'the same dates are asked once')
  assert.equal(cars.take({ ...trip, ret: '2031-03-14' }), null, 'other dates never get this answer')
  assert.deepEqual(await cars.take(trip), { call: 1 })
  assert.equal(cars.take(trip), null, 'handed over once')

  cars.prefetch(trip)
  clock += PREFETCH_MAX_AGE_MS
  assert.equal(cars.take(trip), null, 'an old answer is never shown')
  cars.prefetch(trip)
  assert.equal(calls, 3)
})

test('a failed prefetch is forgotten, so the vehicle step asks by itself', async () => {
  const cars = createAvailabilityPrefetch(async () => { throw new Error('offline') })
  cars.prefetch(trip)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(cars.take(trip), null)
})

test('site data started by the page is used once, and asked again if it failed', async () => {
  const answer = (name) => Response.json({ siteData: { name } })
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => answer('asked again')
  try {
    globalThis.window = { NGA_SITE_DATA: Promise.resolve(answer('early')) }
    assert.equal((await fetchSiteData()).name, 'early')
    assert.equal((await fetchSiteData()).name, 'asked again')
    for (const failed of [null, new Response('{}', { status: 500 })]) {
      globalThis.window = { NGA_SITE_DATA: Promise.resolve(failed) }
      assert.equal((await fetchSiteData()).name, 'asked again')
    }
  } finally {
    globalThis.fetch = realFetch
    delete globalThis.window
  }
})

test('browsers keep the app script and pictures, but never a stale page or stylesheet', async () => {
  const cacheOf = async (path, asset) => {
    const env = { ASSETS: { fetch: async () => asset } }
    const response = await worker.fetch(new Request(`https://carsnextgen.com${path}`), env, {})
    return response.headers.get('cache-control')
  }
  const file = (type) => new Response('x', { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=0, must-revalidate' } })
  assert.equal(await cacheOf('/assets/index-B0FaJ_kA.js', file('text/javascript')), 'public, max-age=31536000, immutable')
  assert.match(await cacheOf('/assets/car-ad-jeep.webp', file('image/webp')), /max-age=86400/)
  assert.equal(await cacheOf('/assets/site-custom.css', file('text/css')), 'public, max-age=0, must-revalidate')
  assert.equal(await cacheOf('/about', file('text/html')), 'public, max-age=0, must-revalidate')
  // A script from an older build is answered with the app page: a short 404.
  assert.equal(await cacheOf('/assets/index-AAAAAAAA.js', file('text/html')), 'public, max-age=60')
})
