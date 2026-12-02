export const AIRPORT_SHUTTLE_PICKUP = 'Aruba Airport (AUA) (Shuttle)'
export const FLIGHT_NOT_BOOKED_LABEL = 'Flight not booked — details pending'
export const FLIGHT_FOLLOWUP_MESSAGE = "Please send us your airline and flight number by WhatsApp or email once you have booked, so we can coordinate your airport pickup."
export const deferredFlightNotice = {
  label: 'Flight details pending',
  message: 'Please send us your flight number by WhatsApp or email before pickup so we can coordinate your shuttle.',
}
const unbookedFlightNotice = { label: FLIGHT_NOT_BOOKED_LABEL, message: FLIGHT_FOLLOWUP_MESSAGE }

export function flightDetailsNotice(booking) {
  if (booking?.flightDetailsLater) return deferredFlightNotice
  return booking?.flightNotBooked ? unbookedFlightNotice : null
}
