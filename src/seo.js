import { cancellationPolicySummary } from './lib/cancellationPolicy.js'
import { localeFromPath, localizedPath, stripLocalePath, translateText } from './lib/i18n.js'
import { AIRPORT_PAGE_PATH, getAirportPageContent } from './airportPageContent.js'
import { LONG_TERM_PAGE_PATH, getLongTermPageContent } from './longTermPageContent.js'
import { DRIVING_GUIDE_PATH, getDrivingGuideContent } from './drivingGuideContent.js'
import { FORENSYS_PHONES, ROADSIDE_HELP_PATH, getRoadsideHelpContent } from './roadsideHelpContent.js'
import { SPANISH_INSURANCE_LOCALE, SPANISH_INSURANCE_PATH, isSpanishOnlyPath, spanishInsuranceContent } from './spanishInsuranceContent.js'
import { withLiveOfferPrices } from './lib/liveCarPrices.js'

const canonicalOrigin = 'https://carsnextgen.com'
const brandName = 'Next Gen'
const logoBrandName = 'Next Gen Auto'
const seoBusinessName = 'Next Gen Car Rental Aruba'
const legalBusinessName = 'Next Gen Vacations and More VBA'
const logoUrl = `${canonicalOrigin}/assets/next-gen-logo-clean.png`
const heroUrl = `${canonicalOrigin}/assets/hero-aruba-DGl7Lcx5.jpg`
const googleMapsUrl = 'https://www.google.com/maps/place/Next+Gen+Car+Rental+Aruba/@12.5213419,-69.9998143,1155m/data=!3m2!1e3!4b1!4m6!3m5!1s0x8e85399119ca114f:0x7e62ccbf3ff011c2!8m2!3d12.5213419!4d-69.9998143!16s%2Fg%2F11xdl_h9nb?entry=tts'

