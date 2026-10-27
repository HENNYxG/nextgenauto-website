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

const arubaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Aruba',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function arubaTodayIso(now = new Date()) {
  const parts = Object.fromEntries(arubaDateFormatter.formatToParts(now).map((part) => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function addIsoDays(value, days) {
  const date = parseIsoDate(value)
  if (!date) return ''
  date.setDate(date.getDate() + Number(days || 0))
  return toIsoDate(date)
}

export function pickupInstructionsSendAt(pickupDate) {
  const reminderDate = addIsoDays(pickupDate, -2)
  if (!reminderDate) return ''
  return new Date(`${reminderDate}T08:00:00-04:00`).toISOString()
}

// The soonest pickup a guest may select at all. Same-day stays selectable so
// last-minute rentals remain possible — pickup time rounds up to the next half-hour.
export function earliestPickupDate(today) {
  return today || arubaTodayIso()
}

// What the date fields are pre-filled with. Two days out is the lead time the
// team can service comfortably, so it is the default rather than the minimum.
export function defaultPickupDate(today) {
  return addIsoDays(today || arubaTodayIso(), 2)
}

// True when the guest has picked a date sooner than that comfortable lead time.
// Anything earlier than the default needs a human to confirm availability.
export function isShortLeadPickup(pickupDate, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(pickupDate || ''))) return false
  return pickupDate < defaultPickupDate(today)
}

export function minimumReturnDate(pickup) {
  return addIsoDays(pickup, 1)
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

export function hasMinimumPickupLeadTime(pickupDate, pickupTime, now = new Date()) {
  const halfHourMs = 30 * 60 * 1000
  const earliestTimestamp = Math.ceil(new Date(now).getTime() / halfHourMs) * halfHourMs
  const pickupTimestamp = Date.parse(`${pickupDate}T${pickupTime}:00-04:00`)
  return Number.isFinite(pickupTimestamp) && pickupTimestamp >= earliestTimestamp
}

export function isLastMinutePickup(pickupDate, pickupTime = '08:00', hours = 16, now = new Date()) {
  const leadTime = pickupLeadTimeHours(pickupDate, pickupTime, now)
  return leadTime >= 0 && leadTime <= hours
}

export const flightArrivalTimeOptions = Array.from({ length: 61 }, (_, index) => {
  const minutes = (7 * 60) + (index * 15)
  const hour = Math.floor(minutes / 60)
  const minute = minutes % 60
  const hour12 = hour % 12 || 12
  const suffix = hour < 12 ? 'AM' : 'PM'
  return {
    value: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    label: `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`,
  }
})
