import { alertDevices, deviceAction } from '../server/bookingAlerts.mjs'
import { handleCrash, readCrashReport } from '../server/crashAlerts.mjs'
import { handleBookingProblem, readBookingProblem } from '../server/bookingProblemAlerts.mjs'
import { publicReferral, resolveReferralPartner } from '../src/lib/referrals.js'
import { carPricesBySlug, pageHasCarPrices, withLiveCarPriceHtml } from '../src/lib/liveCarPrices.js'
import { applyBookingPatch, createBookingService } from '../server/bookingService.mjs'
import { createD1BookingStore } from '../server/d1BookingStore.mjs'
import { createEmailer, createSettingsFromEnv } from '../server/emailer.mjs'
import { createServerAnalytics } from '../server/analytics.mjs'
import { createD1SiteDataStore, sanitizeSiteData } from '../server/siteDataCore.mjs'
import {
  authenticateAdminCredentials,
  changeAdminPassword,
  clearAdminCookie,
  createAdminCookie,
  createD1AdminAuthStore,
  getAdminSession,
  refreshAdminSession,
  requireAdminSession,
} from '../server/adminAuth.mjs'
import { toAvailabilityBookings, toCustomerBooking } from '../server/publicBookings.mjs'
import { fetchAdminMessagesFromN8n } from '../server/messagesService.mjs'
import { submitContactMessage } from '../server/contactService.mjs'
import { createGoogleReviewsService, createD1GoogleReviewsStore } from '../server/googleReviews.mjs'
import { createNomoraBackend } from '../server/nomoraBackend.mjs'
import { sharedNomoraCache } from '../server/nomoraCache.mjs'
import { createNomoraClient } from '../server/nomoraClient.mjs'
import { enforceRequestLimit } from '../server/requestLimits.mjs'
import { requireRobotCheck } from '../server/robotCheck.mjs'
import { nomoraConfigFromEnv } from '../server/nomoraConfig.mjs'
import { LONG_TERM_PAGE_PATH } from '../src/longTermPageContent.js'
import { DRIVING_GUIDE_PATH } from '../src/drivingGuideContent.js'
import { ROADSIDE_HELP_PATH } from '../src/roadsideHelpContent.js'

function googleReviewsService(env) {
  return createGoogleReviewsService({ env, store: createD1GoogleReviewsStore(env.DB) })
}

function configuredOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

function corsHeaders(request, env = {}) {
  const origin = request.headers.get('origin')
  const allowed = configuredOrigins(env)
  const requestHost = new URL(request.url).origin
  const originAllowed = origin && (origin === requestHost || allowed.includes(origin))
  return {
    ...(originAllowed ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
    } : {}),
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Robot-Check',
    'Vary': 'Origin',
  }
}

function json(request, env, body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
      ...(new URL(request.url).pathname.startsWith('/api/admin/') ? { 'Cache-Control': 'no-store' } : {}),
      ...corsHeaders(request, env),
      ...extraHeaders,
    },
  })
}

function service(env, options = {}) {
  return createBookingService({
    store: createD1BookingStore(env.DB),
    emailer: createEmailer(env),
    analytics: createServerAnalytics(env),
    settings: createSettingsFromEnv(env),
    getSiteData: () => siteDataStore(env).getAll(),
    ...options,
  })
}

function siteDataStore(env) {
  return createD1SiteDataStore(env.DB)
}

// Nomora as the backend for prices, add-ons, promo codes, availability and
// bookings. Null unless NOMORA_BACKEND is "on" and the API key is set, and
// then every route below behaves as it did before Nomora.
function nomoraBackend(env, ctx) {
  const config = nomoraConfigFromEnv(env)
  if (!config.enabled) return null
  return createNomoraBackend({
    config,
    client: createNomoraClient({ apiUrl: config.apiUrl, slug: config.slug, apiKey: config.apiKey, fetch: (...args) => fetch(...args) }),
    cache: sharedNomoraCache(),
    getSiteData: () => siteDataStore(env).getAll(),
    analytics: createServerAnalytics(env),
    defer: ctx ? (task) => ctx.waitUntil(task) : null,
  })
}

// The "New booking request" alert on the team's phones, sent without holding
// up the customer's answer.
function alertBookingDevices(env, ctx) {
  return (booking) => {
    const task = alertDevices(env, booking).catch(() => console.error('booking_push_dispatch_failed', { bookingId: booking.id }))
    if (ctx) ctx.waitUntil(task)
    else return task
  }
}

function adminAuthStore(env) {
  return createD1AdminAuthStore(env.DB)
}

