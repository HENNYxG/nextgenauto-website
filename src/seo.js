import { localeFromPath, localizedPath, stripLocalePath } from './lib/i18n.js'

const canonicalOrigin = 'https://carsnextgen.com'
const brandName = 'Next Gen Auto'
const seoBusinessName = 'Next Gen Car Rental Aruba'
const legalBusinessName = 'Next Gen Vacations and More VBA'
const logoUrl = `${canonicalOrigin}/assets/next-gen-logo-clean.png`
const heroUrl = `${canonicalOrigin}/assets/hero-aruba-DGl7Lcx5.jpg`
const googleMapsUrl = 'https://www.google.com/maps/place/Next+Gen+Car+Rental+Aruba/@12.5213419,-69.9998143,1155m/data=!3m2!1e3!4b1!4m6!3m5!1s0x8e85399119ca114f:0x7e62ccbf3ff011c2!8m2!3d12.5213419!4d-69.9998143!16s%2Fg%2F11xdl_h9nb?entry=tts'

const localeInfo = {
  en: {
    htmlLanguage: 'en-AW',
    siteDescription: 'Book a budget-friendly rental car in Aruba with Next Gen Auto. Choose compact cars, SUVs, vans, airport shuttle pickup, hotel delivery, transparent pricing, and a response to your booking request within 24 hours.',
    nav: {
      home: 'Home',
      fleet: 'Fleet',
      booking: 'Book Now',
      about: 'About Us',
      contact: 'Contact',
      faqs: 'FAQs',
      terms: 'Rental Terms',
      privacy: 'Privacy Policy',
    },
  },
  es: {
    htmlLanguage: 'es-AW',
    siteDescription: 'Alquila un auto económico en Aruba con Next Gen Auto. Elige autos compactos, SUV y vans con recogida en el aeropuerto, entrega en hoteles, precios transparentes y respuesta a tu solicitud dentro de 24 horas.',
    nav: {
      home: 'Inicio',
      fleet: 'Flota',
      booking: 'Reservar ahora',
      about: 'Sobre nosotros',
      contact: 'Contacto',
      faqs: 'Preguntas frecuentes',
      terms: 'Términos de alquiler',
      privacy: 'Política de privacidad',
    },
  },
}

const carSeo = {
  c1: {
    slug: 'compact-car-rental-aruba',
    name: { en: 'Compact', es: 'Compacto' },
    category: { en: 'Compact car rental', es: 'Alquiler de auto compacto' },
    image: '/assets/fleet-compact.webp',
    price: 39,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático' },
    similarModels: { en: 'Kia Picanto, Nissan March or similar', es: 'Kia Picanto, Nissan March o similar' },
    description: {
      en: 'Fuel-efficient compact car rental in Aruba for couples, solo travelers, airport pickup, hotel delivery, and easy island driving.',
      es: 'Alquiler de auto compacto y económico en Aruba para parejas y viajeros solos, con recogida en el aeropuerto, entrega en hoteles y conducción fácil por la isla.',
    },
  },
  c2: {
    slug: 'mid-size-car-rental-aruba',
    name: { en: 'Mid-Size', es: 'Mediano' },
    category: { en: 'Mid-size car rental', es: 'Alquiler de auto mediano' },
    image: '/assets/fleet-mid-size.webp',
    price: 55,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático' },
    similarModels: { en: 'Hyundai Accent, Kia Rio or similar', es: 'Hyundai Accent, Kia Rio o similar' },
    description: {
      en: 'Comfortable mid-size car rental in Aruba with automatic transmission, air conditioning, and room for beach bags or day-trip gear.',
      es: 'Alquiler de auto mediano y cómodo en Aruba, con transmisión automática, aire acondicionado y espacio para equipaje o artículos de playa.',
    },
  },
  c3: {
    slug: 'full-size-car-rental-aruba',
    name: { en: 'Full-Size', es: 'Tamaño completo' },
    category: { en: 'Full-size car rental', es: 'Alquiler de auto de tamaño completo' },
    image: '/assets/fleet-full-size.webp',
    price: 69,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático' },
    similarModels: { en: 'Hyundai Sonata, Hyundai Elantra or similar', es: 'Hyundai Sonata, Hyundai Elantra o similar' },
    description: {
      en: 'Full-size car rental in Aruba for families and longer drives with more cabin space, comfort, and transparent daily pricing.',
      es: 'Alquiler de auto de tamaño completo en Aruba para familias y recorridos largos, con más espacio, comodidad y tarifas diarias transparentes.',
    },
  },
  c4: {
    slug: 'suv-rental-aruba',
    name: { en: 'SUV', es: 'SUV' },
    category: { en: 'SUV rental', es: 'Alquiler de SUV' },
    image: '/assets/fleet-suv.webp',
    price: 79,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático' },
    similarModels: { en: 'Mazda CX-5, Kia Sportage or similar', es: 'Mazda CX-5, Kia Sportage o similar' },
    description: {
      en: 'SUV rental in Aruba with flexible luggage room, higher seating, automatic transmission, and airport or hotel pickup options.',
      es: 'Alquiler de SUV en Aruba con amplio espacio para equipaje, asientos elevados, transmisión automática y recogida en el aeropuerto o el hotel.',
    },
  },
  c5: {
    slug: 'mini-van-rental-aruba',
    name: { en: 'Mini-Van', es: 'Miniván' },
    category: { en: 'Mini-van rental', es: 'Alquiler de miniván' },
    image: '/assets/fleet-mini-van.webp',
    price: 119,
    seats: 9,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático' },
    similarModels: { en: 'Kia Carnival or similar', es: 'Kia Carnival o similar' },
    description: {
      en: 'Mini-van rental in Aruba for families and groups, with generous seating, luggage room, and island-wide pickup options.',
      es: 'Alquiler de miniván en Aruba para familias y grupos, con amplio espacio para pasajeros y equipaje y opciones de recogida en toda la isla.',
    },
  },
  c6: {
    slug: 'sprinter-van-rental-aruba',
    name: { en: 'Sprinter Van', es: 'Van Sprinter' },
    category: { en: 'Sprinter van rental', es: 'Alquiler de van Sprinter' },
    image: '/assets/fleet-sprinter-van.webp',
    price: 149,
    seats: 12,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático' },
    similarModels: { en: 'Hyundai H-1 or similar', es: 'Hyundai H-1 o similar' },
    description: {
      en: 'Sprinter van rental in Aruba for larger groups, wedding parties, family travel, airport pickup, and hotel delivery.',
      es: 'Alquiler de van Sprinter en Aruba para grupos grandes, bodas y familias, con recogida en el aeropuerto y entrega en hoteles.',
    },
  },
}

