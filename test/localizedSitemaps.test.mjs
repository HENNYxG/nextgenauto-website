import assert from 'node:assert/strict'
import test from 'node:test'

import {
  getLocalizedSitemapXml,
  indexedSeoPaths,
} from '../src/seo.js'

test('each language sitemap contains all and only its canonical pages (20, plus the Spanish-only insurance guide)', () => {
  for (const locale of ['en', 'es', 'nl']) {
    const xml = getLocalizedSitemapXml(locale)
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])
    const expected = indexedSeoPaths
      .filter((entry) => entry.locale === locale)
      .map((entry) => `https://carsnextgen.com${entry.path === '/' ? '/' : entry.path}`)

    assert.equal(urls.length, locale === 'es' ? 21 : 20)
    assert.deepEqual(urls.sort(), expected.sort())
    assert.equal(new Set(urls).size, urls.length)
  }
})

test('localized sitemaps keep reciprocal English, Spanish, and Dutch hreflang links', () => {
  for (const locale of ['en', 'es', 'nl']) {
    const xml = getLocalizedSitemapXml(locale)
    assert.match(xml, /hreflang="en-AW"/)
    assert.match(xml, /hreflang="es-AW"/)
    assert.match(xml, /hreflang="nl-AW"/)
    assert.match(xml, /hreflang="x-default"/)
  }
})
