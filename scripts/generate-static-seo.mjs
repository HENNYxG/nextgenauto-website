import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getLocalizedSitemapXml, getSeoHead, getSitemapXml, indexedSeoPaths, renderStaticSeoBody } from '../src/seo.js'
import { stripLocalePath } from '../src/lib/i18n.js'
import { heroPreloadHtml } from '../src/heroImage.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(root, 'dist')
const indexPath = path.join(distDir, 'index.html')
const baseHtml = await readFile(indexPath, 'utf8')
// Google ignores <lastmod> when every URL carries the build date, which
// made the dates useless as a freshness signal. Leave it out unless a real
// per-page modification date is known (SITEMAP_LASTMOD can pin one).
const lastmod = process.env.SITEMAP_LASTMOD || ''
const googleSiteVerification = cleanVerificationToken(process.env.VITE_GOOGLE_SITE_VERIFICATION || process.env.GOOGLE_SITE_VERIFICATION)

// index.html preloads the home page hero. On every other route that image is
// never rendered, so the preload is a wasted download competing for bandwidth
// with the route's real LCP element. Swap in the route's own above-the-fold
// image, or drop the preload where the route has none.
const heroPreload = heroPreloadHtml
// The srcset/sizes here must match the <picture> in AboutPage, or the browser
// discards the preload and fetches a second copy.
const aboutTeamPreload = '<link rel="preload" as="image" type="image/webp"'
  + ' href="/assets/about-team-760.webp"'
  + ' imagesrcset="/assets/about-team-760.webp 760w, /assets/about-team-1280.webp 1280w"'
  + ' imagesizes="(min-width: 1280px) 1216px, (min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"'
  + ' fetchpriority="high" />'
const lcpPreloadByRoute = {
  '/': heroPreload,
  '/about': aboutTeamPreload,
}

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

function renderLcpPreload(html, routePath) {
  // Fail the build rather than silently preloading the hero on every route.
  if (!html.includes(heroPreload)) throw new Error('index.html hero preload does not match src/heroImage.js')
  const preload = lcpPreloadByRoute[stripLocalePath(routePath)]
  if (!preload) return html.replace(`    ${heroPreload}\n`, '').replace(heroPreload, '')
  return preload === heroPreload ? html : html.replace(heroPreload, preload)
}

function renderRouteHtml(template, routePath) {
  const head = getSeoHead(routePath)
  let html = template

  html = renderLcpPreload(html, routePath)
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${escapeAttribute(head.language)}"${head.translate ? '' : ' translate="no"'}>`)
  if (!head.translate) html = upsertMetaName(html, 'google', 'notranslate')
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
  // Drop template hreflang links a page does not have (Spanish-only pages).
  html = html.replace(/\s*<link rel="alternate" hreflang="([^"]+)" href="[^"]*"\s*\/?>/g, (tag, language) => head.alternates[language] ? tag : '')
  Object.entries(head.alternates).forEach(([language, href]) => {
    html = upsertAlternate(html, language, href)
  })

  const jsonLd = `<script type="application/ld+json" data-seo-jsonld="true">${escapeScriptJson(head.jsonLd)}</script>`
  if (html.includes('data-seo-jsonld="true"')) {
    html = html.replace(/<script type="application\/ld\+json" data-seo-jsonld="true">[\s\S]*?<\/script>/, jsonLd)
  } else {
    html = html.replace('</head>', `    ${jsonLd}\n  </head>`)
  }

  // The SEO document is what a non-scripting crawler reads. Browsers hide it via
  // the `js` class set in index.html and show this placeholder instead, so the
  // bare text version never flashes past before React mounts.
  const appBoot = '<div class="app-boot" aria-hidden="true"><img src="/assets/next-gen-logo-mark.webp" alt="" width="64" height="52" /></div>'
  html = html.replace(
    /<div id="root"><\/div>/,
    `<div id="root">${renderStaticSeoBody(routePath)}${appBoot}</div>`,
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
