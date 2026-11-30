// Browser-side helpers for the mode where the rental system Nomora prices the
// trip. /api/site-data says which mode is live (siteData.pricingSource), so
// one frontend build serves both: with the switch off the form computes the
// price locally, as it always has.

export const NOMORA_PRICING_SOURCE = 'nomora'
export const QUOTE_DEBOUNCE_MS = 350

export function usesNomoraPricing(source) {
  return source === NOMORA_PRICING_SOURCE
}

// What the summary shows before the first price arrives: nothing priced yet.
export function pendingRemoteQuote({ minimumRentalCharge = 185, actualRentalDays = 0 } = {}) {
  return {
    pricingSource: NOMORA_PRICING_SOURCE,
    pending: true,
    valid: false,
    minimumRentalDays: 1,
    actualRentalDays,
    minimumRentalCharge,
    minimumChargeAdjustment: 0,
    minimumChargeApplied: false,
    dailyRates: [],
    cancellationCharge: null,
    vehicleDaysTotal: 0,
    vehicleRentalTotal: 0,
    vehicleRentalAfterDiscount: 0,
    vehicleDiscount: 0,
    referralDiscountEligible: false,
    referralDiscountLimitedByMinimum: false,
    extraHours: 0,
    gracePeriodHours: 0,
    freeGraceHours: 0,
    billableExtraHours: 0,
    hourlyRate: 0,
    hourlyTotal: 0,
    hourlyDailyMaximumApplied: false,
    hotelPickupFee: 0,
    hotelDeliveryFee: 0,
    under25FeePerDay: 0,
    under25FeeTotal: 0,
    addonTotal: 0,
    creditCardFee: 0,
    lineItems: [],
    subtotal: 0,
    estimatedTax: 0,
    total: 0,
    bookingRulesOutcome: 'ok',
    cardFee: { requested: false, applied: false, reason: '' },
  }
}

// The trip /api/quote prices. Key order is fixed so the same trip always
// serializes to the same string, which is what the form compares.
export function remoteQuoteTrip({
  carId,
  pickupDate,
  pickupTime,
  returnDate,
  returnTime,
  pickupLocation,
  returnLocation,
  driverAge,
  paymentMethod,
  addons = [],
  addonQuantities = {},
  luggageTransferPickup = false,
  luggageTransferReturn = false,
  referralCode = '',
} = {}) {
  if (!carId || !pickupDate || !returnDate) return null
  const selected = [...new Set((Array.isArray(addons) ? addons : []).map(String))].sort()
  return {
    carId: String(carId),
    pickupDate,
    pickupTime: pickupTime || '08:00',
    returnDate,
    returnTime: returnTime || pickupTime || '08:00',
    pickupLocation: pickupLocation || '',
    returnLocation: returnLocation || '',
    driverAge: driverAge === undefined || driverAge === null ? '' : String(driverAge),
    paymentMethod: paymentMethod === 'Credit' ? 'Credit' : 'Cash',
    addons: selected,
    addonQuantities: Object.fromEntries(selected.map((id) => [id, Number(addonQuantities?.[id]) || 1])),
    luggageTransferPickup: luggageTransferPickup === true,
    luggageTransferReturn: luggageTransferReturn === true,
    referralCode: String(referralCode || ''),
  }
}

// Lays the vehicle step's answer (free units and day rate per car) over the cars.
export function carsWithRemoteAvailability(cars = [], availability = null) {
  const byId = new Map((availability?.cars || []).map((entry) => [entry.id, entry]))
  return cars.map((car) => {
    const entry = byId.get(car.id)
    return {
      ...car,
      soldOut: entry?.soldOut === true,
      remoteDailyRate: Number.isFinite(Number(entry?.dailyRate)) && Number(entry?.dailyRate) > 0 ? Number(entry.dailyRate) : null,
    }
  })
}

// What the vehicle step asks /api/availability. Before the customer has seen
// the time pickers only the dates go out, and the Worker checks the narrowest
// window on them; after that the times go too, so a change of either time
// asks again.
const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
export function availabilityQuery({ pickup, ret, pickupTime, returnTime, timesKnown = false } = {}) {
  if (!pickup || !ret) return null
  return timesKnown && clockTime.test(String(pickupTime || '')) && clockTime.test(String(returnTime || ''))
    ? { pickup, ret, pickupTime, returnTime }
    : { pickup, ret }
}

// The id of a booking request that has no definite answer yet. It is the
// request's Idempotency-Key at Nomora, so it stays the same across retries and
// reloads until a booking comes back: a repeated send returns the first
// booking, and a changed one is refused instead of booking twice. Nomora frees
// the key itself after any refusal that made no booking.
export const PENDING_BOOKING_KEY = 'nga.nomoraPendingBooking'
const requestIdPattern = /^[\x21-\x7e]{1,255}$/

export function pendingBookingId(storage, generate) {
  try {
    const saved = storage?.getItem(PENDING_BOOKING_KEY)
    if (saved && requestIdPattern.test(saved)) return saved
  } catch {
    // Storage can be blocked; the caller keeps the id in memory as well.
  }
  const id = generate()
  try {
    storage?.setItem(PENDING_BOOKING_KEY, id)
  } catch {
    // See above.
  }
  return id
}

export function clearPendingBookingId(storage) {
  try {
    storage?.removeItem(PENDING_BOOKING_KEY)
  } catch {
    // Nothing to clear.
  }
}

// The receipt of the last request sent, in its own storage entry: the list of
// stored bookings the site loads does not hold Nomora bookings, so a reload of
// the confirmation page reads the receipt from here.
export const NOMORA_RECEIPT_KEY = 'nga.nomoraReceipt'

export function saveNomoraReceipt(storage, booking) {
  if (!booking?.id) return
  try {
    storage?.setItem(NOMORA_RECEIPT_KEY, JSON.stringify(booking))
  } catch {
    // Without storage the receipt still shows until the page is reloaded.
  }
}

export function readNomoraReceipt(storage, id) {
  if (!id) return null
  try {
    const booking = JSON.parse(storage?.getItem(NOMORA_RECEIPT_KEY) || 'null')
    return booking && typeof booking === 'object' && booking.id === id ? booking : null
  } catch {
    return null
  }
}

// Nomora takes a request for a class with no free unit as an inquiry: it holds
// no car and Nomora sends no email for it.
export function isInquiry(booking) {
  return booking?.requestKind === 'inquiry'
}

// A line the customer reads under the total when a card fee is asked for but
// not part of the online price.
export function cardFeeNotice(quote) {
  const fee = quote?.cardFee
  if (!fee || !fee.requested || fee.applied) return ''
  return 'The card processing fee is not included in this total. It is added when you pay by card.'
}
