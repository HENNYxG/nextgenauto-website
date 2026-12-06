import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createGoogleReviewsService, createD1GoogleReviewsStore, validReviewSummary, REVIEW_MAX_AGE_MS, reviewHighlightsFrom, shortReviewerName, HIGHLIGHT_LIMIT } from '../server/googleReviews.mjs'
import { createFileGoogleReviewsStore } from '../server/googleReviewsStore.mjs'
import { googleReviewPresentation } from '../src/lib/googleReviewPresentation.js'
import worker from '../worker/index.mjs'

const instant = new Date('2026-11-18T16:00:00Z')
const env = { GOOGLE_BUSINESS_PROFILE_LOCATION: 'accounts/123/locations/456', GOOGLE_BUSINESS_CLIENT_ID: 'client', GOOGLE_BUSINESS_CLIENT_SECRET: 'secret', GOOGLE_BUSINESS_REFRESH_TOKEN: 'refresh' }
function harness({ initial = null, environment = env, responses = [{ access_token: 'private-access' }, { averageRating: 4.9, totalReviewCount: 599 }] } = {}) {
  let saved = initial
  const calls = []
  const store = { get: async () => saved, put: async value => { saved = value } }
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options })
    const value = responses.shift()
    if (value instanceof Error) throw value
    return value instanceof Response ? value : Response.json(value)
  }
  return { service: createGoogleReviewsService({ env: environment, store, fetchImpl, now: () => instant }), calls, saved: () => saved }
}
const previous = { location: env.GOOGLE_BUSINESS_PROFILE_LOCATION, rating: 5, count: 598, fetchedAt: '2026-11-17T15:00:00Z' }

test('refresh reads only the totals and highlight fields and never returns credentials', async () => {
  const h = harness()
  assert.deepEqual(await h.service.sync(), { ok: true })
  assert.equal(h.calls.length, 2)
  const url = new URL(h.calls[1].url)
  assert.equal(url.origin, 'https://mybusiness.googleapis.com')
  assert.equal(url.pathname, '/v4/accounts/123/locations/456/reviews')
  assert.equal(url.searchParams.get('fields'), 'averageRating,totalReviewCount,reviews(reviewer(displayName,isAnonymous),starRating,comment,createTime)')
  assert.ok(!/photo|profile|reviewId|reviewReply/i.test(url.searchParams.get('fields')))
  assert.equal(h.calls[1].options.headers.Authorization, 'Bearer private-access')
  assert.deepEqual(await h.service.current(), { rating: 4.9, count: 599, fetchedAt: instant.toISOString() })
  assert.ok(!JSON.stringify(await h.service.status()).includes('private-access'))
  assert.ok(!JSON.stringify(h.saved()).includes('secret'))
})

test('missing or malformed configuration makes no Google calls', async () => {
  for (const environment of [{}, { ...env, GOOGLE_BUSINESS_PROFILE_LOCATION: 'https://untrusted.example' }, { ...env, GOOGLE_BUSINESS_REFRESH_TOKEN: '' }]) {
    const h = harness({ environment })
    assert.deepEqual(await h.service.sync(), { ok: false, reason: 'not_configured' })
    assert.equal(h.calls.length, 0)
  }
})

test('a public cached read does not refresh Google and strips unrelated stored data', async () => {
  const h = harness({ initial: { ...previous, access_token: 'must-not-leak' } })
  assert.deepEqual(await h.service.current(), { rating: 5, count: 598, fetchedAt: previous.fetchedAt })
  assert.equal(h.calls.length, 0)
})

test('daily sync skips fresh cache, manual force refresh can update it', async () => {
  const h = harness({ initial: { ...previous, reviews: [], fetchedAt: '2026-11-18T15:00:00Z' } })
  assert.deepEqual(await h.service.sync(), { ok: true, skipped: true })
  assert.equal(h.calls.length, 0)
  assert.deepEqual(await h.service.sync({ force: true }), { ok: true })
  assert.equal((await h.service.current()).count, 599)
})

