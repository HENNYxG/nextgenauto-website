import { publicReferral, resolveReferralPartner } from '../src/lib/referrals.js'
import { applyBookingPatch, createBookingService } from './bookingService.mjs'
import { createEmailer, createSettingsFromEnv } from './emailer.mjs'
import { createBookingStore } from './storage.mjs'
import { createSiteDataStore, sanitizeSiteData } from './siteDataStore.mjs'
import { createFileAdminAuthStore } from './adminAuthStore.mjs'
import { fetchAdminMessagesFromN8n } from './messagesService.mjs'
import {
  authenticateAdminCredentials,
  changeAdminPassword,
  clearAdminCookie,
  createAdminCookie,
  getAdminSession,
  refreshAdminSession,
  requireAdminSession,
} from './adminAuth.mjs'
import { toAvailabilityBookings, toCustomerBooking } from './publicBookings.mjs'
import { submitContactMessage } from './contactService.mjs'
import { createServerAnalytics } from './analytics.mjs'
import { createGoogleReviewsService } from './googleReviews.mjs'
import { createFileGoogleReviewsStore } from './googleReviewsStore.mjs'

export function localGoogleReviewsService() {
  return createGoogleReviewsService({ env: process.env, store: createFileGoogleReviewsStore() })
}

export async function handleGoogleReviews(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const admin = new URL(req.url, 'http://localhost').pathname.startsWith('/api/admin/')
  try {
    if (admin) await requireAdminSession(toAuthRequest(req), process.env, adminAuthStore())
    if (req.method !== 'GET' && !(admin && req.method === 'POST')) {
      sendJson(res, 405, { error: 'Method not allowed.' }); return
    }
    const reviews = localGoogleReviewsService()
    if (!admin) { sendJson(res, 200, { summary: await reviews.current(), reviews: await reviews.highlights() }); return }
    const result = req.method === 'POST' ? await reviews.sync({ force: true }) : null
    sendJson(res, 200, { ...await reviews.status(), ...(result ? { result } : {}) })
  } catch { sendJson(res, 503, { error: 'Google reviews are temporarily unavailable.' }) }
}

function service() {
  return createBookingService({
    store: createBookingStore(process.env),
    emailer: createEmailer(process.env),
    analytics: createServerAnalytics(process.env),
    settings: createSettingsFromEnv(process.env),
    getSiteData: () => siteDataStore().getAll(),
  })
}

function siteDataStore() {
  return createSiteDataStore(process.env)
}

