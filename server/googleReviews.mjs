// Only aggregate numbers are retained. Review text and Google credentials never
// enter the public response or the site-data settings edited by the dashboard.
export const REVIEW_REFRESH_MS = 24 * 60 * 60 * 1000
export const REVIEW_MAX_AGE_MS = 7 * REVIEW_REFRESH_MS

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
  async function current() {
    const stored = await store.get()
    // Do not reuse another location's cached aggregates after configuration changes.
    return stored?.location === config.location ? validReviewSummary(stored, now()) : null
  }
  return {
    current,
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
      const cached = await current()
      if (!force && cached && now().getTime() - Date.parse(cached.fetchedAt) < REVIEW_REFRESH_MS) return { ok: true, skipped: true }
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
        // Partial response: no customer names, review bodies or replies are fetched.
        const url = new URL(`https://mybusiness.googleapis.com/v4/${config.location}/reviews`)
        url.searchParams.set('pageSize', '1')
        url.searchParams.set('fields', 'averageRating,totalReviewCount')
        const response = await fetchImpl(url.href, {
          headers: { Authorization: `Bearer ${token.access_token}` },
          signal: AbortSignal.timeout(10000),
        })
        if (!response.ok) return { ok: false, reason: response.status === 403 ? 'google_access_not_approved' : 'google_unavailable' }
        const data = await response.json()
        const summary = validReviewSummary({ rating: data.averageRating, count: data.totalReviewCount, fetchedAt: now().toISOString() }, now())
        if (!summary) return { ok: false, reason: 'invalid_google_response' }
        await store.put({ ...summary, location: config.location })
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
