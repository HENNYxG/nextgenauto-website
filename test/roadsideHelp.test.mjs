import assert from 'node:assert/strict'
import test from 'node:test'
import { getRoadsideHelpContent } from '../src/roadsideHelpContent.js'
import { getSeoHead, indexedSeoPaths, renderStaticSeoBody } from '../src/seo.js'

const pages = [['/roadside-help', 'en', 'en-AW'], ['/es/roadside-help', 'es', 'es-AW'], ['/nl/roadside-help', 'nl', 'nl-AW']]

test('the roadside help page is indexed and shows every number in each language', () => {
  for (const [path, , language] of pages) {
    assert.ok(indexedSeoPaths.some((entry) => entry.path === path), `${path} is in the sitemap`)
    const head = getSeoHead(path)
    assert.equal(head.language, language)
    assert.ok(head.title.length <= 60, `${path} title fits in search results`)
    assert.ok(head.description.length <= 155, `${path} description fits in search results`)
    const body = renderStaticSeoBody(path)
    for (const number of ['+297 737 7773', 'tel:165', '+297 588 6000', 'tel:911']) {
      assert.ok(body.includes(number), `${path} shows ${number}`)
    }
  }
})

test('every page links to the roadside help page in its own language', () => {
  for (const [path, locale] of pages) {
    const home = locale === 'en' ? '/' : `/${locale}`
    const body = renderStaticSeoBody(home)
    assert.ok(body.includes(`href="${path}"`), `${home} links to ${path}`)
    assert.ok(body.includes(getRoadsideHelpContent(locale).footerLabel))
  }
})