async function readJson(request) {
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) return {}
  return request.json()
}

// The public forms send a few kilobytes at most.
const maxFormBytes = 64 * 1024

async function readFormJson(request) {
  const tooLarge = () => Object.assign(new Error('Request is too large.'), { statusCode: 413 })
  if (Number(request.headers.get('content-length')) > maxFormBytes) throw tooLarge()
  const bytes = await request.arrayBuffer()
  if (bytes.byteLength > maxFormBytes) throw tooLarge()
  if (!(request.headers.get('content-type') || '').includes('application/json')) return {}
  try { return JSON.parse(new TextDecoder().decode(bytes)) } catch { throw Object.assign(new Error('Invalid request.'), { statusCode: 400 }) }
}

const allowedCarImageTypes = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/avif', 'avif'],
])
const maxCarImageBytes = 5 * 1024 * 1024

async function uploadCarImage(request, env) {
  if (!env.CAR_IMAGES) throw Object.assign(new Error('Car image storage is not configured.'), { statusCode: 503 })
  const contentType = String(request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  const extension = allowedCarImageTypes.get(contentType)
  if (!extension) throw Object.assign(new Error('Upload a JPG, PNG, WebP, or AVIF image.'), { statusCode: 415 })
  const bytes = await request.arrayBuffer()
  if (!bytes.byteLength) throw Object.assign(new Error('The uploaded image is empty.'), { statusCode: 400 })
  if (bytes.byteLength > maxCarImageBytes) throw Object.assign(new Error('Images must be 5 MB or smaller.'), { statusCode: 413 })
  const month = new Date().toISOString().slice(0, 7)
  const key = `cars/${month}/${crypto.randomUUID()}.${extension}`
  await env.CAR_IMAGES.put(key, bytes, {
    httpMetadata: { contentType },
    customMetadata: { uploadedBy: 'admin-dashboard' },
  })
  return `/car-images/${key}`
}

async function serveCarImage(request, env, pathname) {
  if (!env.CAR_IMAGES || (request.method !== 'GET' && request.method !== 'HEAD')) return null
  const key = decodeURIComponent(pathname.slice('/car-images/'.length))
  if (!key.startsWith('cars/') || key.includes('..')) return null
  const object = await env.CAR_IMAGES.get(key)
  if (!object) return null
  const headers = new Headers({
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  })
  if (typeof object.writeHttpMetadata === 'function') object.writeHttpMetadata(headers)
  else if (object.httpMetadata?.contentType) headers.set('Content-Type', object.httpMetadata.contentType)
  if (object.httpEtag) headers.set('ETag', object.httpEtag)
  return new Response(request.method === 'HEAD' ? null : object.body, { headers })
}

async function handleApi(request, env, ctx) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) })

  const url = new URL(request.url)
  const adminRequest = isAdminHost(url.hostname, env)
  const authStore = adminAuthStore(env)
  const bookingMatch = url.pathname.match(/^\/api\/bookings\/([^/]+)$/)
  const requireAdminHost = () => {
    if (!adminRequest) throw Object.assign(new Error('Not found'), { statusCode: 404 })
  }

  try {
    if (url.pathname === '/api/locale' && request.method === 'GET') {
      const country = visitorCountry(request)
      return json(request, env, {
        country,
        suggestedLanguage: suggestedLanguage(request, country),
      })
    }

    const alertsRoute = url.pathname.match(/^\/api\/admin\/alerts\/(config|enable|disable|test|status)$/)
    if (alertsRoute) {
      requireAdminHost()
      const session = await requireAdminSession(request, env, authStore)
      const action = alertsRoute[1]
      if (request.method !== (action === 'config' ? 'GET' : 'POST')) return json(request, env, { error: 'Method not allowed.' }, 405)
      if (action !== 'config' && (!request.headers.get('content-type')?.includes('application/json') ||
        (request.headers.get('origin') && request.headers.get('origin') !== url.origin))) return json(request, env, { error: 'Invalid origin.' }, 403)
      const result = deviceAction(env, session.email, action, await readJson(request))
      if (action === 'test' && ctx) ctx.waitUntil(result.catch(() => console.error('Test alert failed.')))
      return json(request, env, await result)
    }

    if (url.pathname === '/api/admin/login' && request.method === 'POST') {
      requireAdminHost()
      await enforceRequestLimit(env, request, 'login')
      const { session, token } = await authenticateAdminCredentials(await readJson(request), env, authStore)
      return json(request, env, { session }, 200, { 'Set-Cookie': createAdminCookie(token, request) })
    }

    if (url.pathname === '/api/admin/password' && request.method === 'POST') {
      requireAdminHost()
      await requireAdminSession(request, env, authStore)
      const token = await changeAdminPassword(await readJson(request), env, authStore)
      return json(request, env, { ok: true }, 200, { 'Set-Cookie': createAdminCookie(token, request) })
    }

    if (url.pathname === '/api/admin/logout' && request.method === 'POST') {
      requireAdminHost()
      return json(request, env, { ok: true }, 200, { 'Set-Cookie': clearAdminCookie(request) })
    }

    if (url.pathname === '/api/admin/session' && request.method === 'GET') {
      requireAdminHost()
      const { session, token } = await refreshAdminSession(request, env, authStore)
      const headers = token ? { 'Set-Cookie': createAdminCookie(token, request) } : {}
      return json(request, env, { session }, session ? 200 : 401, headers)
    }

    if (url.pathname === '/api/admin/messages' && request.method === 'GET') {
      requireAdminHost()
      await requireAdminSession(request, env, authStore)
      return json(request, env, { messages: await fetchAdminMessagesFromN8n(env) })
    }

    if (url.pathname === '/api/admin/car-images' && request.method === 'POST') {
      requireAdminHost()
      await requireAdminSession(request, env, authStore)
      return json(request, env, { url: await uploadCarImage(request, env) }, 201)
    }

    if (url.pathname === '/api/crash-report') {
      if (request.method !== 'POST') return json(request, env, { error: 'Method not allowed.' }, 405)
      const origin = request.headers.get('origin')
      if (origin !== url.origin && !configuredOrigins(env).includes(origin)) return json(request, env, { error: 'Invalid origin.' }, 403)
      await enforceRequestLimit(env, request, 'report')
      const report = await readCrashReport(request)
      const task = handleCrash(env, report, { emailer: createEmailer(env), host: url.hostname })
        .catch((error) => console.error('crash_alert_failed', { reason: String(error?.message || error).slice(0, 200) }))
      if (ctx) ctx.waitUntil(task)
      else await task
      return json(request, env, { ok: true }, 202)
    }

    if (url.pathname === '/api/booking-problem') {
      if (request.method !== 'POST') return json(request, env, { error: 'Method not allowed.' }, 405)
      const origin = request.headers.get('origin')
      if (origin !== url.origin && !configuredOrigins(env).includes(origin)) return json(request, env, { error: 'Invalid origin.' }, 403)
      await enforceRequestLimit(env, request, 'report')
      const report = await readBookingProblem(request)
      const task = handleBookingProblem(env, report, { emailer: createEmailer(env), host: url.hostname })
        .catch((error) => console.error('booking_problem_alert_failed', { reason: String(error?.message || error).slice(0, 200) }))
      if (ctx) ctx.waitUntil(task)
      else await task
      return json(request, env, { ok: true }, 202)
    }

    if (url.pathname === '/api/contact' && request.method === 'POST') {
      await enforceRequestLimit(env, request, 'contact')
      const message = await readFormJson(request)
      await requireRobotCheck(env, request, 'contact')
      await submitContactMessage(message, createEmailer(env))
      return json(request, env, { ok: true }, 202)
    }

    if (url.pathname === '/api/google-reviews' || url.pathname === '/api/admin/google-reviews') {
      const admin = url.pathname.startsWith('/api/admin/')
      if (admin) {
        requireAdminHost()
        await requireAdminSession(request, env, authStore)
      }
      if (request.method !== 'GET' && !(admin && request.method === 'POST')) return json(request, env, { error: 'Method not allowed.' }, 405)
      const reviews = googleReviewsService(env)
      if (!admin) return json(request, env, { summary: await reviews.current(), reviews: await reviews.highlights() }, 200, { 'Cache-Control': 'no-store' })
      const result = request.method === 'POST' ? await reviews.sync({ force: true }) : null
      return json(request, env, { ...await reviews.status(), ...(result ? { result } : {}) }, 200, { 'Cache-Control': 'no-store' })
    }

    if (url.pathname === '/api/site-data') {
      if (request.method === 'GET') {
        const session = await getAdminSession(request, env, authStore)
        const data = await siteDataStore(env).getAll()
        const siteData = sanitizeSiteData(data, { admin: Boolean(session) })
        const nomora = nomoraBackend(env, ctx)
        if (!nomora) return json(request, env, { siteData })
        // The dashboard keeps editing what is stored; visitors get Nomora's
        // cars, add-ons and prices laid over it.
        return json(request, env, { siteData: session ? { ...siteData, pricingSource: 'nomora' } : await nomora.publicSiteData(siteData, data) })
      }
      if (request.method === 'PATCH') {
        requireAdminHost()
        await requireAdminSession(request, env, authStore)
        const patch = await readJson(request)
        const data = await siteDataStore(env).update(patch?.siteData || patch)
        return json(request, env, { siteData: sanitizeSiteData(data, { admin: true }) })
      }
    }

    if (url.pathname === '/api/referrals/validate') {
      if (request.method !== 'POST') return json(request, env, { error: 'Method not allowed.' }, 405)
      const payload = await readJson(request)
      const nomora = nomoraBackend(env, ctx)
      if (nomora) return json(request, env, await nomora.validateReferral(payload))
      const data = await siteDataStore(env).getAll()
      return json(request, env, { referral: publicReferral(resolveReferralPartner(data.partners, payload?.code)) })
    }

    // Nomora mode only: the price of a trip, and the vehicle step's free
    // units and day rates. With the switch off both paths are a 404, as before.
    if (url.pathname === '/api/quote' || url.pathname === '/api/availability') {
      const nomora = nomoraBackend(env, ctx)
      if (nomora) {
        const quoting = url.pathname === '/api/quote'
        if (request.method !== (quoting ? 'POST' : 'GET')) return json(request, env, { error: 'Method not allowed.' }, 405)
        if (quoting) return json(request, env, await nomora.quote(await readJson(request)), 200, { 'Cache-Control': 'no-store' })
        return json(request, env, await nomora.availability({
          pickup: url.searchParams.get('pickup'),
          ret: url.searchParams.get('return'),
          pickupTime: url.searchParams.get('pickupTime'),
          returnTime: url.searchParams.get('returnTime'),
        }), 200, { 'Cache-Control': 'no-store' })
      }
    }

    if (url.pathname === '/api/bookings') {
      if (request.method === 'GET') {
        const bookings = await service(env).listBookings()
        const session = await getAdminSession(request, env, authStore)
        return json(request, env, { bookings: session ? bookings : toAvailabilityBookings(bookings) })
      }
      if (request.method === 'POST') {
        await enforceRequestLimit(env, request, 'booking')
        const payload = await readFormJson(request)
        await requireRobotCheck(env, request, 'booking')
        if (payload?.tracking && typeof payload.tracking === 'object') {
          payload.tracking = {
            ...payload.tracking,
            clientIp: request.headers.get('CF-Connecting-IP') || '',
            clientUserAgent: request.headers.get('User-Agent') || '',
          }
        }
        // Nomora stores the booking and sends its own emails, so no Resend
        // email goes out here. A copy goes into D1 so the dashboard still
        // lists the booking and alerts the team's phones; nobody accepts it
        // there. The customer's answer never fails on that copy.
        const nomora = nomoraBackend(env, ctx)
        if (nomora) {
          const booking = await nomora.createBooking(payload, { clientIp: request.headers.get('CF-Connecting-IP') || '' })
          try {
            await service(env, { onCreated: alertBookingDevices(env, ctx) }).recordNomoraBooking(booking, {
              nomoraUrl: booking.nomoraBookingId ? `${nomoraConfigFromEnv(env).apiUrl}/bookings/${encodeURIComponent(booking.nomoraBookingId)}` : undefined,
            })
          } catch (error) {
            console.error(JSON.stringify({ level: 'error', message: 'nomora_booking_copy_failed', bookingId: booking.id, reason: String(error?.message || error).slice(0, 200) }))
          }
          return json(request, env, { booking: toCustomerBooking(booking) }, 201)
        }
        return json(request, env, { booking: toCustomerBooking(await service(env, { onCreated: alertBookingDevices(env, ctx) }).createBookingRequest(payload)) }, 201)
      }
    }

    // Bookings Nomora holds that have no copy in D1 yet, sent in by an admin
    // from Nomora's own records. Nothing is sent to Nomora or the customer.
    if (url.pathname === '/api/admin/nomora-bookings' && request.method === 'POST') {
      requireAdminHost()
      await requireAdminSession(request, env, authStore)
      if (!nomoraBackend(env, ctx)) return json(request, env, { error: 'Bookings do not go to Nomora on this site.' }, 409)
      const payload = await readJson(request)
      const { apiUrl } = nomoraConfigFromEnv(env)
      const result = await service(env).importNomoraBookings(payload?.bookings, {
        nomoraUrlFor: (bookingId) => `${apiUrl}/bookings/${encodeURIComponent(bookingId)}`,
      })
      return json(request, env, result)
    }

    if (bookingMatch) {
      const id = decodeURIComponent(bookingMatch[1])
      if (request.method === 'PATCH') {
        requireAdminHost()
        const session = await requireAdminSession(request, env, authStore)
        const payload = await readJson(request)
        if (payload.action === 'referral_payout') payload.actor = session.email
        const booking = await applyBookingPatch(service(env), id, payload)
        return json(request, env, { booking })
      }
      if (request.method === 'DELETE') {
        requireAdminHost()
        const session = await requireAdminSession(request, env, authStore)
        return json(request, env, { booking: await service(env).deleteBooking(id, { actor: session.email }) })
      }
    }

    return json(request, env, { error: 'Not found' }, 404)
  } catch (error) {
    const status = error.statusCode || 500
    if (status >= 500) {
      console.error(JSON.stringify({
        level: 'error',
        message: error.message,
        status,
        path: url.pathname,
      }))
    }
    // `expose` marks a message written for the customer, such as Nomora being
    // unreachable; every other server error stays generic.
    const message = status >= 500 && error.expose !== true ? 'Unexpected server error.' : (error.message || 'Request failed.')
    const code = error.expose === true && error.publicCode ? { code: String(error.publicCode) } : {}
    const retryAfter = error.expose === true && Number.isFinite(error.retryAfter) ? { 'Retry-After': String(Math.max(1, Math.ceil(error.retryAfter))) } : {}
    // What a refusal carries besides its message, such as the new quote when
    // the price changed between review and send.
    const extra = error.expose === true && error.publicBody && typeof error.publicBody === 'object' ? error.publicBody : {}
    return json(request, env, { ...extra, error: message, ...code }, status, retryAfter)
  }
}