const carLocalGuidance = {
  c1: {
    en: 'A compact car is an easy match for couples and solo travelers who expect to spend time around Oranjestad, Eagle Beach, Palm Beach, and the main hotel areas. Its smaller footprint makes busy parking areas simpler, while the automatic transmission and air conditioning keep everyday island drives comfortable. Pack light when possible: this category prioritizes efficient size and easy handling over large-group luggage capacity.',
    es: 'Un auto compacto es una opción práctica para parejas y viajeros solos que planean visitar Oranjestad, Eagle Beach, Palm Beach y las principales zonas hoteleras. Su tamaño facilita el estacionamiento en áreas concurridas, mientras que la transmisión automática y el aire acondicionado hacen más cómodos los recorridos diarios. Recomendamos viajar con equipaje ligero, ya que esta categoría prioriza la eficiencia y la facilidad de manejo.',
  },
  c2: {
    en: 'The mid-size category balances easy island handling with more space for beach bags, shopping, and day-trip gear. It works well for two to four travelers who want a comfortable cabin without moving up to a larger vehicle. This is a practical all-around choice for routes between the airport, Oranjestad, the low-rise and high-rise hotel districts, and the paved roads serving Aruba’s popular beaches.',
    es: 'La categoría mediana combina un manejo sencillo con más espacio para bolsos de playa, compras y artículos para excursiones. Es una opción cómoda para dos a cuatro viajeros que desean una cabina amplia sin pasar a un vehículo grande. Resulta práctica para recorrer las rutas entre el aeropuerto, Oranjestad, las zonas hoteleras y las carreteras pavimentadas que conectan las playas más visitadas de Aruba.',
  },
  c3: {
    en: 'A full-size car gives families and adult travelers extra cabin comfort for longer days on the road. The larger interior is useful when your Aruba plan combines beach stops, restaurants, shopping, and hotel transfers in one day. It remains familiar to drive while offering more room than the compact and mid-size categories, making it a sensible option for guests who value passenger space over the higher seating position of an SUV.',
    es: 'Un auto de tamaño completo ofrece más comodidad interior para familias y viajeros adultos durante días largos de recorrido. El espacio adicional es útil cuando el itinerario combina playas, restaurantes, compras y traslados al hotel. Sigue siendo fácil de conducir y brinda más amplitud que las categorías compacta y mediana, ideal para quienes priorizan el espacio de los pasajeros sobre la posición elevada de una SUV.',
  },
  c4: {
    en: 'An SUV is well suited to travelers who prefer higher seating and flexible luggage room for airport transfers, beach equipment, or family day trips. It is intended for Aruba’s public paved-road network; off-road driving is not permitted under the rental terms. Choose this category for visibility, cabin flexibility, and comfortable island touring—not for trails. The automatic transmission keeps the driving experience straightforward from pickup onward.',
    es: 'Una SUV es ideal para quienes prefieren una posición de conducción elevada y espacio flexible para equipaje, traslados al aeropuerto o artículos de playa. Está destinada a la red de carreteras públicas pavimentadas de Aruba; los términos de alquiler no permiten conducir fuera de carretera. Elige esta categoría por su visibilidad, versatilidad interior y comodidad para recorrer la isla, no para transitar por senderos.',
  },
  c5: {
    en: 'The mini-van category is designed for families and groups that need up to nine seats in one vehicle. It can simplify airport and hotel coordination by keeping the group together, but passenger count and luggage volume should be considered together before booking. If every seat will be occupied, share the number of suitcases in the request so the team can confirm that the selected category fits the complete travel party.',
    es: 'La categoría miniván está pensada para familias y grupos que necesitan hasta nueve asientos en un solo vehículo. Facilita la coordinación en el aeropuerto y el hotel al mantener al grupo unido, pero conviene considerar juntos el número de pasajeros y el volumen de equipaje. Si se ocuparán todos los asientos, indica cuántas maletas llevan para que el equipo confirme que la categoría es adecuada.',
  },
  c6: {
    en: 'A Sprinter-style van is the largest passenger option in the fleet, with seating for groups of up to twelve. It is useful for extended families, wedding parties, and coordinated group arrivals. Large-vehicle parking and hotel loading areas deserve extra planning, so include the pickup location, passenger total, and luggage count in the booking request. The team can then review the route and confirm the most practical handoff arrangement.',
    es: 'Una van tipo Sprinter es la opción de pasajeros más grande de la flota, con asientos para grupos de hasta doce personas. Es útil para familias numerosas, bodas y llegadas coordinadas. El estacionamiento y las zonas de carga requieren mayor planificación, por lo que debes incluir el lugar de recogida, el total de pasajeros y la cantidad de equipaje en la solicitud para organizar una entrega práctica.',
  },
}

