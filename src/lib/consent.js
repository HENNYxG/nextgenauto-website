export const consentStorageKey = 'nga.cookieConsent'

const consentRequiredCountries = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
  'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL',
  'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'GB', 'CH',
])

export function normalizeConsentChoice(value) {
  return value === 'accepted' || value === 'rejected' ? value : ''
}

export function isConsentRequiredCountry(country) {
  return consentRequiredCountries.has(String(country || '').trim().toUpperCase())
}

export function consentDefaults({ country = '', choice = '' } = {}) {
  const explicitChoice = normalizeConsentChoice(choice)
  const granted = explicitChoice
    ? explicitChoice === 'accepted'
    : !isConsentRequiredCountry(country)
  const optionalState = granted ? 'granted' : 'denied'
  return {
    analytics_storage: optionalState,
    ad_storage: optionalState,
    ad_user_data: optionalState,
    ad_personalization: optionalState,
    functionality_storage: 'granted',
    security_storage: 'granted',
  }
}
