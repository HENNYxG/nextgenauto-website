import { parsePhoneNumberFromString } from 'libphonenumber-js/max'

// National prefixes are part of the numbering plan. For example, NL drops
// the domestic zero and Italy keeps it. Use the parser's number for both.
export function parseCustomerPhone(input, country) {
  if (typeof input !== 'string' || input.length > 64) return null
  const compact = input.replace(/[\s()./-]/g, '').replace(/^00/, '+')
  const international = compact.startsWith('+')
  if (!/^\+?\d+$/.test(compact) || (!country && !international)) return null
  const parsed = parsePhoneNumberFromString(compact, {
    defaultCountry: international ? undefined : country,
    extract: false,
  })
  if (!parsed?.isValid() || !/^\+[1-9]\d{7,14}$/.test(parsed.number)) return null
  if (international ? parsed.number !== compact : parsed.country !== country) return null
  return parsed
}

// Paste, typing and autofill follow the same path. Split an international
// entry only if the resulting fields still resolve to exactly that number.
export function phoneDraft(value) {
  const parsed = parseCustomerPhone(value)
  if (parsed?.country && parseCustomerPhone(parsed.nationalNumber, parsed.country)?.number === parsed.number) {
    return { country: parsed.country, value: parsed.nationalNumber }
  }
  return { value }
}
