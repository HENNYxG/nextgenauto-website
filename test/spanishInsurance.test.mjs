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

test('the insurance guide uses the owner\'s wording and the published terms', () => {
  const text = JSON.stringify(spanishInsuranceContent)
  assert.match(text, /seguro a terceros/)
  assert.doesNotMatch(text, /responsabilidad civil/i)
  assert.doesNotMatch(text, /\busted\b/i, 'Spanish copy speaks as tú')
  // Amounts must match the rental terms (src/main.jsx insuranceTerms).
  for (const amount of ['US $250', 'US $1.500', 'US $3.000']) assert.ok(text.includes(amount), amount)
  assert.match(text, /Forensys/)
})

test('the crawlable page carries the guide text and links back to the rental terms', () => {
  const body = renderStaticSeoBody('/es/seguro')
  assert.match(body, /¿Puedo elegir un seguro mejor\?/)
  assert.match(body, /no existe un seguro “todo riesgo”/)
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

test('the page answers "can I get better insurance?" first, honestly', () => {
  const [first] = spanishInsuranceContent.sections
  assert.equal(first.id, 'seguro-mejor')
  const text = JSON.stringify(first)
  // CDW is offered at pickup, not online (rental terms).
  assert.match(text, /al recoger el auto, no en la web/)
  // Exclusions the owner named: single-vehicle and parking-lot damage.
  assert.match(text, /un solo vehículo/)
  assert.match(text, /estacionamientos/)
  // Still says what CDW does protect against.
  assert.match(first.after, /pagas el costo total/)
})

test('CDW amounts are the same on every page and language (13 Dec 2026: $1,500 cars, $3,000 SUVs, vans, jeeps)', async () => {
  const files = ['../src/main.jsx', '../src/lib/i18n.js', '../src/spanishInsuranceContent.js']
  for (const file of files) {
    const source = await readFile(new URL(file, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /US \$1[.,]000/, `${file} still has the old $1,000 amount`)
  }
})
