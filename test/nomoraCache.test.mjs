import test from 'node:test'
import assert from 'node:assert/strict'
import { resetSharedNomoraCache, sharedNomoraCache } from '../server/nomoraCache.mjs'

const never = () => new Promise(() => {})
const orHang = (promise) => Promise.race([
  promise,
  new Promise((resolve) => setTimeout(resolve, 200, 'hangs')),
])

test('a visitor who leaves mid-read does not block the next visitor', async () => {
  resetSharedNomoraCache()
  // Cloudflare drops the first visitor's work: its read never settles.
  sharedNomoraCache().get('config', { ttlMs: 1000, load: never })
  await new Promise((resolve) => setTimeout(resolve, 0))
  const next = sharedNomoraCache().get('config', { ttlMs: 1000, load: async () => 'price' })
  assert.equal(await orHang(next), 'price')
})

test('a finished read is shared between requests, and one request reads once', async () => {
  resetSharedNomoraCache()
  let reads = 0
  const load = async () => { reads += 1; return 'price' }
  const cache = sharedNomoraCache()
  await Promise.all([cache.get('config', { ttlMs: 1000, load }), cache.get('config', { ttlMs: 1000, load })])
  assert.equal(await sharedNomoraCache().get('config', { ttlMs: 1000, load }), 'price')
  assert.equal(reads, 1)
})
