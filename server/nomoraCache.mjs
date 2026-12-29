// A small cache for Nomora reads, so one page load does not fan out into
// Nomora calls on every request. Entries live in this isolate's memory and,
// where the runtime has one, in Cloudflare's Cache API, which every isolate in
// a data centre shares. A read that fails falls back to the last good copy
// while that copy is younger than `staleMs`, unless `staleIf` says the failure
// is not one an old copy should cover.

const MAX_MEMORY_ENTRIES = 400

// Cloudflare's Cache API as shared storage. Absent in Node, where the memory
// map alone serves.
export function cacheApiStorage(cache = globalThis.caches?.default) {
  if (!cache) return null
  const requestFor = (key) => `https://nomora-cache.invalid/${encodeURIComponent(key)}`
  return {
    async get(key) {
      const hit = await cache.match(requestFor(key))
      return hit ? hit.json() : null
    },
    async put(key, entry, maxAgeSeconds) {
      await cache.put(requestFor(key), new Response(JSON.stringify(entry), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${Math.max(60, Math.round(maxAgeSeconds))}` },
      }))
    },
  }
}

// `memory` holds finished values only and may be shared between requests.
// `pending` holds reads still under way and must stay within one request:
// Cloudflare drops a request's work when its visitor leaves, and a read
// started there then never settles, so everyone waiting on it gets an error.
export function createNomoraCache({ now = () => Date.now(), storage = null, memory = new Map() } = {}) {
  const pending = new Map()

  function remember(key, entry) {
    memory.delete(key)
    memory.set(key, entry)
    while (memory.size > MAX_MEMORY_ENTRIES) memory.delete(memory.keys().next().value)
  }

  async function lookup(key) {
    const local = memory.get(key)
    if (local) return local
    if (!storage) return null
    try {
      const shared = await storage.get(key)
      if (shared && Number.isFinite(shared.at)) {
        remember(key, shared)
        return shared
      }
    } catch {
      // The shared copy is a convenience; a miss costs one Nomora read.
    }
    return null
  }

  return {
    // Returns the cached value while it is younger than ttlMs, otherwise loads
    // a new one. `fresh` skips the cached value but still stores the new one.
    async get(key, { ttlMs, staleMs = 0, staleIf = null, fresh = false, load }) {
      const entry = await lookup(key)
      if (!fresh && entry && now() - entry.at < ttlMs) return entry.value
      if (pending.has(key)) return pending.get(key)
      const task = (async () => {
        try {
          const value = await load()
          const next = { at: now(), value }
          remember(key, next)
          if (storage) await storage.put(key, next, (ttlMs + staleMs) / 1000).catch(() => {})
          return value
        } catch (error) {
          if (entry && staleMs > 0 && now() - entry.at < ttlMs + staleMs && (!staleIf || staleIf(error))) {
            console.warn(JSON.stringify({ level: 'warn', message: 'nomora_stale_copy_served', key, reason: String(error?.message || error) }))
            return entry.value
          }
          throw error
        } finally {
          pending.delete(key)
        }
      })()
      pending.set(key, task)
      return task
    },
    clear() {
      memory.clear()
      pending.clear()
    },
  }
}

// The finished values are shared by every request this isolate serves; each
// call returns a cache with its own reads under way, so call it per request.
const sharedMemory = new Map()
export function sharedNomoraCache() {
  return createNomoraCache({ storage: cacheApiStorage(), memory: sharedMemory })
}

export function resetSharedNomoraCache() {
  sharedMemory.clear()
}
