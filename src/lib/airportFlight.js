import { arubaTodayIso } from './bookingDates.js'

export const AIRPORT_SHUTTLE_PICKUP = 'Aruba Airport (AUA) (Shuttle)'
export const FLIGHT_NOT_BOOKED_LABEL = 'Flight not booked — details pending'
export const FLIGHT_FOLLOWUP_MESSAGE = "Please send us your airline and flight number by WhatsApp or email once you have booked, so we can coordinate your airport pickup."
export const FLIGHT_NUMBER_REQUIRED_MESSAGE = "Enter your flight number or select I haven't booked my flight yet."
export const AIRLINE_REQUIRED_MESSAGE = "Enter your airline or select I haven't booked my flight yet."

export function requiresAirportFlightDetails(trip = {}, now = new Date()) {
  if (trip.pickupLocation !== AIRPORT_SHUTTLE_PICKUP || trip.flightNotBooked === true) return false
  const date = String(trip.pickupDate || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const pickup = Date.parse(`${date}T00:00:00Z`)
  if (!Number.isFinite(pickup) || new Date(pickup).toISOString().slice(0, 10) !== date) return false
  const today = Date.parse(`${arubaTodayIso(now)}T00:00:00Z`)
  const daysAway = (pickup - today) / 86400000
  return daysAway >= 0 && daysAway < 10
}

export function airportFlightErrors(trip = {}, now = new Date()) {
  const errors = {}
  if (!requiresAirportFlightDetails(trip, now)) return errors
  if (!String(trip.flightNumber || '').trim()) errors.flightNumber = FLIGHT_NUMBER_REQUIRED_MESSAGE
  if (!String(trip.airline || '').trim()) errors.airline = AIRLINE_REQUIRED_MESSAGE
  return errors
}
