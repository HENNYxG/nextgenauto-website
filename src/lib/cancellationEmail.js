const escape = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const copy = {
  English: { lang: 'en', title: 'Reservation cancelled', intro: 'Your reservation has been cancelled. The details of the cancelled reservation are below.', reference: 'Reservation', vehicle: 'Vehicle', pickup: 'Pickup', ret: 'Return', reason: 'Reason for cancellation', help: 'If you have any questions, please contact us on WhatsApp at {whatsapp}.', hello: 'Hello' },
  Spanish: { lang: 'es', title: 'Reserva cancelada', intro: 'Su reserva ha sido cancelada. Los detalles de la reserva cancelada se muestran a continuación.', reference: 'Reserva', vehicle: 'Vehículo', pickup: 'Recogida', ret: 'Devolución', reason: 'Motivo de la cancelación', help: 'Si tiene alguna pregunta, contáctenos por WhatsApp al {whatsapp}.', hello: 'Hola' },
  Dutch: { lang: 'nl', title: 'Reservering geannuleerd', intro: 'Uw reservering is geannuleerd. Hieronder vindt u de gegevens van de geannuleerde reservering.', reference: 'Reservering', vehicle: 'Voertuig', pickup: 'Ophalen', ret: 'Terugbrengen', reason: 'Reden voor annulering', help: 'Heeft u vragen? Neem contact met ons op via WhatsApp op {whatsapp}.', hello: 'Hallo' },
}
export function renderBookingCancelledEmail(booking, settings = {}) {
  const c = copy[booking.preferredLanguage] || copy.English
  const company = settings.companyName || 'Next Gen Car Rental Aruba'
  const email = settings.email || 'reservations@carsnextgen.com'
  const phone = settings.whatsapp || settings.phone || '+297 7428545'
  const help = c.help.replaceAll('{whatsapp}', phone)
  const ref = String(booking.id).toUpperCase()
  const dateTime = (date, time) => {
    const dateValue = new Date(`${date}T00:00:00Z`)
    const formatted = Number.isFinite(dateValue.getTime()) ? dateValue.toLocaleDateString({ en: 'en-US', es: 'es-ES', nl: 'nl-NL' }[c.lang], { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }) : date
    return `${formatted || '-'}${time ? ` · ${time}` : ''}`
  }
  const rows = [[c.reference, `#${ref}`], [c.vehicle, booking.vehicleName || booking.carName || booking.vehicleCategory || '-'], [c.pickup, dateTime(booking.pickupDate, booking.pickupTime)], [c.ret, dateTime(booking.returnDate, booking.returnTime)]]
  const reason = String(booking.cancelledReason || '').trim()
  const greeting = `${c.hello}${booking.customerFirstName ? ` ${booking.customerFirstName}` : ''},`
  const text = [c.title, '', greeting, c.intro, '', ...rows.map(([label, value]) => `${label}: ${value}`), ...(reason ? ['', `${c.reason}: ${reason}`] : []), '', help, company, email, phone].join('\n')
  const subject = `${c.title} #${ref} | ${company}`.replace(/[\r\n]+/g, ' ')
  const html = `<!doctype html><html lang="${c.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(c.title)}</title></head><body style="margin:0;background:#f5f6f8;font-family:Arial,sans-serif;color:#15181d"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:auto;background:#fff;border:1px solid #d9dee7;border-radius:18px"><tr><td style="padding:28px;border-top:8px solid #ffd21f;border-radius:18px"><img src="https://carsnextgen.com/assets/next-gen-logo-wordmark.png" width="190" alt="${escape(company)}" style="max-width:100%;height:auto"><h1 style="font-size:26px;margin:28px 0 18px">${escape(c.title)}</h1><p>${escape(greeting)}</p><p style="line-height:1.6">${escape(c.intro)}</p><table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:24px 0">${rows.map(([label, value]) => `<tr><th scope="row" align="left" style="padding:12px 8px;border-bottom:1px solid #edf0f4;font-size:14px">${escape(label)}</th><td style="padding:12px 8px;border-bottom:1px solid #edf0f4;font-size:14px">${escape(value)}</td></tr>`).join('')}</table>${reason ? `<h2 style="font-size:16px">${escape(c.reason)}</h2><p style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6">${escape(reason)}</p>` : ''}<p style="line-height:1.6;margin-top:28px">${escape(help)}</p><p style="line-height:1.7;color:#667085">${escape(company)}<br>${escape(email)}<br>${escape(phone)}</p></td></tr></table></td></tr></table></body></html>`
  return { subject, html, text }
}
