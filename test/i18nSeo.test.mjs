import assert from 'node:assert/strict'
import test from 'node:test'
import * as i18n from '../src/lib/i18n.js'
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

test('locale detection suggests a language URL without forcing navigation', () => {
  assert.equal(typeof i18n.getLocaleSuggestion, 'function')
  assert.deepEqual(
    i18n.getLocaleSuggestion('/booking', '?pickup=2026-08-01', 'es', 'MX'),
    {
      language: 'es',
      country: 'MX',
      destination: '/es/booking?pickup=2026-08-01',
      action: 'suggest',
    },
  )
  assert.equal(i18n.getLocaleSuggestion('/es/booking', '', 'es', 'MX'), null)
  assert.equal(i18n.getLocaleSuggestion('/booking', '', 'en', 'US'), null)
})

test('a locale suggestion is never shown after entering a localized URL', () => {
  assert.equal(typeof i18n.shouldShowLocaleSuggestion, 'function')
  const suggestion = { language: 'es', destination: '/es', action: 'suggest' }
  assert.equal(i18n.shouldShowLocaleSuggestion('/', suggestion), true)
  assert.equal(i18n.shouldShowLocaleSuggestion('/es', suggestion), false)
  assert.equal(i18n.shouldShowLocaleSuggestion('/nl/booking', suggestion), false)
})

test('Spanish locale routes keep a dedicated, reversible /es URL', () => {
  assert.equal(localeFromPath('/es/booking'), 'es')
  assert.equal(localeFromPath('/booking'), 'en')
  assert.equal(stripLocalePath('/es/cars/suv-rental-aruba'), '/cars/suv-rental-aruba')
  assert.equal(localizedPath('/booking?pickup=2026-08-01', 'es'), '/es/booking?pickup=2026-08-01')
  assert.equal(localizedPath('/es/contact', 'en'), '/contact')
})

test('Dutch locale routes keep a dedicated, reversible /nl URL', () => {
  assert.equal(localeFromPath('/nl/booking'), 'nl')
  assert.equal(stripLocalePath('/nl/cars/suv-rental-aruba'), '/cars/suv-rental-aruba')
  assert.equal(localizedPath('/booking?pickup=2026-08-01', 'nl'), '/nl/booking?pickup=2026-08-01')
  assert.equal(localizedPath('/nl/contact', 'es'), '/es/contact')
})

test('Spanish translations cover navigation, booking, validation, and legal copy', () => {
  assert.equal(translateText('Book Now', 'es'), 'Reservar ahora')
  assert.equal(translateText('When and where?', 'es'), '¿Cuándo y dónde?')
  assert.equal(translateText('First name is required.', 'es'), 'El nombre es obligatorio.')
  assert.equal(translateText('Privacy Policy', 'es'), 'Política de privacidad')
  assert.equal(translateText('Pickup instructions', 'es'), 'Instrucciones de recogida')
  assert.equal(translateText('Luggage delivery service', 'es'), 'Servicio de entrega de equipaje')
  assert.match(translateText("At the hotel, you'll see the Aeromall entrance, where our team member Brandon will be waiting to greet you.", 'es'), /Aeromall/)
  assert.equal(translateText('Watch the pickup walkthrough', 'es'), 'Mira el recorrido de recogida')
  assert.match(translateText('You will receive these pickup instructions via WhatsApp two days before your pickup.', 'es'), /dos días/)
  assert.equal(translateText('4 days', 'es'), '4 días')
  assert.match(translateText('A 2-day rental can be requested. Please contact us directly if you would like to discuss a different rental duration.', 'es'), /2 días/)
  assert.equal(translateText('Minimum charge adjustment (to $185)', 'es'), 'Ajuste por cargo mínimo (hasta $185)')
  assert.match(translateText('This 2-day request is priced at our $185 minimum vehicle charge.', 'es'), /\$185/)
  assert.equal(translateText('Additional information (optional)', 'es'), 'Información adicional (opcional)')
  assert.equal(translateText('Pickup time must be at or after the current time rounded up to the next half-hour.', 'es'), 'La hora de recogida debe ser igual o posterior a la hora actual redondeada hacia arriba a la próxima media hora.')
})

