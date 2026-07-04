const defaultSettings = {
  companyName: 'Next Gen Car Rental Aruba',
  email: 'office@carsnextgen.com',
  phone: '+297 742 8545',
  whatsapp: '+297 742 8545',
  address: 'Hooiberg 26C, Santa Cruz, Aruba',
}

const yellow = '#ffd21f'
const yellowSoft = '#fff3bd'
const ink = '#15181d'
const text = '#343a46'
const muted = '#667085'
const line = '#d9dee7'
const lineSoft = '#edf0f4'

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
  return `$${amount.toLocaleString('en-US', {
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

function firstName(booking) {
  return compact(booking.customerFirstName || booking.customerName?.split(' ')[0] || '')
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

function vehicleName(booking) {
  return cleanText(booking.vehicleName || booking.carName || booking.vehicleCategory || 'Selected vehicle', { max: 120 })
}

function requestDate(booking) {
  return formatRequestDate(booking.createdAt || booking.updatedAt)
}

function flightValue(booking) {
  const flightBits = [booking.flightNumber, booking.airline].map((value) => cleanText(value, { max: 80 })).filter(Boolean)
  if (flightBits.length > 0) return flightBits.join(', ')
  if (booking.flightArrivalDate || booking.flightArrivalTime) {
    return `${formatDate(booking.flightArrivalDate)} at ${formatTime(booking.flightArrivalTime)}`
  }
  return 'Not provided'
}

function customerInfoRows(booking) {
  const rows = [
    ['First name', firstName(booking) || 'Not provided'],
    ['Full name', cleanText(booking.customerName, { max: 120 }) || 'Not provided'],
    ['Email', cleanText(booking.customerEmail, { max: 254 }) || 'Not provided'],
  ]
  if (booking.customerWhatsapp || booking.customerPhone) rows.push(['Phone / WhatsApp', cleanText(booking.customerWhatsapp || booking.customerPhone, { max: 80 })])
  if (booking.driverAge) rows.push(['Driver age', cleanText(booking.driverAge, { max: 20 })])
  rows.push(['Flight', flightValue(booking)])
  if (booking.notes) rows.push(['Notes', cleanText(booking.notes, { max: 500 })])
  return rows
}

function priceRows(booking) {
  const addonTotal = sumSelectedAddons(booking)
  const fallbackVehicleTotal = Number(booking.subtotalPrice || 0) - addonTotal
  const vehicleTotal = Number.isFinite(Number(booking.carTotal)) ? Number(booking.carTotal) : fallbackVehicleTotal
  return [
    ['Rental days', rentalDaysLabel(booking)],
    ['Vehicle rental', formatCurrency(vehicleTotal)],
    ['Add-ons', formatCurrency(addonTotal)],
    ['Subtotal', formatCurrency(booking.subtotalPrice)],
    ['Estimated taxes', formatCurrency(booking.estimatedTax)],
  ]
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
  const items = [
    ['Reservation', `#${reservationNumber(booking)}`],
    ['Request date', requestDate(booking)],
    ['Vehicle type', vehicleName(booking)],
  ]
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#fbfcfe;">
      <tr>
        ${items.map(([label, value], index) => `
          <td width="33.333%" valign="top" style="padding:14px;border-left:${index === 0 ? '0' : `1px solid ${lineSoft}`};">
            <div style="margin:0 0 5px;color:${muted};font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">${escapeHtml(label)}</div>
            <div style="color:${ink};font-size:13px;font-weight:900;line-height:1.35;word-break:break-word;">${escapeHtml(value)}</div>
          </td>
        `).join('')}
      </tr>
    </table>`
}

function sectionShell(title, bodyHtml) {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#ffffff;">
      <tr>
        <td style="border-bottom:1px solid ${lineSoft};background:#f8fafc;padding:12px 15px;color:${ink};font-size:14px;font-weight:900;line-height:1.35;">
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
      ${legs.map(([label, dateValue, locationLabel, locationValue], index) => `
        <tr>
          <td valign="top" width="118" style="border-top:${index === 0 ? '0' : `1px solid ${lineSoft}`};padding:16px;color:${ink};font-size:15px;font-weight:900;line-height:1.35;">${escapeHtml(label)}</td>
          <td valign="top" style="border-top:${index === 0 ? '0' : `1px solid ${lineSoft}`};padding:16px;color:${ink};">
            <div style="font-size:18px;font-weight:900;line-height:1.3;">${escapeHtml(dateValue)}</div>
            <div style="margin-top:10px;border:1px solid ${lineSoft};border-radius:10px;background:#f8fafc;padding:10px 11px;color:${text};font-size:14px;font-weight:800;line-height:1.45;word-break:break-word;">
              <span style="display:block;margin-bottom:3px;color:${muted};font-size:11px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;">${escapeHtml(locationLabel)}</span>
              ${escapeHtml(locationValue)}
            </div>
          </td>
        </tr>
      `).join('')}
    </table>`
  return sectionShell('Pickup and return', body)
}

