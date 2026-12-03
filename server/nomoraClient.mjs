// HTTP client for Nomora's public booking-website API. Every call carries the
// organization's website API key; the key stays on the Worker.

const READ_TIMEOUT_MS = 12000
const WRITE_TIMEOUT_MS = 25000

export class NomoraError extends Error {
  constructor(message, { status = 0, code = '', retryAfterSeconds = null, body = null, network = false } = {}) {
    super(message)
    this.name = 'NomoraError'
    this.status = status
    this.code = code
    this.retryAfterSeconds = retryAfterSeconds
    this.body = body
    this.network = network
  }
}

function retryAfterSeconds(response) {
  const raw = response.headers?.get?.('Retry-After')
  if (raw === null || raw === undefined || String(raw).trim() === '') return null
  const seconds = Number(raw)
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null
}

export function createNomoraClient({ apiUrl, slug, apiKey, fetch: fetchImpl = globalThis.fetch } = {}) {
  const base = `${String(apiUrl || '').replace(/\/+$/, '')}/api/public/${encodeURIComponent(slug || '')}`

  async function call(path, { method = 'GET', query, body, headers = {}, timeoutMs = READ_TIMEOUT_MS, withHeaders = false } = {}) {
    const url = new URL(`${base}/${path}`)
    for (const [key, value] of Object.entries(query || {})) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
    }
    let response
    try {
      response = await fetchImpl(url.toString(), {
        method,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        // The request carries the key: it never follows a redirect elsewhere.
        redirect: 'manual',
        signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined,
      })
    } catch (error) {
      throw new NomoraError(`Nomora did not answer: ${error?.message || 'network error'}`, { network: true })
    }
    if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
      throw new NomoraError(`Nomora answered with a redirect (${response.status || 'opaque'}), which is not followed.`, { status: response.status || 0, network: true })
    }
    let parsed = null
    try {
      parsed = await response.json()
    } catch {
      parsed = null
    }
    if (!response.ok) {
      throw new NomoraError(String(parsed?.error || `Nomora answered ${response.status}`), {
        status: response.status,
        code: String(parsed?.code || ''),
        retryAfterSeconds: retryAfterSeconds(response),
        body: parsed,
      })
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new NomoraError('Nomora answered without a JSON body.', { status: response.status, network: true })
    }
    return withHeaders ? { body: parsed, headers: response.headers } : parsed
  }

  return {
    // GET vehicle-classes: the class list, with free units when dates are sent.
    async vehicleClasses({ startDate, endDate } = {}) {
      const answer = await call('vehicle-classes', { query: { startDate, endDate } })
      return Array.isArray(answer.data) ? answer.data : []
    },
    // GET booking-config: add-ons offered on a class, tax mode, payment mode.
    async bookingConfig(vehicleClass) {
      const answer = await call('booking-config', { query: { vehicleClass } })
      return answer.data || {}
    },
    // GET pricing-quote: the vehicle charge, add-on rates, fees and tax.
    pricingQuote({ vehicleClass, startDate, endDate, pickupLocationSlug, returnLocationSlug }) {
      return call('pricing-quote', { query: { vehicleClass, startDate, endDate, pickupLocationSlug, returnLocationSlug } })
    },
    // GET locations: the organization's pickup and return places.
    async locations() {
      const answer = await call('locations')
      return Array.isArray(answer.data) ? answer.data : []
    },
    // POST promo/validate. A refused code comes back as { valid: false, error }.
    // `maxDiscount` caps the discount (a class's minimum rental charge); it is
    // sent only when given.
    async validatePromo({ code, classSlug, subtotal, rentalSubtotal, bookingStart, bookingEnd, maxDiscount }) {
      const capped = typeof maxDiscount === 'number' && Number.isFinite(maxDiscount) ? { maxDiscount: Math.max(0, maxDiscount) } : {}
      try {
        return await call('promo/validate', { method: 'POST', body: { code, classSlug, subtotal, rentalSubtotal, bookingStart, bookingEnd, ...capped } })
      } catch (error) {
        const refusal = String(error?.body?.error || '')
        // A malformed request is this website's fault, not a bad code.
        const malformed = /^Invalid (request data|JSON body|date format)$/.test(refusal)
        if (error instanceof NomoraError && (error.status === 400 || error.status === 404) && error.body?.valid === false && !malformed) {
          return { valid: false, error: refusal || 'This promo code cannot be used.' }
        }
        throw error
      }
    },
    // POST class-booking. One Idempotency-Key per booking attempt, so a repeat
    // gets the first booking back; the customer's address is counted by Nomora.
    // Answers { answer, replayed }: `replayed` is true when Nomora returned the
    // answer of an earlier request with this key (Idempotent-Replayed: true).
    async createClassBooking(body, { idempotencyKey, clientIp } = {}) {
      const result = await call('class-booking', {
        method: 'POST',
        body,
        timeoutMs: WRITE_TIMEOUT_MS,
        withHeaders: true,
        headers: {
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
          ...(clientIp ? { 'X-Nomora-Client-IP': clientIp } : {}),
        },
      })
      return { answer: result.body, replayed: String(result.headers?.get?.('Idempotent-Replayed') || '').toLowerCase() === 'true' }
    },
  }
}
