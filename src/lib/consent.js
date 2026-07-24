export const consentStorageKey = 'nga.cookieConsent'

export const consentChoices = {
  accepted: 'accepted',
  rejected: 'rejected',
  analyticsOnly: 'analytics_only',
  marketingOnly: 'marketing_only',
}

const consentRequiredCountries = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
  'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL',
  'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'GB', 'CH',
])

export function normalizeConsentChoice(value) {
  return Object.values(consentChoices).includes(value) ? value : ''
}

export function isConsentRequiredCountry(country) {
  return consentRequiredCountries.has(String(country || '').trim().toUpperCase())
}

export function consentDefaults({ country = '', choice = '' } = {}) {
  const explicitChoice = normalizeConsentChoice(choice)
  const defaultGranted = !isConsentRequiredCountry(country)
  const analyticsGranted = explicitChoice
    ? explicitChoice === consentChoices.accepted || explicitChoice === consentChoices.analyticsOnly
    : defaultGranted
  const marketingGranted = explicitChoice
    ? explicitChoice === consentChoices.accepted || explicitChoice === consentChoices.marketingOnly
    : defaultGranted
  return {
    analytics_storage: analyticsGranted ? 'granted' : 'denied',
    ad_storage: marketingGranted ? 'granted' : 'denied',
    ad_user_data: marketingGranted ? 'granted' : 'denied',
    ad_personalization: marketingGranted ? 'granted' : 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
  }
}

export function consentChoiceFromPreferences({ analytics = true, marketing = true } = {}) {
  if (analytics && marketing) return consentChoices.accepted
  if (!analytics && !marketing) return consentChoices.rejected
  return analytics ? consentChoices.analyticsOnly : consentChoices.marketingOnly
}

export function effectiveConsentLabel({ country = '', choice = '' } = {}) {
  const explicitChoice = normalizeConsentChoice(choice)
  if (explicitChoice === consentChoices.accepted) return 'accepted'
  if (explicitChoice === consentChoices.rejected) return 'rejected'
  if (explicitChoice === consentChoices.analyticsOnly) return 'analytics only'
  if (explicitChoice === consentChoices.marketingOnly) return 'marketing only'
  const defaults = consentDefaults({ country })
  return defaults.analytics_storage === 'granted' && defaults.ad_storage === 'granted'
    ? 'accepted by default'
    : 'not set — optional cookies disabled'
}
