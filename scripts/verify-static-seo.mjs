import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(root, 'dist')
const requiredSchemaTypes = new Set(['LocalBusiness', 'AutoRental', 'Organization', 'WebSite', 'WebPage'])
const vehicleRoutePattern = /^(?:\/es)?\/cars\/[^/]+$/

const htmlFiles = await findHtmlFiles(distDir)
const problems = []
const rows = []

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8')
  const route = routeForFile(file)
  const title = matchOne(html, /<title>([\s\S]*?)<\/title>/i)?.trim()
  const description = matchOne(html, /<meta name="description" content="([^"]*)"/i)
  const canonical = matchOne(html, /<link rel="canonical" href="([^"]*)"/i)
  const robots = matchOne(html, /<meta name="robots" content="([^"]*)"/i)
  const hreflangEnAw = matchOne(html, /<link rel="alternate" hreflang="en-AW" href="([^"]*)"/i)
  const hreflangEsAw = matchOne(html, /<link rel="alternate" hreflang="es-AW" href="([^"]*)"/i)
  const hreflangDefault = matchOne(html, /<link rel="alternate" hreflang="x-default" href="([^"]*)"/i)
  const htmlLanguage = matchOne(html, /<html lang="([^"]*)"/i)
  const staticHeading = matchOne(html, /<div id="root">[\s\S]*?<h1>([\s\S]*?)<\/h1>/i)
  const jsonLdBlocks = [...html.matchAll(/<script\b(?=[^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])

  const schemaTypes = new Set()
  for (const block of jsonLdBlocks) {
    try {
      collectSchemaTypes(JSON.parse(block), schemaTypes)
    } catch (error) {
      problems.push(`${route}: invalid JSON-LD: ${error.message}`)
    }
  }

  if (!title) problems.push(`${route}: missing <title>`)
  if (!description) problems.push(`${route}: missing meta description`)
  if (!canonical) problems.push(`${route}: missing canonical link`)
  if (!hreflangEnAw) problems.push(`${route}: missing en-AW hreflang`)
  if (!hreflangEsAw) problems.push(`${route}: missing es-AW hreflang`)
  if (!hreflangDefault) problems.push(`${route}: missing x-default hreflang`)
  const expectedEnglishUrl = `https://carsnextgen.com${route.startsWith('/es') ? route.slice(3) || '/' : route}`
  const expectedSpanishUrl = `https://carsnextgen.com${route.startsWith('/es') ? route : route === '/' ? '/es' : `/es${route}`}`
  if (hreflangEnAw && hreflangEnAw !== expectedEnglishUrl) problems.push(`${route}: incorrect en-AW hreflang`)
  if (hreflangEsAw && hreflangEsAw !== expectedSpanishUrl) problems.push(`${route}: incorrect es-AW hreflang`)
  if (hreflangDefault && hreflangDefault !== expectedEnglishUrl) problems.push(`${route}: incorrect x-default hreflang`)
  if (htmlLanguage !== (route.startsWith('/es') ? 'es-AW' : 'en-AW')) problems.push(`${route}: incorrect HTML language`)
  if (!staticHeading) problems.push(`${route}: missing crawlable static heading`)
  if (!html.includes('class="static-seo-related"')) problems.push(`${route}: missing crawlable internal links`)
  if (!robots) problems.push(`${route}: missing robots meta`)
  if (!jsonLdBlocks.length) problems.push(`${route}: missing JSON-LD`)
  for (const type of requiredSchemaTypes) {
    if (!schemaTypes.has(type)) problems.push(`${route}: missing ${type} schema`)
  }
  if ((route === '/faqs' || route === '/es/faqs') && !schemaTypes.has('FAQPage')) problems.push(`${route}: missing FAQPage schema`)
  if (vehicleRoutePattern.test(route)) {
    if (!schemaTypes.has('Product')) problems.push(`${route}: missing Product schema`)
    if (!schemaTypes.has('Offer')) problems.push(`${route}: missing Offer schema`)
    if (!schemaTypes.has('UnitPriceSpecification')) problems.push(`${route}: missing UnitPriceSpecification schema`)
  }
  if (canonical && !canonical.startsWith('https://carsnextgen.com')) problems.push(`${route}: canonical must use carsnextgen.com`)
  if (robots && route !== '/booking/confirmed' && !robots.includes('index')) problems.push(`${route}: indexable route has non-index robots meta`)

  rows.push({ route, titleLength: title?.length || 0, descriptionLength: description?.length || 0, schemaTypes: [...schemaTypes].sort() })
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
