import { validSoldOutDate } from './availability.js'

export function availabilityWhatsappMessage(car, pickup, ret, locale = 'en') {
  const language = ['es', 'nl'].includes(locale) ? locale : 'en'
  const vehicleName = String(car?.name || car?.category || 'a rental car')
  const name = /^compact$/i.test(vehicleName.trim())
    ? { en: 'a compact car', es: 'un auto compacto', nl: 'een compacte auto' }[language]
    : vehicleName
  const format = value => new Intl.DateTimeFormat({ en: 'en-US', es: 'es', nl: 'nl-NL' }[language], { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Aruba' }).format(new Date(`${value}T12:00:00Z`))
  const hasDates = validSoldOutDate(pickup) && validSoldOutDate(ret)
  if (language === 'es') return `Hola Next Gen Auto, ¿podrían consultar la disponibilidad o alternativas para ${name}?${hasDates ? `\nRecogida: ${format(pickup)}\nDevolución: ${format(ret)}` : ''}`
  if (language === 'nl') return `Hallo Next Gen Auto, kunnen jullie de beschikbaarheid of alternatieven voor ${name} bekijken?${hasDates ? `\nOphalen: ${format(pickup)}\nInleveren: ${format(ret)}` : ''}`
  return `Hi Next Gen Auto, could you check availability or alternatives for ${name}?${hasDates ? `\nPickup: ${format(pickup)}\nReturn: ${format(ret)}` : ''}`
}
