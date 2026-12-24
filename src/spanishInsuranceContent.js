// Spanish-only insurance page (/es/seguro).
// The owner asked 2026-12-11 for a whole insurance section for Spanish-speaking
// customers, on the Spanish site only. English and Dutch visitors keep the
// insurance part of the rental terms page; this route does not exist in /en or /nl.
//
// The owner's wording: third-party liability is "seguro a terceros" (never
// "responsabilidad civil"). Spanish copy uses tú.
//
// Every fact here comes from the published rental terms (src/main.jsx
// insuranceTerms / rentalTerms, product rules L02/L03): basic third-party
// cover included, possible US $250 deductible, optional CDW at pickup with
// US $1,500 (cars) / $3,000 (SUVs, vans, jeeps) responsibility (owner, 2026-12-13), the CDW exclusions, uncovered
// items, credit card coverage, police/Forensys reporting. CDW price US $25 per
// day confirmed by the owner 2026-12-24. Do not add repair prices.
// Owner, 2026-12-13: Spanish-speaking customers keep asking why the site only
// offers seguro a terceros and whether they can pick "better" insurance. The owner
// wants the page to say up front that no cover is "todo riesgo": even CDW has
// many exclusions (single-vehicle and parking-lot damage, among others) and
// most damage the team sees is minor and below the CDW amount, so customers pay it
// anyway. The page still says that without CDW a big loss is paid in full.
// Owner, 2026-12-24: Forensys numbers are 165 and +297 588 6000; at pickup the
// team photographs the car and emails the photos with the contract. The two
// examples (parking-lot bumper scrape, being rear-ended) were approved then.
// Shared by the React page (src/main.jsx) and the static SEO body (src/seo.js).

export const SPANISH_INSURANCE_PATH = '/seguro'
export const SPANISH_INSURANCE_LOCALE = 'es'

