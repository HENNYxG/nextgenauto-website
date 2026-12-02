async function parseResponse(response) {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    // `code`, `status` and `body` let the booking form tell refusals apart.
    throw Object.assign(new Error(body.error || 'Request failed.'), { status: response.status, code: body.code || '', body })
  }
  return body
}

export async function fetchBookingRequests() {
  const response = await fetch('/api/bookings', { credentials: 'include' })
  const body = await parseResponse(response)
  return body.bookings || []
}

export async function fetchSiteData() {
  const response = await fetch('/api/site-data', { credentials: 'include' })
  const body = await parseResponse(response)
  return body.siteData || null
}

export async function sendContactMessage(message) {
  const response = await fetch('/api/contact', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message),
  })
  await parseResponse(response)
  return true
}

export async function updateSiteData(siteData) {
  const response = await fetch('/api/site-data', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ siteData }),
  })
  const body = await parseResponse(response)
  return body.siteData || null
}

export async function uploadCarImage(file) {
  const response = await fetch('/api/admin/car-images', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  const body = await parseResponse(response)
  return body.url
}

export async function createBookingRequest(booking, tracking = null) {
  const response = await fetch('/api/bookings', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ booking, ...(tracking ? { tracking } : {}) }),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingRequestStatus(id, payload) {
  const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingInternalNote(id, internalNote) {
  const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'internal_note', internalNote }),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingRcState(id, addedToRc) {
  const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'rc_state', addedToRc }),
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function updateBookingDetails(id, payload) {
  const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'booking_details', ...payload }),
  })
  const body = await parseResponse(response)
  return body.booking
}

async function updatePickupInstructions(id, action, actor) {
  const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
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
  const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  })
  const body = await parseResponse(response)
  return body.booking
}

export async function adminLogin(credentials) {
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })
  const body = await parseResponse(response)
  return body.session
}

export async function adminLogout() {
  const response = await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' })
  await parseResponse(response)
}

export async function changeAdminPassword(payload) {
  const response = await fetch('/api/admin/password', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  await parseResponse(response)
  return true
}

export async function fetchAdminSession(signal) {
  const response = await fetch('/api/admin/session', { credentials: 'include', signal })
  if (response.status === 401) return null
  const body = await parseResponse(response)
  return body.session
}

export async function fetchAdminMessages() {
  const response = await fetch('/api/admin/messages', { credentials: 'include' })
  const body = await parseResponse(response)
  return body.messages || { upcoming: [], sent: [] }
}


// `trip` is sent only when Nomora prices the booking: its promo codes are
// checked against the dates and the vehicle.
export async function validateReferralCode(code, trip = null) {
  const response = await fetch('/api/referrals/validate', {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(trip ? { code, trip } : { code }),
  })
  return (await parseResponse(response)).referral
}

// Nomora mode: the price of the trip the booking form holds.
export async function fetchRentalQuote(trip, signal) {
  const response = await fetch('/api/quote', {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trip }), signal,
  })
  return parseResponse(response)
}

// Nomora mode: free units and the day rate of every car for the chosen dates.
export async function fetchVehicleAvailability({ pickup, ret, pickupTime, returnTime } = {}, signal) {
  const query = new URLSearchParams({ pickup, return: ret })
  if (pickupTime) query.set('pickupTime', pickupTime)
  if (returnTime) query.set('returnTime', returnTime)
  const response = await fetch(`/api/availability?${query}`, { credentials: 'include', signal })
  return parseResponse(response)
}

export async function updateReferralPayout(id, payoutStatus) {
  const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'referral_payout', payoutStatus }),
  })
  return (await parseResponse(response)).booking
}
