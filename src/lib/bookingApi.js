import { robotCheckHeaders } from './robotCheck.js'

export const CONNECTION_LOST_MESSAGE = 'The internet connection was lost. Please check your connection and try again.'

// When the connection drops, fetch throws the browser's own English wording
// ("Failed to fetch", "Load failed"), which means nothing to a customer. A
// cancelled request is not a lost connection and passes through as it is.
//
// `retryDelays` is for reads only: phones often drop one request (a weak signal,
// or the browser coming back from another app) and the next one goes through.
// A booking or a message is never sent again by itself.
async function request(url, options, retryDelays = []) {
  try {
    return await fetch(url, options)
  } catch (error) {
    if (error?.name === 'AbortError' || options?.signal?.aborted) throw error
    if (retryDelays.length) {
      await new Promise((resolve) => setTimeout(resolve, retryDelays[0]))
      if (options?.signal?.aborted) throw error
      return request(url, options, retryDelays.slice(1))
    }
    throw Object.assign(new Error(CONNECTION_LOST_MESSAGE, { cause: error }), { code: 'CONNECTION_LOST' })
  }
}

const READ_RETRY_DELAYS = [500, 1500]

async function parseResponse(response) {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    // `code`, `status` and `body` let the booking form tell refusals apart.
    throw Object.assign(new Error(body.error || 'Request failed.'), { status: response.status, code: body.code || '', body })
  }
  return body
}

// Prices and availability only read, so a server error that lasts a moment is
// tried again like a dropped connection. An answer with a `code` was written
// for the customer and stands. When the server keeps failing, the error carries
// no message: the form shows its own, which is translated.
async function readWithRetry(url, options, delays = READ_RETRY_DELAYS) {
  const response = await request(url, options, delays)
  if (response.status < 500) return parseResponse(response)
  try {
    return await parseResponse(response)
  } catch (error) {
    if (error.code) throw error
    if (!delays.length) throw Object.assign(new Error(''), { status: error.status, code: '' })
    await new Promise((resolve) => setTimeout(resolve, delays[0]))
    options?.signal?.throwIfAborted?.()
    return readWithRetry(url, options, delays.slice(1))
  }
}

export async function fetchBookingRequests() {
  const response = await request('/api/bookings', { credentials: 'include' })
  const body = await parseResponse(response)
  return body.bookings || []
}

// index.html starts this request before the app has loaded. The first caller
// takes that response; if it failed, or for any later call, it is asked anew.
async function earlySiteData() {
  const started = globalThis.window?.NGA_SITE_DATA
  if (!started) return null
  delete globalThis.window.NGA_SITE_DATA
  const response = await started
  return response?.ok ? response : null
}

export async function fetchSiteData() {
  const response = await earlySiteData() || await request('/api/site-data', { credentials: 'include' })
  const body = await parseResponse(response)
  return body.siteData || null
}

export async function sendContactMessage(message) {
  const response = await request('/api/contact', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...await robotCheckHeaders('contact') },
    body: JSON.stringify(message),
  })
  await parseResponse(response)
  return true
}

export async function updateSiteData(siteData) {
  const response = await request('/api/site-data', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ siteData }),
  })
  const body = await parseResponse(response)
  return body.siteData || null
}

export async function uploadCarImage(file) {
  const response = await request('/api/admin/car-images', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  const body = await parseResponse(response)
  return body.url
}

export async function createBookingRequest(booking, tracking = null) {
  const response = await request('/api/bookings', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...await robotCheckHeaders('booking') },
    body: JSON.stringify({ booking, ...(tracking ? { tracking } : {}) }),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingRequestStatus(id, payload) {
  const response = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingInternalNote(id, internalNote) {
  const response = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'internal_note', internalNote }),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingRcState(id, addedToRc) {
  const response = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'rc_state', addedToRc }),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingDetails(id, payload) {
  const response = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'booking_details', ...payload }),
  })
  const body = await parseResponse(response)
  return body.booking
}

async function updatePickupInstructions(id, action, actor) {
  const response = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, actor }),
  })
  const body = await parseResponse(response)
  return body.booking
}

export function sendBookingPickupInstructionsNow(id, actor) {
  return updatePickupInstructions(id, 'pickup_instructions_send_now', actor)
}

export function scheduleBookingPickupInstructions(id, actor) {
  return updatePickupInstructions(id, 'pickup_instructions_schedule', actor)
}

export function cancelBookingPickupInstructions(id, actor) {
  return updatePickupInstructions(id, 'pickup_instructions_cancel', actor)
}

export function restoreBookingRequest(id, actor) {
  return updatePickupInstructions(id, 'restore', actor)
}

export async function deleteBookingRequest(id) {
  const response = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function adminLogin(credentials) {
  const response = await request('/api/admin/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })
  const body = await parseResponse(response)
  return body.session
}

export async function adminLogout() {
  const response = await request('/api/admin/logout', { method: 'POST', credentials: 'include' })
  await parseResponse(response)
}

export async function changeAdminPassword(payload) {
  const response = await request('/api/admin/password', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  await parseResponse(response)
  return true
}

export async function fetchAdminSession(signal) {
  const response = await request('/api/admin/session', { credentials: 'include', signal })
  if (response.status === 401) return null
  const body = await parseResponse(response)
  return body.session
}

export async function fetchAdminMessages() {
  const response = await request('/api/admin/messages', { credentials: 'include' })
  const body = await parseResponse(response)
  return body.messages || { upcoming: [], sent: [] }
}


// `trip` is sent only when Nomora prices the booking: its promo codes are
// checked against the dates and the vehicle.
export async function validateReferralCode(code, trip = null) {
  const response = await request('/api/referrals/validate', {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(trip ? { code, trip } : { code }),
  })
  return (await parseResponse(response)).referral
}

// Nomora mode: the price of the trip the booking form holds.
export async function fetchRentalQuote(trip, signal) {
  return readWithRetry('/api/quote', {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trip }), signal,
  })
}

// Nomora mode: free units and the day rate of every car for the chosen dates.
export async function fetchVehicleAvailability({ pickup, ret, pickupTime, returnTime } = {}, signal) {
  const query = new URLSearchParams({ pickup, return: ret })
  if (pickupTime) query.set('pickupTime', pickupTime)
  if (returnTime) query.set('returnTime', returnTime)
  return readWithRetry(`/api/availability?${query}`, { credentials: 'include', signal })
}

export async function updateReferralPayout(id, payoutStatus) {
  const response = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'referral_payout', payoutStatus }),
  })
  return (await parseResponse(response)).booking
}
