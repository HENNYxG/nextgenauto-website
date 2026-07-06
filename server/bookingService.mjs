import {
  renderBookingConfirmedEmail,
  renderBookingReceivedCustomerEmail,
  renderBookingReceivedTeamEmail,
  renderBookingRejectedEmail,
} from './emailTemplates.mjs'

const allowedStatuses = new Set(['pending', 'confirmed', 'active', 'completed', 'cancelled', 'rejected'])

function normalizeId(id) {
  return String(id || '').trim()
}

function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

async function trackLifecycle(analytics, method, booking) {
  if (!analytics?.[method]) return
  try {
    await analytics[method](booking)
  } catch (error) {
    console.warn(`Booking analytics failed: ${error.message}`)
  }
}

export function createBookingService({ store, emailer, analytics, settings = {}, now = () => new Date(), uuid = () => crypto.randomUUID() }) {
  async function createBookingRequest(payload) {
    const input = payload?.booking || payload
    if (!input || typeof input !== 'object') throw Object.assign(new Error('Booking payload is required.'), { statusCode: 400 })
    const missing = ['carId', 'pickupDate', 'returnDate', 'customerName', 'customerEmail'].filter((key) => !required(input[key]))
    if (missing.length > 0) throw Object.assign(new Error(`Missing required booking fields: ${missing.join(', ')}`), { statusCode: 400 })
    emailer.assertReady?.()

    const id = normalizeId(input.id) || uuid().replaceAll('-', '').slice(0, 12)
    const createdAt = input.createdAt || now().toISOString()
    const booking = {
      ...input,
      id,
      status: 'pending',
      createdAt,
      updatedAt: createdAt,
      source: input.source || 'website',
      events: [
        ...(Array.isArray(input.events) ? input.events : []),
        { type: 'request_received', at: createdAt },
      ],
    }

    await store.create(booking)
    const customerEmail = renderBookingReceivedCustomerEmail(booking, settings)
    const teamEmail = renderBookingReceivedTeamEmail(booking, settings)
    const emailResults = await emailer.sendBookingReceived({ booking, customerEmail, teamEmail, settings })
    const emailState = {
      receivedCustomer: emailResults?.customer || null,
      receivedTeam: emailResults?.team || null,
    }
    const saved = await store.update(id, {
      emailState,
      events: [...booking.events, { type: 'request_received_emails_queued', at: now().toISOString() }],
    })
    await trackLifecycle(analytics, 'trackBookingRequestCreated', saved)
    return saved
  }

  async function listBookings() {
    return store.list()
  }

  async function updateBookingStatus(id, payload = {}) {
    const nextStatus = payload.status
    if (!allowedStatuses.has(nextStatus)) throw Object.assign(new Error('Invalid booking status.'), { statusCode: 400 })
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (nextStatus === 'rejected' && !required(payload.rejectionReason)) {
      throw Object.assign(new Error('A rejection reason is required.'), { statusCode: 400 })
    }
    if (nextStatus === 'confirmed' || nextStatus === 'rejected') emailer.assertReady?.()

    const at = now().toISOString()
    const patch = {
      status: nextStatus,
      updatedAt: at,
      events: [
        ...(Array.isArray(current.events) ? current.events : []),
        { type: `status_${nextStatus}`, at, by: payload.actor || 'admin' },
      ],
    }
    if (nextStatus === 'confirmed') {
      patch.acceptedAt = at
      patch.acceptedBy = payload.actor || 'admin'
      if (payload.internalNote) patch.acceptanceNote = payload.internalNote
    }
    if (nextStatus === 'rejected') {
      patch.rejectedAt = at
      patch.rejectedBy = payload.actor || 'admin'
      patch.rejectionCategory = payload.rejectionCategory || 'Other'
      patch.rejectionReason = payload.rejectionReason
      if (payload.internalNote) patch.internalNote = payload.internalNote
    }
    if (nextStatus === 'cancelled') {
      patch.cancelledReason = payload.cancelledReason || payload.rejectionReason || ''
    }

    if (nextStatus === 'confirmed') {
      const decisionBooking = { ...current, ...patch }
      const confirmationEmail = renderBookingConfirmedEmail(decisionBooking, settings)
      const result = await emailer.sendBookingConfirmed({ booking: decisionBooking, confirmationEmail, settings })
      const updated = await store.update(id, {
        ...patch,
        emailState: { ...(current.emailState || {}), confirmation: result || null },
        confirmationEmailSentAt: now().toISOString(),
      })
      await trackLifecycle(analytics, 'trackBookingRequestAccepted', updated)
      return updated
    }
    if (nextStatus === 'rejected') {
      const decisionBooking = { ...current, ...patch }
      const rejectionEmail = renderBookingRejectedEmail(decisionBooking, settings)
      const result = await emailer.sendBookingRejected({ booking: decisionBooking, rejectionEmail, settings })
      const updated = await store.update(id, {
        ...patch,
        emailState: { ...(current.emailState || {}), rejection: result || null },
        rejectionEmailSentAt: now().toISOString(),
      })
      await trackLifecycle(analytics, 'trackBookingRequestRejected', updated)
      return updated
    }
    const updated = await store.update(id, patch)
    return updated
  }

  async function updateBookingInternalNote(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    const at = now().toISOString()
    const note = String(payload.internalNote || '').trim()
    const patch = {
      internalNote: note,
      updatedAt: at,
      events: [
        ...(Array.isArray(current.events) ? current.events : []),
        { type: 'internal_note_updated', at, by: payload.actor || 'admin' },
      ],
    }
    return store.update(id, patch)
  }

  async function deleteBooking(id) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    const deleted = await store.delete(id)
    if (!deleted) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    return deleted
  }

  return { createBookingRequest, listBookings, updateBookingStatus, updateBookingInternalNote, deleteBooking }
}
