import { createBookingService } from '../server/bookingService.mjs'
import { createD1BookingStore } from '../server/d1BookingStore.mjs'
import { createEmailer, createSettingsFromEnv } from '../server/emailer.mjs'
import {
  authenticateAdminCredentials,
  clearAdminCookie,
  createAdminCookie,
  createAdminToken,
  getAdminSession,
  requireAdminSession,
} from '../server/adminAuth.mjs'
import { toAvailabilityBooking } from '../server/publicBookings.mjs'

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
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Vary': 'Origin',
  }
}

function json(request, env, body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request, env),
      ...extraHeaders,
    },
  })
}

function service(env) {
  return createBookingService({
    store: createD1BookingStore(env.DB),
    emailer: createEmailer(env),
    settings: createSettingsFromEnv(env),
  })
}

async function readJson(request) {
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) return {}
  return request.json()
}

async function handleApi(request, env) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) })

  const url = new URL(request.url)
  const bookingMatch = url.pathname.match(/^\/api\/bookings\/([^/]+)$/)

  try {
    if (url.pathname === '/api/admin/login' && request.method === 'POST') {
      const session = await authenticateAdminCredentials(await readJson(request), env)
      const token = await createAdminToken(session.email, env)
      return json(request, env, { session }, 200, { 'Set-Cookie': createAdminCookie(token, request) })
    }

    if (url.pathname === '/api/admin/logout' && request.method === 'POST') {
      return json(request, env, { ok: true }, 200, { 'Set-Cookie': clearAdminCookie(request) })
    }

    if (url.pathname === '/api/admin/session' && request.method === 'GET') {
      const session = await getAdminSession(request, env)
      return session ? json(request, env, { session }) : json(request, env, { session: null }, 401)
    }

    if (url.pathname === '/api/bookings') {
      if (request.method === 'GET') {
        const bookings = await service(env).listBookings()
        const session = await getAdminSession(request, env)
        return json(request, env, { bookings: session ? bookings : bookings.map(toAvailabilityBooking) })
      }
      if (request.method === 'POST') return json(request, env, { booking: await service(env).createBookingRequest(await readJson(request)) }, 201)
    }

    if (bookingMatch) {
      const id = decodeURIComponent(bookingMatch[1])
      if (request.method === 'PATCH') {
        await requireAdminSession(request, env)
        return json(request, env, { booking: await service(env).updateBookingStatus(id, await readJson(request)) })
      }
    }

    return json(request, env, { error: 'Not found' }, 404)
  } catch (error) {
    const status = error.statusCode || 500
    console.error(JSON.stringify({
      level: 'error',
      message: error.message,
      status,
      path: url.pathname,
    }))
    const message = status >= 500 ? 'Unexpected server error.' : (error.message || 'Request failed.')
    return json(request, env, { error: message }, status)
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) return handleApi(request, env)
    return env.ASSETS.fetch(request)
  },
}
