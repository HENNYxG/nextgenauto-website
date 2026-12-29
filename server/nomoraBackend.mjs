// Nomora as the backend for prices, the add-on catalogue, promo codes,
// availability and bookings. The Worker builds one of these per request when
// the NOMORA_BACKEND switch is on; with the switch off none of this code runs.

import { accommodationDetails } from '../src/lib/accommodationDetails.js'
import { isLuggageTransferAddon } from '../src/lib/addonPricing.js'
import { addIsoDays, returnTimeFollowsPickup } from '../src/lib/bookingDates.js'
import { CRUISE_TERMINAL, allowsSameDayReturn, hasCruiseTerminal } from '../src/lib/bookingLocations.js'
import { cancellationTerms, isHolidayPickup } from '../src/lib/cancellationPolicy.js'
import { hasLuggageCount } from '../src/lib/luggageRequirements.js'
import { normalizePartners, normalizeReferralCode } from '../src/lib/referrals.js'
import { isAfterHoursTime, validateRentalDates } from '../src/lib/rentalPricing.js'
import { normalizeMetaTracking, validateBookingRequestInput } from './bookingService.mjs'
import { NomoraError } from './nomoraClient.mjs'
import {
  NOMORA_BOOKING_FIELDS,
  NOMORA_CUSTOMER_ADDONS,
  NOMORA_PICKUP_LOCATION_SLUGS,
  NOMORA_RETURN_LOCATION_SLUGS,
  NOMORA_RULE_ITEMS,
  findNomoraItem,
  nomoraClassForCar,
} from './nomoraConfig.mjs'
import { composeNomoraQuote } from './nomoraQuote.mjs'
import { round2 } from './nomoraMoney.mjs'

const CATALOGUE_TTL_MS = 5 * 60 * 1000
const CATALOGUE_STALE_MS = 24 * 60 * 60 * 1000
const AVAILABILITY_TTL_MS = 3 * 60 * 1000
const AVAILABILITY_STALE_MS = 30 * 60 * 1000
const QUOTE_TTL_MS = 60 * 1000
const PROMO_TTL_MS = 60 * 1000
const MAX_RETRY_WAIT_MS = 5000

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const idempotencyKeyPattern = /^[\x21-\x7e]{1,255}$/

// Messages a customer reads. English here; src/lib/i18n.js translates them.
export const NOMORA_MESSAGES = {
  unavailable: 'We could not reach our reservation system. Please try again in a moment.',
  notSent: 'We could not confirm your booking request, so it was not sent. Please try again.',
  offline: 'Online booking is temporarily unavailable. Please contact us to reserve.',
  bookingRules: 'These dates and times cannot be requested online. Please contact us and we will help you.',
  pickupInPast: 'Pickup time must be at or after the current time rounded up to the next half-hour.',
  noDayTrip: 'This vehicle cannot be booked online for a same-day return at these times. Please choose another car or contact us.',
  invalidFee: 'We could not add the card processing fee to this request. Please contact us to reserve.',
  inProgress: 'Your booking request is still being processed. Please wait a moment and try again.',
  tooMany: 'We are receiving too many booking requests right now. Please try again in a few minutes.',
  earlierRequest: 'Your earlier request may already have reached us. Please contact our office before sending it again.',
  priceChanged: 'The price has changed. Please review the updated total.',
  promoInvalid: 'This promo or referral code is invalid or no longer active.',
  promoWrongVehicle: 'This code cannot be used with the selected vehicle.',
  promoWrongDates: 'This code cannot be used on the selected dates.',
  addonUnavailable: 'One of the selected extras is no longer available. Please remove it and try again.',
  addonOutOfStock: 'One of the selected extras is not available on these dates. Please remove it or contact us.',
  refused: 'We could not send this request online. Please contact us and we will help you.',
  discountChanged: 'The discount has changed. Please apply your code again and review the updated total.',
  promoMinimum: 'This code cannot be combined with the minimum rental charge online. Please contact our office.',
  // Worded apart from the stored-booking path's "Selected vehicle is not
  // available.", so its translations touch only this mode.
  vehicleUnavailable: 'This vehicle cannot be requested online right now. Please choose another one.',
  phoneRequired: 'A WhatsApp or phone number is required.',
}

function fail(message, statusCode, extra = {}) {
  return Object.assign(new Error(message), { statusCode, expose: true, ...extra })
}

function logError(message, details = {}) {
  console.error(JSON.stringify({ level: 'error', message, ...details }))
}

// Nomora bills a rental shorter than its class's threshold by the hour. That
// can come out far from the price of a day: in high season the Sprinter's
// hours cost several days, and the Jeep's less than one. A day trip is sold
// online only where both prices are the same.
function sameVehicleCharge(dayTrip, oneDay) {
  const charge = (pricing) => round2(pricing?.quote?.vehicleBaseCharge)
  return charge(oneDay) > 0 && charge(dayTrip) === charge(oneDay)
}

function wallClock(date, time) {
  // Nomora stores the organization's wall-clock time as if it were UTC.
  return `${date}T${time}:00.000Z`
}

function locationKey(value) {
  return String(value || '').toLowerCase().replace(/→|->/g, ' to ').replace(/[^a-z0-9]+/g, '')
}

function slugFrom(table, label) {
  const wanted = locationKey(label)
  if (!wanted) return ''
  const match = Object.entries(table).find(([name]) => locationKey(name) === wanted)
  return match ? match[1] : ''
}

export function nomoraPickupLocationSlug(label) {
  return slugFrom(NOMORA_PICKUP_LOCATION_SLUGS, label)
}

export function nomoraReturnLocationSlug(label) {
  return slugFrom(NOMORA_RETURN_LOCATION_SLUGS, label) || (/^hotel\/airbnb pick[- ]?up$/i.test(String(label || '')) ? NOMORA_RETURN_LOCATION_SLUGS['Hotel/Airbnb Pick-up'] : '')
}

function cleanLine(value, max = 300) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

// What Nomora's return address holds while the customer has no return hotel.
export const RETURN_HOTEL_NOT_DECIDED = 'Not decided yet'

// A hotel's name and address as one line. Nomora's location field holds 200
// characters; when the line is longer, `sent` is the cut value and `full` goes
// into the booking notes.
function joinedAddress(name, address) {
  const full = [cleanLine(name, 200), cleanLine(address, 240)].filter(Boolean).join(', ')
  return { sent: full.slice(0, 200), full, cut: full.length > 200 }
}

const cents = (value) => Math.round(Number(value) * 100)

function boundedInteger(value, min, max) {
  const number = Number(value)
  if (!Number.isInteger(number)) return undefined
  return Math.min(max, Math.max(min, number))
}

function seatsFrom(seatRange, fallback) {
  const text = String(seatRange ?? '').trim()
  if (/^\d+$/.test(text)) return Number(text)
  if (/^\d+\s*-\s*\d+$/.test(text)) return text.replace(/\s+/g, '')
  return fallback
}

