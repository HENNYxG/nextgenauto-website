// Retained: the aggregate numbers plus a few recent five-star reviews for the
// homepage, each reduced to a short reviewer name (first name + last initial),
// the customer's own words and the date. No photos, full names, reviewer IDs,
// replies or Google credentials enter the public response or site data.
export const REVIEW_REFRESH_MS = 24 * 60 * 60 * 1000
export const REVIEW_MAX_AGE_MS = 7 * REVIEW_REFRESH_MS
export const HIGHLIGHT_LIMIT = 8
const HIGHLIGHT_MIN_CHARS = 40
const HIGHLIGHT_MAX_CHARS = 700

// "Adele Sharman (Sharmanshores)" -> "Adele S."; "Garthi SIVA" -> "Garthi S."
export function shortReviewerName(displayName) {
  const words = String(displayName || '').replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{M}'’ -]/gu, ' ').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ''
  const first = words[0].charAt(0).toLocaleUpperCase() + words[0].slice(1)
  return words.length > 1 ? `${first} ${words[words.length - 1].charAt(0).toLocaleUpperCase()}.` : first
}

function trimmedReviewText(comment) {
  // The card already shows stars, so drop star emojis a review starts with.
  const text = String(comment || '').replace(/^[\s⭐🌟★✨]+/u, '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  if (text.length <= HIGHLIGHT_MAX_CHARS) return text
  const cut = text.slice(0, HIGHLIGHT_MAX_CHARS)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), HIGHLIGHT_MAX_CHARS - 80)).replace(/[\s,;:–-]+$/, '') + '…'
}

// Newest five-star reviews written by a named customer, in their own words.
// Google machine translations are skipped so every quote is what the customer wrote.
export function reviewHighlightsFrom(reviews) {
  if (!Array.isArray(reviews)) return []
  return reviews
    .filter(review => review && review.starRating === 'FIVE' && !review.reviewer?.isAnonymous)
    .map(review => ({ name: shortReviewerName(review.reviewer?.displayName), text: trimmedReviewText(review.comment), date: String(review.createTime || '').slice(0, 10) }))
    .filter(review => review.name && review.text.length >= HIGHLIGHT_MIN_CHARS && !/\((Translated by Google|Original)\)/i.test(review.text) && /^\d{4}-\d{2}-\d{2}$/.test(review.date))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, HIGHLIGHT_LIMIT)
}

export function validReviewHighlights(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter(review => review && typeof review.name === 'string' && typeof review.text === 'string' && typeof review.date === 'string' &&
      review.name.length > 0 && review.name.length <= 40 && review.text.length >= HIGHLIGHT_MIN_CHARS && review.text.length <= HIGHLIGHT_MAX_CHARS + 1 &&
      /^\d{4}-\d{2}-\d{2}$/.test(review.date))
    .slice(0, HIGHLIGHT_LIMIT)
    .map(({ name, text, date }) => ({ name, text, date }))
}

export function validReviewSummary(value, now = new Date()) {
  if (!value || typeof value !== 'object') return null
  const { rating, count, fetchedAt } = value
  const age = now.getTime() - Date.parse(fetchedAt)
  if (typeof fetchedAt !== 'string' || typeof rating !== 'number' || !Number.isFinite(rating) || rating < 1 || rating > 5 ||
      !Number.isSafeInteger(count) || count < 1 || !Number.isFinite(age) || age < 0 || age > REVIEW_MAX_AGE_MS) return null
  return { rating, count, fetchedAt }
}

export function googleReviewsConfiguration(env = {}) {
  const location = String(env.GOOGLE_BUSINESS_PROFILE_LOCATION || '').trim()
  return {
    location,
    configured: /^accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+$/.test(location) &&
      ['GOOGLE_BUSINESS_CLIENT_ID', 'GOOGLE_BUSINESS_CLIENT_SECRET', 'GOOGLE_BUSINESS_REFRESH_TOKEN'].every(key => Boolean(String(env[key] || '').trim())),
  }
}

export function createGoogleReviewsService({ env = {}, store, fetchImpl = fetch, now = () => new Date() }) {
  const config = googleReviewsConfiguration(env)
  async function currentRecord() {
    const stored = await store.get()
    // Do not reuse another location's cached data after configuration changes.
    return stored?.location === config.location && validReviewSummary(stored, now()) ? stored : null
  }
  async function current() {
    const stored = await currentRecord()
    return stored ? validReviewSummary(stored, now()) : null
  }
  return {
    current,
    async highlights() {
      const stored = await currentRecord()
      return stored ? validReviewHighlights(stored.reviews) : []
    },
    async status() {
      const summary = await current()
      return {
        configured: config.configured,
        summary,
        refreshEveryHours: 24,
        nextRefreshAt: summary ? new Date(Date.parse(summary.fetchedAt) + REVIEW_REFRESH_MS).toISOString() : null,
      }
    },
    async sync({ force = false } = {}) {
      if (!config.configured) return { ok: false, reason: 'not_configured' }
      const cached = await currentRecord()
      // Records saved before review highlights existed are refreshed straight away.
      if (!force && cached && Array.isArray(cached.reviews) && now().getTime() - Date.parse(cached.fetchedAt) < REVIEW_REFRESH_MS) return { ok: true, skipped: true }
      try {
        const tokenResponse = await fetchImpl('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: env.GOOGLE_BUSINESS_CLIENT_ID,
            client_secret: env.GOOGLE_BUSINESS_CLIENT_SECRET,
            refresh_token: env.GOOGLE_BUSINESS_REFRESH_TOKEN,
            grant_type: 'refresh_token',
          }),
          signal: AbortSignal.timeout(10000),
        })
        if (!tokenResponse.ok) return { ok: false, reason: 'google_authorization_failed' }
        const token = await tokenResponse.json()
        if (!token.access_token || typeof token.access_token !== 'string') return { ok: false, reason: 'google_authorization_failed' }
        // Partial response: only the fields needed for the totals and the homepage
        // highlights. No reviewer photos, profile links, review IDs or replies.
        const url = new URL(`https://mybusiness.googleapis.com/v4/${config.location}/reviews`)
        url.searchParams.set('pageSize', '50')
        url.searchParams.set('fields', 'averageRating,totalReviewCount,reviews(reviewer(displayName,isAnonymous),starRating,comment,createTime)')
        const response = await fetchImpl(url.href, {
          headers: { Authorization: `Bearer ${token.access_token}` },
          signal: AbortSignal.timeout(10000),
        })
        if (!response.ok) return { ok: false, reason: response.status === 403 ? 'google_access_not_approved' : 'google_unavailable' }
        const data = await response.json()
        const summary = validReviewSummary({ rating: data.averageRating, count: data.totalReviewCount, fetchedAt: now().toISOString() }, now())
        if (!summary) return { ok: false, reason: 'invalid_google_response' }
        await store.put({ ...summary, reviews: reviewHighlightsFrom(data.reviews), location: config.location })
        return { ok: true }
      } catch {
        // Never log raw OAuth/provider errors: they can contain private tokens.
        return { ok: false, reason: 'sync_failed' }
      }
    },
  }
}

export function createD1GoogleReviewsStore(db) {
  return {
    async get() {
      const row = await db.prepare('SELECT value FROM site_data WHERE key = ?').bind('googleReviewSummary').first()
      try { return row ? JSON.parse(row.value) : null } catch { return null }
    },
    async put(summary) {
      await db.prepare('INSERT INTO site_data (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at WHERE excluded.updated_at >= site_data.updated_at')
        .bind('googleReviewSummary', JSON.stringify(summary), summary.fetchedAt).run()
    },
  }
}