function infoRowsSection(title, rows) {
  const body = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      ${rows.map(([label, value], index) => `
        <tr>
          <td valign="top" width="34%" style="border-top:${index === 0 ? '0' : `1px solid ${lineSoft}`};padding:12px 15px;color:${ink};font-size:14px;font-weight:850;line-height:1.45;">${escapeHtml(label)}</td>
          <td valign="top" style="border-top:${index === 0 ? '0' : `1px solid ${lineSoft}`};padding:12px 15px;color:${text};font-size:14px;line-height:1.45;word-break:break-word;">${escapeHtml(value || '-')}</td>
        </tr>
      `).join('')}
    </table>`
  return sectionShell(title, body)
}

function pricingSection(booking) {
  const rows = priceRows(booking)
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#ffffff;">
      <tr>
        <td style="border-bottom:1px solid ${lineSoft};background:#f8fafc;padding:12px 15px;color:${ink};font-size:14px;font-weight:900;line-height:1.35;">Pricing breakdown</td>
      </tr>
      ${rows.map(([label, value]) => `
        <tr>
          <td style="border-top:1px solid ${lineSoft};padding:11px 15px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
              <tr>
                <td style="color:${muted};font-size:14px;line-height:1.35;">${escapeHtml(label)}</td>
                <td align="right" style="color:${ink};font-size:14px;font-weight:850;line-height:1.35;">${escapeHtml(value)}</td>
              </tr>
            </table>
          </td>
        </tr>
      `).join('')}
      <tr>
        <td style="border-top:3px solid ${yellow};background:#fffdf2;padding:16px 15px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              <td style="color:${muted};font-size:13px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;">Estimated total</td>
              <td align="right" style="color:${ink};font-size:24px;font-weight:900;line-height:1.2;">${escapeHtml(estimatedTotal(booking))}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`
}

function detailsSections(booking) {
  return `${metaSection(booking)}${tripSection(booking)}${infoRowsSection('Customer information', customerInfoRows(booking))}${pricingSection(booking)}`
}

