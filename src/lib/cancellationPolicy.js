export const cancellationPolicyVersion = '2026-11-15'
export const cancellationPolicySummary = 'Bookings made more than 7 days before pickup: free cancellation at least 72 hours before pickup. Bookings made more than 72 hours and up to 7 days before pickup: free cancellation at least 48 hours before pickup. Bookings made within 72 hours of pickup, and cancellations after the applicable deadline: one pickup-day vehicle rate before referral discounts plus applicable tax. If already paid, the remaining amount is refunded.'

export function cancellationTerms({ pickupDate, pickupTime = '08:00', bookedAt = new Date() } = {}) {
  const pickupAt = Date.parse(`${pickupDate}T${pickupTime}:00-04:00`)
  const bookingAt = new Date(bookedAt).getTime()
  if (!Number.isFinite(pickupAt) || !Number.isFinite(bookingAt)) return null
  const leadHours = (pickupAt - bookingAt) / 3600000
  const cutoffHours = leadHours > 168 ? 72 : leadHours > 72 ? 48 : null
  return {
    version: cancellationPolicyVersion,
    bookedAt: new Date(bookingAt).toISOString(),
    cutoffHours,
    freeCancellationUntil: cutoffHours === null ? null : new Date(pickupAt - cutoffHours * 3600000).toISOString(),
    lateCancellationCharge: 'pickup-day-vehicle-rate-before-referral-discounts-plus-tax',
  }
}
