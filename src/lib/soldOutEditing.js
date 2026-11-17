import { validSoldOutDate, validateSoldOutRanges } from './availability.js'
import { addIsoDays } from './bookingDates.js'

// Add unions overlapping/adjacent ranges; clearing subtracts only the selected dates.
export function editSoldOutRanges(ranges = [], startDate, endDate, soldOut) {
  validateSoldOutRanges(ranges)
  validateSoldOutRanges([{ startDate, endDate }])
  if (!soldOut) {
    const next = ranges.flatMap(range => {
      if (range.endDate < startDate || range.startDate > endDate) return [range]
      return [
        ...(range.startDate < startDate ? [{ ...range, endDate: addIsoDays(startDate, -1) }] : []),
        ...(range.endDate > endDate ? [{ ...range, id: `${range.id || 'range'}-after-${endDate}`, startDate: addIsoDays(endDate, 1) }] : []),
      ]
    })
    validateSoldOutRanges(next)
    return next
  }
  const sorted = [...ranges, { id: `sold-${startDate}-${endDate}`, startDate, endDate }].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const merged = []
  for (const range of sorted) {
    const last = merged.at(-1)
    if (last && range.startDate <= addIsoDays(last.endDate, 1)) last.endDate = last.endDate > range.endDate ? last.endDate : range.endDate
    else merged.push({ ...range })
  }
  validateSoldOutRanges(merged)
  return merged
}

export function availabilityMonthDays(anchor) {
  if (!validSoldOutDate(anchor)) return []
  const [year, month] = anchor.split('-').map(Number)
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Array.from({ length: count }, (_, day) => addIsoDays(first, day))
}
