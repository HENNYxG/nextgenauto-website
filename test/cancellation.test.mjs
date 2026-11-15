import test from 'node:test'
import assert from 'node:assert/strict'
import { createBookingService, applyBookingPatch } from '../server/bookingService.mjs'
import { renderBookingCancelledEmail } from '../server/cancellationEmail.mjs'
import { createEmailer } from '../server/emailer.mjs'
const booking = { id: 'cancel-test', status: 'confirmed', vehicleName: 'Compact', customerFirstName: 'Jane', customerEmail: 'jane@example.com', pickupDate: '2026-11-20', pickupTime: '08:00', returnDate: '2026-11-27', returnTime: '08:00', preferredLanguage: 'English', emailState: { pickupInstructions: { status: 'scheduled', resendEmailId: 'pickup-1' } }, events: [] }
function setup({ fail = false, preview = false } = {}) {
  let row = structuredClone(booking), sends = 0, cancels = 0, failure = fail
  const store = { async get() { return structuredClone(row) }, async update(id, patch) { row = { ...row, ...structuredClone(patch) }; return structuredClone(row) } }
  const service = createBookingService({ store, emailer: { async cancelScheduledEmail() { cancels++ }, async sendBookingCancelled({ booking: b, cancellationEmail }) { sends++; assert.equal(b.status, 'cancelled'); assert.match(cancellationEmail.text, /Reservation cancelled/); if (failure) throw new Error('provider unavailable'); return preview ? { skipped: true, reason: 'dry-run' } : { id: 'cancel-email-1' } } }, now: () => new Date('2026-11-14T20:00:00Z') })
  return { service, store, counts: () => ({ sends, cancels }), recover: () => { failure = false } }
}
test('cancelling with email saves reason, cancels pickup instructions and sends once', async () => {
  const x = setup()
  const saved = await x.service.updateBookingStatus(booking.id, { status: 'cancelled', cancelledReason: 'Customer requested cancellation.', sendCancellationEmail: true, actor: 'admin@example.com' })
  assert.equal(saved.status, 'cancelled'); assert.equal(saved.cancelledReason, 'Customer requested cancellation.')
  assert.equal(saved.emailState.pickupInstructions.status, 'cancelled'); assert.equal(saved.emailState.cancellation.status, 'sent')
  assert.equal(saved.emailState.cancellation.resendEmailId, 'cancel-email-1'); assert.equal(saved.cancelledBy, 'admin@example.com')
  await x.service.updateBookingStatus(booking.id, { status: 'cancelled', sendCancellationEmail: true })
  assert.deepEqual(x.counts(), { sends: 1, cancels: 1 })
  await assert.rejects(x.service.retryCancellationEmail(booking.id), { statusCode: 409 })
})
test('unchecked notification cancels without sending and dry run is never labelled sent', async () => {
  const x = setup(); const saved = await x.service.updateBookingStatus(booking.id, { status: 'cancelled', sendCancellationEmail: false })
  assert.equal(saved.emailState.cancellation.status, 'not_requested'); assert.equal(x.counts().sends, 0)
  const y = setup({ preview: true }); const preview = await y.service.updateBookingStatus(booking.id, { status: 'cancelled', sendCancellationEmail: true })
  assert.equal(preview.emailState.cancellation.status, 'preview'); assert.equal(preview.emailState.cancellation.sentAt, undefined)
})
test('failed notification preserves cancellation and can be retried through shared PATCH dispatcher', async () => {
  const x = setup({ fail: true }); let saved = await x.service.updateBookingStatus(booking.id, { status: 'cancelled', sendCancellationEmail: true })
  assert.equal(saved.status, 'cancelled'); assert.equal(saved.emailState.cancellation.status, 'failed')
  x.recover(); saved = await applyBookingPatch(x.service, booking.id, { action: 'cancellation_email_retry' })
  assert.equal(saved.emailState.cancellation.status, 'sent'); assert.equal(saved.cancellationRevision, 1)
  assert.deepEqual(x.counts(), { sends: 2, cancels: 1 })
})
test('reason is optional and escaped in all three localized emails, without refund or internal data claims', () => {
  for (const [language, title] of [['English', 'Reservation cancelled'], ['Spanish', 'Reserva cancelada'], ['Dutch', 'Reservering geannuleerd']]) {
    const result = renderBookingCancelledEmail({ ...booking, preferredLanguage: language, cancelledReason: '<script>alert(1)</script>', internalNote: 'SECRET', referral: { commissionAmount: 999 } })
    assert.ok(result.subject.includes(title)); assert.ok(result.text.includes('Compact')); assert.ok(result.html.includes('&lt;script&gt;'))
    assert.doesNotMatch(result.html, /<script>|SECRET|refund|999/i)
    const empty = renderBookingCancelledEmail({ ...booking, preferredLanguage: language })
    assert.doesNotMatch(empty.text, /Reason for cancellation:|Motivo de la cancelación:|Reden voor annulering:/)
  }
})
test('sender uses stable cancellation idempotency and inline content even with hosted mode', async () => {
  const original = globalThis.fetch, requests = []
  globalThis.fetch = async (url, options) => { requests.push(options); return new Response(JSON.stringify({ id: 'sent' }), { status: 200 }) }
  try {
    const emailer = createEmailer({ ENVIRONMENT: 'production', RESEND_API_KEY: 'test-key', RESEND_TEMPLATE_MODE: 'hosted' })
    const email = renderBookingCancelledEmail(booking)
    for (let i = 0; i < 2; i++) await emailer.sendBookingCancelled({ booking: { ...booking, cancellationRevision: 3 }, cancellationEmail: email })
    assert.equal(requests[0].headers['Idempotency-Key'], 'booking-cancelled/cancel-test/3')
    assert.equal(requests[0].headers['Idempotency-Key'], requests[1].headers['Idempotency-Key'])
    const body = JSON.parse(requests[0].body); assert.equal(body.template, undefined); assert.ok(body.html); assert.ok(body.text)
  } finally { globalThis.fetch = original }
})

test('cancellation templates persist alongside rejection messages and resolve WhatsApp per language', async () => {
  const { cancellationCategories, cancellationTemplateKey, cancellationMessage } = await import('../src/lib/cancellationTemplates.js')
  const { createFileSiteDataStore } = await import('../server/siteDataStore.mjs')
  const { mkdtemp, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = await mkdtemp(join(tmpdir(), 'cancel-templates-'))
  try {
    const path = join(dir, 'site.json'), store = createFileSiteDataStore(path)
    let data = await store.getAll()
    const key = cancellationTemplateKey('General cancellation')
    for (const language of ['English', 'Spanish', 'Dutch']) for (const category of cancellationCategories) assert.ok(cancellationMessage(data.templates, language, category))
    const original = data.templates.English['Vehicle unavailable']
    data.templates.Spanish[key] = 'Personalizado WhatsApp {whatsapp}'
    await store.update({ templates: data.templates })
    data = await createFileSiteDataStore(path).getAll()
    assert.equal(data.templates.English['Vehicle unavailable'], original)
    assert.equal(cancellationMessage(data.templates, 'Spanish', 'General cancellation', { whatsapp: '+297 742 8545' }), 'Personalizado WhatsApp +297 742 8545')
    let perBooking = cancellationMessage(data.templates, 'Spanish', 'General cancellation', { whatsapp: '+297 742 8545' })
    perBooking += ' Custom note'
    assert.equal(data.templates.Spanish[key], 'Personalizado WhatsApp {whatsapp}')
  } finally { await rm(dir, { recursive: true, force: true }) }
})