// A fault that may pass by itself: no answer, a 5xx, or a rate limit. A 401,
// 403 or 404 is a configuration fault and never falls back to an old copy.
export function isTransientNomoraFailure(error) {
  if (!(error instanceof NomoraError)) return true
  return error.network || error.status >= 500 || error.status === 429
}

// The refusals Nomora's routes write, by what they mean to a customer. The
// texts are Nomora's own (promo-validation.ts, class-booking/route.ts,
// rental-item-availability.ts); none of them is shown as is.
const refusalTexts = [
  [/^promo code not found$/i, 'promoInvalid'],
  [/^this promo code (is not active|is not yet active|has expired|has reached its usage limit|has an invalid discount)/i, 'promoInvalid'],
  [/^this promo code does not apply to the selected vehicle class$/i, 'promoWrongVehicle'],
  [/^this promo code is not valid for your booking dates$/i, 'promoWrongDates'],
  [/^one of the selected add-ons is no longer available$/i, 'addonUnavailable'],
  [/^invalid add-on option for this vehicle class$/i, 'addonUnavailable'],
  [/^insufficient stock for /i, 'addonOutOfStock'],
]
const refusalCodes = {
  BOOKING_RULES: 'bookingRules',
  RENTAL_TOO_LONG: 'bookingRules',
  PICKUP_TOO_FAR_AHEAD: 'bookingRules',
  PICKUP_IN_PAST: 'pickupInPast',
  INVALID_FEE: 'invalidFee',
  TOO_MANY_BOOKINGS: 'tooMany',
}

// The message key for one of Nomora's refusals, or '' when it is not known.
function refusalKey(code, text) {
  if (refusalCodes[code]) return refusalCodes[code]
  const match = refusalTexts.find(([pattern]) => pattern.test(String(text || '').trim()))
  return match ? match[1] : ''
}

// What Nomora refused, as the customer should hear it. Never a success, and
// never Nomora's own English: an unknown refusal gets one general sentence.
export function customerErrorFromNomora(error, { booking = false } = {}) {
  if (!(error instanceof NomoraError)) return error
  const retryAfter = error.retryAfterSeconds
  const unreachable = () => fail(booking ? NOMORA_MESSAGES.notSent : NOMORA_MESSAGES.unavailable, 502, { publicCode: 'NOMORA_UNAVAILABLE' })
  if (error.network || error.status >= 500) return unreachable()
  if (error.status === 401 || error.status === 403 || error.status === 404) {
    return fail(NOMORA_MESSAGES.offline, 503, { publicCode: 'NOMORA_REFUSED_ACCESS' })
  }
  if (error.status === 429) return fail(NOMORA_MESSAGES.tooMany, 429, { publicCode: 'TOO_MANY_BOOKINGS', retryAfter })
  if (error.status === 422 && error.code === 'IDEMPOTENCY_KEY_REUSED') return fail(NOMORA_MESSAGES.earlierRequest, 409, { publicCode: 'IDEMPOTENCY_KEY_REUSED' })
  if (error.status === 409 && error.code === 'IDEMPOTENCY_KEY_IN_PROGRESS') return fail(NOMORA_MESSAGES.inProgress, 409, { publicCode: error.code, retryAfter })
  if (error.status === 400 || error.status === 409 || error.status === 422) {
    const key = refusalKey(error.code, error.message)
    if (key) return fail(NOMORA_MESSAGES[key], error.status === 422 ? 400 : error.status, { publicCode: error.code || key.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase(), retryAfter })
    return fail(booking ? NOMORA_MESSAGES.refused : NOMORA_MESSAGES.unavailable, error.status === 422 ? 400 : error.status, { publicCode: 'REFUSED', retryAfter })
  }
  return unreachable()
}

function promoRefusalMessage(reason) {
  const key = refusalKey('', reason)
  return key && key.startsWith('promo') ? NOMORA_MESSAGES[key] : NOMORA_MESSAGES.promoInvalid
}

// The customer's own note, whole: up to the form's 1,000 characters, with its
// line breaks. Only control characters are dropped.
function customerNote(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 1000)
}

