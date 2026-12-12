import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { getLocalizedSitemapXml, getSeoHead, getSeoMeta, renderStaticSeoBody } from '../src/seo.js'
import { spanishInsuranceContent } from '../src/spanishInsuranceContent.js'

test('the insurance guide exists on the Spanish site only', () => {
  const spanish = getSeoMeta('/es/seguro')
  assert.equal(spanish.locale, 'es')
  assert.equal(spanish.heading, spanishInsuranceContent.heading)
  assert.ok(!spanish.robots, 'Spanish page is indexable')
  for (const path of ['/seguro', '/nl/seguro']) {
    assert.equal(getSeoMeta(path).robots, 'noindex, nofollow', `${path} is a 404`)
  }
  assert.match(getLocalizedSitemapXml('es'), /<loc>https:\/\/carsnextgen\.com\/es\/seguro<\/loc>/)
  assert.doesNotMatch(getLocalizedSitemapXml('en'), /seguro/)
  assert.doesNotMatch(getLocalizedSitemapXml('nl'), /seguro/)
})

test('the Spanish-only page lists only its own language in hreflang', () => {
  const head = getSeoHead('/es/seguro')
  assert.deepEqual(head.alternates, {
    es: 'https://carsnextgen.com/es/seguro',
    'es-AW': 'https://carsnextgen.com/es/seguro',
  })
})

test('the insurance guide uses Mina\'s wording and the published terms', () => {
  const text = JSON.stringify(spanishInsuranceContent)
  assert.match(text, /seguro a terceros/)
  assert.doesNotMatch(text, /responsabilidad civil/i)
  assert.doesNotMatch(text, /\busted\b/i, 'Spanish copy speaks as tú')
  // Amounts must match the rental terms (src/main.jsx insuranceTerms).
  for (const amount of ['US $250', 'US $1.000', 'US $1.500', 'US $3.000']) assert.ok(text.includes(amount), amount)
  assert.match(text, /Forensys/)
})

test('the crawlable page carries the guide text and links back to the rental terms', () => {
  const body = renderStaticSeoBody('/es/seguro')
  assert.match(body, /Seguro a terceros no es “todo riesgo”/)
  assert.match(body, /href="\/es\/rental-terms"/)
  assert.match(body, /href="\/rental-terms#insurance"[^>]*hreflang="en-AW"/)
  // Every Spanish page links to the guide; English pages do not.
  assert.match(renderStaticSeoBody('/es/faqs'), /href="\/es\/seguro"/)
  assert.doesNotMatch(renderStaticSeoBody('/faqs'), /seguro/)
})

test('the worker serves /es/seguro but not /seguro or /nl/seguro', async () => {
  const source = await readFile(new URL('../worker/index.mjs', import.meta.url), 'utf8')
  assert.match(source, /'\/es\/seguro'/)
  assert.doesNotMatch(source, /'\/seguro'|'\/nl\/seguro'/)
})
