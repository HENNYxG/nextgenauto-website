export function getAdminBookingStatusPresentation(booking = {}) {
  const confirmedInRc = booking.status === 'confirmed' && Boolean(booking.addedToRc)

  return {
    visualStatus: confirmedInRc ? 'confirmed-in-rc' : booking.status,
    label: confirmedInRc ? 'Confirmed · In RC' : null,
  }
}