const localeInfo = {
  en: {
    htmlLanguage: 'en-AW',
    siteDescription: 'Family-owned car rental in Aruba: compact cars, SUVs & vans. Free airport shuttle, hotel delivery, 24/7 pickup, insurance included, no hidden fees.',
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
    siteDescription: 'Alquiler de autos familiar en Aruba: compactos, SUV y vans. Traslado gratis, entrega en hotel, recogida 24/7, seguro incluido y sin cargos ocultos.',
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
  nl: {
    htmlLanguage: 'nl-AW',
    siteDescription: 'Familiebedrijf voor autoverhuur op Aruba: compacte auto’s, SUV’s en bussen. Gratis shuttle, hotelbezorging, 24/7 ophalen, verzekering inbegrepen.',
    nav: {
      home: 'Home',
      fleet: 'Wagenpark',
      booking: 'Nu boeken',
      about: 'Over ons',
      contact: 'Contact',
      faqs: 'Veelgestelde vragen',
      terms: 'Huurvoorwaarden',
      privacy: 'Privacybeleid',
    },
  },
}

const carSeo = {
  c1: {
    slug: 'compact-car-rental-aruba',
    name: { en: 'Compact', es: 'Compacto', nl: 'Compact' },
    heading: { en: 'Compact Car Rental in Aruba', es: 'Alquiler de Auto Compacto en Aruba', nl: 'Compacte auto huren op Aruba' },
    title: { en: 'Compact Car Rental in Aruba | Airport Pickup | Next Gen', es: 'Alquiler de Auto Compacto en Aruba | Next Gen', nl: 'Compacte auto huren op Aruba | Next Gen' },
    category: { en: 'Compact car rental', es: 'Alquiler de auto compacto', nl: 'Compacte huurauto' },
    image: '/assets/fleet-compact.webp',
    price: 39,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático', nl: 'Automaat' },
    similarModels: { en: 'Kia Picanto, Nissan March or similar', es: 'Kia Picanto, Nissan March o similar', nl: 'Kia Picanto, Nissan March of vergelijkbaar' },
    description: {
      en: 'Compact car rental in Aruba: Kia Picanto, Nissan March or similar, 5 seats, automatic. Free airport shuttle, hotel delivery, unlimited mileage.',
      es: 'Alquiler de auto compacto en Aruba: Kia Picanto, Nissan March o similar, 5 asientos, automático. Traslado gratis del aeropuerto, entrega en hotel.',
      nl: 'Compacte auto huren op Aruba: Kia Picanto, Nissan March of vergelijkbaar, 5 zitplaatsen, automaat. Gratis luchthavenshuttle, hotelbezorging.',
    },
  },
  c2: {
    slug: 'mid-size-car-rental-aruba',
    name: { en: 'Mid-Size', es: 'Mediano', nl: 'Middenklasse' },
    heading: { en: 'Mid-Size Car Rental in Aruba', es: 'Alquiler de Auto Mediano en Aruba', nl: 'Middenklasse auto huren op Aruba' },
    title: { en: 'Mid-Size Car Rental in Aruba | Airport Pickup | Next Gen', es: 'Alquiler de Auto Mediano en Aruba | Next Gen', nl: 'Middenklasse auto huren op Aruba | Next Gen' },
    category: { en: 'Mid-size car rental', es: 'Alquiler de auto mediano', nl: 'Middenklasse huurauto' },
    image: '/assets/fleet-mid-size.webp',
    price: 55,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático', nl: 'Automaat' },
    similarModels: { en: 'Hyundai Accent, Kia Rio or similar', es: 'Hyundai Accent, Kia Rio o similar', nl: 'Hyundai Accent, Kia Rio of vergelijkbaar' },
    description: {
      en: 'Mid-size car rental in Aruba: Hyundai Accent, Kia Rio or similar, 5 seats, automatic. Free airport shuttle, hotel delivery, unlimited mileage.',
      es: 'Alquiler de auto mediano en Aruba: Hyundai Accent, Kia Rio o similar, 5 asientos, automático. Traslado gratis del aeropuerto, entrega en hotel.',
      nl: 'Middenklasse auto huren op Aruba: Hyundai Accent, Kia Rio of vergelijkbaar, 5 zitplaatsen, automaat. Gratis luchthavenshuttle, hotelbezorging.',
    },
  },
  c3: {
    slug: 'full-size-car-rental-aruba',
    name: { en: 'Full-Size', es: 'Grande', nl: 'Grote auto' },
    heading: { en: 'Full-Size Car Rental in Aruba', es: 'Alquiler de Auto Grande en Aruba', nl: 'Grote auto huren op Aruba' },
    title: { en: 'Full-Size Car Rental in Aruba | Airport Pickup | Next Gen', es: 'Alquiler de Auto Grande en Aruba | Next Gen', nl: 'Grote auto huren op Aruba | Next Gen' },
    category: { en: 'Full-size car rental', es: 'Alquiler de auto grande', nl: 'Grote huurauto' },
    image: '/assets/fleet-full-size.webp',
    price: 69,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático', nl: 'Automaat' },
    similarModels: { en: 'Hyundai Sonata, Hyundai Elantra or similar', es: 'Hyundai Sonata, Hyundai Elantra o similar', nl: 'Hyundai Sonata, Hyundai Elantra of vergelijkbaar' },
    description: {
      en: 'Full-size car rental in Aruba: Hyundai Sonata, Elantra or similar, 5 seats, automatic. Free airport shuttle, hotel delivery, unlimited mileage.',
      es: 'Alquiler de auto grande en Aruba: Hyundai Sonata, Elantra o similar, 5 asientos, automático. Traslado gratis del aeropuerto, entrega en hotel.',
      nl: 'Grote auto huren op Aruba: Hyundai Sonata, Elantra of vergelijkbaar, 5 zitplaatsen, automaat. Gratis luchthavenshuttle, hotelbezorging.',
    },
  },
  c4: {
    slug: 'suv-rental-aruba',
    name: { en: '5-Seater SUV', es: 'SUV de 5 pasajeros', nl: '5-persoons SUV' },
    heading: { en: 'SUV Rental in Aruba', es: 'Alquiler de SUV en Aruba', nl: 'SUV huren op Aruba' },
    title: { en: 'SUV Rental in Aruba | Airport Pickup | Next Gen', es: 'Alquiler de SUV en Aruba | Next Gen', nl: 'SUV huren op Aruba | Next Gen' },
    category: { en: '5-seater SUV rental', es: 'Alquiler de SUV de 5 pasajeros', nl: '5-persoons SUV huren' },
    image: '/assets/fleet-suv.webp',
    price: 79,
    seats: 5,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático', nl: 'Automaat' },
    similarModels: { en: 'Mazda CX-5, Kia Sportage or similar', es: 'Mazda CX-5, Kia Sportage o similar', nl: 'Mazda CX-5, Kia Sportage of vergelijkbaar' },
    description: {
      en: '5-seater SUV rental in Aruba: Mazda CX-5, Kia Sportage or similar, automatic. Free airport shuttle, hotel delivery, unlimited mileage.',
      es: 'Alquiler de SUV de 5 pasajeros en Aruba: Mazda CX-5, Kia Sportage o similar, automática. Traslado gratis del aeropuerto, entrega en hotel.',
      nl: '5-persoons SUV huren op Aruba: Mazda CX-5, Kia Sportage of vergelijkbaar, automaat. Gratis luchthavenshuttle, hotelbezorging, onbeperkt km.',
    },
  },
  c5: {
    slug: 'mini-van-rental-aruba',
    name: { en: '8-Seater Minivan', es: 'Minivan de 8 pasajeros', nl: '8-persoons minivan' },
    heading: { en: '8-Seater Minivan Rental in Aruba', es: 'Alquiler de Minivan de 8 Pasajeros en Aruba', nl: '8-persoons minivan huren op Aruba' },
    title: { en: '8-Seater Minivan Rental in Aruba | Airport Pickup | Next Gen', es: 'Alquiler de Minivan de 8 Pasajeros en Aruba | Next Gen', nl: '8-persoons minivan huren op Aruba | Next Gen' },
    category: { en: '8-seater minivan rental', es: 'Alquiler de minivan de 8 pasajeros', nl: '8-persoons minivan huren' },
    image: '/assets/fleet-mini-van.webp',
    price: 119,
    seats: 8,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático', nl: 'Automaat' },
    similarModels: { en: 'Toyota Sienna, Kia Carnival or similar', es: 'Toyota Sienna, Kia Carnival o similar', nl: 'Toyota Sienna, Kia Carnival of vergelijkbaar' },
    description: {
      en: '8-seater minivan rental in Aruba: Toyota Sienna, Kia Carnival or similar, automatic. Free airport shuttle, hotel delivery, unlimited mileage.',
      es: 'Alquiler de minivan de 8 pasajeros en Aruba: Toyota Sienna, Kia Carnival o similar, automática. Traslado gratis del aeropuerto, entrega en hotel.',
      nl: '8-persoons minivan huren op Aruba: Toyota Sienna, Kia Carnival of vergelijkbaar, automaat. Gratis luchthavenshuttle, hotelbezorging.',
    },
  },
  c6: {
    slug: 'sprinter-van-rental-aruba',
    name: { en: '12-Passenger Van', es: 'Van de 12 pasajeros', nl: '12-persoons bus' },
    heading: { en: '12-Passenger Van Rental in Aruba', es: 'Alquiler de Van de 12 Pasajeros en Aruba', nl: '12-persoons bus huren op Aruba' },
    title: { en: '12-Passenger Van Rental in Aruba | Airport Pickup | Next Gen', es: 'Alquiler de Van de 12 Pasajeros en Aruba | Next Gen', nl: '12-persoons bus huren op Aruba | Next Gen' },
    category: { en: '12-passenger van rental', es: 'Alquiler de van de 12 pasajeros', nl: '12-persoons bus huren' },
    image: '/assets/fleet-sprinter-van.webp',
    price: 149,
    seats: 12,
    doors: 5,
    transmission: { en: 'Automatic', es: 'Automático', nl: 'Automaat' },
    similarModels: { en: 'Hyundai H-1 or similar', es: 'Hyundai H-1 o similar', nl: 'Hyundai H-1 of vergelijkbaar' },
    description: {
      en: '12-passenger van rental in Aruba: Hyundai H-1 or similar, automatic. For groups and families. Free airport shuttle, hotel delivery, unlimited mileage.',
      es: 'Alquiler de van de 12 pasajeros en Aruba: Hyundai H-1 o similar, automática. Para grupos y familias. Traslado gratis del aeropuerto, entrega en hotel.',
      nl: '12-persoons bus huren op Aruba: Hyundai H-1 of vergelijkbaar, automaat. Voor groepen en gezinnen. Gratis luchthavenshuttle, hotelbezorging.',
    },
  },
}

const carLocalGuidance = {
  c1: {
    en: 'A compact car is an easy match for couples and solo travelers who expect to spend time around Oranjestad, Eagle Beach, Palm Beach, and the main hotel areas. Its smaller footprint makes busy parking areas simpler, while the automatic transmission and air conditioning keep everyday island drives comfortable. Pack light when possible: this category prioritizes efficient size and easy handling over large-group luggage capacity.',
    es: 'Un auto compacto es una opción práctica para parejas y viajeros solos que planean visitar Oranjestad, Eagle Beach, Palm Beach y las principales zonas hoteleras. Su tamaño facilita el estacionamiento en áreas concurridas, mientras que la transmisión automática y el aire acondicionado hacen más cómodos los recorridos diarios. Recomendamos viajar con equipaje ligero, ya que esta categoría prioriza la eficiencia y la facilidad de manejo.',
    nl: 'Een compacte huurauto past goed bij stellen en soloreizigers die Oranjestad, Eagle Beach, Palm Beach en de hotelgebieden willen bezoeken. Dankzij het kleine formaat parkeert u gemakkelijker op drukke plekken, terwijl de automaat en airconditioning dagelijkse ritten comfortabel maken. Reis bij voorkeur met beperkte bagage: deze categorie is vooral gericht op zuinig rijden en eenvoudig manoeuvreren.',
  },
  c2: {
    en: 'The mid-size category balances easy island handling with more space for beach bags, shopping, and day-trip gear. It works well for two to four travelers who want a comfortable cabin without moving up to a larger vehicle. This is a practical all-around choice for routes between the airport, Oranjestad, the low-rise and high-rise hotel districts, and the paved roads serving Aruba’s popular beaches.',
    es: 'La categoría mediana combina un manejo sencillo con más espacio para bolsos de playa, compras y artículos para excursiones. Es una opción cómoda para dos a cuatro viajeros que desean una cabina amplia sin pasar a un vehículo grande. Resulta práctica para recorrer las rutas entre el aeropuerto, Oranjestad, las zonas hoteleras y las carreteras pavimentadas que conectan las playas más visitadas de Aruba.',
    nl: 'Een middenklasse huurauto combineert eenvoudig rijden met extra ruimte voor strandtassen, boodschappen en spullen voor een dagtocht. Deze categorie is geschikt voor twee tot vier reizigers die meer comfort willen zonder een groot voertuig te kiezen. Het is een praktische allround keuze voor ritten tussen de luchthaven, Oranjestad, de hotelzones en de verharde wegen naar de populaire stranden van Aruba.',
  },
  c3: {
    en: 'A full-size car gives families and adult travelers extra cabin comfort for longer days on the road. The larger interior is useful when your Aruba plan combines beach stops, restaurants, shopping, and hotel transfers in one day. It remains familiar to drive while offering more room than the compact and mid-size categories, making it a sensible option for guests who value passenger space over the higher seating position of an SUV.',
    es: 'Un auto de tamaño completo ofrece más comodidad interior para familias y viajeros adultos durante días largos de recorrido. El espacio adicional es útil cuando el itinerario combina playas, restaurantes, compras y traslados al hotel. Sigue siendo fácil de conducir y brinda más amplitud que las categorías compacta y mediana, ideal para quienes priorizan el espacio de los pasajeros sobre la posición elevada de una SUV.',
    nl: 'Een grote middenklasse auto biedt gezinnen en volwassen reizigers extra comfort tijdens lange dagen op pad. De ruimere cabine is handig wanneer u strandbezoeken, restaurants, winkels en hoteltransfers op één dag combineert. De auto blijft vertrouwd rijden, maar biedt meer ruimte dan compacte en middenklasse modellen. Een goede keuze wanneer passagiersruimte belangrijker is dan de hoge zit van een SUV.',
  },
  c4: {
    en: 'An SUV is well suited to travelers who prefer higher seating and flexible luggage room for airport transfers, beach equipment, or family day trips. It is intended for Aruba’s public paved-road network; off-road driving is not permitted under the rental terms. Choose this category for visibility, cabin flexibility, and comfortable island touring—not for trails. The automatic transmission keeps the driving experience straightforward from pickup onward.',
    es: 'Una SUV es ideal para quienes prefieren una posición de conducción elevada y espacio flexible para equipaje, traslados al aeropuerto o artículos de playa. Está destinada a la red de carreteras públicas pavimentadas de Aruba; los términos de alquiler no permiten conducir fuera de carretera. Elige esta categoría por su visibilidad, versatilidad interior y comodidad para recorrer la isla, no para transitar por senderos.',
    nl: 'Een SUV is geschikt voor reizigers die een hoge zit en flexibele bagageruimte waarderen bij luchthaventransfers, strandbezoeken of gezinsuitstapjes. De SUV is bedoeld voor het openbare, verharde wegennet van Aruba; offroad rijden is volgens de huurvoorwaarden niet toegestaan. Kies deze categorie voor goed zicht, een flexibel interieur en comfortabel toeren over het eiland.',
  },
  c5: {
    en: 'The mini-van category is designed for families and groups that need up to eight seats in one vehicle. It can simplify airport and hotel coordination by keeping the group together, but passenger count and luggage volume should be considered together before booking. If every seat will be occupied, share the number of suitcases in the request so the team can confirm that the selected category fits the complete travel party.',
    es: 'La categoría miniván está pensada para familias y grupos que necesitan hasta ocho asientos en un solo vehículo. Facilita la coordinación en el aeropuerto y el hotel al mantener al grupo unido, pero conviene considerar juntos el número de pasajeros y el volumen de equipaje. Si se ocuparán todos los asientos, indica cuántas maletas llevan para que el equipo confirme que la categoría es adecuada.',
    nl: 'De minivan is bedoeld voor gezinnen en groepen die tot acht zitplaatsen in één voertuig nodig hebben. Zo blijft de groep bij luchthaven- en hoteltransfers bij elkaar. Houd wel rekening met zowel het aantal passagiers als de hoeveelheid bagage. Worden alle zitplaatsen gebruikt, vermeld dan het aantal koffers in de aanvraag, zodat het team kan bevestigen dat deze categorie geschikt is.',
  },
  c6: {
    en: 'A Sprinter-style van is the largest passenger option in the fleet, with seating for groups of up to twelve. It is useful for extended families, wedding parties, and coordinated group arrivals. Large-vehicle parking and hotel loading areas deserve extra planning, so include the pickup location, passenger total, and luggage count in the booking request. The team can then review the route and confirm the most practical handoff arrangement.',
    es: 'Una van tipo Sprinter es la opción de pasajeros más grande de la flota, con asientos para grupos de hasta doce personas. Es útil para familias numerosas, bodas y llegadas coordinadas. El estacionamiento y las zonas de carga requieren mayor planificación, por lo que debes incluir el lugar de recogida, el total de pasajeros y la cantidad de equipaje en la solicitud para organizar una entrega práctica.',
    nl: 'Een Sprinter-achtige personenbus is met maximaal twaalf zitplaatsen de grootste personenoptie in het wagenpark. De bus is geschikt voor grote families, bruiloftsgroepen en gezamenlijke aankomsten. Parkeren en laden vragen bij een groot voertuig extra planning. Vermeld daarom de ophaallocatie, het aantal passagiers en de hoeveelheid bagage, zodat het team een praktische overdracht kan regelen.',
  },
}

const sharedRentalGuidance = {
  en: 'Next Gen offers airport shuttle pickup, hotel or Airbnb delivery, and office pickup in Aruba. Booking requests start with a one-day selectable rental period; minimum charges and any optional delivery or after-hours costs are shown before the request is submitted. Basic Third-Party Liability, unlimited island mileage, and roadside help are described in the rental information. Availability is reviewed by the local team, and a request becomes a reservation only after a confirmation email is sent.',
  es: 'Next Gen ofrece recogida con traslado desde el aeropuerto, entrega en hotel o Airbnb y recogida en la oficina en Aruba. Las solicitudes permiten seleccionar desde un día; los cargos mínimos y los costos opcionales de entrega u horario especial se muestran antes de enviar. La información del alquiler explica el seguro a terceros básico, el kilometraje ilimitado en la isla y la asistencia en carretera. La reserva queda confirmada únicamente después de recibir el correo de confirmación.',
  nl: 'Next Gen biedt op Aruba een shuttleservice vanaf de luchthaven, bezorging bij uw hotel of Airbnb en ophalen bij het kantoor. U kunt een huurperiode vanaf één dag aanvragen; minimumtarieven en eventuele kosten voor bezorging of ophalen buiten openingstijden worden vóór het versturen getoond. De huurinformatie beschrijft de basis WA-verzekering, onbeperkte kilometers op het eiland en pechhulp. Een aanvraag wordt pas een reservering nadat de bevestigingsmail is verstuurd.',
}

// Pages that group fleet cars added in the admin (they have no category page
// of their own). Car ids match server/nomoraConfig.mjs.
const carCollections = {
  '7-seater-suv-rental-aruba': {
    carIds: ['c1786927501402', 'c1794014097549'],
    image: '/assets/car-ad-4runner.jpg',
    // Build-time "from" price; the live lowest daily price replaces it.
    price: 139,
    seats: 7,
    doors: 5,
    name: { en: '7-Seater SUV', es: 'Camioneta de 7 pasajeros', nl: '7-persoons SUV' },
    category: { en: '7-seater SUV rental', es: 'Alquiler de camioneta de 7 pasajeros', nl: '7-persoons SUV huren' },
    title: { en: '7-Seater SUV Rental in Aruba | Captiva & 4Runner | Next Gen', es: 'Alquiler de Camioneta de 7 Pasajeros en Aruba | Next Gen', nl: '7-persoons SUV huren op Aruba | Captiva & 4Runner | Next Gen' },
    heading: { en: '7-Seater SUV Rental in Aruba', es: 'Alquiler de Camioneta de 7 Pasajeros en Aruba', nl: '7-persoons SUV huren op Aruba' },
    description: {
      en: '7-seater SUV rental in Aruba: Toyota 4Runner or Chevrolet Captiva, automatic. Free airport shuttle, hotel delivery, unlimited mileage, insurance included.',
      es: 'Alquiler de camioneta de 7 pasajeros en Aruba: Toyota 4Runner o Chevrolet Captiva, automática. Traslado gratis, entrega en hotel y seguro incluido.',
      nl: '7-persoons SUV huren op Aruba: Toyota 4Runner of Chevrolet Captiva, automaat. Gratis luchthavenshuttle, hotelbezorging, verzekering inbegrepen.',
    },
    intro: {
      en: 'Traveling with family or friends? Our two 7-seater SUVs give everyone a seat: the Toyota 4Runner and the Chevrolet Captiva. Both are automatic with air conditioning. Get picked up with our free airport shuttle or have your SUV delivered to your hotel or Airbnb.',
      es: '¿Viajas en familia o con amigos? Nuestras dos camionetas de 7 pasajeros tienen asiento para todos: la Toyota 4Runner y la Chevrolet Captiva. Ambas son automáticas y con aire acondicionado. Te recogemos con nuestro traslado gratis desde el aeropuerto o te entregamos la camioneta en tu hotel o Airbnb.',
      nl: 'Op reis met familie of vrienden? Onze twee 7-persoons SUV’s hebben voor iedereen een plek: de Toyota 4Runner en de Chevrolet Captiva. Beide hebben een automaat en airconditioning. We halen u op met onze gratis luchthavenshuttle of bezorgen de SUV bij uw hotel of Airbnb.',
    },
    guide: {
      en: 'With all seven seats in use, luggage space gets smaller, so tell us how many suitcases you bring when you send your request. Both SUVs are for Aruba’s paved roads: off-road driving, including Arikok National Park, is not allowed under the rental terms.',
      es: 'Con los siete asientos ocupados queda menos espacio para equipaje, así que indícanos cuántas maletas llevas al enviar tu solicitud. Ambas camionetas son para las carreteras pavimentadas de Aruba: los términos de alquiler no permiten conducir fuera de carretera, incluido el Parque Nacional Arikok.',
      nl: 'Met alle zeven stoelen bezet is er minder bagageruimte, dus vermeld in uw aanvraag hoeveel koffers u meeneemt. Beide SUV’s zijn bedoeld voor de verharde wegen van Aruba: offroad rijden, ook in Nationaal Park Arikok, is volgens de huurvoorwaarden niet toegestaan.',
    },
  },
  'jeep-wrangler-rental-aruba': {
    carIds: ['c1791124110715'],
    image: '/assets/car-ad-jeep.jpg',
    price: 250,
    seats: 5,
    doors: 5,
    name: { en: 'Jeep Wrangler', es: 'Jeep Wrangler', nl: 'Jeep Wrangler' },
    category: { en: 'Jeep Wrangler rental', es: 'Alquiler de Jeep Wrangler', nl: 'Jeep Wrangler huren' },
    title: { en: 'Jeep Wrangler Rental in Aruba | Sahara 4x4 | Next Gen', es: 'Alquiler de Jeep Wrangler en Aruba | Sahara 4x4 | Next Gen', nl: 'Jeep Wrangler huren op Aruba | Sahara 4x4 | Next Gen' },
    heading: { en: 'Jeep Wrangler Rental in Aruba', es: 'Alquiler de Jeep Wrangler en Aruba', nl: 'Jeep Wrangler huren op Aruba' },
    description: {
      en: 'Rent a Jeep Wrangler Sahara in Aruba: automatic, 5 seats, unlimited mileage, insurance included. Free airport shuttle, hotel & Airbnb delivery.',
      es: 'Alquila un Jeep Wrangler Sahara en Aruba: automático, 5 asientos, kilometraje ilimitado, seguro incluido. Traslado gratis, entrega en hotel o Airbnb.',
      nl: 'Huur een Jeep Wrangler Sahara op Aruba: automaat, 5 zitplaatsen, onbeperkt km, verzekering inbegrepen. Gratis shuttle, bezorging bij hotel of Airbnb.',
    },
    intro: {
      en: 'The Jeep Wrangler Sahara is a fun way to see Aruba: automatic, air conditioning and seats for five. Get picked up with our free airport shuttle or have your Jeep delivered to your hotel or Airbnb.',
      es: 'El Jeep Wrangler Sahara es una forma divertida de recorrer Aruba: automático, con aire acondicionado y asientos para cinco. Te recogemos con nuestro traslado gratis desde el aeropuerto o te entregamos el Jeep en tu hotel o Airbnb.',
      nl: 'De Jeep Wrangler Sahara is een leuke manier om Aruba te ontdekken: automaat, airconditioning en plaats voor vijf. We halen u op met onze gratis luchthavenshuttle of bezorgen de Jeep bij uw hotel of Airbnb.',
    },
    guide: {
      en: 'Please keep the Jeep on Aruba’s paved roads: off-road driving, including Arikok National Park, Natural Pool and other unpaved areas, is not allowed under the rental terms.',
      es: 'Mantén el Jeep en las carreteras pavimentadas de Aruba: los términos de alquiler no permiten conducir fuera de carretera, incluidos el Parque Nacional Arikok, la Piscina Natural y otras zonas sin pavimentar.',
      nl: 'Houd de Jeep op de verharde wegen van Aruba: offroad rijden, ook in Nationaal Park Arikok, bij de Natural Pool en op andere onverharde wegen, is volgens de huurvoorwaarden niet toegestaan.',
    },
  },
}

const collectionSlugByCarId = Object.fromEntries(Object.entries(carCollections).flatMap(([slug, item]) => item.carIds.map((id) => [id, slug])))

export const carCollectionSlugs = Object.keys(carCollections)

// Text for a group page such as /cars/7-seater-suv-rental-aruba, or null.
export function getCarCollection(slug, locale = 'en') {
  const resolvedLocale = ['es', 'nl'].includes(locale) ? locale : 'en'
  const item = carCollections[slug]
  if (!item) return null
  return {
    slug,
    carIds: item.carIds,
    heading: item.heading[resolvedLocale],
    intro: item.intro[resolvedLocale],
    guide: item.guide[resolvedLocale],
    rental: sharedRentalGuidance[resolvedLocale],
    guideTitle: resolvedLocale === 'es' ? 'Consejos locales para conducir' : resolvedLocale === 'nl' ? 'Lokale rijtips' : 'Local driving guidance',
    fleetTitle: resolvedLocale === 'es' ? 'Compara otras categorías de alquiler' : resolvedLocale === 'nl' ? 'Vergelijk andere huurautocategorieën' : 'Compare other rental categories',
    fleet: fleetCategoryLinks(resolvedLocale).filter((link) => link.id !== slug),
  }
}

// The visible H1 of a category page (Compact Car Rental in Aruba, ...).
export function getCarHeading(carId, locale = 'en') {
  const resolvedLocale = ['es', 'nl'].includes(locale) ? locale : 'en'
  return carSeo[carId]?.heading[resolvedLocale] || ''
}

export function fleetCategoryLinks(locale = 'en') {
  return [
    ...Object.entries(carSeo).map(([id, item]) => ({ id, name: item.name[locale], path: localizedPath(carPath(id), locale) })),
    ...Object.entries(carCollections).map(([slug, item]) => ({ id: slug, name: item.name[locale], path: localizedPath(`/cars/${slug}`, locale) })),
  ]
}

export function getCarSeoContent(carId, locale = 'en') {
  const resolvedLocale = ['es', 'nl'].includes(locale) ? locale : 'en'
  const car = carSeo[carId]
  if (!car) return null
  return {
    title: resolvedLocale === 'es' ? 'Consejos locales para conducir' : resolvedLocale === 'nl' ? 'Lokale rijtips' : 'Local driving guidance',
    guide: carLocalGuidance[carId][resolvedLocale],
    rental: sharedRentalGuidance[resolvedLocale],
    fleetTitle: resolvedLocale === 'es' ? 'Compara otras categorías de alquiler' : resolvedLocale === 'nl' ? 'Vergelijk andere huurautocategorieën' : 'Compare other rental categories',
    fleet: fleetCategoryLinks(resolvedLocale),
  }
}

const fleetPageContent = {
  en: {
    heading: 'Aruba Car Rentals: Cars, SUVs & Vans',
    introLead: 'Next Gen offers free airport shuttle pickup, hotel delivery, 24/7 roadside service, included insurance, plus',
    longTerm: 'special Long Term Rental Deals',
    longTermContact: 'contact us on WhatsApp',
    introEnd: 'Compare Aruba car rentals by daily price, passenger capacity and luggage space: compact, mid-size and full-size cars, SUVs, minivans and 12-passenger vans. Optional luggage delivery is available too.',
    bookingLabel: 'Request an Aruba car rental',
    termsLabel: 'Read the rental terms',
    whatsappLabel: 'Ask us on WhatsApp',
    bookingEyebrow: 'Step one',
    bookingTitle: 'Reserve your car',
    bookingDesc: 'Pick your dates, compare categories, and send a request in under two minutes.',
    termsEyebrow: 'Good to know',
    termsTitle: 'Know before you drive',
    termsDesc: 'Insurance, deposit, fuel, and driver age requirements in plain language.',
    whatsappEyebrow: 'Talk to a local',
    whatsappTitle: 'Questions? Message us',
    whatsappDesc: 'Unsure which category fits, or after a long-term rate? We reply fast.',
  },
  es: {
    heading: 'Alquiler de autos en Aruba: autos, SUVs y vans',
    introLead: 'Next Gen ofrece traslado gratuito desde el aeropuerto, entrega en tu hotel, asistencia en carretera 24/7, seguro incluido, además de',
    longTerm: 'tarifas especiales para alquileres de larga duración',
    longTermContact: 'contáctanos por WhatsApp',
    introEnd: 'Compara el alquiler de autos en Aruba por tarifa diaria, capacidad de pasajeros y espacio para equipaje: autos compactos, medianos y grandes, SUV, minivanes y vans de 12 pasajeros. También ofrecemos entrega opcional de equipaje.',
    bookingLabel: 'Solicitar un auto de alquiler en Aruba',
    termsLabel: 'Leer los términos de alquiler',
    whatsappLabel: 'Pregúntanos por WhatsApp',
    bookingEyebrow: 'Primer paso',
    bookingTitle: 'Reserva tu auto',
    bookingDesc: 'Elige tus fechas, compara categorías y envía tu solicitud en menos de dos minutos.',
    termsEyebrow: 'Bueno saberlo',
    termsTitle: 'Infórmate antes de conducir',
    termsDesc: 'Seguro, depósito, combustible y edad mínima del conductor, explicados con claridad.',
    whatsappEyebrow: 'Habla con un local',
    whatsappTitle: '¿Dudas? Escríbenos',
    whatsappDesc: '¿No sabes qué categoría elegir o buscas una tarifa de larga duración? Respondemos rápido.',
  },
  nl: {
    heading: 'Auto huren op Aruba: auto’s, SUV’s en busjes',
    introLead: 'Next Gen biedt een gratis luchthavenshuttle, bezorging bij uw hotel, 24/7 pechhulp, verzekering inbegrepen, plus',
    longTerm: 'speciale tarieven voor langetermijnhuur',
    longTermContact: 'neem contact met ons op via WhatsApp',
    introEnd: 'Vergelijk huurauto’s op Aruba op dagtarief, aantal passagiers en bagageruimte: compacte auto’s, middenklassers, ruime auto’s, SUV’s, minivans en 12-persoons bussen. Optionele bagagebezorging is ook mogelijk.',
    bookingLabel: 'Vraag een huurauto op Aruba aan',
    termsLabel: 'Lees de huurvoorwaarden',
    whatsappLabel: 'Vraag het ons via WhatsApp',
    bookingEyebrow: 'Stap één',
    bookingTitle: 'Reserveer uw auto',
    bookingDesc: 'Kies uw data, vergelijk categorieën en verstuur een aanvraag binnen twee minuten.',
    termsEyebrow: 'Goed om te weten',
    termsTitle: 'Weet waar u aan toe bent',
    termsDesc: 'Verzekering, borg, brandstof en de minimumleeftijd van de bestuurder, helder uitgelegd.',
    whatsappEyebrow: 'Praat met een local',
    whatsappTitle: 'Vragen? Stuur een bericht',
    whatsappDesc: 'Twijfelt u over de categorie of zoekt u een langetermijntarief? Wij reageren snel.',
  },
}

export function getFleetPageContent(locale = 'en') {
  return fleetPageContent[locale] || fleetPageContent.en
}

// The homepage hero. lead + place form the page's H1 (the small label on
// screen, kept as the search keyword); headline + highlight are the big
// visible headline, which is not a heading.
export const homeHero = {
  en: { lead: 'Car rental', place: 'in Aruba', headline: 'Land. Get your keys.', highlight: 'Explore Aruba.' },
  es: { lead: 'Alquiler de autos', place: 'en Aruba', headline: 'Aterriza. Recoge tus llaves.', highlight: 'Explora Aruba.' },
  nl: { lead: 'Auto huren', place: 'op Aruba', headline: 'Landen. Sleutels ophalen.', highlight: 'Aruba ontdekken.' },
}

const routeMeta = {
  en: {
    '/': {
      title: 'Next Gen Car Rental Aruba | Airport Pickup and Hotel Delivery',
      heading: `${homeHero.en.lead} ${homeHero.en.place}`,
      description: localeInfo.en.siteDescription,
      imageAlt: 'Next Gen rental cars in Aruba',
      breadcrumbs: [['Home', '/']],
    },
    '/cars': {
      title: 'Aruba Car Rentals | Rental Cars, SUVs & Vans | Airport Pickup',
      heading: 'Aruba Car Rentals: Cars, SUVs & Vans',
      description: 'Compare Aruba car rentals from Next Gen, including compact cars, SUVs, minivans and passenger vans, with airport shuttle pickup and hotel delivery.',
      breadcrumbs: [['Home', '/'], ['Aruba Car Rentals', '/cars']],
    },
    '/booking': {
      title: 'Book a Car Rental in Aruba | Next Gen Car Rental Aruba',
      heading: 'Book your Aruba car rental',
      description: 'Request your Aruba car rental online with pickup date, return date, vehicle category, add-ons, flight details, and a response within 24 hours.',
      breadcrumbs: [['Home', '/'], ['Book Now', '/booking']],
    },
    '/booking/confirmed': {
      title: 'Booking Request Received | Next Gen',
      heading: 'Booking request received',
      description: 'Your Aruba car rental request has been received by Next Gen.',
      robots: 'noindex, nofollow',
    },
    '/about': {
      title: 'About Next Gen Car Rental Aruba | Family-Owned',
      heading: 'A family-owned car rental agency in Aruba',
      description: 'Meet Next Gen, a family-owned Aruba car rental agency offering clean vehicles, straightforward pricing, and flexible island pickup options.',
      breadcrumbs: [['Home', '/'], ['About Us', '/about']],
    },
    '/contact': {
      title: 'Contact Next Gen Car Rental Aruba | WhatsApp & Phone',
      heading: 'Contact Next Gen in Aruba',
      description: 'Contact Next Gen for Aruba car rental questions, airport pickup, hotel delivery, WhatsApp support, rental terms, and booking help.',
      breadcrumbs: [['Home', '/'], ['Contact', '/contact']],
    },
    '/faqs': {
      title: 'Aruba Car Rental FAQs | Next Gen Car Rental Aruba',
      heading: 'Aruba car rental frequently asked questions',
      description: 'Get step-by-step Aruba Airport shuttle pickup instructions and answers about booking confirmation, WhatsApp, insurance, driver requirements, and cancellations.',
      breadcrumbs: [['Home', '/'], ['FAQs', '/faqs']],
      faq: true,
    },
    '/rental-terms': {
      title: 'Aruba Rental Car Terms | Next Gen Car Rental Aruba',
      heading: 'Aruba car rental terms and insurance',
      description: 'Review Next Gen rental terms for Aruba, including driver age, license requirements, deposits, fuel policy, cancellation rules, insurance, and road use.',
      breadcrumbs: [['Home', '/'], ['Rental Terms', '/rental-terms']],
    },
    '/privacy-policy': {
      title: 'Privacy Policy | Next Gen Car Rental Aruba',
      heading: 'Privacy and cookie policy',
      description: 'Read how Next Gen Auto and Next Gen Vacations and More VBA handle booking information, contact details, analytics, cookies, and privacy requests.',
      breadcrumbs: [['Home', '/'], ['Privacy Policy', '/privacy-policy']],
    },
    [AIRPORT_PAGE_PATH]: {
      title: 'Aruba Airport Car Rental (AUA) | Free Shuttle | Next Gen',
      heading: getAirportPageContent('en').heading,
      description: 'Rent a car at Aruba Airport (AUA) with a free 2-minute shuttle. Unlimited mileage, 24h roadside help, liability included, free cancellation.',
      breadcrumbs: [['Home', '/'], ['Aruba Airport Car Rental', AIRPORT_PAGE_PATH]],
      faq: true,
      faqItems: getAirportPageContent('en').faq,
    },
    [LONG_TERM_PAGE_PATH]: {
      title: 'Long-Term Car Rental Aruba | Monthly Rates | Next Gen',
      heading: getLongTermPageContent('en').heading,
      description: 'Monthly car rental in Aruba for stays of 3+ months. Pay month by month, unlimited mileage, liability included. Ask for your personal monthly quote.',
      breadcrumbs: [['Home', '/'], ['Long-Term Car Rental', LONG_TERM_PAGE_PATH]],
      faq: true,
      faqItems: getLongTermPageContent('en').faq,
    },
    [DRIVING_GUIDE_PATH]: {
      title: 'Driving in Aruba: Roundabouts, Speed Bumps & Tips | Next Gen',
      heading: getDrivingGuideContent('en').heading,
      description: 'Driving in Aruba made easy: roundabout rules, hidden speed bumps, avoiding flat tires, gas stations, and why rental cars cannot enter Arikok National Park.',
      breadcrumbs: [['Home', '/'], ['Driving in Aruba', DRIVING_GUIDE_PATH]],
      faq: true,
      faqItems: getDrivingGuideContent('en').faq,
    },
    [ROADSIDE_HELP_PATH]: {
      title: 'Roadside Service & Accident Help in Aruba | Next Gen',
      heading: getRoadsideHelpContent('en').heading,
      description: 'Flat tire, dead battery or accident with your Next Gen rental car in Aruba? Who to call, day or night, and what to do step by step.',
      breadcrumbs: [['Home', '/'], ['Roadside service and accidents', ROADSIDE_HELP_PATH]],
    },
  },
  es: {
    '/': {
      title: 'Alquiler de Autos en Aruba | Next Gen Car Rental Aruba',
      heading: `${homeHero.es.lead} ${homeHero.es.place}`,
      description: localeInfo.es.siteDescription,
      imageAlt: 'Autos de alquiler de Next Gen en Aruba',
      breadcrumbs: [['Inicio', '/']],
    },
    '/cars': {
      title: 'Autos de Alquiler en Aruba | Compactos, SUV y Vans',
      heading: 'Alquiler de autos en Aruba: autos, SUVs y vans',
      description: 'Compara autos de alquiler en Aruba de Next Gen: compactos, medianos, SUV, minivanes y vans de 12 pasajeros con tarifas diarias claras.',
      breadcrumbs: [['Inicio', '/'], ['Flota', '/cars']],
    },
    '/booking': {
      title: 'Alquiler de autos en Aruba | Reserva con Next Gen',
      heading: 'Reserva tu auto de alquiler en Aruba',
      description: 'Solicita tu auto de alquiler en Aruba con fechas, categoría, extras, datos de vuelo y respuesta a tu solicitud dentro de 24 horas.',
      breadcrumbs: [['Inicio', '/'], ['Reservar ahora', '/booking']],
    },
    '/booking/confirmed': {
      title: 'Solicitud de Reserva Recibida | Next Gen',
      heading: 'Solicitud de reserva recibida',
      description: 'Next Gen recibió tu solicitud de alquiler de auto en Aruba.',
      robots: 'noindex, nofollow',
    },
    '/about': {
      title: 'Sobre Next Gen Car Rental Aruba | Empresa Familiar',
      heading: 'Agencia familiar de alquiler de autos en Aruba',
      description: 'Conoce Next Gen, una agencia familiar de alquiler de autos en Aruba con vehículos limpios, precios claros y recogida flexible.',
      breadcrumbs: [['Inicio', '/'], ['Sobre nosotros', '/about']],
    },
    '/contact': {
      title: 'Contacto | Next Gen Car Rental Aruba',
      heading: 'Contacta a Next Gen en Aruba',
      description: 'Contacta a Next Gen para alquiler de autos en Aruba, recogida en el aeropuerto, entrega en hoteles y asistencia por WhatsApp.',
      breadcrumbs: [['Inicio', '/'], ['Contacto', '/contact']],
    },
    '/faqs': {
      title: 'Preguntas sobre Alquiler de Autos en Aruba | Next Gen',
      heading: 'Preguntas frecuentes sobre alquiler de autos en Aruba',
      description: 'Consulta instrucciones paso a paso para la recogida con traslado en el Aeropuerto de Aruba y respuestas sobre reservas, WhatsApp, seguros y cancelaciones.',
      breadcrumbs: [['Inicio', '/'], ['Preguntas frecuentes', '/faqs']],
      faq: true,
    },
    '/rental-terms': {
      title: 'Términos de Alquiler de Autos en Aruba | Next Gen',
      heading: 'Términos y seguro para alquilar un auto en Aruba',
      description: 'Consulta los términos de alquiler de Next Gen: edad, licencia, depósito, combustible, cancelación, seguro y uso del vehículo.',
      breadcrumbs: [['Inicio', '/'], ['Términos de alquiler', '/rental-terms']],
    },
    '/privacy-policy': {
      title: 'Política de Privacidad | Next Gen Car Rental Aruba',
      heading: 'Política de privacidad y cookies',
      description: 'Conoce cómo Next Gen Auto y Next Gen Vacations and More VBA tratan datos de reservas, contacto, analítica, cookies y solicitudes de privacidad.',
      breadcrumbs: [['Inicio', '/'], ['Política de privacidad', '/privacy-policy']],
    },
    [AIRPORT_PAGE_PATH]: {
      title: 'Alquiler de Autos Aeropuerto de Aruba (AUA) | Next Gen',
      heading: getAirportPageContent('es').heading,
      description: 'Alquila un auto en el Aeropuerto de Aruba (AUA) con traslado gratis. Kilometraje ilimitado, asistencia 24 h, seguro a terceros y cancelación gratis.',
      breadcrumbs: [['Inicio', '/'], ['Alquiler en el aeropuerto de Aruba', AIRPORT_PAGE_PATH]],
      faq: true,
      faqItems: getAirportPageContent('es').faq,
    },
    [LONG_TERM_PAGE_PATH]: {
      title: 'Alquiler de Autos a Largo Plazo en Aruba | Next Gen',
      heading: getLongTermPageContent('es').heading,
      description: 'Alquiler de autos por mes en Aruba para estadías de 3+ meses. Paga mes a mes, kilometraje ilimitado y seguro a terceros incluido. Pide tu cotización.',
      breadcrumbs: [['Inicio', '/'], ['Alquiler a largo plazo', LONG_TERM_PAGE_PATH]],
      faq: true,
      faqItems: getLongTermPageContent('es').faq,
    },
    [DRIVING_GUIDE_PATH]: {
      title: 'Conducir en Aruba: Rotondas, Reductores y Tips | Next Gen',
      heading: getDrivingGuideContent('es').heading,
      description: 'Guía para conducir en Aruba: rotondas, reductores ocultos, cómo evitar llantas pinchadas, gasolineras y por qué el auto no puede entrar a Arikok.',
      breadcrumbs: [['Inicio', '/'], ['Conducir en Aruba', DRIVING_GUIDE_PATH]],
      faq: true,
      faqItems: getDrivingGuideContent('es').faq,
    },
    [ROADSIDE_HELP_PATH]: {
      title: 'Asistencia en Carretera y Accidentes en Aruba | Next Gen',
      heading: getRoadsideHelpContent('es').heading,
      description: '¿Llanta pinchada, batería descargada o accidente con tu auto de alquiler en Aruba? A quién llamar y qué hacer, paso a paso.',
      breadcrumbs: [['Inicio', '/'], ['Asistencia en carretera y accidentes', ROADSIDE_HELP_PATH]],
    },
    // Spanish only: no English or Dutch version of this page exists.
    [SPANISH_INSURANCE_PATH]: {
      title: 'Seguro de Auto de Alquiler en Aruba: Qué Incluye | Next Gen',
      heading: spanishInsuranceContent.heading,
      description: 'Seguro a terceros incluido en cada alquiler en Aruba. Qué cubre, qué no cubre, la cobertura opcional CDW y si tu tarjeta de crédito cubre el auto.',
      breadcrumbs: [['Inicio', '/'], ['Seguro del auto', SPANISH_INSURANCE_PATH]],
      faq: true,
      faqItems: spanishInsuranceContent.faq,
    },
  },
  nl: {
    '/': {
      title: 'Auto huren op Aruba | Next Gen Car Rental Aruba',
      heading: `${homeHero.nl.lead} ${homeHero.nl.place}`,
      description: localeInfo.nl.siteDescription,
      imageAlt: 'Huurauto’s van Next Gen op Aruba',
      breadcrumbs: [['Home', '/']],
    },
    '/cars': {
      title: 'Autoverhuur Aruba | Compacte auto, SUV en personenbus',
      heading: 'Auto huren op Aruba: auto’s, SUV’s en busjes',
      description: 'Vergelijk huurauto’s op Aruba bij Next Gen: compacte auto’s, middenklasse auto’s, SUV’s, minivans en personenbussen met transparante dagtarieven.',
      breadcrumbs: [['Home', '/'], ['Wagenpark', '/cars']],
    },
    '/booking': {
      title: 'Auto huren op Aruba | Boek bij Next Gen',
      heading: 'Boek uw huurauto op Aruba',
      description: 'Vraag online een huurauto op Aruba aan met uw datums, voertuigcategorie, extra’s en vluchtgegevens. U ontvangt binnen 24 uur antwoord over de beschikbaarheid.',
      breadcrumbs: [['Home', '/'], ['Nu boeken', '/booking']],
    },
    '/booking/confirmed': {
      title: 'Boekingsaanvraag ontvangen | Next Gen',
      heading: 'Boekingsaanvraag ontvangen',
      description: 'Next Gen heeft uw aanvraag voor een huurauto op Aruba ontvangen.',
      robots: 'noindex, nofollow',
    },
    '/about': {
      title: 'Over Next Gen Car Rental Aruba | Familiebedrijf',
      heading: 'Familiebedrijf voor autoverhuur op Aruba',
      description: 'Maak kennis met Next Gen, een familiebedrijf voor autoverhuur op Aruba met schone huurauto’s, duidelijke prijzen en flexibele ophaalmogelijkheden.',
      breadcrumbs: [['Home', '/'], ['Over ons', '/about']],
    },
    '/contact': {
      title: 'Contact | Next Gen Car Rental Aruba',
      heading: 'Neem contact op met Next Gen op Aruba',
      description: 'Neem contact op met Next Gen over een huurauto op Aruba, ophalen bij de luchthaven, hotelbezorging, WhatsApp-service en hulp bij uw boeking.',
      breadcrumbs: [['Home', '/'], ['Contact', '/contact']],
    },
    '/faqs': {
      title: 'Veelgestelde vragen over autohuur op Aruba | Next Gen',
      heading: 'Veelgestelde vragen over een auto huren op Aruba',
      description: 'Lees stapsgewijze instructies voor de luchthavenshuttle op Aruba en antwoorden over boekingen, WhatsApp, verzekering, bestuurders en annuleren.',
      breadcrumbs: [['Home', '/'], ['Veelgestelde vragen', '/faqs']],
      faq: true,
    },
    '/rental-terms': {
      title: 'Huurvoorwaarden auto Aruba | Next Gen Car Rental Aruba',
      heading: 'Huurvoorwaarden en verzekering voor autohuur op Aruba',
      description: 'Lees de huurvoorwaarden van Next Gen voor leeftijd, rijbewijs, borg, brandstof, annulering, verzekering en gebruik van uw huurauto op Aruba.',
      breadcrumbs: [['Home', '/'], ['Huurvoorwaarden', '/rental-terms']],
    },
    '/privacy-policy': {
      title: 'Privacybeleid | Next Gen Car Rental Aruba',
      heading: 'Privacy- en cookiebeleid',
      description: 'Lees hoe Next Gen Auto en Next Gen Vacations and More VBA omgaan met boekingsgegevens, contactgegevens, analytics, cookies en privacyverzoeken.',
      breadcrumbs: [['Home', '/'], ['Privacybeleid', '/privacy-policy']],
    },
    [AIRPORT_PAGE_PATH]: {
      title: 'Auto huren luchthaven Aruba (AUA) | Gratis shuttle | Next Gen',
      heading: getAirportPageContent('nl').heading,
      description: 'Huur een auto op de luchthaven van Aruba (AUA) met gratis shuttle. Onbeperkt kilometers, 24-uurs pechhulp, WA inbegrepen en gratis annuleren.',
      breadcrumbs: [['Home', '/'], ['Auto huren luchthaven Aruba', AIRPORT_PAGE_PATH]],
      faq: true,
      faqItems: getAirportPageContent('nl').faq,
    },
    [LONG_TERM_PAGE_PATH]: {
      title: 'Auto Lang Huren op Aruba | Maandhuur | Next Gen',
      heading: getLongTermPageContent('nl').heading,
      description: 'Auto per maand huren op Aruba voor 3+ maanden. Betaal per maand, onbeperkt kilometers, WA-verzekering inbegrepen. Vraag uw maandofferte aan.',
      breadcrumbs: [['Home', '/'], ['Langdurige autohuur', LONG_TERM_PAGE_PATH]],
      faq: true,
      faqItems: getLongTermPageContent('nl').faq,
    },
    [DRIVING_GUIDE_PATH]: {
      title: 'Autorijden op Aruba: Rotondes, Drempels & Tips | Next Gen',
      heading: getDrivingGuideContent('nl').heading,
      description: 'Autorijden op Aruba: voorrang op rotondes, verborgen drempels, lekke banden voorkomen, tanken en waarom huurauto’s Arikok niet in mogen.',
      breadcrumbs: [['Home', '/'], ['Autorijden op Aruba', DRIVING_GUIDE_PATH]],
      faq: true,
      faqItems: getDrivingGuideContent('nl').faq,
    },
    [ROADSIDE_HELP_PATH]: {
      title: 'Pechhulp en Ongevallen op Aruba | Next Gen',
      heading: getRoadsideHelpContent('nl').heading,
      description: 'Lekke band, lege accu of een ongeval met uw huurauto op Aruba? Wie u belt, dag en nacht, en wat u stap voor stap doet.',
      breadcrumbs: [['Home', '/'], ['Pechhulp en ongevallen', ROADSIDE_HELP_PATH]],
    },
  },
}

const faqSchemaItems = {
  en: [
    ['Is my booking confirmed as soon as I submit it?', 'No. Your request is received immediately and the team reviews availability and trip details. You receive a response within 24 hours.'],
    ['Where can I pick up the car?', 'Choose Aruba Airport shuttle service, hotel or Airbnb delivery, hotel or Airbnb return, or the Next Gen rental office. For airport pickup, turn right after leaving arrivals, walk toward the Hyatt Place Airport Hotel, and meet Brandon at the Aeromall entrance. We do not have an office inside the airport.'],
    ['What are the standard pickup and return hours?', 'Standard pickup and return times are 8:00 AM to 5:00 PM. An after-hours add-on is available outside that window.'],
    ['What do I need at pickup?', 'Bring a valid driver license, matching ID or passport, and a payment method for the rental balance and security hold.'],
    ['Is insurance included?', 'Basic Third-Party Liability is included. Optional coverage upgrades may be available at pickup.'],
    ['Is there a holiday season cancellation policy?', 'Yes. For rentals with pickup between December 15 and January 31, a US$150 fee applies to any cancellation after your booking is confirmed. Free cancellation is not available for these dates.'],
    ['What should I do if I get a flat tire?', 'Pull over somewhere safe and contact our 24/7 road service partner at +297 737 7773. They come to you, day or night, and put on your spare tire. Afterwards, any tire shop on the island can fix the flat for about $10–15. Keep the receipt and bring the repaired tire back with the car.'],
  ],
  es: [
    ['¿Mi reserva queda confirmada al enviar la solicitud?', 'No. Recibimos la solicitud de inmediato y revisamos la disponibilidad y los detalles del viaje. Recibirás una respuesta dentro de 24 horas.'],
    ['¿Dónde puedo recoger el auto?', 'Puedes elegir traslado desde el aeropuerto de Aruba, entrega o devolución en hotel o Airbnb, o la oficina de Next Gen. Para la recogida en el aeropuerto, gira a la derecha al salir, camina hacia el Hotel Hyatt Place Airport y reúnete con Brandon en la entrada de Aeromall. No tenemos una oficina dentro del aeropuerto.'],
    ['¿Cuál es el horario habitual de recogida y devolución?', 'El horario habitual es de 8:00 a. m. a 5:00 p. m. Hay un extra disponible para horarios fuera de ese período.'],
    ['¿Qué necesito al recoger el auto?', 'Trae una licencia de conducir válida, documento de identidad o pasaporte y un método de pago para el saldo y la garantía.'],
    ['¿El seguro está incluido?', 'El seguro a terceros básico está incluido. Puede haber coberturas opcionales disponibles al recoger el vehículo.'],
    ['¿Hay una política de cancelación para la temporada festiva?', 'Sí. Para alquileres con recogida entre el 15 de diciembre y el 31 de enero, se cobra un cargo de US$150 por cualquier cancelación después de confirmada la reserva. La cancelación gratuita no aplica para estas fechas.'],
    ['¿Qué hago si se me pincha una llanta?', 'Detente en un lugar seguro y contacta a nuestro servicio de asistencia en carretera 24/7 al +297 737 7773. Van a donde estés, de día o de noche, y te ponen la llanta de repuesto. Después, cualquier taller de llantas de la isla puede repararla por unos $10–15. Guarda el recibo y devuelve la llanta reparada junto con el auto.'],
  ],
  nl: [
    ['Is mijn boeking bevestigd zodra ik de aanvraag verstuur?', 'Nee. We ontvangen uw aanvraag direct en controleren de beschikbaarheid en reisgegevens. U ontvangt binnen 24 uur antwoord.'],
    ['Waar kan ik de auto ophalen?', 'Kies voor een shuttle vanaf de luchthaven van Aruba, bezorging of ophalen bij uw hotel of Airbnb, of het kantoor van Next Gen. Sla na het verlaten van de luchthaven rechtsaf, loop naar het Hyatt Place Airport Hotel en ontmoet Brandon bij de ingang van Aeromall. Wij hebben geen kantoor in de luchthaven.'],
    ['Wat zijn de standaard ophaal- en inlevertijden?', 'De standaardtijden zijn van 08.00 tot 17.00 uur. Buiten deze tijden is een extra service beschikbaar.'],
    ['Wat heb ik nodig bij het ophalen?', 'Neem een geldig rijbewijs, een bijpassend identiteitsbewijs of paspoort en een betaalmiddel voor het huurbedrag en de borg mee.'],
    ['Is de verzekering inbegrepen?', 'Een basis WA-verzekering is inbegrepen. Bij het ophalen kunnen optionele dekkingen beschikbaar zijn.'],
    ['Is er een annuleringsbeleid voor het feestdagenseizoen?', 'Ja. Voor huur met een ophaaldatum tussen 15 december en 31 januari geldt US$150 annuleringskosten voor elke annulering nadat uw boeking is bevestigd. Gratis annuleren is voor deze data niet mogelijk.'],
    ['Wat doe ik bij een lekke band?', 'Stop op een veilige plek en neem contact op met onze 24/7 wegenservice op +297 737 7773. Zij komen naar u toe, dag en nacht, en zetten het reservewiel erop. Daarna kan elke bandenzaak op het eiland de band repareren voor ongeveer $10–15. Bewaar het bonnetje en lever de gerepareerde band samen met de auto in.'],
  ],
}

const baseIndexedPaths = [
  { path: '/', priority: '1.0' },
  { path: '/booking', priority: '0.9' },
  { path: '/cars', priority: '0.9' },
  { path: AIRPORT_PAGE_PATH, priority: '0.9' },
  { path: LONG_TERM_PAGE_PATH, priority: '0.8' },
  { path: DRIVING_GUIDE_PATH, priority: '0.7' },
  { path: ROADSIDE_HELP_PATH, priority: '0.6' },
  ...Object.keys(carSeo).map((id) => ({ path: carPath(id), priority: '0.8' })),
  ...Object.keys(carCollections).map((slug) => ({ path: `/cars/${slug}`, priority: '0.8' })),
  { path: '/about', priority: '0.7' },
  { path: '/contact', priority: '0.7' },
  { path: '/faqs', priority: '0.7' },
  { path: '/rental-terms', priority: '0.6' },
  { path: '/privacy-policy', priority: '0.3' },
]

export const indexedSeoPaths = [
  ...baseIndexedPaths.map((entry) => ({ ...entry, locale: 'en' })),
  ...baseIndexedPaths.map((entry) => ({ ...entry, path: localizedPath(entry.path, 'es'), locale: 'es' })),
  ...baseIndexedPaths.map((entry) => ({ ...entry, path: localizedPath(entry.path, 'nl'), locale: 'nl' })),
  { path: localizedPath(SPANISH_INSURANCE_PATH, SPANISH_INSURANCE_LOCALE), priority: '0.7', locale: SPANISH_INSURANCE_LOCALE, singleLocale: true },
]

const normalizePath = (pathname = '/') => {
  const path = String(pathname || '/').split('?')[0].split('#')[0] || '/'
  if (path === '/') return '/'
  return path.replace(/\/+$/, '')
}

function originUrl(path) {
  return `${canonicalOrigin}${path === '/' ? '/' : path}`
}

function byLocale(locale, values) {
  return values[locale] || values.en
}

export function carPath(carId) {
  return `/cars/${carSeo[carId]?.slug || collectionSlugByCarId[carId] || carId}`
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
    if (carCollections[routeValue]) return localizedPath(`/cars/${routeValue}`, locale)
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
        title: car.title[locale],
        heading: car.heading[locale],
        description: car.description[locale],
        canonicalPath: localizedPath(carPath(carId), locale),
        image: `${canonicalOrigin}${car.image}`,
        imageAlt: byLocale(locale, {
          en: `${name} rental car from Next Gen in Aruba`,
          es: `${name} de alquiler de Next Gen en Aruba`,
          nl: `${name} huurauto van Next Gen op Aruba`,
        }),
        carId,
        breadcrumbs: [
          [byLocale(locale, { en: 'Home', es: 'Inicio', nl: 'Home' }), '/'],
          [byLocale(locale, { en: 'Fleet', es: 'Flota', nl: 'Wagenpark' }), '/cars'],
          [name, carPath(carId)],
        ],
      }
    }
  }
  const collection = basePath.startsWith('/cars/') && carCollections[decodeURIComponent(basePath.split('/')[2] || '')]
  if (collection) {
    const slug = decodeURIComponent(basePath.split('/')[2])
    const name = collection.name[locale]
    return {
      locale,
      title: collection.title[locale],
      heading: collection.heading[locale],
      description: collection.description[locale],
      canonicalPath: localizedPath(`/cars/${slug}`, locale),
      image: `${canonicalOrigin}${collection.image}`,
      imageAlt: byLocale(locale, { en: `${name} rental in Aruba from Next Gen`, es: `${name} de alquiler de Next Gen en Aruba`, nl: `${name} huren bij Next Gen op Aruba` }),
      collectionSlug: slug,
      breadcrumbs: [
        [byLocale(locale, { en: 'Home', es: 'Inicio', nl: 'Home' }), '/'],
        [byLocale(locale, { en: 'Fleet', es: 'Flota', nl: 'Wagenpark' }), '/cars'],
        [name, `/cars/${slug}`],
      ],
    }
  }
  const route = (!isSpanishOnlyPath(basePath) || locale === SPANISH_INSURANCE_LOCALE) && routeMeta[locale][basePath]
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
    title: byLocale(locale, { en: `Page Not Found | ${brandName}`, es: `Página no encontrada | ${brandName}`, nl: `Pagina niet gevonden | ${brandName}` }),
    heading: byLocale(locale, { en: 'Page not found', es: 'Página no encontrada', nl: 'Pagina niet gevonden' }),
    description: byLocale(locale, { en: `The page you requested could not be found on ${brandName}.`, es: 'No encontramos la página solicitada.', nl: `De opgevraagde pagina is niet gevonden op ${brandName}.` }),
    canonicalPath: localizedPath(basePath, locale),
    image: heroUrl,
    robots: 'noindex, nofollow',
  }
}

