import { isCarSoldOut } from '../src/lib/availability.js'
import { accommodationDetails, returnAccommodationErrors } from '../src/lib/accommodationDetails.js'
import { cancellationTerms } from '../src/lib/cancellationPolicy.js'
import { CRUISE_TERMINAL, allowsSameDayReturn, hasCruiseTerminal } from '../src/lib/bookingLocations.js'
import { hasLuggageCount, luggageCountError } from '../src/lib/luggageRequirements.js'
import { renderBookingCancelledEmail } from './cancellationEmail.mjs'
import { normalizeReferralCode, publicReferral, resolveReferralPartner, createReferralSnapshot } from '../src/lib/referrals.js'
import { isDeletedBooking } from '../src/lib/bookingDeletion.js'
import { AIRPORT_SHUTTLE_PICKUP } from '../src/lib/airportFlight.js'
import {
  renderBookingConfirmedEmail,
  renderBookingReceivedCustomerEmail,
  renderBookingReceivedTeamEmail,
  renderBookingRejectedEmail,
  renderPickupInstructionsEmail,
} from './hostedEmailRenderers.mjs'
import { hasMinimumPickupLeadTime, pickupInstructionsSendAt, returnTimeFollowsPickup } from '../src/lib/bookingDates.js'
import { AFTER_HOURS_ADDON_ID, buildBookingAddonDetails, isLuggageTransferAddon } from '../src/lib/addonPricing.js'
import { afterHoursSelectionCount, isAfterHoursTime, calculateRentalQuote, validateRentalDates } from '../src/lib/rentalPricing.js'
import { NOMORA_RECORD_STATUS, isNomoraRecord } from '../src/lib/nomoraPricing.js'

const allowedStatuses = new Set(['pending', 'confirmed', 'active', 'completed', 'cancelled', 'rejected'])

function normalizeId(id) {
  return String(id || '').trim()
}

function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/
const autoCompletableStatuses = new Set(['confirmed', 'active'])
const airportPickupLocation = 'Aruba Airport (AUA) (Shuttle)'
const resendScheduleWindowMs = 30 * 24 * 60 * 60 * 1000

// A Nomora booking's copy is a record. A status change here would send this
// site's own emails for a booking Nomora already emails about.
function refuseNomoraRecord(booking) {
  if (isNomoraRecord(booking)) throw Object.assign(new Error('This booking is in Nomora. Accept, change or cancel it there.'), { statusCode: 409 })
}

const nomoraReferencePattern = /^[A-Z0-9]{6,12}$/
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// One entry of an admin's import of Nomora bookings, checked and stripped of
// anything that belongs to this dashboard's own workflow.
function nomoraImportEntry(booking, index) {
  const refuse = (reason) => Object.assign(new Error(`Booking ${index + 1}: ${reason}`), { statusCode: 400 })
  if (!booking || typeof booking !== 'object' || Array.isArray(booking)) throw refuse('send an object.')
  if (!nomoraReferencePattern.test(String(booking.id || ''))) throw refuse('id must be the Nomora booking reference.')
  if (!uuidPattern.test(String(booking.nomoraBookingId || ''))) throw refuse('nomoraBookingId must be the Nomora booking id.')
  for (const key of ['carId', 'pickupLocation', 'customerName', 'customerEmail']) {
    if (typeof booking[key] !== 'string' || !booking[key].trim()) throw refuse(`${key} is required.`)
  }
  for (const key of ['pickupDate', 'returnDate']) {
    if (!isoDatePattern.test(String(booking[key] || ''))) throw refuse(`${key} must be YYYY-MM-DD.`)
  }
  if (booking.returnDate < booking.pickupDate) throw refuse('returnDate is before pickupDate.')
  const createdAt = new Date(booking.createdAt)
  if (typeof booking.createdAt !== 'string' || Number.isNaN(createdAt.getTime())) throw refuse('createdAt must be a date and time.')
  const {
    status: _status, events: _events, emailState: _emailState, deletedAt: _deletedAt, deletedBy: _deletedBy, nomoraUrl: _nomoraUrl,
    addedToRc: _addedToRc, addedToRcAt: _addedToRcAt, addedToRcBy: _addedToRcBy, rejectionReason: _rejectionReason, rejectionCategory: _rejectionCategory, ...entered
  } = booking
  return { ...entered, createdAt: createdAt.toISOString(), pricingSource: 'nomora', source: 'website' }
}

// Aruba does not observe DST, but formatting through the zone keeps the
// "has the return date passed?" check correct regardless of where this runs.
const arubaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Aruba',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function arubaToday(date) {
  return arubaDateFormatter.format(date)
}

