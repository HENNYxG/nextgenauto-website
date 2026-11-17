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

export function selectionContains(selection, carId, date) {
  return (selection[carId] || []).some(range => range.startDate <= date && date <= range.endDate)
}

export function updateAvailabilitySelection(selection, carIds, startDate, endDate, selected = true) {
  const next = { ...selection }
  for (const id of carIds) {
    const ranges = editSoldOutRanges(next[id] || [], startDate, endDate, selected)
    if (ranges.length) next[id] = ranges
    else delete next[id]
  }
  return next
}

// Build the complete patch before saving, so one invalid vehicle cannot cause a partial edit.
export function applyAvailabilitySelection(cars, selection, soldOut) {
  for (const id of Object.keys(selection)) {
    const car = cars.find(item => item.id === id)
    if (!car || car.status !== 'active' || car.soldOut) throw new Error('Selection contains a vehicle that is disabled or sold out until further notice. Clear the selection and try again.')
    validateSoldOutRanges(selection[id])
  }
  return cars.map(car => {
    if (!selection[car.id]?.length) return car
    let ranges = car.soldOutRanges || []
    for (const range of selection[car.id]) ranges = editSoldOutRanges(ranges, range.startDate, range.endDate, soldOut)
    return { ...car, soldOutRanges: ranges }
  })
}
