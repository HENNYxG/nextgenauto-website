import { prepareHostedEmail, renderContactNotificationEmail } from './emailTemplates.mjs'
import { publishedTemplateId } from './resendTemplateRegistry.mjs'

const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/
const transientStatusCodes = new Set([408, 409, 425, 429, 500, 502, 503, 504])

function compact(value) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function extractEmail(value) {
  const text = compact(value)
  const match = text.match(/<([^<>]+)>$/)
  return match ? match[1].trim() : text
}

function isValidEmail(value) {
  return emailPattern.test(extractEmail(value))
}

function recipients(value, { allowDisplayName = false } = {}) {
  const items = Array.isArray(value)
    ? value
    : String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const seen = new Set()
  return items.flatMap((item) => {
    const address = allowDisplayName ? extractEmail(item) : item
    const key = address.toLowerCase()
    if (!isValidEmail(address) || seen.has(key)) return []
    seen.add(key)
    return [item]
  })
}

function invalidRecipients(value, { allowDisplayName = false } = {}) {
  const items = Array.isArray(value)
    ? value
    : String(value || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  return items.filter((item) => !isValidEmail(allowDisplayName ? extractEmail(item) : item))
}

function envSettings(env = process.env) {
  return {
    companyName: env.COMPANY_NAME || 'Next Gen Car Rental Aruba',
    email: env.COMPANY_EMAIL || 'reservations@carsnextgen.com',
    phone: env.COMPANY_PHONE || '+297 7428545',
    whatsapp: env.COMPANY_WHATSAPP || env.COMPANY_PHONE || '+297 7428545',
    pickupPhone: env.PICKUP_PHONE || '+297 5614064',
    address: env.COMPANY_ADDRESS || 'Hooiberg 26C, Santa Cruz, Aruba',
  }
}

export function createSettingsFromEnv(env = process.env) {
  return envSettings(env)
}

export function createEmailer(env = process.env) {
  const templateMode = env.RESEND_TEMPLATE_MODE === 'hosted' ? 'hosted' : 'inline'
  const environment = String(env.ENVIRONMENT || env.NODE_ENV || env.CF_ENV || '').toLowerCase()
  const production = environment === 'production' || environment === 'prod'
  const explicitDryRun = env.RESEND_DRY_RUN === 'true' || env.EMAIL_DELIVERY_MODE === 'log'
  const dryRun = !production && (explicitDryRun || !env.RESEND_API_KEY)
  const defaultSenderEmail = 'reservations@carsnextgen.com'
  const defaultTeamEmail = 'reservations@carsnextgen.com'
  const defaultContactEmail = 'reservations@carsnextgen.com'
  const from = env.RESEND_FROM || `Next Gen Car Rental Aruba <${defaultSenderEmail}>`
  const replyTo = env.RESEND_REPLY_TO || defaultSenderEmail
  const teamTo = recipients(env.BOOKING_TEAM_EMAIL || defaultTeamEmail)
  const contactTo = recipients(env.CONTACT_TEAM_EMAIL || defaultContactEmail)
  const emailOverrideAllowed = !production || env.ALLOW_EMAIL_TO_OVERRIDE === 'true' || env.EMAIL_DELIVERY_MODE === 'override'
  const hasOverrideTo = emailOverrideAllowed && compact(env.EMAIL_TO_OVERRIDE) !== ''
  const overrideTo = recipients(env.EMAIL_TO_OVERRIDE)
  const timeoutMs = Number(env.EMAIL_TIMEOUT_MS || 8000)

  function configurationError(message) {
    return Object.assign(new Error(message), { statusCode: 503, configurationError: true })
  }

  function assertReady() {
    if (dryRun) return
    if (explicitDryRun && production) throw configurationError('Email dry-run is disabled in production.')
    if (!env.RESEND_API_KEY) throw configurationError('RESEND_API_KEY is not configured.')
    if (!isValidEmail(from)) throw configurationError('RESEND_FROM must use a verified email address.')
    if (!isValidEmail(replyTo)) throw configurationError('RESEND_REPLY_TO must be a valid email address.')
    if (teamTo.length === 0) throw configurationError('BOOKING_TEAM_EMAIL must include at least one valid recipient.')
    if (contactTo.length === 0) throw configurationError('CONTACT_TEAM_EMAIL must include at least one valid recipient.')
  }

  async function wait(ms) {
    await new Promise((resolve) => setTimeout(resolve, ms))
  }

  async function fetchWithTimeout(url, options) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 8000)
    try {
      return await fetch(url, { ...options, signal: controller.signal })
    } finally {
      clearTimeout(timeout)
    }
  }

  async function sendEmail({ to, subject, html, text, tags = [], idempotencyKey, scheduledAt, templateContext, contentMode = templateMode }) {
    assertReady()
    const finalTo = hasOverrideTo ? overrideTo : recipients(to)
    const invalidTo = hasOverrideTo ? invalidRecipients(env.EMAIL_TO_OVERRIDE) : invalidRecipients(to)
    if (invalidTo.length > 0 || finalTo.length === 0) {
      throw Object.assign(new Error('Email recipient list is empty or invalid.'), { statusCode: 400, details: { invalidRecipients: invalidTo } })
    }
    const payload = {
      from,
      to: finalTo,
      subject,
      html,
      text,
      reply_to: replyTo,
      tags,
    }
    if (contentMode === 'hosted') {
      if (!templateContext) throw configurationError('Hosted email template context is missing.')
      payload.template = prepareHostedEmail(templateContext.kind, templateContext.booking, templateContext.settings)
      payload.template.id = publishedTemplateId(payload.template.id)
      delete payload.html
      delete payload.text
      delete payload.subject
    }
    if (scheduledAt) payload.scheduled_at = scheduledAt
    if (dryRun) {
      console.log('[email dry-run]', JSON.stringify({ to: finalTo, subject }, null, 2))
      return { skipped: true, reason: env.RESEND_API_KEY ? 'dry-run' : 'missing RESEND_API_KEY', to: finalTo, subject }
    }
    const headers = {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    }
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey

    let lastError = null
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetchWithTimeout('https://api.resend.com/emails', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        })
        const body = await response.json().catch(() => ({}))
        if (response.ok) return body
        const error = Object.assign(new Error(body?.message || 'Resend email failed.'), { statusCode: response.status, details: body })
        if (!transientStatusCodes.has(response.status) || attempt === 2) throw error
        lastError = error
      } catch (error) {
        lastError = error
        if (error?.statusCode && !transientStatusCodes.has(error.statusCode)) throw error
        if (attempt === 2) throw Object.assign(new Error(error?.name === 'AbortError' ? 'Resend email timed out.' : (error?.message || 'Resend email failed.')), {
          statusCode: error?.statusCode || 502,
          details: error?.details || null,
        })
      }
      await wait(300 * (attempt + 1))
    }
    throw lastError || Object.assign(new Error('Resend email failed.'), { statusCode: 502 })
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
    templateMode,
    assertReady,
    async sendBookingReceived({ booking, customerEmail, teamEmail }) {
      assertReady()
      const [customerResult, teamResult] = await Promise.allSettled([
        sendEmail({
          to: booking.customerEmail,
          subject: customerEmail.subject,
          html: customerEmail.html,
          templateContext: customerEmail.templateContext,
          text: customerEmail.text,
          tags: [{ name: 'category', value: 'booking_received_customer' }],
          idempotencyKey: `booking-received-customer/${booking.id}`,
        }),
        sendEmail({
          to: teamTo,
          subject: teamEmail.subject,
          html: teamEmail.html,
          templateContext: teamEmail.templateContext,
          text: teamEmail.text,
          tags: [{ name: 'category', value: 'booking_received_team' }],
          idempotencyKey: `booking-received-team/${booking.id}`,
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
        templateContext: confirmationEmail.templateContext,
        text: confirmationEmail.text,
        tags: [{ name: 'category', value: 'booking_confirmed' }],
        idempotencyKey: `booking-confirmed/${booking.id}`,
      })
    },
    async sendBookingCancelled({ booking, cancellationEmail }) {
      return sendEmail({
        to: booking.customerEmail, subject: cancellationEmail.subject,
        html: cancellationEmail.html, text: cancellationEmail.text, contentMode: 'inline',
        tags: [{ name: 'category', value: 'booking_cancelled' }],
        idempotencyKey: `booking-cancelled/${booking.id}/${booking.cancellationRevision || 1}`,
      })
    },
    async sendBookingRejected({ booking, rejectionEmail }) {
      return sendEmail({
        to: booking.customerEmail,
        subject: rejectionEmail.subject,
        html: rejectionEmail.html,
        templateContext: rejectionEmail.templateContext,
        text: rejectionEmail.text,
        tags: [{ name: 'category', value: 'booking_rejected' }],
        idempotencyKey: `booking-rejected/${booking.id}`,
      })
    },
    async schedulePickupInstructions({ booking, pickupEmail, scheduledAt, revision = 1, contentMode = templateMode, deliveryKind = 'reminder' }) {
      return sendEmail({
        to: booking.customerEmail,
        subject: pickupEmail.subject,
        html: pickupEmail.html,
        templateContext: pickupEmail.templateContext,
        text: pickupEmail.text,
        tags: [{ name: 'category', value: 'airport_pickup_instructions' }],
        idempotencyKey: `${deliveryKind === 'early' ? 'booking-pickup-early' : 'booking-pickup-instructions'}/${booking.id}/${revision}`,
        scheduledAt,
        contentMode,
      })
    },
    async cancelScheduledEmail(emailId) {
      assertReady()
      const id = compact(emailId)
      if (!id) throw Object.assign(new Error('A scheduled email ID is required.'), { statusCode: 400 })
      if (dryRun) return { skipped: true, reason: 'dry-run', id }
      const response = await fetchWithTimeout(`https://api.resend.com/emails/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw Object.assign(new Error(body?.message || 'Unable to cancel scheduled email.'), {
        statusCode: response.status,
        details: body,
      })
      return body
    },
    async sendCrashAlert({ subject, html, text, idempotencyKey }) {
      return sendEmail({
        to: teamTo, subject, html, text, contentMode: 'inline',
        tags: [{ name: 'category', value: 'website_crash' }],
        idempotencyKey,
      })
    },
    async sendBookingProblemAlert({ subject, html, text, idempotencyKey }) {
      return sendEmail({
        to: teamTo, subject, html, text, contentMode: 'inline',
        tags: [{ name: 'category', value: 'booking_problem' }],
        idempotencyKey,
      })
    },
    async sendContactMessage(message) {
      const { subject, html, text } = renderContactNotificationEmail(message)
      return sendEmail({
        to: contactTo,
        subject,
        html,
        text,
        templateContext: { kind: 'website-contact', booking: message },
        tags: [{ name: 'category', value: 'website_contact' }],
      })
    },
  }
}
