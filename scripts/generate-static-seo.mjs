import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getLocalizedSitemapXml, getSeoHead, getSitemapXml, indexedSeoPaths, renderStaticSeoBody } from '../src/seo.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(root, 'dist')
const indexPath = path.join(distDir, 'index.html')
const baseHtml = await readFile(indexPath, 'utf8')
const lastmod = new Date().toISOString().slice(0, 10)
const googleSiteVerification = cleanVerificationToken(process.env.VITE_GOOGLE_SITE_VERIFICATION || process.env.GOOGLE_SITE_VERIFICATION)

for (const { path: routePath } of indexedSeoPaths) {
  const html = renderRouteHtml(baseHtml, routePath)
  const outputPath = routePath === '/'
    ? indexPath
    : path.join(distDir, routePath.slice(1), 'index.html')
  await mkdir(path.dirname(outputPath), { recursive: true })
  await writeFile(outputPath, html)
}

await writeFile(path.join(distDir, 'sitemap.xml'), getSitemapXml(lastmod))
for (const locale of ['en', 'es', 'nl']) {
  await writeFile(
    path.join(distDir, `sitemap-${locale}.xml`),
    getLocalizedSitemapXml(locale, lastmod),
  )
}

function renderRouteHtml(template, routePath) {
  const head = getSeoHead(routePath)
  let html = template

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${escapeAttribute(head.language)}">`)
  html = replaceOrInsert(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(head.title)}</title>`)
  html = upsertMetaName(html, 'description', head.description)
  html = upsertMetaName(html, 'robots', head.robots)
  html = upsertLinkRel(html, 'canonical', head.canonical)
  html = upsertMetaProperty(html, 'og:type', head.openGraph.type)
  html = upsertMetaProperty(html, 'og:site_name', head.openGraph.siteName)
  html = upsertMetaProperty(html, 'og:title', head.openGraph.title)
  html = upsertMetaProperty(html, 'og:description', head.openGraph.description)
  html = upsertMetaProperty(html, 'og:url', head.openGraph.url)
  html = upsertMetaProperty(html, 'og:locale', head.openGraph.locale)
  html = upsertMetaProperty(html, 'og:locale:alternate', head.openGraph.localeAlternate)
  html = upsertMetaProperty(html, 'og:image', head.openGraph.image)
  html = upsertMetaProperty(html, 'og:image:width', head.openGraph.imageWidth)
  html = upsertMetaProperty(html, 'og:image:height', head.openGraph.imageHeight)
  html = upsertMetaProperty(html, 'og:image:type', head.openGraph.imageType)
  html = upsertMetaProperty(html, 'og:image:alt', head.openGraph.imageAlt)
  html = upsertMetaName(html, 'twitter:card', head.twitter.card)
  html = upsertMetaName(html, 'twitter:title', head.twitter.title)
  html = upsertMetaName(html, 'twitter:description', head.twitter.description)
  html = upsertMetaName(html, 'twitter:image', head.twitter.image)
  html = upsertMetaName(html, 'twitter:image:alt', head.twitter.imageAlt)
  if (googleSiteVerification) {
    html = upsertMetaName(html, 'google-site-verification', googleSiteVerification)
  }
  Object.entries(head.alternates).forEach(([language, href]) => {
    html = upsertAlternate(html, language, href)
  })

  const jsonLd = `<script type="application/ld+json" data-seo-jsonld="true">${escapeScriptJson(head.jsonLd)}</script>`
  if (html.includes('data-seo-jsonld="true"')) {
    html = html.replace(/<script type="application\/ld\+json" data-seo-jsonld="true">[\s\S]*?<\/script>/, jsonLd)
  } else {
    html = html.replace('</head>', `    ${jsonLd}\n  </head>`)
  }

  html = html.replace(
    /<div id="root"><\/div>/,
    `<div id="root">${renderStaticSeoBody(routePath)}</div>`,
  )

  return html
}

function upsertMetaName(html, name, content) {
  return replaceOrInsert(
    html,
    new RegExp(`<meta name="${escapeRegExp(name)}" content="[^"]*"\\s*/?>`),
    `<meta name="${name}" content="${escapeAttribute(content)}" />`,
  )
}

function upsertMetaProperty(html, property, content) {
  return replaceOrInsert(
    html,
    new RegExp(`<meta property="${escapeRegExp(property)}" content="[^"]*"\\s*/?>`),
    `<meta property="${property}" content="${escapeAttribute(content)}" />`,
  )
}

function upsertLinkRel(html, rel, href) {
  return replaceOrInsert(
    html,
    new RegExp(`<link rel="${escapeRegExp(rel)}" href="[^"]*"\\s*/?>`),
    `<link rel="${rel}" href="${escapeAttribute(href)}" />`,
  )
}

function upsertAlternate(html, hreflang, href) {
  return replaceOrInsert(
    html,
    new RegExp(`<link rel="alternate" hreflang="${escapeRegExp(hreflang)}" href="[^"]*"\\s*/?>`),
    `<link rel="alternate" hreflang="${hreflang}" href="${escapeAttribute(href)}" />`,
  )
}

function replaceOrInsert(html, pattern, replacement) {
  if (pattern.test(html)) return html.replace(pattern, replacement)
  return html.replace('</head>', `    ${replacement}\n  </head>`)
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/"/g, '&quot;')
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function escapeScriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function cleanVerificationToken(value) {
  return String(value || '').replace(/[<>"'\s]/g, '').trim()
}