const sharedRentalGuidance = {
  en: 'Next Gen Auto offers airport shuttle pickup, hotel or Airbnb delivery, and office pickup in Aruba. Booking requests start with a two-day selectable rental period; minimum charges and any optional delivery or after-hours costs are shown before the request is submitted. Basic Third-Party Liability, unlimited island mileage, and roadside help are described in the rental information. Availability is reviewed by the local team, and a request becomes a reservation only after a confirmation email is sent.',
  es: 'Next Gen Auto ofrece recogida con traslado desde el aeropuerto, entrega en hotel o Airbnb y recogida en la oficina en Aruba. Las solicitudes permiten seleccionar desde dos días; los cargos mínimos y los costos opcionales de entrega u horario especial se muestran antes de enviar. La información del alquiler explica la responsabilidad civil básica, el kilometraje ilimitado en la isla y la asistencia en carretera. La reserva queda confirmada únicamente después de recibir el correo de confirmación.',
}

export function getCarSeoContent(carId, locale = 'en') {
  const resolvedLocale = locale === 'es' ? 'es' : 'en'
  const car = carSeo[carId]
  if (!car) return null
  return {
    title: resolvedLocale === 'es' ? 'Consejos locales para conducir' : 'Local driving guidance',
    guide: carLocalGuidance[carId][resolvedLocale],
    rental: sharedRentalGuidance[resolvedLocale],
    fleetTitle: resolvedLocale === 'es' ? 'Compara otras categorías de alquiler' : 'Compare other rental categories',
    fleet: Object.entries(carSeo).map(([id, item]) => ({
      id,
      name: item.name[resolvedLocale],
      path: localizedPath(carPath(id), resolvedLocale),
    })),
  }
}