test('Spanish vehicle pages translate every visible pricing and navigation label', () => {
  assert.equal(translateText('← Back to fleet', 'es'), '← Volver a la flota')
  assert.equal(translateText('From', 'es'), 'Desde')
  assert.equal(translateText('Reserve this car', 'es'), 'Reservar este auto')
  assert.equal(translateText('Available add-ons', 'es'), 'Extras disponibles')
  assert.equal(translateText('Rental cars', 'es'), 'Autos de alquiler')
})

test('Dutch translations cover navigation, booking, validation, legal, and vehicle copy', () => {
  assert.equal(translateText('Book Now', 'nl'), 'Nu boeken')
  assert.equal(translateText('When and where?', 'nl'), 'Wanneer en waar?')
  assert.equal(translateText('First name is required.', 'nl'), 'Voornaam is verplicht.')
  assert.equal(translateText('Privacy Policy', 'nl'), 'Privacybeleid')
  assert.equal(translateText('On this page', 'nl'), 'Op deze pagina')
  assert.equal(translateText('Luggage delivery service', 'nl'), 'Bagagebezorgservice')
  assert.equal(translateText('Watch the pickup walkthrough', 'nl'), 'Bekijk de uitleg voor het ophalen')
  assert.match(translateText('You will receive these pickup instructions via WhatsApp two days before your pickup.', 'nl'), /twee dagen/)
  assert.equal(translateText('Additional information (optional)', 'nl'), 'Aanvullende informatie (optioneel)')
  assert.equal(translateText('Pickup time must be at or after the current time rounded up to the next half-hour.', 'nl'), 'De ophaaltijd moet op of na de huidige tijd liggen, naar boven afgerond op het volgende halve uur.')
  assert.equal(translateText('← Back to fleet', 'nl'), '← Terug naar het wagenpark')
  assert.equal(translateText('Available add-ons', 'nl'), 'Beschikbare extra’s')
  assert.equal(translateText('4 days', 'nl'), '4 dagen')
  assert.match(translateText('A 2-day rental can be requested. Please contact us directly if you would like to discuss a different rental duration.', 'nl'), /2 dagen/)
  assert.equal(translateText('Minimum charge adjustment (to $185)', 'nl'), 'Aanpassing minimumtarief (tot $185)')
  assert.match(translateText('This 2-day request is priced at our $185 minimum vehicle charge.', 'nl'), /\$185/)
})

test('Spanish routes publish Spanish metadata and reciprocal hreflang URLs', () => {
  const spanish = getSeoHead('/es/booking')
  assert.match(spanish.title, /Alquiler de autos en Aruba/)
  assert.equal(spanish.canonical, 'https://carsnextgen.com/es/booking')
  assert.equal(spanish.language, 'es-AW')
  assert.deepEqual(spanish.alternates, {
    en: 'https://carsnextgen.com/booking',
    'en-AW': 'https://carsnextgen.com/booking',
    es: 'https://carsnextgen.com/es/booking',
    'es-AW': 'https://carsnextgen.com/es/booking',
    nl: 'https://carsnextgen.com/nl/booking',
    'nl-AW': 'https://carsnextgen.com/nl/booking',
    'x-default': 'https://carsnextgen.com/booking',
  })
  assert.match(JSON.stringify(spanish.jsonLd), /"inLanguage":"es-AW"/)
})

test('Dutch routes publish natural Dutch metadata and complete reciprocal hreflang URLs', () => {
  const dutch = getSeoHead('/nl/booking')
  assert.match(dutch.title, /Auto huren op Aruba/)
  assert.match(dutch.description, /huurauto|auto huren/i)
  assert.equal(dutch.canonical, 'https://carsnextgen.com/nl/booking')
  assert.equal(dutch.language, 'nl-AW')
  assert.deepEqual(dutch.alternates, {
    en: 'https://carsnextgen.com/booking',
    'en-AW': 'https://carsnextgen.com/booking',
    es: 'https://carsnextgen.com/es/booking',
    'es-AW': 'https://carsnextgen.com/es/booking',
    nl: 'https://carsnextgen.com/nl/booking',
    'nl-AW': 'https://carsnextgen.com/nl/booking',
    'x-default': 'https://carsnextgen.com/booking',
  })
  assert.match(JSON.stringify(dutch.jsonLd), /"inLanguage":"nl-AW"/)
})