export const spanishInsuranceContent = {
  eyebrow: 'Seguro de tu auto',
  heading: 'Seguro para tu auto de alquiler en Aruba: qué incluye y qué no',
  intro: 'Muchos clientes nos preguntan si el auto viene “con seguro”. Sí: cada alquiler en Next Gen incluye seguro a terceros básico. Pero el seguro a terceros no es lo mismo que un seguro “todo riesgo”. Aquí te explicamos, en palabras claras, qué cubre, qué no cubre y qué opciones tienes antes de recoger el auto.',
  summaryTitle: 'En resumen',
  summary: [
    'El seguro a terceros básico está incluido en cada alquiler, sin costo extra.',
    'Cubre los daños o lesiones que causes a otras personas. No cubre el auto que alquilas.',
    'La cobertura opcional (CDW) se ofrece al recoger el auto, no en la web. Ni siquiera la CDW lo cubre todo.',
    'Ninguna cobertura vale si no informas el accidente a la policía o a Forensys.',
  ],
  tocTitle: 'En esta página',
  tapHint: 'Toca cada tema para ver los detalles.',
  sections: [
    {
      id: 'seguro-mejor',
      navLabel: '¿Puedo elegir un seguro mejor?',
      title: '¿Puedo elegir un seguro mejor?',
      warning: true,
      paragraphs: [
        'Al reservar en la web solo ves el seguro a terceros porque es el que viene incluido. La cobertura opcional por daños al auto (CDW) cuesta US $25 por día y se ofrece al recoger el auto, no en la web.',
        'Antes de decidir, debes saber algo importante: no existe un seguro “todo riesgo” que cubra cualquier cosa. Incluso con la CDW:',
      ],
      points: [
        ['Los daños pequeños los pagas igual.', 'Con la CDW pagas hasta US $1.500 en autos y US $3.000 en SUV, vans y jeeps. La mayoría de los daños que vemos son pequeños y cuestan menos que ese monto, así que los pagas con o sin CDW.'],
        ['Muchos casos no están cubiertos.', 'Accidentes de un solo vehículo, daños en estacionamientos, golpes con rocas, cristales, llantas y rines, la playa o la arena, entre otros. Abajo tienes la lista completa.'],
        ['Sin informe no hay cobertura.', 'Si no informas el accidente a la policía o a Forensys, la CDW no es válida.'],
      ],
      after: 'Por eso la mayoría de nuestros clientes reservan solo con el seguro a terceros incluido. Lo que sí hace la CDW es protegerte de un daño grande: sin ella, si el auto sufre un daño importante, pagas el costo total. Tú decides si la quieres; te la ofrecemos al recoger el auto.',
    },
    {
      id: 'ejemplos',
      navLabel: 'Dos ejemplos',
      title: 'Dos ejemplos para entenderlo mejor',
      examples: [
        ['Rozas el parachoques con un poste en el estacionamiento de un supermercado.', 'Es un accidente de un solo vehículo y además en un estacionamiento: ni el seguro a terceros ni la CDW lo cubren. Pagas la reparación, tengas o no la CDW.'],
        ['Otro auto te choca por detrás mientras manejas.', 'Quédate en el lugar, llama a Forensys (165 o +297 588 6000) para que hagan el informe y avísanos. Con ese informe se puede reclamar al seguro del otro conductor.'],
      ],
      note: 'Para tu tranquilidad: al recoger el auto le tomamos fotos y te las enviamos por email junto con tu contrato. Así queda claro cómo estaba el auto antes de tu alquiler.',
    },
    {
      id: 'seguro-a-terceros',
      navLabel: 'Seguro a terceros',
      title: 'Seguro a terceros: incluido en cada alquiler',
      paragraphs: [
        'Todos nuestros autos incluyen seguro a terceros básico. Está pensado para cubrir los daños o lesiones que causes a otras personas, a sus autos o a su propiedad, dentro de los límites de la póliza, la ley de Aruba y el contrato de alquiler que firmas.',
        'El seguro a terceros básico puede tener un deducible de US $250.',
        'El seguro a terceros no cubre los daños al auto que alquilas. Si el auto sufre un daño y no aceptaste la CDW, tú respondes por el costo total de la pérdida.',
      ],
    },
    {
      id: 'cobertura-opcional',
      navLabel: 'Cobertura opcional (CDW)',
      title: 'Cobertura opcional por daños al auto (CDW)',
      paragraphs: [
        'Al recoger el auto puede estar disponible una exención opcional de daños por colisión (CDW, por sus siglas en inglés). Cuesta US $25 por día. Si la aceptas, lo máximo que pagas por daños al auto alquilado es:',
      ],
      table: [
        ['Autos', 'US $1.500'],
        ['SUV, vans, jeeps y vehículos especiales (si se ofrecen)', 'US $3.000'],
      ],
      tableHeading: ['Tipo de vehículo', 'Lo máximo que pagas con CDW'],
      note: 'La CDW no es una cobertura ilimitada y solo es válida si el accidente se informa a la policía o a Forensys.',
    },
    {
      id: 'que-no-cubre',
      navLabel: 'Lo que no se cubre',
      title: 'Lo que no cubre ninguna cobertura',
      paragraphs: [
        'Ni el seguro a terceros ni la CDW cubren estos casos. Si ocurren, el costo es tuyo:',
      ],
      excluded: [
        'Accidentes de un solo vehículo (por ejemplo, chocar contra un poste o una pared)',
        'Conducir bajo los efectos del alcohol o de drogas',
        'Exceso de velocidad o conducción imprudente',
        'Golpes con rocas o piedras',
        'Daños en estacionamientos',
        'Conducir fuera de carretera, en la playa o en la arena',
        'Cristales, llantas y rines',
        'Daños en el interior del auto, llaves perdidas y pertenencias personales',
        'Accesorios opcionales y daños por agua',
        'Daños por negligencia grave',
        'Daños a terceros por encima de los límites de la póliza',
      ],
    },
    {
      id: 'si-tienes-un-accidente',
      navLabel: 'Si tienes un accidente',
      title: '¿Qué hago si tengo un accidente?',
      paragraphs: [
        'Forensys es el servicio de Aruba que va al lugar del accidente y hace el informe que piden los seguros. Sin ese informe, ni el seguro a terceros ni la CDW son válidos.',
      ],
      steps: [
        'Quédate en el lugar.',
        'Llama a Forensys al 165 o al +297 588 6000 y espera a que hagan el informe.',
        'Avísanos de inmediato por WhatsApp o por teléfono.',
      ],
      forensys: true,
    },
    {
      id: 'si-no-fue-tu-culpa',
      navLabel: 'Si no fue tu culpa',
      title: 'Si alguien te choca y no fue tu culpa',
      paragraphs: [
        'Si el auto sufre daños en un choque que no fue culpa tuya, la responsabilidad depende del seguro del otro conductor. Si esa persona no tiene seguro o no se le puede responsabilizar, puedes tener que pagar los daños del auto o el deducible de la cobertura que elegiste.',
        'Por eso es tan importante quedarte en el lugar y pedir el informe de la policía o de Forensys.',
      ],
    },
    {
      id: 'tarjeta-de-credito',
      navLabel: 'Tu tarjeta de crédito',
      title: '¿Tu tarjeta de crédito cubre el auto?',
      paragraphs: [
        'Algunas tarjetas de crédito o seguros de viaje cubren daños al auto alquilado en Aruba, pero normalmente no sustituyen el seguro a terceros local.',
        'Si piensas usar esa cobertura, trae un comprobante escrito de tu tarjeta o aseguradora. Ten en cuenta que los daños pueden cobrarse primero y luego tú pides el reembolso a tu tarjeta o aseguradora.',
      ],
    },
    {
      id: 'para-que-valga',
      navLabel: 'Para que tu cobertura valga',
      title: 'Para que tu cobertura sea válida',
      paragraphs: [
        'El seguro y la CDW solo valen si el auto se usa según la ley y el contrato de alquiler. Sigue estas reglas:',
      ],
      tips: [
        'Solo maneja el auto quien aparece en el contrato. Si conduce otra persona, el seguro puede quedar sin validez.',
        'Maneja solo por carreteras pavimentadas. No se permite la playa, la arena, fuera de carretera ni el Parque Nacional Arikok.',
        'No manejes bajo los efectos del alcohol o de drogas.',
        'Ante cualquier accidente, daño, robo o vandalismo, avísanos de inmediato.',
        'Si hay un choque, quédate en el lugar y llama a Forensys (165 o +297 588 6000) para el informe.',
      ],
    },
  ],
  faqTitle: 'Preguntas frecuentes sobre el seguro',
  faqNavLabel: 'Preguntas frecuentes',
  forensysPhones: [['165', '165'], ['+297 588 6000', '+2975886000']],
  forensysCallLabel: 'Llamar a Forensys',
  notifyUsLabel: 'Avísanos por WhatsApp',
  faq: [
    ['¿Por qué la web solo me ofrece seguro a terceros?', 'Porque es el seguro que viene incluido en cada alquiler, y la mayoría de nuestros clientes no necesitan más. La cobertura opcional por daños al auto (CDW) cuesta US $25 por día y no se elige en la web: te la ofrecemos al recoger el auto.'],
    ['¿El seguro está incluido en el precio?', 'Sí. El seguro a terceros básico está incluido en cada alquiler. La cobertura opcional por daños al auto (CDW) es aparte, cuesta US $25 por día y se ofrece al recoger el auto.'],
    ['¿El seguro a terceros cubre el auto que alquilo?', 'No. Cubre los daños o lesiones que causes a otras personas. Los daños al auto alquilado no están cubiertos, salvo que aceptes la CDW, y aun así pagas hasta el monto máximo de tu tipo de vehículo.'],
    ['¿Cuánto pago si choco con la CDW?', 'Con la CDW, lo máximo que pagas por daños al auto es US $1.500 en autos y US $3.000 en SUV, vans, jeeps o vehículos especiales, si el accidente se informó a la policía o a Forensys y no es uno de los casos excluidos.'],
    ['¿Puedo usar el seguro de mi tarjeta de crédito?', 'Algunas tarjetas cubren daños al auto alquilado, pero normalmente no sustituyen el seguro a terceros local. Trae un comprobante escrito y ten en cuenta que los daños pueden cobrarse primero mientras pides el reembolso.'],
    ['¿Qué hago si tengo un accidente?', 'Quédate en el lugar, llama a Forensys al 165 o al +297 588 6000 para el informe y avísanos de inmediato. Sin ese informe, ni el seguro ni la CDW son válidos.'],
  ],
  finalNote: 'Esta página resume nuestros términos para que sean fáciles de entender. El contrato de alquiler firmado, la cobertura que elijas, el tipo de vehículo y los documentos de recogida son los que establecen las condiciones finales.',
  termsLinkLabel: 'Ver todos los términos de alquiler',
  ctaTitle: '¿Tienes dudas sobre el seguro?',
  ctaText: 'Escríbenos por WhatsApp antes de reservar y te lo explicamos.',
  whatsappMessage: '¡Hola Next Gen! Tengo una pregunta sobre el seguro del auto.',
  bookLabel: 'Reservar ahora',
  // Short link block shown on other Spanish pages (FAQ, rental terms).
  teaserTitle: '¿Qué cubre el seguro?',
  teaserText: 'Te explicamos en español qué incluye el seguro a terceros, qué no cubre y cómo funciona la cobertura opcional.',
  teaserLink: 'Leer la guía del seguro',
  footerLabel: 'Seguro del auto',
}

export function isSpanishOnlyPath(basePath) {
  return basePath === SPANISH_INSURANCE_PATH
}
