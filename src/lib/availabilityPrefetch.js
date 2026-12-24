// Asks for a trip's free cars and day rates before the vehicle step opens, so
// the step doesn't start with a wait. An answer is handed over once and only
// while it is a few seconds old: prices and free cars come live from Nomora,
// and an older answer is dropped and asked for again.
export const PREFETCH_MAX_AGE_MS = 30 * 1000

export function createAvailabilityPrefetch(fetchAvailability, { now = () => Date.now(), maxAgeMs = PREFETCH_MAX_AGE_MS } = {}) {
  let entry = null
  const usable = (key) => entry?.key === key && now() - entry.at < maxAgeMs

  return {
    prefetch(query) {
      const key = query ? JSON.stringify(query) : ''
      if (!key || usable(key)) return
      const started = { key, at: now(), answer: fetchAvailability(query) }
      entry = started
      // A failed prefetch is forgotten; the vehicle step then asks by itself.
      started.answer.catch(() => { if (entry === started) entry = null })
    },
    // The running or fresh request for `query`, or null.
    take(query) {
      const answer = usable(JSON.stringify(query)) ? entry.answer : null
      if (answer) entry = null
      return answer
    },
  }
}