test('auth failures, denied access, bad data and outages preserve last good totals', async () => {
  const failures = [
    [new Response('private provider error', { status: 401 })],
    [{ access_token: 'token' }, new Response('private provider error', { status: 403 })],
    [{ access_token: 'token' }, { averageRating: 5, totalReviewCount: -1 }],
    [new Error('refresh secret accidentally included by provider')],
  ]
  for (const responses of failures) {
    const h = harness({ initial: previous, responses })
    const result = await h.service.sync()
    assert.equal(result.ok, false)
    assert.ok(!JSON.stringify(result).includes('private provider'))
    assert.ok(!JSON.stringify(result).includes('secret'))
    assert.deepEqual(h.saved(), previous)
    assert.equal((await h.service.current()).count, 598)
  }
})

test('old, future-dated, invalid, or different-location totals are never displayed', async () => {
  for (const record of [
    { ...previous, fetchedAt: new Date(instant.getTime() - REVIEW_MAX_AGE_MS - 1).toISOString() },
    { ...previous, fetchedAt: '2026-11-19T16:00:00Z' },
    { ...previous, location: 'accounts/123/locations/other' },
    { ...previous, rating: '5' }, { ...previous, count: 1.5 },
  ]) assert.equal(await harness({ initial: record }).service.current(), null)
  assert.equal(validReviewSummary(null, instant), null)
})

test('display supports changing ratings/counts in all three languages, without invented fallback numbers', () => {
  const value = { rating: 4.9, count: 1598 }
  assert.match(googleReviewPresentation(value, 'en').title, /1,598 Google reviews\. 4\.9 stars/)
  assert.match(googleReviewPresentation(value, 'es').title, /reseñas de Google\. 4,9 estrellas/)
  assert.match(googleReviewPresentation(value, 'nl').title, /1\.598 Google-reviews\. 4,9 sterren/)
  assert.equal(googleReviewPresentation(null).available, false)
  assert.ok(!googleReviewPresentation(null).title.includes('305'))
})

