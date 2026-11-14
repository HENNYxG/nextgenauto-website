export function isDeletedBooking(booking) {
  return Boolean(booking?.deletedAt)
}

export function partitionBookings(bookings = []) {
  return {
    bookings: bookings.filter((booking) => !isDeletedBooking(booking)),
    deletedBookings: bookings.filter(isDeletedBooking),
  }
}