test('the sitemap includes every English and Spanish route with hreflang pairs', () => {
  const xml = getSitemapXml('2026-07-24')
  assert.equal(indexedSeoPaths.filter(({ locale }) => locale === 'en').length, 19)
  // Spanish has one extra page: the Spanish-only insurance guide.
  assert.equal(indexedSeoPaths.filter(({ locale }) => locale === 'es').length, 20)
  assert.equal(indexedSeoPaths.filter(({ locale }) => locale === 'nl').length, 19)
  assert.equal([...xml.matchAll(/<loc>/g)].length, 58)
  assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/)
  assert.match(xml, /hreflang="es-AW" href="https:\/\/carsnextgen\.com\/es\/booking"/)
  assert.match(xml, /hreflang="en-AW" href="https:\/\/carsnextgen\.com\/booking"/)
  assert.match(xml, /hreflang="nl-AW" href="https:\/\/carsnextgen\.com\/nl\/booking"/)
  assert.match(xml, /hreflang="nl" href="https:\/\/carsnextgen\.com\/nl\/booking"/)
})

test('generated route bodies provide crawlable language-specific content and internal links', () => {
  const english = renderStaticSeoBody('/cars')
  const spanish = renderStaticSeoBody('/es/cars')
  const dutch = renderStaticSeoBody('/nl/cars')
  assert.match(english, /<h1[^>]*>Aruba Car Rentals: Cars, SUVs &amp; Vans/)
  assert.match(english, /href="\/booking"/)
  assert.match(spanish, /<h1[^>]*>Alquiler de autos en Aruba: autos, SUVs y vans/)
  assert.match(spanish, /href="\/es\/booking"/)
  assert.doesNotMatch(spanish, />Book Now</)
  assert.match(dutch, /<h1[^>]*>Auto huren op Aruba: auto’s, SUV’s en busjes/)
  assert.match(dutch, /href="\/nl\/booking"/)
  assert.doesNotMatch(dutch, />Book Now</)
})

test('English fleet page targets Aruba Car Rentals with the approved customer copy', () => {
  const head = getSeoHead('/cars')
  const html = renderStaticSeoBody('/cars')

  assert.equal(head.title, 'Aruba Car Rentals | Rental Cars, SUVs & Vans | Airport Pickup')
  assert.equal(head.heading, 'Aruba Car Rentals: Cars, SUVs & Vans')
  assert.match(html, /Next Gen offers free airport shuttle pickup, hotel delivery, 24\/7 roadside service, included insurance, plus <strong>special Long Term Rental Deals<\/strong>/)
  assert.match(html, /Compare Aruba car rentals by daily price/)
  assert.match(html, /Optional luggage delivery is available too\./)
  assert.doesNotMatch(html, /Top Aruba car rentals choice/)
})

test('fleet action cards remain crawlable and localized in every language', () => {
  const cases = [
    {
      path: '/cars',
      booking: '/booking',
      terms: '/rental-terms',
      labels: ['Request an Aruba car rental', 'Read the rental terms', 'Ask us on WhatsApp'],
    },
    {
      path: '/es/cars',
      booking: '/es/booking',
      terms: '/es/rental-terms',
      labels: ['Solicitar un auto de alquiler en Aruba', 'Leer los términos de alquiler', 'Pregúntanos por WhatsApp'],
    },
    {
      path: '/nl/cars',
      booking: '/nl/booking',
      terms: '/nl/rental-terms',
      labels: ['Vraag een huurauto op Aruba aan', 'Lees de huurvoorwaarden', 'Vraag het ons via WhatsApp'],
    },
  ]

  for (const { path, booking, terms, labels } of cases) {
    const html = renderStaticSeoBody(path)
    assert.match(html, new RegExp(`href="${booking}"`))
    assert.match(html, new RegExp(`href="${terms}"`))
    assert.match(html, /href="https:\/\/wa\.me\/2977428545"/)
    assert.doesNotMatch(html, /2975614064/)
    for (const label of labels) assert.match(html, new RegExp(label))
  }
})