const routeMeta = {
  en: {
    '/': {
      title: 'Next Gen Car Rental Aruba | Airport Pickup and Hotel Delivery',
      heading: 'Rental cars in Aruba with easy airport and hotel pickup',
      description: localeInfo.en.siteDescription,
      imageAlt: 'Next Gen Auto rental cars in Aruba',
      breadcrumbs: [['Home', '/']],
    },
    '/cars': {
      title: 'Rental Cars in Aruba | Compact, SUV and Van Fleet',
      heading: 'Rental cars in Aruba',
      description: 'Compare Aruba rental cars from Next Gen Auto, including compact cars, mid-size cars, SUVs, mini-vans, and sprinter vans with transparent daily pricing.',
      breadcrumbs: [['Home', '/'], ['Fleet', '/cars']],
    },
    '/booking': {
      title: 'Book a Car Rental in Aruba | Next Gen Auto',
      heading: 'Book your Aruba car rental',
      description: 'Request your Aruba car rental online with pickup date, return date, vehicle category, add-ons, flight details, and a response within 24 hours.',
      breadcrumbs: [['Home', '/'], ['Book Now', '/booking']],
    },
    '/booking/confirmed': {
      title: 'Booking Request Received | Next Gen Auto',
      heading: 'Booking request received',
      description: 'Your Aruba car rental request has been received by Next Gen Auto.',
      robots: 'noindex, nofollow',
    },
    '/about': {
      title: 'About Next Gen Auto | Aruba Car Rental Agency',
      heading: 'A family-owned car rental agency in Aruba',
      description: 'Meet Next Gen Auto, a family-owned Aruba car rental agency offering clean vehicles, straightforward pricing, and flexible island pickup options.',
      breadcrumbs: [['Home', '/'], ['About Us', '/about']],
    },
    '/contact': {
      title: 'Contact Next Gen Auto | Aruba Car Rental Help',
      heading: 'Contact Next Gen Auto in Aruba',
      description: 'Contact Next Gen Auto for Aruba car rental questions, airport pickup, hotel delivery, WhatsApp support, rental terms, and booking help.',
      breadcrumbs: [['Home', '/'], ['Contact', '/contact']],
    },
    '/faqs': {
      title: 'Aruba Car Rental FAQs | Next Gen Auto',
      heading: 'Aruba car rental frequently asked questions',
      description: 'Answers to common Aruba car rental questions about booking confirmation, airport pickup, WhatsApp, insurance, driver requirements, and cancellations.',
      breadcrumbs: [['Home', '/'], ['FAQs', '/faqs']],
      faq: true,
    },
    '/rental-terms': {
      title: 'Aruba Rental Car Terms | Next Gen Auto',
      heading: 'Aruba car rental terms and insurance',
      description: 'Review Next Gen Auto rental terms for Aruba, including driver age, license requirements, deposits, fuel policy, cancellation rules, insurance, and road use.',
      breadcrumbs: [['Home', '/'], ['Rental Terms', '/rental-terms']],
    },
    '/privacy-policy': {
      title: 'Privacy Policy | Next Gen Auto Aruba',
      heading: 'Privacy and cookie policy',
      description: 'Read how Next Gen Auto and Next Gen Vacations and More VBA handle booking information, contact details, analytics, cookies, and privacy requests.',
      breadcrumbs: [['Home', '/'], ['Privacy Policy', '/privacy-policy']],
    },
  },
  es: {
    '/': {
      title: 'Alquiler de Autos en Aruba | Next Gen Auto',
      heading: 'Alquiler de autos en Aruba con recogida fácil',
      description: localeInfo.es.siteDescription,
      imageAlt: 'Autos de alquiler de Next Gen Auto en Aruba',
      breadcrumbs: [['Inicio', '/']],
    },
    '/cars': {
      title: 'Autos de Alquiler en Aruba | Compactos, SUV y Vans',
      heading: 'Autos de alquiler en Aruba',
      description: 'Compara autos de alquiler en Aruba de Next Gen Auto: compactos, medianos, SUV, minivanes y vans Sprinter con tarifas diarias transparentes.',
      breadcrumbs: [['Inicio', '/'], ['Flota', '/cars']],
    },
    '/booking': {
      title: 'Alquiler de autos en Aruba | Reserva con Next Gen Auto',
      heading: 'Reserva tu auto de alquiler en Aruba',
      description: 'Solicita tu auto de alquiler en Aruba con fechas, categoría, extras, datos de vuelo y respuesta a tu solicitud dentro de 24 horas.',
      breadcrumbs: [['Inicio', '/'], ['Reservar ahora', '/booking']],
    },
    '/booking/confirmed': {
      title: 'Solicitud de Reserva Recibida | Next Gen Auto',
      heading: 'Solicitud de reserva recibida',
      description: 'Next Gen Auto recibió tu solicitud de alquiler de auto en Aruba.',
      robots: 'noindex, nofollow',
    },
    '/about': {
      title: 'Sobre Next Gen Auto | Agencia de Alquiler en Aruba',
      heading: 'Agencia familiar de alquiler de autos en Aruba',
      description: 'Conoce Next Gen Auto, una agencia familiar de alquiler de autos en Aruba con vehículos limpios, precios claros y recogida flexible.',
      breadcrumbs: [['Inicio', '/'], ['Sobre nosotros', '/about']],
    },
    '/contact': {
      title: 'Contacto Next Gen Auto | Alquiler de Autos en Aruba',
      heading: 'Contacta a Next Gen Auto en Aruba',
      description: 'Contacta a Next Gen Auto para alquiler de autos en Aruba, recogida en el aeropuerto, entrega en hoteles y asistencia por WhatsApp.',
      breadcrumbs: [['Inicio', '/'], ['Contacto', '/contact']],
    },
    '/faqs': {
      title: 'Preguntas sobre Alquiler de Autos en Aruba | Next Gen Auto',
      heading: 'Preguntas frecuentes sobre alquiler de autos en Aruba',
      description: 'Respuestas sobre reservas, recogida en el aeropuerto, WhatsApp, seguros, requisitos del conductor y cancelaciones en Aruba.',
      breadcrumbs: [['Inicio', '/'], ['Preguntas frecuentes', '/faqs']],
      faq: true,
    },
    '/rental-terms': {
      title: 'Términos de Alquiler de Autos en Aruba | Next Gen Auto',
      heading: 'Términos y seguro para alquilar un auto en Aruba',
      description: 'Consulta los términos de alquiler de Next Gen Auto: edad, licencia, depósito, combustible, cancelación, seguro y uso del vehículo.',
      breadcrumbs: [['Inicio', '/'], ['Términos de alquiler', '/rental-terms']],
    },
    '/privacy-policy': {
      title: 'Política de Privacidad | Next Gen Auto Aruba',
      heading: 'Política de privacidad y cookies',
      description: 'Conoce cómo Next Gen Auto y Next Gen Vacations and More VBA tratan datos de reservas, contacto, analítica, cookies y solicitudes de privacidad.',
      breadcrumbs: [['Inicio', '/'], ['Política de privacidad', '/privacy-policy']],
    },
  },
}

const faqSchemaItems = {
  en: [
    ['Is my booking confirmed as soon as I submit it?', 'No. Your request is received immediately and the team reviews availability and trip details. You receive a response within 24 hours.'],
    ['Where can I pick up the car?', 'Choose Aruba Airport shuttle service, hotel or Airbnb delivery, hotel or Airbnb return, or the Next Gen rental office.'],
    ['What are the standard pickup and return hours?', 'Standard pickup and return times are 8:00 AM to 6:00 PM. An after-hours add-on is available outside that window.'],
    ['What do I need at pickup?', 'Bring a valid driver license, matching ID or passport, and a payment method for the rental balance and security hold.'],
    ['Is insurance included?', 'Basic Third-Party Liability is included. Optional coverage upgrades may be available at pickup.'],
  ],
  es: [
    ['¿Mi reserva queda confirmada al enviar la solicitud?', 'No. Recibimos la solicitud de inmediato y revisamos la disponibilidad y los detalles del viaje. Recibirás una respuesta dentro de 24 horas.'],
    ['¿Dónde puedo recoger el auto?', 'Puedes elegir traslado desde el aeropuerto de Aruba, entrega o devolución en hotel o Airbnb, o la oficina de Next Gen.'],
    ['¿Cuál es el horario habitual de recogida y devolución?', 'El horario habitual es de 8:00 a. m. a 6:00 p. m. Hay un extra disponible para horarios fuera de ese período.'],
    ['¿Qué necesito al recoger el auto?', 'Trae una licencia de conducir válida, documento de identidad o pasaporte y un método de pago para el saldo y la garantía.'],
    ['¿El seguro está incluido?', 'La responsabilidad civil básica está incluida. Puede haber coberturas opcionales disponibles al recoger el vehículo.'],
  ],
}