export function getSeoHead(pathname, settings = {}) {
  const meta = getSeoMeta(pathname)
  const locale = meta.locale || 'en'
  const basePath = normalizePath(stripLocalePath(meta.canonicalPath))
  const canonical = originUrl(meta.canonicalPath)
  const englishUrl = originUrl(localizedPath(basePath, 'en'))
  const spanishUrl = originUrl(localizedPath(basePath, 'es'))
  const dutchUrl = originUrl(localizedPath(basePath, 'nl'))
  const image = meta.image || heroUrl
  const isVehicleImage = image.endsWith('.webp')
  const imageAlt = meta.imageAlt || byLocale(locale, {
    en: 'Next Gen car rental in Aruba',
    es: 'Autos de alquiler de Next Gen en Aruba',
    nl: 'Huurauto’s van Next Gen op Aruba',
  })
  return {
    title: meta.title,
    heading: meta.heading,
    description: meta.description,
    canonical,
    language: localeInfo[locale].htmlLanguage,
    // Spanish and Dutch pages are already translated by hand. Browser
    // auto-translate (Chrome on an English phone) turned them back into
    // half-English, and the ES/EN switcher into "IS/IN", so it is turned off.
    translate: locale === 'en',
    // A Spanish-only page lists only itself: there is no other language version.
    alternates: isSpanishOnlyPath(basePath) && locale === SPANISH_INSURANCE_LOCALE && !meta.robots ? {
      es: spanishUrl,
      'es-AW': spanishUrl,
    } : {
      en: englishUrl,
      'en-AW': englishUrl,
      es: spanishUrl,
      'es-AW': spanishUrl,
      nl: dutchUrl,
      'nl-AW': dutchUrl,
      'x-default': englishUrl,
    },
    robots: meta.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    openGraph: {
      type: meta.carId ? 'product' : 'website',
      siteName: seoBusinessName,
      locale: byLocale(locale, { en: 'en_AW', es: 'es_AW', nl: 'nl_AW' }),
      localeAlternates: ['en_AW', 'es_AW', 'nl_AW'].filter((value) => value !== byLocale(locale, { en: 'en_AW', es: 'es_AW', nl: 'nl_AW' })),
      localeAlternate: ['en_AW', 'es_AW', 'nl_AW'].find((value) => value !== byLocale(locale, { en: 'en_AW', es: 'es_AW', nl: 'nl_AW' })),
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
    jsonLd: buildJsonLd(meta, canonical, settings),
  }
}

export function getSitemapXml(lastmod = '2026-07-24') {
  return renderSitemapXml(indexedSeoPaths, lastmod)
}

export function getLocalizedSitemapXml(locale, lastmod = '2026-07-24') {
  if (!['en', 'es', 'nl'].includes(locale)) {
    throw new TypeError(`Unsupported sitemap locale: ${locale}`)
  }
  return renderSitemapXml(
    indexedSeoPaths.filter((entry) => entry.locale === locale),
    lastmod,
  )
}

function renderSitemapXml(paths, lastmod) {
  const urls = paths.map(({ path, priority }) => {
    const head = getSeoHead(path)
    const imageBlock = head.openGraph.image ? `
    <image:image>
      <image:loc>${escapeXml(head.openGraph.image)}</image:loc>
      <image:title>${escapeXml(head.title)}</image:title>
      <image:caption>${escapeXml(head.openGraph.imageAlt)}</image:caption>
    </image:image>` : ''
    return `  <url>
    <loc>${head.canonical}</loc>
${lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : ''}    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
${['en', 'en-AW', 'es', 'es-AW', 'nl', 'nl-AW', 'x-default'].filter((language) => head.alternates[language]).map((language) => `    <xhtml:link rel="alternate" hreflang="${language}" href="${head.alternates[language]}" />`).join('\n')}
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
  const extra = staticRouteContent(basePath, meta, locale)
  const fleetLinks = [
    ...Object.entries(carSeo).map(([id, car]) => `<a href="${pathFor(carPath(id))}">${escapeHtml(car.category[locale])}</a>`),
    ...Object.entries(carCollections).map(([slug, item]) => `<a href="${pathFor(`/cars/${slug}`)}">${escapeHtml(item.category[locale])}</a>`),
  ].join('\n      ')
  return `<div class="static-seo-shell">
  <header class="static-seo-header">
    <a href="${pathFor('/')}" aria-label="Next Gen Auto"><img src="/assets/next-gen-logo-wordmark.webp" alt="Next Gen Auto" width="180" height="52"></a>
    <nav aria-label="${byLocale(locale, { en: 'Main navigation', es: 'Navegación principal', nl: 'Hoofdnavigatie' })}">
      <a href="${pathFor('/')}">${escapeHtml(nav.home)}</a>
      <a href="${pathFor('/cars')}">${escapeHtml(nav.fleet)}</a>
      <a href="${pathFor('/about')}">${escapeHtml(nav.about)}</a>
      <a href="${pathFor('/contact')}">${escapeHtml(nav.contact)}</a>
      <a href="${pathFor('/booking')}">${escapeHtml(nav.booking)}</a>
    </nav>
    <nav class="static-seo-language" aria-label="${byLocale(locale, { en: 'Language', es: 'Idioma', nl: 'Taal' })}">
      <a href="${isSpanishOnlyPath(basePath) ? '/rental-terms#insurance' : localizedPath(basePath, 'en')}" hreflang="en-AW" lang="en">English</a>
      <a href="${localizedPath(basePath, 'es')}" hreflang="es-AW" lang="es">Español</a>
      <a href="${isSpanishOnlyPath(basePath) ? '/nl/rental-terms#insurance' : localizedPath(basePath, 'nl')}" hreflang="nl-AW" lang="nl">Nederlands</a>
    </nav>
  </header>
  <main class="static-seo-main">
    <h1>${escapeHtml(meta.heading || meta.title)}</h1>
    ${basePath === '/' ? `<p>${escapeHtml(`${homeHero[locale].headline} ${homeHero[locale].highlight}`)}</p>` : ''}
    <p>${escapeHtml(meta.description)}</p>
    ${extra}
    <nav class="static-seo-related" aria-label="${byLocale(locale, { en: 'Related pages', es: 'Páginas relacionadas', nl: 'Gerelateerde pagina’s' })}">
      <h2>${byLocale(locale, { en: 'Explore Next Gen', es: 'Explora Next Gen', nl: 'Ontdek Next Gen' })}</h2>
      <a href="${pathFor('/booking')}">${escapeHtml(nav.booking)}</a>
      <a href="${pathFor('/cars')}">${escapeHtml(nav.fleet)}</a>
      <a href="${pathFor('/faqs')}">${escapeHtml(nav.faqs)}</a>
      <a href="${pathFor(AIRPORT_PAGE_PATH)}">${escapeHtml(byLocale(locale, { en: 'Aruba Airport car rental', es: 'Alquiler en el aeropuerto', nl: 'Auto huren op de luchthaven' }))}</a>
      <a href="${pathFor(LONG_TERM_PAGE_PATH)}">${escapeHtml(byLocale(locale, { en: 'Long-term car rental', es: 'Alquiler a largo plazo', nl: 'Langdurige autohuur' }))}</a>
      <a href="${pathFor(DRIVING_GUIDE_PATH)}">${escapeHtml(byLocale(locale, { en: 'Driving in Aruba', es: 'Conducir en Aruba', nl: 'Autorijden op Aruba' }))}</a>
      <a href="${pathFor(ROADSIDE_HELP_PATH)}">${escapeHtml(getRoadsideHelpContent(locale).footerLabel)}</a>
      <a href="${pathFor('/rental-terms')}">${escapeHtml(nav.terms)}</a>
      ${locale === SPANISH_INSURANCE_LOCALE ? `<a href="${pathFor(SPANISH_INSURANCE_PATH)}">${escapeHtml(spanishInsuranceContent.footerLabel)}</a>` : ''}
      <a href="${pathFor('/contact')}">${escapeHtml(nav.contact)}</a>
      <h3>${byLocale(locale, { en: 'Vehicle categories', es: 'Categorías de vehículos', nl: 'Voertuigcategorieën' })}</h3>
      ${fleetLinks}
    </nav>
  </main>
  <footer class="static-seo-footer">
    <p>© 2026 Next Gen Car Rental Aruba · ${legalBusinessName}</p>
    <a href="${pathFor('/privacy-policy')}">${escapeHtml(nav.privacy)}</a>
  </footer>
</div>`
}

// The slug of each car page, for laying live prices over the structured data.
// Car id -> the page that shows its price. Group pages show their lowest price.
export const carSlugById = { ...Object.fromEntries(Object.entries(carSeo).map(([id, car]) => [id, car.slug])), ...collectionSlugByCarId }

// `carPrices` maps car page slugs to the daily price customers see. Until it
// is known (null), car offers are published without a price.
export function applySeo(pathname, settings = {}, carPrices = null) {
  if (typeof document === 'undefined') return
  const head = getSeoHead(pathname, settings)

  document.documentElement.lang = head.language
  if (head.translate) document.documentElement.removeAttribute('translate')
  else document.documentElement.setAttribute('translate', 'no')
  if (head.translate) document.head.querySelector('meta[name="google"]')?.remove()
  else setMeta('google', 'notranslate')
  document.title = head.title
  setMeta('description', head.description)
  setMeta('robots', head.robots)
  setLink('canonical', head.canonical)
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((tag) => {
    if (!head.alternates[tag.getAttribute('hreflang')]) tag.remove()
  })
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
  setJsonLd(withLiveOfferPrices(head.jsonLd, carPrices))
}

function renderLocalizedStaticSection(locale, copy) {
  const section = copy[locale] || copy.en
  return `<section>
      <h2>${escapeHtml(section.heading)}</h2>
      ${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('\n      ')}
    </section>`
}

function staticRouteContent(basePath, meta, locale) {
  const pathFor = (path) => localizedPath(path, locale)
  if (basePath === '/cars') {
    const content = getFleetPageContent(locale)
    const cars = Object.entries(carSeo).map(([id, car]) => `<article>
      <h2><a href="${pathFor(carPath(id))}">${escapeHtml(car.name[locale])}</a></h2>
      <p>${escapeHtml(car.description[locale])}</p>
      <p data-nga-car-price="${car.slug}">USD $${car.price}/${byLocale(locale, { en: 'day', es: 'día', nl: 'dag' })}</p>
    </article>`).join('')
    return `<section>
      <p>${escapeHtml(content.introLead)} <strong>${escapeHtml(content.longTerm)}</strong> (<a href="https://wa.me/2977428545">${escapeHtml(content.longTermContact)}</a>). ${escapeHtml(content.introEnd)}</p>
      <nav aria-label="${byLocale(locale, { en: 'Aruba car rental actions', es: 'Acciones para alquilar un auto en Aruba', nl: 'Acties voor een huurauto op Aruba' })}">
        <a href="${pathFor('/booking')}">${escapeHtml(content.bookingLabel)}</a>
        <a href="${pathFor('/rental-terms')}">${escapeHtml(content.termsLabel)}</a>
        <a href="https://wa.me/2977428545">${escapeHtml(content.whatsappLabel)}</a>
      </nav>
      <h2>${byLocale(locale, { en: 'Our Aruba car rentals', es: 'Nuestros autos de alquiler en Aruba', nl: 'Onze huurauto’s op Aruba' })}</h2>
      ${cars}
    </section>`
  }
  if (meta.collectionSlug) {
    const content = getCarCollection(meta.collectionSlug, locale)
    return `<section>
      <img src="${carCollections[meta.collectionSlug].image}" alt="${escapeAttribute(meta.imageAlt)}" width="1200" height="900">
      <p>${escapeHtml(content.intro)}</p>
      <ul>${content.carIds.map((id) => `<li><a href="${pathFor('/booking')}?car=${id}">${byLocale(locale, { en: 'Request this vehicle', es: 'Solicitar este vehículo', nl: 'Dit voertuig aanvragen' })}</a></li>`).join('')}</ul>
      <h2>${escapeHtml(content.guideTitle)}</h2>
      <p>${escapeHtml(content.guide)}</p>
      <p>${escapeHtml(content.rental)}</p>
      <h3>${escapeHtml(content.fleetTitle)}</h3>
      <ul>${content.fleet.map((item) => `<li><a href="${item.path}">${escapeHtml(item.name)}</a></li>`).join('')}</ul>
    </section>`
  }
  if (meta.carId) {
    const car = carSeo[meta.carId]
    const guidance = getCarSeoContent(meta.carId, locale)
    return `<section>
      <img src="${car.image}" alt="${escapeAttribute(meta.imageAlt)}" width="1200" height="900">
      <h2>${byLocale(locale, { en: 'Vehicle details', es: 'Detalles del vehículo', nl: 'Voertuigdetails' })}</h2>
      <ul>
        <li>${car.seats} ${byLocale(locale, { en: 'seats', es: 'asientos', nl: 'zitplaatsen' })}</li>
        <li>${car.doors} ${byLocale(locale, { en: 'doors', es: 'puertas', nl: 'deuren' })}</li>
        <li>${escapeHtml(car.transmission[locale])}</li>
        <li>${escapeHtml(car.similarModels[locale])}</li>
      </ul>
      <p data-nga-car-price="${car.slug}">USD $${car.price}/${byLocale(locale, { en: 'day', es: 'día', nl: 'dag' })}</p>
      <a href="${pathFor('/booking')}?car=${meta.carId}">${byLocale(locale, { en: 'Request this vehicle', es: 'Solicitar este vehículo', nl: 'Dit voertuig aanvragen' })}</a>
      <h2>${escapeHtml(guidance.title)}</h2>
      <p>${escapeHtml(guidance.guide)}</p>
      <p>${escapeHtml(guidance.rental)}</p>
      <h3>${escapeHtml(guidance.fleetTitle)}</h3>
      <ul>${guidance.fleet.filter(({ id }) => id !== meta.carId).map((item) => `<li><a href="${item.path}">${escapeHtml(item.name)}</a></li>`).join('')}</ul>
    </section>`
  }
  if (basePath === AIRPORT_PAGE_PATH) {
    const content = getAirportPageContent(locale)
    const cars = Object.entries(carSeo).map(([id, car]) => `<li><a href="${pathFor(carPath(id))}">${escapeHtml(car.name[locale])}</a></li>`).join('')
    return `<section>
      <p>${escapeHtml(content.intro)}</p>
      <a href="${pathFor('/booking')}">${escapeHtml(content.bookLabel)}</a>
      <h2>${escapeHtml(content.benefitsTitle)}</h2>
      <ul>${content.benefits.map((item) => `<li><strong>${escapeHtml(item.title)}</strong>: ${escapeHtml(item.desc)}</li>`).join('')}</ul>
      <h2>${escapeHtml(content.stepsTitle)}</h2>
      <p>${escapeHtml(content.stepsIntro)}</p>
      <ol>${content.steps.map((step) => `<li>${escapeHtml(step.replace('{phone}', '+297 5614064'))}</li>`).join('')}</ol>
      <p>${escapeHtml(content.stepsNote)}</p>
      <h2>${escapeHtml(content.whyTitle)}</h2>
      ${content.whyParagraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('')}
      <h2>${escapeHtml(content.fleetTitle)}</h2>
      <ul>${cars}</ul>
      <h2>${escapeHtml(content.returnTitle)}</h2>
      <p>${escapeHtml(content.returnText)}</p>
      <h2>${escapeHtml(content.faqTitle)}</h2>
      ${content.faq.map(([question, answer]) => `<article><h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p></article>`).join('')}
    </section>`
  }
  if (isSpanishOnlyPath(basePath) && locale === SPANISH_INSURANCE_LOCALE) {
    const content = spanishInsuranceContent
    return `<section>
      <p>${escapeHtml(content.intro)}</p>
      <h2>${escapeHtml(content.summaryTitle)}</h2>
      <ul>${content.summary.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      ${content.sections.map((section) => `<h2 id="${section.id}">${escapeHtml(section.title)}</h2>
      ${(section.paragraphs || []).map((text) => `<p>${escapeHtml(text)}</p>`).join('')}
      ${section.table ? `<table><thead><tr><th>${escapeHtml(section.tableHeading[0])}</th><th>${escapeHtml(section.tableHeading[1])}</th></tr></thead><tbody>${section.table.map(([vehicle, amount]) => `<tr><td>${escapeHtml(vehicle)}</td><td>${escapeHtml(amount)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${section.points ? `<ul>${section.points.map(([lead, text]) => `<li><strong>${escapeHtml(lead)}</strong> ${escapeHtml(text)}</li>`).join('')}</ul>` : ''}
      ${section.after ? `<p>${escapeHtml(section.after)}</p>` : ''}
      ${section.examples ? `<ol>${section.examples.map(([situation, outcome]) => `<li><strong>${escapeHtml(situation)}</strong> ${escapeHtml(outcome)}</li>`).join('')}</ol>` : ''}
      ${section.steps ? `<ol>${section.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>` : ''}
      ${section.forensys ? `<p>${content.forensysPhones.map(([label, digits]) => `<a href="tel:${digits}">${escapeHtml(content.forensysCallLabel)} ${escapeHtml(label)}</a>`).join(' ')}</p>` : ''}
      ${section.excluded ? `<ul>${section.excluded.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
      ${section.tips ? `<ul>${section.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}</ul>` : ''}
      ${section.note ? `<p>${escapeHtml(section.note)}</p>` : ''}`).join('')}
      <h2>${escapeHtml(content.faqTitle)}</h2>
      ${content.faq.map(([question, answer]) => `<article><h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p></article>`).join('')}
      <p>${escapeHtml(content.finalNote)} <a href="${pathFor('/rental-terms')}">${escapeHtml(content.termsLinkLabel)}</a></p>
      <a href="${pathFor('/booking')}">${escapeHtml(content.bookLabel)}</a>
    </section>`
  }
  if (basePath === DRIVING_GUIDE_PATH) {
    const content = getDrivingGuideContent(locale)
    return `<section>
      <p>${escapeHtml(content.intro)}</p>
      ${content.sections.map((section) => `<h2 id="${section.id}">${escapeHtml(section.title)}</h2>
      ${(section.paragraphs || []).map((text) => `<p>${escapeHtml(text)}</p>`).join('')}
      ${section.diagram ? `<h3>${escapeHtml(section.diagram.title)}</h3><p>${escapeHtml(section.diagram.yield)}</p><ol>${section.diagram.exits.map(([exit, lane]) => `<li><strong>${escapeHtml(exit)}</strong> ${escapeHtml(lane)}</li>`).join('')}</ol><p>${escapeHtml(section.diagram.note)}</p>` : ''}
      ${section.tips ? `<ul>${section.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}</ul>` : ''}
      ${section.note ? `<p>${escapeHtml(section.note)}</p>` : ''}
      ${section.help ? `<h3>${escapeHtml(section.help.title)}</h3>${section.help.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('')}<p>${escapeHtml(section.help.otherHelp)}</p>` : ''}`).join('')}
      <a href="${pathFor('/booking')}">${escapeHtml(content.bookLabel)}</a>
      <h2>${escapeHtml(content.faqTitle)}</h2>
      ${content.faq.map(([question, answer]) => `<article><h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p></article>`).join('')}
    </section>`
  }
  if (basePath === ROADSIDE_HELP_PATH) {
    const { flatTire, roadside, accident, contact, ...content } = getRoadsideHelpContent(locale)
    return `<section>
      <p>${escapeHtml(content.intro)}</p>
      <h2 id="roadside">${escapeHtml(roadside.title)}</h2>
      <p>${escapeHtml(roadside.lead)}</p>
      <h3>${escapeHtml(flatTire.title)}</h3>
      ${flatTire.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('')}
      <h2 id="accident">${escapeHtml(accident.title)}</h2>
      <ol>${accident.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
      <p>${FORENSYS_PHONES.map(([label, digits]) => `<a href="tel:${digits}">${escapeHtml(accident.forensysLabel)} ${escapeHtml(label)}</a>`).join(' ')}</p>
      <p>${escapeHtml(accident.note)}</p>
      <p>${escapeHtml(accident.lead)}</p>
      <h2>${escapeHtml(contact.title)}</h2>
      <p>${escapeHtml(contact.text)}</p>
    </section>`
  }
  if (basePath === LONG_TERM_PAGE_PATH) {
    const content = getLongTermPageContent(locale)
    const cars = Object.entries(carSeo).map(([id, car]) => `<li><a href="${pathFor(carPath(id))}">${escapeHtml(car.name[locale])}</a></li>`).join('')
    return `<section>
      <p>${escapeHtml(content.intro)}</p>
      <a href="${pathFor('/contact')}">${escapeHtml(content.contactLabel)}</a>
      <h2>${escapeHtml(content.benefitsTitle)}</h2>
      <ul>${content.benefits.map((item) => `<li><strong>${escapeHtml(item.title)}</strong>: ${escapeHtml(item.desc)}</li>`).join('')}</ul>
      <h2>${escapeHtml(content.whoTitle)}</h2>
      <p>${escapeHtml(content.whoIntro)}</p>
      <ul>${content.who.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      <h2>${escapeHtml(content.stepsTitle)}</h2>
      <ol>${content.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
      <p>${escapeHtml(content.shorterNote)}</p>
      <h2>${escapeHtml(content.fleetTitle)}</h2>
      <p>${escapeHtml(content.fleetIntro)}</p>
      <ul>${cars}</ul>
      <h2>${escapeHtml(content.faqTitle)}</h2>
      ${content.faq.map(([question, answer]) => `<article><h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p></article>`).join('')}
    </section>`
  }
  if (basePath === '/faqs') {
    return `<section>${faqSchemaItems[locale].map(([question, answer]) => `<article><h2>${escapeHtml(question)}</h2><p>${escapeHtml(answer)}</p></article>`).join('')}</section>`
  }
  if (basePath === '/rental-terms') {
    return renderLocalizedStaticSection(locale, {
      en: {
        heading: 'Terms and conditions',
        paragraphs: [
          `Rentals are offered by ${legalBusinessName}. The primary driver must be at least 21, hold a valid driver’s license, and present matching identification at pickup. Additional drivers must be named on the signed rental agreement.`,
          'Vehicles may be used only on public, paved roads in Aruba, and driving in Arikok National Park is not permitted. The fuel policy is full-to-full, smoking is not permitted, and the renter remains responsible for tickets, missing items, unusual cleaning, and damage that is not covered by the selected protection.',
          `Basic Third-Party Liability is included. Optional coverage may be available at pickup. ${cancellationPolicySummary}`,
        ],
      },
      es: {
        heading: 'Términos y condiciones',
        paragraphs: [
          `Los alquileres son ofrecidos por ${legalBusinessName}. El conductor principal debe tener al menos 21 años, presentar una licencia de conducir válida y una identificación correspondiente. Los conductores adicionales deben figurar en el contrato firmado.`,
          'Los vehículos solo pueden circular por vías públicas y pavimentadas de Aruba, y no se permite conducir en el Parque Nacional Arikok. La política de combustible es lleno a lleno, no se permite fumar y el arrendatario responde por multas, artículos faltantes, limpieza extraordinaria y daños no cubiertos por la protección elegida.',
          `El seguro a terceros básico está incluido. Puede haber coberturas opcionales al recoger el vehículo. ${translateText(cancellationPolicySummary, locale)} El contrato firmado establece las condiciones finales.`,
        ],
      },
      nl: {
        heading: 'Algemene voorwaarden',
        paragraphs: [
          `De huurauto’s worden aangeboden door ${legalBusinessName}. De hoofdbestuurder moet minimaal 21 jaar zijn, een geldig rijbewijs en bijpassend identiteitsbewijs tonen. Extra bestuurders moeten in de ondertekende huurovereenkomst staan.`,
          'Voertuigen mogen alleen op openbare, verharde wegen op Aruba worden gebruikt; rijden in Nationaal Park Arikok is niet toegestaan. Het brandstofbeleid is vol-vol, roken is verboden en de huurder blijft verantwoordelijk voor boetes, ontbrekende zaken, bijzondere schoonmaak en niet-gedekte schade.',
          `Een basis WA-verzekering is inbegrepen. Aanvullende dekking kan bij het ophalen beschikbaar zijn. ${translateText(cancellationPolicySummary, locale)} De ondertekende huurovereenkomst bepaalt de definitieve afspraken voor elke reservering.`,
        ],
      },
    })
  }
  if (basePath === '/privacy-policy') {
    return renderLocalizedStaticSection(locale, {
      en: {
        heading: 'How booking and website information is handled',
        paragraphs: [
          `${legalBusinessName} operates Next Gen Auto and is responsible for information submitted through this website. Booking and contact forms may include your name, email, phone or WhatsApp number, driver age, requested dates, pickup details, flight information, vehicle choice, add-ons, and message.`,
          'We use this information to answer questions, review availability, coordinate pickup and return, provide customer support, prevent misuse, maintain business records, and meet legal or accounting obligations. We do not sell personal information.',
          'The website also uses necessary storage, analytics, and advertising measurement. Cookie preferences can be reviewed or changed from the website, and privacy questions may be sent to reservations@carsnextgen.com.',
        ],
      },
      es: {
        heading: 'Cómo tratamos los datos de reservas y del sitio web',
        paragraphs: [
          `${legalBusinessName} opera Next Gen Auto y es responsable de la información enviada en este sitio. Los formularios pueden incluir nombre, correo, teléfono o WhatsApp, edad del conductor, fechas, detalles de recogida, información del vuelo, vehículo, extras y mensaje.`,
          'Usamos estos datos para responder preguntas, revisar disponibilidad, coordinar la recogida y devolución, ofrecer asistencia, prevenir usos indebidos, conservar registros y cumplir obligaciones legales o contables. No vendemos información personal.',
          'El sitio también utiliza almacenamiento necesario, analítica y medición publicitaria. Puedes revisar o cambiar las preferencias de cookies y enviar consultas de privacidad a reservations@carsnextgen.com.',
        ],
      },
      nl: {
        heading: 'Hoe boekings- en websitegegevens worden verwerkt',
        paragraphs: [
          `${legalBusinessName} exploiteert Next Gen Auto en is verantwoordelijk voor gegevens die via deze website worden verstuurd. Formulieren kunnen naam, e-mail, telefoon of WhatsApp, leeftijd, huurdatums, ophaalgegevens, vluchtinformatie, voertuigkeuze, extra’s en een bericht bevatten.`,
          'Wij gebruiken deze gegevens om vragen te beantwoorden, beschikbaarheid te beoordelen, ophalen en inleveren af te stemmen, ondersteuning te bieden, misbruik te voorkomen, administratie te voeren en aan wettelijke verplichtingen te voldoen. Wij verkopen geen persoonsgegevens.',
          'De website gebruikt ook noodzakelijke opslag, analytics en advertentiemeting. Cookievoorkeuren kunnen op de website worden bekeken of gewijzigd. Privacyvragen en verzoeken kunt u altijd rechtstreeks sturen naar reservations@carsnextgen.com.',
        ],
      },
    })
  }
  if (basePath === '/') {
    return `${renderLocalizedStaticSection(locale, {
      en: {
        heading: 'Choose the right rental car for Aruba',
        paragraphs: [
          'Next Gen provides compact cars, mid-size cars, full-size cars, SUVs, mini-vans, and passenger vans for couples, families, and groups visiting Aruba. Daily prices and vehicle details are shown before you send a booking request.',
          'Choose airport shuttle pickup, hotel or Airbnb delivery, transportation from your accommodation to our office, or office walk-in service. Basic Third-Party Liability, unlimited island mileage, and roadside help are included or explained before pickup.',
          'Online requests are reviewed by the local team for vehicle availability and trip details. Your reservation becomes final only after Next Gen sends the official confirmation email, normally within 24 hours.',
        ],
      },
      es: {
        heading: 'Elige el auto de alquiler ideal para Aruba',
        paragraphs: [
          'Next Gen ofrece autos compactos, medianos y grandes, SUV, minivanes y vans de pasajeros para parejas, familias y grupos que visitan Aruba. Las tarifas diarias y los detalles del vehículo se muestran antes de enviar la solicitud.',
          'Elige traslado desde el aeropuerto, entrega en hotel o Airbnb, transporte desde tu alojamiento hasta nuestra oficina o recogida directa en la oficina. El seguro a terceros básico, el kilometraje ilimitado en la isla y la asistencia en carretera están incluidos o se explican antes de la recogida.',
          'El equipo local revisa cada solicitud para confirmar la disponibilidad y los detalles del viaje. La reserva solo queda confirmada cuando Next Gen envía el correo oficial, normalmente dentro de 24 horas.',
        ],
      },
      nl: {
        heading: 'Kies de juiste huurauto voor Aruba',
        paragraphs: [
          'Next Gen verhuurt compacte auto’s, middenklassers, ruime auto’s, SUV’s, minivans en personenbussen aan stellen, gezinnen en groepen die Aruba bezoeken. Dagtarieven en voertuiggegevens zijn zichtbaar voordat u een aanvraag verstuurt.',
          'Kies een luchthavenshuttle, bezorging bij hotel of Airbnb, vervoer van uw verblijf naar ons kantoor of ophalen bij het kantoor. Basis WA-verzekering, onbeperkte kilometers op het eiland en pechhulp zijn inbegrepen of worden voor het ophalen duidelijk uitgelegd.',
          'Het lokale team controleert elke aanvraag op beschikbaarheid en reisgegevens. De reservering is pas definitief nadat Next Gen de officiële bevestiging per e-mail heeft gestuurd, normaal binnen 24 uur.',
        ],
      },
    })}
      <a href="${pathFor('/cars')}">${byLocale(locale, { en: 'View the fleet', es: 'Ver la flota', nl: 'Bekijk het wagenpark' })}</a>`
  }
  if (basePath === '/booking') {
    return renderLocalizedStaticSection(locale, {
      en: {
        heading: 'Send an Aruba car rental request',
        paragraphs: [
          'Start by choosing pickup and return dates at least one rental day apart. The booking flow then shows available vehicle categories, transparent daily rates, optional add-ons, and the pickup or delivery choices that match your trip.',
          'Provide the primary driver’s contact details, age, preferred language, passenger and luggage totals, and any relevant flight or hotel information. These details help the team prepare the right vehicle and coordinate an efficient handoff.',
          'Submitting the form sends a booking request, not an instant confirmation or payment. The local team reviews availability and responds by email, normally within 24 hours. For long-term rentals or special arrangements, contact Next Gen directly.',
        ],
      },
      es: {
        heading: 'Envía una solicitud de alquiler de auto en Aruba',
        paragraphs: [
          'Comienza eligiendo fechas de recogida y devolución con al menos un día de alquiler. El proceso muestra las categorías disponibles, tarifas diarias transparentes, extras opcionales y opciones de recogida o entrega para tu viaje.',
          'Indica los datos de contacto y la edad del conductor principal, el idioma preferido, el número de pasajeros y maletas y, cuando corresponda, la información del vuelo, hotel o Airbnb. Así el equipo puede preparar el vehículo y coordinar la entrega.',
          'Enviar el formulario crea una solicitud, no una confirmación inmediata ni un pago. El equipo local revisa la disponibilidad y responde por correo, normalmente dentro de 24 horas. Para alquileres largos o necesidades especiales, contáctanos directamente.',
        ],
      },
      nl: {
        heading: 'Verstuur een aanvraag voor een huurauto op Aruba',
        paragraphs: [
          'Kies eerst ophaal- en inleverdatums met minimaal één huurdag ertussen. Daarna toont de boekingsflow beschikbare categorieën, transparante dagtarieven, optionele extra’s en passende ophaal- of bezorgmogelijkheden.',
          'Vul de contactgegevens en leeftijd van de hoofdbestuurder, voorkeurstaal, aantallen passagiers en bagage en eventuele vlucht-, hotel- of Airbnb-gegevens in. Zo kan het team de juiste auto voorbereiden en de overdracht goed afstemmen.',
          'Het formulier verstuurt een aanvraag, geen directe bevestiging of betaling. Het lokale team controleert de beschikbaarheid en antwoordt normaal binnen 24 uur per e-mail. Neem voor langetermijnhuur, speciale tarieven of bijzondere afspraken rechtstreeks contact met ons op.',
        ],
      },
    })
  }
  if (basePath === '/about') {
    return renderLocalizedStaticSection(locale, {
      en: {
        heading: 'A local Aruba car rental team',
        paragraphs: [
          'Next Gen is a family-owned car rental business based at Hooiberg 26C in Santa Cruz, Aruba. The team focuses on clean, prepared vehicles, straightforward prices, flexible pickup choices, and direct communication before and during each rental.',
          'The fleet serves solo travelers, couples, families, and larger groups with compact cars, comfortable sedans, SUVs, mini-vans, and passenger vans. Vehicle categories are shown transparently so guests can compare space, seating, luggage needs, and daily price.',
          'Customers can request airport shuttle pickup, hotel or Airbnb delivery, or office pickup. Every online request is personally reviewed, and the team remains available by WhatsApp, phone, and email for arrival coordination and rental questions.',
        ],
      },
      es: {
        heading: 'Un equipo local de alquiler de autos en Aruba',
        paragraphs: [
          'Next Gen es una empresa familiar de alquiler de autos ubicada en Hooiberg 26C, Santa Cruz, Aruba. El equipo se enfoca en vehículos limpios y preparados, precios claros, recogidas flexibles y comunicación directa antes y durante cada alquiler.',
          'La flota atiende a viajeros solos, parejas, familias y grupos con autos compactos, sedanes cómodos, SUV, minivanes y vans de pasajeros. Las categorías muestran claramente espacio, asientos, capacidad de equipaje y tarifa diaria.',
          'Los clientes pueden solicitar traslado desde el aeropuerto, entrega en hotel o Airbnb o recogida en la oficina. Cada solicitud se revisa personalmente y el equipo está disponible por WhatsApp, teléfono y correo para coordinar la llegada y responder preguntas.',
        ],
      },
      nl: {
        heading: 'Een lokaal autoverhuurteam op Aruba',
        paragraphs: [
          'Next Gen is een familiebedrijf voor autoverhuur aan Hooiberg 26C in Santa Cruz, Aruba. Het team richt zich op schone, voorbereide voertuigen, duidelijke prijzen, flexibele ophaalmogelijkheden en rechtstreeks contact voor en tijdens elke huur.',
          'Het wagenpark is geschikt voor soloreizigers, stellen, gezinnen en grote groepen met compacte auto’s, comfortabele sedans, SUV’s, minivans en personenbussen. Per categorie zijn ruimte, zitplaatsen, bagagemogelijkheden en dagtarief duidelijk te vergelijken.',
          'Klanten kunnen een luchthavenshuttle, bezorging bij hotel of Airbnb of ophalen bij het kantoor aanvragen. Elke aanvraag wordt persoonlijk beoordeeld. Het team is via WhatsApp, telefoon en e-mail bereikbaar voor aankomstplanning, ondersteuning onderweg en huurvragen.',
        ],
      },
    })
  }
  if (basePath === '/contact') {
    return renderLocalizedStaticSection(locale, {
      en: {
        heading: 'Contact Next Gen in Aruba',
        paragraphs: [
          'For booking questions, contact us on WhatsApp at +297 7428545 or email reservations@carsnextgen.com. For airport arrival and pickup coordination, contact our driver on WhatsApp at +297 5614064.',
          'The rental office is at Hooiberg 26C, Santa Cruz, Aruba. Standard support hours are Monday through Sunday from 7:00 AM to 9:00 PM, with after-hours pickup or return available when arranged in advance.',
          'Include your travel dates, passenger and luggage totals, pickup location, and flight or accommodation details when possible. That information helps the local team check availability and give a useful answer without unnecessary back-and-forth.',
        ],
      },
      es: {
        heading: 'Contacta a Next Gen en Aruba',
        paragraphs: [
          'Para consultas sobre reservas, contáctenos por WhatsApp al +297 7428545 o por correo a reservations@carsnextgen.com. Para coordinar la llegada y recogida en el aeropuerto, contacte al conductor por WhatsApp al +297 5614064.',
          'La oficina está en Hooiberg 26C, Santa Cruz, Aruba. El horario habitual de atención es de lunes a domingo, de 7:00 a. m. a 9:00 p. m. La recogida o devolución fuera de horario puede organizarse con anticipación.',
          'Si es posible, incluye fechas, número de pasajeros y maletas, lugar de recogida y datos del vuelo o alojamiento. Así el equipo local puede revisar disponibilidad y responder de forma útil y rápida.',
        ],
      },
      nl: {
        heading: 'Neem contact op met Next Gen op Aruba',
        paragraphs: [
          'Neem voor vragen over boekingen contact met ons op via WhatsApp op +297 7428545 of per e-mail via reservations@carsnextgen.com. Neem voor aankomst en ophalen op de luchthaven contact op met onze chauffeur via WhatsApp op +297 5614064.',
          'Het verhuurkantoor is gevestigd aan Hooiberg 26C, Santa Cruz, Aruba. De normale ondersteuningstijden zijn dagelijks van 07.00 tot 21.00 uur. Ophalen of inleveren buiten deze tijden is mogelijk wanneer dit vooraf is afgesproken.',
          'Vermeld waar mogelijk uw reisdatums, aantallen passagiers en bagage, ophaallocatie en vlucht- of verblijfsgegevens. Zo kan het lokale team de beschikbaarheid controleren en snel een bruikbaar antwoord geven.',
        ],
      },
    })
  }
  return `<section><h2>${byLocale(locale, { en: 'Car rental in Aruba', es: 'Alquiler de autos en Aruba', nl: 'Auto huren op Aruba' })}</h2><p>${escapeHtml(localeInfo[locale].siteDescription)}</p></section>`
}

function buildJsonLd(meta, canonicalUrl, settings = {}) {
  const locale = meta.locale || 'en'
  const phone = String(settings.phone || '+297 7428545').trim()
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
      telephone: phone,
      email: 'reservations@carsnextgen.com',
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
          name: byLocale(locale, {
            en: `${car.name.en} rental car`,
            es: `${car.name.es} de alquiler`,
            nl: `${car.name.nl} huurauto`,
          }),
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
      name: seoBusinessName,
      alternateName: logoBrandName,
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
        telephone: phone,
        email: 'reservations@carsnextgen.com',
        contactType: 'customer service',
        areaServed: 'AW',
        availableLanguage: ['English', 'Spanish', 'Dutch', 'Papiamento'],
      }],
    },
    {
      '@type': 'WebSite',
      '@id': `${canonicalOrigin}/#website`,
      name: seoBusinessName,
      alternateName: logoBrandName,
      url: canonicalOrigin,
      publisher: { '@id': `${canonicalOrigin}/#organization` },
      inLanguage: ['en-AW', 'es-AW', 'nl-AW'],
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
      name: byLocale(locale, { en: 'Car rental service in Aruba', es: 'Alquiler de autos en Aruba', nl: 'Autoverhuur op Aruba' }),
      serviceType: byLocale(locale, { en: 'Compact car, SUV, mini-van, and passenger van rentals', es: 'Alquiler de autos, SUV, minivanes y vans', nl: 'Verhuur van compacte auto’s, SUV’s, minivans en personenbussen' }),
      description,
      provider: { '@id': `${canonicalOrigin}/#localbusiness` },
      areaServed: { '@type': 'Country', name: 'Aruba' },
      availableChannel: {
        '@type': 'ServiceChannel',
        serviceUrl: originUrl(localizedPath('/booking', locale)),
        servicePhone: {
          '@type': 'ContactPoint',
          telephone: phone,
          contactType: 'reservations',
          availableLanguage: ['English', 'Spanish', 'Dutch'],
        },
      },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: byLocale(locale, { en: 'Next Gen rental fleet', es: 'Flota de alquiler de Next Gen', nl: 'Wagenpark van Next Gen' }),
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
      name: byLocale(locale, { en: 'Aruba Car Rentals from Next Gen', es: 'Autos de alquiler en Aruba de Next Gen', nl: 'Huurauto’s op Aruba van Next Gen' }),
      numberOfItems: Object.keys(carSeo).length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      itemListElement: Object.entries(carSeo).map(([id, car], index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Product',
          '@id': `${originUrl(localizedPath(carPath(id), locale))}#product`,
          url: originUrl(localizedPath(carPath(id), locale)),
          name: byLocale(locale, { en: `${car.name.en} rental in Aruba`, es: `Alquiler de ${car.name.es} en Aruba`, nl: `${car.name.nl} huren op Aruba` }),
          image: `${canonicalOrigin}${car.image}`,
          description: car.description[locale],
          brand: {
            '@type': 'Brand',
            name: seoBusinessName,
          },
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
      name: byLocale(locale, { en: `${car.name.en} rental in Aruba`, es: `Alquiler de ${car.name.es} en Aruba`, nl: `${car.name.nl} huren op Aruba` }),
      image: `${canonicalOrigin}${car.image}`,
      description: car.description[locale],
      brand: {
        '@type': 'Brand',
        name: seoBusinessName,
      },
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
          unitText: byLocale(locale, { en: 'day', es: 'día', nl: 'dag' }),
        },
      },
    })
  }

  if (meta.collectionSlug && carCollections[meta.collectionSlug]) {
    const item = carCollections[meta.collectionSlug]
    graph.push({
      '@type': 'Product',
      '@id': `${canonicalUrl}#product`,
      name: item.heading[locale],
      image: `${canonicalOrigin}${item.image}`,
      description: item.description[locale],
      brand: {
        '@type': 'Brand',
        name: seoBusinessName,
      },
      category: item.category[locale],
      vehicleSeatingCapacity: item.seats,
      numberOfDoors: item.doors,
      vehicleTransmission: byLocale(locale, { en: 'Automatic', es: 'Automático', nl: 'Automaat' }),
      offers: {
        '@type': 'Offer',
        '@id': `${canonicalUrl}#offer`,
        url: canonicalUrl,
        priceCurrency: 'USD',
        price: item.price,
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/UsedCondition',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: item.price,
          priceCurrency: 'USD',
          unitText: byLocale(locale, { en: 'day', es: 'día', nl: 'dag' }),
        },
      },
    })
  }

  if (meta.faq) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      inLanguage: language,
      mainEntity: (meta.faqItems || faqSchemaItems[locale]).map(([question, answer]) => ({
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
  const labels = byLocale(locale, {
    en: ['Seats', 'Doors', 'Transmission', 'Air conditioning', 'Similar models', 'Rental category'],
    es: ['Asientos', 'Puertas', 'Transmisión', 'Aire acondicionado', 'Modelos similares', 'Categoría de alquiler'],
    nl: ['Zitplaatsen', 'Deuren', 'Transmissie', 'Airconditioning', 'Vergelijkbare modellen', 'Huurautocategorie'],
  })
  const values = [
    car.seats,
    car.doors,
    car.transmission[locale],
    byLocale(locale, { en: 'Yes', es: 'Sí', nl: 'Ja' }),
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
