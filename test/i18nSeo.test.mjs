import assert from 'node:assert/strict'
import test from 'node:test'
import {
  localeFromPath,
  localizedPath,
  stripLocalePath,
  translateText,
} from '../src/lib/i18n.js'
import {
  getSeoHead,
  getSitemapXml,
  indexedSeoPaths,
  renderStaticSeoBody,
} from '../src/seo.js'

test('Spanish locale routes keep a dedicated, reversible /es URL', () => {
  assert.equal(localeFromPath('/es/booking'), 'es')
  assert.equal(localeFromPath('/booking'), 'en')
  assert.equal(stripLocalePath('/es/cars/suv-rental-aruba'), '/cars/suv-rental-aruba')
  assert.equal(localizedPath('/booking?pickup=2026-08-01', 'es'), '/es/booking?pickup=2026-08-01')
  assert.equal(localizedPath('/es/contact', 'en'), '/contact')
})

test('Spanish translations cover navigation, booking, validation, and legal copy', () => {
  assert.equal(translateText('Book Now', 'es'), 'Reservar ahora')
  assert.equal(translateText('When and where?', 'es'), '¿Cuándo y dónde?')
  assert.equal(translateText('First name is required.', 'es'), 'El nombre es obligatorio.')
  assert.equal(translateText('Privacy Policy', 'es'), 'Política de privacidad')
  assert.equal(translateText('4 days', 'es'), '4 días')
})

test('Spanish routes publish Spanish metadata and reciprocal hreflang URLs', () => {
  const spanish = getSeoHead('/es/booking')
  assert.match(spanish.title, /Alquiler de autos en Aruba/)
  assert.equal(spanish.canonical, 'https://carsnextgen.com/es/booking')
  assert.equal(spanish.language, 'es-AW')
  assert.deepEqual(spanish.alternates, {
    'en-AW': 'https://carsnextgen.com/booking',
    'es-AW': 'https://carsnextgen.com/es/booking',
    'x-default': 'https://carsnextgen.com/booking',
  })
  assert.match(JSON.stringify(spanish.jsonLd), /"inLanguage":"es-AW"/)
})

test('the sitemap includes every English and Spanish route with hreflang pairs', () => {
  const xml = getSitemapXml('2026-07-24')
  assert.equal(indexedSeoPaths.filter(({ locale }) => locale === 'en').length, 14)
  assert.equal(indexedSeoPaths.filter(({ locale }) => locale === 'es').length, 14)
  assert.equal([...xml.matchAll(/<loc>/g)].length, 28)
  assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/)
  assert.match(xml, /hreflang="es-AW" href="https:\/\/carsnextgen\.com\/es\/booking"/)
  assert.match(xml, /hreflang="en-AW" href="https:\/\/carsnextgen\.com\/booking"/)
})

test('generated route bodies provide crawlable language-specific content and internal links', () => {
  const english = renderStaticSeoBody('/cars')
  const spanish = renderStaticSeoBody('/es/cars')
  assert.match(english, /<h1[^>]*>Rental cars in Aruba/)
  assert.match(english, /href="\/booking"/)
  assert.match(spanish, /<h1[^>]*>Autos de alquiler en Aruba/)
  assert.match(spanish, /href="\/es\/booking"/)
  assert.doesNotMatch(spanish, />Book Now</)
})
