function recipients(value) {
  if (Array.isArray(value)) return value.filter(Boolean)
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function envSettings(env = process.env) {
  return {
    companyName: env.COMPANY_NAME || 'Next Gen Auto',
    email: env.COMPANY_EMAIL || 'office@carsnextgen.com',
    phone: env.COMPANY_PHONE || '+297 742 8545',
    whatsapp: env.COMPANY_WHATSAPP || env.COMPANY_PHONE || '+297 742 8545',
    address: env.COMPANY_ADDRESS || 'Hooiberg 26C, Santa Cruz, Aruba',
  }
}

export function createSettingsFromEnv(env = process.env) {
  return envSettings(env)
}

export function createEmailer(env = process.env) {
  const dryRun = env.RESEND_DRY_RUN === 'true' || env.EMAIL_DELIVERY_MODE === 'log' || !env.RESEND_API_KEY
  const from = env.RESEND_FROM || `Next Gen Auto <office@carsnextgen.com>`
  const replyTo = env.RESEND_REPLY_TO || env.COMPANY_EMAIL || 'office@carsnextgen.com'
  const teamTo = recipients(env.BOOKING_TEAM_EMAIL || env.COMPANY_EMAIL || 'office@carsnextgen.com')
  const overrideTo = recipients(env.EMAIL_TO_OVERRIDE)

  async function sendEmail({ to, subject, html, text, tags = [] }) {
    const finalTo = overrideTo.length > 0 ? overrideTo : recipients(to)
    const payload = {
      from,
      to: finalTo,
      subject,
      html,
      text,
      reply_to: replyTo,
      tags,
    }
    if (dryRun) {
      console.log('[email dry-run]', JSON.stringify({ to: finalTo, subject }, null, 2))
      return { skipped: true, reason: env.RESEND_API_KEY ? 'dry-run' : 'missing RESEND_API_KEY', to: finalTo, subject }
    }
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw Object.assign(new Error(body?.message || 'Resend email failed.'), { statusCode: response.status, details: body })
    }
    return body
  }

  async function settle(label, task) {
    const result = await task
    if (result.status === 'fulfilled') return result.value
    return {
      failed: true,
      message: result.reason?.message || `${label} email failed.`,
      statusCode: result.reason?.statusCode || 500,
      details: result.reason?.details || null,
    }
  }

  return {
    async sendBookingReceived({ booking, customerEmail, teamEmail }) {
      const [customerResult, teamResult] = await Promise.allSettled([
        sendEmail({
          to: booking.customerEmail,
          subject: customerEmail.subject,
          html: customerEmail.html,
          text: customerEmail.text,
          tags: [{ name: 'category', value: 'booking_received_customer' }],
        }),
        sendEmail({
          to: teamTo,
          subject: teamEmail.subject,
          html: teamEmail.html,
          text: teamEmail.text,
          tags: [{ name: 'category', value: 'booking_received_team' }],
        }),
      ])
      const customer = await settle('Customer booking received', customerResult)
      const team = await settle('Team booking received', teamResult)
      return { customer, team }
    },
    async sendBookingConfirmed({ booking, confirmationEmail }) {
      return sendEmail({
        to: booking.customerEmail,
        subject: confirmationEmail.subject,
        html: confirmationEmail.html,
        text: confirmationEmail.text,
        tags: [{ name: 'category', value: 'booking_confirmed' }],
      })
    },
    async sendBookingRejected({ booking, rejectionEmail }) {
      return sendEmail({
        to: booking.customerEmail,
        subject: rejectionEmail.subject,
        html: rejectionEmail.html,
        text: rejectionEmail.text,
        tags: [{ name: 'category', value: 'booking_rejected' }],
      })
    },
  }
}
