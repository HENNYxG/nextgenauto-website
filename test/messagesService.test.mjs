import assert from 'node:assert/strict'
import test from 'node:test'

import { fetchAdminMessagesFromN8n } from '../server/messagesService.mjs'

test('n8n messages fetch normalizes queue and archive rows', async (t) => {
  const originalFetch = globalThis.fetch
  const requests = []
  t.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return new Response(JSON.stringify({
      queue: [
        {
          id: 1,
          deliverySchedule: '2026-07-07T09:00:00',
          appointmentDateTime: '2026-07-04T08:07:00',
          messageKey: 'rentalEnd:Review_Reminder',
          clientName: 'Pedro',
          clientPhoneNumber: '5491155021055',
          rID: 'REN_609',
          locationID: 116,
          status: 'Scheduled',
          lastUpdate: 'None',
          messageID: 'renEnd_609',
          preferredLanguage: 'None',
          createdAt: '2026-07-04T12:28:30.401Z',
          updatedAt: '2026-07-04T12:28:30.401Z',
        },
      ],
      archive: [
        {
          id: 2,
          deliverySchedule: '2026-03-14 8:00:00',
          messageKey: 'rentalStart:Rules',
          clientName: 'Agustin Antonio',
          rID: 'REN_311',
          status: 'Sent',
          sentAt: '2026-03-13 10:23:28',
          preferredLanguage: 'Spanish',
        },
      ],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  const messages = await fetchAdminMessagesFromN8n({
    N8N_MESSAGES_WEBHOOK_URL: 'https://webhook.hennything.xyz/admin/messages',
    N8N_MESSAGES_WEBHOOK_SECRET: 'secret-value',
  })

  assert.equal(messages.upcoming.length, 1)
  assert.equal(messages.sent.length, 1)
  assert.equal(messages.upcoming[0].preferredLanguage, 'English')
  assert.equal(messages.upcoming[0].lastUpdate, '')
  assert.equal(messages.sent[0].preferredLanguage, 'Spanish')
  assert.equal(messages.sent[0].deliverySchedule, '2026-03-14T08:00:00')
  assert.equal(messages.upcoming[0].source, 'queue')
  assert.equal(messages.sent[0].source, 'archive')
  assert.equal(requests[0].options.headers['X-NextGen-Admin-Secret'], 'secret-value')
})

test('n8n messages fetch requires a configured webhook', async () => {
  await assert.rejects(
    () => fetchAdminMessagesFromN8n({}),
    /n8n messages webhook is not configured/,
  )
})