const baseIndexedPaths = [
  { path: '/', priority: '1.0' },
  { path: '/booking', priority: '0.9' },
  { path: '/cars', priority: '0.9' },
  ...Object.keys(carSeo).map((id) => ({ path: carPath(id), priority: '0.8' })),
  { path: '/about', priority: '0.7' },
  { path: '/contact', priority: '0.7' },
  { path: '/faqs', priority: '0.7' },
  { path: '/rental-terms', priority: '0.6' },
  { path: '/privacy-policy', priority: '0.3' },
]

export const indexedSeoPaths = [
  ...baseIndexedPaths.map((entry) => ({ ...entry, locale: 'en' })),
  ...baseIndexedPaths.map((entry) => ({ ...entry, path: localizedPath(entry.path, 'es'), locale: 'es' })),
]

const normalizePath = (pathname = '/') => {
  const path = String(pathname || '/').split('?')[0].split('#')[0] || '/'
  if (path === '/') return '/'
  return path.replace(/\/+$/, '')
}

function originUrl(path) {
  return `${canonicalOrigin}${path === '/' ? '/' : path}`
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
  const locale = localeFromPath(pathname)
  const basePath = normalizePath(stripLocalePath(pathname))
  if (basePath.startsWith('/cars/')) {
    const routeValue = decodeURIComponent(basePath.split('/')[2] || '')
    const carId = carIdFromRoute(routeValue)
    if (carSeo[carId]) return localizedPath(carPath(carId), locale)
  }
  return localizedPath(basePath, locale)
}

export function getSeoMeta(pathname) {
  const locale = localeFromPath(pathname)
  const basePath = normalizePath(stripLocalePath(pathname))
  if (basePath.startsWith('/admin')) {
    return {
      locale: 'en',
      title: 'Next Gen Auto Admin',
      heading: 'Next Gen Auto Admin',
      description: 'Next Gen Auto admin area.',
      canonicalPath: basePath,
      robots: 'noindex, nofollow',
    }
  }
  if (basePath.startsWith('/cars/')) {
    const routeValue = decodeURIComponent(basePath.split('/')[2] || '')
    const carId = carIdFromRoute(routeValue)
    const car = carSeo[carId]
    if (car) {
      const name = car.name[locale]
      return {
        locale,
        title: locale === 'es' ? `Alquiler de ${name} en Aruba | ${brandName}` : `${name} Rental in Aruba | ${brandName}`,
        heading: locale === 'es' ? `Alquiler de ${name} en Aruba` : `${name} rental in Aruba`,
        description: car.description[locale],
        canonicalPath: localizedPath(carPath(carId), locale),
        image: `${canonicalOrigin}${car.image}`,
        imageAlt: locale === 'es' ? `${name} de alquiler de Next Gen Auto en Aruba` : `${name} rental car from Next Gen Auto in Aruba`,
        carId,
        breadcrumbs: [
          [locale === 'es' ? 'Inicio' : 'Home', '/'],
          [locale === 'es' ? 'Flota' : 'Fleet', '/cars'],
          [name, carPath(carId)],
        ],
      }
    }
  }
  const route = routeMeta[locale][basePath]
  if (route) {
    return {
      locale,
      canonicalPath: localizedPath(basePath, locale),
      image: heroUrl,
      ...route,
    }
  }
  return {
    locale,
    title: locale === 'es' ? `Página no encontrada | ${brandName}` : `Page Not Found | ${brandName}`,
    heading: locale === 'es' ? 'Página no encontrada' : 'Page not found',
    description: locale === 'es' ? 'No encontramos la página solicitada.' : `The page you requested could not be found on ${brandName}.`,
    canonicalPath: localizedPath(basePath, locale),
    image: heroUrl,
    robots: 'noindex, nofollow',
  }
}