test('every indexable page visibly cross-links the complete localized vehicle fleet', () => {
  const english = renderStaticSeoBody('/about')
  const spanish = renderStaticSeoBody('/es/about')
  const dutch = renderStaticSeoBody('/nl/about')
  const englishVehiclePaths = indexedSeoPaths
    .filter(({ locale, path }) => locale === 'en' && path.startsWith('/cars/'))
    .map(({ path }) => path)

  for (const path of englishVehiclePaths) {
    assert.match(english, new RegExp(`href="${path}"`))
    assert.match(spanish, new RegExp(`href="/es${path}"`))
    assert.match(dutch, new RegExp(`href="/nl${path}"`))
  }
  assert.match(english, /href="\/es\/about"[^>]*hreflang="es-AW"/)
  assert.match(spanish, /href="\/about"[^>]*hreflang="en-AW"/)
  assert.match(dutch, /href="\/es\/about"[^>]*hreflang="es-AW"/)
  assert.match(dutch, /href="\/about"[^>]*hreflang="en-AW"/)
})

test('vehicle landing pages contain substantive localized travel guidance', () => {
  for (const { path, locale } of indexedSeoPaths.filter(({ path }) => path.includes('/cars/'))) {
    const html = renderStaticSeoBody(path)
    const words = html
      .replace(/<script[\s\S]*?<\/script>/g, ' ')
      .replace(/<style[\s\S]*?<\/style>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .match(/[\p{L}\p{N}]+/gu) || []
    assert.ok(words.length >= 180, `${path} only has ${words.length} crawlable words`)
    assert.match(html, locale === 'es'
      ? /Consejos locales para conducir/
      : locale === 'nl'
        ? /Lokale rijtips/
        : /Local driving guidance/)
  }
})

test('every indexable route ships substantial localized HTML before JavaScript runs', () => {
  for (const { path } of indexedSeoPaths) {
    const html = renderStaticSeoBody(path)
    const words = html
      .replace(/<script[\s\S]*?<\/script>/g, ' ')
      .replace(/<style[\s\S]*?<\/style>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .match(/[\p{L}\p{N}]+/gu) || []

    assert.ok(words.length >= 180, `${path} only has ${words.length} crawlable words`)
  }
})

test('fleet and home schema describe the visible rental service and vehicle list', () => {
  const homeTypes = JSON.stringify(getSeoHead('/').jsonLd)
  const fleetSchema = getSeoHead('/es/cars').jsonLd
  const fleetTypes = JSON.stringify(fleetSchema)
  assert.match(homeTypes, /"@type":"Service"/)
  assert.match(homeTypes, /"@type":"OfferCatalog"/)
  assert.match(fleetTypes, /"@type":"ItemList"/)
  assert.match(fleetTypes, /"numberOfItems":6/)

  const fleet = fleetSchema['@graph'].find((item) => item['@type'] === 'ItemList')
  assert.ok(fleet)
  for (const listItem of fleet.itemListElement) {
    assert.equal(listItem.url, undefined)
    assert.equal(listItem.name, undefined)
    assert.match(listItem.item.url, /^https:\/\/carsnextgen\.com\/es\/cars\//)
    assert.equal(listItem.item['@id'], `${listItem.item.url}#product`)
  }
})

test('localized FAQ metadata and schema include airport shuttle pickup guidance', () => {
  for (const path of ['/faqs', '/es/faqs', '/nl/faqs']) {
    const head = getSeoHead(path)
    const serialized = JSON.stringify(head.jsonLd)
    assert.match(head.description, /Airport|Aeropuerto|luchthaven/i)
    assert.match(serialized, /Hyatt Place/)
    assert.match(serialized, /Aeromall/)
    assert.match(serialized, /Brandon/)
  }
})

test('the Aruba Airport landing page is indexed in every language with its own FAQ schema', () => {
  for (const [path, language] of [['/aruba-airport-car-rental', 'en-AW'], ['/es/aruba-airport-car-rental', 'es-AW'], ['/nl/aruba-airport-car-rental', 'nl-AW']]) {
    assert.ok(indexedSeoPaths.some((entry) => entry.path === path), `${path} is in the sitemap`)
    const head = getSeoHead(path)
    assert.equal(head.language, language)
    assert.ok(head.description.length <= 155, `${path} description fits in search results`)
    const faq = head.jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage')
    assert.ok(faq.mainEntity.some((item) => /Aeromall/.test(item.acceptedAnswer.text)))
  }
})

test('7-seater SUV and Jeep group pages have their own titles, headings and sitemap entries', async () => {
  const { carPath, getCarCollection } = await import('../src/seo.js')
  const suv = getSeoHead('/cars/7-seater-suv-rental-aruba')
  assert.equal(suv.title, '7-Seater SUV Rental in Aruba | Captiva & 4Runner | Next Gen')
  assert.equal(suv.canonical, 'https://carsnextgen.com/cars/7-seater-suv-rental-aruba')
  assert.equal(getSeoHead('/es/cars/7-seater-suv-rental-aruba').heading || getCarCollection('7-seater-suv-rental-aruba', 'es').heading, 'Alquiler de Camioneta de 7 Pasajeros en Aruba')
  assert.equal(getSeoHead('/cars/jeep-wrangler-rental-aruba').title, 'Jeep Wrangler Rental in Aruba | Sahara 4x4 | Next Gen')
  assert.equal(carPath('c1794014097549'), '/cars/7-seater-suv-rental-aruba')
  assert.equal(carPath('c1786927501402'), '/cars/7-seater-suv-rental-aruba')
  assert.equal(carPath('c1791124110715'), '/cars/jeep-wrangler-rental-aruba')
  const paths = indexedSeoPaths.map(({ path }) => path)
  for (const path of ['/cars/7-seater-suv-rental-aruba', '/es/cars/jeep-wrangler-rental-aruba', '/nl/cars/7-seater-suv-rental-aruba']) assert.ok(paths.includes(path), path)
})

test('the van is called a 12-Passenger Van and car pages use natural headings', () => {
  assert.equal(getSeoHead('/cars/sprinter-van-rental-aruba').title, '12-Passenger Van Rental in Aruba | Airport Pickup | Next Gen')
  assert.equal(getSeoHead('/es/cars/full-size-car-rental-aruba').title, 'Alquiler de Auto Grande en Aruba | Next Gen')
  assert.match(getSeoHead('/').description, /^Family-owned car rental in Aruba: compact cars, SUVs & vans\. Free airport shuttle, hotel delivery, 24\/7 pickup/)
})

test('a page shared by several cars shows the lowest live daily price', async () => {
  const { carPricesBySlug } = await import('../src/lib/liveCarPrices.js')
  const { carSlugById } = await import('../src/seo.js')
  const prices = carPricesBySlug([
    { id: 'c1786927501402', status: 'active', pricePerDay: 200 },
    { id: 'c1794014097549', status: 'active', pricePerDay: 139 },
    { id: 'c1791124110715', status: 'active', pricePerDay: 250 },
  ], carSlugById)
  assert.equal(prices['7-seater-suv-rental-aruba'], 139)
  assert.equal(prices['jeep-wrangler-rental-aruba'], 250)
})

test('the long-term rental page is indexed in every language with its own FAQ schema and no published monthly price', () => {
  for (const [path, language] of [['/long-term-car-rental-aruba', 'en-AW'], ['/es/long-term-car-rental-aruba', 'es-AW'], ['/nl/long-term-car-rental-aruba', 'nl-AW']]) {
    assert.ok(indexedSeoPaths.some((entry) => entry.path === path), `${path} is in the sitemap`)
    const head = getSeoHead(path)
    assert.equal(head.language, language)
    assert.ok(head.description.length <= 155, `${path} description fits in search results`)
    assert.ok(head.title.length <= 60, `${path} title fits in search results`)
    const faq = head.jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage')
    assert.equal(faq.mainEntity.length, 9)
    // Monthly prices are quoted by the team (product-invariance L01), so the page must not publish one.
    assert.doesNotMatch(JSON.stringify(faq), /\$\s?\d/)
  }
})

test('the Driving in Aruba guide is indexed in every language and says rental cars may not enter Arikok', () => {
  for (const [path, language] of [['/driving-in-aruba', 'en-AW'], ['/es/driving-in-aruba', 'es-AW'], ['/nl/driving-in-aruba', 'nl-AW']]) {
    assert.ok(indexedSeoPaths.some((entry) => entry.path === path), `${path} is in the sitemap`)
    const head = getSeoHead(path)
    assert.equal(head.language, language)
    assert.ok(head.title.length <= 60, `${path} title fits in search results`)
    assert.ok(head.description.length <= 155, `${path} description fits in search results`)
    const faq = head.jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage')
    assert.ok(faq.mainEntity.some((item) => /Arikok/.test(item.name) && /^(No|Nee)\./.test(item.acceptedAnswer.text)))
  }
})
