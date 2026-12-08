// Copy for the long-term / monthly car rental landing page.
// Shared by the React page (src/main.jsx) and the static SEO body and
// FAQ schema (src/seo.js), so crawlers and visitors read the same words.
//
// Business facts confirmed by the owner (2026-12-08):
// - Long-term means 3 months or more; shorter extended stays can still ask.
// - Renters pay month by month; the whole rental is not paid upfront.
// - Monthly prices are a personal quote from the team, not an automatic
//   discount in the online quote (product-invariance L01).
// Not confirmed, so not claimed: car swaps mid-rental, included maintenance,
// a specific monthly price or a specific deposit amount.

export const LONG_TERM_PAGE_PATH = '/long-term-car-rental-aruba'

export const longTermPageContent = {
  en: {
    eyebrow: 'Monthly rentals',
    heading: 'Long-term and monthly car rental in Aruba',
    intro: 'Staying in Aruba for three months or more? Rent a car by the month from a local, family-owned team. Tell us your dates and the car you need, and we send you a personal monthly quote. You pay month by month, not the whole rental upfront.',
    quoteLabel: 'Ask for a monthly quote',
    contactLabel: 'Send us your dates',
    whatsappMessage: 'Hi Next Gen! I’d like a quote for a long-term rental. Dates: ____ to ____. Vehicle: ____.',
    benefitsTitle: 'What you get with a monthly rental',
    benefits: [
      { key: 'monthly', title: 'Pay month by month', desc: 'No need to pay for the whole rental upfront. You pay each month as you go.' },
      { key: 'quote', title: 'A personal monthly price', desc: 'Our team prices your stay for your dates and car, instead of a standard daily rate.' },
      { key: 'mileage', title: 'Unlimited mileage', desc: 'Drive to work, the beach and across the island every day without counting kilometers.' },
      { key: 'roadside', title: '24-hour roadside assistance', desc: 'If something unexpected happens on the road, help is a message away.' },
      { key: 'liability', title: 'Third-Party Liability included', desc: 'Basic Third-Party Liability comes with every rental.' },
      { key: 'pickup', title: 'Airport, hotel or office pickup', desc: 'Start with our free airport shuttle, delivery to your hotel or Airbnb, or pickup at our office.' },
    ],
    whoTitle: 'Who rents with us long term',
    whoIntro: 'A monthly rental suits anyone who needs a reliable car in Aruba for a season, not just a vacation week.',
    who: [
      'Winter residents and snowbirds spending the season in Aruba',
      'Remote workers and digital nomads on a longer stay',
      'Professionals on a work contract or project in Aruba',
      'Families relocating to the island and settling in',
      'Visitors whose own car is being shipped, repaired or bought',
      'Long family visits and extended holidays',
    ],
    stepsTitle: 'How a long-term rental works',
    steps: [
      'Send us your start date, end date and the car you would like, on WhatsApp or through our contact form.',
      'Our team checks availability and replies with your personal monthly quote.',
      'Confirm, and choose airport shuttle pickup, hotel or Airbnb delivery, or pickup at our office in Santa Cruz.',
      'Drive, and pay month by month for as long as your rental runs.',
    ],
    shorterNote: 'Need a car for a few weeks or one or two months? Message us anyway. We are happy to look at shorter extended stays too.',
    fleetTitle: 'Choose the right car for a longer stay',
    fleetIntro: 'A compact car keeps fuel costs low for one or two people. An SUV or minivan gives families room for groceries, beach gear and visitors. Every category can be rented by the month.',
    perDay: 'day',
    faqTitle: 'Long-term rental questions',
    faq: [
      ['How long is a long-term rental?', 'We consider three months or more a long-term rental. Planning a shorter extended stay, such as a few weeks or one or two months? Message us and we will look at it with you.'],
      ['How do I get a monthly price?', 'Send us your dates and the car you would like on WhatsApp or through our contact form. Our team replies with a personal monthly quote. Monthly prices are not shown in the online booking form.'],
      ['Do I have to pay the whole rental upfront?', 'No. Long-term renters pay month by month.'],
      ['Is there a security deposit?', 'Yes. Like every rental, a security deposit is held on a credit card. Our team confirms the amount with your quote.'],
      ['What is included in a monthly rental?', 'Unlimited island mileage, Basic Third-Party Liability and 24-hour roadside assistance. Optional coverage to reduce your responsibility for damage to the car may be available at pickup.'],
      ['What do I need to rent a car for several months?', 'The primary driver must be at least 21 and have held a driver’s license for at least two years. Bring a valid license, matching ID or passport, and a credit card for the security deposit.'],
      ['Can I extend my rental?', 'Message us before your return date. We check availability for your car and update your quote.'],
      ['Can I pick up the car at the airport?', 'Yes. Our free airport shuttle meets you just outside arrivals. You can also choose delivery to your hotel or Airbnb, or pickup at our office.'],
    ],
    ctaTitle: 'Get your monthly quote',
    ctaText: 'Send your dates and preferred car. Our local team replies with a personal monthly price.',
  },
  es: {
    eyebrow: 'Alquiler mensual',
    heading: 'Alquiler de autos a largo plazo y por mes en Aruba',
    intro: '¿Te quedas en Aruba tres meses o más? Alquila un auto por mes con un equipo local y familiar. Indícanos tus fechas y el auto que necesitas, y te enviamos una cotización mensual personalizada. Pagas mes a mes, no todo el alquiler por adelantado.',
    quoteLabel: 'Pide una cotización mensual',
    contactLabel: 'Envíanos tus fechas',
    whatsappMessage: '¡Hola Next Gen! Quisiera una cotización para un alquiler a largo plazo. Fechas: ____ a ____. Vehículo: ____.',
    benefitsTitle: 'Lo que obtienes con un alquiler mensual',
    benefits: [
      { key: 'monthly', title: 'Paga mes a mes', desc: 'No necesitas pagar todo el alquiler por adelantado. Pagas cada mes.' },
      { key: 'quote', title: 'Un precio mensual personalizado', desc: 'Nuestro equipo cotiza tu estadía según tus fechas y el auto, en lugar de una tarifa diaria estándar.' },
      { key: 'mileage', title: 'Kilometraje ilimitado', desc: 'Ve al trabajo, a la playa y recorre la isla todos los días sin contar kilómetros.' },
      { key: 'roadside', title: 'Asistencia en carretera 24 horas', desc: 'Si algo inesperado ocurre en el camino, la ayuda está a un mensaje de distancia.' },
      { key: 'liability', title: 'Responsabilidad civil incluida', desc: 'La responsabilidad civil básica está incluida en cada alquiler.' },
      { key: 'pickup', title: 'Recogida en aeropuerto, hotel u oficina', desc: 'Empieza con nuestro traslado gratis desde el aeropuerto, la entrega en tu hotel o Airbnb, o la recogida en nuestra oficina.' },
    ],
    whoTitle: 'Quiénes alquilan con nosotros a largo plazo',
    whoIntro: 'Un alquiler mensual es ideal para quien necesita un auto confiable en Aruba durante una temporada, no solo una semana de vacaciones.',
    who: [
      'Residentes de invierno que pasan la temporada en Aruba',
      'Trabajadores remotos y nómadas digitales en estadías largas',
      'Profesionales con un contrato o proyecto de trabajo en Aruba',
      'Familias que se mudan a la isla y se están instalando',
      'Personas cuyo propio auto está en envío, reparación o compra',
      'Visitas familiares largas y vacaciones extendidas',
    ],
    stepsTitle: 'Cómo funciona un alquiler a largo plazo',
    steps: [
      'Envíanos tu fecha de inicio, fecha de fin y el auto que deseas, por WhatsApp o con nuestro formulario de contacto.',
      'Nuestro equipo revisa la disponibilidad y te responde con tu cotización mensual personalizada.',
      'Confirma y elige traslado desde el aeropuerto, entrega en tu hotel o Airbnb, o recogida en nuestra oficina en Santa Cruz.',
      'Conduce y paga mes a mes mientras dure tu alquiler.',
    ],
    shorterNote: '¿Necesitas un auto por unas semanas o uno o dos meses? Escríbenos igual. Con gusto revisamos también estadías más cortas.',
    fleetTitle: 'Elige el auto ideal para una estadía larga',
    fleetIntro: 'Un auto compacto mantiene bajo el gasto de combustible para una o dos personas. Una SUV o minivan da espacio a las familias para compras, equipo de playa y visitas. Todas las categorías se pueden alquilar por mes.',
    perDay: 'día',
    faqTitle: 'Preguntas sobre alquiler a largo plazo',
    faq: [
      ['¿Cuánto dura un alquiler a largo plazo?', 'Consideramos largo plazo un alquiler de tres meses o más. ¿Planeas una estadía más corta, como unas semanas o uno o dos meses? Escríbenos y lo revisamos contigo.'],
      ['¿Cómo obtengo un precio mensual?', 'Envíanos tus fechas y el auto que deseas por WhatsApp o con nuestro formulario de contacto. Nuestro equipo te responde con una cotización mensual personalizada. Los precios mensuales no aparecen en el formulario de reserva en línea.'],
      ['¿Debo pagar todo el alquiler por adelantado?', 'No. Quienes alquilan a largo plazo pagan mes a mes.'],
      ['¿Hay un depósito de garantía?', 'Sí. Como en todo alquiler, se retiene un depósito de garantía en una tarjeta de crédito. Nuestro equipo confirma el monto junto con tu cotización.'],
      ['¿Qué incluye un alquiler mensual?', 'Kilometraje ilimitado en la isla, responsabilidad civil básica y asistencia en carretera 24 horas. Al recoger el auto puede haber coberturas opcionales para reducir tu responsabilidad por daños al vehículo.'],
      ['¿Qué necesito para alquilar un auto por varios meses?', 'El conductor principal debe tener al menos 21 años y una licencia de conducir con al menos dos años de antigüedad. Trae una licencia válida, una identificación o pasaporte correspondiente y una tarjeta de crédito para el depósito.'],
      ['¿Puedo extender mi alquiler?', 'Escríbenos antes de tu fecha de devolución. Revisamos la disponibilidad de tu auto y actualizamos tu cotización.'],
      ['¿Puedo recoger el auto en el aeropuerto?', 'Sí. Nuestro traslado gratuito te recibe justo afuera de llegadas. También puedes elegir la entrega en tu hotel o Airbnb, o la recogida en nuestra oficina.'],
    ],
    ctaTitle: 'Recibe tu cotización mensual',
    ctaText: 'Envía tus fechas y el auto que prefieres. Nuestro equipo local te responde con un precio mensual personalizado.',
  },
  nl: {
    eyebrow: 'Maandhuur',
    heading: 'Auto lang huren of per maand huren op Aruba',
    intro: 'Verblijft u drie maanden of langer op Aruba? Huur een auto per maand bij een lokaal familiebedrijf. Laat ons uw datums en de gewenste auto weten, dan sturen wij u een persoonlijke maandofferte. U betaalt per maand, niet de hele huur vooraf.',
    quoteLabel: 'Vraag een maandofferte aan',
    contactLabel: 'Stuur ons uw datums',
    whatsappMessage: 'Hallo Next Gen! Ik wil graag een offerte voor langdurige huur. Datums: ____ tot ____. Voertuig: ____.',
    benefitsTitle: 'Wat u krijgt bij maandhuur',
    benefits: [
      { key: 'monthly', title: 'Per maand betalen', desc: 'U hoeft niet de hele huur vooraf te betalen. U betaalt elke maand.' },
      { key: 'quote', title: 'Een persoonlijke maandprijs', desc: 'Ons team berekent een prijs voor uw datums en auto, in plaats van een standaard dagtarief.' },
      { key: 'mileage', title: 'Onbeperkt kilometers', desc: 'Rij elke dag naar uw werk, het strand en over het hele eiland zonder kilometers te tellen.' },
      { key: 'roadside', title: '24-uurs pechhulp', desc: 'Gebeurt er onderweg iets onverwachts, dan is hulp één bericht verwijderd.' },
      { key: 'liability', title: 'WA-verzekering inbegrepen', desc: 'Een basis WA-verzekering is bij elke huur inbegrepen.' },
      { key: 'pickup', title: 'Ophalen op luchthaven, hotel of kantoor', desc: 'Begin met onze gratis luchthavenshuttle, bezorging bij uw hotel of Airbnb, of ophalen op ons kantoor.' },
    ],
    whoTitle: 'Wie er lang bij ons huurt',
    whoIntro: 'Maandhuur past bij iedereen die een seizoen lang een betrouwbare auto op Aruba nodig heeft, niet alleen voor een vakantieweek.',
    who: [
      'Overwinteraars die het seizoen op Aruba doorbrengen',
      'Remote workers en digital nomads met een langer verblijf',
      'Professionals met een werkcontract of project op Aruba',
      'Gezinnen die naar het eiland verhuizen en zich vestigen',
      'Mensen van wie de eigen auto wordt verscheept, gerepareerd of gekocht',
      'Lange familiebezoeken en verlengde vakanties',
    ],
    stepsTitle: 'Zo werkt langdurige huur',
    steps: [
      'Stuur ons uw begindatum, einddatum en gewenste auto via WhatsApp of ons contactformulier.',
      'Ons team controleert de beschikbaarheid en stuurt uw persoonlijke maandofferte.',
      'Bevestig en kies de luchthavenshuttle, bezorging bij uw hotel of Airbnb, of ophalen op ons kantoor in Santa Cruz.',
      'Rij weg en betaal per maand zolang uw huur loopt.',
    ],
    shorterNote: 'Heeft u een auto nodig voor een paar weken of één à twee maanden? Stuur ons toch een bericht. We kijken graag ook naar een korter verblijf.',
    fleetTitle: 'Kies de juiste auto voor een langer verblijf',
    fleetIntro: 'Een compacte auto houdt de brandstofkosten laag voor één of twee personen. Een SUV of minivan geeft gezinnen ruimte voor boodschappen, strandspullen en bezoek. Elke categorie is per maand te huren.',
    perDay: 'dag',
    faqTitle: 'Vragen over langdurige autohuur',
    faq: [
      ['Wat is langdurige huur?', 'Wij noemen een huur van drie maanden of langer langdurig. Plant u een korter verblijf, zoals een paar weken of één à twee maanden? Stuur ons een bericht, dan kijken we samen wat mogelijk is.'],
      ['Hoe krijg ik een maandprijs?', 'Stuur ons uw datums en gewenste auto via WhatsApp of ons contactformulier. Ons team antwoordt met een persoonlijke maandofferte. Maandprijzen staan niet in het online boekingsformulier.'],
      ['Moet ik de hele huur vooraf betalen?', 'Nee. Langdurige huurders betalen per maand.'],
      ['Is er een borg?', 'Ja. Zoals bij elke huur wordt een borg op een creditcard vastgehouden. Ons team bevestigt het bedrag samen met uw offerte.'],
      ['Wat is inbegrepen bij maandhuur?', 'Onbeperkt kilometers op het eiland, een basis WA-verzekering en 24-uurs pechhulp. Bij het ophalen kan een optionele dekking beschikbaar zijn om uw eigen risico voor schade aan de auto te verlagen.'],
      ['Wat heb ik nodig om een auto meerdere maanden te huren?', 'De hoofdbestuurder moet minimaal 21 jaar zijn en ten minste twee jaar een rijbewijs hebben. Neem een geldig rijbewijs, een bijpassend identiteitsbewijs of paspoort en een creditcard voor de borg mee.'],
      ['Kan ik mijn huur verlengen?', 'Stuur ons een bericht vóór uw inleverdatum. We controleren de beschikbaarheid van uw auto en passen uw offerte aan.'],
      ['Kan ik de auto op de luchthaven ophalen?', 'Ja. Onze gratis shuttle wacht u op net buiten de aankomsthal. U kunt ook kiezen voor bezorging bij uw hotel of Airbnb, of ophalen op ons kantoor.'],
    ],
    ctaTitle: 'Ontvang uw maandofferte',
    ctaText: 'Stuur uw datums en gewenste auto. Ons lokale team antwoordt met een persoonlijke maandprijs.',
  },
}

export function getLongTermPageContent(locale = 'en') {
  return longTermPageContent[locale] || longTermPageContent.en
}