const canonicalHost = 'carsnextgen.com'
const wwwHost = 'www.carsnextgen.com'
const adminHost = 'admin.carsnextgen.com'
const carSlugById = {
  c1: 'compact-car-rental-aruba',
  c2: 'mid-size-car-rental-aruba',
  c3: 'full-size-car-rental-aruba',
  c4: 'suv-rental-aruba',
  c5: 'mini-van-rental-aruba',
  c6: 'sprinter-van-rental-aruba',
  // Cars shown on group pages (src/seo.js carCollections), for live prices.
  c1786927501402: '7-seater-suv-rental-aruba',
  c1794014097549: '7-seater-suv-rental-aruba',
  c1791124110715: 'jeep-wrangler-rental-aruba',
}
const basePublicPaths = [
  '/',
  '/cars',
  '/booking',
  '/booking/confirmed',
  '/about',
  '/contact',
  '/faqs',
  '/aruba-airport-car-rental',
  LONG_TERM_PAGE_PATH,
  DRIVING_GUIDE_PATH,
  ROADSIDE_HELP_PATH,
  '/rental-terms',
  '/privacy-policy',
  ...new Set(Object.values(carSlugById).map((slug) => `/cars/${slug}`)),
]
const publicPaths = new Set([
  ...basePublicPaths,
  ...basePublicPaths.map((path) => path === '/' ? '/es' : `/es${path}`),
  ...basePublicPaths.map((path) => path === '/' ? '/nl' : `/nl${path}`),
  // Spanish-only insurance guide (src/spanishInsuranceContent.js).
  '/es/seguro',
])
const noindexPaths = ['/admin', '/booking/confirmed', '/es/booking/confirmed', '/nl/booking/confirmed']
const publicStaticSeoFiles = new Set([
  '/robots.txt',
  '/sitemap.xml',
  '/sitemap-en.xml',
  '/sitemap-es.xml',
  '/sitemap-nl.xml',
  '/llms.txt',
])
const staticAssetPrefixes = ['/assets/']
const staticAssetExtensions = new Set([
  '.css',
  '.js',
  '.mjs',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.svg',
  '.ico',
  '.txt',
  '.xml',
  '.json',
  '.webmanifest',
  '.woff',
  '.woff2',
])