function statusCard({ tone = 'plain', marker = '', title, bodyHtml, importantHtml = '' }) {
  const styles = {
    received: {
      border: '#ead887',
      background: `${yellowSoft}`,
      backgroundImage: `radial-gradient(circle at 14% 18%, rgba(255, 210, 31, .62) 0%, rgba(255, 226, 99, .42) 32%, rgba(255, 244, 188, .18) 58%, rgba(255, 244, 188, 0) 78%),radial-gradient(circle at 92% 10%, rgba(255, 226, 99, .34) 0%, rgba(255, 238, 152, .16) 38%, rgba(255, 238, 152, 0) 64%),linear-gradient(135deg, #fff0a8 0%, #fff3bd 52%, #fff6d2 100%)`,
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
        <div style="width:56px;height:56px;border-radius:56px;background:${style.markBg || '#fff8d5'};color:${style.color};font-size:22px;font-weight:900;line-height:56px;text-align:center;">${marker}</div>
      </td>`
    : ''
  const important = importantHtml
    ? `<tr><td colspan="${hasMarker ? '2' : '1'}" style="padding-top:16px;">${importantHtml}</td></tr>`
    : ''
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;border:1px solid ${style.border};border-radius:16px;border-collapse:separate;background:${style.background};background-image:${style.backgroundImage};box-shadow:0 10px 24px rgba(16,24,40,.045);">
      <tr>
        <td style="padding:18px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              ${markerCell}
              <td valign="top">
                <h2 style="margin:0;color:${ink};font-size:24px;font-weight:900;line-height:1.25;">${escapeHtml(title)}</h2>
                <div style="margin:8px 0 0;color:${tone === 'received' ? '#263242' : text};font-size:14px;line-height:1.55;">${bodyHtml}</div>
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
  return `<div style="border:1px solid ${border};border-radius:10px;background:${background};padding:11px 12px;color:${color};font-size:13px;font-weight:850;line-height:1.45;">${escapeHtml(value)}</div>`
}

function emailLayout({ preheader, title, introHtml, statusHtml, booking, settings, finePrint, footerNote }) {
  const site = bookingSettings(settings)
  const safeTitle = escapeHtml(title)
  const footerContact = site.whatsapp || site.phone || site.email
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>${safeTitle}</title>
    <style>
      @media screen and (max-width: 600px) {
        .container { width: 100% !important; }
        .px { padding-left: 22px !important; padding-right: 22px !important; }
        .h1 { font-size: 28px !important; line-height: 1.15 !important; }
      }
    </style>
  </head>
  <body style="margin:0;background:#eef1f5;color:${ink};font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;">
    <div style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:transparent;">${escapeHtml(preheader)}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef1f5;padding:24px 10px;border-collapse:collapse;">
      <tr>
        <td align="center">
          <!--[if mso]><table role="presentation" width="640" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
          <table role="presentation" class="container" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border:1px solid ${line};border-collapse:separate;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="height:6px;background:${yellow};font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td class="px" style="padding:12px 42px 22px;border-bottom:1px solid ${lineSoft};">
                <div style="display:inline-block;margin:0 0 10px;border-bottom:2px solid ${yellow};color:#7b8494;font-size:8px;font-weight:750;letter-spacing:.06em;line-height:1.8;text-transform:uppercase;">${escapeHtml(site.companyName)}</div>
                <h1 class="h1" style="margin:8px 0 0;color:${ink};font-size:30px;font-weight:900;line-height:1.15;">${safeTitle}</h1>
                <p style="margin:16px 0 0;color:${muted};font-size:15px;line-height:1.55;">${introHtml}</p>
              </td>
            </tr>
            <tr>
              <td class="px" style="padding:28px 42px 34px;">
                ${statusHtml}
                ${detailsSections(booking)}
                <p style="margin:26px 0 0;border-top:1px solid ${lineSoft};padding-top:16px;color:${muted};font-size:11px;line-height:1.6;">${escapeHtml(finePrint)}</p>
                <p style="margin:18px 0 0;color:${muted};font-size:12px;line-height:1.6;">
                  <strong style="color:${ink};">${escapeHtml(site.companyName)}</strong><br>
                  ${escapeHtml(site.address)}<br>
                  ${escapeHtml(footerContact)}<br>
                  ${escapeHtml(site.email)}
                </p>
                ${footerNote ? `<p style="margin:10px 0 0;color:${muted};font-size:11px;line-height:1.55;">${escapeHtml(footerNote)}</p>` : ''}
                <p style="margin:10px 0 0;border-top:1px solid ${lineSoft};padding-top:12px;color:${muted};font-size:11px;line-height:1.55;">
                  You are receiving this email because a booking request was submitted with this address.<br>
                  <a href="mailto:${escapeHtml(site.email)}?subject=Unsubscribe" style="display:inline-block;margin-top:8px;color:${ink};font-weight:850;text-decoration:underline;">Unsubscribe</a>
                </p>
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

function createEmail({ subject, preheader, title, intro, introHtml, statusHtml, statusLines, booking, settings, finePrint, footerNote }) {
  return {
    subject: normalizeSubject(subject),
    html: emailLayout({ preheader, title, introHtml, statusHtml, booking, settings, finePrint, footerNote }),
    text: textBlock({ title, intro, statusLines, booking, settings, finePrint, footerNote }),
  }
}

export function renderBookingReceivedCustomerEmail(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  const headline = name ? `Hi ${name}, we received your booking request.` : 'Hi, we received your booking request.'
  const intro = `Thanks for choosing ${site.companyName}. We will review your request and reply within 24 hours.`
  const bodyHtml = `<strong style="color:${ink};font-weight:900;">This is not your booking confirmation.</strong> Our team is reviewing vehicle availability, dates, and pickup details. <span style="display:inline-block;border-radius:5px;background:#ffe173;padding:0 5px 1px;color:${ink};font-weight:900;line-height:1.25;white-space:nowrap;">We will reply within 24 hours.</span>`
  return createEmail({
    subject: `Booking request received #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: 'Your booking request has been received and is pending confirmation.',
    title: 'Booking request received',
    intro,
    introHtml: `Thanks for choosing ${escapeHtml(site.companyName)}. <strong style="color:${ink};font-weight:900;">We will review your request and reply within 24 hours.</strong>`,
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

export function renderBookingReceivedTeamEmail(booking, settings) {
  const site = bookingSettings(settings)
  const customer = cleanText(booking.customerName || 'Customer', { max: 120 })
  const intro = 'A customer submitted a booking request. Review the reservation details before confirming.'
  const bodyHtml = `<p style="margin:0;color:${text};font-size:14px;line-height:1.55;">Review the reservation details below and confirm availability before sending the customer a final confirmation.</p>`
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

export function renderBookingConfirmedEmail(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  const customerLine = name
    ? `Hi ${name}, your vehicle, dates, and pickup details are confirmed.`
    : 'Your vehicle, dates, and pickup details are confirmed.'
  const intro = 'Your booking request has been accepted and your reservation is confirmed.'
  const bringText = 'Please bring a valid driver license, matching ID or passport, and your payment method for the rental balance and security deposit.'
  const bodyHtml = `<p style="margin:0;color:${text};font-size:14px;line-height:1.55;">${escapeHtml(customerLine)}</p>`
  return createEmail({
    subject: `Booking confirmed #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: 'Your booking request has been confirmed.',
    title: 'Booking confirmed',
    intro,
    introHtml: escapeHtml(intro),
    statusHtml: statusCard({
      tone: 'green',
      marker: '&#10003;',
      title: 'Your reservation is confirmed.',
      bodyHtml,
      importantHtml: importantBox({ tone: 'green', text: bringText }),
    }),
    statusLines: [
      'Your reservation is confirmed.',
      customerLine,
      bringText,
    ],
    booking,
    settings,
    finePrint: 'Your reservation is confirmed for the details above. Contact us if any pickup, return, or customer information needs to change.',
  })
}

export function renderBookingRejectedEmail(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  const reason = booking.rejectionReason || 'We were unable to accept this request for the selected vehicle, dates, or booking details.'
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
      bodyHtml: `<p style="margin:0;color:${text};font-size:14px;line-height:1.55;">${escapeHtml(body)}</p>`,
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
