import { isDeletedBooking } from '../src/lib/bookingDeletion.js'

const availabilityBlockingStatuses = new Set(['pending', 'confirmed', 'active'])

export function toCustomerBooking(booking) {
  if (!booking?.referral) return booking
  const { partnerName, code, discountAmount } = booking.referral
  return { ...booking, referral: { partnerName, code, discountAmount } }
}

export function isAvailabilityBlockingBooking(booking) {
  return !isDeletedBooking(booking) && availabilityBlockingStatuses.has(booking?.status)
}

export function toAvailabilityBooking(booking) {
  return {
    carId: booking.carId,
    pickupDate: booking.pickupDate,
    pickupTime: booking.pickupTime || null,
    returnDate: booking.returnDate,
    returnTime: booking.returnTime || null,
    status: booking.status,
  }
}

export function toAvailabilityBookings(bookings = []) {
  return bookings.filter(isAvailabilityBlockingBooking).map(toAvailabilityBooking)
}
