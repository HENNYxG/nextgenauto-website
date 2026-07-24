function parseIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) return null
  return date
}

function toIsoDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function localTodayIso() {
  return toIsoDate(new Date())
}

export function addIsoDays(value, days) {
  const date = parseIsoDate(value)
  if (!date) return ''
  date.setDate(date.getDate() + Number(days || 0))
  return toIsoDate(date)
}

export function earliestPickupDate(today) {
  return addIsoDays(today || localTodayIso(), 2)
}

export function minimumReturnDate(pickup) {
  return addIsoDays(pickup, 2)
}

export function defaultReturnDate(pickup) {
  return addIsoDays(pickup, 3)
}

export function normalizeRentalDates({ pickup, ret, today }) {
  const earliestPickup = earliestPickupDate(today)
  const nextPickup = !pickup || pickup < earliestPickup ? earliestPickup : pickup
  const earliestReturn = minimumReturnDate(nextPickup)
  return {
    pickup: nextPickup,
    ret: !ret || ret < earliestReturn ? defaultReturnDate(nextPickup) : ret,
  }
}
