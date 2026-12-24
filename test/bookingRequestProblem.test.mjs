import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { translateText } from '../src/lib/i18n.js'

const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
const between = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)))

test('a refused or failed booking request keeps its reason on the page, not only in a toast', () => {
  const confirm = between('  async function confirmBooking() {', '  function continueFromCars(')
  assert.match(confirm, /showRequestProblem\(error\.message/)
  assert.doesNotMatch(confirm, /data\.toast\([^\n]*'error'\)/)
  const price = between('  function validateCurrentPrice() {', '  function reviewBooking() {')
  assert.doesNotMatch(price, /data\.toast\(/)
})

test('a check that fails at Send closes the review window, which would cover the message', () => {
  const confirm = between('  async function confirmBooking() {', 'needsPolicyAgreement(')
  assert.match(confirm, /validateCurrentPrice\(\)\) \{\s+setReviewOpen\(false\)\s+return/)
})

test('the reason is shown on phones and desktop, in all three languages', () => {
  assert.equal(source.match(/<BookingRequestProblem /g).length, 2)
  for (const locale of ['es', 'nl']) {
    assert.notEqual(translateText('We could not complete your request', locale), 'We could not complete your request')
  }
})
