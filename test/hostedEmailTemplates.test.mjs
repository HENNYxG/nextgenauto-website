import test from 'node:test'
import assert from 'node:assert/strict'
import { createHostedTemplateDefinition, prepareHostedEmail, listHostedTemplateDefinitions, renderContactNotificationEmail, renderHostedReadyEmail, splitHostedHtml } from '../server/emailTemplates.mjs'
import { createEmailer } from '../server/emailer.mjs'
import { createBookingService } from '../server/bookingService.mjs'
import { publishedTemplateId, resendTemplateIds } from '../server/resendTemplateRegistry.mjs'

const booking = {
  id: 'synthetic-123', customerName: 'Alex Example', customerFirstName: 'Alex', customerLastName: 'Example',
  customerEmail: 'alex@example.test', customerPhone: '+1234567890', driverAge: 30,
  pickupDate: '2027-05-20', pickupTime: '10:30', returnDate: '2027-05-25', returnTime: '10:30',
  pickupLocation: 'Aruba Airport (AUA) (Shuttle)', returnLocation: 'Office', createdAt: '2026-11-12T15:00:00Z',
  vehicleName: 'SUV', days: 5, subtotalPrice: 300, estimatedTax: 21, totalPrice: 321,
  rejectionReason: 'No availability for your selected dates.', notes: 'Flight AA123', passengerCount: 2,
}
const kinds = ['booking-received-customer', 'booking-received-team', 'booking-confirmed', 'booking-rejected', 'airport-pickup']
const hydrate = (value, variables) => value.replace(/\{\{\{([A-Z_0-9]+)\}\}\}/g, (_, key) => variables[key])

test('hosted HTML boundaries preserve complete tags, escaped entities and Unicode characters', () => {
  const html = `<table>${'<tr><td>'.repeat(120)}${'&quot;😀'.repeat(400)}${'</td></tr>'.repeat(120)}</table>`
  const chunks = splitHostedHtml(html)
  assert.equal(chunks.join(''), html)
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 1900)
    assert.doesNotMatch(chunk, /<[^>]*$/)
    assert.doesNotMatch(chunk, /&[^;]*$/)
    if (chunk) assert.ok(!/[\uD800-\uDBFF]$/.test(chunk))
  }
})

test('all hosted templates retain existing HTML and subjects in each language', () => {
  for (const [language, preferredLanguage] of Object.entries({ en: 'English', es: 'Spanish', nl: 'Dutch' })) {
    for (const kind of kinds) {
      const current = { ...booking, preferredLanguage }
      const definition = createHostedTemplateDefinition(kind, language)
      const template = prepareHostedEmail(kind, current)
      const original = renderHostedReadyEmail(kind, current)
      assert.equal(hydrate(definition.html, template.variables), original.html, `${kind}/${language} HTML`)
      assert.equal(hydrate(definition.subject, template.variables), original.subject, `${kind}/${language} subject`)
      assert.ok(definition.variables.length <= 50)
      assert.ok(Object.values(template.variables).every((value) => value.length <= 2000))
    }
  }
  assert.equal(listHostedTemplateDefinitions().length, 16)
  assert.equal(Object.keys(resendTemplateIds).length, 16)
  for (const definition of listHostedTemplateDefinitions()) assert.match(publishedTemplateId(definition.alias), /^[0-9a-f-]{36}$/)
})

test('hosted contact notification retains content and escapes untrusted input', () => {
  const message = { firstName: 'Alex', lastName: 'Example', email: 'alex@example.test', contactMethod: 'Phone', phone: '+1234567890', message: '<script>no</script>' }
  const definition = createHostedTemplateDefinition('website-contact')
  const template = prepareHostedEmail('website-contact', message)
  const original = renderContactNotificationEmail(message)
  assert.equal(hydrate(definition.html, template.variables), original.html)
  assert.equal(hydrate(definition.subject, template.variables), original.subject)
  const longMessage = { ...message, message: '"'.repeat(2000) }
  assert.equal(hydrate(definition.html, prepareHostedEmail('website-contact', longMessage).variables), renderContactNotificationEmail(longMessage).html)
})