function hostConfig(env = {}) {
  return {
    canonical: env.PUBLIC_HOST || canonicalHost,
    www: env.WWW_HOST || wwwHost,
    admin: env.ADMIN_HOST || adminHost,
  }
}

function isPublicHost(hostname, env = {}) {
  const hosts = hostConfig(env)
  return hostname === hosts.canonical || hostname === hosts.www
}

function isAdminHost(hostname, env = {}) {
  return hostname === hostConfig(env).admin
}

function isDocumentRequest(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false
  const accept = request.headers.get('accept') || ''
  return accept === '' || accept.includes('text/html') || accept.includes('*/*')
}

function normalizedPath(pathname) {
  if (pathname === '/') return '/'
  return pathname.replace(/\/+$/, '')
}

function isStaticAssetPath(pathname) {
  if (publicStaticSeoFiles.has(pathname)) return true
  if (staticAssetPrefixes.some((prefix) => pathname.startsWith(prefix))) return true
  const lastSegment = pathname.split('/').pop() || ''
  const dotIndex = lastSegment.lastIndexOf('.')
  if (dotIndex === -1) return false
  return staticAssetExtensions.has(lastSegment.slice(dotIndex).toLowerCase())
}

function shouldNoindex(pathname, hostname, env = {}) {
  if (isAdminHost(hostname, env)) return true
  const path = normalizedPath(pathname)
  return noindexPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

function publicDocumentAssetPath(pathname) {
  const path = normalizedPath(pathname)
  if (!publicPaths.has(path)) return null
  if (path === '/' || path === '/booking/confirmed') return '/index.html'
  if (path === '/es/booking/confirmed') return '/es/index.html'
  if (path === '/nl/booking/confirmed') return '/nl/index.html'
  return `${path}/index.html`
}

function visitorCountry(request) {
  const country = request.cf?.country || request.headers.get('CF-IPCountry') || ''
  return /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : ''
}

const spanishCountryCodes = new Set([
  'AR', 'BO', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'ES', 'GQ', 'GT',
  'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'UY', 'VE',
])
const dutchCountryCodes = new Set(['BQ', 'NL', 'SR'])

function suggestedLanguage(request, country = visitorCountry(request)) {
  const acceptLanguage = request.headers.get('accept-language') || ''
  if (spanishCountryCodes.has(country) || /(?:^|,)\s*es(?:-|;|,|$)/i.test(acceptLanguage)) return 'es'
  if (dutchCountryCodes.has(country) || /(?:^|,)\s*nl(?:-|;|,|$)/i.test(acceptLanguage)) return 'nl'
  return 'en'
}

function canonicalRedirectUrl(request, env = {}) {
  const url = new URL(request.url)
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const hosts = hostConfig(env)

  let changed = false

  if (isAdminHost(url.hostname, env)) {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      url.pathname = '/admin'
      changed = true
    }
    const path = normalizedPath(url.pathname)
    if (url.pathname !== path && url.pathname !== '/') {
      url.pathname = path
      changed = true
    }
    return changed ? url.toString() : null
  }

  if (url.protocol !== 'https:') {
    url.protocol = 'https:'
    changed = true
  }

  if (url.hostname === hosts.www) {
    url.hostname = hosts.canonical
    changed = true
  } else if (!isPublicHost(url.hostname, env) && !url.pathname.startsWith('/admin')) {
    url.hostname = hosts.canonical
    changed = true
  }

  if (url.pathname === '/index.html') {
    url.pathname = '/'
    changed = true
  }

  const path = normalizedPath(url.pathname)
  if (url.pathname !== path && url.pathname !== '/') {
    url.pathname = path
    changed = true
  }

  const legacyCarMatch = path.match(/^(\/(?:es|nl))?\/cars\/(c[1-6])$/)
  if (legacyCarMatch) {
    url.pathname = `${legacyCarMatch[1] || ''}/cars/${carSlugById[legacyCarMatch[2]]}`
    changed = true
  }

  return changed ? url.toString() : null
}

