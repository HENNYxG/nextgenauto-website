const canonicalOrigin = 'https://carsnextgen.com'
const brandName = 'Next Gen Auto'
const seoBusinessName = 'Next Gen Car Rental Aruba'
const siteDescription = 'Book a budget-friendly rental car in Aruba with Next Gen Auto. Choose compact cars, SUVs, vans, airport shuttle pickup, hotel delivery, transparent pricing, and 24-hour booking request confirmation.'
const logoUrl = `${canonicalOrigin}/assets/next-gen-logo-clean.png`
const heroUrl = `${canonicalOrigin}/assets/hero-aruba-DGl7Lcx5.jpg`
const googleMapsUrl = 'https://www.google.com/maps/place/Next+Gen+Car+Rental+Aruba/@12.5213419,-69.9998143,1155m/data=!3m2!1e3!4b1!4m6!3m5!1s0x8e85399119ca114f:0x7e62ccbf3ff011c2!8m2!3d12.5213419!4d-69.9998143!16s%2Fg%2F11xdl_h9nb?entry=tts'

const carSeo = {
  c1: {
    slug: 'compact-car-rental-aruba',
    name: 'Compact',
    category: 'Compact car rental',
    image: '/assets/fleet-compact.webp',
    price: 39,
    seats: 5,
    doors: 5,
    transmission: 'Automatic',
    airCon: true,
    similarModels: 'Kia Picanto, Nissan March or similar',
    description: 'Fuel-efficient compact car rental in Aruba for couples, solo travelers, airport pickup, hotel delivery, and easy island driving.',
  },
  c2: {
    slug: 'mid-size-car-rental-aruba',
    name: 'Mid-Size',
    category: 'Mid-size car rental',
    image: '/assets/fleet-mid-size.webp',
    price: 55,
    seats: 5,
    doors: 5,
    transmission: 'Automatic',
    airCon: true,
    similarModels: 'Hyundai Accent, Kia Rio or similar',
    description: 'Comfortable mid-size car rental in Aruba with automatic transmission, air conditioning, and room for beach bags or day-trip gear.',
  },
  c3: {
    slug: 'full-size-car-rental-aruba',
    name: 'Full-Size',
    category: 'Full-size car rental',
    image: '/assets/fleet-full-size.webp',
    price: 69,
    seats: 5,
    doors: 5,
    transmission: 'Automatic',
    airCon: true,
    similarModels: 'Hyundai Sonata, Hyundai Elantra or similar',
    description: 'Full-size car rental in Aruba for families and longer drives with more cabin space, comfort, and transparent daily pricing.',
  },
  c4: {
    slug: 'suv-rental-aruba',
    name: 'SUV',
    category: 'SUV rental',
    image: '/assets/fleet-suv.webp',
    price: 79,
    seats: 5,
    doors: 5,
    transmission: 'Automatic',
    airCon: true,
    similarModels: 'Mazda CX-5, Kia Sportage or similar',
    description: 'SUV rental in Aruba with flexible luggage room, higher seating, automatic transmission, and airport or hotel pickup options.',
  },
  c5: {
    slug: 'mini-van-rental-aruba',
    name: 'Mini-Van',
    category: 'Mini-van rental',
    image: '/assets/fleet-mini-van.webp',
    price: 119,
    seats: 9,
    doors: 5,
    transmission: 'Automatic',
    airCon: true,
    similarModels: 'Kia Carnival or similar',
    description: 'Mini-van rental in Aruba for families and groups, with generous seating, luggage room, and island-wide pickup options.',
  },
  c6: {
    slug: 'sprinter-van-rental-aruba',
    name: 'Sprinter Van',
    category: 'Sprinter van rental',
    image: '/assets/fleet-sprinter-van.webp',
    price: 149,
    seats: 12,
    doors: 5,
    transmission: 'Automatic',
    airCon: true,
    similarModels: 'Hyundai H-1 or similar',
    description: 'Sprinter van rental in Aruba for larger groups, wedding parties, family travel, airport pickup, and hotel delivery.',
  },
}

