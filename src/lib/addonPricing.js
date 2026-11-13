export const AFTER_HOURS_ADDON_ID = 'after-hours'

export function isAfterHoursAddon(addon) {
  return addon?.id === AFTER_HOURS_ADDON_ID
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