function adminAuthStore() {
  return createFileAdminAuthStore(process.env.ADMIN_AUTH_STORAGE_FILE)
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  for (const [key, value] of Object.entries(extraHeaders)) res.setHeader(key, value)
  res.end(JSON.stringify(payload))
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

function handleError(res, error) {
  const statusCode = error.statusCode || 500
  console.error(error)
  sendJson(res, statusCode, { error: error.message || 'Something went wrong.' })
}

function toAuthRequest(req) {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1:5173'}`)
  return {
    url: url.href,
    headers: {
      get(name) {
        return req.headers[name.toLowerCase()] || ''
      },
    },
  }
}

export async function handleAdminLogin(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      sendJson(res, 405, { error: 'Method not allowed.' })
      return
    }
    const authRequest = toAuthRequest(req)
    const { session, token } = await authenticateAdminCredentials(await readJson(req), process.env, adminAuthStore())
    sendJson(res, 200, { session }, { 'Set-Cookie': createAdminCookie(token, authRequest) })
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleAdminPassword(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      sendJson(res, 405, { error: 'Method not allowed.' })
      return
    }
    const authRequest = toAuthRequest(req)
    const authStore = adminAuthStore()
    await requireAdminSession(authRequest, process.env, authStore)
    const token = await changeAdminPassword(await readJson(req), process.env, authStore)
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': createAdminCookie(token, authRequest) })
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleAdminLogout(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      sendJson(res, 405, { error: 'Method not allowed.' })
      return
    }
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearAdminCookie(toAuthRequest(req)) })
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleAdminSession(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      sendJson(res, 405, { error: 'Method not allowed.' })
      return
    }
    const authRequest = toAuthRequest(req)
    const { session, token } = await refreshAdminSession(authRequest, process.env, adminAuthStore())
    const headers = token ? { 'Set-Cookie': createAdminCookie(token, authRequest) } : {}
    sendJson(res, session ? 200 : 401, { session }, headers)
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleAdminMessages(req, res) {
  try {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      sendJson(res, 405, { error: 'Method not allowed.' })
      return
    }
    await requireAdminSession(toAuthRequest(req), process.env, adminAuthStore())
    const messages = await fetchAdminMessagesFromN8n(process.env)
    sendJson(res, 200, { messages })
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleContact(req, res) {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      sendJson(res, 405, { error: 'Method not allowed.' })
      return
    }
    await submitContactMessage(await readJson(req), createEmailer(process.env))
    sendJson(res, 202, { ok: true })
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleSiteData(req, res) {
  try {
    if (req.method === 'GET') {
      const session = await getAdminSession(toAuthRequest(req), process.env, adminAuthStore())
      const data = await siteDataStore().getAll()
      sendJson(res, 200, { siteData: sanitizeSiteData(data, { admin: Boolean(session) }) })
      return
    }
    if (req.method === 'PATCH') {
      await requireAdminSession(toAuthRequest(req), process.env, adminAuthStore())
      const body = await readJson(req)
      const data = await siteDataStore().update(body?.siteData || body)
      sendJson(res, 200, { siteData: sanitizeSiteData(data, { admin: true }) })
      return
    }
    res.setHeader('Allow', 'GET, PATCH')
    sendJson(res, 405, { error: 'Method not allowed.' })
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleReferralValidation(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); sendJson(res, 405, { error: 'Method not allowed.' }); return }
    const body = await readJson(req)
    const data = await siteDataStore().getAll()
    sendJson(res, 200, { referral: publicReferral(resolveReferralPartner(data.partners, body?.code)) })
  } catch (error) { handleError(res, error) }
}

export async function handleBookingsCollection(req, res) {
  try {
    if (req.method === 'GET') {
      const bookings = await service().listBookings()
      const session = await getAdminSession(toAuthRequest(req), process.env, adminAuthStore())
      sendJson(res, 200, { bookings: session ? bookings : toAvailabilityBookings(bookings) })
      return
    }
    if (req.method === 'POST') {
      const payload = await readJson(req)
      if (payload?.tracking && typeof payload.tracking === 'object') {
        payload.tracking = {
          ...payload.tracking,
          clientIp: req.socket?.remoteAddress || '',
          clientUserAgent: req.headers['user-agent'] || '',
        }
      }
      const booking = await service().createBookingRequest(payload)
      sendJson(res, 201, { booking: toCustomerBooking(booking) })
      return
    }
    res.setHeader('Allow', 'GET, POST')
    sendJson(res, 405, { error: 'Method not allowed.' })
  } catch (error) {
    handleError(res, error)
  }
}

export async function handleBookingItem(req, res, id) {
  try {
    if (req.method === 'PATCH') {
      const session = await requireAdminSession(toAuthRequest(req), process.env, adminAuthStore())
      const payload = await readJson(req)
      if (payload.action === 'referral_payout') payload.actor = session.email
      const booking = await applyBookingPatch(service(), id, payload)
      sendJson(res, 200, { booking })
      return
    }
    if (req.method === 'DELETE') {
      const session = await requireAdminSession(toAuthRequest(req), process.env, adminAuthStore())
      const booking = await service().deleteBooking(id, { actor: session.email })
      sendJson(res, 200, { booking })
      return
    }
    res.setHeader('Allow', 'PATCH, DELETE')
    sendJson(res, 405, { error: 'Method not allowed.' })
  } catch (error) {
    handleError(res, error)
  }
}