test('local cache is durable and separate from site data', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'google-review-test-'))
  try {
    const path = join(directory, 'reviews.json')
    assert.equal(await createFileGoogleReviewsStore(path).get(), null)
    await createFileGoogleReviewsStore(path).put(previous)
    assert.deepEqual(await createFileGoogleReviewsStore(path).get(), previous)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('D1 cache uses its own row and protects newer successful records', async () => {
  let sql, params
  const db = { prepare(query) { sql = query; return { bind(...values) { params = values; return { first: async () => ({ value: JSON.stringify(previous) }), run: async () => ({ success: true }) } } } } }
  const store = createD1GoogleReviewsStore(db)
  assert.deepEqual(await store.get(), previous)
  assert.equal(params[0], 'googleReviewSummary')
  await store.put(previous)
  assert.equal(params[0], 'googleReviewSummary')
  assert.match(sql, /WHERE excluded.updated_at >= site_data.updated_at/)
})

test('public Worker endpoint returns totals and cleaned highlights only; refresh/status require admin access', async () => {
  const storedText = 'Clean car, quick airport pickup and very friendly people all around.'
  const record = { ...previous, fetchedAt: new Date().toISOString(), refresh_token: 'private-do-not-expose', reviews: [{ name: 'Ana P.', text: storedText, date: '2026-11-01', photo: 'https://private.example/photo.jpg' }] }
  let writes = 0
  const environment = { ...env, DB: { prepare() { return { bind() { return { first: async () => ({ value: JSON.stringify(record) }), run: async () => { writes++ } } } } } } }
  const response = await worker.fetch(new Request('https://carsnextgen.com/api/google-reviews'), environment)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), { summary: { rating: 5, count: 598, fetchedAt: record.fetchedAt }, reviews: [{ name: 'Ana P.', text: storedText, date: '2026-11-01' }] })
  assert.equal(writes, 0)
  assert.equal((await worker.fetch(new Request('https://carsnextgen.com/api/google-reviews', { method: 'POST' }), environment)).status, 405)
  assert.equal((await worker.fetch(new Request('https://carsnextgen.com/api/admin/google-reviews', { method: 'POST' }), environment)).status, 404)
  assert.equal((await worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/google-reviews', { method: 'POST' }), environment)).status, 401)
})

const longEnough = 'The car was spotless and the team picked us up at the airport right on time.'
function googleReview(overrides = {}) {
  return { reviewer: { displayName: 'Ana Perez', isAnonymous: false }, starRating: 'FIVE', comment: longEnough, createTime: '2026-11-01T10:00:00Z', ...overrides }
}

test('highlights keep only newest named five-star reviews in the customer\'s own words', () => {
  const highlights = reviewHighlightsFrom([
    googleReview({ createTime: '2026-10-01T10:00:00Z' }),
    googleReview({ reviewer: { displayName: 'Sam Lee' }, createTime: '2026-11-20T10:00:00Z' }),
    googleReview({ starRating: 'FOUR', createTime: '2026-11-25T10:00:00Z' }),
    googleReview({ reviewer: { displayName: 'A Google User', isAnonymous: true } }),
    googleReview({ comment: 'Great!' }),
    googleReview({ comment: '(Translated by Google) ' + longEnough + '\n\n(Original)\nEl auto estaba impecable.' }),
    googleReview({ comment: undefined }),
  ])
  assert.deepEqual(highlights, [
    { name: 'Sam L.', text: longEnough, date: '2026-11-20' },
    { name: 'Ana P.', text: longEnough, date: '2026-10-01' },
  ])
})

test('highlights are capped in number and length and keep no extra reviewer data', () => {
  const many = Array.from({ length: 20 }, (_, index) => googleReview({ createTime: `2026-11-${String(index + 1).padStart(2, '0')}T10:00:00Z` }))
  assert.equal(reviewHighlightsFrom(many).length, HIGHLIGHT_LIMIT)
  const [long] = reviewHighlightsFrom([googleReview({ comment: 'word '.repeat(400) })])
  assert.ok(long.text.length <= 701)
  assert.ok(long.text.endsWith('…'))
  assert.deepEqual(Object.keys(long).sort(), ['date', 'name', 'text'])
  assert.deepEqual(reviewHighlightsFrom(null), [])
  assert.equal(reviewHighlightsFrom([googleReview({ comment: '⭐⭐⭐⭐⭐\n\n' + longEnough })])[0].text, longEnough)
})

test('reviewer names are shortened to first name and last initial', () => {
  assert.equal(shortReviewerName('Adele Sharman (Sharmanshores)'), 'Adele S.')
  assert.equal(shortReviewerName('Garthi SIVA'), 'Garthi S.')
  assert.equal(shortReviewerName('arlene egan'), 'Arlene E.')
  assert.equal(shortReviewerName('Madonna'), 'Madonna')
  assert.equal(shortReviewerName(''), '')
})

test('sync saves highlights and refreshes records saved before highlights existed', async () => {
  const h = harness({ initial: { ...previous, fetchedAt: '2026-11-18T15:00:00Z' }, responses: [{ access_token: 'token' }, { averageRating: 5, totalReviewCount: 600, reviews: [googleReview()] }] })
  assert.deepEqual(await h.service.sync(), { ok: true })
  assert.deepEqual(await h.service.highlights(), [{ name: 'Ana P.', text: longEnough, date: '2026-11-01' }])
  assert.equal((await h.service.current()).count, 600)
  assert.deepEqual(await harness({ initial: { ...previous, location: 'accounts/123/locations/other', reviews: [{ name: 'Ana P.', text: longEnough, date: '2026-11-01' }] } }).service.highlights(), [])
})
