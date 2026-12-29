export const OFFICE_RETURN = 'Return at our office'
export const CRUISE_TERMINAL = 'Cruise ship terminal'
export const pickupLocationOptions = [
  'Aruba Airport (AUA) (Shuttle)',
  'Hotel/Airbnb Drop Off',
  'Hotel/Airbnb (Pick-Up → Office)',
  'NextGen Rental Office Walk-In',
  CRUISE_TERMINAL,
]
export const dropoffLocationOptions = [
  'Office → Airport Shuttle',
  'Hotel/Airbnb Pick-up',
  'Office → Hotel/Airbnb Shuttle',
  OFFICE_RETURN,
  CRUISE_TERMINAL,
]
// Cruise passengers are on the island for one day: a car picked up at the
// terminal may come back the same day. Every other pickup is at least a day.
export const allowsSameDayReturn = (pickupLocation) => pickupLocation === CRUISE_TERMINAL
// The return location that follows from a new pickup location: a cruise
// passenger goes back to the ship. A return the customer picked is kept.
export function returnLocationFor(pickupLocation, returnLocation) {
  if (allowsSameDayReturn(pickupLocation)) return returnLocation === dropoffLocationOptions[0] ? CRUISE_TERMINAL : returnLocation
  return returnLocation === CRUISE_TERMINAL ? dropoffLocationOptions[0] : returnLocation
}
export const hasCruiseTerminal = (trip = {}) => trip.pickupLocation === CRUISE_TERMINAL || trip.returnLocation === CRUISE_TERMINAL

export function tripUsesPassengerShuttle(trip) {
  return trip.pickupLocation === 'Aruba Airport (AUA) (Shuttle)'
    || trip.pickupLocation === 'Hotel/Airbnb (Pick-Up → Office)'
    || trip.returnLocation === 'Office to Airport Shuttle'
    || trip.returnLocation === 'Office → Airport Shuttle'
    || trip.returnLocation === 'Office → Hotel/Airbnb Shuttle'
}
