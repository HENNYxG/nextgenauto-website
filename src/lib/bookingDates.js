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

// The soonest pickup a guest may select at all. Next-day stays selectable so
// last-minute rentals remain possible — they just get flagged for confirmation.
export function earliestPickupDate(today) {
  return addIsoDays(today || localTodayIso(), 1)
}

// What the date fields are pre-filled with. Two days out is the lead time the
// team can service comfortably, so it is the default rather than the minimum.
export function defaultPickupDate(today) {
  return addIsoDays(today || localTodayIso(), 2)
}

// True when the guest has picked a date sooner than that comfortable lead time.
// Anything earlier than the default needs a human to confirm availability.
export function isShortLeadPickup(pickupDate, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(pickupDate || ''))) return false
  return pickupDate < defaultPickupDate(today)
}

export function minimumReturnDate(pickup) {
  return addIsoDays(pickup, 2)
}

export function defaultReturnDate(pickup) {
  return addIsoDays(pickup, 3)
}

export function normalizeRentalDates({ pickup, ret, today }) {
  const earliestPickup = earliestPickupDate(today)
  // No date supplied yet: start from the comfortable two-day lead. A date that
  // was supplied but is too soon gets clamped to the minimum rather than the
  // default, so an explicit next-day request survives.
  const nextPickup = !pickup
    ? defaultPickupDate(today)
    : pickup < earliestPickup ? earliestPickup : pickup
  const earliestReturn = minimumReturnDate(nextPickup)
  return {
    pickup: nextPickup,
    ret: !ret || ret < earliestReturn ? defaultReturnDate(nextPickup) : ret,
  }
}

export function pickupLeadTimeHours(pickupDate, pickupTime = '08:00', now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(pickupDate || ''))) return Number.POSITIVE_INFINITY
  if (!/^\d{2}:\d{2}$/.test(String(pickupTime || ''))) return Number.POSITIVE_INFINITY
  const pickupTimestamp = Date.parse(`${pickupDate}T${pickupTime}:00-04:00`)
  const nowTimestamp = new Date(now).getTime()
  if (!Number.isFinite(pickupTimestamp) || !Number.isFinite(nowTimestamp)) return Number.POSITIVE_INFINITY
  return (pickupTimestamp - nowTimestamp) / (60 * 60 * 1000)
}

export function isLastMinutePickup(pickupDate, pickupTime = '08:00', hours = 16, now = new Date()) {
  const leadTime = pickupLeadTimeHours(pickupDate, pickupTime, now)
  return leadTime >= 0 && leadTime <= hours
}
