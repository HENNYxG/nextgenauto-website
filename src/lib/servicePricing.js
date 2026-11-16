export const defaultServiceSettings = {
  hotelDeliveryFee: 15,
  hotelDeliveryIncluded: true,
  hotelCollectionFee: 15,
  hotelCollectionIncluded: false,
  hotelServiceSeasons: [],
}

const validAmount = (value) => (typeof value === 'number' || typeof value === 'string')
  && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
const money = value => Math.round(Number(value) * 100) / 100
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(`${value}T00:00:00Z`))
  && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
const invalid = message => Object.assign(new Error(message), { statusCode: 400 })
const standardEntries = () => Object.entries(defaultServiceSettings).filter(([key]) => key !== 'hotelServiceSeasons')

export function validateHotelServiceSeasons(seasons) {
  if (!Array.isArray(seasons) || seasons.length > 100) throw invalid('High-season ranges must be a list of at most 100 ranges.')
  for (const [index, season] of seasons.entries()) {
    if (!season || !validDate(season.startDate) || !validDate(season.endDate) || season.startDate > season.endDate) {
      throw invalid(`High-season range ${index + 1}: choose valid start/end dates, with the end on or after the start.`)
    }
    if (!validAmount(season.deliveryFee) || !validAmount(season.collectionFee)) {
      throw invalid(`High-season range ${index + 1}: enter non-negative delivery and collection prices.`)
    }
    if (season.enabled !== undefined && typeof season.enabled !== 'boolean') throw invalid('High-season enabled must be a valid switch.')
  }
  const enabled = seasons.filter(season => season.enabled !== false).slice().sort((a, b) => a.startDate.localeCompare(b.startDate))
  for (let i = 1; i < enabled.length; i += 1) {
    if (enabled[i].startDate <= enabled[i - 1].endDate) throw invalid('Enabled high-season ranges cannot overlap. Both start and end dates are included.')
  }
}

function normalizeSeasons(value) {
  // Legacy settings have no ranges. Invalid stored config never creates an accidental fee.
  if (!Array.isArray(value)) return []
  try { validateHotelServiceSeasons(value) } catch { return [] }
  return value.map(season => ({
    id: String(season.id || `${season.startDate}:${season.endDate}`).slice(0, 100),
    startDate: season.startDate, endDate: season.endDate,
    deliveryFee: money(season.deliveryFee), collectionFee: money(season.collectionFee),
    enabled: season.enabled !== false,
  }))
}

export function normalizeServiceSettings(settings = {}) {
  return {
    ...Object.fromEntries(standardEntries().map(([key, fallback]) => [key,
      typeof fallback === 'boolean'
        ? typeof settings[key] === 'boolean' ? settings[key] : fallback
        : validAmount(settings[key]) ? money(settings[key]) : fallback,
    ])),
    hotelServiceSeasons: normalizeSeasons(settings.hotelServiceSeasons),
  }
}

export function validateServiceSettingsPatch(patch = {}) {
  for (const [key, fallback] of standardEntries()) {
    if (!Object.hasOwn(patch.settings || {}, key)) continue
    const value = patch.settings[key]
    if (typeof fallback === 'boolean' ? typeof value !== 'boolean' : !validAmount(value)) {
      throw invalid(`Invalid ${key}: enter a non-negative price or a valid included switch.`)
    }
  }
  if (Object.hasOwn(patch.settings || {}, 'hotelServiceSeasons')) validateHotelServiceSeasons(patch.settings.hotelServiceSeasons)
}

export function hotelServiceCharge(location, leg, settings = {}, serviceDate = '') {
  const config = normalizeServiceSettings(settings)
  const delivery = leg === 'pickup' && location === 'Hotel/Airbnb Drop Off'
  const collection = leg === 'return' && /^hotel\/airbnb pick[- ]?up$/i.test(String(location || ''))
  if (!delivery && !collection) return 0
  const season = validDate(serviceDate) && config.hotelServiceSeasons.find(range => range.enabled && serviceDate >= range.startDate && serviceDate <= range.endDate)
  if (season) return delivery ? season.deliveryFee : season.collectionFee
  return delivery
    ? config.hotelDeliveryIncluded ? 0 : config.hotelDeliveryFee
    : config.hotelCollectionIncluded ? 0 : config.hotelCollectionFee
}
