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
  // A day trip before both times are chosen is priced as a full day, 8 to 5.
  const dayTrip = pickupDate === returnDate
  const start = pickupTime || '08:00'
  const dayTripReturn = returnTime && returnTime > start ? returnTime : start < '17:00' ? '17:00' : '23:59'
  const selected = [...new Set((Array.isArray(addons) ? addons : []).map(String))].sort()
  return {
    carId: String(carId),
    pickupDate,
    pickupTime: start,
    returnDate,
    returnTime: dayTrip ? dayTripReturn : returnTime || start,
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
      fewLeft: entry?.soldOut !== true && (entry?.fewLeft === 1 || entry?.fewLeft === 2) ? entry.fewLeft : null,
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
    && (pickup !== ret || returnTime > pickupTime)
    ? { pickup, ret, pickupTime, returnTime }
    : { pickup, ret }
}

// A booking request that has no definite answer yet: its id and the id of
// its Meta lead event, kept together. The id is the request's Idempotency-Key
// at Nomora, so it stays the same across retries and reloads until a booking
// comes back: a repeated send returns the first booking, and a changed one is
// refused instead of booking twice. Nomora frees the key itself after any
// refusal that made no booking. The event id stays with it, so the lead event
// the browser fires after a retry matches the one the server sent the first
// time and is counted once.
export const PENDING_BOOKING_KEY = 'nga.nomoraPendingBooking'
const requestIdPattern = /^[\x21-\x7e]{1,255}$/
const eventIdPattern = /^[A-Za-z0-9._:-]{1,120}$/

export function pendingBooking(storage, generateId, generateEventId) {
  try {
    const saved = JSON.parse(storage?.getItem(PENDING_BOOKING_KEY) || 'null')
    if (saved && requestIdPattern.test(String(saved.id || '')) && eventIdPattern.test(String(saved.metaEventId || ''))) {
      return { id: saved.id, metaEventId: saved.metaEventId }
    }
  } catch {
    // Storage can be blocked or hold something else; the caller keeps the
    // pending booking in memory as well.
  }
  const pending = { id: generateId(), metaEventId: generateEventId() }
  try {
    storage?.setItem(PENDING_BOOKING_KEY, JSON.stringify(pending))
  } catch {
    // See above.
  }
  return pending
}

export function clearPendingBooking(storage) {
  try {
    storage?.removeItem(PENDING_BOOKING_KEY)
  } catch {
    // Nothing to clear.
  }
}

// The receipt of the last request sent, in its own session storage entry: a
// Nomora booking is not in the list of stored bookings the site loads, so a
// reload of the confirmation page reads the receipt from here. Only what that
// page prints is kept, for this tab, until the customer starts a new booking.
export const NOMORA_RECEIPT_KEY = 'nga.nomoraReceipt'
const receiptFields = [
  'id', 'requestKind', 'carId', 'vehicleName', 'vehicleCategory',
  'pickupDate', 'pickupTime', 'returnDate', 'returnTime', 'pickupLocation', 'returnLocation', 'days',
  'cruiseShipName', 'flightNotBooked', 'flightArrivalDate', 'flightArrivalTime', 'flightNumber', 'airline',
  'pickupAccommodationName', 'pickupAccommodationAddress', 'returnAccommodationName', 'returnAccommodationAddress', 'returnAccommodationNotKnown',
  'customerName', 'customerEmail', 'customerWhatsapp', 'customerPhone', 'driverAge', 'passengerCount', 'luggageCount',
  'paymentMethod', 'preferredLanguage', 'notes',
  'carTotal', 'subtotalPrice', 'estimatedTax', 'creditCardFee', 'totalPrice',
  // How the page labels the tax row and words the email line.
  'pricingSource', 'taxRatePercent',
]

export function receiptForStorage(booking) {
  if (!booking?.id) return null
  const receipt = Object.fromEntries(receiptFields.filter((field) => booking[field] !== undefined && booking[field] !== null).map((field) => [field, booking[field]]))
  if (booking.referral?.code) receipt.referral = { partnerName: booking.referral.partnerName, code: booking.referral.code }
  receipt.addons = Array.isArray(booking.addons) ? booking.addons.map(String) : []
  receipt.pricingLineItems = (Array.isArray(booking.pricingLineItems) ? booking.pricingLineItems : []).map((line) => ({
    type: line.type,
    label: line.label,
    total: line.total,
    ...(line.id ? { id: line.id } : {}),
    ...(line.feeId ? { feeId: line.feeId } : {}),
    ...(line.unpriced ? { unpriced: true } : {}),
  }))
  return receipt
}

export function saveNomoraReceipt(storage, booking) {
  const receipt = receiptForStorage(booking)
  if (!receipt) return
  try {
    storage?.setItem(NOMORA_RECEIPT_KEY, JSON.stringify(receipt))
  } catch {
    // Without storage the receipt still shows until the page is reloaded.
  }
}

export function clearNomoraReceipt(storage) {
  try {
    storage?.removeItem(NOMORA_RECEIPT_KEY)
  } catch {
    // Nothing to clear.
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

// Whether the answer to a submitted booking is a Nomora booking. The answer
// says so itself (`pricingSource`), whatever mode the page loaded with: a tab
// opened before the switch still must not write a Nomora booking into the
// stored booking list.
export function isNomoraBooking(booking) {
  return usesNomoraPricing(booking?.pricingSource)
}

// The status of a Nomora booking's copy in this site's own booking list. The
// real booking is in Nomora: it is accepted, changed and cancelled there, and
// Nomora sends every email. The copy is a record and takes no status change.
export const NOMORA_RECORD_STATUS = 'nomora'

export function isNomoraRecord(booking) {
  return booking?.status === NOMORA_RECORD_STATUS
}

// Whether the confirmation may say a request email was sent. Nomora sends one
// for a `request` only; an inquiry (no free unit at the customer's times) and
// a plain booking get none. A booking the site stored itself has no kind and
// is promised its email, as it always was.
export function promisesRequestEmail(booking) {
  return !booking?.requestKind || booking.requestKind === 'request'
}

// The label of the tax row. A Nomora quote or receipt carries its rate; the
// site's own quotes are always 7%, labelled exactly as before.
export function taxLabel(priced) {
  const rate = Number(priced?.taxRatePercent)
  return isNomoraBooking(priced) && Number.isFinite(rate) && rate > 0 ? `Taxes (${rate}%)` : 'Taxes (7%)'
}

// A line the customer reads under the total when a card fee is asked for but
// not part of the online price.
export function cardFeeNotice(quote) {
  const fee = quote?.cardFee
  if (!fee || !fee.requested || fee.applied) return ''
  return 'The card processing fee is not included in this total. It is added when you pay by card.'
}
