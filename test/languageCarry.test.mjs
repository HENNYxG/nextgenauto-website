import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { carriedPreferredLanguage, forgetKept, keepForLanguageSwitch, takeAfterLanguageSwitch } from '../src/lib/languageCarry.js'
import { CONNECTION_LOST_MESSAGE, fetchRentalQuote, sendContactMessage } from '../src/lib/bookingApi.js'
import { composeNomoraQuote } from '../server/nomoraQuote.mjs'
import { translateText } from '../src/lib/i18n.js'

test('a booking is carried to another language, but not into a fresh visit in the same one', () => {
  keepForLanguageSwitch('/booking|a', 'en', { step: 3 })
  assert.deepEqual(takeAfterLanguageSwitch('/booking|a', 'es'), { step: 3 })
  assert.equal(takeAfterLanguageSwitch('/booking|a', 'en'), null)
  assert.equal(takeAfterLanguageSwitch('/booking|b', 'es'), null)
  forgetKept('/booking|a')
  assert.equal(takeAfterLanguageSwitch('/booking|a', 'es'), null)
})

test('the preferred language follows the page unless the customer chose another', () => {
  assert.equal(carriedPreferredLanguage('English', 'en', 'nl'), 'Dutch')
  assert.equal(carriedPreferredLanguage('Spanish', 'en', 'nl'), 'Spanish')
})

test('a lost connection is explained in the customer\'s language; a cancelled request is left alone', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch') })
  await assert.rejects(sendContactMessage({}), { message: CONNECTION_LOST_MESSAGE, code: 'CONNECTION_LOST' })
  for (const locale of ['es', 'nl']) assert.notEqual(translateText(CONNECTION_LOST_MESSAGE, locale), CONNECTION_LOST_MESSAGE)
  globalThis.fetch.mock.mockImplementation(async () => { throw new DOMException('stop', 'AbortError') })
  await assert.rejects(fetchRentalQuote({}), { name: 'AbortError' })
})

test('a trip under the vehicle\'s minimum days is marked, with the days the customer asked for', async () => {
  const pricing = JSON.parse(await readFile(new URL('./fixtures/nomora/pricing-quote-compact-3-days.json', import.meta.url)))
  const compose = (returnDate, minRentalDays) => composeNomoraQuote({
    trip: { pickupDate: '2026-12-02', returnDate, pickupTime: '10:00', returnTime: '10:00' },
    pricing: { ...pricing, quote: { ...pricing.quote, minRentalDays } },
  }).quote
  const short = compose('2026-12-03', 3)
  assert.deepEqual([short.minimumDaysApplied, short.minimumRentalDays, short.requestedRentalDays, short.actualRentalDays], [true, 3, 1, 3])
  assert.equal(compose('2026-12-05', 3).minimumDaysApplied, false)
  assert.equal(compose('2026-12-05', 1).minimumDaysApplied, false)
  for (const days of [1, 2]) {
    const note = `This vehicle has a 3-day minimum rental, so your ${days}-day trip is charged as 3 days.`
    for (const locale of ['es', 'nl']) assert.doesNotMatch(translateText(note, locale), /vehicle has/)
  }
})
