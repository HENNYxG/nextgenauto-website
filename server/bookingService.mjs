import {
  renderBookingConfirmedEmail,
  renderBookingReceivedCustomerEmail,
  renderBookingReceivedTeamEmail,
  renderBookingRejectedEmail,
} from './emailTemplates.mjs'
import { calculateRentalQuote, validateRentalDates } from '../src/lib/rentalPricing.js'

const allowedStatuses = new Set(['pending', 'confirmed', 'active', 'completed', 'cancelled', 'rejected'])

function normalizeId(id) {
  return String(id || '').trim()
}

function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

async function trackLifecycle(analytics, method, booking, context) {
  if (!analytics?.[method]) return
  try {
    await analytics[method](booking, context)
  } catch (error) {
    console.warn(`Booking analytics failed: ${error.message}`)
  }
}

function cleanTrackingValue(value, max = 200) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max)
}

function normalizeMetaTracking(value) {
  if (!value || typeof value !== 'object' || value.consent !== true) return null
  const eventId = cleanTrackingValue(value.eventId, 120)
  if (!eventId || !/^[A-Za-z0-9._:-]+$/.test(eventId)) return null
  let eventSourceUrl = 'https://carsnextgen.com/booking'
  try {
    const parsed = new URL(value.eventSourceUrl)
    if (parsed.protocol === 'https:' && ['carsnextgen.com', 'www.carsnextgen.com'].includes(parsed.hostname)) {
      eventSourceUrl = `${parsed.origin}${parsed.pathname}`.slice(0, 500)
    }
  } catch {
    // Use the canonical booking URL when the supplied source is absent or invalid.
  }
  const fbp = cleanTrackingValue(value.fbp)
  const fbc = cleanTrackingValue(value.fbc)
  return {
    consent: true,
    eventId,
    eventSourceUrl,
    ...(fbp.startsWith('fb.') ? { fbp } : {}),
    ...(fbc.startsWith('fb.') ? { fbc } : {}),
    clientIp: cleanTrackingValue(value.clientIp, 80),
    clientUserAgent: cleanTrackingValue(value.clientUserAgent, 500),
  }
}

