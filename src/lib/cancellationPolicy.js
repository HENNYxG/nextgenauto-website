// Dec 15 2026 (Mina): free cancellation until 7 days before pickup. A booking
// made within 7 days of pickup has no free cancellation, and the customer must
// tick the policy box before sending.
export const cancellationPolicyVersion = '2026-12-15'
export const freeCancellationDays = 7
const sevenDayDayRateSummary = 'Free cancellation until 7 days before pickup. After that, or if you book within 7 days of pickup, the fee is one day’s rental.'
export const cancellationPolicySummary = 'Free cancellation until 7 days before pickup. After that, or if you book within 7 days of pickup, the fee is one day’s rental (US$150 for pickups December 15 to January 31).'
const fortyEightHourSummary = 'Cancel for free up to 48 hours before pickup. After that, the fee is one day’s rental.'
const previousPolicySummary = 'Bookings made more than 7 days before pickup: free cancellation at least 72 hours before pickup. Bookings made more than 72 hours and up to 7 days before pickup: free cancellation at least 48 hours before pickup. Bookings made within 72 hours of pickup, and cancellations after the applicable deadline: one day’s rental plus tax.'

export function customerPolicyText(policies, localizedSummary = cancellationPolicySummary) {
  return String(policies || '')
    .replace(/ *If already paid, the remaining amount is refunded\./g, '')
    .replace(previousPolicySummary, cancellationPolicySummary)
    .replace(fortyEightHourSummary, cancellationPolicySummary)
    .replace(sevenDayDayRateSummary, cancellationPolicySummary)
    .replace('Free cancellation up to 48 hours before pickup. After that, the fee is one day’s rental.', cancellationPolicySummary)
    .replace('Free cancellation up to 48 hours before pickup.', cancellationPolicySummary)
    .replace(cancellationPolicySummary, localizedSummary)
}

export function cancellationTerms({ pickupDate, pickupTime = '08:00', bookedAt = new Date() } = {}) {
  const pickupAt = Date.parse(`${pickupDate}T${pickupTime}:00-04:00`)
  const bookingAt = new Date(bookedAt).getTime()
  if (!Number.isFinite(pickupAt) || !Number.isFinite(bookingAt)) return null
  const leadHours = (pickupAt - bookingAt) / 3600000
  const windowHours = freeCancellationDays * 24
  const cutoffHours = leadHours >= windowHours ? windowHours : null
  return {
    version: cancellationPolicyVersion,
    bookedAt: new Date(bookingAt).toISOString(),
    cutoffHours,
    freeCancellationUntil: cutoffHours === null ? null : new Date(pickupAt - cutoffHours * 3600000).toISOString(),
    lateCancellationCharge: isHolidayPickup(pickupDate) ? 'holiday-flat-usd-150' : 'pickup-day-vehicle-rate-before-referral-discounts-plus-tax',
  }
}

// High season: pickups from December 15 through January 31 (any year). Same
// 7-day free window, but the fee is a flat US$150 instead of one day's rental
// (Mina, Dec 15 2026).
export const holidayCancellationFee = 150
export function isHolidayPickup(pickupDate) {
  const monthDay = String(pickupDate || '').slice(5, 10)
  return /^\d{2}-\d{2}$/.test(monthDay) && (monthDay >= '12-15' || monthDay <= '01-31')
}

// A booking made within 7 days of pickup has no free cancellation (in high
// season the fee is US$150). Every customer ticks the policy box (Mina, Dec 26
// 2026); this decides which wording the box shows.
export function isLastMinuteBooking({ pickupDate, pickupTime, bookedAt = new Date() } = {}) {
  const terms = cancellationTerms({ pickupDate, pickupTime: pickupTime || '08:00', bookedAt })
  return !!terms && terms.cutoffHours === null
}
