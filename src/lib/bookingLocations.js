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
export const HOTEL_DELIVERY = 'Hotel/Airbnb Drop Off'
// The office opens at 8:00, so a car cannot be at a hotel or Airbnb by then.
export const EARLIEST_HOTEL_DELIVERY_TIME = '08:30'
export const HOTEL_DELIVERY_TOO_EARLY_MESSAGE = 'Hotel and Airbnb deliveries start at 8:30 AM. Please choose a later pickup time.'

// Times are "HH:MM", so they compare correctly as text.
export function isTooEarlyForHotelDelivery(pickupLocation, pickupTime) {
  return pickupLocation === HOTEL_DELIVERY && Boolean(pickupTime) && String(pickupTime) < EARLIEST_HOTEL_DELIVERY_TIME
}

export const hasCruiseTerminal = (trip = {}) => trip.pickupLocation === CRUISE_TERMINAL || trip.returnLocation === CRUISE_TERMINAL

export function tripUsesPassengerShuttle(trip) {
  return trip.pickupLocation === 'Aruba Airport (AUA) (Shuttle)'
    || trip.pickupLocation === 'Hotel/Airbnb (Pick-Up → Office)'
    || trip.returnLocation === 'Office to Airport Shuttle'
    || trip.returnLocation === 'Office → Airport Shuttle'
    || trip.returnLocation === 'Office → Hotel/Airbnb Shuttle'
}
