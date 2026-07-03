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
