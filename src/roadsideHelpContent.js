// Copy for the "Roadside service / Accidents" help page and its footer link.
// Shared by the React page (src/main.jsx) and the static SEO body (src/seo.js).
//
// The flat tire text and road service buttons come from the driving guide
// (src/drivingGuideContent.js) and the Forensys numbers from the Spanish
// insurance guide (src/spanishInsuranceContent.js), so a number changes in one place.
// Accident steps follow the rental terms ("Accidents and incidents") and the
// owner-approved steps on /es/seguro.
// 911 = ambulance and fire in Aruba (GOV.UK and travel.gc.ca, checked 2026-12-24).
import { getDrivingGuideContent } from './drivingGuideContent.js'
import { spanishInsuranceContent } from './spanishInsuranceContent.js'

export const ROADSIDE_HELP_PATH = '/roadside-help'
export const EMERGENCY_PHONE = '911'
export const FORENSYS_PHONES = spanishInsuranceContent.forensysPhones

const roadsideHelpContent = {
  en: {
    footerLabel: 'Roadside service / Accidents',
    footerHint: 'Who to call and what to do',
    heading: 'Roadside service and accidents',
    intro: 'Car trouble or an accident in Aruba? Here is who to call and what to do.',
    emergencyText: 'Is anyone hurt? Call an ambulance first.',
    emergencyLabel: 'Call',
    roadside: {
      title: 'Roadside service',
      lead: 'For a flat tire, a dead battery or keys locked in the car.',
    },
    accident: {
      title: 'Accident',
      lead: 'Forensys is the Aruba service that comes to the accident and writes the report insurance asks for.',
      steps: [
        'Stay where the accident happened.',
        'Call Forensys at 165 or +297 588 6000 and wait for them to make the report.',
        'Tell us right away by WhatsApp or phone.',
      ],
      note: 'Do not leave without the report. Without it, neither the included third-party liability nor the optional CDW is valid.',
      forensysLabel: 'Call Forensys',
    },
    contact: {
      title: 'Anything else? Contact us',
      text: 'Always tell us right away about an accident, any damage, theft, vandalism or a warning light.',
    },
  },
  es: {
    footerLabel: 'Asistencia en carretera / Accidentes',
    footerHint: 'A quién llamar y qué hacer',
    heading: 'Asistencia en carretera y accidentes',
    intro: '¿Problemas con el auto o un accidente en Aruba? Aquí tienes a quién llamar y qué hacer.',
    emergencyText: '¿Hay alguien herido? Llama primero a una ambulancia.',
    emergencyLabel: 'Llamar al',
    roadside: {
      title: 'Asistencia en carretera',
      lead: 'Para una llanta pinchada, una batería descargada o llaves dentro del auto.',
    },
    accident: {
      title: 'Accidente',
      lead: 'Forensys es el servicio de Aruba que va al lugar del accidente y hace el informe que piden los seguros.',
      steps: [
        'Quédate en el lugar del accidente.',
        'Llama a Forensys al 165 o al +297 588 6000 y espera a que hagan el informe.',
        'Avísanos de inmediato por WhatsApp o por teléfono.',
      ],
      note: 'No te vayas sin el informe. Sin ese informe, ni el seguro a terceros incluido ni la CDW opcional son válidos.',
      forensysLabel: 'Llamar a Forensys',
    },
    contact: {
      title: '¿Otra cosa? Contáctanos',
      text: 'Avísanos siempre de inmediato si hay un accidente, daños, robo, vandalismo o una luz de advertencia.',
    },
  },
  nl: {
    footerLabel: 'Pechhulp / Ongevallen',
    footerHint: 'Wie u belt en wat u doet',
    heading: 'Pechhulp en ongevallen',
    intro: 'Autopech of een ongeval op Aruba? Hier ziet u wie u belt en wat u doet.',
    emergencyText: 'Is er iemand gewond? Bel eerst een ambulance.',
    emergencyLabel: 'Bel',
    roadside: {
      title: 'Pechhulp',
      lead: 'Voor een lekke band, een lege accu of sleutels in de auto.',
    },
    accident: {
      title: 'Ongeval',
      lead: 'Forensys is de dienst op Aruba die naar het ongeval komt en het rapport maakt waar verzekeraars om vragen.',
      steps: [
        'Blijf op de plek van het ongeval.',
        'Bel Forensys op 165 of +297 588 6000 en wacht tot zij het rapport hebben gemaakt.',
        'Laat het ons direct weten via WhatsApp of telefoon.',
      ],
      note: 'Vertrek niet zonder het rapport. Zonder rapport zijn de inbegrepen WA-verzekering en de optionele CDW niet geldig.',
      forensysLabel: 'Bel Forensys',
    },
    contact: {
      title: 'Iets anders? Neem contact op',
      text: 'Laat het ons altijd direct weten bij een ongeval, schade, diefstal, vandalisme of een waarschuwingslampje.',
    },
  },
}

export function getRoadsideHelpContent(locale = 'en') {
  const key = roadsideHelpContent[locale] ? locale : 'en'
  const flatTire = getDrivingGuideContent(key).sections.find((section) => section.help).help
  return { ...roadsideHelpContent[key], flatTire }
}