const routeMeta = {
  '/': {
    title: 'Next Gen Car Rental Aruba | Airport Pickup and Hotel Delivery',
    description: siteDescription,
    image: heroUrl,
    imageAlt: 'Next Gen Auto rental cars in Aruba',
    breadcrumbs: [['Home', '/']],
  },
  '/cars': {
    title: 'Rental Cars in Aruba | Compact, SUV and Van Fleet',
    description: 'Compare Aruba rental cars from Next Gen Auto, including compact cars, mid-size cars, SUVs, mini-vans, and sprinter vans with transparent daily pricing.',
    breadcrumbs: [['Home', '/'], ['Fleet', '/cars']],
  },
  '/booking': {
    title: 'Book a Car Rental in Aruba | Next Gen Auto',
    description: 'Request your Aruba car rental online with pickup date, return date, vehicle category, add-ons, flight details, and 24-hour confirmation by email.',
    breadcrumbs: [['Home', '/'], ['Book Now', '/booking']],
  },
  '/booking/confirmed': {
    title: 'Booking Request Received | Next Gen Auto',
    description: 'Your Aruba car rental request has been received by Next Gen Auto.',
    robots: 'noindex, nofollow',
  },
  '/about': {
    title: 'About Next Gen Auto | Aruba Car Rental Agency',
    description: 'Meet Next Gen Auto, a family-owned Aruba car rental agency offering clean vehicles, straightforward pricing, and flexible island pickup options.',
    breadcrumbs: [['Home', '/'], ['About Us', '/about']],
  },
  '/contact': {
    title: 'Contact Next Gen Auto | Aruba Car Rental Help',
    description: 'Contact Next Gen Auto for Aruba car rental questions, airport pickup, hotel delivery, WhatsApp support, rental terms, and booking help.',
    breadcrumbs: [['Home', '/'], ['Contact', '/contact']],
  },
  '/faqs': {
    title: 'Aruba Car Rental FAQs | Next Gen Auto',
    description: 'Answers to common Aruba car rental questions about booking confirmation, airport pickup, WhatsApp, insurance, driver requirements, and cancellations.',
    breadcrumbs: [['Home', '/'], ['FAQs', '/faqs']],
    faq: true,
  },
  '/rental-terms': {
    title: 'Aruba Rental Car Terms | Next Gen Auto',
    description: 'Review Next Gen Auto rental terms for Aruba, including driver age, license requirements, deposits, fuel policy, cancellation rules, and road use.',
    breadcrumbs: [['Home', '/'], ['Rental Terms', '/rental-terms']],
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Next Gen Auto Aruba',
    description: 'Read how Next Gen Auto handles booking information, contact details, analytics, and privacy requests for Aruba car rental customers.',
    breadcrumbs: [['Home', '/'], ['Privacy Policy', '/privacy-policy']],
  },
}

export const indexedSeoPaths = [
  { path: '/', priority: '1.0' },
  { path: '/booking', priority: '0.9' },
  { path: '/cars', priority: '0.9' },
  ...Object.entries(carSeo).map(([id]) => ({ path: carPath(id), priority: '0.8' })),
  { path: '/about', priority: '0.7' },
  { path: '/contact', priority: '0.7' },
  { path: '/faqs', priority: '0.7' },
  { path: '/rental-terms', priority: '0.6' },
  { path: '/privacy-policy', priority: '0.3' },
]

const faqSchemaItems = [
  ['Is my booking confirmed as soon as I submit it?', 'Your request is received right away, then the team reviews vehicle availability and trip details. You will receive the official booking confirmation by email within 24 hours.'],
  ['Where can I pick up the car?', 'You can choose Aruba Airport shuttle service, hotel or Airbnb drop-off, hotel or Airbnb pick-up to the office, or walk in at the Next Gen Rental Office.'],
  ['What are the standard pickup and return hours?', 'Standard pickup and return times are available from 8:00 AM to 6:00 PM. The After Hours Pickup/Dropoff add-on is available for times outside that window.'],
  ['What do I need at pickup?', 'Bring a valid driver license, matching ID or passport, and a payment method for the rental balance and security hold.'],
  ['Is insurance included?', 'Basic Third-Party Liability is included with every booking. Optional coverage upgrades may be available at pickup.'],
]

