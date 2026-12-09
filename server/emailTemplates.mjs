import { CRUISE_TERMINAL } from '../src/lib/bookingLocations.js'
import { FLIGHT_NOT_BOOKED_LABEL, FLIGHT_FOLLOWUP_MESSAGE } from '../src/lib/airportFlight.js'
const defaultSettings = {
  companyName: 'Next Gen Car Rental Aruba',
  email: 'office@carsnextgen.com',
  phone: '+297 7428545',
  whatsapp: '+297 7428545',
  pickupPhone: '+297 5614064',
  address: 'Hooiberg 26C, Santa Cruz, Aruba',
}

const yellow = '#ffd21f'
const yellowSoft = '#fff3bd'
const ink = '#15181d'
const text = '#343a46'
const muted = '#667085'
const line = '#d9dee7'
const lineSoft = '#edf0f4'
const definitionMode = Symbol('resend-template-definition')
const detailChunkCount = 32
const detailChunkSize = 1900
const detailTokens = () => Array.from({ length: detailChunkCount }, (_, i) => `{{{BOOKING_DETAILS_${i + 1}}}}`).join('')

// Resend's visual editor wraps variables in markup. Never place a boundary
// inside an HTML tag, an escaped entity or a Unicode surrogate pair.
export function splitHostedHtml(value, count = detailChunkCount) {
  const chunks = ['']
  for (const token of String(value).match(/<!--[\s\S]*?-->|<[^>]*>|&(?:#[0-9]+|#x[0-9a-f]+|[a-z]+);|[\s\S]/giu) || []) {
    if (token.length > detailChunkSize) throw new Error('An email HTML token exceeds the hosted template variable capacity.')
    if (chunks[chunks.length - 1].length + token.length > detailChunkSize) chunks.push('')
    chunks[chunks.length - 1] += token
  }
  if (chunks.length > count) throw new Error('Email content exceeds the hosted template capacity.')
  return Array.from({ length: count }, (_, i) => chunks[i] || '')
}

function colorLock(color) {
  return `color:${color} !important;-webkit-text-fill-color:${color} !important;`
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function normalizeSubject(value) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function compact(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function cleanText(value, { max = 180 } = {}) {
  const textValue = compact(String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' '))
  if (!max || textValue.length <= max) return textValue
  return `${textValue.slice(0, Math.max(0, max - 3)).trimEnd()}...`
}

function textLine(value) {
  return cleanText(value, { max: 1000 })
}

function formatCurrency(value) {
  const amount = Number(value ?? 0)
  if (!Number.isFinite(amount)) return '-'
  return `${amount < 0 ? '-' : ''}$${Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatRequestDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTime(value) {
  if (!value) return '-'
  const [hour, minute] = String(value).split(':').map(Number)
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return '-'
  const suffix = hour < 12 ? 'AM' : 'PM'
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${suffix}`
}

function reservationNumber(booking) {
  return String(booking.id || '').toUpperCase()
}

function bookingSettings(settings = {}) {
  return { ...defaultSettings, ...settings }
}

function isSpanish(booking) {
  return String(booking?.preferredLanguage || '').toLowerCase() === 'spanish'
}

function isDutch(booking) {
  return String(booking?.preferredLanguage || '').toLowerCase() === 'dutch'
}

function firstName(booking) {
  return compact(booking.customerFirstName || booking.customerName?.split(' ')[0] || '')
}

function lastName(booking) {
  if (booking.customerLastName) return compact(booking.customerLastName)
  const parts = compact(booking.customerName).split(' ').filter(Boolean)
  return parts.length > 1 ? parts.slice(1).join(' ') : ''
}

function selectedAddons(booking) {
  return Array.isArray(booking.addonDetails) ? booking.addonDetails : []
}

function sumSelectedAddons(booking) {
  if (Number.isFinite(Number(booking.addonTotalPrice))) return Number(booking.addonTotalPrice)
  return selectedAddons(booking).reduce((sum, addon) => sum + Number(addon.total || 0), 0)
}

function rentalDays(booking) {
  if (Number.isFinite(Number(booking.days)) && Number(booking.days) > 0) return Number(booking.days)
  const start = Date.parse(`${booking.pickupDate || ''}T00:00:00.000Z`)
  const end = Date.parse(`${booking.returnDate || ''}T00:00:00.000Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1
  return Math.max(1, Math.round((end - start) / 86400000))
}

function rentalDaysLabel(booking) {
  const days = rentalDays(booking)
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

function taxPercentLabel() {
  return '7%'
}

function vehicleName(booking) {
  return cleanText(booking.vehicleName || booking.carName || booking.vehicleCategory || 'Selected vehicle', { max: 120 })
}

function requestDate(booking) {
  return formatRequestDate(booking.createdAt || booking.updatedAt)
}

function flightNumberValue(booking) {
  if (booking.flightNotBooked) return FLIGHT_NOT_BOOKED_LABEL
  return cleanText(booking.flightNumber, { max: 40 }) || 'Not provided'
}

function airlineValue(booking) {
  return cleanText(booking.airline, { max: 80 }) || 'Not provided'
}

function flightArrivalDateValue(booking) {
  return booking.flightArrivalDate ? formatDate(booking.flightArrivalDate) : 'Not provided'
}

function flightArrivalTimeValue(booking) {
  return booking.flightArrivalTime ? formatTime(booking.flightArrivalTime) : 'Not provided'
}

function customerInfoRows(booking) {
  const rows = [
    ['First name', firstName(booking) || 'Not provided'],
    ['Last name', lastName(booking) || 'Not provided'],
    ['Email', cleanText(booking.customerEmail, { max: 254 }) || 'Not provided'],
    ['Phone', cleanText(booking.customerPhone || booking.customerWhatsapp, { max: 80 }) || 'Not provided'],
    ['Driver age', cleanText(booking.driverAge, { max: 20 }) || 'Not provided'],
    ...(booking.pickupLocation === CRUISE_TERMINAL ? [] : [
    ['Flight number', flightNumberValue(booking)],
    ['Airline', airlineValue(booking)],
    ['Arrival date', flightArrivalDateValue(booking)],
    ['Arrival time', flightArrivalTimeValue(booking)],
    ]),
  ]
  if (booking.flightNotBooked) rows.push(['Flight details follow-up', FLIGHT_FOLLOWUP_MESSAGE])
  if (booking.cruiseShipName) rows.push(['Cruise ship', cleanText(booking.cruiseShipName, { max: 120 })])
  if (booking.passengerCount !== undefined) rows.push(['Passengers', cleanText(booking.passengerCount, { max: 20 })])
  if (booking.luggageCount !== undefined) rows.push(['Luggage', cleanText(booking.luggageCount, { max: 20 })])
  if (booking.paymentMethod) rows.push(['Payment method', cleanText(booking.paymentMethod, { max: 30 })])
  if (booking.preferredLanguage) rows.push(['Preferred language', cleanText(booking.preferredLanguage, { max: 30 })])
  if (booking.pickupAccommodationName) rows.push(['Pickup Hotel/Airbnb name', cleanText(booking.pickupAccommodationName, { max: 180 })])
  if (booking.pickupAccommodationAddress) rows.push(['Pickup Hotel/Airbnb address', cleanText(booking.pickupAccommodationAddress, { max: 240 })])
  if (booking.returnAccommodationNotKnown) rows.push(['Return Hotel/Airbnb', 'Not decided yet — please send us your return accommodation details once known.'])
  if (booking.returnAccommodationName) rows.push(['Return Hotel/Airbnb name', cleanText(booking.returnAccommodationName, { max: 180 })])
  if (booking.returnAccommodationAddress) rows.push(['Return Hotel/Airbnb address', cleanText(booking.returnAccommodationAddress, { max: 240 })])
  if (booking.notes) rows.push(['Additional information', cleanText(booking.notes, { max: 1000 })])
  return rows
}

function vehicleUnitPrice(booking, vehicleTotal, days) {
  const explicit = Number(booking.vehiclePricePerDay || booking.carPricePerDay || booking.pricePerDay)
  if (Number.isFinite(explicit) && explicit > 0) return explicit
  if (days > 0 && Number.isFinite(vehicleTotal)) return vehicleTotal / days
  return null
}

function addonName(addon) {
  return cleanText(addon.label || addon.name || addon.id || 'Add-on', { max: 120 })
}

function addonPricingLabel(addon, days) {
  const name = addonName(addon)
  if (addon.billingType && addon.label) return `Add-on: ${name}`
  const total = Number(addon.total)
  const unit = Number(addon.pricePerDay || addon.price || addon.unitPrice)
  const quantity = Math.max(1, Number(addon.quantity || 1))
  const dayCount = Math.max(1, days)
  const isDaily = (!addon.billingType || addon.billingType === 'daily')
    && Number.isFinite(unit) && unit > 0 && Number.isFinite(total) && Math.abs((unit * dayCount * quantity) - total) < 0.01
  const quantityText = quantity > 1 ? ` x ${quantity}` : ''
  if (isDaily) return `Add-on: ${name} (${formatCurrency(unit)} x ${dayCount} ${dayCount === 1 ? 'day' : 'days'}${quantityText})`
  if (Number.isFinite(unit) && unit > 0 && quantity > 1) return `Add-on: ${name} (${formatCurrency(unit)} x ${quantity})`
  return `Add-on: ${name}`
}

function priceRows(booking) {
  if (Array.isArray(booking.pricingLineItems) && booking.pricingLineItems.length > 0) {
    const creditCardFeeLine = booking.pricingLineItems.find((item) => item.type === 'credit_card_fee')
    const days = rentalDays(booking)
    return [
      ['Rental days', `${days} ${days === 1 ? 'day' : 'days'}`],
      ...booking.pricingLineItems
        .filter((item) => item.type !== 'credit_card_fee')
        .map((item) => [cleanText(item.label, { max: 180 }), item.type === 'free_hours' ? 'FREE' : formatCurrency(item.total)]),
      ['Subtotal', formatCurrency(booking.subtotalPrice)],
      ...(Number(booking.estimatedTax) > 0
        ? [[`Estimated taxes (${taxPercentLabel()})`, formatCurrency(booking.estimatedTax)]]
        : []),
      ...(creditCardFeeLine || Number(booking.creditCardFee) > 0
        ? [['Credit card processing fee (3.5%)', formatCurrency(creditCardFeeLine?.total ?? booking.creditCardFee)]]
        : []),
    ]
  }
  const days = rentalDays(booking)
  const addonTotal = sumSelectedAddons(booking)
  const fallbackVehicleTotal = Number(booking.subtotalPrice || 0) - addonTotal
  const vehicleTotal = Number.isFinite(Number(booking.carTotal)) ? Number(booking.carTotal) : fallbackVehicleTotal
  const unitPrice = vehicleUnitPrice(booking, vehicleTotal, days)
  const rows = [
    ['Rental days', rentalDaysLabel(booking)],
    [`Vehicle rental${unitPrice ? ` (${formatCurrency(unitPrice)} x ${days} ${days === 1 ? 'day' : 'days'})` : ''}`, formatCurrency(vehicleTotal)],
  ]
  const addons = selectedAddons(booking)
  if (addons.length === 0) rows.push(['Add-ons', '$0'])
  else rows.push(...addons.map((addon) => [addonPricingLabel(addon, days), formatCurrency(addon.total)]))
  rows.push(['Subtotal', formatCurrency(booking.subtotalPrice)])
  if (Number(booking.estimatedTax) > 0) {
    rows.push([`Estimated taxes (${taxPercentLabel()})`, formatCurrency(booking.estimatedTax)])
  }
  if (Number(booking.creditCardFee) > 0) {
    rows.push(['Credit card processing fee (3.5%)', formatCurrency(booking.creditCardFee)])
  }
  return rows
}

function estimatedTotal(booking) {
  return formatCurrency(booking.totalPrice)
}

function tripText(booking, type) {
  if (type === 'pickup') return `${formatDate(booking.pickupDate)} at ${formatTime(booking.pickupTime)}`
  return `${formatDate(booking.returnDate)} at ${formatTime(booking.returnTime)}`
}

function tripLocation(booking, type) {
  if (type === 'pickup') return cleanText(booking.pickupLocation, { max: 180 }) || 'Not provided'
  return cleanText(booking.returnLocation || booking.pickupLocation, { max: 180 }) || 'Not provided'
}

function metaSection(booking) {
  return `
    <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#fbfcfe" style="margin:0 0 18px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#fbfcfe;">
      <tr>
        <td width="50%" valign="top" style="padding:14px;border-left:0;">
          <div class="muted-label" style="margin:0 0 5px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">Reservation</div>
          <div class="dark-text" style="color:${ink} !important;font-size:13px;font-weight:900;line-height:1.35;word-break:break-word;">${escapeHtml(`#${reservationNumber(booking)}`)}</div>
        </td>
        <td width="50%" valign="top" style="padding:14px;border-left:1px solid ${lineSoft};">
          <div class="muted-label" style="margin:0 0 5px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">Request date</div>
          <div class="dark-text" style="color:${ink} !important;font-size:13px;font-weight:900;line-height:1.35;word-break:break-word;">${escapeHtml(requestDate(booking))}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2" valign="top" style="padding:14px;border-top:1px solid ${lineSoft};">
          <div class="muted-label" style="margin:0 0 5px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">Vehicle type</div>
          <div class="dark-text" style="color:${ink} !important;font-size:13px;font-weight:900;line-height:1.35;word-break:break-word;">${escapeHtml(vehicleName(booking))}</div>
        </td>
      </tr>
    </table>`
}

function detailBlock(label, dateValue, locationLabel, locationValue, index) {
  return `
    <tr>
      <td valign="top" style="border-top:${index === 0 ? '0' : `1px solid ${lineSoft}`};padding:16px;color:${ink} !important;">
        <div class="dark-text" style="margin:0 0 8px;color:${ink} !important;font-size:15px;font-weight:900;line-height:1.35;">${escapeHtml(label)}</div>
        <div class="dark-text" style="font-size:18px;font-weight:900;line-height:1.3;color:${ink} !important;">${escapeHtml(dateValue)}</div>
        <div class="soft-panel" style="margin-top:10px;border:1px solid ${lineSoft};border-radius:10px;background:#f8fafc;padding:10px 11px;color:${text} !important;font-size:14px;font-weight:800;line-height:1.45;overflow-wrap:anywhere;word-break:break-word;">
          <span class="muted-label" style="display:block;margin-bottom:3px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;">${escapeHtml(locationLabel)}</span>
          <span class="dark-text" style="color:${text} !important;font-weight:850;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(locationValue)}</span>
        </div>
      </td>
    </tr>`
}

function sectionShell(title, bodyHtml) {
  return `
    <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="margin-top:16px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#ffffff;">
      <tr>
        <td class="section-head" bgcolor="#f8fafc" style="border-bottom:1px solid ${lineSoft};background:#f8fafc;padding:12px 15px;color:${ink} !important;font-size:14px;font-weight:900;line-height:1.35;">
          ${escapeHtml(title)}
        </td>
      </tr>
      <tr>
        <td>${bodyHtml}</td>
      </tr>
    </table>`
}

function tripSection(booking) {
  const legs = [
    ['Pickup', tripText(booking, 'pickup'), 'Pickup location', tripLocation(booking, 'pickup')],
    ['Return', tripText(booking, 'return'), 'Return location', tripLocation(booking, 'return')],
  ]
  const body = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      ${legs.map(([label, dateValue, locationLabel, locationValue], index) => detailBlock(label, dateValue, locationLabel, locationValue, index)).join('')}
    </table>`
  return sectionShell('Pickup and return', body)
}

function infoRowsSection(title, rows) {
  const body = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
      ${rows.map(([label, value], index) => `
        <tr>
          <td valign="top" width="34%" class="dark-text" style="border-top:${index === 0 ? '0' : `1px solid ${lineSoft}`};padding:12px 15px;color:${ink} !important;font-size:14px;font-weight:850;line-height:1.45;">${escapeHtml(label)}</td>
          <td valign="top" class="body-text" style="border-top:${index === 0 ? '0' : `1px solid ${lineSoft}`};padding:12px 15px;color:${text} !important;font-size:14px;line-height:1.45;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(value || '-')}</td>
        </tr>
      `).join('')}
    </table>`
  return sectionShell(title, body)
}

function pricingSection(booking) {
  const rows = priceRows(booking)
  return `
    <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="margin-top:16px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#ffffff;">
      <tr>
        <td class="section-head" bgcolor="#f8fafc" style="border-bottom:1px solid ${lineSoft};background:#f8fafc;padding:12px 15px;color:${ink} !important;font-size:14px;font-weight:900;line-height:1.35;">Pricing breakdown</td>
      </tr>
      ${rows.map(([label, value]) => `
        <tr>
          <td style="border-top:1px solid ${lineSoft};padding:11px 15px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
              <tr>
                <td class="muted-label" style="color:${muted} !important;font-size:14px;line-height:1.35;padding-right:14px;word-break:break-word;">${escapeHtml(label)}</td>
                <td class="dark-text price-value" width="118" align="right" style="width:118px;color:${ink} !important;font-size:14px;font-weight:850;line-height:1.35;white-space:nowrap;padding-right:8px;">${escapeHtml(value)}</td>
              </tr>
            </table>
          </td>
        </tr>
      `).join('')}
      <tr>
        <td class="total-row" style="border-top:3px solid ${yellow};background:#fffdf2;padding:16px 15px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              <td class="muted-label" style="color:${muted} !important;font-size:13px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;">Estimated total</td>
              <td class="dark-text" align="right" style="color:${ink} !important;font-size:24px;font-weight:900;line-height:1.2;padding-right:8px;">${escapeHtml(estimatedTotal(booking))}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`
}

function detailsSections(booking) {
  if (booking[definitionMode]) return detailTokens()
  return `${metaSection(booking)}${tripSection(booking)}${infoRowsSection('Customer information', customerInfoRows(booking))}${pricingSection(booking)}`
}

function statusCard({ tone = 'plain', marker = '', title, bodyHtml, importantHtml = '' }) {
  const styles = {
    received: {
      border: '#e5c13e',
      background: '#fff0a8',
      backgroundImage: 'radial-gradient(circle at 12% 14%, #ffe45c 0%, #fff0a8 34%, #fff3bd 66%, #ffef9d 100%)',
      color: ink,
    },
    plain: {
      border: line,
      background: '#ffffff',
      backgroundImage: 'none',
      color: ink,
    },
    green: {
      border: '#abefc6',
      background: '#f6fef9',
      backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #f6fef9 100%)',
      color: '#0f7a45',
      markBg: '#ecfdf3',
    },
    red: {
      border: '#fecdca',
      background: '#fff8f7',
      backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #fff8f7 100%)',
      color: '#b42318',
      markBg: '#fff1f0',
    },
  }
  const style = styles[tone] || styles.plain
  const hasMarker = marker !== ''
  const markerCell = hasMarker
    ? `<td valign="top" width="56" style="padding-right:16px;">
        <div class="status-mark" style="width:56px;height:56px;border-radius:56px;background:${style.markBg || '#fff8d5'};${colorLock(style.color)};font-size:22px;font-weight:900;line-height:56px;text-align:center;">${marker}</div>
      </td>`
    : ''
  const important = importantHtml
    ? `<tr><td colspan="${hasMarker ? '2' : '1'}" style="padding-top:16px;">${importantHtml}</td></tr>`
    : ''
  return `
    <table role="presentation" class="status-card ${tone === 'received' ? 'yellow-card' : ''}" width="100%" cellspacing="0" cellpadding="0" bgcolor="${style.background}" style="margin:0 0 22px;border:1px solid ${style.border};border-radius:16px;border-collapse:separate;background:${style.background};background-image:${style.backgroundImage};box-shadow:0 10px 24px rgba(16,24,40,.045);">
      <tr>
        <td class="${tone === 'received' ? 'yellow-card' : ''}" bgcolor="${style.background}" style="padding:18px;${colorLock(ink)}">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              ${markerCell}
              <td valign="top">
                <h2 class="dark-text status-title" style="margin:0;${colorLock(ink)};font-size:24px;font-weight:900;line-height:1.25;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(title)}</h2>
                <div class="body-text" style="margin:8px 0 0;${colorLock(tone === 'received' ? '#263242' : text)};font-size:14px;line-height:1.55;overflow-wrap:anywhere;word-break:break-word;">${bodyHtml}</div>
              </td>
            </tr>
            ${important}
          </table>
        </td>
      </tr>
    </table>`
}

function importantBox({ tone = 'green', text: value }) {
  const styles = {
    green: ['#ecfdf3', '#0f7a45', '#abefc6'],
    red: ['#fff1f0', '#b42318', '#fecdca'],
  }
  const [background, color, border] = styles[tone] || styles.green
  return `<div style="border:1px solid ${border};border-radius:10px;background:${background};padding:11px 12px;${colorLock(color)};font-size:13px;font-weight:850;line-height:1.45;">${escapeHtml(value)}</div>`
}

// Holiday season (pickup Dec 15 - Jan 31): any cancellation after confirmation costs US$150.
export function isHolidayPickup(pickupDate) {
  const monthDay = String(pickupDate || '').slice(5, 10)
  return /^\d{2}-\d{2}$/.test(monthDay) && (monthDay >= '12-15' || monthDay <= '01-31')
}

const holidayNoticeCopy = {
  en: { label: 'Holiday season cancellation policy', before: 'Your pickup falls between ', dates: 'December 15 and January 31', middle: '. If you cancel after your booking is confirmed, a ', fee: 'US$150 cancellation fee', after: ' applies. Free cancellation is not available for these dates.' },
  es: { label: 'Política de cancelación en temporada festiva', before: 'Su recogida es entre ', dates: 'el 15 de diciembre y el 31 de enero', middle: '. Si cancela después de confirmada la reserva, se cobra un ', fee: 'cargo de cancelación de US$150', after: '. La cancelación gratuita no aplica para estas fechas.' },
  nl: { label: 'Annuleringsbeleid feestdagen', before: 'Uw ophaaldatum valt tussen ', dates: '15 december en 31 januari', middle: '. Als u annuleert nadat uw boeking is bevestigd, betaalt u ', fee: 'US$150 annuleringskosten', after: '. Gratis annuleren is voor deze data niet mogelijk.' },
}

function holidayNotice(booking) {
  if (booking[definitionMode] || !isHolidayPickup(booking.pickupDate)) return { html: '', text: '' }
  const copy = holidayNoticeCopy[isSpanish(booking) ? 'es' : isDutch(booking) ? 'nl' : 'en']
  const html = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#fff8e1" style="margin:0 0 18px;border:2px solid #f5c542;border-radius:14px;border-collapse:separate;background:#fff8e1;">
      <tr><td style="padding:14px 16px;">
        <div style="margin:0 0 6px;${colorLock('#7a5b00')};font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">${escapeHtml(copy.label)}</div>
        <div style="${colorLock(ink)};font-size:14px;line-height:1.55;">${escapeHtml(copy.before)}<strong>${escapeHtml(copy.dates)}</strong>${escapeHtml(copy.middle)}<strong>${escapeHtml(copy.fee)}</strong>${escapeHtml(copy.after)}</div>
      </td></tr>
    </table>`
  return { html, text: `${copy.label}: ${copy.before}${copy.dates}${copy.middle}${copy.fee}${copy.after}` }
}

function emailLayout({ preheader, title, introHtml, statusHtml, noticeHtml = '', booking, settings, finePrint, footerNote }) {
  const site = bookingSettings(settings)
  const safeTitle = escapeHtml(title)
  const footerContact = site.whatsapp || site.phone || site.email
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${safeTitle}</title>
    <style>
      :root { color-scheme: light; supported-color-schemes: light; }
      body, .page-bg { background-color:#eef1f5 !important; }
      .email-card, .surface-card { background-color:#ffffff !important; }
      .section-head, .soft-panel { background-color:#f8fafc !important; }
      .yellow-card { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      .yellow-card * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      .dark-text, .dark-text * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      .body-text, .body-text * { color:#343a46 !important; -webkit-text-fill-color:#343a46 !important; }
      .muted-label, .muted-label * { color:#667085 !important; -webkit-text-fill-color:#667085 !important; }
      .total-row { background-color:#fffdf2 !important; }
      a { color:#15181d !important; }
      [data-ogsc] .yellow-card, [data-ogsb] .yellow-card { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      [data-ogsc] .dark-text, [data-ogsb] .dark-text { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      [data-ogsc] .body-text, [data-ogsb] .body-text { color:#343a46 !important; -webkit-text-fill-color:#343a46 !important; }
      @media screen and (max-width: 600px) {
        body { width: 100% !important; min-width: 0 !important; }
        table { max-width: 100% !important; }
        .container { width: 100% !important; max-width: 100% !important; min-width: 0 !important; }
        .email-card { width: 100% !important; max-width: 100% !important; }
        .gutter { width: 18px !important; }
        .price-value { width: 96px !important; }
        .h1 { font-size: 28px !important; line-height: 1.15 !important; overflow-wrap: anywhere !important; word-break: break-word !important; }
        .status-title { font-size: 22px !important; line-height: 1.22 !important; }
        .dark-text, .body-text, .muted-label { overflow-wrap: anywhere !important; word-break: break-word !important; }
      }
      @media (prefers-color-scheme: dark) {
        body, .page-bg { background-color:#eef1f5 !important; }
        .email-card, .surface-card { background-color:#ffffff !important; }
        .section-head, .soft-panel { background-color:#f8fafc !important; }
        .yellow-card, .yellow-card * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
        .dark-text, .dark-text * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
        .body-text, .body-text * { color:#343a46 !important; -webkit-text-fill-color:#343a46 !important; }
        .muted-label, .muted-label * { color:#667085 !important; -webkit-text-fill-color:#667085 !important; }
      }
    </style>
  </head>
  <body bgcolor="#eef1f5" style="margin:0;background:#eef1f5;color:${ink};font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;">
    <div style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:transparent;">${escapeHtml(preheader)}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>
    <table role="presentation" class="page-bg" width="100%" cellspacing="0" cellpadding="0" bgcolor="#eef1f5" style="background:#eef1f5;border-collapse:collapse;">
      <tr>
        <td align="center" style="padding:24px 10px;">
          <!--[if mso]><table role="presentation" width="640" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
          <table role="presentation" class="container email-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="width:100%;max-width:640px;table-layout:fixed;background:#ffffff;border:1px solid ${line};border-collapse:separate;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="height:6px;background:${yellow};font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td bgcolor="#ffffff" style="border-bottom:1px solid ${lineSoft};background:#ffffff;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
                  <tr>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                    <td style="padding:12px 0 22px;">
                      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 14px;border-collapse:collapse;">
                        <tr>
                          <td width="82" valign="middle" style="width:82px;padding:0 12px 0 0;">
                            <img src="https://carsnextgen.com/assets/next-gen-logo-mark.png" width="82" alt="" style="display:block;width:82px;height:auto;border:0;outline:none;text-decoration:none;">
                          </td>
                          <td width="190" valign="middle" style="width:190px;padding:0;">
                            <img src="https://carsnextgen.com/assets/next-gen-logo-wordmark.png" width="190" alt="${escapeHtml(site.companyName)}" style="display:block;width:190px;height:auto;border:0;outline:none;text-decoration:none;">
                          </td>
                        </tr>
                      </table>
                      <h1 class="h1 dark-text" style="margin:8px 0 0;${colorLock(ink)};font-size:30px;font-weight:900;line-height:1.15;overflow-wrap:anywhere;word-break:break-word;">${safeTitle}</h1>
                      <p class="body-text" style="margin:16px 0 0;${colorLock(muted)};font-size:15px;line-height:1.55;overflow-wrap:anywhere;word-break:break-word;">${introHtml}</p>
                    </td>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td bgcolor="#ffffff" style="background:#ffffff;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
                  <tr>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                    <td style="padding:28px 0 34px;">
                      ${statusHtml}
                      ${noticeHtml}${detailsSections(booking)}
                      <p class="muted-label" style="margin:26px 0 0;border-top:1px solid ${lineSoft};padding-top:16px;color:${muted} !important;font-size:11px;line-height:1.6;">${escapeHtml(finePrint)}</p>
                      <p class="muted-label" style="margin:18px 0 0;color:${muted} !important;font-size:12px;line-height:1.6;">
                        <strong class="dark-text" style="color:${ink} !important;">${escapeHtml(site.companyName)}</strong><br>
                        ${escapeHtml(site.address)}<br>
                        ${escapeHtml(footerContact)}<br>
                        ${escapeHtml(site.email)}
                      </p>
                      ${footerNote ? `<p class="muted-label" style="margin:10px 0 0;color:${muted} !important;font-size:11px;line-height:1.55;">${escapeHtml(footerNote)}</p>` : ''}
                      <p class="muted-label" style="margin:10px 0 0;border-top:1px solid ${lineSoft};padding-top:12px;color:${muted} !important;font-size:11px;line-height:1.55;">
                        You are receiving this email because a booking request was submitted with this address.<br>
                        <a class="dark-text" href="mailto:${escapeHtml(site.email)}?subject=Unsubscribe" style="display:inline-block;margin-top:8px;color:${ink} !important;font-weight:850;text-decoration:underline;">Unsubscribe</a>
                      </p>
                    </td>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <!--[if mso]></td></tr></table><![endif]-->
        </td>
      </tr>
    </table>
  </body>
</html>`
}

function textBlock({ title, intro, statusLines = [], booking, settings, finePrint, footerNote }) {
  const site = bookingSettings(settings)
  const lines = [
    title,
    '',
    intro,
    '',
    ...statusLines,
    '',
    `Reservation: #${reservationNumber(booking)}`,
    `Request date: ${requestDate(booking)}`,
    `Vehicle type: ${vehicleName(booking)}`,
    '',
    'Pickup and return:',
    `Pickup: ${tripText(booking, 'pickup')}`,
    `Pickup location: ${tripLocation(booking, 'pickup')}`,
    `Return: ${tripText(booking, 'return')}`,
    `Return location: ${tripLocation(booking, 'return')}`,
    '',
    'Customer information:',
    ...customerInfoRows(booking).map(([label, value]) => `${label}: ${value || '-'}`),
    '',
    'Pricing:',
    ...priceRows(booking).map(([label, value]) => `${label}: ${value}`),
    `Estimated total: ${estimatedTotal(booking)}`,
    '',
    finePrint,
    footerNote || '',
    '',
    site.companyName,
    site.address,
    site.whatsapp || site.phone || site.email,
    site.email,
  ]
  return `${lines.map((line) => (line === '' ? '' : textLine(line))).join('\n')}\n`
}

function translateSpanish(value) {
  const replacements = [
    ['Cruise ship terminal', 'Terminal de cruceros'],
    ['Cruise ship', 'Crucero'],
    ['Referral discount', 'Descuento por código'],
    ["Flight not booked — details pending", "Vuelo sin reservar — datos pendientes"],
    ["Flight details follow-up", "Envío de datos del vuelo"],
    ["Please send us your airline and flight number by WhatsApp or email once you have booked, so we can coordinate your airport pickup.", "Envíanos la aerolínea y el número de vuelo por WhatsApp o correo electrónico cuando hayas reservado para coordinar tu recogida en el aeropuerto."],
    ["Included", "Incluido"],
    ["At pickup", "Al recoger"],
    ["At return", "Al devolver"],
    ["Luggage transfer", "Traslado de equipaje"],
    ["round trip", "ida y vuelta"],
    ["Hotel/Airbnb car delivery", "Entrega del vehículo en hotel/Airbnb"],
    ["Hotel/Airbnb car collection", "Recogida del vehículo en hotel/Airbnb"],
    ['Pickup Hotel/Airbnb address', 'Dirección de hotel/Airbnb de recogida'],
    ['Return Hotel/Airbnb address', 'Dirección de hotel/Airbnb de devolución'],
    ['Pickup Hotel/Airbnb name', 'Nombre de hotel/Airbnb de recogida'],
    ['Return Hotel/Airbnb name', 'Nombre de hotel/Airbnb de devolución'],
    ['Return Hotel/Airbnb', 'Hotel/Airbnb de devolución'],
    ['Not decided yet — please send us your return accommodation details once known.', 'Aún sin decidir — envíenos los datos de su alojamiento de devolución cuando los conozca.'],
    ['You are receiving this email because a booking request was submitted with this address.', 'Recibe este correo porque se envió una solicitud de reserva con esta dirección.'],
    ['Submitting a request does not guarantee vehicle availability.', 'Enviar una solicitud no garantiza la disponibilidad del vehículo.'],
    ['Your reservation is final only after you receive a booking confirmation email.', 'Su reserva será definitiva únicamente después de completar los próximos pasos y recibir la confirmación final.'],
    ['Pickup and return', 'Recogida y devolución'],
    ['Customer information', 'Información del cliente'],
    ['Pricing breakdown', 'Desglose de precios'],
    ['Preferred language', 'Idioma preferido'],
    ['Payment method', 'Método de pago'],
    ['Credit card processing fee', 'Cargo por procesamiento de tarjeta de crédito'],
    ['Estimated taxes', 'Impuestos estimados'],
    ['Estimated total', 'Total estimado'],
    ['Minimum charge adjustment (to $', 'Ajuste por cargo mínimo (hasta $'],
    ['Vehicle rental', 'Alquiler del vehículo'],
    ['Vehicle type', 'Tipo de vehículo'],
    ['Request date', 'Fecha de solicitud'],
    ['Pickup location', 'Lugar de recogida'],
    ['Return at our office', 'Devolución en nuestra oficina'],
    ['Return location', 'Lugar de devolución'],
    ['Flight number', 'Número de vuelo'],
    ['Arrival date', 'Fecha de llegada'],
    ['Arrival time', 'Hora de llegada'],
    ['Driver age', 'Edad del conductor'],
    ['First name', 'Nombre'],
    ['Last name', 'Apellido'],
    ['Rental days', 'Días de alquiler'],
    ['Add-ons', 'Extras'],
    ['Add-on:', 'Extra:'],
    ['(one-time)', '(cargo único)'],
    ['Passengers', 'Pasajeros'],
    ['Luggage', 'Equipaje'],
    ['Reservation', 'Reserva'],
    ['Pickup:', 'Recogida:'],
    ['Return:', 'Devolución:'],
    ['Pickup', 'Recogida'],
    ['Return', 'Devolución'],
    ['Customer information:', 'Información del cliente:'],
    ['Pricing:', 'Precios:'],
    ['Phone', 'Teléfono'],
    ['Airline', 'Aerolínea'],
    ['Notes', 'Notas'],
    ['Not provided', 'No proporcionado'],
    ['Subtotal', 'Subtotal'],
    ['Unsubscribe', 'Cancelar suscripción'],
    [' day', ' día'],
    [' days', ' días'],
    [' hours', ' horas'],
    [' hour', ' hora'],
  ]
  return replacements.reduce((textValue, [english, spanish]) => textValue.replaceAll(english, spanish), value)
}

function translateDutch(value) {
  const replacements = [
    ['Cruise ship terminal', 'Cruiseterminal'],
    ['Cruise ship', 'Cruiseschip'],
    ['Referral discount', 'Korting via code'],
    ["Flight not booked — details pending", "Vlucht nog niet geboekt — gegevens volgen"],
    ["Flight details follow-up", "Vluchtgegevens doorgeven"],
    ["Please send us your airline and flight number by WhatsApp or email once you have booked, so we can coordinate your airport pickup.", "Stuur ons uw luchtvaartmaatschappij en vluchtnummer via WhatsApp of e-mail zodra u geboekt heeft, zodat we uw ophaalservice op de luchthaven kunnen afstemmen."],
    ["Included", "Inbegrepen"],
    ["At pickup", "Bij ophalen"],
    ["At return", "Bij inleveren"],
    ["Luggage transfer", "Bagagevervoer"],
    ["round trip", "heen en terug"],
    ["Hotel/Airbnb car delivery", "Auto bezorgen bij hotel/Airbnb"],
    ["Hotel/Airbnb car collection", "Auto ophalen bij hotel/Airbnb"],
    ['Pickup Hotel/Airbnb address', 'Adres hotel/Airbnb voor ophalen'],
    ['Return Hotel/Airbnb address', 'Adres hotel/Airbnb voor inleveren'],
    ['Pickup Hotel/Airbnb name', 'Naam hotel/Airbnb voor ophalen'],
    ['Return Hotel/Airbnb name', 'Naam hotel/Airbnb voor inleveren'],
    ['Return Hotel/Airbnb', 'Hotel/Airbnb bij inleveren'],
    ['Not decided yet — please send us your return accommodation details once known.', 'Nog niet besloten — stuur ons de gegevens van uw accommodatie bij het inleveren zodra u deze weet.'],
    ['You are receiving this email because a booking request was submitted with this address.', 'U ontvangt deze e-mail omdat met dit adres een boekingsaanvraag is ingediend.'],
    ['Submitting a request does not guarantee vehicle availability.', 'Het indienen van een aanvraag garandeert niet dat het voertuig beschikbaar is.'],
    ['Your reservation is final only after you receive a booking confirmation email.', 'Uw reservering is pas definitief nadat u een boekingsbevestiging per e-mail heeft ontvangen.'],
    ['Your reservation is not confirmed until the required follow-up email is completed.', 'Uw reservering is pas bevestigd nadat de vereiste vervolgmail is ingevuld.'],
    ['Pickup and return', 'Ophalen en inleveren'],
    ['Customer information', 'Klantgegevens'],
    ['Pricing breakdown', 'Prijsoverzicht'],
    ['Preferred language', 'Voorkeurstaal'],
    ['Payment method', 'Betaalmethode'],
    ['Credit card processing fee', 'Creditcardverwerkingskosten'],
    ['Estimated taxes', 'Geschatte belastingen'],
    ['Estimated total', 'Geschat totaal'],
    ['Minimum charge adjustment (to $', 'Aanpassing minimumtarief (tot $'],
    ['Vehicle rental', 'Autohuur'],
    ['Vehicle type', 'Voertuigtype'],
    ['Request date', 'Aanvraagdatum'],
    ['Pickup location', 'Ophaallocatie'],
    ['Return at our office', 'Inleveren bij ons kantoor'],
    ['Return location', 'Inleverlocatie'],
    ['Flight number', 'Vluchtnummer'],
    ['Arrival date', 'Aankomstdatum'],
    ['Arrival time', 'Aankomsttijd'],
    ['Driver age', 'Leeftijd bestuurder'],
    ['First name', 'Voornaam'],
    ['Last name', 'Achternaam'],
    ['Rental days', 'Huurdagen'],
    ['Add-ons', 'Extra’s'],
    ['Add-on:', 'Extra:'],
    ['(one-time)', '(eenmalig)'],
    ['Passengers', 'Passagiers'],
    ['Luggage', 'Bagage'],
    ['Reservation', 'Reservering'],
    ['Pickup:', 'Ophalen:'],
    ['Return:', 'Inleveren:'],
    ['Pickup', 'Ophalen'],
    ['Return', 'Inleveren'],
    ['Customer information:', 'Klantgegevens:'],
    ['Pricing:', 'Prijzen:'],
    ['Phone', 'Telefoon'],
    ['Airline', 'Luchtvaartmaatschappij'],
    ['Notes', 'Opmerkingen'],
    ['Not provided', 'Niet opgegeven'],
    ['Subtotal', 'Subtotaal'],
    ['Unsubscribe', 'Afmelden'],
    ['Booking request received', 'Boekingsaanvraag ontvangen'],
    ['Your booking request has been received and is pending confirmation.', 'Uw boekingsaanvraag is ontvangen en wacht op bevestiging.'],
    ['Thanks for choosing', 'Bedankt dat u kiest voor'],
    ['We will review your request and reply within 24 hours.', 'We beoordelen uw aanvraag en reageren binnen 24 uur.'],
    ['we received your booking request.', 'we hebben uw boekingsaanvraag ontvangen.'],
    ['This is not your booking confirmation.', 'Dit is niet uw boekingsbevestiging.'],
    ['Our team is reviewing vehicle availability, dates, and pickup details.', 'Ons team controleert de beschikbaarheid van het voertuig, de datums en de ophaalgegevens.'],
    ['We will reply within 24 hours.', 'We reageren binnen 24 uur.'],
    ['Booking request accepted', 'Boekingsaanvraag geaccepteerd'],
    ['Your booking request was accepted; follow-up is still required.', 'Uw boekingsaanvraag is geaccepteerd; er zijn nog vervolgstappen nodig.'],
    ['Your booking request has been accepted.', 'Uw boekingsaanvraag is geaccepteerd.'],
    ['Complete the next steps before your reservation is confirmed.', 'Voltooi de volgende stappen voordat uw reservering wordt bevestigd.'],
    ['Your booking request was accepted.', 'Uw boekingsaanvraag is geaccepteerd.'],
    ['your vehicle, dates, and pickup request has been accepted.', 'uw aanvraag voor het voertuig, de datums en het ophalen is geaccepteerd.'],
    ['Next steps to confirm your reservation:', 'Volgende stappen om uw reservering te bevestigen:'],
    ['you will receive a follow-up email requesting more information.', 'u ontvangt een vervolgmail waarin om aanvullende informatie wordt gevraagd.'],
    ['Your booking will not be confirmed until this email is completed.', 'Uw boeking wordt pas bevestigd nadat u deze e-mail heeft ingevuld.'],
    ['If you do not receive it within 24 hours, send us a message on WhatsApp.', 'Stuur ons een WhatsApp-bericht als u deze e-mail niet binnen 24 uur ontvangt.'],
    ['Your request was accepted for the details above.', 'Uw aanvraag is voor de bovenstaande gegevens geaccepteerd.'],
    ['Booking request update', 'Update over uw boekingsaanvraag'],
    ['We could not accept your booking request at this time.', 'We kunnen uw boekingsaanvraag momenteel niet accepteren.'],
    ['We could not accept this request for the selected vehicle, dates, or booking details.', 'We kunnen deze aanvraag voor het geselecteerde voertuig, de datums of de boekingsgegevens niet accepteren.'],
    ['We could not confirm this request.', 'We konden deze aanvraag niet bevestigen.'],
    ['we are sorry we could not accept this request.', 'het spijt ons dat we deze aanvraag niet konden accepteren.'],
    ['Reason:', 'Reden:'],
    ['This update applies only to the request shown.', 'Deze update geldt alleen voor de getoonde aanvraag.'],
    ['Contact us if you would like help choosing another option.', 'Neem contact met ons op als u hulp wilt bij het kiezen van een andere optie.'],
    ['Contact us if you would like help choosing another vehicle or other dates.', 'Neem contact met ons op als u hulp wilt bij het kiezen van een ander voertuig of andere datums.'],
    ['Hi ', 'Hallo '],
    ['Hi,', 'Hallo,'],
    [' day', ' dag'],
    [' days', ' dagen'],
    [' hours', ' uur'],
    [' hour', ' uur'],
  ]
  return replacements.reduce((textValue, [english, dutch]) => textValue.replaceAll(english, dutch), value)
}

function createEmail({ subject, preheader, title, intro, introHtml, statusHtml, noticeHtml = '', statusLines, booking, settings, finePrint, footerNote }) {
  const result = {
    subject: normalizeSubject(subject),
    html: emailLayout({ preheader, title, introHtml, statusHtml, noticeHtml, booking, settings, finePrint, footerNote }),
    text: textBlock({ title, intro, statusLines, booking, settings, finePrint, footerNote }),
  }
  if (isSpanish(booking)) {
    return {
      subject: translateSpanish(result.subject),
      html: translateSpanish(result.html),
      text: translateSpanish(result.text),
    }
  }
  if (isDutch(booking)) {
    return {
      subject: translateDutch(result.subject),
      html: translateDutch(result.html),
      text: translateDutch(result.text),
    }
  }
  return result
}

function translatePickupInstructions(value, language) {
  const translations = language === 'es' ? [
    ['Airport pickup instructions', 'Instrucciones de recogida en el aeropuerto'],
    ['Important pickup information', 'Información importante de recogida'],
    ['Please read these instructions carefully before your upcoming car rental pickup.', 'Lea atentamente estas instrucciones antes de recoger su vehículo de alquiler.'],
    ['Important — please read', 'Importante — por favor lea'],
    ['Know where to meet our team', 'Sepa dónde encontrarse con nuestro equipo'],
    ['thank you for choosing', 'gracias por elegir'],
    ['We look forward to welcoming you to Aruba.', 'Esperamos darle la bienvenida a Aruba.'],
    ['We do not have an office inside the airport. Please follow the meeting instructions below.', 'No tenemos una oficina dentro del aeropuerto. Siga las instrucciones para encontrarnos que aparecen a continuación.'],
    ['We do not have an office inside the airport.', 'No tenemos una oficina dentro del aeropuerto.'],
    ['Meeting point: Hyatt Place Airport Hotel — Aeromall entrance', 'Punto de encuentro: Hyatt Place Airport Hotel — entrada de Aeromall'],
    ['Where to meet us', 'Dónde encontrarnos'],
    ['After exiting the airport, turn right and walk toward the', 'Después de salir del aeropuerto, gire a la derecha y camine hacia el'],
    ['At the hotel, look for the', 'En el hotel, busque la'],
    ['A member of our team will be waiting there to greet you.', 'Un miembro de nuestro equipo le estará esperando allí.'],
    ['Our team member will accompany you to our office, just a few minutes away, to finalize your rental.', 'Nuestro equipo le acompañará a nuestra oficina, ubicada a pocos minutos, para finalizar el alquiler.'],
    ['View detailed airport pickup instructions and the walkthrough video on our website.', 'Vea las instrucciones detalladas de recogida y el video explicativo en nuestro sitio web.'],
    ['Your pickup details', 'Detalles de su recogida'],
    ['Date and time', 'Fecha y hora'],
    ['Pickup location', 'Lugar de recogida'],
    ['Need help finding us?', '¿Necesita ayuda para encontrarnos?'],
    ['Contact us on WhatsApp at', 'Contáctenos por WhatsApp al'],
    ['and our team will help you.', 'y nuestro equipo le ayudará.'],
    ['Message us on WhatsApp', 'Escríbanos por WhatsApp'],
    ['Kind regards', 'Saludos cordiales'],
    ['You are receiving this email because it contains information about your upcoming car rental.', 'Recibe este correo porque contiene información sobre su próximo alquiler de vehículo.'],
    ['Dear ', 'Estimado/a '],
    ['WHERE TO MEET US', 'DÓNDE ENCONTRARNOS'],
    ['Detailed instructions:', 'Instrucciones detalladas:'],
    ['YOUR PICKUP DETAILS', 'DETALLES DE SU RECOGIDA'],
    ['Need help?', '¿Necesita ayuda?'],
    ['Reservation', 'Reserva'],
  ] : language === 'nl' ? [
    ['Airport pickup instructions', 'Ophaalinstructies luchthaven'],
    ['Important pickup information', 'Belangrijke ophaalinformatie'],
    ['Please read these instructions carefully before your upcoming car rental pickup.', 'Lees deze instructies zorgvuldig door voordat u uw huurauto ophaalt.'],
    ['Important — please read', 'Belangrijk — lees dit goed'],
    ['Know where to meet our team', 'Weet waar u ons team ontmoet'],
    ['thank you for choosing', 'bedankt dat u hebt gekozen voor'],
    ['We look forward to welcoming you to Aruba.', 'Wij kijken ernaar uit u op Aruba te verwelkomen.'],
    ['We do not have an office inside the airport. Please follow the meeting instructions below.', 'Wij hebben geen kantoor in de luchthaven. Volg de onderstaande instructies om ons te ontmoeten.'],
    ['We do not have an office inside the airport.', 'Wij hebben geen kantoor in de luchthaven.'],
    ['Meeting point: Hyatt Place Airport Hotel — Aeromall entrance', 'Ontmoetingspunt: Hyatt Place Airport Hotel — ingang Aeromall'],
    ['Where to meet us', 'Waar u ons vindt'],
    ['After exiting the airport, turn right and walk toward the', 'Sla na het verlaten van de luchthaven rechtsaf en loop naar het'],
    ['At the hotel, look for the', 'Zoek bij het hotel naar de'],
    ['A member of our team will be waiting there to greet you.', 'Een lid van ons team wacht daar om u te verwelkomen.'],
    ['Our team member will accompany you to our office, just a few minutes away, to finalize your rental.', 'Ons teamlid begeleidt u naar ons kantoor, op slechts enkele minuten afstand, om de huur af te ronden.'],
    ['View detailed airport pickup instructions and the walkthrough video on our website.', 'Bekijk de gedetailleerde ophaalinstructies en de uitlegvideo op onze website.'],
    ['Your pickup details', 'Uw ophaalgegevens'],
    ['Date and time', 'Datum en tijd'],
    ['Pickup location', 'Ophaallocatie'],
    ['Need help finding us?', 'Hulp nodig om ons te vinden?'],
    ['Contact us on WhatsApp at', 'Neem contact met ons op via WhatsApp op'],
    ['and our team will help you.', 'en ons team helpt u verder.'],
    ['Message us on WhatsApp', 'Stuur ons een WhatsApp-bericht'],
    ['Kind regards', 'Met vriendelijke groet'],
    ['You are receiving this email because it contains information about your upcoming car rental.', 'U ontvangt deze e-mail omdat deze informatie bevat over uw aankomende autohuur.'],
    ['Dear ', 'Beste '],
    ['WHERE TO MEET US', 'WAAR U ONS VINDT'],
    ['Detailed instructions:', 'Gedetailleerde instructies:'],
    ['YOUR PICKUP DETAILS', 'UW OPHAALGEGEVENS'],
    ['Need help?', 'Hulp nodig?'],
    ['Reservation', 'Reservering'],
  ] : []
  return translations.reduce((translated, [english, localized]) => translated.replaceAll(english, localized), value)
}

function renderPickupInstructionsEmailContent(booking, settings) {
  const site = bookingSettings(settings)
  if (!booking[definitionMode]) {
    site.phone = site.pickupPhone || defaultSettings.pickupPhone
    site.whatsapp = site.phone
  }
  const name = firstName(booking) || 'Guest'
  const reservation = reservationNumber(booking)
  const pickupDateTime = booking[definitionMode] ? '{{{PICKUP_DATE_TIME}}}' : `${formatDate(booking.pickupDate)} at ${formatTime(booking.pickupTime)}`
  const pickupLocation = cleanText(booking.pickupLocation, { max: 180 }) || 'Aruba Airport (AUA) (Shuttle)'
  const whatsappDigits = booking[definitionMode] ? '{{{WHATSAPP_DIGITS}}}' : String(site.whatsapp || site.phone || '').replace(/\D/g, '')
  const instructionsUrl = 'https://carsnextgen.com/faqs#pickup-instructions'
  const contactEmail = 'reservations@carsnextgen.com'
  const subject = normalizeSubject(`Airport pickup instructions #${reservation} | ${site.companyName}`)
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="color-scheme" content="light">
    <title>${escapeHtml(subject)}</title>
    <style>
      body,.page-bg{background-color:#eef1f5!important}.email-card,.surface-card{background-color:#fff!important}.section-head,.soft-panel{background-color:#f8fafc!important}.dark-text,.dark-text *{color:#15181d!important;-webkit-text-fill-color:#15181d!important}.body-text,.body-text *{color:#343a46!important;-webkit-text-fill-color:#343a46!important}.muted-label,.muted-label *{color:#667085!important;-webkit-text-fill-color:#667085!important}.whatsapp-button,.whatsapp-button *{color:#fff!important;-webkit-text-fill-color:#fff!important}
      @media screen and (max-width:600px){body{width:100%!important;min-width:0!important}.container,.email-card{width:100%!important;max-width:100%!important;min-width:0!important}.gutter{width:18px!important}.h1{font-size:27px!important;line-height:1.16!important}.stack-cell{display:block!important;width:100%!important;border-left:0!important;box-sizing:border-box!important}.stack-divider{border-top:1px solid #edf0f4!important}.button-cell,.whatsapp-button{width:100%!important;box-sizing:border-box!important;text-align:center!important}}
    </style>
  </head>
  <body bgcolor="#eef1f5" style="margin:0;background:#eef1f5;color:#15181d;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;">
    <div style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;opacity:0;overflow:hidden;color:transparent;">Please review where to meet our team for your Aruba car rental pickup.</div>
    <table role="presentation" class="page-bg" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#eef1f5" style="width:100%;background:#eef1f5;border-collapse:collapse;"><tr><td align="center" style="padding:24px 10px;">
      <table role="presentation" class="container email-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:640px;table-layout:fixed;background:#fff;border:1px solid #d9dee7;border-collapse:separate;border-radius:8px;overflow:hidden;">
        <tr><td bgcolor="#ffd21f" style="height:6px;background:#ffd21f;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td bgcolor="#ffffff" style="background:#fff;border-bottom:1px solid #edf0f4;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;table-layout:fixed;"><tr>
          <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td><td style="padding:12px 0 22px;">
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 14px;border-collapse:collapse;"><tr><td width="82" valign="middle" style="width:82px;padding:0 12px 0 0;"><img src="https://carsnextgen.com/assets/next-gen-logo-mark.png" width="82" alt="" style="display:block;width:82px;height:auto;border:0;"></td><td width="190" valign="middle"><img src="https://carsnextgen.com/assets/next-gen-logo-wordmark.png" width="190" alt="Next Gen Car Rental Aruba" style="display:block;width:190px;height:auto;border:0;"></td></tr></table>
            <h1 class="h1 dark-text" style="margin:8px 0 0;color:#15181d;font-size:30px;font-weight:900;line-height:1.15;">Important pickup information</h1>
            <p class="body-text" style="margin:16px 0 0;color:#667085;font-size:15px;line-height:1.55;">Please read these instructions carefully before your upcoming car rental pickup.</p>
          </td><td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
        </tr></table></td></tr>
        <tr><td bgcolor="#ffffff" style="background:#fff;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;table-layout:fixed;"><tr>
          <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td><td style="padding:28px 0 34px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fffdf2" style="width:100%;margin:0 0 22px;border:1px solid #f2cf3f;border-radius:16px;border-collapse:separate;background:#fffdf2;"><tr><td style="padding:18px;">
              <div style="margin:0 0 10px;color:#7a5a00;font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;">Important — please read</div>
              <h2 class="dark-text" style="margin:0;color:#15181d;font-size:24px;font-weight:900;line-height:1.25;">Know where to meet our team</h2>
              <p class="body-text" style="margin:9px 0 0;color:#343a46;font-size:14px;line-height:1.55;">Dear <strong>${escapeHtml(name)}</strong>, thank you for choosing <strong>${escapeHtml(site.companyName)}</strong>. We look forward to welcoming you to Aruba.</p>
              <div style="margin-top:14px;border:1px solid #f2cf3f;border-radius:10px;background:#fff7cc;padding:11px 12px;color:#5d4800;font-size:13px;font-weight:800;line-height:1.45;">We do not have an office inside the airport. Please follow the meeting instructions below.</div>
            </td></tr></table>
            <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;margin:0 0 18px;border:1px solid #d9dee7;border-radius:14px;border-collapse:separate;overflow:hidden;background:#fff;">
              <tr><td style="padding:0;"><img src="https://pub-f1eacbf9fd9148b4bcafc176ec378e57.r2.dev/Pickup%20Location.jpeg" width="554" alt="Meeting point at Hyatt Place Airport Hotel, by the Aeromall entrance" style="display:block;width:100%;max-width:554px;height:auto;border:0;"></td></tr>
              <tr><td class="soft-panel" bgcolor="#f8fafc" style="border-top:1px solid #edf0f4;background:#f8fafc;padding:12px 15px;color:#343a46;font-size:13px;font-weight:800;line-height:1.45;">Meeting point: Hyatt Place Airport Hotel — Aeromall entrance</td></tr>
            </table>
            <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;margin-top:16px;border:1px solid #d9dee7;border-radius:14px;border-collapse:separate;overflow:hidden;background:#fff;">
              <tr><td class="section-head" bgcolor="#f8fafc" style="border-bottom:1px solid #edf0f4;background:#f8fafc;padding:12px 15px;color:#15181d;font-size:14px;font-weight:900;">Where to meet us</td></tr>
              <tr><td style="padding:16px;color:#343a46;font-size:14px;line-height:1.6;"><p style="margin:0 0 12px;">After exiting the airport, turn right and walk toward the <strong>Hyatt Place Airport Hotel</strong>.</p><p style="margin:0 0 12px;">At the hotel, look for the <strong>Aeromall entrance</strong>. A member of our team will be waiting there to greet you.</p><p style="margin:0 0 12px;">Our team member will accompany you to our office, just a few minutes away, to finalize your rental.</p><p style="margin:0;"><a href="${instructionsUrl}" style="color:#15181d;font-weight:900;text-decoration:underline;">View detailed airport pickup instructions and the walkthrough video on our website.</a></p></td></tr>
            </table>
            <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;margin-top:16px;border:1px solid #d9dee7;border-radius:14px;border-collapse:separate;overflow:hidden;background:#fff;">
              <tr><td class="section-head" bgcolor="#f8fafc" colspan="2" style="border-bottom:1px solid #edf0f4;background:#f8fafc;padding:12px 15px;color:#15181d;font-size:14px;font-weight:900;">Your pickup details</td></tr>
              <tr><td class="stack-cell" width="50%" valign="top" style="width:50%;padding:14px;"><div class="muted-label" style="margin:0 0 5px;color:#667085;font-size:11px;font-weight:900;text-transform:uppercase;">Date and time</div><div class="dark-text" style="color:#15181d;font-size:14px;font-weight:900;line-height:1.4;">${escapeHtml(pickupDateTime)}</div></td><td class="stack-cell stack-divider" width="50%" valign="top" style="width:50%;padding:14px;border-left:1px solid #edf0f4;"><div class="muted-label" style="margin:0 0 5px;color:#667085;font-size:11px;font-weight:900;text-transform:uppercase;">Reservation</div><div class="dark-text" style="color:#15181d;font-size:14px;font-weight:900;line-height:1.4;">${escapeHtml(reservation)}</div></td></tr>
              <tr><td colspan="2" valign="top" style="padding:14px;border-top:1px solid #edf0f4;"><div class="muted-label" style="margin:0 0 5px;color:#667085;font-size:11px;font-weight:900;text-transform:uppercase;">Pickup location</div><div class="dark-text" style="color:#15181d;font-size:14px;font-weight:900;line-height:1.4;">${escapeHtml(pickupLocation)}</div></td></tr>
            </table>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f6fef9" style="width:100%;margin-top:18px;border:1px solid #abefc6;border-radius:14px;border-collapse:separate;background:#f6fef9;"><tr><td style="padding:17px;"><div class="dark-text" style="color:#15181d;font-size:16px;font-weight:900;">Need help finding us?</div><p class="body-text" style="margin:7px 0 14px;color:#343a46;font-size:14px;line-height:1.55;">Contact us on WhatsApp at <strong>${escapeHtml(site.whatsapp)}</strong> and our team will help you.</p><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td class="button-cell" bgcolor="#16894f" style="border-radius:24px;background:#16894f;"><a class="whatsapp-button" href="https://wa.me/${whatsappDigits}" target="_blank" style="display:inline-block;border-radius:24px;background:#16894f;color:#fff;font-size:15px;font-weight:900;text-decoration:none;padding:13px 21px;">Message us on WhatsApp</a></td></tr></table></td></tr></table>
            <p class="body-text" style="margin:24px 0 0;color:#343a46;font-size:14px;line-height:1.6;">Kind regards,<br><strong>Next Gen Rent A Car &amp; Leasing</strong></p>
            <p class="muted-label" style="margin:26px 0 0;border-top:1px solid #edf0f4;padding-top:16px;color:#667085;font-size:12px;line-height:1.6;"><strong>${escapeHtml(site.companyName)}</strong><br>${escapeHtml(site.address)}<br>${escapeHtml(site.phone)}<br><a href="mailto:${contactEmail}" style="color:#667085;text-decoration:none;">${contactEmail}</a></p>
            <p class="muted-label" style="margin:10px 0 0;border-top:1px solid #edf0f4;padding-top:12px;color:#667085;font-size:11px;line-height:1.55;">You are receiving this email because it contains information about your upcoming car rental.</p>
          </td><td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
        </tr></table></td></tr>
      </table>
    </td></tr></table>
  </body>
</html>`
  const text = `Important pickup information

Dear ${name}, thank you for choosing ${site.companyName}. We look forward to welcoming you to Aruba.

We do not have an office inside the airport.

WHERE TO MEET US
After exiting the airport, turn right and walk toward the Hyatt Place Airport Hotel. At the hotel, look for the Aeromall entrance. A member of our team will be waiting there to greet you and accompany you to our nearby office.

Detailed instructions: ${instructionsUrl}

YOUR PICKUP DETAILS
Date and time: ${pickupDateTime}
Reservation: ${reservation}
Pickup location: ${pickupLocation}

Need help? Message us on WhatsApp at ${site.whatsapp}: https://wa.me/${whatsappDigits}

Kind regards,
Next Gen Rent A Car & Leasing
${site.address}
${site.phone}
${contactEmail}`

  const language = isSpanish(booking) ? 'es' : isDutch(booking) ? 'nl' : 'en'
  if (language === 'en') return { subject, html, text }
  return {
    subject: translatePickupInstructions(subject, language),
    html: translatePickupInstructions(html, language),
    text: translatePickupInstructions(text, language),
  }
}

function renderBookingReceivedCustomerEmailContent(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  if (isSpanish(booking)) {
    const headline = name ? `Hola ${name}, recibimos su solicitud de reserva.` : 'Hola, recibimos su solicitud de reserva.'
    return createEmail({
      subject: `Solicitud de reserva recibida #${reservationNumber(booking)} | ${site.companyName}`,
      preheader: 'Recibimos su solicitud de reserva y está pendiente de revisión.',
      title: 'Solicitud de reserva recibida',
      intro: `Gracias por elegir ${site.companyName}. Revisaremos su solicitud y responderemos dentro de 24 horas.`,
      introHtml: `Gracias por elegir ${escapeHtml(site.companyName)}. <strong style="${colorLock(ink)};font-weight:900;">Revisaremos su solicitud y responderemos dentro de 24 horas.</strong>`,
      statusHtml: statusCard({
        tone: 'received',
        title: headline,
        bodyHtml: `<strong style="${colorLock(ink)};font-weight:900;">Esta no es la confirmación de su reserva.</strong> Nuestro equipo está revisando la disponibilidad, las fechas y los detalles de recogida. <span style="display:inline-block;border-radius:5px;background:#ffe173;padding:0 5px 1px;${colorLock(ink)};font-weight:900;line-height:1.25;white-space:nowrap;">Responderemos dentro de 24 horas.</span>`,
      }),
      statusLines: [
        headline,
        'Esta no es la confirmación de su reserva. Nuestro equipo está revisando la disponibilidad, las fechas y los detalles de recogida.',
        'Responderemos dentro de 24 horas.',
      ],
      booking,
      settings,
      finePrint: 'Enviar una solicitud no garantiza la disponibilidad del vehículo. Su reserva será definitiva únicamente después de completar los próximos pasos y recibir la confirmación final.',
    })
  }
  const headline = name ? `Hi ${name}, we received your booking request.` : 'Hi, we received your booking request.'
  const intro = `Thanks for choosing ${site.companyName}. We will review your request and reply within 24 hours.`
  const bodyHtml = `<strong style="${colorLock(ink)};font-weight:900;">This is not your booking confirmation.</strong> Our team is reviewing vehicle availability, dates, and pickup details. <span style="display:inline-block;border-radius:5px;background:#ffe173;padding:0 5px 1px;${colorLock(ink)};font-weight:900;line-height:1.25;white-space:nowrap;">We will reply within 24 hours.</span>`
  return createEmail({
    subject: `Booking request received #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: 'Your booking request has been received and is pending confirmation.',
    title: 'Booking request received',
    intro,
    introHtml: `Thanks for choosing ${escapeHtml(site.companyName)}. <strong style="${colorLock(ink)};font-weight:900;">We will review your request and reply within 24 hours.</strong>`,
    statusHtml: statusCard({ tone: 'received', title: headline, bodyHtml }),
    statusLines: [
      headline,
      'This is not your booking confirmation. Our team is reviewing vehicle availability, dates, and pickup details.',
      'We will reply within 24 hours.',
    ],
    booking,
    settings,
    finePrint: 'Submitting a request does not guarantee vehicle availability. Your reservation is final only after you receive a booking confirmation email.',
  })
}

function renderBookingReceivedTeamEmailContent(booking, settings) {
  const site = bookingSettings(settings)
  const customer = cleanText(booking.customerName || 'Customer', { max: 120 })
  const intro = 'A customer submitted a booking request. Review the reservation details before confirming.'
  const bodyHtml = `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">Review the reservation details below and confirm availability before sending the customer a final confirmation.</p>`
  return createEmail({
    subject: `${site.companyName} new booking request #${reservationNumber(booking)} | ${customer}`,
    preheader: 'A new booking request is ready for review.',
    title: 'New booking request',
    intro,
    introHtml: escapeHtml(intro),
    statusHtml: statusCard({
      title: `New booking request from ${customer}.`,
      bodyHtml,
    }),
    statusLines: [
      `New booking request from ${customer}.`,
      'Review the reservation details below and confirm availability before sending the customer a final confirmation.',
    ],
    booking,
    settings,
    finePrint: `Internal notification for ${site.companyName}. Confirm availability before sending the customer a final confirmation.`,
  })
}

function renderBookingConfirmedEmailContent(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  const notice = holidayNotice(booking)
  if (isSpanish(booking)) {
    const customerLine = name
      ? `Hola ${name}, su solicitud de vehículo, fechas y recogida fue aceptada.`
      : 'Su solicitud de vehículo, fechas y recogida fue aceptada.'
    const nextSteps = 'Próximos pasos para confirmar su reserva: recibirá otro correo solicitando información adicional. Su reserva no estará confirmada hasta que complete ese correo. Si no lo recibe dentro de 24 horas, envíenos un mensaje por WhatsApp.'
    return createEmail({
      subject: `Solicitud de reserva aceptada #${reservationNumber(booking)} | ${site.companyName}`,
      preheader: 'Su solicitud de reserva fue aceptada; todavía debe completar los próximos pasos.',
      title: 'Solicitud de reserva aceptada',
      intro: 'Aceptamos su solicitud de reserva. Complete los próximos pasos antes de que la reserva quede confirmada.',
      introHtml: 'Aceptamos su solicitud de reserva. Complete los próximos pasos antes de que la reserva quede confirmada.',
      statusHtml: statusCard({
        tone: 'green',
        marker: '&#10003;',
        title: 'Su solicitud de reserva fue aceptada.',
        bodyHtml: `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(customerLine)}</p>`,
        importantHtml: importantBox({ tone: 'green', text: nextSteps }),
      }),
      noticeHtml: notice.html,
      statusLines: ['Su solicitud de reserva fue aceptada.', customerLine, nextSteps, notice.text].filter(Boolean),
      booking,
      settings,
      finePrint: 'La solicitud fue aceptada con los detalles indicados. La reserva no estará confirmada hasta que complete el correo de seguimiento.',
    })
  }
  const customerLine = name
    ? `Hi ${name}, your vehicle, dates, and pickup request has been accepted.`
    : 'Your vehicle, dates, and pickup request has been accepted.'
  const intro = 'Your booking request has been accepted. Complete the next steps before your reservation is confirmed.'
  const bringText = 'Next steps to confirm your reservation: you will receive a follow-up email requesting more information. Your booking will not be confirmed until this email is completed. If you do not receive it within 24 hours, send us a message on WhatsApp.'
  const bodyHtml = `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(customerLine)}</p>`
  return createEmail({
    subject: `Booking request accepted #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: 'Your booking request was accepted; follow-up is still required.',
    title: 'Booking request accepted',
    intro,
    introHtml: escapeHtml(intro),
    statusHtml: statusCard({
      tone: 'green',
      marker: '&#10003;',
      title: 'Your booking request was accepted.',
      bodyHtml,
      importantHtml: importantBox({ tone: 'green', text: bringText }),
    }),
    noticeHtml: notice.html,
    statusLines: [
      'Your booking request was accepted.',
      customerLine,
      bringText,
      notice.text,
    ].filter(Boolean),
    booking,
    settings,
    finePrint: 'Your request was accepted for the details above. Your reservation is not confirmed until the required follow-up email is completed.',
  })
}

function renderBookingRejectedEmailContent(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  const reason = booking.rejectionReason || 'We were unable to accept this request for the selected vehicle, dates, or booking details.'
  if (isSpanish(booking)) {
    const spanishReason = booking.rejectionReason || 'No pudimos aceptar esta solicitud para el vehículo, las fechas o los detalles seleccionados.'
    const body = name
      ? `Hola ${name}, lamentamos no haber podido aceptar esta solicitud.`
      : 'Hola, lamentamos no haber podido aceptar esta solicitud.'
    return createEmail({
      subject: `Actualización de la solicitud de reserva #${reservationNumber(booking)} | ${site.companyName}`,
      preheader: 'No pudimos aceptar su solicitud de reserva en este momento.',
      title: 'Actualización de la solicitud de reserva',
      intro: 'No pudimos aceptar esta solicitud para el vehículo, las fechas o los detalles seleccionados.',
      introHtml: 'No pudimos aceptar esta solicitud para el vehículo, las fechas o los detalles seleccionados.',
      statusHtml: statusCard({
        tone: 'red',
        marker: '!',
        title: 'No pudimos confirmar esta solicitud.',
        bodyHtml: `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(body)}</p>`,
        importantHtml: importantBox({ tone: 'red', text: `Motivo: ${spanishReason}` }),
      }),
      statusLines: ['No pudimos confirmar esta solicitud.', body, `Motivo: ${spanishReason}`],
      booking,
      settings,
      finePrint: 'Esta actualización se aplica únicamente a la solicitud indicada. Contáctenos si desea ayuda para elegir otra opción.',
      footerNote: 'Contáctenos si desea ayuda para elegir otro vehículo u otras fechas.',
    })
  }
  const intro = 'We could not accept this request for the selected vehicle, dates, or booking details.'
  const body = name
    ? `Hi ${name}, we are sorry we could not accept this request.`
    : 'Hi, we are sorry we could not accept this request.'
  return createEmail({
    subject: `Booking request update #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: 'We could not accept your booking request at this time.',
    title: 'Booking request update',
    intro,
    introHtml: escapeHtml(intro),
    statusHtml: statusCard({
      tone: 'red',
      marker: '!',
      title: 'We could not confirm this request.',
      bodyHtml: `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(body)}</p>`,
      importantHtml: importantBox({ tone: 'red', text: `Reason: ${reason}` }),
    }),
    statusLines: [
      'We could not confirm this request.',
      body,
      `Reason: ${reason}`,
    ],
    booking,
    settings,
    finePrint: 'This update only applies to the request listed above. Contact us if you would like help choosing another option.',
    footerNote: 'Please contact us if you would like help choosing another vehicle or date.',
  })
}

// Tokenize only free-form data BEFORE rendering/translation. Restore it after
// localization, escaping separately for HTML. Equal label/value strings remain
// distinct, so an airline called "Airline" cannot prevent its label translating.
function preserveEmailData(booking, settings, render) {
  if (booking[definitionMode] || (!isSpanish(booking) && !isDutch(booking))) return render(booking, settings)
  const values = []
  let prefix = 'ZXQDATA'
  const source = JSON.stringify([booking, settings])
  while (source.includes(prefix)) prefix += 'Q'
  const protect = (value, max = 1000) => {
    if (!value) return value
    const token = `${prefix}${values.length}QXZ`
    values.push([token, cleanText(value, { max })])
    return token
  }
  const safe = { ...booking, customerFirstName: firstName(booking), customerLastName: lastName(booking) }
  const limits = {
    customerFirstName: 120, customerLastName: 120, customerName: 120,
    customerEmail: 254, customerPhone: 80, customerWhatsapp: 80,
    airline: 80, flightNumber: 40, cruiseShipName: 120,
    pickupAccommodationName: 180, returnAccommodationName: 180,
    pickupAccommodationAddress: 240, returnAccommodationAddress: 240,
    notes: 1000, rejectionReason: 1000, vehicleName: 120, carName: 120,
    vehicleCategory: 120, referralCode: 120,
  }
  for (const [key, max] of Object.entries(limits)) safe[key] = protect(safe[key], max)
  if (safe.id) safe.id = protect(String(safe.id).toUpperCase(), 0)
  const site = bookingSettings(settings)
  site.companyName = protect(site.companyName, 180)
  site.address = protect(site.address, 240)
  const result = render(safe, site)
  const restore = (value, html) => values.reduce((output, [token, raw]) => output.replaceAll(token, html ? escapeHtml(raw) : raw), String(value))
  return Object.fromEntries(Object.entries(result).map(([key, value]) => [key,
    key === 'subject' ? normalizeSubject(restore(value, false)) : restore(value, key === 'html'),
  ]))
}

export function renderPickupInstructionsEmail(booking, settings) {
  return preserveEmailData(booking, settings, renderPickupInstructionsEmailContent)
}

export function renderBookingReceivedCustomerEmail(booking, settings) {
  return preserveEmailData(booking, settings, renderBookingReceivedCustomerEmailContent)
}

export function renderBookingReceivedTeamEmail(booking, settings) {
  return preserveEmailData(booking, settings, renderBookingReceivedTeamEmailContent)
}

export function renderBookingConfirmedEmail(booking, settings) {
  return preserveEmailData(booking, settings, renderBookingConfirmedEmailContent)
}

export function renderBookingRejectedEmail(booking, settings) {
  return preserveEmailData(booking, settings, renderBookingRejectedEmailContent)
}

// The published template owns prose/layout; the application owns validated data,
// quote snapshots, localization and variable-length booking detail tables.
const hostedRenderers = {
  'booking-received-customer': renderBookingReceivedCustomerEmail,
  'booking-received-team': renderBookingReceivedTeamEmail,
  'booking-confirmed': renderBookingConfirmedEmail,
  'booking-rejected': renderBookingRejectedEmail,
  'airport-pickup': renderPickupInstructionsEmail,
}

function languageCode(booking) {
  return isSpanish(booking) ? 'es' : isDutch(booking) ? 'nl' : 'en'
}

function localizeTemplateValue(value, booking, pickup = false) {
  if (pickup) return translatePickupInstructions(value, languageCode(booking))
  return isSpanish(booking) ? translateSpanish(value) : isDutch(booking) ? translateDutch(value) : value
}

export function hostedTemplateAlias(kind, language) {
  if (!hostedRenderers[kind]) throw new Error('Unknown hosted email template.')
  return `nextgen-${kind}-${language}-v1`
}

export function createHostedTemplateDefinition(kind, language = 'en') {
  if (kind === 'website-contact') {
    const rendered = renderContactNotificationEmail({ firstName: '{{{CUSTOMER_NAME}}}', lastName: '{{{CUSTOMER_LAST_NAME}}}', email: '{{{CUSTOMER_EMAIL}}}', contactMethod: '{{{CONTACT_METHOD}}}', phone: '{{{CUSTOMER_PHONE}}}', message: Array.from({ length: 7 }, (_, i) => `{{{MESSAGE_${i + 1}}}}`).join('') })
    const subject = rendered.subject.replaceAll('{{{CUSTOMER_NAME}}}', '{{{SUBJECT_CUSTOMER_NAME}}}').replaceAll('{{{CUSTOMER_LAST_NAME}}}', '{{{SUBJECT_CUSTOMER_LAST_NAME}}}')
    const keys = [...new Set([...`${rendered.html}\n${subject}`.matchAll(/\{\{\{([A-Z_0-9]+)\}\}\}/g)].map((match) => match[1]))]
    return { name: 'Next Gen website contact', alias: 'nextgen-website-contact-v1', from: 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>', reply_to: 'reservations@carsnextgen.com', subject, html: rendered.html, variables: keys.map((key) => ({ key, type: 'string' })) }
  }
  const preferredLanguage = { en: 'English', es: 'Spanish', nl: 'Dutch' }[language]
  if (!preferredLanguage || !hostedRenderers[kind]) throw new Error('Unknown email template or language.')
  const booking = {
    [definitionMode]: true,
    id: '{{{RESERVATION_NUMBER}}}',
    customerFirstName: '{{{CUSTOMER_NAME}}}',
    customerName: '{{{CUSTOMER_FULL_NAME}}}',
    rejectionReason: '{{{REJECTION_REASON}}}',
    pickupLocation: '{{{PICKUP_LOCATION}}}',
    preferredLanguage,
  }
  const settings = {
    companyName: '{{{COMPANY_NAME}}}', email: '{{{COMPANY_EMAIL}}}',
    phone: '{{{COMPANY_PHONE}}}', whatsapp: '{{{COMPANY_WHATSAPP}}}', address: '{{{COMPANY_ADDRESS}}}',
  }
  const rendered = hostedRenderers[kind](booking, settings)
  // Subject variables are plain text; body variables are HTML escaped.
  const subject = rendered.subject.replace(/\{\{\{([A-Z_]+)\}\}\}/g, '{{{SUBJECT_$1}}}')
  const keys = [...new Set([...`${rendered.html}\n${subject}`.matchAll(/\{\{\{([A-Z_0-9]+)\}\}\}/g)].map((match) => match[1]))]
  if (keys.length > 50) throw new Error('Resend template exceeds 50 variables.')
  return {
    name: `Next Gen ${kind} (${language.toUpperCase()})`,
    alias: hostedTemplateAlias(kind, language),
    from: 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>',
    reply_to: 'reservations@carsnextgen.com',
    subject, html: rendered.html,
    variables: keys.map((key) => ({ key, type: 'string', ...(key.startsWith('BOOKING_DETAILS_') ? { fallback_value: '' } : {}) })),
  }
}

export function prepareHostedEmail(kind, booking, settings) {
  if (kind === 'website-contact') {
    const values = { CUSTOMER_NAME: booking.firstName, CUSTOMER_LAST_NAME: booking.lastName, CUSTOMER_EMAIL: booking.email, CONTACT_METHOD: booking.contactMethod, CUSTOMER_PHONE: booking.phone }
    const variables = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, escapeHtml(compact(value))]))
    const message = escapeHtml(String(booking.message ?? ''))
    splitHostedHtml(message, 7).forEach((chunk, i) => { variables[`MESSAGE_${i + 1}`] = chunk })
    variables.SUBJECT_CUSTOMER_NAME = compact(booking.firstName)
    variables.SUBJECT_CUSTOMER_LAST_NAME = compact(booking.lastName)
    if (Object.values(variables).some((value) => value.length > 2000)) throw new Error('Contact message exceeds the hosted template variable capacity.')
    return { id: 'nextgen-website-contact-v1', variables }
  }
  const site = bookingSettings(settings)
  const pickup = kind === 'airport-pickup'
  if (pickup) { site.phone = site.pickupPhone || defaultSettings.pickupPhone; site.whatsapp = site.phone }
  const values = {
    RESERVATION_NUMBER: reservationNumber(booking),
    CUSTOMER_NAME: firstName(booking) || (pickup ? 'Guest' : ''),
    CUSTOMER_FULL_NAME: cleanText(booking.customerName || 'Customer', { max: 120 }),
    REJECTION_REASON: booking.rejectionReason || (isSpanish(booking)
      ? 'No pudimos aceptar esta solicitud para el vehículo, las fechas o los detalles seleccionados.'
      : 'We were unable to accept this request for the selected vehicle, dates, or booking details.'),
    PICKUP_DATE_TIME: `${formatDate(booking.pickupDate)} at ${formatTime(booking.pickupTime)}`,
    PICKUP_LOCATION: cleanText(booking.pickupLocation, { max: 180 }) || 'Aruba Airport (AUA) (Shuttle)',
    WHATSAPP_DIGITS: String(site.whatsapp || site.phone || '').replace(/\D/g, ''),
    COMPANY_NAME: site.companyName, COMPANY_EMAIL: site.email, COMPANY_PHONE: site.phone,
    COMPANY_WHATSAPP: site.whatsapp || site.phone || site.email, COMPANY_ADDRESS: site.address,
  }
  const definition = createHostedTemplateDefinition(kind, languageCode(booking))
  const variables = {}
  for (const [key, value] of Object.entries(values)) {
    // Names, references, addresses and custom messages are data, not prose.
    const localized = ['PICKUP_DATE_TIME', 'PICKUP_LOCATION'].includes(key)
      ? localizeTemplateValue(String(value), booking, pickup) : String(value)
    variables[key] = escapeHtml(localized)
    variables[`SUBJECT_${key}`] = normalizeSubject(localized)
  }
  if (!pickup) {
    const details = preserveEmailData(booking, settings, safe => ({ html: localizeTemplateValue(detailsSections(safe), safe) })).html
    const notice = kind === 'booking-confirmed' ? holidayNotice(booking).html : ''
    splitHostedHtml(`${notice}${details}`).forEach((chunk, i) => { variables[`BOOKING_DETAILS_${i + 1}`] = chunk })
  }
  return {
    id: definition.alias,
    variables: Object.fromEntries(definition.variables.map(({ key }) => {
      const value = variables[key]
      if (value === undefined || String(value).length > 2000) throw new Error(`Invalid hosted email variable: ${key}`)
      return [key, value]
    })),
  }
}

export function renderHostedReadyEmail(kind, booking, settings) {
  const renderer = hostedRenderers[kind]
  if (!renderer) throw new Error('Unknown hosted email template.')
  return { ...renderer(booking, settings), templateContext: { kind, booking, settings } }
}

export function listHostedTemplateDefinitions() {
  return [...Object.keys(hostedRenderers).flatMap((kind) => ['en', 'es', 'nl'].map((language) => createHostedTemplateDefinition(kind, language))), createHostedTemplateDefinition('website-contact')]
}

export function renderContactNotificationEmail(message) {
      const name = compact(`${message.firstName} ${message.lastName}`)
      const subject = `Website contact from ${name}`
      const html = `
        <div style="max-width:640px;margin:0 auto;border:1px solid #d9dee7;border-top:6px solid #ffd21f;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#15181d;">
          <div style="padding:24px 32px 18px;border-bottom:1px solid #edf0f4;">
            <table role="presentation" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
              <tr>
                <td width="82" valign="middle" style="width:82px;padding:0 12px 0 0;">
                  <img src="https://carsnextgen.com/assets/next-gen-logo-mark.png" width="82" alt="" style="display:block;width:82px;height:auto;border:0;outline:none;text-decoration:none;">
                </td>
                <td width="190" valign="middle" style="width:190px;padding:0;">
                  <img src="https://carsnextgen.com/assets/next-gen-logo-wordmark.png" width="190" alt="Next Gen Car Rental Aruba" style="display:block;width:190px;height:auto;border:0;outline:none;text-decoration:none;">
                </td>
              </tr>
            </table>
          </div>
          <div style="padding:26px 32px 32px;">
            <h1 style="margin:0 0 20px;font-size:30px;line-height:1.15;">New website contact</h1>
            <p><strong>Name:</strong> ${escapeHtml(name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(message.email)}</p>
            <p><strong>${escapeHtml(message.contactMethod)}:</strong> ${escapeHtml(message.phone)}</p>
            <p><strong>Message:</strong><br>${escapeHtml(message.message)}</p>
          </div>
        </div>
      `
      const text = `New website contact\n\nName: ${name}\nEmail: ${message.email}\n${message.contactMethod}: ${message.phone}\n\nMessage:\n${message.message}\n`
      return { subject, html, text }
}
