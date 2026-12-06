// Search engines read a car's daily price in two places: the structured data
// (JSON-LD) and the crawlable "USD $X/day" line. Both are written at build
// time from fixed numbers in src/seo.js, while the price customers see comes
// from the saved fleet, or from Nomora when it prices the site. These helpers
// put the price customers see into both places. When that price is unknown,
// they leave the price out rather than publish one that may be wrong.

const carPathPattern = /\/cars\/([a-z0-9-]+)\/?$/

// { 'compact-car-rental-aruba': 50, ... } for active cars with a valid price.
// When several cars share a page (the 7-seater page), it gets the lowest price.
export function carPricesBySlug(cars, slugById) {
  const prices = {}
  for (const car of Array.isArray(cars) ? cars : []) {
    const slug = slugById?.[car?.id]
    const price = Number(car?.pricePerDay)
    if (slug && car.status === 'active' && Number.isFinite(price) && price > 0 && !(prices[slug] <= price)) prices[slug] = price
  }
  return prices
}

function slugFromOfferUrl(url) {
  if (typeof url !== 'string') return ''
  try {
    return new URL(url, 'https://carsnextgen.com').pathname.match(carPathPattern)?.[1] || ''
  } catch {
    return ''
  }
}

// Returns a copy of the JSON-LD in which every Offer for a car page carries
// the live price, or no price at all when `prices` has none for that car.
// `prices` null means no price is known for any car.
export function withLiveOfferPrices(jsonLd, prices) {
  const visit = (node) => {
    if (Array.isArray(node)) return node.map(visit)
    if (!node || typeof node !== 'object') return node
    const next = Object.fromEntries(Object.entries(node).map(([key, value]) => [key, visit(value)]))
    const types = [].concat(next['@type'] || [])
    const slug = types.includes('Offer') ? slugFromOfferUrl(next.url) : ''
    if (!slug) return next
    const price = prices?.[slug]
    if (Number.isFinite(price) && price > 0) {
      next.price = price
      next.priceCurrency = 'USD'
      if (next.priceSpecification && typeof next.priceSpecification === 'object') {
        next.priceSpecification = { ...next.priceSpecification, price, priceCurrency: 'USD' }
      }
    } else {
      delete next.price
      delete next.priceCurrency
      delete next.priceSpecification
    }
    return next
  }
  return visit(jsonLd)
}

export function formatDailyPrice(price) {
  return Number.isInteger(price) ? String(price) : price.toFixed(2)
}

function escapeScriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

const jsonLdScriptPattern = /(<script type="application\/ld\+json" data-seo-jsonld="true">)([\s\S]*?)(<\/script>)/
const priceLinePattern = /<p data-nga-car-price="([a-z0-9-]+)">USD \$[0-9.]+(\/[^<]*)<\/p>/g

export function pageHasCarPrices(html) {
  return html.includes('data-nga-car-price=') || (html.includes('data-seo-jsonld="true"') && html.includes('"priceCurrency"'))
}

// Lays live prices over a prerendered page.
export function withLiveCarPriceHtml(html, prices) {
  let body = html.replace(priceLinePattern, (_line, slug, unit) => {
    const price = prices?.[slug]
    return Number.isFinite(price) && price > 0
      ? `<p data-nga-car-price="${slug}">USD $${formatDailyPrice(price)}${unit}</p>`
      : ''
  })
  body = body.replace(jsonLdScriptPattern, (whole, open, json, close) => {
    try {
      return `${open}${escapeScriptJson(withLiveOfferPrices(JSON.parse(json), prices))}${close}`
    } catch {
      return whole
    }
  })
  return body
}