function adminRobotsResponse() {
  return new Response('User-agent: *\nDisallow: /\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  })
}

// How long a browser may keep a file from /assets/. The app's own script has a
// new name in every build, so its copy never goes out of date. Pictures keep
// their name when replaced, so those are only kept for a day. Stylesheets keep
// theirs too and must match the page, so they are checked on every visit.
function assetCacheControl(pathname) {
  if (/^\/assets\/index-[\w-]{8}\.js$/.test(pathname)) return 'public, max-age=31536000, immutable'
  if (/^\/assets\/[^/]+\.(?:webp|png|jpe?g|avif|svg)$/i.test(pathname)) return 'public, max-age=86400, stale-while-revalidate=86400'
  return ''
}

function staticHeaders(pathname) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  }
  if (publicStaticSeoFiles.has(pathname)) {
    headers['Cache-Control'] = 'public, max-age=3600'
  }
  return headers
}

function withHeaders(response, headers, status = response.status) {
  const nextHeaders = new Headers(response.headers)
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value))
  return new Response(response.body, {
    status,
    statusText: response.statusText,
    headers: nextHeaders,
  })
}

async function withNoindexHeaders(response, headers, status = response.status, excludeTracking = false) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('text/html')) return withHeaders(response, headers, status)

  const nextHeaders = new Headers(response.headers)
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value))
  nextHeaders.delete('content-length')

  const noindexMeta = '<meta name="robots" content="noindex, nofollow" />'
  let html = await response.text()
  if (excludeTracking) {
    html = html.replace('</head>', '<link rel="manifest" href="/admin/alerts.webmanifest"></head>')
      .replace(/<script\b[^>]*data-nga-gtm="true"[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<noscript\b[^>]*data-nga-gtm="true"[^>]*>[\s\S]*?<\/noscript>/gi, '')
  }
  const body = /<meta\s+name=["']robots["'][^>]*>/i.test(html)
    ? html.replace(/<meta\s+name=["']robots["'][^>]*>/i, noindexMeta)
    : html.replace(/<head([^>]*)>/i, `<head$1>\n    ${noindexMeta}`)

  return new Response(body, {
    status,
    statusText: response.statusText,
    headers: nextHeaders,
  })
}

async function withRuntimeMeta(response, request, env, headers = {}) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('text/html') || request.method === 'HEAD') {
    return withHeaders(response, headers)
  }
  const country = visitorCountry(request)
  const nextHeaders = new Headers(response.headers)
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value))
  nextHeaders.delete('content-length')
  const vary = new Set(String(nextHeaders.get('Vary') || '').split(',').map((value) => value.trim()).filter(Boolean))
  vary.add('CF-IPCountry')
  nextHeaders.set('Vary', [...vary].join(', '))

  const countryMeta = `<meta name="nga-country" content="${country}" />`
  const pixelId = /^\d{5,40}$/.test(String(env.META_DATASET_ID || env.META_PIXEL_ID || ''))
    ? String(env.META_DATASET_ID || env.META_PIXEL_ID)
    : ''
  const pixelMeta = pixelId ? `\n    <meta name="nga-meta-pixel-id" content="${pixelId}" />` : ''
  const html = await response.text()
  const runtimePhone = await runtimePublicPhone(env)
  const runtimePhoneDigits = runtimePhone.replace(/\D/g, '')
  const phoneHtml = html
    .replaceAll('+297 7428545', runtimePhone)
    .replaceAll('2977428545', runtimePhoneDigits)
  const runtimeHtml = pageHasCarPrices(phoneHtml)
    ? withLiveCarPriceHtml(phoneHtml, await runtimeCarPrices(env))
    : phoneHtml
  let body = /<meta\s+name=["']nga-country["'][^>]*>/i.test(html)
    ? runtimeHtml.replace(/<meta\s+name=["']nga-country["'][^>]*>/i, countryMeta)
    : runtimeHtml.replace(/<head([^>]*)>/i, `<head$1>\n    ${countryMeta}`)
  if (pixelMeta) {
    body = /<meta\s+name=["']nga-meta-pixel-id["'][^>]*>/i.test(body)
      ? body.replace(/<meta\s+name=["']nga-meta-pixel-id["'][^>]*>/i, pixelMeta.trim())
      : body.replace(/<head([^>]*)>/i, `<head$1>${pixelMeta}`)
  }
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  })
}

function validPublicPhone(value) {
  const phone = String(value || '').replace(/[\u0000-\u001f\u007f]/g, '').trim()
  const digits = phone.replace(/\D/g, '')
  return /^[+0-9][0-9+ ().-]{5,39}$/.test(phone) && digits.length >= 7 && digits.length <= 15
    ? phone
    : ''
}

async function runtimePublicPhone(env) {
  const fallback = validPublicPhone(env.COMPANY_PHONE) || '+297 7428545'
  if (!env.DB) return fallback
  try {
    const siteData = await siteDataStore(env).getAll()
    return validPublicPhone(siteData?.settings?.phone) || fallback
  } catch (error) {
    console.warn('Runtime site phone unavailable:', error?.message || error)
    return fallback
  }
}

// The daily price of each car page, as visitors see it: the saved fleet, with
// Nomora's prices laid over it when Nomora prices the site (its catalogue
// reads are cached). Null when no price can be read, so pages leave prices
// out instead of publishing the build-time numbers.
async function runtimeCarPrices(env) {
  if (!env.DB) return null
  try {
    const data = await siteDataStore(env).getAll()
    const publicData = sanitizeSiteData(data, { admin: false })
    const nomora = nomoraBackend(env, null)
    const visible = nomora ? await nomora.publicSiteData(publicData, data) : publicData
    return carPricesBySlug(visible?.cars, carSlugById)
  } catch (error) {
    console.warn('Runtime car prices unavailable:', error?.message || error)
    return null
  }
}

async function withRuntimePhoneText(response, env, headers = {}) {
  const nextHeaders = new Headers(response.headers)
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value))
  nextHeaders.delete('content-length')
  const runtimePhone = await runtimePublicPhone(env)
  const body = (await response.text())
    .replaceAll('+297 7428545', runtimePhone)
    .replaceAll('2977428545', runtimePhone.replace(/\D/g, ''))
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  })
}