export function getSeoHead(pathname) {
  const meta = getSeoMeta(pathname)
  const locale = meta.locale || 'en'
  const basePath = normalizePath(stripLocalePath(meta.canonicalPath))
  const canonical = originUrl(meta.canonicalPath)
  const englishUrl = originUrl(localizedPath(basePath, 'en'))
  const spanishUrl = originUrl(localizedPath(basePath, 'es'))
  const image = meta.image || heroUrl
  const isVehicleImage = image.endsWith('.webp')
  const imageAlt = meta.imageAlt || (locale === 'es' ? 'Autos de alquiler de Next Gen Auto en Aruba' : 'Next Gen Auto car rental in Aruba')
  return {
    title: meta.title,
    heading: meta.heading,
    description: meta.description,
    canonical,
    language: localeInfo[locale].htmlLanguage,
    alternates: {
      'en-AW': englishUrl,
      'es-AW': spanishUrl,
      'x-default': englishUrl,
    },
    robots: meta.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    openGraph: {
      type: meta.carId ? 'product' : 'website',
      siteName: brandName,
      locale: locale === 'es' ? 'es_AW' : 'en_AW',
      localeAlternate: locale === 'es' ? 'en_AW' : 'es_AW',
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

export function getSitemapXml(lastmod = '2026-07-24') {
  const urls = indexedSeoPaths.map(({ path, priority }) => {
    const head = getSeoHead(path)
    const imageBlock = head.openGraph.image ? `
    <image:image>
      <image:loc>${escapeXml(head.openGraph.image)}</image:loc>
      <image:title>${escapeXml(head.title)}</image:title>
      <image:caption>${escapeXml(head.openGraph.imageAlt)}</image:caption>
    </image:image>` : ''
    return `  <url>
    <loc>${head.canonical}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
    <xhtml:link rel="alternate" hreflang="en-AW" href="${head.alternates['en-AW']}" />
    <xhtml:link rel="alternate" hreflang="es-AW" href="${head.alternates['es-AW']}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${head.alternates['x-default']}" />
${imageBlock}
  </url>`
  }).join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>
`
}

export function renderStaticSeoBody(pathname) {
  const meta = getSeoMeta(pathname)
  const locale = meta.locale || 'en'
  const nav = localeInfo[locale].nav
  const pathFor = (path) => localizedPath(path, locale)
  const basePath = normalizePath(stripLocalePath(pathname))
  const alternateLocale = locale === 'es' ? 'en' : 'es'
  const alternateLanguage = alternateLocale === 'es' ? 'es-AW' : 'en-AW'
  const alternatePath = localizedPath(basePath, alternateLocale)
  const extra = staticRouteContent(basePath, meta, locale)
  const fleetLinks = Object.entries(carSeo).map(([id, car]) => (
    `<a href="${pathFor(carPath(id))}">${escapeHtml(car.category[locale])}</a>`
  )).join('\n      ')
  return `<div class="static-seo-shell">
  <header class="static-seo-header">
    <a href="${pathFor('/')}" aria-label="Next Gen Auto"><img src="/assets/next-gen-logo-wordmark.png" alt="Next Gen Auto" width="180" height="52"></a>
    <nav aria-label="${locale === 'es' ? 'Navegación principal' : 'Main navigation'}">
      <a href="${pathFor('/')}">${escapeHtml(nav.home)}</a>
      <a href="${pathFor('/cars')}">${escapeHtml(nav.fleet)}</a>
      <a href="${pathFor('/about')}">${escapeHtml(nav.about)}</a>
      <a href="${pathFor('/contact')}">${escapeHtml(nav.contact)}</a>
      <a href="${pathFor('/booking')}">${escapeHtml(nav.booking)}</a>
    </nav>
    <nav class="static-seo-language" aria-label="${locale === 'es' ? 'Idioma' : 'Language'}">
      <a href="${alternatePath}" hreflang="${alternateLanguage}" lang="${alternateLocale}">${locale === 'es' ? 'View in English' : 'Ver en español'}</a>
    </nav>
  </header>
  <main class="static-seo-main">
    <h1>${escapeHtml(meta.heading || meta.title)}</h1>
    <p>${escapeHtml(meta.description)}</p>
    ${extra}
    <nav class="static-seo-related" aria-label="${locale === 'es' ? 'Páginas relacionadas' : 'Related pages'}">
      <h2>${locale === 'es' ? 'Explora Next Gen Auto' : 'Explore Next Gen Auto'}</h2>
      <a href="${pathFor('/booking')}">${escapeHtml(nav.booking)}</a>
      <a href="${pathFor('/cars')}">${escapeHtml(nav.fleet)}</a>
      <a href="${pathFor('/faqs')}">${escapeHtml(nav.faqs)}</a>
      <a href="${pathFor('/rental-terms')}">${escapeHtml(nav.terms)}</a>
      <a href="${pathFor('/contact')}">${escapeHtml(nav.contact)}</a>
      <h3>${locale === 'es' ? 'Categorías de vehículos' : 'Vehicle categories'}</h3>
      ${fleetLinks}
    </nav>
  </main>
  <footer class="static-seo-footer">
    <p>© 2026 Next Gen Auto · ${legalBusinessName}</p>
    <a href="${pathFor('/privacy-policy')}">${escapeHtml(nav.privacy)}</a>
  </footer>
</div>`
}

export function applySeo(pathname) {
  if (typeof document === 'undefined') return
  const head = getSeoHead(pathname)

  document.documentElement.lang = head.language
  document.title = head.title
  setMeta('description', head.description)
  setMeta('robots', head.robots)
  setLink('canonical', head.canonical)
  Object.entries(head.alternates).forEach(([language, href]) => setAlternate(language, href))
  setMetaProperty('og:type', head.openGraph.type)
  setMetaProperty('og:site_name', head.openGraph.siteName)
  setMetaProperty('og:locale', head.openGraph.locale)
  setMetaProperty('og:locale:alternate', head.openGraph.localeAlternate)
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

function staticRouteContent(basePath, meta, locale) {
  const pathFor = (path) => localizedPath(path, locale)
  if (basePath === '/cars') {
    const cars = Object.entries(carSeo).map(([id, car]) => `<article>
      <h2><a href="${pathFor(carPath(id))}">${escapeHtml(car.name[locale])}</a></h2>
      <p>${escapeHtml(car.description[locale])}</p>
      <p>USD $${car.price}/${locale === 'es' ? 'día' : 'day'}</p>
    </article>`).join('')
    return `<section><h2>${locale === 'es' ? 'Nuestra flota de alquiler' : 'Our rental fleet'}</h2>${cars}</section>`
  }
  if (meta.carId) {
    const car = carSeo[meta.carId]
    const guidance = getCarSeoContent(meta.carId, locale)
    return `<section>
      <img src="${car.image}" alt="${escapeAttribute(meta.imageAlt)}" width="1200" height="900">
      <h2>${locale === 'es' ? 'Detalles del vehículo' : 'Vehicle details'}</h2>
      <ul>
        <li>${car.seats} ${locale === 'es' ? 'asientos' : 'seats'}</li>
        <li>${car.doors} ${locale === 'es' ? 'puertas' : 'doors'}</li>
        <li>${escapeHtml(car.transmission[locale])}</li>
        <li>${escapeHtml(car.similarModels[locale])}</li>
      </ul>
      <p>USD $${car.price}/${locale === 'es' ? 'día' : 'day'}</p>
      <a href="${pathFor('/booking')}?car=${meta.carId}">${locale === 'es' ? 'Solicitar este vehículo' : 'Request this vehicle'}</a>
      <h2>${escapeHtml(guidance.title)}</h2>
      <p>${escapeHtml(guidance.guide)}</p>
      <p>${escapeHtml(guidance.rental)}</p>
      <h3>${escapeHtml(guidance.fleetTitle)}</h3>
      <ul>${guidance.fleet.filter(({ id }) => id !== meta.carId).map((item) => `<li><a href="${item.path}">${escapeHtml(item.name)}</a></li>`).join('')}</ul>
    </section>`
  }
  if (basePath === '/faqs') {
    return `<section>${faqSchemaItems[locale].map(([question, answer]) => `<article><h2>${escapeHtml(question)}</h2><p>${escapeHtml(answer)}</p></article>`).join('')}</section>`
  }
  if (basePath === '/rental-terms') {
    return `<section><h2>${locale === 'es' ? 'Términos y condiciones' : 'Terms and conditions'}</h2><p>${locale === 'es' ? `Los alquileres son ofrecidos por ${legalBusinessName}. Se aplican los términos del contrato firmado, los requisitos de licencia, las condiciones de seguro y las reglas de uso del vehículo.` : `Rentals are offered by ${legalBusinessName}. The signed agreement, license requirements, insurance conditions, and vehicle-use rules apply.`}</p></section>`
  }
  if (basePath === '/privacy-policy') {
    return `<section><h2>${locale === 'es' ? 'Responsable del tratamiento' : 'Business responsible for your information'}</h2><p>${legalBusinessName}</p></section>`
  }
  if (basePath === '/') {
    return `<section>
      <h2>${locale === 'es' ? 'Alquila el vehículo ideal para tu viaje' : 'Choose the right vehicle for your trip'}</h2>
      <p>${locale === 'es' ? 'Autos compactos, SUV, minivanes y vans para parejas, familias y grupos.' : 'Compact cars, SUVs, mini-vans, and vans for couples, families, and groups.'}</p>
      <a href="${pathFor('/cars')}">${locale === 'es' ? 'Ver la flota' : 'View the fleet'}</a>
    </section>`
  }
  return `<section><h2>${locale === 'es' ? 'Alquiler de autos en Aruba' : 'Car rental in Aruba'}</h2><p>${escapeHtml(localeInfo[locale].siteDescription)}</p></section>`
}

function buildJsonLd(meta, canonicalUrl) {
  const locale = meta.locale || 'en'
  const language = localeInfo[locale].htmlLanguage
  const description = localeInfo[locale].siteDescription
  const basePath = normalizePath(stripLocalePath(meta.canonicalPath))
  const graph = [
    {
      '@type': ['LocalBusiness', 'AutoRental'],
      '@id': `${canonicalOrigin}/#localbusiness`,
      name: seoBusinessName,
      legalName: legalBusinessName,
      alternateName: brandName,
      description,
      url: canonicalOrigin,
      sameAs: [googleMapsUrl],
      logo: logoUrl,
      image: heroUrl,
      telephone: '+297 742 8545',
      email: 'office@carsnextgen.com',
      priceRange: '$',
      currenciesAccepted: 'USD, AWG',
      paymentAccepted: 'Cash, Credit Card',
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
      availableLanguage: ['English', 'Spanish', 'Dutch', 'Papiamento'],
      knowsLanguage: ['en', 'es', 'nl', 'pap'],
      openingHoursSpecification: [{
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '07:00',
        closes: '21:00',
      }],
      makesOffer: Object.entries(carSeo).map(([id, car]) => ({
        '@type': 'Offer',
        '@id': `${originUrl(localizedPath(carPath(id), locale))}#offer`,
        itemOffered: {
          '@type': 'Car',
          name: `${car.name[locale]} ${locale === 'es' ? 'de alquiler' : 'rental car'}`,
          vehicleConfiguration: car.category[locale],
          vehicleSeatingCapacity: car.seats,
          numberOfDoors: car.doors,
          vehicleTransmission: car.transmission[locale],
          additionalProperty: carProperties(car, locale),
        },
        priceCurrency: 'USD',
        price: car.price,
        availability: 'https://schema.org/InStock',
        url: originUrl(localizedPath(carPath(id), locale)),
      })),
    },
    {
      '@type': 'Organization',
      '@id': `${canonicalOrigin}/#organization`,
      name: brandName,
      legalName: legalBusinessName,
      description,
      url: canonicalOrigin,
      sameAs: [googleMapsUrl],
      logo: {
        '@type': 'ImageObject',
        url: logoUrl,
        width: 1200,
        height: 420,
      },
      contactPoint: [{
        '@type': 'ContactPoint',
        telephone: '+297 742 8545',
        email: 'office@carsnextgen.com',
        contactType: 'customer service',
        areaServed: 'AW',
        availableLanguage: ['English', 'Spanish', 'Dutch', 'Papiamento'],
      }],
    },
    {
      '@type': 'WebSite',
      '@id': `${canonicalOrigin}/#website`,
      name: brandName,
      alternateName: seoBusinessName,
      url: canonicalOrigin,
      publisher: { '@id': `${canonicalOrigin}/#organization` },
      inLanguage: ['en-AW', 'es-AW'],
    },
    {
      '@type': 'SiteNavigationElement',
      '@id': `${canonicalUrl}#navigation`,
      name: Object.values(localeInfo[locale].nav),
      url: [
        originUrl(localizedPath('/', locale)),
        originUrl(localizedPath('/cars', locale)),
        originUrl(localizedPath('/booking', locale)),
        originUrl(localizedPath('/about', locale)),
        originUrl(localizedPath('/contact', locale)),
        originUrl(localizedPath('/faqs', locale)),
      ],
    },
  ]

  if (basePath === '/') {
    graph.push({
      '@type': 'Service',
      '@id': `${canonicalOrigin}/#rental-service`,
      name: locale === 'es' ? 'Alquiler de autos en Aruba' : 'Car rental service in Aruba',
      serviceType: locale === 'es' ? 'Alquiler de autos, SUV, minivanes y vans' : 'Compact car, SUV, mini-van, and passenger van rentals',
      description,
      provider: { '@id': `${canonicalOrigin}/#localbusiness` },
      areaServed: { '@type': 'Country', name: 'Aruba' },
      availableChannel: {
        '@type': 'ServiceChannel',
        serviceUrl: originUrl(localizedPath('/booking', locale)),
        servicePhone: {
          '@type': 'ContactPoint',
          telephone: '+297 742 8545',
          contactType: 'reservations',
          availableLanguage: ['English', 'Spanish'],
        },
      },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: locale === 'es' ? 'Flota de alquiler de Next Gen Auto' : 'Next Gen Auto rental fleet',
        itemListElement: Object.entries(carSeo).map(([id, car]) => ({
          '@type': 'Offer',
          price: car.price,
          priceCurrency: 'USD',
          url: originUrl(localizedPath(carPath(id), locale)),
          itemOffered: {
            '@type': 'Car',
            name: car.name[locale],
            vehicleSeatingCapacity: car.seats,
            vehicleTransmission: car.transmission[locale],
          },
        })),
      },
    })
  }

  if (basePath === '/cars') {
    graph.push({
      '@type': 'ItemList',
      '@id': `${canonicalUrl}#fleet`,
      name: locale === 'es' ? 'Autos de alquiler disponibles en Aruba' : 'Rental vehicle categories available in Aruba',
      numberOfItems: Object.keys(carSeo).length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      itemListElement: Object.entries(carSeo).map(([id, car], index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: originUrl(localizedPath(carPath(id), locale)),
        name: car.name[locale],
        item: {
          '@type': 'Product',
          name: locale === 'es' ? `Alquiler de ${car.name.es} en Aruba` : `${car.name.en} rental in Aruba`,
          image: `${canonicalOrigin}${car.image}`,
          description: car.description[locale],
          category: car.category[locale],
          offers: {
            '@type': 'Offer',
            url: originUrl(localizedPath(carPath(id), locale)),
            price: car.price,
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
        },
      })),
    })
  }

  graph.push({
    '@type': 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: meta.title,
    headline: meta.heading,
    description: meta.description,
    isPartOf: { '@id': `${canonicalOrigin}/#website` },
    publisher: { '@id': `${canonicalOrigin}/#organization` },
    about: meta.carId ? { '@id': `${canonicalUrl}#product` } : { '@id': `${canonicalOrigin}/#localbusiness` },
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: meta.image || heroUrl,
    },
    inLanguage: language,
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
        item: originUrl(localizedPath(path, locale)),
      })),
    })
  }

  if (meta.carId && carSeo[meta.carId]) {
    const car = carSeo[meta.carId]
    graph.push({
      '@type': 'Product',
      '@id': `${canonicalUrl}#product`,
      name: locale === 'es' ? `Alquiler de ${car.name.es} en Aruba` : `${car.name.en} rental in Aruba`,
      image: `${canonicalOrigin}${car.image}`,
      description: car.description[locale],
      brand: { '@id': `${canonicalOrigin}/#organization` },
      category: car.category[locale],
      vehicleSeatingCapacity: car.seats,
      numberOfDoors: car.doors,
      vehicleTransmission: car.transmission[locale],
      additionalProperty: carProperties(car, locale),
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
          unitText: locale === 'es' ? 'día' : 'day',
        },
      },
    })
  }

  if (meta.faq) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      inLanguage: language,
      mainEntity: faqSchemaItems[locale].map(([question, answer]) => ({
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

function carProperties(car, locale) {
  const labels = locale === 'es'
    ? ['Asientos', 'Puertas', 'Transmisión', 'Aire acondicionado', 'Modelos similares', 'Categoría de alquiler']
    : ['Seats', 'Doors', 'Transmission', 'Air conditioning', 'Similar models', 'Rental category']
  const values = [
    car.seats,
    car.doors,
    car.transmission[locale],
    locale === 'es' ? 'Sí' : 'Yes',
    car.similarModels[locale],
    car.category[locale],
  ]
  return labels.map((name, index) => ({
    '@type': 'PropertyValue',
    name,
    value: values[index],
  }))
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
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
  let tag = document.head.querySelector(`link[rel="${cssEscape(rel)}"]:not([hreflang])`)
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
  if (globalThis.CSS?.escape) return globalThis.CSS.escape(value)
  return String(value).replace(/["\\]/g, '\\$&')
}
