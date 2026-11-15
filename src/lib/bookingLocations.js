export const OFFICE_RETURN = 'Return at our office'
export const CRUISE_TERMINAL = 'Cruise ship terminal'
export const pickupLocationOptions = [
  'Aruba Airport (AUA) (Shuttle)',
  CRUISE_TERMINAL,
  'Hotel/Airbnb Drop Off',
  'Hotel/Airbnb (Pick-Up → Office)',
  'NextGen Rental Office Walk-In',
]
export const dropoffLocationOptions = [
  'Office → Airport Shuttle',
  OFFICE_RETURN,
  CRUISE_TERMINAL,
  'Office → Hotel/Airbnb Shuttle',
  'Hotel/Airbnb Pick-up',
]
export const hasCruiseTerminal = (trip = {}) => trip.pickupLocation === CRUISE_TERMINAL || trip.returnLocation === CRUISE_TERMINAL