const normalizePath = (pathname = '/') => {
  const path = pathname.split('?')[0].split('#')[0] || '/'
  if (path === '/') return '/'
  return path.replace(/\/+$/, '')
}

export function carPath(carId) {
  return `/cars/${carSeo[carId]?.slug || carId}`
}

export function carIdFromRoute(routeValue) {
  if (carSeo[routeValue]) return routeValue
  const found = Object.entries(carSeo).find(([, meta]) => meta.slug === routeValue)
  return found ? found[0] : routeValue
}

export function getCanonicalPath(pathname) {
  const path = normalizePath(pathname)
  if (path.startsWith('/cars/')) {
    const routeValue = decodeURIComponent(path.split('/')[2] || '')
    const carId = carIdFromRoute(routeValue)
    if (carSeo[carId]) return carPath(carId)
  }
  return path
}

export function getSeoMeta(pathname) {
  const path = normalizePath(pathname)
  if (path.startsWith('/admin')) {
    return {
      title: 'Next Gen Auto Admin',
      description: 'Next Gen Auto admin area.',
      canonicalPath: path,
      robots: 'noindex, nofollow',
    }
  }
  if (path.startsWith('/cars/')) {
    const routeValue = decodeURIComponent(path.split('/')[2] || '')
    const carId = carIdFromRoute(routeValue)
    const car = carSeo[carId]
    if (car) {
      return {
        title: `${car.name} Rental in Aruba | ${brandName}`,
        description: car.description,
        canonicalPath: carPath(carId),
        image: `${canonicalOrigin}${car.image}`,
        imageAlt: `${car.name} rental car from Next Gen Auto in Aruba`,
        carId,
        breadcrumbs: [['Home', '/'], ['Fleet', '/cars'], [car.name, carPath(carId)]],
      }
    }
  }
  const meta = routeMeta[path] || {
    title: `Page Not Found | ${brandName}`,
    description: `The page you requested could not be found on ${brandName}.`,
    canonicalPath: path,
    robots: 'noindex, nofollow',
  }
  return {
    canonicalPath: path,
    image: heroUrl,
    ...meta,
  }
}

export function getSeoHead(pathname) {
  const meta = getSeoMeta(pathname)
  const canonical = `${canonicalOrigin}${meta.canonicalPath || getCanonicalPath(pathname)}`
  const image = meta.image || heroUrl
  const isVehicleImage = image.endsWith('.webp')
  const imageAlt = meta.imageAlt || 'Next Gen Auto car rental in Aruba'
  return {
    title: meta.title,
    description: meta.description,
    canonical,
    robots: meta.robots || 'index, follow, max-image-preview:large',
    openGraph: {
      type: meta.carId ? 'product' : 'website',
      siteName: brandName,
      title: meta.title,
      description: meta.description,
      url: canonical,
      image,
      imageAlt,
      imageWidth: isVehicleImage ? '1200' : '1920',
      imageHeight: isVehicleImage ? '900' : '1280',
      imageType: isVehicleImage ? 'image/webp' : 'image/jpeg',
    },
    twitter: {
      card: 'summary_large_image',
      title: meta.title,
      description: meta.description,
      image,
      imageAlt,
    },
    jsonLd: buildJsonLd(meta, canonical),
  }
}

