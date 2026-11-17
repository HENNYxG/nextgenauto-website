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

// Sold-out ranges include both endpoint dates, unlike half-open calendar blocks.
export function validSoldOutDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}

export function validateSoldOutRanges(ranges) {
  if (!Array.isArray(ranges) || ranges.length > 100) throw Object.assign(new Error('Use up to 100 sold-out date ranges.'), { statusCode: 400 })
  for (const range of ranges) {
    if (!range || !validSoldOutDate(range.startDate) || !validSoldOutDate(range.endDate) || range.startDate > range.endDate) {
      throw Object.assign(new Error('Complete each sold-out range with valid start and end dates.'), { statusCode: 400 })
    }
  }
}

export function validateSoldOutCarsPatch(patch) {
  if (!Array.isArray(patch.cars)) return
  for (const car of patch.cars) {
    if (car.soldOutRanges !== undefined) validateSoldOutRanges(car.soldOutRanges)
  }
}

export function isCarSoldOut(car, pickup, ret) {
  if (car?.soldOut) return true
  if (!validSoldOutDate(pickup) || !validSoldOutDate(ret) || pickup > ret) return false
  return (Array.isArray(car?.soldOutRanges) ? car.soldOutRanges : []).some(range =>
    validSoldOutDate(range?.startDate) && validSoldOutDate(range?.endDate)
    && range.startDate <= range.endDate && pickup <= range.endDate && range.startDate <= ret)
}
