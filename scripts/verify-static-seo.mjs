import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(root, 'dist')
const requiredSchemaTypes = new Set(['LocalBusiness', 'AutoRental', 'Organization', 'WebSite', 'WebPage'])
// Pages that exist in one language only list just their own hreflang.
const singleLocaleRoutes = new Set(['/es/seguro'])
const vehicleRoutePattern = /^(?:\/(?:es|nl))?\/cars\/[^/]+$/

const htmlFiles = await findHtmlFiles(distDir)
const problems = []
const rows = []
const internalLinksByRoute = new Map()
const titleOwners = new Map()
const descriptionOwners = new Map()

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8')
  const route = routeForFile(file)
  const title = matchOne(html, /<title>([\s\S]*?)<\/title>/i)?.trim()
  const description = matchOne(html, /<meta name="description" content="([^"]*)"/i)
  const canonical = matchOne(html, /<link rel="canonical" href="([^"]*)"/i)
  const robots = matchOne(html, /<meta name="robots" content="([^"]*)"/i)
  const hreflangEnAw = matchOne(html, /<link rel="alternate" hreflang="en-AW" href="([^"]*)"/i)
  const hreflangEsAw = matchOne(html, /<link rel="alternate" hreflang="es-AW" href="([^"]*)"/i)
  const hreflangNlAw = matchOne(html, /<link rel="alternate" hreflang="nl-AW" href="([^"]*)"/i)
  const hreflangDefault = matchOne(html, /<link rel="alternate" hreflang="x-default" href="([^"]*)"/i)
  const htmlLanguage = matchOne(html, /<html lang="([^"]*)"/i)
  const staticHeading = matchOne(html, /<div id="root">[\s\S]*?<h1>([\s\S]*?)<\/h1>/i)
  const crawlableWords = (html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .match(/[\p{L}\p{N}]+/gu) || []).length
  const internalLinks = [...html.matchAll(/<a\s[^>]*href="([^"]+)"/gi)]
    .map((match) => match[1].split('?')[0].split('#')[0])
    .filter((href) => href.startsWith('/'))
  internalLinksByRoute.set(route, new Set(internalLinks))
  const jsonLdBlocks = [...html.matchAll(/<script\b(?=[^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])

  const schemaTypes = new Set()
  const jsonLdDocuments = []
  for (const block of jsonLdBlocks) {
    try {
      const document = JSON.parse(block)
      jsonLdDocuments.push(document)
      collectSchemaTypes(document, schemaTypes)
    } catch (error) {
      problems.push(`${route}: invalid JSON-LD: ${error.message}`)
    }
  }

  if (!title) problems.push(`${route}: missing <title>`)
  if (!description) problems.push(`${route}: missing meta description`)
  if (title && titleOwners.has(title)) problems.push(`${route}: duplicate title also used by ${titleOwners.get(title)}`)
  else if (title) titleOwners.set(title, route)
  if (description && descriptionOwners.has(description)) problems.push(`${route}: duplicate description also used by ${descriptionOwners.get(description)}`)
  else if (description) descriptionOwners.set(description, route)
  if (!canonical) problems.push(`${route}: missing canonical link`)
  const singleLocale = singleLocaleRoutes.has(route)
  if (singleLocale) {
    if (hreflangEnAw || hreflangNlAw || hreflangDefault) problems.push(`${route}: Spanish-only page must not list other languages`)
    if (hreflangEsAw !== `https://carsnextgen.com${route}`) problems.push(`${route}: incorrect es-AW hreflang`)
  }
  if (!singleLocale && !hreflangEnAw) problems.push(`${route}: missing en-AW hreflang`)
  if (!hreflangEsAw) problems.push(`${route}: missing es-AW hreflang`)
  if (!singleLocale && !hreflangNlAw) problems.push(`${route}: missing nl-AW hreflang`)
  if (!singleLocale && !hreflangDefault) problems.push(`${route}: missing x-default hreflang`)
  const baseRoute = route.startsWith('/es') || route.startsWith('/nl') ? route.slice(3) || '/' : route
  const expectedEnglishUrl = `https://carsnextgen.com${baseRoute}`
  const expectedSpanishUrl = `https://carsnextgen${baseRoute === '/' ? '.com/es' : `.com/es${baseRoute}`}`
  const expectedDutchUrl = `https://carsnextgen${baseRoute === '/' ? '.com/nl' : `.com/nl${baseRoute}`}`
  if (!singleLocale && hreflangEnAw && hreflangEnAw !== expectedEnglishUrl) problems.push(`${route}: incorrect en-AW hreflang`)
  if (!singleLocale && hreflangEsAw && hreflangEsAw !== expectedSpanishUrl) problems.push(`${route}: incorrect es-AW hreflang`)
  if (hreflangNlAw && hreflangNlAw !== expectedDutchUrl) problems.push(`${route}: incorrect nl-AW hreflang`)
  if (hreflangDefault && hreflangDefault !== expectedEnglishUrl) problems.push(`${route}: incorrect x-default hreflang`)
  const expectedHtmlLanguage = route.startsWith('/es') ? 'es-AW' : route.startsWith('/nl') ? 'nl-AW' : 'en-AW'
  if (htmlLanguage !== expectedHtmlLanguage) problems.push(`${route}: incorrect HTML language`)
  if (!staticHeading) problems.push(`${route}: missing crawlable static heading`)
  if (!html.includes('class="static-seo-related"')) problems.push(`${route}: missing crawlable internal links`)
  if (!robots) problems.push(`${route}: missing robots meta`)
  if (!jsonLdBlocks.length) problems.push(`${route}: missing JSON-LD`)
  for (const type of requiredSchemaTypes) {
    if (!schemaTypes.has(type)) problems.push(`${route}: missing ${type} schema`)
  }
  if (['/faqs', '/es/faqs', '/nl/faqs'].includes(route) && !schemaTypes.has('FAQPage')) problems.push(`${route}: missing FAQPage schema`)
  if (vehicleRoutePattern.test(route)) {
    if (!schemaTypes.has('Product')) problems.push(`${route}: missing Product schema`)
    if (!schemaTypes.has('Offer')) problems.push(`${route}: missing Offer schema`)
    if (!schemaTypes.has('UnitPriceSpecification')) problems.push(`${route}: missing UnitPriceSpecification schema`)
    const product = jsonLdDocuments
      .flatMap((document) => document['@graph'] || [])
      .find((item) => item['@type'] === 'Product')
    if (product?.brand?.['@type'] !== 'Brand' || !product?.brand?.name) {
      problems.push(`${route}: Product brand must be a named Brand object`)
    }
    if (crawlableWords < 180) problems.push(`${route}: only ${crawlableWords} crawlable words`)
  }
  if (canonical && !canonical.startsWith('https://carsnextgen.com')) problems.push(`${route}: canonical must use carsnextgen.com`)
  const expectedCanonical = `https://carsnextgen.com${route === '/' ? '/' : route}`
  if (canonical && canonical !== expectedCanonical) problems.push(`${route}: canonical does not self-reference`)
  if (robots && !['/booking/confirmed', '/es/booking/confirmed', '/nl/booking/confirmed'].includes(route) && !robots.includes('index')) problems.push(`${route}: indexable route has non-index robots meta`)

  rows.push({ route, titleLength: title?.length || 0, descriptionLength: description?.length || 0, crawlableWords, schemaTypes: [...schemaTypes].sort() })
}

const sitemapXml = await readFile(path.join(distDir, 'sitemap.xml'), 'utf8')
const sitemapUrls = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])
if (sitemapUrls.length !== rows.length) {
  problems.push(`sitemap URL count ${sitemapUrls.length} does not match static route count ${rows.length}`)
}
for (const { route } of rows) {
  const expected = `https://carsnextgen.com${route === '/' ? '/' : route}`
  if (!sitemapUrls.includes(expected)) problems.push(`${route}: missing from sitemap`)
}

