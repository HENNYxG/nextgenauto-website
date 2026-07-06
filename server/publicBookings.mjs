const availabilityBlockingStatuses = new Set(['pending', 'confirmed', 'active'])

export function isAvailabilityBlockingBooking(booking) {
  return availabilityBlockingStatuses.has(booking?.status)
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
