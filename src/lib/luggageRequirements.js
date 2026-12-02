export const hasLuggageCount = (value) => value !== null && value !== undefined && String(value).trim() !== ''
export function luggageCountError(trip = {}) {
  if (!hasLuggageCount(trip.luggageCount)) return ''
  const value = trip.luggageCount
  return !['string', 'number'].includes(typeof value) || !Number.isInteger(Number(value)) || Number(value) < 0 ? 'Number of luggage items must be 0 or more.' : ''
}
