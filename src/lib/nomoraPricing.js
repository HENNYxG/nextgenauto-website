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

// One request id per distinct booking, kept across retries so a repeated send
// reaches Nomora under the same Idempotency-Key and cannot book twice.
export function bookingRequestId(saved, signature, generate) {
  if (saved && saved.signature === signature && saved.id) return saved
  return { signature, id: generate() }
}

// A line the customer reads under the total when a card fee is asked for but
// not part of the online price.
export function cardFeeNotice(quote) {
  const fee = quote?.cardFee
  if (!fee || !fee.requested || fee.applied) return ''
  return 'The card processing fee is not included in this total. It is added when you pay by card.'
}