export function getSitemapXml(lastmod = '2026-07-03') {
  const urls = indexedSeoPaths.map(({ path, priority }) => {
    const head = getSeoHead(path)
    const image = head.openGraph.image
    const imageBlock = image ? `
    <image:image>
      <image:loc>${image}</image:loc>
      <image:title>${escapeXml(head.title)}</image:title>
      <image:caption>${escapeXml(head.openGraph.imageAlt)}</image:caption>
    </image:image>` : ''
    return `  <url>
    <loc>${canonicalOrigin}${path}</loc>
    <lastmod>${lastmod}</lastmod>
    <priority>${priority}</priority>
${imageBlock}
  </url>`
  }).join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>
`
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function applySeo(pathname) {
  if (typeof document === 'undefined') return
  const head = getSeoHead(pathname)

  document.documentElement.lang = 'en-AW'
  document.title = head.title
  setMeta('description', head.description)
  setMeta('robots', head.robots)
  setLink('canonical', head.canonical)
  setAlternate('en-AW', head.canonical)
  setAlternate('x-default', head.canonical)
  setMetaProperty('og:type', head.openGraph.type)
  setMetaProperty('og:site_name', head.openGraph.siteName)
  setMetaProperty('og:title', head.openGraph.title)
  setMetaProperty('og:description', head.openGraph.description)
  setMetaProperty('og:url', head.openGraph.url)
  setMetaProperty('og:image', head.openGraph.image)
  setMetaProperty('og:image:width', head.openGraph.imageWidth)
  setMetaProperty('og:image:height', head.openGraph.imageHeight)
  setMetaProperty('og:image:type', head.openGraph.imageType)
  setMetaProperty('og:image:alt', head.openGraph.imageAlt)
  setMeta('twitter:card', head.twitter.card)
  setMeta('twitter:title', head.twitter.title)
  setMeta('twitter:description', head.twitter.description)
  setMeta('twitter:image', head.twitter.image)
  setMeta('twitter:image:alt', head.twitter.imageAlt)
  setJsonLd(head.jsonLd)
}

function buildJsonLd(meta, canonicalUrl) {
  const graph = [
    {
      '@type': ['LocalBusiness', 'AutoRental'],
      '@id': `${canonicalOrigin}/#localbusiness`,
      name: seoBusinessName,
      alternateName: brandName,
      description: siteDescription,
      url: canonicalOrigin,
      sameAs: [googleMapsUrl],
      logo: logoUrl,
      image: heroUrl,
      telephone: '+297 742 8545',
      email: 'office@carsnextgen.com',
      priceRange: '$',
      currenciesAccepted: 'USD, AWG',
      paymentAccepted: 'Credit Card',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Hooiberg 26C',
        addressLocality: 'Santa Cruz',
        addressRegion: 'Aruba',
        addressCountry: 'AW',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: 12.5213419,
        longitude: -69.9998143,
      },
      hasMap: googleMapsUrl,
      areaServed: [
        { '@type': 'Country', name: 'Aruba' },
        { '@type': 'City', name: 'Oranjestad' },
        { '@type': 'Airport', name: 'Queen Beatrix International Airport' },
      ],
      openingHoursSpecification: [{
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '07:00',
        closes: '21:00',
      }],
      makesOffer: Object.entries(carSeo).map(([id, car]) => ({
        '@type': 'Offer',
        '@id': `${canonicalOrigin}${carPath(id)}#offer`,
        itemOffered: {
          '@type': 'Car',
          name: `${car.name} rental car`,
          vehicleConfiguration: car.category,
          vehicleSeatingCapacity: car.seats,
          numberOfDoors: car.doors,
          vehicleTransmission: car.transmission,
          additionalProperty: carProperties(car),
        },
        priceCurrency: 'USD',
        price: car.price,
        url: `${canonicalOrigin}${carPath(id)}`,
      })),
    },
    {
      '@type': 'Organization',
      '@id': `${canonicalOrigin}/#organization`,
      name: brandName,
      description: siteDescription,
      url: canonicalOrigin,
      sameAs: [googleMapsUrl],
      logo: logoUrl,
      contactPoint: [{
        '@type': 'ContactPoint',
        telephone: '+297 742 8545',
        email: 'office@carsnextgen.com',
        contactType: 'customer service',
        areaServed: 'AW',
        availableLanguage: ['English', 'Dutch', 'Spanish', 'Papiamento'],
      }],
    },
    {
      '@type': 'WebSite',
      '@id': `${canonicalOrigin}/#website`,
      name: brandName,
      alternateName: seoBusinessName,
      url: canonicalOrigin,
      publisher: { '@id': `${canonicalOrigin}/#organization` },
      inLanguage: 'en-AW',
    },
  ]

  graph.push({
    '@type': 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: meta.title,
    description: meta.description,
    isPartOf: { '@id': `${canonicalOrigin}/#website` },
    about: meta.carId ? { '@id': `${canonicalUrl}#product` } : { '@id': `${canonicalOrigin}/#localbusiness` },
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: meta.image || heroUrl,
    },
    inLanguage: 'en-AW',
    ...(meta.breadcrumbs?.length ? { breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` } } : {}),
    ...(meta.faq ? { mainEntity: { '@id': `${canonicalUrl}#faq` } } : {}),
  })

  if (meta.breadcrumbs?.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: meta.breadcrumbs.map(([name, path], index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name,
        item: `${canonicalOrigin}${path}`,
      })),
    })
  }

  if (meta.carId && carSeo[meta.carId]) {
    const car = carSeo[meta.carId]
    graph.push({
      '@type': 'Product',
      '@id': `${canonicalUrl}#product`,
      name: `${car.name} rental in Aruba`,
      image: `${canonicalOrigin}${car.image}`,
      description: car.description,
      brand: { '@id': `${canonicalOrigin}/#organization` },
      category: car.category,
      vehicleSeatingCapacity: car.seats,
      numberOfDoors: car.doors,
      vehicleTransmission: car.transmission,
      additionalProperty: carProperties(car),
      offers: {
        '@type': 'Offer',
        '@id': `${canonicalUrl}#offer`,
        url: canonicalUrl,
        priceCurrency: 'USD',
        price: car.price,
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/UsedCondition',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: car.price,
          priceCurrency: 'USD',
          unitText: 'day',
        },
      },
    })
  }

  if (meta.faq) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: faqSchemaItems.map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: answer,
        },
      })),
    })
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  }
}

