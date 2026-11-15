import { OFFICE_RETURN, CRUISE_TERMINAL } from './bookingLocations.js'
const noPassengerPickup = new Set(['Hotel/Airbnb Drop Off', 'NextGen Rental Office Walk-In', CRUISE_TERMINAL])
export const hasLuggageCount = (value) => value !== null && value !== undefined && String(value).trim() !== ''
export function luggageCountRequired(trip = {}) {
  if (trip.luggageTransferPickup === true || trip.luggageTransferReturn === true) return true
  // Delivery/collection moves the car only. Shuttle services still need capacity planning.
  return !(noPassengerPickup.has(trip.pickupLocation) && (trip.returnLocation === OFFICE_RETURN || trip.returnLocation === CRUISE_TERMINAL || /^hotel\/airbnb pick[- ]?up$/i.test(String(trip.returnLocation || ''))))
}
export function luggageCountError(trip = {}) {
  if (!hasLuggageCount(trip.luggageCount)) return luggageCountRequired(trip) ? 'Number of luggage items is required.' : ''
  const value = trip.luggageCount
  return !['string', 'number'].includes(typeof value) || !Number.isInteger(Number(value)) || Number(value) < 0 ? 'Number of luggage items must be 0 or more.' : ''
}
