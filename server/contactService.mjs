function compact(value, max = 1000) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function validEmail(value) {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)
}

export async function submitContactMessage(payload, emailer) {
  const message = {
    firstName: compact(payload?.firstName, 80),
    lastName: compact(payload?.lastName, 80),
    email: compact(payload?.email, 254),
    phone: compact(payload?.phone, 80),
    contactMethod: compact(payload?.contactMethod, 30),
    message: compact(payload?.message, 2000),
  }
  const missing = ['firstName', 'lastName', 'email', 'phone', 'contactMethod', 'message'].filter((key) => !message[key])
  if (missing.length > 0) throw Object.assign(new Error(`Missing required contact fields: ${missing.join(', ')}`), { statusCode: 400 })
  if (!validEmail(message.email)) throw Object.assign(new Error('Enter a valid email address.'), { statusCode: 400 })
  if (!['WhatsApp', 'Phone'].includes(message.contactMethod)) {
    throw Object.assign(new Error('Contact method must be WhatsApp or Phone.'), { statusCode: 400 })
  }
  emailer.assertReady?.()
  await emailer.sendContactMessage(message)
  return { ok: true }
}
