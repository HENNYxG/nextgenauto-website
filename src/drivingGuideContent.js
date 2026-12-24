// Copy for the "Driving in Aruba" guide.
// Shared by the React page (src/main.jsx) and the static SEO body and
// FAQ schema (src/seo.js), so crawlers and visitors read the same words.
//
// Sources checked 2026-12-08:
// - aruba.com (Aruba Tourism Authority), "Driving in Aruba": cars on the
//   roundabout have right of way; speeds in km/h; most gas stations are
//   full service; fuel prices are set by the government.
// - Aruba Today, "Basic driving rules on Aruba": entering traffic yields to
//   traffic already on the roundabout; look left; painted lane arrows guide
//   the bigger roundabouts (airport, Las Americas).
// Speed-limit numbers differ between sources, so the guide says to follow
// the posted signs instead of quoting defaults.
// Owner confirmed 2026-12-09: the Arikok ban covers every rental, Jeep Wrangler included.
// Owner (Mina) asked for: roundabouts, potholes, hidden speed bumps, careful
// driving to avoid flat tires, and that rentals may not enter Arikok.
// Product rules L02/L03: public paved roads only; no sand, beach or off-road.
// Roadside help (24/7, included: flat tire, dead battery, keys locked in)
// confirmed by the owner 2026-12-09.
// Flat tire help: Mina approved 2026-12-11 that renters call the road service
// partner (+297 737 7773, Nagico tow truck; Mina sent it 2026-12-11) themselves, then get the flat fixed at a tire shop
// (about $10-15) and bring the receipt and repaired tire back.
export const ROAD_SERVICE_PHONE = '+297 737 7773'

export const DRIVING_GUIDE_PATH = '/driving-in-aruba'