export function createBookingService({ store, emailer, analytics, settings = {}, getSiteData, now = () => new Date(), uuid = () => crypto.randomUUID() }) {
  async function createBookingRequest(payload) {
    const input = payload?.booking || payload
    const metaTracking = normalizeMetaTracking(payload?.tracking)
    if (!input || typeof input !== 'object') throw Object.assign(new Error('Booking payload is required.'), { statusCode: 400 })
    const missing = ['carId', 'pickupDate', 'returnDate', 'customerName', 'customerEmail', 'passengerCount', 'luggageCount', 'paymentMethod', 'preferredLanguage'].filter((key) => !required(input[key]))
    if (missing.length > 0) throw Object.assign(new Error(`Missing required booking fields: ${missing.join(', ')}`), { statusCode: 400 })
    const dateValidation = validateRentalDates(input.pickupDate, input.returnDate)
    if (!dateValidation.valid) throw Object.assign(new Error('Rental duration must be at least 2 days.'), { statusCode: 400 })
    if (!Number.isInteger(Number(input.passengerCount)) || Number(input.passengerCount) < 1) {
      throw Object.assign(new Error('Passenger count must be at least 1.'), { statusCode: 400 })
    }
    if (!Number.isInteger(Number(input.luggageCount)) || Number(input.luggageCount) < 0) {
      throw Object.assign(new Error('Luggage count must be 0 or more.'), { statusCode: 400 })
    }
    if (!['Cash', 'Credit'].includes(input.paymentMethod)) {
      throw Object.assign(new Error('Payment method must be Cash or Credit.'), { statusCode: 400 })
    }
    if (!['English', 'Spanish', 'Dutch'].includes(input.preferredLanguage)) {
      throw Object.assign(new Error('Preferred language must be English, Spanish, or Dutch.'), { statusCode: 400 })
    }
    emailer.assertReady?.()

    const id = normalizeId(input.id) || uuid().replaceAll('-', '').slice(0, 12)
    const createdAt = input.createdAt || now().toISOString()
    let authoritativePricing = {}
    if (getSiteData) {
      const siteData = await getSiteData()
      const car = siteData?.cars?.find((item) => item.id === input.carId)
      if (!car || car.status !== 'active') throw Object.assign(new Error('Selected vehicle is not available.'), { statusCode: 400 })
      if (car.soldOut) throw Object.assign(new Error('Selected vehicle is sold out. Please contact us to reserve.'), { statusCode: 409 })
      const addonDetails = (Array.isArray(input.addons) ? input.addons : []).map((addonId) => {
        const addon = siteData?.addons?.find((item) => item.id === addonId)
        if (!addon) return null
        const quantity = Math.max(1, Number(input.addonQuantities?.[addonId]) || 1)
        const total = addon.id === 'after-hours'
          ? Number(addon.pricePerDay || 0)
          : Number(addon.pricePerDay || 0) * dateValidation.rentalDays * quantity
        return {
          id: addon.id,
          name: addon.name,
          label: addon.id === 'after-hours' ? addon.name : `${addon.name}${quantity > 1 ? ` x${quantity}` : ''} (${dateValidation.rentalDays} day${dateValidation.rentalDays === 1 ? '' : 's'})`,
          quantity,
          pricePerDay: Number(addon.pricePerDay || 0),
          total,
        }
      }).filter(Boolean)
      const quote = calculateRentalQuote({
        car,
        pickupDate: input.pickupDate,
        pickupTime: input.pickupTime,
        returnDate: input.returnDate,
        returnTime: input.returnTime,
        returnLocation: input.returnLocation,
        driverAge: input.driverAge,
        addonDetails,
      })
      authoritativePricing = {
        vehiclePricePerDay: Number(car.pricePerDay),
        days: quote.actualRentalDays,
        actualRentalDays: quote.actualRentalDays,
        chargedRentalDays: quote.chargedRentalDays,
        minimumChargeApplied: quote.minimumChargeApplied,
        dailyRates: quote.dailyRates,
        carTotal: quote.vehicleDaysTotal,
        hourlyRate: quote.hourlyRate,
        gracePeriodHours: quote.gracePeriodHours,
        freeGraceHours: quote.freeGraceHours,
        billableExtraHours: quote.billableExtraHours,
        hourlyTotal: quote.hourlyTotal,
        hourlyDailyMaximumApplied: quote.hourlyDailyMaximumApplied,
        hotelPickupFee: quote.hotelPickupFee,
        under25FeePerDay: quote.under25FeePerDay,
        under25FeeTotal: quote.under25FeeTotal,
        addonDetails,
        addonTotalPrice: quote.addonTotal,
        pricingLineItems: quote.lineItems,
        subtotalPrice: quote.subtotal,
        estimatedTax: quote.estimatedTax,
        totalPrice: quote.total,
      }
    }
    const booking = {
      ...input,
      ...authoritativePricing,
      id,
      status: 'pending',
      createdAt,
      updatedAt: createdAt,
      source: input.source || 'website',
      ...(metaTracking ? {
        metaMarketingConsent: true,
        metaLeadEventId: metaTracking.eventId,
      } : {}),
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
    await trackLifecycle(analytics, 'trackBookingRequestCreated', saved, metaTracking)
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
    if (nextStatus === 'completed') {
      patch.completedAt = at
      patch.completedBy = payload.actor || 'admin'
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
    if (nextStatus === 'active') await trackLifecycle(analytics, 'trackBookingPickedUp', updated)
    if (nextStatus === 'completed') await trackLifecycle(analytics, 'trackBookingCompleted', updated)
    if (nextStatus === 'cancelled') await trackLifecycle(analytics, 'trackBookingCancelled', updated)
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

  async function updateBookingDetails(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    const preferredLanguage = payload.preferredLanguage
    if (!['English', 'Spanish', 'Dutch'].includes(preferredLanguage)) {
      throw Object.assign(new Error('Preferred language must be English, Spanish, or Dutch.'), { statusCode: 400 })
    }
    const at = now().toISOString()
    return store.update(id, {
      preferredLanguage,
      updatedAt: at,
      events: [
        ...(Array.isArray(current.events) ? current.events : []),
        { type: 'booking_details_updated', at, by: payload.actor || 'admin' },
      ],
    })
  }

  async function deleteBooking(id) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    const deleted = await store.delete(id)
    if (!deleted) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    return deleted
  }

  return { createBookingRequest, listBookings, updateBookingStatus, updateBookingInternalNote, updateBookingDetails, deleteBooking }
}
