// Everything that ties this website to the Nomora organization lives here:
// which Nomora vehicle class a site car is, which Nomora location a pickup or
// return option is, and which Nomora add-on carries each of the site's own
// charges. Prices are never written here; they are read from Nomora.

export const NOMORA_DEFAULT_API_URL = 'https://app.nomora.io'

// Site car id -> Nomora vehicle class slug. The site keeps its own ids for
// URLs, analytics and bundled images. A car missing from this table falls back
// to a class named exactly like the car.
export const NOMORA_CLASS_BY_CAR_ID = {
  c1: 'Compact',
  c2: 'Mid-Size',
  c3: 'Full-Size',
  c4: 'SUV 5 Passenger',
  c5: 'Mini-Van 8 Passenger',
  c6: 'Sprinter Van',
  c1794014097549: '2025 Chevrolet Captiva',
  c1786927501402: 'Toyota 4Runner 7 passenger',
  c1791124110715: 'Jeep Wrangler Sahara',
}

// Next Gen's booking custom fields in Nomora, by definition id. The site
// answers them so the values show as fields on the booking instead of lines
// in its notes. Nomora ignores an id it does not know, so another
// organization (a test one) books without them. Nomora also ignores a field
// set to Hidden (its public API fills only fields the customer is asked), so
// these must stay Optional or Required there, or the values are lost.
export const NOMORA_BOOKING_FIELDS = {
  passengers: 'b9066357-ca1b-4aa0-902e-a7f11b9736b0',
  luggage: 'd2f2bf3e-b79c-4f17-a196-cc4ebd8ffcb9',
  driverAge: '1f3ec28b-db05-4617-858b-2de45bcaa2da',
  // A select with the options "Cash" and "Credit", the site's own values.
  paymentMethod: 'e5875a6a-b1e6-47a7-b4e3-c829ed75a725',
}

// Pickup and return options of src/lib/bookingLocations.js -> Nomora location slug.
export const NOMORA_PICKUP_LOCATION_SLUGS = {
  'Aruba Airport (AUA) (Shuttle)': 'aeromall-entrance-at-hyatt-place-aruba-airport-hotel',
  'Hotel/Airbnb Drop Off': 'hotel-airbnb-drop-off',
  'Hotel/Airbnb (Pick-Up → Office)': 'hotel-airbnb-pick-up',
  'NextGen Rental Office Walk-In': 'next-gen-office-pick-up',
  'Cruise ship terminal': 'cruise-ship-terminal',
}

export const NOMORA_RETURN_LOCATION_SLUGS = {
  'Office → Airport Shuttle': 'office-airport-shuttle',
  'Hotel/Airbnb Pick-up': 'hotel-airbnb-pick-up-2',
  'Office → Hotel/Airbnb Shuttle': 'office-hotel-airbnb-shuttle',
  'Return at our office': 'next-gen-office-self-drop-off',
  'Cruise ship terminal': 'cruise-ship-terminal',
}

// The add-ons a customer picks, in the order the catalogue lists them.
// `item` is the Nomora add-on name; a name with a bracketed suffix, such as
// "Child Seat (Subject To Availability)", matches its plain name too.
export const NOMORA_CUSTOMER_ADDONS = [
  { siteId: 'child-seat', item: 'Child Seat', icon: 'Baby' },
  { siteId: 'additional-driver', item: 'Additional Driver', icon: 'Users' },
  { siteId: 'beach-cooler', item: 'Beach Cooler', icon: 'Snowflake' },
  { siteId: 'beach-chairs', item: 'Beach Chairs', icon: 'Armchair' },
  { siteId: 'beach-package', item: 'Beach Package', icon: 'Package' },
]

// The site's own charges, each sent to Nomora as one of its add-ons.
export const NOMORA_RULE_ITEMS = {
  under25: 'Under 25 Fee',
  afterHours: 'After Hours Pickup/Dropoff',
  hotelCollection: 'Pick-up/Drop-off',
  hotelCollectionSeason: 'Hotel Collection',
  hotelDelivery: 'Delivery',
  hotelDeliverySeason: 'Hotel Delivery',
  luggageOneWay: 'Luggage Transfer (one way)',
  luggageRoundTrip: 'Luggage Transfer (round trip)',
  minimumCharge: 'Minimum rental charge',
}

// Partner code -> its zero-discount twin, sent on a blackout pickup date so
// the partner is still credited. Filled per deployment through the
// NOMORA_PROMO_TWIN_CODES var, a JSON object such as {"HOTELX":"HOTELX0"}.
export const NOMORA_PROMO_TWIN_CODES = {}

function cleanText(value) {
  return String(value ?? '').trim()
}

function parseJsonObject(value, label) {
  const text = cleanText(value)
  if (!text) return {}
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
  } catch {
    // Reported below.
  }
  console.error(JSON.stringify({ level: 'error', message: `${label} is not a JSON object; ignoring it.` }))
  return {}
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The switch. Anything but "on" with a key present leaves the site on its own
// D1 prices and bookings.
export function nomoraConfigFromEnv(env = {}) {
  const apiKey = cleanText(env.NOMORA_API_KEY)
  const slug = cleanText(env.NOMORA_OPERATOR_SLUG)
  const enabled = cleanText(env.NOMORA_BACKEND).toLowerCase() === 'on' && Boolean(apiKey) && Boolean(slug)
  const cardFeeId = cleanText(env.NOMORA_CARD_FEE_ID).toLowerCase()
  const twinCodes = Object.fromEntries(
    Object.entries({ ...NOMORA_PROMO_TWIN_CODES, ...parseJsonObject(env.NOMORA_PROMO_TWIN_CODES, 'NOMORA_PROMO_TWIN_CODES') })
      .map(([code, twin]) => [cleanText(code).toUpperCase(), cleanText(twin).toUpperCase()])
      .filter(([code, twin]) => code && twin),
  )
  return {
    enabled,
    apiUrl: (cleanText(env.NOMORA_API_URL) || NOMORA_DEFAULT_API_URL).replace(/\/+$/, ''),
    slug,
    apiKey,
    cardFeeId: UUID_PATTERN.test(cardFeeId) ? cardFeeId : '',
    cardFeeIdInvalid: Boolean(cardFeeId) && !UUID_PATTERN.test(cardFeeId),
    twinCodes,
    classByCarId: { ...NOMORA_CLASS_BY_CAR_ID, ...parseJsonObject(env.NOMORA_CLASS_BY_CAR_ID, 'NOMORA_CLASS_BY_CAR_ID') },
  }
}

export function nomoraClassForCar(car, classByCarId = NOMORA_CLASS_BY_CAR_ID) {
  if (!car) return ''
  return cleanText(classByCarId[car.id]) || cleanText(car.name)
}

function normalizeItemName(value) {
  return cleanText(value).toLowerCase().replace(/\s+/g, ' ')
}

// Finds a Nomora add-on by name: the exact name first, then the name followed
// by a bracketed note ("Hotel Delivery (Dec 10 – Jan 10)").
export function findNomoraItem(equipment, name) {
  const wanted = normalizeItemName(name)
  if (!wanted) return null
  const items = Array.isArray(equipment) ? equipment : []
  return items.find((item) => normalizeItemName(item?.name) === wanted)
    || items.find((item) => normalizeItemName(item?.name).startsWith(`${wanted} (`))
    || null
}