for (const locale of ['en', 'es', 'nl']) {
  const localizedXml = await readFile(path.join(distDir, `sitemap-${locale}.xml`), 'utf8')
  const localizedUrls = [...localizedXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])
  const expectedUrls = rows
    .map(({ route }) => route)
    .filter((route) => locale === 'en'
      ? !route.startsWith('/es') && !route.startsWith('/nl')
      : route === `/${locale}` || route.startsWith(`/${locale}/`))
    .map((route) => `https://carsnextgen.com${route === '/' ? '/' : route}`)

  if (localizedUrls.length !== expectedUrls.length) {
    problems.push(`${locale} sitemap URL count ${localizedUrls.length} does not match expected ${expectedUrls.length}`)
  }
  for (const expected of expectedUrls) {
    if (!localizedUrls.includes(expected)) problems.push(`${expected}: missing from ${locale} sitemap`)
  }
}

const indexedRoutes = new Set(rows.map(({ route }) => route))
const inboundCounts = Object.fromEntries(rows.map(({ route }) => [route, 0]))
for (const links of internalLinksByRoute.values()) {
  for (const href of links) {
    const normalized = href === '/' ? '/' : href.replace(/\/+$/, '')
    if (indexedRoutes.has(normalized)) inboundCounts[normalized] += 1
  }
}
for (const row of rows) {
  row.inboundLinks = inboundCounts[row.route]
  if (row.inboundLinks < 2) problems.push(`${row.route}: only ${row.inboundLinks} indexable pages link to this route`)
}

if (problems.length) {
  console.error(JSON.stringify({ ok: false, routeCount: rows.length, sitemapUrlCount: sitemapUrls.length, problems }, null, 2))
  process.exit(1)
}

console.log(JSON.stringify({ ok: true, routeCount: rows.length, sitemapUrlCount: sitemapUrls.length, routes: rows }, null, 2))

async function findHtmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...await findHtmlFiles(entryPath))
    if (entry.isFile() && entry.name === 'index.html') files.push(entryPath)
  }
  return files.sort()
}

function routeForFile(file) {
  const relative = path.relative(distDir, path.dirname(file)).replaceAll(path.sep, '/')
  return relative ? `/${relative}` : '/'
}

function matchOne(value, pattern) {
  return value.match(pattern)?.[1]
}

function collectSchemaTypes(value, schemaTypes, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  if (Array.isArray(value)) {
    value.forEach((item) => collectSchemaTypes(item, schemaTypes, seen))
    return
  }
  const type = value['@type']
  if (Array.isArray(type)) type.forEach((entry) => schemaTypes.add(entry))
  else if (type) schemaTypes.add(type)
  for (const child of Object.values(value)) {
    collectSchemaTypes(child, schemaTypes, seen)
  }
}
