const defaultSettings = {
  companyName: 'Next Gen Auto',
  email: 'office@carsnextgen.com',
  phone: '+297 742 8545',
  whatsapp: '+297 742 8545',
  address: 'Hooiberg 26C, Santa Cruz, Aruba',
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
  const text = compact(String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' '))
  if (!max || text.length <= max) return text
  return `${text.slice(0, Math.max(0, max - 3)).trimEnd()}...`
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

function addonLines(booking) {
  const addons = selectedAddons(booking)
  if (addons.length === 0) return [{ label: 'Add-ons', value: '$0' }]
  return addons.map((addon) => ({
    label: addon.label || addon.name || addon.id,
    value: formatCurrency(addon.total),
  }))
}

function bookingDetails(booking) {
  const rows = [
    ['Vehicle', cleanText(booking.vehicleName || booking.carName || 'Selected vehicle')],
    ['Pickup', `${formatDate(booking.pickupDate)} at ${formatTime(booking.pickupTime)}`],
    ['Pickup location', cleanText(booking.pickupLocation)],
    ['Return', `${formatDate(booking.returnDate)} at ${formatTime(booking.returnTime)}`],
    ['Return location', cleanText(booking.returnLocation || booking.pickupLocation)],
    ['Customer', cleanText(booking.customerName, { max: 120 })],
    ['Email', cleanText(booking.customerEmail, { max: 254 })],
  ]
  if (booking.customerWhatsapp || booking.customerPhone) rows.push(['Phone / WhatsApp', cleanText(booking.customerWhatsapp || booking.customerPhone, { max: 80 })])
  if (booking.driverAge) rows.push(['Driver age', cleanText(booking.driverAge, { max: 20 })])
  if (booking.flightArrivalDate) rows.push(['Flight arrival', `${formatDate(booking.flightArrivalDate)} at ${formatTime(booking.flightArrivalTime)}`])
  if (booking.flightNumber) rows.push(['Flight number', cleanText(booking.flightNumber, { max: 40 })])
  if (booking.airline) rows.push(['Airline', cleanText(booking.airline, { max: 80 })])
  if (booking.notes) rows.push(['Notes', cleanText(booking.notes, { max: 500 })])
  return rows
}

function priceLines(booking) {
  return [
    ['Vehicle rental', formatCurrency(booking.carTotal ?? (booking.subtotalPrice || 0) - (booking.addonTotalPrice || 0))],
    ...addonLines(booking).map((row) => [row.label, row.value]),
    ['Subtotal', formatCurrency(booking.subtotalPrice)],
    ['Estimated taxes', formatCurrency(booking.estimatedTax)],
    ['Estimated total', formatCurrency(booking.totalPrice)],
  ]
}

function rowsTable(rows, { strongLast = false } = {}) {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;line-height:1.45;">
      ${rows.map(([label, value], index) => {
        const isLast = strongLast && index === rows.length - 1
        const border = index === 0 ? '' : 'border-top:1px solid #e5e7eb;'
        return `
          <tr>
            <td width="38%" style="padding:11px 0;color:#64748b;${border}vertical-align:top;">${escapeHtml(label)}</td>
            <td width="62%" align="right" style="padding:11px 0;color:#0f172a;${border}vertical-align:top;word-break:break-word;${isLast ? 'font-weight:700;font-size:17px;' : ''}">${escapeHtml(value)}</td>
          </tr>`
      }).join('')}
    </table>`
}

function sectionTitle(label) {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-top:18px;">
      <tr>
        <td style="padding:0 0 8px;color:#0f172a;font-size:15px;font-weight:700;line-height:1.4;">${escapeHtml(label)}</td>
      </tr>
    </table>`
}

function detailsAndPricing(booking) {
  return `${sectionTitle('Booking details')}${rowsTable(bookingDetails(booking))}
    ${sectionTitle('Pricing breakdown')}${rowsTable(priceLines(booking), { strongLast: true })}`
}

