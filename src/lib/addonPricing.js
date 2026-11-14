import { afterHoursSelectionCount } from './rentalPricing.js'

export const AFTER_HOURS_ADDON_ID = 'after-hours'

export function isAfterHoursAddon(addon) {
  return addon?.id === AFTER_HOURS_ADDON_ID
}

// Preserve the identity of the existing dashboard-created luggage item.
const legacyLuggageTransferId = 'a1788481865272'

export function isLuggageTransferAddon(addon) {
  return addon?.serviceType === 'luggage-transfer' || addon?.id === 'luggage-transfer' || addon?.id === legacyLuggageTransferId
}

export function normalizeLuggageTransferAddon(addon) {
  if (!isLuggageTransferAddon(addon)) return addon
  const migrating = addon.serviceType !== 'luggage-transfer'
  return {
    ...addon,
    serviceType: 'luggage-transfer',
    billingType: 'per-service',
    quantity: false,
    roundTripEnabled: addon.roundTripEnabled !== false,
    roundTripPrice: (typeof addon.roundTripPrice === 'number' || typeof addon.roundTripPrice === 'string') && Number.isFinite(Number(addon.roundTripPrice)) && addon.roundTripPrice !== null && String(addon.roundTripPrice ?? '').trim() !== '' && Number(addon.roundTripPrice) >= 0 ? roundMoney(Number(addon.roundTripPrice)) : 35,
    ...(migrating ? { name: 'Luggage Transfer', description: 'For luggage that will not fit comfortably in your rental car. Select transfer at pickup, at return, or both.', pricePerDay: 20 } : { pricePerDay: roundMoney(Number(addon.pricePerDay) || 0) }),
  }
}

export function luggageTransferBothWaysPrice(addon) {
  const regular = roundMoney(unitPrice(addon) * 2)
  if (addon.roundTripEnabled === false) return regular
  const value = addon.roundTripPrice
  const configured = (typeof value === 'number' || typeof value === 'string') && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? roundMoney(Number(value)) : 35
  // A round-trip offer can never cost more than two individual transfers.
  return Math.min(regular, configured)
}

export function buildLuggageTransferDetail(addon, trip = {}) {
  if (!addon) return null
  const directions = [trip.luggageTransferPickup === true && 'At pickup', trip.luggageTransferReturn === true && 'At return'].filter(Boolean)
  if (!directions.length) return null
  const price = unitPrice(addon)
  const regularTotal = roundMoney(price * directions.length)
  const total = directions.length === 2 ? luggageTransferBothWaysPrice(addon) : regularTotal
  const roundTrip = total < regularTotal
  return {
    id: addon.id,
    name: addon.name,
    label: roundTrip ? `Luggage transfer (At pickup + At return; round trip — $${total})` : `Luggage transfer (${directions.join(' + ')}; ${directions.length} × $${price})`,
    quantity: directions.length,
    billingType: roundTrip ? 'round-trip' : 'per-service',
    pricePerDay: price,
    total,
    ...(roundTrip ? { roundTripPrice: total, discount: roundMoney(regularTotal - total) } : {}),
    directions: { pickup: trip.luggageTransferPickup === true, return: trip.luggageTransferReturn === true },
  }
}

export function addonShowsQuantity(addon) {
  return !isAfterHoursAddon(addon) && addon?.quantity === true
}

export function addonQuantity(addon, requestedQuantity) {
  if (!addonShowsQuantity(addon)) return 1
  const quantity = Number(requestedQuantity)
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 1
}

function unitPrice(addon) {
  // The catalog stores the configured rate in pricePerDay for both billing types.
  const price = Number(addon.pricePerDay)
  return Number.isFinite(price) && price >= 0 ? price : 0
}

function roundMoney(amount) {
  return Math.round(amount * 100) / 100
}

export function addonPriceLabel(addon, requestedQuantity) {
  const price = unitPrice(addon)
  if (price === 0) return 'FREE'
  if (isAfterHoursAddon(addon)) return `$${price} each`
  if (isLuggageTransferAddon(addon)) return `$${price} each way`
  const amount = roundMoney(price * addonQuantity(addon, requestedQuantity))
  const formattedAmount = Number.isInteger(amount) ? amount : amount.toFixed(2)
  return addon.billingType === 'one-time' ? `$${formattedAmount} one-time` : `$${formattedAmount}/day`
}