export const drivingGuideContent = {
  en: {
    eyebrow: 'Aruba driving guide',
    heading: 'Driving in Aruba: roundabouts, speed bumps and local tips',
    intro: 'Driving is the easiest way to see Aruba, and the island is small enough to cross in under an hour. A few local habits are worth knowing before you set off: lots of roundabouts, speed bumps that are easy to miss, and roads where the rental car is not allowed. Here is what our team tells every customer at pickup.',
    tocTitle: 'In this guide',
    sections: [
      {
        id: 'roundabouts',
        title: 'Roundabouts: the car already on it goes first',
        paragraphs: [
          'Aruba drives on the right, and instead of traffic lights most main roads meet at roundabouts. The rule is simple: cars already on the roundabout have right of way. Slow down as you arrive, look to your left, and only enter when there is a gap.',
        ],
        diagram: {
          title: 'How to drive a two-lane roundabout',
          alt: 'Two-lane roundabout seen from above. You arrive from the bottom. Cars already on the roundabout come from your left and go first. Take the right lane to turn right or go straight, and the left lane to turn left.',
          firstLabel: ['This car', 'goes first'],
          youLabel: ['You arrive', 'here'],
          yield: 'Look left and wait for the cars already on the roundabout. Then go when there is a gap.',
          exits: [
            ['Turn right:', 'use the right lane, take the 1st exit.'],
            ['Go straight:', 'use the right lane, take the 2nd exit.'],
            ['Turn left:', 'use the left lane, take the 3rd exit.'],
          ],
          note: 'This is a typical roundabout. Some are different, so always follow the arrows painted on the road.',
        },
        tips: [
          'Choose your lane before you enter. The bigger roundabouts, like the ones by the airport and at Las Americas, have painted arrows on the road showing which lane goes to which exit.',
          'Count the exits from your right: the first exit is on your right, the second is straight ahead.',
          'Use your right turn signal just before your exit so the cars waiting to enter know you are leaving.',
          'Missed your exit? Just go around again. Never stop or reverse on a roundabout.',
        ],
      },
      {
        id: 'speed-bumps',
        title: 'Speed bumps and potholes: slow down, look ahead',
        paragraphs: [
          'Speed bumps are everywhere in Aruba: in neighborhoods, near schools, by shops and on smaller roads. Many are painted and signposted, but some are not, and they are hard to see in the afternoon sun or at night. Potholes also appear, especially after rain.',
        ],
        tips: [
          'Drive slower than you think you need to on smaller roads and in neighborhoods.',
          'Watch the car in front: if it suddenly brakes, there is often a bump or a hole ahead.',
          'Go over speed bumps slowly and straight. Hitting one fast can damage tires, wheels and the underside of the car.',
          'Keep a safe distance so you have time to see the road surface.',
          'Speeds are in kilometers per hour. Follow the posted signs; limits are lower in town and near schools.',
        ],
      },
      {
        id: 'flat-tires',
        title: 'Avoiding flat tires',
        paragraphs: [
          'Most flat tires we see come from potholes, curbs and driving off the paved road. A few habits keep you rolling:',
        ],
        tips: [
          'Stay on paved roads. Gravel, dirt tracks and sand are hard on tires, and they are not allowed with our rental cars.',
          'Do not pull onto rough shoulders or unpaved parking areas when a paved spot is nearby.',
          'Take potholes and speed bumps slowly, and do not scrape curbs when parking.',
          'If the car pulls to one side or a tire looks low, stop somewhere safe and message us.',
        ],
        help: {
          title: 'Flat tire? Help is one call away.',
          paragraphs: [
            'Pull over somewhere safe and call our 24/7 road service partner at +297 737 7773. They come to you, day or night, and put on your spare tire so you can keep driving. This is usually the fastest way to get back on the road.',
            'Once the spare is on, any tire shop on the island can fix the flat in a few minutes for about $10–15. Keep the receipt and bring the repaired tire back with the car.',
          ],
          roadServiceLabel: 'Call road service',
          roadServiceWhatsappLabel: 'WhatsApp road service',
          otherHelp: 'For anything other than a flat, a dead battery or keys locked in, call or WhatsApp us.',
        },
      },
      {
        id: 'arikok',
        title: 'Arikok National Park: not with your rental car',
        paragraphs: [
          'Arikok National Park covers a large part of the island, and many of its roads are unpaved and rough. Next Gen rental cars, including the Jeep Wrangler, are not allowed in Arikok National Park. Our rental terms allow driving on public paved roads only, so no sand, beach or off-road driving anywhere on the island.',
          'Want to see the park, the Natural Pool or the caves? Book a guided jeep or UTV tour with a local tour company and leave your rental car at your hotel. You will enjoy the views much more without worrying about the car.',
        ],
        warning: true,
      },
      {
        id: 'more-tips',
        title: 'More local tips',
        tips: [
          'Gas: at most stations an attendant fills the tank for you. At self-service stations you pay first, then pump. Fuel prices are set by the government, so they are the same everywhere.',
          'Animals: watch for goats and donkeys crossing the road, especially on quieter roads.',
          'Seat belts on for everyone, and keep your phone down while driving.',
          'Never leave valuables visible in the car, even for a few minutes at the beach.',
          'Keep our WhatsApp number saved before you set off, so help is one message away.',
        ],
      },
    ],
    faqTitle: 'Driving in Aruba: common questions',
    faq: [
      ['Which side of the road do you drive on in Aruba?', 'On the right, the same as in the United States and most of Europe. Speed limits and distances are in kilometers.'],
      ['Who has right of way on a roundabout in Aruba?', 'Cars already on the roundabout. Slow down, look to your left and enter only when there is a gap. On the bigger roundabouts, follow the painted lane arrows to your exit.'],
      ['Are there a lot of speed bumps in Aruba?', 'Yes. They are common in neighborhoods, near schools and on smaller roads, and some are not painted or signposted. Drive slowly and watch the road ahead.'],
      ['Can I drive my rental car into Arikok National Park?', 'No. Next Gen rental cars, including the Jeep Wrangler, are not allowed in Arikok National Park. Our cars may only be driven on public paved roads. To see the park, book a guided jeep or UTV tour.'],
      ['What should I do if I get a flat tire?', 'Pull over somewhere safe and call our 24/7 road service partner at +297 737 7773. They come to you and put on your spare tire. Afterwards, any tire shop on the island can fix the flat for about $10–15. Keep the receipt and bring the repaired tire back with the car.'],
      ['Do I pump my own gas in Aruba?', 'Usually not. At most gas stations an attendant fills the tank. At self-service stations you pay first and then pump.'],
    ],
    ctaTitle: 'Ready to explore Aruba?',
    ctaText: 'Book a clean, reliable car with free airport shuttle pickup and 24/7 roadside help included.',
    bookLabel: 'Book your car',
    whatsappLabel: 'Ask us anything',
  },
  es: {
    eyebrow: 'Guía para conducir en Aruba',
    heading: 'Conducir en Aruba: rotondas, reductores de velocidad y consejos locales',
    intro: 'Conducir es la forma más fácil de conocer Aruba, y la isla es tan pequeña que se cruza en menos de una hora. Antes de salir conviene conocer algunas costumbres locales: muchas rotondas, reductores de velocidad difíciles de ver y caminos donde el auto de alquiler no está permitido. Esto es lo que nuestro equipo le explica a cada cliente al recoger el auto.',
    tocTitle: 'En esta guía',
    sections: [
      {
        id: 'roundabouts',
        title: 'Rotondas: primero pasa quien ya está dentro',
        paragraphs: [
          'En Aruba se conduce por la derecha, y en lugar de semáforos la mayoría de las vías principales se unen en rotondas. La regla es simple: los autos que ya están en la rotonda tienen la preferencia. Reduce la velocidad al llegar, mira a tu izquierda y entra solo cuando haya espacio.',
        ],
        diagram: {
          title: 'Cómo pasar una rotonda de dos carriles',
          alt: 'Rotonda de dos carriles vista desde arriba. Tú llegas desde abajo. Los autos que ya están en la rotonda vienen por tu izquierda y pasan primero. Usa el carril derecho para girar a la derecha o seguir recto, y el carril izquierdo para girar a la izquierda.',
          firstLabel: ['Este auto', 'pasa primero'],
          youLabel: ['Tú llegas', 'aquí'],
          yield: 'Mira a la izquierda y espera a los autos que ya están en la rotonda. Entra cuando haya espacio.',
          exits: [
            ['A la derecha:', 'usa el carril derecho y toma la 1.ª salida.'],
            ['Recto:', 'usa el carril derecho y toma la 2.ª salida.'],
            ['A la izquierda:', 'usa el carril izquierdo y toma la 3.ª salida.'],
          ],
          note: 'Esta es una rotonda típica. Algunas son diferentes, así que sigue siempre las flechas pintadas en el pavimento.',
        },
        tips: [
          'Elige tu carril antes de entrar. Las rotondas más grandes, como las del aeropuerto y Las Americas, tienen flechas pintadas en el pavimento que indican qué carril va a cada salida.',
          'Cuenta las salidas desde tu derecha: la primera salida está a tu derecha y la segunda sigue recto.',
          'Pon la direccional derecha justo antes de tu salida para que los autos que esperan sepan que sales.',
          '¿Te pasaste la salida? Da otra vuelta. Nunca te detengas ni retrocedas en una rotonda.',
        ],
      },
      {
        id: 'speed-bumps',
        title: 'Reductores de velocidad y baches: despacio y atento',
        paragraphs: [
          'En Aruba hay reductores de velocidad por todas partes: en los barrios, cerca de las escuelas, frente a comercios y en las calles pequeñas. Muchos están pintados y señalizados, pero otros no, y son difíciles de ver con el sol de la tarde o de noche. También aparecen baches, sobre todo después de la lluvia.',
        ],
        tips: [
          'Conduce más despacio de lo que crees necesario en calles pequeñas y barrios.',
          'Observa el auto de adelante: si frena de golpe, suele haber un reductor o un bache.',
          'Pasa los reductores despacio y en línea recta. Pasarlos rápido puede dañar llantas, rines y la parte de abajo del auto.',
          'Mantén una distancia segura para poder ver el estado del camino.',
          'Las velocidades se indican en kilómetros por hora. Respeta las señales; los límites son más bajos en la ciudad y cerca de las escuelas.',
        ],
      },
      {
        id: 'flat-tires',
        title: 'Cómo evitar una llanta pinchada',
        paragraphs: [
          'La mayoría de las llantas pinchadas que vemos vienen de baches, bordillos y de salir del pavimento. Algunos hábitos ayudan:',
        ],
        tips: [
          'Quédate en caminos pavimentados. La grava, los caminos de tierra y la arena dañan las llantas y no están permitidos con nuestros autos.',
          'No te estaciones en orillas irregulares o terrenos sin pavimentar si hay un lugar pavimentado cerca.',
          'Pasa baches y reductores despacio, y no roces los bordillos al estacionar.',
          'Si el auto se va hacia un lado o una llanta se ve baja, detente en un lugar seguro y escríbenos.',
        ],
        help: {
          title: '¿Llanta pinchada? La ayuda está a una llamada.',
          paragraphs: [
            'Detente en un lugar seguro y llama a nuestro servicio de asistencia en carretera 24/7 al +297 737 7773. Van a donde estés, de día o de noche, y te ponen la llanta de repuesto para que sigas tu camino. Normalmente es la forma más rápida de volver a la carretera.',
            'Con la llanta de repuesto puesta, cualquier taller de llantas de la isla puede reparar la pinchada en pocos minutos por unos $10–15. Guarda el recibo y devuelve la llanta reparada junto con el auto.',
          ],
          roadServiceLabel: 'Llamar a asistencia',
          roadServiceWhatsappLabel: 'WhatsApp a asistencia',
          otherHelp: 'Para cualquier otra cosa que no sea una llanta pinchada, una batería descargada o llaves dentro del auto, llámanos o escríbenos por WhatsApp.',
        },
      },
      {
        id: 'arikok',
        title: 'Parque Nacional Arikok: no con tu auto de alquiler',
        paragraphs: [
          'El Parque Nacional Arikok cubre gran parte de la isla y muchos de sus caminos son de tierra y en mal estado. Los autos de alquiler de Next Gen, incluido el Jeep Wrangler, no están permitidos en el Parque Nacional Arikok. Nuestros términos permiten conducir solo en vías públicas pavimentadas, así que nada de arena, playa ni caminos fuera del pavimento en ninguna parte de la isla.',
          '¿Quieres conocer el parque, la Piscina Natural o las cuevas? Reserva un tour guiado en jeep o UTV con una empresa local y deja tu auto en el hotel. Disfrutarás mucho más del paisaje sin preocuparte por el auto.',
        ],
        warning: true,
      },
      {
        id: 'more-tips',
        title: 'Más consejos locales',
        tips: [
          'Gasolina: en la mayoría de las estaciones un empleado llena el tanque por ti. En las de autoservicio pagas primero y luego cargas. Los precios los fija el gobierno, así que son iguales en todas partes.',
          'Animales: atento a cabras y burros que cruzan la carretera, sobre todo en caminos tranquilos.',
          'Cinturón de seguridad para todos, y nada de teléfono mientras conduces.',
          'Nunca dejes objetos de valor a la vista en el auto, ni siquiera unos minutos en la playa.',
          'Guarda nuestro número de WhatsApp antes de salir para tener ayuda a un mensaje de distancia.',
        ],
      },
    ],
    faqTitle: 'Conducir en Aruba: preguntas frecuentes',
    faq: [
      ['¿Por qué lado se conduce en Aruba?', 'Por la derecha, como en Estados Unidos y la mayor parte de Europa y Latinoamérica. Las velocidades y distancias están en kilómetros.'],
      ['¿Quién tiene preferencia en una rotonda en Aruba?', 'Los autos que ya están en la rotonda. Reduce la velocidad, mira a tu izquierda y entra solo cuando haya espacio. En las rotondas grandes, sigue las flechas pintadas hacia tu salida.'],
      ['¿Hay muchos reductores de velocidad en Aruba?', 'Sí. Son comunes en barrios, cerca de escuelas y en calles pequeñas, y algunos no están pintados ni señalizados. Conduce despacio y mira el camino.'],
      ['¿Puedo entrar al Parque Nacional Arikok con mi auto de alquiler?', 'No. Los autos de alquiler de Next Gen, incluido el Jeep Wrangler, no están permitidos en el Parque Nacional Arikok. Nuestros autos solo pueden circular por vías públicas pavimentadas. Para conocer el parque, reserva un tour guiado en jeep o UTV.'],
      ['¿Qué hago si se me pincha una llanta?', 'Detente en un lugar seguro y llama a nuestro servicio de asistencia en carretera 24/7 al +297 737 7773. Van a donde estés y te ponen la llanta de repuesto. Después, cualquier taller de llantas de la isla puede repararla por unos $10–15. Guarda el recibo y devuelve la llanta reparada junto con el auto.'],
      ['¿Tengo que cargar la gasolina yo mismo en Aruba?', 'Normalmente no. En la mayoría de las estaciones un empleado llena el tanque. En las de autoservicio pagas primero y luego cargas.'],
    ],
    ctaTitle: '¿Listo para recorrer Aruba?',
    ctaText: 'Reserva un auto limpio y confiable con traslado gratis desde el aeropuerto y asistencia en carretera 24/7 incluida.',
    bookLabel: 'Reserva tu auto',
    whatsappLabel: 'Pregúntanos lo que quieras',
  },
  nl: {
    eyebrow: 'Rijden op Aruba',
    heading: 'Autorijden op Aruba: rotondes, verkeersdrempels en lokale tips',
    intro: 'Met de auto ziet u het meest van Aruba, en het eiland is zo klein dat u het in minder dan een uur doorkruist. Een paar lokale gewoonten zijn handig om te weten: veel rotondes, verkeersdrempels die u makkelijk mist en wegen waar de huurauto niet mag komen. Dit vertelt ons team elke klant bij het ophalen.',
    tocTitle: 'In deze gids',
    sections: [
      {
        id: 'roundabouts',
        title: 'Rotondes: wie erop rijdt, gaat voor',
        paragraphs: [
          'Op Aruba rijdt u rechts, en in plaats van verkeerslichten komen de meeste hoofdwegen samen op rotondes. De regel is eenvoudig: auto’s die al op de rotonde rijden, hebben voorrang. Rem af als u aankomt, kijk naar links en rij pas op als er ruimte is.',
        ],
        diagram: {
          title: 'Zo rijdt u over een rotonde met twee rijstroken',
          alt: 'Rotonde met twee rijstroken van bovenaf gezien. U komt van onderen aan. Auto’s die al op de rotonde rijden, komen van links en gaan voor. Neem de rechterstrook om rechtsaf of rechtdoor te gaan en de linkerstrook om linksaf te gaan.',
          firstLabel: ['Deze auto', 'gaat voor'],
          youLabel: ['U komt', 'hier aan'],
          yield: 'Kijk naar links en wacht op de auto’s die al op de rotonde rijden. Rij pas op als er ruimte is.',
          exits: [
            ['Rechtsaf:', 'neem de rechterstrook en de 1e afslag.'],
            ['Rechtdoor:', 'neem de rechterstrook en de 2e afslag.'],
            ['Linksaf:', 'neem de linkerstrook en de 3e afslag.'],
          ],
          note: 'Dit is een gewone rotonde. Sommige zijn anders, dus volg altijd de pijlen op het wegdek.',
        },
        tips: [
          'Kies uw rijstrook vóór u de rotonde oprijdt. De grotere rotondes, zoals bij de luchthaven en bij Las Americas, hebben pijlen op het wegdek die aangeven welke strook naar welke afslag gaat.',
          'Tel de afslagen vanaf rechts: de eerste afslag is rechts, de tweede is rechtdoor.',
          'Zet uw richtingaanwijzer naar rechts vlak voor uw afslag, zodat wachtende auto’s weten dat u eraf gaat.',
          'Afslag gemist? Rij gewoon nog een rondje. Stop of rij nooit achteruit op een rotonde.',
        ],
      },
      {
        id: 'speed-bumps',
        title: 'Verkeersdrempels en gaten in de weg: rustig aan',
        paragraphs: [
          'Op Aruba liggen overal verkeersdrempels: in woonwijken, bij scholen, bij winkels en op kleinere wegen. Veel zijn geverfd en aangegeven, maar sommige niet, en die ziet u slecht in de middagzon of in het donker. Ook gaten in de weg komen voor, vooral na regen.',
        ],
        tips: [
          'Rij op kleinere wegen en in woonwijken langzamer dan u denkt dat nodig is.',
          'Let op de auto voor u: remt die plotseling, dan ligt er vaak een drempel of gat.',
          'Rij langzaam en recht over drempels. Te snel eroverheen kan banden, velgen en de onderkant van de auto beschadigen.',
          'Houd voldoende afstand, zodat u het wegdek goed kunt zien.',
          'Snelheden zijn in kilometers per uur. Volg de borden; in de bebouwde kom en bij scholen gelden lagere limieten.',
        ],
      },
      {
        id: 'flat-tires',
        title: 'Een lekke band voorkomen',
        paragraphs: [
          'De meeste lekke banden die wij zien komen door gaten in de weg, stoepranden en het verlaten van de verharde weg. Een paar gewoonten helpen:',
        ],
        tips: [
          'Blijf op verharde wegen. Grind, zandpaden en zand zijn slecht voor de banden en niet toegestaan met onze huurauto’s.',
          'Parkeer niet op ruwe bermen of onverharde terreinen als er een verharde plek in de buurt is.',
          'Neem gaten en drempels langzaam en raak geen stoepranden bij het parkeren.',
          'Trekt de auto naar één kant of ziet een band er zacht uit? Stop op een veilige plek en stuur ons een bericht.',
        ],
        help: {
          title: 'Lekke band? Hulp is één telefoontje weg.',
          paragraphs: [
            'Stop op een veilige plek en bel onze 24/7 wegenservice op +297 737 7773. Zij komen naar u toe, dag en nacht, en zetten het reservewiel erop zodat u verder kunt rijden. Dit is meestal de snelste manier om weer op weg te gaan.',
            'Zit het reservewiel erop, dan kan elke bandenzaak op het eiland de lekke band in een paar minuten repareren voor ongeveer $10–15. Bewaar het bonnetje en lever de gerepareerde band samen met de auto in.',
          ],
          roadServiceLabel: 'Bel de wegenservice',
          roadServiceWhatsappLabel: 'WhatsApp de wegenservice',
          otherHelp: 'Voor alles behalve een lekke band, een lege accu of sleutels in de auto: bel of WhatsApp ons.',
        },
      },
      {
        id: 'arikok',
        title: 'Nationaal Park Arikok: niet met uw huurauto',
        paragraphs: [
          'Nationaal Park Arikok beslaat een groot deel van het eiland en veel wegen zijn er onverhard en ruw. Huurauto’s van Next Gen, ook de Jeep Wrangler, mogen Nationaal Park Arikok niet in. Volgens onze huurvoorwaarden mag u alleen op openbare, verharde wegen rijden, dus nergens op het eiland op zand, strand of offroad.',
          'Wilt u het park, de Natural Pool of de grotten zien? Boek een rondleiding per jeep of UTV bij een lokaal tourbedrijf en laat uw huurauto bij het hotel. Zo geniet u veel meer van het uitzicht, zonder zorgen over de auto.',
        ],
        warning: true,
      },
      {
        id: 'more-tips',
        title: 'Meer lokale tips',
        tips: [
          'Tanken: bij de meeste tankstations tankt een medewerker voor u. Bij selfservicestations betaalt u eerst en tankt u daarna. De brandstofprijzen worden door de overheid vastgesteld en zijn overal gelijk.',
          'Dieren: let op geiten en ezels die de weg oversteken, vooral op rustige wegen.',
          'Iedereen de gordel om, en uw telefoon weg tijdens het rijden.',
          'Laat nooit waardevolle spullen zichtbaar in de auto liggen, ook niet even bij het strand.',
          'Sla ons WhatsApp-nummer op voor u vertrekt, dan is hulp altijd één bericht weg.',
        ],
      },
    ],
    faqTitle: 'Autorijden op Aruba: veelgestelde vragen',
    faq: [
      ['Aan welke kant van de weg rijdt u op Aruba?', 'Rechts, net als in Nederland en de Verenigde Staten. Snelheden en afstanden zijn in kilometers.'],
      ['Wie heeft voorrang op een rotonde op Aruba?', 'Auto’s die al op de rotonde rijden. Rem af, kijk naar links en rij pas op als er ruimte is. Volg op de grotere rotondes de pijlen op het wegdek naar uw afslag.'],
      ['Zijn er veel verkeersdrempels op Aruba?', 'Ja. Ze liggen vaak in woonwijken, bij scholen en op kleinere wegen, en sommige zijn niet geverfd of aangegeven. Rij rustig en let op de weg.'],
      ['Mag ik met mijn huurauto Nationaal Park Arikok in?', 'Nee. Huurauto’s van Next Gen, ook de Jeep Wrangler, mogen Nationaal Park Arikok niet in. Onze auto’s mogen alleen op openbare, verharde wegen rijden. Boek voor het park een rondleiding per jeep of UTV.'],
      ['Wat doe ik bij een lekke band?', 'Stop op een veilige plek en bel onze 24/7 wegenservice op +297 737 7773. Zij komen naar u toe en zetten het reservewiel erop. Daarna kan elke bandenzaak op het eiland de band repareren voor ongeveer $10–15. Bewaar het bonnetje en lever de gerepareerde band samen met de auto in.'],
      ['Moet ik op Aruba zelf tanken?', 'Meestal niet. Bij de meeste tankstations tankt een medewerker voor u. Bij selfservicestations betaalt u eerst en tankt u daarna.'],
    ],
    ctaTitle: 'Klaar om Aruba te ontdekken?',
    ctaText: 'Boek een schone, betrouwbare auto met gratis luchthavenshuttle en 24/7 pechhulp inbegrepen.',
    bookLabel: 'Boek uw auto',
    whatsappLabel: 'Stel ons uw vraag',
  },
}

export function getDrivingGuideContent(locale = 'en') {
  return drivingGuideContent[locale] || drivingGuideContent.en
}