// Both the Node dev server and the Cloudflare worker accept admin PATCHes for a
// booking. Routing them here means a new action cannot be wired into one entry
// point and silently fall through to updateBookingStatus in the other.
export function applyBookingPatch(bookingService, id, payload = {}) {
  switch (payload?.action) {
    case 'cancellation_email_retry': return bookingService.retryCancellationEmail(id)
    case 'referral_payout': return bookingService.updateReferralPayout(id, payload)
    case 'restore': return bookingService.restoreBooking(id, payload)
    case 'internal_note': return bookingService.updateBookingInternalNote(id, payload)
    case 'booking_details': return bookingService.updateBookingDetails(id, payload)
    case 'rc_state': return bookingService.updateBookingRcState(id, payload)
    case 'pickup_instructions_send_now': return bookingService.sendPickupInstructionsNow(id, payload)
    case 'pickup_instructions_schedule': return bookingService.schedulePickupInstructions(id, payload)
    case 'pickup_instructions_cancel': return bookingService.cancelPickupInstructions(id, payload)
    default: return bookingService.updateBookingStatus(id, payload)
  }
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

export function normalizeMetaTracking(value) {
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

// The checks every booking request passes before it is priced or stored. The
// D1 path and the Nomora path share them, so a request refused by one is
// refused by the other.
export function validateBookingRequestInput(payload, at = new Date()) {
  let input = payload?.booking || payload
  if (!input || typeof input !== 'object') throw Object.assign(new Error('Booking payload is required.'), { statusCode: 400 })
  const missing = ['carId', 'pickupDate', 'pickupTime', 'returnDate', 'customerName', 'customerEmail', 'paymentMethod', 'preferredLanguage'].filter((key) => !required(input[key]))
  if (missing.length > 0) throw Object.assign(new Error(`Missing required booking fields: ${missing.join(', ')}`), { statusCode: 400 })
  const dateValidation = validateRentalDates(input.pickupDate, input.returnDate, { sameDay: allowsSameDayReturn(input.pickupLocation) })
  if (!dateValidation.valid) throw Object.assign(new Error('Rental duration must be at least 1 day.'), { statusCode: 400 })
  // A day trip needs its return time: without one it would be a zero-hour rental.
  if (input.pickupDate === input.returnDate && (!input.returnTime || !returnTimeFollowsPickup(input))) {
    throw Object.assign(new Error('Return time must be later than the pickup time.'), { statusCode: 400 })
  }
  if (!hasMinimumPickupLeadTime(input.pickupDate, input.pickupTime, at)) {
    throw Object.assign(new Error('Pickup time must be at or after the current time rounded up to the next half-hour.'), { statusCode: 400 })
  }
  const hasPassengers = input.passengerCount != null && String(input.passengerCount).trim() !== ''
  if (hasPassengers && (!['number', 'string'].includes(typeof input.passengerCount) || !Number.isInteger(Number(input.passengerCount)) || Number(input.passengerCount) < 1)) {
    throw Object.assign(new Error('Passenger count must be at least 1.'), { statusCode: 400 })
  }
  const luggageError = luggageCountError(input)
  if (luggageError) throw Object.assign(new Error(luggageError), { statusCode: 400 })
  if (!['Cash', 'Credit'].includes(input.paymentMethod)) {
    throw Object.assign(new Error('Payment method must be Cash or Credit.'), { statusCode: 400 })
  }
  if (!['English', 'Spanish', 'Dutch'].includes(input.preferredLanguage)) {
    throw Object.assign(new Error('Preferred language must be English, Spanish, or Dutch.'), { statusCode: 400 })
  }
  if (input.cruiseShipName !== undefined && (typeof input.cruiseShipName !== 'string' || input.cruiseShipName.length > 120)) throw Object.assign(new Error('Cruise ship name must be 120 characters or fewer.'), { statusCode: 400 })
  if (String(input.notes || '').length > 1000) {
    throw Object.assign(new Error('Additional information must be 1000 characters or fewer.'), { statusCode: 400 })
  }
  if (/hotel\/airbnb/i.test(String(input.pickupLocation || ''))) {
    const missingAccommodationFields = [
      ['pickupAccommodationName', input.pickupAccommodationName],
      ['pickupAccommodationAddress', input.pickupAccommodationAddress],
    ].filter(([, value]) => !required(value)).map(([key]) => key)
    if (missingAccommodationFields.length > 0) {
      throw Object.assign(new Error(`Missing required booking fields: ${missingAccommodationFields.join(', ')}`), { statusCode: 400 })
    }
  }
  for (const key of ['returnAccommodationSameAsPickup', 'returnAccommodationNotKnown']) {
    if (input[key] !== undefined && typeof input[key] !== 'boolean') throw Object.assign(new Error('Choose a valid return accommodation option.'), { statusCode: 400 })
  }
  if (input.returnAccommodationSameAsPickup === true && input.returnAccommodationNotKnown === true) throw Object.assign(new Error('Choose only one return accommodation option.'), { statusCode: 400 })
  input = { ...input, ...accommodationDetails(input) }
  const returnErrors = Object.values(returnAccommodationErrors(input))
  if (returnErrors.length) throw Object.assign(new Error(returnErrors.join(' ')), { statusCode: 400 })
  if (input.flightNotBooked !== undefined && typeof input.flightNotBooked !== 'boolean') {
    throw Object.assign(new Error('Flight not booked must be true or false.'), { statusCode: 400 })
  }
  const flightNotBooked = input.pickupLocation === AIRPORT_SHUTTLE_PICKUP && input.flightNotBooked === true
  return { input: { ...input, passengerCount: hasPassengers ? Number(input.passengerCount) : undefined }, flightNotBooked, dateValidation }
}

export function createBookingService({ store, emailer, analytics, onCreated, settings = {}, getSiteData, now = () => new Date(), uuid = () => crypto.randomUUID() }) {
  async function currentContactSettings() {
    if (!getSiteData) return settings
    try {
      const siteData = await getSiteData()
      const phone = siteData?.settings?.phone || settings.phone
      return {
        ...settings,
        ...(siteData?.settings || {}),
        phone,
        whatsapp: phone,
      }
    } catch {
      return settings
    }
  }

  async function createBookingRequest(payload) {
    const metaTracking = normalizeMetaTracking(payload?.tracking)
    const { input, flightNotBooked, dateValidation } = validateBookingRequestInput(payload, now())
    emailer.assertReady?.()

    const id = normalizeId(input.id) || uuid().replaceAll('-', '').slice(0, 12)
    const createdAt = input.createdAt || now().toISOString()
    if (input.referralCode !== undefined && typeof input.referralCode !== 'string') throw Object.assign(new Error('Enter a valid promo or referral code.'), { statusCode: 400 })
    const referralCode = normalizeReferralCode(input.referralCode)
    if (referralCode && !getSiteData) throw Object.assign(new Error('Referral validation is unavailable. Please try again.'), { statusCode: 503 })
    let referralPartner = null
    let authoritativePricing = {}
    if (getSiteData) {
      const siteData = await getSiteData()
      if (referralCode) referralPartner = resolveReferralPartner(siteData.partners, referralCode)
      const car = siteData?.cars?.find((item) => item.id === input.carId)
      if (!car || car.status !== 'active') throw Object.assign(new Error('Selected vehicle is not available.'), { statusCode: 400 })
      if (isCarSoldOut(car, input.pickupDate, input.returnDate)) throw Object.assign(new Error('Selected vehicle is sold out. Please contact us to reserve.'), { statusCode: 409 })
      const afterHoursQuantity = afterHoursSelectionCount(input)
      const submittedAddonIds = Array.isArray(input.addons) ? input.addons : []
      const authoritativeAddonIds = [
        ...(afterHoursQuantity > 0 ? [AFTER_HOURS_ADDON_ID] : []),
        ...submittedAddonIds.filter((addonId) => addonId !== AFTER_HOURS_ADDON_ID),
      ].filter((addonId, index, items) => items.indexOf(addonId) === index)
      for (const field of ['luggageTransferPickup', 'luggageTransferReturn']) {
        if (input[field] !== undefined && typeof input[field] !== 'boolean') {
          throw Object.assign(new Error('Choose luggage transfer at pickup or return using the checkboxes.'), { statusCode: 400 })
        }
      }
      if (authoritativeAddonIds.some((id) => isLuggageTransferAddon(siteData?.addons?.find((addon) => addon.id === id)))
        && (typeof input.luggageTransferPickup !== 'boolean' || typeof input.luggageTransferReturn !== 'boolean')) {
        throw Object.assign(new Error('Luggage transfer options have changed. Please refresh and select At pickup, At return, or both.'), { statusCode: 409 })
      }
      if ((input.luggageTransferPickup === true || input.luggageTransferReturn === true) && !siteData?.addons?.some(isLuggageTransferAddon)) {
        throw Object.assign(new Error('Luggage transfer is unavailable. Please refresh your booking.'), { statusCode: 400 })
      }
      const addonDetails = buildBookingAddonDetails({
        addons: siteData?.addons,
        selectedAddonIds: authoritativeAddonIds,
        addonQuantities: input.addonQuantities,
        trip: input,
        settings: siteData?.settings,
        days: dateValidation.rentalDays,
      })
      const quote = calculateRentalQuote({
        car,
        referral: referralPartner ? publicReferral(referralPartner) : null,
        pickupDate: input.pickupDate,
        pickupTime: input.pickupTime,
        returnDate: input.returnDate,
        returnTime: input.returnTime,
        returnLocation: input.returnLocation,
        pickupLocation: input.pickupLocation,
        serviceSettings: siteData?.settings,
        driverAge: input.driverAge,
        paymentMethod: input.paymentMethod,
        addonDetails,
        chargeTaxForCashPayments: siteData?.settings?.chargeTaxForCashPayments !== false,
        minimumRentalCharge: siteData?.settings?.minimumRentalCharge ?? 185,
      })
      if (referralCode && input.quotedVehicleDiscount !== undefined && (!Number.isFinite(Number(input.quotedVehicleDiscount)) || Math.abs(Number(input.quotedVehicleDiscount) - quote.vehicleDiscount) > 0.001)) throw Object.assign(new Error('The discount has changed. Please apply your code again and review the updated total.'), { statusCode: 409 })
      authoritativePricing = {
        vehicleName: car.name,
        vehiclePricePerDay: Number(car.pricePerDay),
        days: quote.actualRentalDays,
        actualRentalDays: quote.actualRentalDays,
        vehicleDaysTotal: quote.vehicleDaysTotal,
        minimumRentalCharge: quote.minimumRentalCharge,
        minimumChargeAdjustment: quote.minimumChargeAdjustment,
        minimumChargeApplied: quote.minimumChargeApplied,
        dailyRates: quote.dailyRates,
        cancellationCharge: quote.cancellationCharge,
        carTotal: quote.vehicleRentalTotal,
        vehicleRentalAfterDiscount: quote.vehicleRentalAfterDiscount,
        vehicleDiscount: quote.vehicleDiscount,
        referral: createReferralSnapshot(referralPartner, quote, now().toISOString()),
        hourlyRate: quote.hourlyRate,
        gracePeriodHours: quote.gracePeriodHours,
        freeGraceHours: quote.freeGraceHours,
        billableExtraHours: quote.billableExtraHours,
        hourlyTotal: quote.hourlyTotal,
        hourlyDailyMaximumApplied: quote.hourlyDailyMaximumApplied,
        hotelPickupFee: quote.hotelPickupFee,
        hotelDeliveryFee: quote.hotelDeliveryFee,
        luggageTransferPickup: input.luggageTransferPickup === true,
        luggageTransferReturn: input.luggageTransferReturn === true,
        under25FeePerDay: quote.under25FeePerDay,
        under25FeeTotal: quote.under25FeeTotal,
        addons: [...new Set([...authoritativeAddonIds.filter((id) => !isLuggageTransferAddon(siteData?.addons?.find((addon) => addon.id === id))), ...addonDetails.map((addon) => addon.id)])],
        addonQuantities: Object.fromEntries(addonDetails.map((addon) => [addon.id, addon.quantity])),
        addonDetails,
        addonTotalPrice: quote.addonTotal,
        creditCardFee: quote.creditCardFee,
        pricingLineItems: quote.lineItems,
        subtotalPrice: quote.subtotal,
        estimatedTax: quote.estimatedTax,
        totalPrice: quote.total,
      }
    }
    const booking = {
      ...input,
      ...authoritativePricing,
      afterHoursPickup: input.pickupTime ? isAfterHoursTime(input.pickupTime) : input.afterHoursPickup === true,
      afterHoursDropoff: input.returnTime ? isAfterHoursTime(input.returnTime) : input.afterHoursDropoff === true,
      cancellationPolicy: cancellationTerms({ pickupDate: input.pickupDate, pickupTime: input.pickupTime, bookedAt: now() }),
      cruiseShipName: hasCruiseTerminal(input) ? String(input.cruiseShipName || '').trim() || undefined : undefined,
      luggageCount: hasLuggageCount(input.luggageCount) ? Number(input.luggageCount) : undefined,
      referralCode: referralCode || undefined,
      referral: authoritativePricing.referral || null,
      deletedAt: null,
      deletedBy: null,
      flightNotBooked,
      flightArrivalDate: input.pickupLocation === CRUISE_TERMINAL ? undefined : input.flightArrivalDate,
      flightArrivalTime: input.pickupLocation === CRUISE_TERMINAL ? undefined : input.flightArrivalTime,
      flightNumber: flightNotBooked || input.pickupLocation === CRUISE_TERMINAL ? undefined : String(input.flightNumber || '').trim() || undefined,
      airline: flightNotBooked || input.pickupLocation === CRUISE_TERMINAL ? undefined : String(input.airline || '').trim() || undefined,
      notes: String(input.notes || '').trim() || undefined,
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
        ...(Array.isArray(input.events) ? input.events : []).filter((event) => !String(event?.type || '').startsWith('referral_commission_')),
        { type: 'request_received', at: createdAt },
      ],
    }

    await store.create(booking)
    await onCreated?.(booking)
    const contactSettings = await currentContactSettings()
    const customerEmail = renderBookingReceivedCustomerEmail(booking, contactSettings)
    const teamEmail = renderBookingReceivedTeamEmail(booking, contactSettings)
    const emailResults = await emailer.sendBookingReceived({ booking, customerEmail, teamEmail, settings: contactSettings })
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

  // Nomora took this booking and holds it. The copy stored here lets the
  // dashboard list it; no email goes out and nobody accepts it here. A replay
  // of the same booking finds its copy and stores nothing.
  async function recordNomoraBooking(booking, { nomoraUrl, copiedAt } = {}) {
    if (!booking?.id || await store.get(booking.id)) return null
    const at = booking.createdAt || now().toISOString()
    const record = {
      ...booking,
      status: NOMORA_RECORD_STATUS,
      ...(nomoraUrl ? { nomoraUrl } : {}),
      deletedAt: null,
      deletedBy: null,
      updatedAt: at,
      // `copiedAt` marks a copy an admin added later, from Nomora's record.
      events: [{ type: 'sent_to_nomora', at }, ...(copiedAt ? [{ type: 'copied_from_nomora', at: copiedAt }] : [])],
    }
    try {
      await store.create(record)
    } catch (error) {
      // Two requests for one booking at once: the other one stored it.
      if (error?.statusCode === 409) return null
      throw error
    }
    // A copy added later is hours old by then: no phone is alerted for it.
    if (!copiedAt) await onCreated?.(record)
    return record
  }

  // Bookings Nomora holds that have no copy here: taken before the copies
  // existed, or while one could not be written. An admin sends them in from
  // Nomora's own records. Every entry is checked before anything is stored,
  // a booking already listed here is left as it is, and no phone is alerted.
  async function importNomoraBookings(bookings, { nomoraUrlFor } = {}) {
    if (!Array.isArray(bookings) || bookings.length < 1 || bookings.length > 50) {
      throw Object.assign(new Error('Send between 1 and 50 bookings.'), { statusCode: 400 })
    }
    const entries = bookings.map((booking, index) => nomoraImportEntry(booking, index))
    const copiedAt = now().toISOString()
    const stored = []
    const skipped = []
    for (const entry of entries) {
      const record = await recordNomoraBooking(entry, { nomoraUrl: nomoraUrlFor?.(entry.nomoraBookingId), copiedAt })
      ;(record ? stored : skipped).push(entry.id)
    }
    return { stored, skipped }
  }

  // A rental is finished once its return date has passed, so the team no longer
  // marks that by hand. Confirmed bookings are swept alongside active ones —
  // otherwise one that nobody remembered to mark as picked up lingers forever
  // and keeps showing up in the "not yet in RC" queue.
  async function autoCompleteFinishedBookings(bookings) {
    const today = arubaToday(now())
    const due = bookings.filter((booking) => (
      !isDeletedBooking(booking) && autoCompletableStatuses.has(booking?.status)
      && isoDatePattern.test(String(booking?.returnDate || ''))
      && booking.returnDate < today
    ))
    if (!due.length) return bookings

    const completed = new Map()
    for (const booking of due) {
      const at = now().toISOString()
      const updated = await store.update(booking.id, {
        status: 'completed',
        completedAt: at,
        completedBy: 'system',
        updatedAt: at,
        events: [
          ...(Array.isArray(booking.events) ? booking.events : []),
          { type: 'status_completed', at, by: 'system' },
        ],
      })
      if (!updated) continue
      completed.set(booking.id, updated)
      await trackLifecycle(analytics, 'trackBookingCompleted', updated)
    }
    return bookings.map((booking) => completed.get(booking.id) || booking)
  }

  async function listBookings() {
    return autoCompleteFinishedBookings(await store.list())
  }

  // Whether the booking has been entered into RC, the external fleet management
  // system. Deliberately a flag rather than a status: it has to stay true as the
  // booking moves on to active and completed, so "confirmed but not yet in RC"
  // stays answerable.
  async function updateBookingRcState(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current)) throw Object.assign(new Error('Restore this deleted booking before making changes.'), { statusCode: 409 })
    refuseNomoraRecord(current)
    const addedToRc = payload.addedToRc !== false
    const at = now().toISOString()
    const actor = payload.actor || 'admin'
    return store.update(id, {
      addedToRc,
      addedToRcAt: addedToRc ? at : null,
      addedToRcBy: addedToRc ? actor : null,
      updatedAt: at,
      events: [
        ...(Array.isArray(current.events) ? current.events : []),
        { type: addedToRc ? 'added_to_rc' : 'removed_from_rc', at, by: actor },
      ],
    })
  }

  async function updateBookingStatus(id, payload = {}) {
    const nextStatus = payload.status
    if (!allowedStatuses.has(nextStatus)) throw Object.assign(new Error('Invalid booking status.'), { statusCode: 400 })
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current)) throw Object.assign(new Error('Restore this deleted booking before making changes.'), { statusCode: 409 })
    refuseNomoraRecord(current)
    if (nextStatus === 'cancelled') {
      if (payload.sendCancellationEmail !== undefined && typeof payload.sendCancellationEmail !== 'boolean') throw Object.assign(new Error('Choose whether to send a cancellation email.'), { statusCode: 400 })
      if (String(payload.cancelledReason || '').length > 2000) throw Object.assign(new Error('Cancellation reason must be 2000 characters or fewer.'), { statusCode: 400 })
      if (current.status === 'cancelled') return current
    }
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
      patch.cancelledReason = String(payload.cancelledReason || '').trim()
      patch.cancelledAt = at
      patch.cancelledBy = payload.actor || 'admin'
      patch.cancellationRevision = Number(current.cancellationRevision || 0) + 1
    }
    if (nextStatus === 'completed') {
      patch.completedAt = at
      patch.completedBy = payload.actor || 'admin'
    }
    const pickupInstructionsState = current.emailState?.pickupInstructions
    if (nextStatus === 'cancelled' && ['queued', 'scheduled'].includes(pickupInstructionsState?.status)) {
      if (pickupInstructionsState.status === 'scheduled' && pickupInstructionsState.resendEmailId) {
        emailer.assertReady?.()
        await emailer.cancelScheduledEmail(pickupInstructionsState.resendEmailId)
      }
      patch.emailState = {
        ...(current.emailState || {}),
        pickupInstructions: {
          ...pickupInstructionsState,
          status: 'cancelled',
          cancelledAt: at,
          cancelledBy: payload.actor || 'admin',
        },
      }
      patch.events.push({ type: 'pickup_instructions_cancelled', at, by: payload.actor || 'admin' })
    }

    if (nextStatus === 'confirmed') {
      const decisionBooking = { ...current, ...patch }
      const contactSettings = await currentContactSettings()
      const confirmationEmail = renderBookingConfirmedEmail(decisionBooking, contactSettings)
      const result = await emailer.sendBookingConfirmed({ booking: decisionBooking, confirmationEmail, settings: contactSettings })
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
      const contactSettings = await currentContactSettings()
      const rejectionEmail = renderBookingRejectedEmail(decisionBooking, contactSettings)
      const result = await emailer.sendBookingRejected({ booking: decisionBooking, rejectionEmail, settings: contactSettings })
      const updated = await store.update(id, {
        ...patch,
        emailState: { ...(current.emailState || {}), rejection: result || null },
        rejectionEmailSentAt: now().toISOString(),
      })
      await trackLifecycle(analytics, 'trackBookingRequestRejected', updated)
      return updated
    }
    if (nextStatus === 'cancelled') patch.emailState = { ...(patch.emailState || current.emailState || {}), cancellation: { status: payload.sendCancellationEmail === true ? 'pending' : 'not_requested', requestedAt: at } }
    let updated = await store.update(id, patch)
    if (nextStatus === 'active') await trackLifecycle(analytics, 'trackBookingPickedUp', updated)
    if (nextStatus === 'completed') await trackLifecycle(analytics, 'trackBookingCompleted', updated)
    if (nextStatus === 'cancelled') await trackLifecycle(analytics, 'trackBookingCancelled', updated)
    if (nextStatus === 'cancelled' && payload.sendCancellationEmail === true) updated = await sendCancellationNotice(updated)
    return updated
  }

  async function sendCancellationNotice(booking) {
    const at = now().toISOString()
    let state
    try {
      const contactSettings = await currentContactSettings()
      const result = await emailer.sendBookingCancelled({ booking, cancellationEmail: renderBookingCancelledEmail(booking, contactSettings) })
      if (!result?.skipped && !result?.id) throw new Error('Email provider did not confirm acceptance.')
      state = { ...booking.emailState.cancellation, status: result?.skipped ? 'preview' : 'sent', attemptedAt: at, ...(result?.id ? { resendEmailId: result.id } : {}), ...(result?.skipped ? { previewReason: result.reason } : { sentAt: at }) }
    } catch (error) {
      state = { ...booking.emailState.cancellation, status: 'failed', attemptedAt: at, error: 'Email could not be sent. Check email configuration or retry.' }
    }
    return store.update(booking.id, { emailState: { ...booking.emailState, cancellation: state }, events: [...(booking.events || []), { type: `cancellation_email_${state.status}`, at }] })
  }

  async function retryCancellationEmail(id) {
    const booking = await store.get(id)
    if (!booking) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(booking) || booking.status !== 'cancelled' || !['failed', 'pending'].includes(booking.emailState?.cancellation?.status)) throw Object.assign(new Error('Only an unsent cancellation email can be retried.'), { statusCode: 409 })
    return sendCancellationNotice(booking)
  }

  async function updateBookingInternalNote(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current)) throw Object.assign(new Error('Restore this deleted booking before making changes.'), { statusCode: 409 })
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
    if (isDeletedBooking(current)) throw Object.assign(new Error('Restore this deleted booking before making changes.'), { statusCode: 409 })
    const preferredLanguage = payload.preferredLanguage
    if (!['English', 'Spanish', 'Dutch'].includes(preferredLanguage)) {
      throw Object.assign(new Error('Preferred language must be English, Spanish, or Dutch.'), { statusCode: 400 })
    }
    const at = now().toISOString()
    const patch = {
      preferredLanguage,
      updatedAt: at,
      events: [
        ...(Array.isArray(current.events) ? current.events : []),
        { type: 'booking_details_updated', at, by: payload.actor || 'admin' },
      ],
    }
    const state = current.emailState?.pickupInstructions
    if (preferredLanguage !== current.preferredLanguage && state?.status === 'scheduled' && state.resendEmailId) {
      emailer.assertReady?.()
      await emailer.cancelScheduledEmail(state.resendEmailId)
      return queueAndSchedulePickup(current, {
        status: 'queued', scheduledFor: state.scheduledFor,
        requestedAt: at, requestedBy: payload.actor || 'admin',
        revision: Number(state.revision || 0) + 1,
        contentMode: state.contentMode || 'inline',
        cancelledResendEmailId: state.resendEmailId,
      }, patch)
    }
    return store.update(id, patch)
  }

  // Persist the replacement before contacting the provider. A failed send is a
  // real queued job, never a stale reference to the cancelled provider email.
  async function queueAndSchedulePickup(current, state, patch = {}) {
    const at = now().toISOString()
    const queued = await store.update(current.id, {
      ...patch,
      emailState: { ...(current.emailState || {}), pickupInstructions: state },
      updatedAt: at,
      events: [...(patch.events || current.events || []), { type: 'pickup_instructions_queued', at, by: state.requestedBy || 'admin' }],
    })
    const millisecondsUntilSend = new Date(state.scheduledFor).getTime() - now().getTime()
    if (millisecondsUntilSend > resendScheduleWindowMs) return queued
    try {
      const scheduledAt = millisecondsUntilSend > 0 ? state.scheduledFor : undefined
      const result = await emailer.schedulePickupInstructions({
        booking: queued,
        pickupEmail: renderPickupInstructionsEmail(queued, await currentContactSettings()),
        scheduledAt, revision: state.revision, contentMode: state.contentMode || 'inline',
      })
      const status = scheduledAt ? 'scheduled' : 'sent'
      return store.update(current.id, {
        emailState: { ...(queued.emailState || {}), pickupInstructions: {
          ...state, status,
          ...(result?.id ? { resendEmailId: result.id } : {}),
          ...(status === 'sent' ? { sentAt: at } : {}),
        } },
        events: [...(queued.events || []), { type: `pickup_instructions_${status}`, at, by: state.requestedBy || 'admin' }],
      })
    } catch (error) {
      return store.update(current.id, {
        emailState: { ...(queued.emailState || {}), pickupInstructions: {
          ...state, lastAttemptAt: at,
          lastError: String(error?.message || 'Unable to schedule pickup instructions email.').slice(0, 240),
        } },
        events: [...(queued.events || []), { type: 'pickup_instructions_retry_failed', at, by: state.requestedBy || 'admin' }],
      })
    }
  }

  async function schedulePickupInstructions(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current)) throw Object.assign(new Error('Restore this deleted booking before making changes.'), { statusCode: 409 })
    if (current.status !== 'confirmed') throw Object.assign(new Error('Pickup instructions can only be scheduled for a confirmed reservation.'), { statusCode: 400 })
    if (current.pickupLocation !== airportPickupLocation) throw Object.assign(new Error('Pickup instructions can only be scheduled for an Aruba Airport pickup.'), { statusCode: 400 })
    const scheduledFor = pickupInstructionsSendAt(current.pickupDate)
    if (!scheduledFor) throw Object.assign(new Error('A valid pickup date is required.'), { statusCode: 400 })
    emailer.assertReady?.()
    const previous = current.emailState?.pickupInstructions
    if (previous?.status === 'scheduled' && previous.resendEmailId) await emailer.cancelScheduledEmail(previous.resendEmailId)
    const retry = previous?.status === 'queued' && previous.lastError
    return queueAndSchedulePickup(current, {
      status: 'queued', scheduledFor,
      requestedAt: now().toISOString(), requestedBy: payload.actor || 'admin',
      revision: retry ? previous.revision : Number(previous?.revision || 0) + 1,
      ...(retry ? { contentMode: previous.contentMode || 'inline' } : emailer.templateMode === 'hosted' ? { contentMode: 'hosted' } : {}),
      ...(previous?.resendEmailId ? { cancelledResendEmailId: previous.resendEmailId } : {}),
    })
  }

  // Early copy and normal reminder have independent state and idempotency keys.
  async function sendPickupInstructionsNow(id, payload = {}) {
    let current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current)) throw Object.assign(new Error('Restore this deleted booking before making changes.'), { statusCode: 409 })
    if (current.status !== 'confirmed') throw Object.assign(new Error('Pickup instructions require a confirmed reservation.'), { statusCode: 400 })
    if (current.pickupLocation !== airportPickupLocation) throw Object.assign(new Error('Pickup instructions require an Aruba Airport pickup.'), { statusCode: 400 })
    const scheduledFor = pickupInstructionsSendAt(current.pickupDate)
    if (!scheduledFor) throw Object.assign(new Error('A valid pickup date is required.'), { statusCode: 400 })
    // Once due, use the normal delivery rather than creating two immediate copies.
    if (new Date(scheduledFor).getTime() <= now().getTime()) {
      if (!['sent', 'scheduled'].includes(current.emailState?.pickupInstructions?.status)) return schedulePickupInstructions(id, payload)
    }
    if (!['queued', 'scheduled', 'sent'].includes(current.emailState?.pickupInstructions?.status)) {
      current = await schedulePickupInstructions(id, payload)
    } else if (current.emailState?.pickupInstructions?.lastError) {
      current = await schedulePickupInstructions(id, payload)
    }
    const previous = current.emailState?.pickupInstructionsNow
    emailer.assertReady?.()
    const at = now().toISOString()
    const state = previous?.status === 'pending' ? previous : {
      status: 'pending', revision: Number(previous?.revision || 0) + 1, requestedAt: at, requestedBy: payload.actor || 'admin',
      contentMode: emailer.templateMode || 'inline',
    }
    current = await store.update(id, {
      emailState: { ...(current.emailState || {}), pickupInstructionsNow: state }, updatedAt: at,
    })
    let result
    try {
      result = await emailer.schedulePickupInstructions({
        booking: current, pickupEmail: renderPickupInstructionsEmail(current, await currentContactSettings()),
        revision: state.revision, contentMode: state.contentMode, deliveryKind: 'early',
      })
    } catch (error) {
      return store.update(id, {
        emailState: { ...(current.emailState || {}), pickupInstructionsNow: {
          ...state, status: 'pending', lastAttemptAt: at,
          lastError: String(error?.message || 'Unable to send pickup email.').slice(0, 240),
        } }, updatedAt: at,
      })
    }
    return store.update(id, {
      emailState: { ...(current.emailState || {}), pickupInstructionsNow: {
        ...state, status: 'sent', sentAt: at, lastError: null,
        ...(result?.id ? { resendEmailId: result.id } : {}),
      } }, updatedAt: at,
      events: [...(current.events || []), { type: 'pickup_instructions_early_sent', at, by: payload.actor || 'admin', revision: state.revision, ...(result?.id ? { resendEmailId: result.id } : {}) }],
    })
  }

  async function processPickupInstructionsQueue() {
    const currentTime = now()
    const bookings = await store.list()
    const queued = bookings.filter((booking) => {
      const state = booking.emailState?.pickupInstructions
      if (isDeletedBooking(booking) || booking.status !== 'confirmed' || booking.pickupLocation !== airportPickupLocation || state?.status !== 'queued') return false
      const scheduledFor = pickupInstructionsSendAt(booking.pickupDate)
      if (!scheduledFor) return false
      return new Date(scheduledFor).getTime() - currentTime.getTime() <= resendScheduleWindowMs
    })
    if (queued.length) emailer.assertReady?.()
    const contactSettings = queued.length ? await currentContactSettings() : settings
    const processed = []
    for (const booking of queued) {
      const state = booking.emailState.pickupInstructions
      const scheduledFor = pickupInstructionsSendAt(booking.pickupDate)
      const scheduledAt = new Date(scheduledFor).getTime() > currentTime.getTime() ? scheduledFor : undefined
      const at = currentTime.toISOString()
      try {
        const pickupEmail = renderPickupInstructionsEmail(booking, contactSettings)
        const result = await emailer.schedulePickupInstructions({
          booking,
          pickupEmail,
          scheduledAt,
          revision: state.revision || 1,
          contentMode: state.contentMode || 'inline',
        })
        const status = scheduledAt ? 'scheduled' : 'sent'
        const pickupInstructions = {
          ...state,
          lastError: undefined,
          lastAttemptAt: at,
          status,
          scheduledFor,
          ...(result?.id ? { resendEmailId: result.id } : {}),
          ...(status === 'sent' ? { sentAt: at } : {}),
        }
        const updated = await store.update(booking.id, {
          emailState: { ...(booking.emailState || {}), pickupInstructions },
          updatedAt: at,
          events: [
            ...(Array.isArray(booking.events) ? booking.events : []),
            { type: `pickup_instructions_${status}`, at, by: 'system' },
          ],
        })
        if (updated) processed.push(updated)
      } catch (error) {
        const message = String(error?.message || 'Unable to schedule pickup instructions email.').slice(0, 240)
        await store.update(booking.id, {
          emailState: {
            ...(booking.emailState || {}),
            pickupInstructions: { ...state, status: 'queued', scheduledFor, lastAttemptAt: at, lastError: message },
          },
          updatedAt: at,
          events: [
            ...(Array.isArray(booking.events) ? booking.events : []),
            { type: 'pickup_instructions_retry_failed', at, by: 'system' },
          ],
        })
      }
    }
    return processed
  }

  async function cancelPickupInstructions(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current)) throw Object.assign(new Error('Restore this deleted booking before making changes.'), { statusCode: 409 })
    const state = current.emailState?.pickupInstructions
    if (!['queued', 'scheduled'].includes(state?.status)) {
      throw Object.assign(new Error('There is no unsent pickup instructions email to cancel.'), { statusCode: 400 })
    }
    if (state.status === 'scheduled' && state.resendEmailId) {
      emailer.assertReady?.()
      await emailer.cancelScheduledEmail(state.resendEmailId)
    }
    const at = now().toISOString()
    const pickupInstructions = {
      ...state,
      status: 'cancelled',
      cancelledAt: at,
      cancelledBy: payload.actor || 'admin',
    }
    return store.update(id, {
      emailState: { ...(current.emailState || {}), pickupInstructions },
      updatedAt: at,
      events: [
        ...(Array.isArray(current.events) ? current.events : []),
        { type: 'pickup_instructions_cancelled', at, by: payload.actor || 'admin' },
      ],
    })
  }

  async function deleteBooking(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current)) return current
    const pickupInstructionsState = current.emailState?.pickupInstructions
    if (pickupInstructionsState?.status === 'scheduled' && pickupInstructionsState.resendEmailId) {
      emailer.assertReady?.()
      await emailer.cancelScheduledEmail(pickupInstructionsState.resendEmailId)
    }
    const at = now().toISOString()
    const actor = payload.actor || 'admin'
    const emailState = { ...(current.emailState || {}) }
    if (['queued', 'scheduled'].includes(pickupInstructionsState?.status)) {
      emailState.pickupInstructions = { ...pickupInstructionsState, status: 'cancelled', cancelledAt: at, cancelledBy: actor }
    }
    return store.update(id, {
      deletedAt: at,
      deletedBy: actor,
      emailState,
      updatedAt: at,
      events: [...(Array.isArray(current.events) ? current.events : []), { type: 'booking_deleted', at, by: actor }],
    })
  }

  async function updateReferralPayout(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (isDeletedBooking(current) || current.status !== 'completed' || !current.referral?.partnerId) throw Object.assign(new Error('Commission can only be approved for a completed, non-deleted referral booking.'), { statusCode: 409 })
    const next = payload.payoutStatus
    if (!['unapproved', 'approved', 'paid'].includes(next)) throw Object.assign(new Error('Invalid commission payout status.'), { statusCode: 400 })
    const previous = current.referral.payoutStatus || 'unapproved'
    if (next === previous) return current
    if (previous === 'paid' || (next === 'paid' && previous !== 'approved')) throw Object.assign(new Error('Approve the commission before marking it paid. Paid commissions cannot be changed here.'), { statusCode: 409 })
    const at = now().toISOString(), actor = payload.actor || 'admin'
    const referral = { ...current.referral, payoutStatus: next }
    if (next === 'approved') Object.assign(referral, { approvedAt: at, approvedBy: actor })
    if (next === 'unapproved') Object.assign(referral, { approvedAt: null, approvedBy: null })
    if (next === 'paid') Object.assign(referral, { paidAt: at, paidBy: actor })
    return store.update(id, { referral, updatedAt: at, events: [...(Array.isArray(current.events) ? current.events : []), { type: `referral_commission_${next}`, at, by: actor, amount: referral.commissionAmount }] })
  }

  async function restoreBooking(id, payload = {}) {
    const current = await store.get(id)
    if (!current) throw Object.assign(new Error('Booking not found.'), { statusCode: 404 })
    if (!isDeletedBooking(current)) return current
    const at = now().toISOString()
    return store.update(id, {
      deletedAt: null,
      deletedBy: null,
      updatedAt: at,
      events: [...(Array.isArray(current.events) ? current.events : []), { type: 'booking_restored', at, by: payload.actor || 'admin' }],
    })
  }

  return { createBookingRequest, recordNomoraBooking, importNomoraBookings, listBookings, updateBookingStatus, updateBookingInternalNote, updateBookingDetails, updateBookingRcState, schedulePickupInstructions, sendPickupInstructionsNow, cancelPickupInstructions, processPickupInstructionsQueue, deleteBooking, restoreBooking, updateReferralPayout, retryCancellationEmail }
}
