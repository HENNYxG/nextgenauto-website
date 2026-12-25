import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { translateText } from '../src/lib/i18n.js'

const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
const texts = [
  'Paying with American Express (Amex)?',
  'Amex costs 2% extra. This is not included in the total shown.',
  'Is there a fee for paying by card?',
  'Yes. Credit card payments have a 3.5% processing fee. American Express (Amex) costs 2% extra, so 5.5% in total. There is no card fee when you pay in cash.',
]

test('the Amex fee is announced in English, Spanish and Dutch', () => {
  for (const text of texts) {
    assert.ok(source.includes(text), `the site shows "${text}"`)
    for (const locale of ['es', 'nl']) assert.notEqual(translateText(text, locale), text, `${locale}: ${text}`)
  }
})