export function createNomoraBackend({
  config,
  client,
  cache,
  getSiteData,
  analytics = null,
  defer = null,
  now = () => new Date(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  uuid = () => crypto.randomUUID(),
}) {
  const scope = `${config.apiUrl}|${config.slug}`

  function readPricing({ vehicleClass, start, end, pickupSlug, returnSlug }, { fresh = false, ttlMs = QUOTE_TTL_MS } = {}) {
    return cache.get(`${scope}|quote|${vehicleClass}|${start}|${end}|${pickupSlug}|${returnSlug}`, {
      ttlMs,
      fresh,
      load: () => client.pricingQuote({ vehicleClass, startDate: start, endDate: end, pickupLocationSlug: pickupSlug, returnLocationSlug: returnSlug }),
    })
  }

  // `fresh` is for a submission: the read goes to Nomora, and no older copy
  // stands in if it fails.
  function readBookingConfig(vehicleClass, { fresh = false } = {}) {
    return cache.get(`${scope}|config|${vehicleClass}`, {
      ttlMs: CATALOGUE_TTL_MS,
      staleMs: fresh ? 0 : CATALOGUE_STALE_MS,
      staleIf: isTransientNomoraFailure,
      fresh,
      load: async () => {
        const bookingConfig = await client.bookingConfig(vehicleClass)
        // This Worker prices on one assumption: every website booking arrives
        // in Nomora as a request, with no online payment. That holds while the
        // organization's payment mode is "inquiry only". Any other mode can
        // add online-only fees and payment steps this site does not price, so
        // it is reported, once per read from Nomora. No price changes here.
        if (bookingConfig?.paymentMode !== 'inquiry_only') {
          logError('nomora_payment_mode_unsupported', { vehicleClass, paymentMode: bookingConfig?.paymentMode ?? null, expected: 'inquiry_only' })
        }
        return bookingConfig
      },
    })
  }

  function readClasses() {
    return cache.get(`${scope}|classes`, {
      ttlMs: CATALOGUE_TTL_MS,
      staleMs: CATALOGUE_STALE_MS,
      staleIf: isTransientNomoraFailure,
      load: () => client.vehicleClasses(),
    })
  }

  function mappedCars(siteData) {
    return (siteData?.cars || [])
      .filter((car) => car.status === 'active')
      .map((car) => ({ car, vehicleClass: nomoraClassForCar(car, config.classByCarId) }))
      .filter((entry) => entry.vehicleClass)
  }

  // The base daily rate of each class, as Nomora's price quote reports it
  // (`baseRate`: the class's own daily rate, before seasons, demand, weekday
  // multipliers and duration tiers). A rental of the class's minimum length,
  // 30 days ahead, is quoted; only its base rate is read. A class whose quote
  // fails is left out.
  async function readRegularDailyRates(vehicleClasses, classes) {
    const rates = new Map()
    const day = new Date(now().getTime() + 30 * 24 * 60 * 60 * 1000)
    const pickup = day.toISOString().slice(0, 10)
    await Promise.all([...new Set(vehicleClasses)].map(async (vehicleClass) => {
      const listed = (classes || []).find((entry) => entry?.slug === vehicleClass)
      const days = Math.max(1, Math.round(Number(listed?.minRentalDays)) || 1)
      const ret = new Date(day.getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      try {
        const pricing = await readPricing({ vehicleClass, start: wallClock(pickup, '10:00'), end: wallClock(ret, '10:00'), pickupSlug: '', returnSlug: '' }, { ttlMs: CATALOGUE_TTL_MS })
        const firstDay = (pricing?.quote?.perUnitBreakdown || []).find((entry) => entry?.date !== 'hourly')
        const base = Number(firstDay?.baseRate)
        // Nomora rounds a day's price to whole dollars ("whole" rounding):
        // the Jeep's $212.50 three-day rate is billed as $213 a day.
        if (Number.isFinite(base) && base > 0) rates.set(vehicleClass, Math.round(base))
      } catch (error) {
        logError('nomora_regular_rate_unavailable', { vehicleClass, reason: error?.message, status: error?.status })
      }
    }))
    return rates
  }

  // ── Catalogue ──────────────────────────────────────────────────────────
  // Takes the public site data and lays Nomora's cars, add-ons and service
  // prices over it. Settings text and the fields Nomora lacks stay as stored.
  async function publicSiteData(publicData, siteData) {
    const cars = mappedCars(siteData)
    const referenceClass = cars[0]?.vehicleClass
    // A read that fails leaves the stored content in place, so the site still
    // renders. A refusal (401, 403) is a configuration fault: it is logged as
    // one, no old Nomora copy stands in for it, and the vehicle step, which
    // asks Nomora again, shows no car as bookable.
    const unavailable = (part) => (error) => {
      logError(isTransientNomoraFailure(error) ? 'nomora_catalogue_unavailable' : 'nomora_catalogue_refused', { part, reason: error.message, status: error.status })
      return null
    }
    const [classes, bookingConfig] = await Promise.all([
      readClasses().catch(unavailable('vehicle-classes')),
      referenceClass ? readBookingConfig(referenceClass).catch(unavailable('booking-config')) : null,
    ])
    const equipment = Array.isArray(bookingConfig?.equipment) ? bookingConfig.equipment : null
    const priceOf = (name) => {
      const item = equipment ? findNomoraItem(equipment, name) : null
      const price = Number(item?.pricePerDay)
      return item && Number.isFinite(price) ? round2(price) : null
    }
    const under25Price = priceOf(NOMORA_RULE_ITEMS.under25)
    const regularRates = await readRegularDailyRates(cars.map((entry) => entry.vehicleClass), classes)

    const nextCars = publicData.cars.map((car) => {
      const vehicleClass = nomoraClassForCar(car, config.classByCarId)
      const listed = (classes || []).find((entry) => entry?.slug === vehicleClass)
      // The card shows the class's regular one-day price (Nomora's base daily
      // rate), never the cheapest long-rental tier: Nomora's minPricePerDay is
      // that tier (the 28+ day rate) and read as the normal price on the
      // homepage. With no base rate known, the stored price stays.
      const regular = regularRates.get(vehicleClass)
      return {
        ...car,
        // Availability and date prices come from Nomora per request.
        soldOut: false,
        soldOutRanges: [],
        dynamicPricing: [],
        ...(under25Price !== null ? { under25FeePerDay: under25Price } : {}),
        ...(listed ? {
          name: cleanLine(listed.name, 120) || car.name,
          description: String(listed.description || '').trim() || car.description,
          image: String(listed.image || '').trim() || car.image,
          seats: seatsFrom(listed.seatRange, car.seats),
          pricePerDay: Number.isFinite(regular) && regular > 0 ? regular : car.pricePerDay,
        } : {}),
      }
    })

    let nextAddons = publicData.addons
    if (equipment) {
      nextAddons = NOMORA_CUSTOMER_ADDONS.map((definition) => {
        const item = findNomoraItem(equipment, definition.item)
        if (!item) return null
        const stored = publicData.addons.find((addon) => addon.id === definition.siteId)
        return {
          id: definition.siteId,
          name: item.name,
          description: String(item.description || '').trim() || stored?.description || '',
          pricePerDay: round2(Number(item.pricePerDay) || 0),
          icon: stored?.icon || definition.icon,
          billingType: item.pricingType === 'one_time' ? 'one-time' : 'daily',
          quantity: item.allowQuantity === true,
        }
      }).filter(Boolean)
      const oneWay = priceOf(NOMORA_RULE_ITEMS.luggageOneWay)
      if (oneWay !== null) {
        const stored = publicData.addons.find(isLuggageTransferAddon)
        const roundTrip = priceOf(NOMORA_RULE_ITEMS.luggageRoundTrip)
        nextAddons.push({
          icon: 'Package',
          name: 'Luggage Transfer',
          description: 'For luggage that will not fit comfortably in your rental car. Select transfer at pickup, at return, or both.',
          ...stored,
          id: stored?.id || 'luggage-transfer',
          serviceType: 'luggage-transfer',
          billingType: 'per-service',
          quantity: false,
          pricePerDay: oneWay,
          roundTripEnabled: roundTrip !== null,
          roundTripPrice: roundTrip !== null ? roundTrip : round2(oneWay * 2),
        })
      }
    }

    // The labels that quote a service price read these settings.
    const afterHours = priceOf(NOMORA_RULE_ITEMS.afterHours)
    const delivery = priceOf(NOMORA_RULE_ITEMS.hotelDelivery)
    const collection = priceOf(NOMORA_RULE_ITEMS.hotelCollection)
    const seasonDelivery = priceOf(NOMORA_RULE_ITEMS.hotelDeliverySeason)
    const seasonCollection = priceOf(NOMORA_RULE_ITEMS.hotelCollectionSeason)
    const settings = {
      ...publicData.settings,
      ...(afterHours !== null ? { afterHoursFee: afterHours } : {}),
      ...(delivery !== null ? { hotelDeliveryFee: delivery } : {}),
      ...(collection !== null ? { hotelCollectionFee: collection } : {}),
      hotelServiceSeasons: (publicData.settings?.hotelServiceSeasons || []).map((season) => ({
        ...season,
        ...(seasonDelivery !== null ? { deliveryFee: seasonDelivery } : {}),
        ...(seasonCollection !== null ? { collectionFee: seasonCollection } : {}),
      })),
    }

    return { ...publicData, cars: nextCars, addons: nextAddons, blocks: [], settings, pricingSource: 'nomora' }
  }

  // ── Vehicle step: free units and the day rate for the chosen dates ─────
  async function availability({ pickup, ret, pickupTime, returnTime } = {}) {
    if (!datePattern.test(String(pickup || '')) || !datePattern.test(String(ret || '')) || !validateRentalDates(pickup, ret, { sameDay: true }).valid) {
      throw fail('The return date must be at least 1 day after pickup.', 400)
    }
    // The vehicle step comes before the times. Until both are known, free
    // units are counted for the narrowest window on those dates (pickup last
    // thing on the pickup date, return first thing on the return date), so a
    // class is sold out only when no time of day could work.
    const timesKnown = timePattern.test(String(pickupTime || '')) && timePattern.test(String(returnTime || ''))
      && (pickup !== ret || String(returnTime) > String(pickupTime))
    // A day trip (a cruise passenger's) has no such window: noon to one, which
    // every day trip spans in practice.
    const dayTrip = pickup === ret
    const start = wallClock(pickup, timesKnown ? pickupTime : dayTrip ? '12:00' : '23:59')
    const end = wallClock(ret, timesKnown ? returnTime : dayTrip ? '13:00' : '00:01')
    // The day rate belongs to the date pair, whatever the times.
    const rateStart = wallClock(pickup, '10:00')
    const rateEnd = wallClock(dayTrip ? addIsoDays(ret, 1) : ret, '10:00')
    const cars = mappedCars(await getSiteData())
    const [freeUnits, ...quotes] = await Promise.all([
      cache.get(`${scope}|free-units|${start}|${end}`, {
        ttlMs: AVAILABILITY_TTL_MS,
        staleMs: AVAILABILITY_STALE_MS,
        staleIf: isTransientNomoraFailure,
        load: () => client.vehicleClasses({ startDate: start, endDate: end }),
      }).then((classes) => ({ classes }), (error) => ({ error })),
      ...cars.map(({ vehicleClass }) => readPricing({ vehicleClass, start: rateStart, end: rateEnd, pickupSlug: '', returnSlug: '' }, { ttlMs: AVAILABILITY_TTL_MS })
        .then((value) => value, (error) => ({ failure: error }))),
    ])
    // A refused price read (401, 403, 404) is the same configuration fault as
    // a refused vehicle-classes read: an error, and no car is offered. A read
    // that failed for a passing reason leaves that car without a day rate; the
    // price then comes with the quote.
    const refusedPrice = quotes.find((quote) => quote?.failure && !isTransientNomoraFailure(quote.failure))
    if (refusedPrice) {
      logError('nomora_availability_unavailable', { part: 'pricing-quote', reason: refusedPrice.failure.message, status: refusedPrice.failure.status })
      throw customerErrorFromNomora(refusedPrice.failure)
    }
    if (freeUnits.error) {
      logError('nomora_availability_unavailable', { reason: freeUnits.error.message, status: freeUnits.error.status })
      // A refusal is a configuration fault: an error, and no car is offered.
      // A fault that may pass (no answer, a 5xx) leaves every car requestable.
      if (!isTransientNomoraFailure(freeUnits.error)) throw customerErrorFromNomora(freeUnits.error)
      if (quotes.every((quote) => !quote?.quote)) throw customerErrorFromNomora(freeUnits.error)
    }
    const dayTripTimes = timesKnown ? [pickupTime, returnTime] : ['08:00', '17:00']
    const dayTripQuotes = dayTrip
      ? await Promise.all(cars.map(({ vehicleClass }) => readPricing({ vehicleClass, start: wallClock(pickup, dayTripTimes[0]), end: wallClock(ret, dayTripTimes[1]), pickupSlug: '', returnSlug: '' }, { ttlMs: AVAILABILITY_TTL_MS }).catch(() => null)))
      : []
    const classes = freeUnits.classes || []
    return {
      pickup,
      return: ret,
      window: timesKnown ? 'times' : 'dates',
      cars: cars.map(({ car, vehicleClass }, index) => {
        const listed = classes.find((entry) => entry?.slug === vehicleClass)
        const firstDay = (quotes[index]?.quote?.perUnitBreakdown || []).find((entry) => entry?.date !== 'hourly')
        const rate = Number(firstDay?.effectiveRate)
        return {
          id: car.id,
          dailyRate: Number.isFinite(rate) && rate > 0 ? round2(rate) : null,
          // Sold out means the class has cars and none is free. A class
          // Nomora does not list has no cars yet and stays requestable.
          // Nor is a class offered for a day trip at anything but its day price.
          soldOut: (dayTrip && Boolean(quotes[index]?.quote && dayTripQuotes[index]?.quote) && !sameVehicleCharge(quotes[index], dayTripQuotes[index]))
            || (Boolean(listed) && Number(listed.totalCount) > 0 && (listed.isAvailable === false || Number(listed.availableCount) <= 0)),
          ...fewLeft(listed),
        }
      }),
    }
  }

  // "Only 1 left" / "Only 2 left" on the vehicle step: only for a class with
  // more cars than that, so a one-car class is not always shown as scarce,
  // and never the full count, which stays private.
  function fewLeft(listed) {
    const free = Number(listed?.availableCount)
    const total = Number(listed?.totalCount)
    if (!listed || listed.isAvailable === false || !Number.isInteger(free) || free < 1 || free > 2 || !(total > free)) return {}
    return { fewLeft: free }
  }

  // ── Quote ──────────────────────────────────────────────────────────────
  function tripFrom(input = {}) {
    const trip = {
      carId: String(input.carId || ''),
      pickupDate: String(input.pickupDate || ''),
      pickupTime: String(input.pickupTime || ''),
      returnDate: String(input.returnDate || ''),
      returnTime: String(input.returnTime || input.pickupTime || ''),
      pickupLocation: String(input.pickupLocation || ''),
      returnLocation: String(input.returnLocation || ''),
      driverAge: input.driverAge,
      paymentMethod: input.paymentMethod === 'Credit' ? 'Credit' : 'Cash',
      luggageTransferPickup: input.luggageTransferPickup === true,
      luggageTransferReturn: input.luggageTransferReturn === true,
      addons: (Array.isArray(input.addons) ? input.addons : []).map(String).slice(0, 40),
      addonQuantities: input.addonQuantities && typeof input.addonQuantities === 'object' ? input.addonQuantities : {},
      referralCode: normalizeReferralCode(typeof input.referralCode === 'string' ? input.referralCode : ''),
    }
    if (!trip.carId) throw fail('Choose a vehicle first.', 400)
    if (!datePattern.test(trip.pickupDate) || !datePattern.test(trip.returnDate) || !validateRentalDates(trip.pickupDate, trip.returnDate, { sameDay: allowsSameDayReturn(trip.pickupLocation) }).valid) {
      throw fail('Rental duration must be at least 1 day.', 400)
    }
    if (!timePattern.test(trip.pickupTime) || !timePattern.test(trip.returnTime)) throw fail('Choose valid pickup and return times.', 400)
    if (!returnTimeFollowsPickup(trip)) throw fail('Return time must be later than the pickup time.', 400)
    if (trip.referralCode.length > 50) throw fail('Enter a valid promo or referral code.', 400)
    return trip
  }

  // `maxDiscount` is the quote's cap under a minimum rental charge Nomora
  // applies itself (null under the site's own minimum): promo/validate stops
  // the discount there, as class-booking will.
  async function resolvePromo({ trip, vehicleClass, start, end, vehicleCharge, fullTotal, maxDiscount = null, partners, fresh = false }) {
    const typed = trip.referralCode
    const partner = normalizePartners(partners).find((item) => item.code === typed) || null
    // A partner's high season: the discount is off, the referral still counts.
    const blackout = Boolean(partner) && partner.discountBlackouts.some((range) => trip.pickupDate >= range.startDate && trip.pickupDate <= range.endDate)
    const twin = blackout ? config.twinCodes[typed] || '' : ''
    const sentCode = twin || typed
    const answer = await cache.get(`${scope}|promo|${sentCode}|${vehicleClass}|${start}|${end}|${vehicleCharge}|${maxDiscount ?? ''}`, {
      ttlMs: PROMO_TTL_MS,
      fresh,
      load: () => client.validatePromo({
        code: sentCode,
        classSlug: vehicleClass,
        subtotal: fullTotal,
        rentalSubtotal: vehicleCharge,
        bookingStart: start,
        bookingEnd: end,
        ...(maxDiscount !== null ? { maxDiscount } : {}),
      }),
    })
    if (!answer?.valid) return { error: promoRefusalMessage(answer?.error) }
    const discountValue = Number(answer.discountValue) || 0
    return {
      promo: {
        code: typed,
        sentCode,
        twinApplied: Boolean(twin),
        promoCodeId: String(answer.promoCodeId || ''),
        discountType: answer.discountType === 'fixed' ? 'fixed' : 'percentage',
        discountValue,
        rentalOnly: answer.rentalOnly !== false,
        name: partner?.name || 'Promo code',
        discountEnabled: twin ? true : discountValue > 0,
      },
    }
  }

  async function priceTrip(input, { fresh = false } = {}) {
    const trip = tripFrom(input)
    const siteData = await getSiteData()
    const car = (siteData?.cars || []).find((item) => item.id === trip.carId)
    if (!car || car.status !== 'active') throw fail(NOMORA_MESSAGES.vehicleUnavailable, 400)
    const vehicleClass = nomoraClassForCar(car, config.classByCarId)
    const start = wallClock(trip.pickupDate, trip.pickupTime)
    const end = wallClock(trip.returnDate, trip.returnTime)
    const pickupSlug = nomoraPickupLocationSlug(trip.pickupLocation)
    const returnSlug = nomoraReturnLocationSlug(trip.returnLocation)
    let pricing
    let bookingConfig
    try {
      [pricing, bookingConfig] = await Promise.all([
        readPricing({ vehicleClass, start, end, pickupSlug, returnSlug }, { fresh }),
        readBookingConfig(vehicleClass, { fresh }),
      ])
    } catch (error) {
      logError('nomora_quote_failed', { vehicleClass, reason: error.message, status: error.status })
      throw customerErrorFromNomora(error)
    }
    if (!pricing?.quote) {
      logError('nomora_quote_failed', { vehicleClass, reason: 'answer without a quote' })
      throw fail(NOMORA_MESSAGES.unavailable, 502, { publicCode: 'NOMORA_UNAVAILABLE' })
    }
    const dayTrip = trip.pickupDate === trip.returnDate
    let oneDay = null
    if (dayTrip) {
      try {
        oneDay = await readPricing({ vehicleClass, start, end: wallClock(addIsoDays(trip.pickupDate, 1), trip.pickupTime), pickupSlug, returnSlug }, { fresh })
      } catch (error) {
        logError('nomora_quote_failed', { vehicleClass, part: 'one-day', reason: error.message, status: error.status })
        throw customerErrorFromNomora(error)
      }
      if (!sameVehicleCharge(pricing, oneDay)) throw fail(NOMORA_MESSAGES.noDayTrip, 400, { publicCode: 'NO_DAY_TRIP' })
    }
    // Billed by the hour, a day trip names no day rate, which the cancellation
    // fee (one day's rental) needs.
    const dayRate = (oneDay?.quote?.perUnitBreakdown || []).find((entry) => entry?.date !== 'hourly')?.effectiveRate || 0
    if (config.cardFeeIdInvalid) logError('nomora_card_fee_id_invalid', { hint: 'NOMORA_CARD_FEE_ID must be a fee id (uuid).' })
    const base = {
      trip,
      car,
      selectedAddonIds: trip.addons,
      addonQuantities: trip.addonQuantities,
      pricing,
      equipment: Array.isArray(bookingConfig?.equipment) ? bookingConfig.equipment : [],
      settings: siteData?.settings || {},
      cardFeeId: config.cardFeeId,
      dayRate,
      luggageAddonId: (siteData?.addons || []).find(isLuggageTransferAddon)?.id || 'luggage-transfer',
    }
    let composed = composeNomoraQuote(base)
    let referral = null
    let referralError = ''
    if (trip.referralCode) {
      let resolved
      try {
        resolved = await resolvePromo({
          trip, vehicleClass, start, end,
          vehicleCharge: round2(pricing.quote.vehicleBaseCharge),
          fullTotal: composed.nomora.quoteTotal,
          maxDiscount: composed.nomora.maxDiscount,
          partners: siteData?.partners,
          fresh,
        })
      } catch (error) {
        logError('nomora_promo_failed', { reason: error.message, status: error.status })
        throw customerErrorFromNomora(error)
      }
      if (resolved.error) referralError = resolved.error
      else {
        const discounted = composeNomoraQuote({ ...base, promo: resolved.promo })
        // Under the site's own minimum, a code that leaves the minimum rental
        // charge out of reach is not usable here: the trip keeps its price
        // without it, and the customer is told to contact the office. Under
        // Nomora's minimum the code just takes off less, or nothing.
        if (discounted.promoUnusable) referralError = NOMORA_MESSAGES.promoMinimum
        else {
          composed = discounted
          referral = resolved.promo
        }
      }
    }
    if (composed.missingItems.length) logError('nomora_rule_item_missing', { vehicleClass, items: composed.missingItems })
    return { trip, car, vehicleClass, start, end, pickupSlug, returnSlug, composed, referral, referralError }
  }

  function publicReferral(referral, quote) {
    if (!referral) return null
    return {
      code: referral.code,
      name: referral.name,
      discountEnabled: referral.discountEnabled,
      discountType: referral.discountType === 'fixed' ? 'fixed' : 'percent',
      discountValue: referral.twinApplied ? 0 : referral.discountValue,
      discountApplies: quote.vehicleDiscount > 0,
      discountAmount: quote.vehicleDiscount,
    }
  }

  function quoteAnswer(priced) {
    const { composed } = priced
    return {
      quote: composed.quote,
      addonDetails: composed.addonDetails,
      notices: composed.notices,
      referral: publicReferral(priced.referral, composed.quote),
      ...(priced.referralError ? { referralError: priced.referralError } : {}),
    }
  }

  // POST /api/quote
  async function quote(payload) {
    return quoteAnswer(await priceTrip(payload?.trip || payload || {}))
  }

  // POST /api/referrals/validate
  async function validateReferral(payload = {}) {
    const code = normalizeReferralCode(typeof payload.code === 'string' ? payload.code : '')
    if (!code) throw fail('Enter a promo or referral code.', 400)
    if (!payload.trip || typeof payload.trip !== 'object') throw fail('Choose your dates and vehicle before applying a code.', 400)
    const priced = await priceTrip({ ...payload.trip, referralCode: code })
    if (priced.referralError) throw fail(priced.referralError, 400, { publicCode: 'PROMO_INVALID' })
    return { referral: publicReferral(priced.referral, priced.composed.quote) }
  }

  // ── Booking ────────────────────────────────────────────────────────────
  // The answers Next Gen keeps as booking fields in Nomora. A driver age that
  // is not a whole number is left out and written in the notes instead, so
  // Nomora never refuses a booking over it.
  function bookingFieldValues(input) {
    const age = Number(cleanLine(input.driverAge))
    return {
      passengers: boundedInteger(input.passengerCount, 1, 99),
      luggage: hasLuggageCount(input.luggageCount) ? boundedInteger(input.luggageCount, 0, 99) : undefined,
      driverAge: Number.isInteger(age) && age >= 16 && age <= 120 ? age : undefined,
      paymentMethod: ['Cash', 'Credit'].includes(input.paymentMethod) ? input.paymentMethod : undefined,
    }
  }

  // `fields` is what goes to the booking fields; null when they are not used
  // (see createBooking), and then every value is a line here as before.
  function bookingNotes({ input, flightNotBooked, composed, pickupSlug, returnSlug, pickupAddress, returnAddress, fields }) {
    const lines = []
    const add = (label, value) => { const text = cleanLine(value); if (text) lines.push(`${label}: ${text}`) }
    const cruisePickup = input.pickupLocation === CRUISE_TERMINAL
    if (!flightNotBooked && !cruisePickup) add('Airline', input.airline)
    // The staff asked for notes without dates and times: the flight number
    // goes to Nomora's own field, which tracks the landing. An arrival time
    // given without a flight number has no other place to go, so only then
    // does it stay as a line. A date alone is the form's pre-fill of the
    // pickup date and says nothing.
    if (!flightNotBooked && !cruisePickup && input.flightArrivalTime && !cleanLine(input.flightNumber, 100)) {
      add('Flight arrival', [input.flightArrivalDate, input.flightArrivalTime].filter(Boolean).join(' '))
    }
    if (flightNotBooked) lines.push('Flight: not booked yet, details pending')
    if (hasCruiseTerminal(input)) add('Cruise ship', input.cruiseShipName)
    if (fields?.driverAge === undefined) add('Driver age', input.driverAge)
    const cardFeeMissing = input.paymentMethod === 'Credit' && !composed.quote.cardFee.applied
    if (fields?.paymentMethod === undefined) {
      add('Payment method', cardFeeMissing ? 'Credit (card fee not added online)' : input.paymentMethod)
    } else if (cardFeeMissing) {
      lines.push('Card fee not added online')
    }
    if (input.returnAccommodationNotKnown === true) lines.push('Return accommodation: not decided yet')
    // Nomora's location field holds 200 characters. A longer name and address
    // is cut there and written here in full.
    if (pickupAddress?.cut) lines.push(`Pickup accommodation: ${pickupAddress.full}`)
    if (returnAddress?.cut) lines.push(`Return accommodation: ${returnAddress.full}`)
    if (!pickupSlug) add('Pickup option', input.pickupLocation)
    if (!returnSlug) add('Return option', input.returnLocation)
    if (input.preferredLanguage === 'Dutch') lines.push('Preferred language: Dutch')
    // The customer ticked the cancellation policy box on the website.
    if (input.cancellationPolicyAccepted === true) {
      const terms = cancellationTerms({ pickupDate: input.pickupDate, pickupTime: input.pickupTime, bookedAt: now() })
      const holiday = isHolidayPickup(input.pickupDate)
      const fee = holiday ? 'high season US$150 fee' : 'one day’s rental fee'
      // Aruba is UTC-4 all year: the free-until time in Aruba wall-clock time.
      const freeUntil = terms?.freeCancellationUntil
        ? new Date(Date.parse(terms.freeCancellationUntil) - 4 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
        : ''
      lines.push(terms?.cutoffHours === null
        ? `Cancellation policy agreed online: booked within 7 days, no free cancellation (${fee})`
        : `Cancellation policy agreed online: free cancellation until ${freeUntil} Aruba time, then ${fee}`)
    }
    if (!input.customerWhatsapp && input.customerPhone) lines.push('Contact: phone, no WhatsApp')
    if (composed.missingItems.length) add('Not charged online, item missing in Nomora', composed.missingItems.join(', '))
    // Luggage transfer the customer asked for that is not among the charged
    // items: the legs are written here, or the staff could not tell which.
    const luggageLegs = [input.luggageTransferPickup === true && 'at pickup', input.luggageTransferReturn === true && 'at return'].filter(Boolean)
    if (luggageLegs.length && !composed.addonDetails.some((addon) => addon.directions)) {
      lines.push(`Luggage transfer requested, not charged online: ${luggageLegs.join(' and ')}`)
    }
    // The customer's own words, last and without a label, so the notes read
    // like the staff's memo.
    const note = customerNote(input.notes)
    if (note) lines.push(note)
    return lines.join('\n')
  }

  // `asFields` false books without the booking fields: Nomora writes the
  // passenger and luggage counts into the notes itself, and the rest are
  // note lines.
  function classBookingBody({ input, flightNotBooked, priced, asFields = true }) {
    const { composed, vehicleClass, pickupSlug, returnSlug, trip } = priced
    const firstName = cleanLine(input.customerFirstName, 120) || cleanLine(input.customerName, 240).split(' ')[0] || ''
    const lastName = cleanLine(input.customerLastName, 120) || cleanLine(input.customerName, 240).split(' ').slice(1).join(' ')
    if (!firstName || !lastName) throw fail('First name and last name are required.', 400)
    const phone = cleanLine(input.customerWhatsapp || input.customerPhone, 40)
    if (!phone) throw fail(NOMORA_MESSAGES.phoneRequired, 400)
    const hotelPickup = /hotel\/airbnb/i.test(input.pickupLocation || '')
    const hotelReturn = /hotel\/airbnb/i.test(input.returnLocation || '')
    const pickupAddress = hotelPickup ? joinedAddress(input.pickupAccommodationName, input.pickupAccommodationAddress) : null
    // Nomora asks for an address at every hotel location. A customer who has
    // not picked the return hotel yet sends this text in its place, and staff
    // replace it once the customer says where.
    const returnAddress = !hotelReturn ? null
      : input.returnAccommodationNotKnown === true ? joinedAddress(RETURN_HOTEL_NOT_DECIDED, '')
        : joinedAddress(input.returnAccommodationName, input.returnAccommodationAddress)
    const language = { English: 'en', Spanish: 'es' }[input.preferredLanguage]
    const cruisePickup = input.pickupLocation === CRUISE_TERMINAL
    const flightNumber = flightNotBooked || cruisePickup ? '' : cleanLine(input.flightNumber, 100)
    // The form asks for the airline apart. Nomora reads its name ("Copa")
    // and stores the flight as CM768, which it can track; "768" alone it can't.
    const airline = flightNumber ? cleanLine(input.airline, 100) : ''
    const fields = bookingFieldValues(input)
    const { passengers, luggage } = fields
    const notes = bookingNotes({ input, flightNotBooked, composed, pickupSlug, returnSlug, pickupAddress, returnAddress, fields: asFields ? fields : null })
    const customFields = asFields
      ? Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined).map(([key, value]) => [NOMORA_BOOKING_FIELDS[key], value]))
      : {}
    return {
      vehicleClassSlug: vehicleClass,
      startDate: trip.pickupDate,
      startTime: trip.pickupTime,
      endDate: trip.returnDate,
      endTime: trip.returnTime,
      addons: composed.nomora.addons,
      customer: {
        firstName,
        lastName,
        email: String(input.customerEmail || '').trim(),
        phone,
        ...(notes ? { notes } : {}),
      },
      ...(composed.nomora.promoCodeId ? { promoCodeId: composed.nomora.promoCodeId } : {}),
      ...(composed.nomora.feeIds.length ? { feeIds: composed.nomora.feeIds } : {}),
      ...(pickupSlug ? { pickupLocationId: pickupSlug } : {}),
      ...(returnSlug ? { returnLocationId: returnSlug } : {}),
      ...(pickupAddress?.sent ? { pickupAddress: pickupAddress.sent } : {}),
      ...(returnAddress?.sent ? { returnAddress: returnAddress.sent } : {}),
      ...(language ? { language } : {}),
      ...(flightNumber ? { flightNumber } : {}),
      ...(airline ? { airline } : {}),
      ...(Object.keys(customFields).length ? { customFields } : {}),
      ...(!asFields && passengers !== undefined ? { numberOfPassengers: passengers } : {}),
      ...(!asFields && luggage !== undefined ? { luggageCount: luggage } : {}),
      // The total the customer approved. Nomora books nothing at another
      // amount and answers 409 STALE_PRICING instead.
      expectedTotal: composed.quote.total,
    }
  }

  async function sendBooking(body, headers) {
    try {
      return await client.createClassBooking(body, headers)
    } catch (error) {
      // The first request with this key is still running: wait once, as told.
      if (error instanceof NomoraError && error.status === 409 && error.retryAfterSeconds !== null) {
        await sleep(Math.min(MAX_RETRY_WAIT_MS, Math.max(0, error.retryAfterSeconds * 1000)))
        return client.createClassBooking(body, headers)
      }
      throw error
    }
  }

  // POST /api/bookings
  async function createBooking(payload, { clientIp = '' } = {}) {
    const { input, flightNotBooked } = validateBookingRequestInput(payload, now())
    const metaTracking = normalizeMetaTracking(payload?.tracking)
    if (input.referralCode !== undefined && typeof input.referralCode !== 'string') throw fail('Enter a valid promo or referral code.', 400)
    // The price is always recomputed here, from fresh reads of every input:
    // no cached quote, add-on list or promo answer. The browser's figures are
    // used for one thing only: to check the customer approved this total.
    const priced = await priceTrip(input, { fresh: true })
    const { composed, car, referral } = priced
    const quote = composed.quote
    if (priced.trip.referralCode && priced.referralError) throw fail(priced.referralError, 409, { publicCode: 'PROMO_INVALID' })
    if (priced.trip.referralCode && input.quotedVehicleDiscount !== undefined
      && (!Number.isFinite(Number(input.quotedVehicleDiscount)) || Math.abs(Number(input.quotedVehicleDiscount) - quote.vehicleDiscount) > 0.001)) {
      throw fail(NOMORA_MESSAGES.discountChanged, 409, { publicCode: 'DISCOUNT_CHANGED' })
    }
    // The total the customer saw at review, to the cent. If the price moved
    // since, nothing is booked: the form gets the new quote and the customer
    // confirms again. Nomora enforces the same total (`expectedTotal`).
    const approvedTotal = Number(input.totalPrice)
    if (input.totalPrice === undefined || input.totalPrice === null || input.totalPrice === ''
      || !Number.isFinite(approvedTotal) || cents(approvedTotal) !== cents(quote.total)) {
      throw fail(NOMORA_MESSAGES.priceChanged, 409, { publicCode: 'PRICE_CHANGED', publicBody: quoteAnswer(priced) })
    }
    const body = classBookingBody({ input, flightNotBooked, priced })
    const requestId = String(input.id || '').trim()
    const idempotencyKey = idempotencyKeyPattern.test(requestId) ? requestId : uuid()

    let answer
    let replayed = false
    try {
      const headers = { idempotencyKey, clientIp: cleanLine(clientIp, 80) }
      ;({ answer, replayed } = await sendBooking(body, headers).catch(async (error) => {
        if (!('customFields' in body) || !(error instanceof NomoraError)) throw error
        const fieldless = () => sendBooking(classBookingBody({ input, flightNotBooked, priced, asFields: false }), headers)
        // Nomora refused a booking field answer, say an option renamed there.
        // It booked nothing and freed the key: book again without the
        // fields, their values back in the notes, rather than lose the booking.
        if (error.status === 400 && error.body?.definitionId) {
          logError('nomora_booking_field_refused', { code: error.code, definitionId: error.body.definitionId, requestId: idempotencyKey })
          return fieldless()
        }
        // The key is bound to another body: an earlier try of this same
        // submission may have been booked without the fields, its answer
        // lost. Sending that body again replays the booking. If that fails
        // too (an edited submission, Nomora down), the customer gets the
        // reused-key answer, which is what Nomora said first.
        if (error.code === 'IDEMPOTENCY_KEY_REUSED') {
          try {
            return await fieldless()
          } catch (replayError) {
            logError('nomora_booking_fieldless_replay_failed', { status: replayError.status, code: replayError.code, requestId: idempotencyKey })
            throw error
          }
        }
        throw error
      }))
    } catch (error) {
      logError('nomora_booking_refused', { status: error.status, code: error.code, reason: error.message, requestId: idempotencyKey })
      if (error instanceof NomoraError && error.status === 409 && error.code === 'STALE_PRICING') {
        // Nomora would save another amount than the customer approved, so it
        // booked nothing. Price the trip once more, fresh, and hand the form
        // the new quote, as for this Worker's own check.
        const repriced = await priceTrip(input, { fresh: true })
        if (cents(repriced.composed.quote.total) === cents(quote.total)) {
          // The same total again, which Nomora does not accept: this site and
          // Nomora price the trip differently, and no quote from here can be
          // approved. Refuse plainly instead of asking the customer in a loop.
          logError('nomora_total_mismatch', { quoted: quote.total, nomora: error.body?.totalPrice, requestId: idempotencyKey })
          throw fail(NOMORA_MESSAGES.refused, 409, { publicCode: 'PRICE_UNCONFIRMED' })
        }
        throw fail(NOMORA_MESSAGES.priceChanged, 409, { publicCode: 'PRICE_CHANGED', publicBody: quoteAnswer(repriced) })
      }
      throw customerErrorFromNomora(error, { booking: true })
    }
    // Only a confirmed booking with a reference is a success.
    if (answer?.success !== true || !answer.bookingReference) {
      logError('nomora_booking_unconfirmed', { requestId: idempotencyKey })
      throw fail(NOMORA_MESSAGES.notSent, 502, { publicCode: 'NOMORA_UNAVAILABLE' })
    }

    // Nomora refuses to save another total than `expectedTotal`, so the saved
    // total is the approved one. The last defence, for a Nomora that answers
    // 201 with another total all the same (a version without `expectedTotal`):
    // the receipt shows Nomora's figure and one "Price adjustment" row carries
    // the difference, so the rows still add up to the total.
    const savedTotal = Number(answer.totalPrice)
    const hasSavedTotal = answer.totalPrice !== undefined && answer.totalPrice !== null && Number.isFinite(savedTotal)
    const adjustment = hasSavedTotal ? round2(savedTotal - quote.total) : 0
    if (adjustment !== 0) {
      logError('nomora_total_mismatch', { bookingReference: answer.bookingReference, quoted: quote.total, saved: savedTotal })
    }
    const receiptLines = adjustment !== 0
      ? [...quote.lineItems, { type: 'fee', label: 'Price adjustment', quantity: 1, unitPrice: adjustment, total: adjustment }]
      : quote.lineItems
    // What Nomora made of it. An inquiry holds no car and gets no email.
    const requestKind = answer.kind === 'inquiry' ? 'inquiry' : answer.kind === 'booking' ? 'booking' : 'request'
    const createdAt = now().toISOString()
    const cruisePickup = input.pickupLocation === CRUISE_TERMINAL
    const {
      // Whatever the browser computed is dropped; the lines below replace it.
      id: _requestId, quotedVehicleDiscount: _quoted, events: _events, emailState: _emailState, ...entered
    } = input
    const booking = {
      ...entered,
      ...accommodationDetails(input),
      id: String(answer.bookingReference),
      requestKind,
      nomoraBookingId: answer.bookingId ? String(answer.bookingId) : undefined,
      websiteRequestId: idempotencyKey,
      pricingSource: 'nomora',
      status: 'pending',
      source: 'website',
      createdAt,
      updatedAt: createdAt,
      vehicleName: car.name,
      vehiclePricePerDay: quote.dailyRates[0]?.rate ?? Number(car.pricePerDay),
      days: quote.actualRentalDays,
      actualRentalDays: quote.actualRentalDays,
      vehicleDaysTotal: quote.vehicleDaysTotal,
      minimumRentalCharge: quote.minimumRentalCharge,
      minimumChargeAdjustment: quote.minimumChargeAdjustment,
      minimumChargeApplied: quote.minimumChargeApplied,
      dailyRates: quote.dailyRates,
      cancellationCharge: quote.cancellationCharge,
      carTotal: quote.vehicleRentalTotal,
      vehicleRentalAfterDiscount: quote.vehicleRentalAfterDiscount,
      vehicleDiscount: quote.vehicleDiscount,
      referralCode: referral?.code || undefined,
      referral: referral ? { partnerName: referral.name, code: referral.code, discountAmount: quote.vehicleDiscount } : null,
      hourlyRate: quote.hourlyRate,
      gracePeriodHours: quote.gracePeriodHours,
      freeGraceHours: quote.freeGraceHours,
      billableExtraHours: quote.billableExtraHours,
      hourlyTotal: quote.hourlyTotal,
      hourlyDailyMaximumApplied: false,
      hotelPickupFee: quote.hotelPickupFee,
      hotelDeliveryFee: quote.hotelDeliveryFee,
      luggageTransferPickup: priced.trip.luggageTransferPickup,
      luggageTransferReturn: priced.trip.luggageTransferReturn,
      under25FeePerDay: quote.under25FeePerDay,
      under25FeeTotal: quote.under25FeeTotal,
      addons: composed.addonDetails.map((addon) => addon.id),
      addonQuantities: Object.fromEntries(composed.addonDetails.map((addon) => [addon.id, addon.quantity])),
      addonDetails: composed.addonDetails,
      addonTotalPrice: quote.addonTotal,
      creditCardFee: quote.creditCardFee,
      pricingLineItems: receiptLines,
      subtotalPrice: quote.subtotal,
      estimatedTax: quote.estimatedTax,
      taxRatePercent: quote.taxRatePercent,
      totalPrice: adjustment !== 0 ? savedTotal : quote.total,
      ...(adjustment !== 0 ? { priceAdjustment: adjustment } : {}),
      afterHoursPickup: isAfterHoursTime(input.pickupTime),
      afterHoursDropoff: isAfterHoursTime(priced.trip.returnTime),
      cancellationPolicy: cancellationTerms({ pickupDate: input.pickupDate, pickupTime: input.pickupTime, bookedAt: now() }),
      cruiseShipName: hasCruiseTerminal(input) ? String(input.cruiseShipName || '').trim() || undefined : undefined,
      luggageCount: hasLuggageCount(input.luggageCount) ? Number(input.luggageCount) : undefined,
      flightNotBooked,
      flightArrivalDate: cruisePickup ? undefined : input.flightArrivalDate,
      flightArrivalTime: cruisePickup ? undefined : input.flightArrivalTime,
      flightNumber: flightNotBooked || cruisePickup ? undefined : String(input.flightNumber || '').trim() || undefined,
      airline: flightNotBooked || cruisePickup ? undefined : String(input.airline || '').trim() || undefined,
      notes: String(input.notes || '').trim() || undefined,
      ...(metaTracking ? { metaMarketingConsent: true, metaLeadEventId: metaTracking.eventId } : {}),
    }

    // The GA and Meta "lead" events fire as before; Nomora sends the emails.
    // A replayed answer is a booking these events already went out for, when
    // its first request was answered: nothing is sent again.
    if (analytics?.trackBookingRequestCreated && !replayed) {
      const task = Promise.resolve()
        // An empty object, not null: the Meta sender reads fields off it.
        .then(() => analytics.trackBookingRequestCreated(booking, metaTracking || {}))
        .catch((error) => console.warn(`Booking analytics failed: ${error.message}`))
      if (defer) defer(task)
      else await task
    }
    return booking
  }

  return { publicSiteData, availability, quote, validateReferral, createBooking }
}