test('daily queue preserves old rendering, promotes hosted jobs and leaves scheduled IDs untouched', async () => {
  const items = new Map([
    ['old', { ...booking, id: 'old', status: 'confirmed', emailState: { pickupInstructions: { status: 'queued' } } }],
    ['new', { ...booking, id: 'new', status: 'confirmed', emailState: { pickupInstructions: { status: 'queued', contentMode: 'hosted' } } }],
    ['scheduled', { ...booking, id: 'scheduled', status: 'confirmed', emailState: { pickupInstructions: { status: 'scheduled', resendEmailId: 'preserve-me' } } }],
  ])
  const calls = []
  const store = {
    list: async () => [...items.values()], get: async (id) => items.get(id),
    update: async (id, patch) => { const next = { ...items.get(id), ...patch }; items.set(id, next); return next },
  }
  const emailer = { templateMode: 'hosted', schedulePickupInstructions: async (args) => { calls.push(args); return { id: `email-${args.booking.id}` } } }
  const service = createBookingService({ store, emailer, now: () => new Date('2027-05-10T12:00:00Z') })
  await service.processPickupInstructionsQueue()
  assert.deepEqual(calls.map(({ booking, contentMode, scheduledAt }) => [booking.id, contentMode, scheduledAt]), [
    ['old', 'inline', '2027-05-18T12:00:00.000Z'], ['new', 'hosted', '2027-05-18T12:00:00.000Z'],
  ])
  assert.equal(items.get('scheduled').emailState.pickupInstructions.resendEmailId, 'preserve-me')
  assert.equal(items.get('new').emailState.pickupInstructions.contentMode, 'hosted')
})

test('new long-range hosted reminders queue without submitting early to Resend', async () => {
  let saved = { ...booking, status: 'confirmed' }
  const store = { get: async () => saved, update: async (_, patch) => (saved = { ...saved, ...patch }) }
  const service = createBookingService({ store, emailer: { templateMode: 'hosted', schedulePickupInstructions: () => assert.fail('Must remain queued') }, now: () => new Date('2027-01-01T12:00:00Z') })
  await service.schedulePickupInstructions(booking.id)
  assert.equal(saved.emailState.pickupInstructions.status, 'queued')
  assert.equal(saved.emailState.pickupInstructions.contentMode, 'hosted')
  assert.equal(saved.emailState.pickupInstructions.resendEmailId, undefined)
})

test('hosted pickup request retains schedule/idempotency and can explicitly retain legacy rendering', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    calls.push({ body: JSON.parse(options.body), headers: options.headers })
    return Response.json({ id: 'synthetic-email' })
  })
  const emailer = createEmailer({ ENVIRONMENT: 'production', RESEND_API_KEY: 'test', RESEND_TEMPLATE_MODE: 'hosted' })
  const args = { booking, pickupEmail: renderHostedReadyEmail('airport-pickup', booking), scheduledAt: '2027-05-18T12:00:00Z', revision: 3 }
  await emailer.schedulePickupInstructions(args)
  await emailer.schedulePickupInstructions({ ...args, contentMode: 'inline' })
  assert.equal(calls[0].body.template.id, publishedTemplateId('nextgen-airport-pickup-en-v1'))
  assert.equal(calls[0].body.scheduled_at, args.scheduledAt)
  assert.equal(calls[0].headers['Idempotency-Key'], 'booking-pickup-instructions/synthetic-123/3')
  assert.equal(calls[0].body.html, undefined)
  assert.equal(calls[0].body.text, undefined)
  assert.equal(calls[0].body.subject, undefined)
  assert.ok(calls[1].body.html)
  assert.equal(calls[1].body.template, undefined)
})