function actionBox({ tone = 'blue', title, body }) {
  const tones = {
    blue: ['#eff6ff', '#1e3a8a', '#bfdbfe'],
    green: ['#ecfdf5', '#065f46', '#bbf7d0'],
    red: ['#fef2f2', '#991b1b', '#fecaca'],
  }
  const [background, color, border] = tones[tone] || tones.blue
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;border-collapse:collapse;">
      <tr>
        <td style="background:${background};border:1px solid ${border};border-radius:8px;color:${color};font-size:14px;line-height:1.6;padding:16px;word-break:break-word;">
          <strong>${escapeHtml(title)}</strong><br>${escapeHtml(body)}
        </td>
      </tr>
    </table>`
}

function layout({ preheader, title, intro, greeting, booking, settings, children, footerNote }) {
  const site = bookingSettings(settings)
  const contact = site.whatsapp || site.phone || site.email
  const safeTitle = escapeHtml(title)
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
        .px { padding-left: 20px !important; padding-right: 20px !important; }
        .h1 { font-size: 24px !important; line-height: 1.2 !important; }
      }
    </style>
  </head>
  <body style="margin:0;background:#f4f7fb;color:#0f172a;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;">
    <div style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:transparent;">${escapeHtml(preheader)}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7fb;padding:24px 10px;">
      <tr>
        <td align="center">
          <!--[if mso]><table role="presentation" width="640" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
          <table role="presentation" class="container" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border:1px solid #dbe3ef;border-collapse:separate;border-radius:8px;overflow:hidden;">
            <tr>
              <td class="px" style="background:#102033;color:#ffffff;padding:30px 32px;">
                <div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#b9d6ff;">${escapeHtml(site.companyName)}</div>
                <h1 class="h1" style="margin:10px 0 0;font-size:28px;line-height:1.2;font-weight:700;">${safeTitle}</h1>
                <p style="margin:12px 0 0;color:#d9e8ff;font-size:15px;line-height:1.65;">${escapeHtml(intro)}</p>
              </td>
            </tr>
            <tr>
              <td class="px" style="padding:28px 32px;">
                <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#334155;">${escapeHtml(greeting)}</p>
                <div style="display:inline-block;margin-bottom:18px;border-radius:999px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;padding:8px 12px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;">Reservation #${escapeHtml(reservationNumber(booking))}</div>
                ${children}
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:28px;border-collapse:collapse;">
                  <tr>
                    <td style="border-top:1px solid #e5e7eb;padding-top:18px;color:#475569;font-size:13px;line-height:1.6;word-break:break-word;">
                      <strong>${escapeHtml(site.companyName)}</strong><br>
                      ${escapeHtml(site.address)}<br>
                      ${escapeHtml(contact)}<br>
                      ${escapeHtml(site.email)}
                      ${footerNote ? `<p style="margin:14px 0 0;">${escapeHtml(footerNote)}</p>` : ''}
                    </td>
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

function textBlock({ title, intro, greeting, booking, settings, extraLines = [] }) {
  const site = bookingSettings(settings)
  const lines = [
    title,
    '',
    greeting,
    intro,
    '',
    `Reservation: #${reservationNumber(booking)}`,
    '',
    'Booking details:',
    ...bookingDetails(booking).map(([label, value]) => `${label}: ${value || '-'}`),
    '',
    'Pricing:',
    ...priceLines(booking).map(([label, value]) => `${label}: ${value}`),
    ...extraLines,
    '',
    site.companyName,
    site.address,
    site.whatsapp || site.phone || site.email,
    site.email,
  ]
  return `${lines.map((line) => (line === '' ? '' : textLine(line))).join('\n')}\n`
}

function createEmail({ subject, preheader, title, intro, greeting, booking, settings, children, footerNote, extraTextLines }) {
  return {
    subject: normalizeSubject(subject),
    html: layout({ preheader, title, intro, greeting, booking, settings, children, footerNote }),
    text: textBlock({ title, intro, greeting, booking, settings, extraLines: extraTextLines }),
  }
}

export function renderBookingReceivedCustomerEmail(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  const greeting = name ? `Hi ${name}, we received your booking request.` : 'Hi, we received your booking request.'
  return createEmail({
    subject: `Booking request received #${reservationNumber(booking)} - ${site.companyName}`,
    preheader: 'Your booking request has been received and is pending confirmation.',
    title: 'Booking request received',
    intro: `Thanks for choosing ${site.companyName}. We will confirm availability within 24 hours.`,
    greeting,
    booking,
    settings,
    children: `${detailsAndPricing(booking)}
      ${actionBox({
        title: 'Pending confirmation',
        body: 'This is not the final confirmation yet. Our team is reviewing the vehicle, dates, and pickup details now.',
      })}`,
    extraTextLines: ['', 'Status: Pending confirmation. We will confirm availability within 24 hours.'],
  })
}

export function renderBookingReceivedTeamEmail(booking, settings) {
  const site = bookingSettings(settings)
  return createEmail({
    subject: `New booking request #${reservationNumber(booking)} - ${booking.customerName || 'Customer'}`,
    preheader: 'A new booking request is ready for review.',
    title: 'New booking request',
    intro: 'A customer submitted a booking request. Review it in the admin dashboard and accept or reject it.',
    greeting: `${booking.customerName || 'A customer'} submitted a request for ${booking.vehicleName || booking.carName || 'a vehicle'}.`,
    booking,
    settings,
    children: detailsAndPricing(booking),
    extraTextLines: ['', `Team action: review this request in ${site.companyName} admin.`],
  })
}

export function renderBookingConfirmedEmail(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  return createEmail({
    subject: `Booking confirmed #${reservationNumber(booking)} - ${site.companyName}`,
    preheader: 'Your booking request has been confirmed.',
    title: 'Booking confirmed',
    intro: 'Good news. Your booking request has been accepted and your reservation is confirmed.',
    greeting: name ? `Hi ${name}, your reservation is confirmed.` : 'Hi, your reservation is confirmed.',
    booking,
    settings,
    children: `${detailsAndPricing(booking)}
      ${actionBox({
        tone: 'green',
        title: 'What to bring',
        body: 'Please bring a valid driver license, matching ID or passport, and your payment method for the rental balance and security hold.',
      })}`,
    extraTextLines: ['', 'What to bring: valid driver license, matching ID or passport, and payment method for the rental balance and security hold.'],
  })
}

export function renderBookingRejectedEmail(booking, settings) {
  const site = bookingSettings(settings)
  const name = firstName(booking)
  const reason = booking.rejectionReason || 'We were unable to accept this request for the selected vehicle, dates, or booking details.'
  return createEmail({
    subject: `Booking request update #${reservationNumber(booking)} - ${site.companyName}`,
    preheader: 'We could not accept your booking request at this time.',
    title: 'Booking request update',
    intro: 'Unfortunately, your booking request could not be accepted at this time.',
    greeting: name ? `Hi ${name}, we are sorry we could not accept this request.` : 'Hi, we are sorry we could not accept this request.',
    booking,
    settings,
    children: `${detailsAndPricing(booking)}
      ${actionBox({
        tone: 'red',
        title: 'Reason',
        body: reason,
      })}`,
    footerNote: 'Please contact us if you would like help choosing another vehicle or date.',
    extraTextLines: ['', `Reason: ${reason}`, 'Please contact us if you would like help choosing another vehicle or date.'],
  })
}
