export const defaultServiceSettings = {
  hotelDeliveryFee: 15,
  hotelDeliveryIncluded: true,
  hotelCollectionFee: 15,
  hotelCollectionIncluded: false,
}

const validAmount = (value) => (typeof value === 'number' || typeof value === 'string')
  && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0

export function normalizeServiceSettings(settings = {}) {
  return Object.fromEntries(Object.entries(defaultServiceSettings).map(([key, fallback]) => [key,
    typeof fallback === 'boolean'
      ? typeof settings[key] === 'boolean' ? settings[key] : fallback
      : validAmount(settings[key]) ? Math.round(Number(settings[key]) * 100) / 100 : fallback,
  ]))
}

export function validateServiceSettingsPatch(patch = {}) {
  for (const [key, fallback] of Object.entries(defaultServiceSettings)) {
    if (!Object.hasOwn(patch.settings || {}, key)) continue
    const value = patch.settings[key]
    if (typeof fallback === 'boolean' ? typeof value !== 'boolean' : !validAmount(value)) {
      throw Object.assign(new Error(`Invalid ${key}: enter a non-negative price or a valid included switch.`), { statusCode: 400 })
    }
  }
}

export function hotelServiceCharge(location, leg, settings = {}) {
  const config = normalizeServiceSettings(settings)
  if (leg === 'pickup' && location === 'Hotel/Airbnb Drop Off') return config.hotelDeliveryIncluded ? 0 : config.hotelDeliveryFee
  if (leg === 'return' && /^hotel\/airbnb pick[- ]?up$/i.test(String(location || ''))) return config.hotelCollectionIncluded ? 0 : config.hotelCollectionFee
  return 0
}
