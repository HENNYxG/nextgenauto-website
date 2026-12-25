import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { translateText } from '../src/lib/i18n.js'

const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')

test('the Amex fee is announced in English, Spanish and Dutch', () => {
  const answer = 'Credit card: 3.5%. Amex: 2% extra. Cash: no fee.'
  for (const text of ['Amex: 2% extra', 'Is there a fee for paying by card?', answer]) {
    assert.ok(source.includes(text), `the site shows "${text}"`)
  }
  assert.equal(translateText('Amex: 2% extra', 'es'), 'Amex: 2\u00a0% adicional')
  assert.equal(translateText('Amex: 2% extra', 'nl'), 'Amex: 2% extra')
  for (const locale of ['es', 'nl']) assert.notEqual(translateText(answer, locale), answer)
})
