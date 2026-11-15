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
export const hasCruiseTerminal = (trip = {}) => trip.pickupLocation === CRUISE_TERMINAL || trip.returnLocation === CRUISE_TERMINAL