// /es/... and /nl/... get the not-found page in their own language.
function notFoundPagePath(pathname) {
  if (pathname === '/es' || pathname.startsWith('/es/')) return '/404-es.html'
  if (pathname === '/nl' || pathname.startsWith('/nl/')) return '/404-nl.html'
  return '/404.html'
}

async function serve404(request, env) {
  const notFoundUrl = new URL(notFoundPagePath(new URL(request.url).pathname), request.url)
  const response = await env.ASSETS.fetch(new Request(notFoundUrl, request))
  return withNoindexHeaders(response, {
    'X-Robots-Tag': 'noindex, nofollow',
    'Cache-Control': 'public, max-age=300',
  }, 404)
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const redirectUrl = canonicalRedirectUrl(request, env)
    if (redirectUrl) return Response.redirect(redirectUrl, 301)

    if (url.pathname.startsWith('/api/')) return handleApi(request, env, ctx)

    if (url.pathname.startsWith('/car-images/')) {
      const image = await serveCarImage(request, env, url.pathname)
      if (image) return image
      return new Response('Not found', {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex' },
      })
    }

    const path = normalizedPath(url.pathname)
    const adminRequest = isAdminHost(url.hostname, env)

    if (adminRequest && path === '/robots.txt') {
      return adminRobotsResponse()
    }

    if (adminRequest && publicStaticSeoFiles.has(path)) {
      return serve404(request, env)
    }

    if (!adminRequest && path.startsWith('/admin')) {
      return serve404(request, env)
    }

    if (isDocumentRequest(request) && adminRequest && !path.startsWith('/admin') && !isStaticAssetPath(url.pathname)) {
      return serve404(request, env)
    }

    if (isDocumentRequest(request) && !adminRequest && !publicPaths.has(path) && !isStaticAssetPath(url.pathname)) {
      return serve404(request, env)
    }

    const publicDocumentAsset = !adminRequest && isDocumentRequest(request) ? publicDocumentAssetPath(path) : null
    const assetRequest = publicDocumentAsset
      ? new Request(`https://assets.local${publicDocumentAsset}`, request)
      : request
    const response = await env.ASSETS.fetch(assetRequest)
    const headers = staticHeaders(path)
    const cacheControl = response.ok || response.status === 304 ? assetCacheControl(url.pathname) : ''
    if (cacheControl) headers['Cache-Control'] = cacheControl
    // The asset binding uses an SPA fallback for admin routes. Missing resource
    // files must not inherit that fallback: a 200 HTML response for a JSON URL
    // is mistaken for a published, malformed manifest by discovery clients.
    if (isStaticAssetPath(url.pathname)
      && (response.ok || response.status === 404)
      && (response.headers.get('content-type') || '').includes('text/html')) {
      return new Response(request.method === 'HEAD' ? null : 'Not found', {
        status: 404,
        headers: {
          ...headers,
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=60',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      })
    }
    if (shouldNoindex(path, url.hostname, env)) {
      headers['X-Robots-Tag'] = 'noindex, nofollow'
      if (request.method !== 'HEAD') {
        const documentResponse = publicDocumentAsset
          ? await withRuntimeMeta(response, request, env, headers)
          : response
        return withNoindexHeaders(documentResponse, headers, response.status, adminRequest)
      }
    }
    if (publicDocumentAsset) return withRuntimeMeta(response, request, env, headers)
    if (!adminRequest && path === '/llms.txt' && request.method !== 'HEAD') return withRuntimePhoneText(response, env, headers)
    return withHeaders(response, headers)
  },
  async scheduled(controller, env) {
    const scheduledTime = Number(controller?.scheduledTime)
    const runAt = Number.isFinite(scheduledTime) ? new Date(scheduledTime) : new Date()
    // A Google outage must not prevent rental reminder processing (or vice versa).
    const results = await Promise.allSettled([
      service(env, { now: () => runAt }).processPickupInstructionsQueue(),
      googleReviewsService(env).sync(),
    ])
    for (const result of results) if (result.status === 'rejected') console.error('Scheduled task failed.')
    if (results[0].status === 'rejected') throw results[0].reason
  },
}