export function buildAddonDetail(addon, days, { quantity: requestedQuantity, afterHoursQuantity = 0 } = {}) {
  if (!addon) return null
  const afterHours = isAfterHoursAddon(addon)
  const quantity = afterHours ? afterHoursQuantity : addonQuantity(addon, requestedQuantity)
  if (quantity === 0) return null

  const price = unitPrice(addon)
  const name = quantity > 1 ? `${addon.name} x${quantity}` : addon.name
  const daily = !afterHours && addon.billingType !== 'one-time'
  const billingType = afterHours ? 'per-service' : daily ? 'daily' : 'one-time'
  const billingLabel = daily ? `${days} day${days === 1 ? '' : 's'}` : 'one-time'
  return {
    id: addon.id,
    name: addon.name,
    label: afterHours ? `${addon.name} (${quantity} × $${price})` : `${name} (${billingLabel})`,
    quantity,
    billingType,
    ...(billingType === 'one-time' ? { price } : { pricePerDay: price }),
    total: roundMoney(price * quantity * (daily ? days : 1)),
  }
}

// Read legacy catalog rates only while upgrading settings. New quotes use the
// settings rate; the reserved ID survives solely as a stable snapshot line ID.
export function resolveAfterHoursFee(settings = {}, addons = []) {
  const valid = (value) => (typeof value === 'number' || typeof value === 'string')
    && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
  const legacyRate = addons.find(isAfterHoursAddon)?.pricePerDay
  const value = valid(settings?.afterHoursFee) ? settings.afterHoursFee : valid(legacyRate) ? legacyRate : 25
  return roundMoney(Number(value))
}

export function validateAfterHoursFeePatch(patch = {}) {
  if (!Object.hasOwn(patch.settings || {}, 'afterHoursFee')) return
  const value = patch.settings.afterHoursFee
  if (!(typeof value === 'number' || typeof value === 'string')
    || String(value).trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0) {
    throw Object.assign(new Error('After-hours fee must be a non-negative amount in USD.'), { statusCode: 400 })
  }
}

export function buildBookingAddonDetails({ addons = [], selectedAddonIds = [], addonQuantities = {}, trip = {}, settings = {}, days }) {
  const details = [...new Set(selectedAddonIds)].filter((id) => id !== AFTER_HOURS_ADDON_ID && !isLuggageTransferAddon(addons.find((addon) => addon.id === id))).map((id) => (
    buildAddonDetail(addons.find((addon) => addon.id === id), days, { quantity: addonQuantities[id] })
  )).filter(Boolean)
  const luggage = addons.find(isLuggageTransferAddon)
  const luggageDetail = buildLuggageTransferDetail(luggage, trip)
  if (luggageDetail) details.push(luggageDetail)
  const service = buildAddonDetail({
    id: AFTER_HOURS_ADDON_ID,
    name: 'After Hours Pickup/Dropoff',
    pricePerDay: resolveAfterHoursFee(settings, addons),
  }, days, { afterHoursQuantity: afterHoursSelectionCount(trip) })
  return service ? [service, ...details] : details
}

export function validateLuggageTransferPatch(patch = {}) {
  for (const addon of Array.isArray(patch.addons) ? patch.addons : []) {
    if (!isLuggageTransferAddon(addon)) continue
    for (const key of ['pricePerDay', 'roundTripPrice']) {
      if (key === 'roundTripPrice' && !Object.hasOwn(addon, key)) continue
      const value = addon[key]
      if (!(typeof value === 'number' || typeof value === 'string') || String(value).trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0) {
        throw Object.assign(new Error('Luggage transfer prices must be non-negative amounts in USD.'), { statusCode: 400 })
      }
    }
    if (Object.hasOwn(addon, 'roundTripEnabled') && typeof addon.roundTripEnabled !== 'boolean') {
      throw Object.assign(new Error('Luggage round-trip offer must be on or off.'), { statusCode: 400 })
    }
  }
}
