// The public pages are rebuilt from scratch when the language changes (the page
// shell is keyed by language, because translations are written into the DOM).
// Anything typed into the booking form would be lost with it, so the form
// leaves a copy here and the rebuilt form picks it up. The copy lives in
// memory only: nothing the customer typed is written to the browser's storage.
const kept = new Map()

export function keepForLanguageSwitch(key, locale, value) {
  kept.set(key, { locale, value })
}

// Only a copy left by the same form in another language counts. Opening the
// page again in the same language starts fresh, as it always did.
export function takeAfterLanguageSwitch(key, locale) {
  const entry = kept.get(key)
  return entry && entry.locale !== locale ? entry.value : null
}

export function forgetKept(key) {
  kept.delete(key)
}

export const languageNames = { en: 'English', es: 'Spanish', nl: 'Dutch' }

// The preferred language follows the page until the customer picks another one.
export function carriedPreferredLanguage(chosen, fromLocale, toLocale) {
  return chosen === languageNames[fromLocale] ? languageNames[toLocale] : chosen
}
