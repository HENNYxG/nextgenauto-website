function parseDate(value) {
  if (!value) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function overlaps(start, end, otherStart, otherEnd) {
  const startDate = parseDate(start)
  const endDate = parseDate(end)
  const otherStartDate = parseDate(otherStart)
  const otherEndDate = parseDate(otherEnd)
  if (!startDate || !endDate || !otherStartDate || !otherEndDate) return false
  return startDate < otherEndDate && otherStartDate < endDate
}

export function isCarAvailable(carId, pickup, ret, _bookings = [], blocks = []) {
  if (!pickup || !ret) return true
  return !blocks.some(
    (block) => block.carId === carId && overlaps(pickup, ret, block.startDate, block.endDate),
  )
}
