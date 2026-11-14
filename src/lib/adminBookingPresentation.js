import { isDeletedBooking } from './bookingDeletion.js'

export function getAdminBookingStatusPresentation(booking = {}) {
  if (isDeletedBooking(booking)) return { visualStatus: 'deleted', label: 'Deleted' }
  const confirmedInRc = booking.status === 'confirmed' && Boolean(booking.addedToRc)

  return {
    visualStatus: confirmedInRc ? 'confirmed-in-rc' : booking.status,
    label: confirmedInRc ? 'Confirmed · In RC' : null,
  }
}