function carProperties(car) {
  return [
    ['Seats', car.seats],
    ['Doors', car.doors],
    ['Transmission', car.transmission],
    ['Air conditioning', car.airCon ? 'Yes' : 'No'],
    ['Similar models', car.similarModels],
    ['Rental category', car.category],
  ].map(([name, value]) => ({
    '@type': 'PropertyValue',
    name,
    value,
  }))
}

function setMeta(name, content) {
  let tag = document.head.querySelector(`meta[name="${cssEscape(name)}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('name', name)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function setMetaProperty(property, content) {
  let tag = document.head.querySelector(`meta[property="${cssEscape(property)}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('property', property)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function setLink(rel, href) {
  let tag = document.head.querySelector(`link[rel="${cssEscape(rel)}"]`)
  if (!tag) {
    tag = document.createElement('link')
    tag.setAttribute('rel', rel)
    document.head.appendChild(tag)
  }
  tag.setAttribute('href', href)
}

function setAlternate(hreflang, href) {
  let tag = document.head.querySelector(`link[rel="alternate"][hreflang="${cssEscape(hreflang)}"]`)
  if (!tag) {
    tag = document.createElement('link')
    tag.setAttribute('rel', 'alternate')
    tag.setAttribute('hreflang', hreflang)
    document.head.appendChild(tag)
  }
  tag.setAttribute('href', href)
}

function setJsonLd(data) {
  let tag = document.head.querySelector('script[data-seo-jsonld="true"]')
  if (!tag) {
    tag = document.createElement('script')
    tag.type = 'application/ld+json'
    tag.dataset.seoJsonld = 'true'
    document.head.appendChild(tag)
  }
  tag.textContent = JSON.stringify(data)
}

function cssEscape(value) {
  return String(value).replace(/"/g, '\\"')
}
