// Nomora as the backend for prices, the add-on catalogue, promo codes,
// availability and bookings. The Worker builds one of these per request when
// the NOMORA_BACKEND switch is on; with the switch off none of this code runs.

import { accommodationDetails } from '../src/lib/accommodationDetails.js'
import { isLuggageTransferAddon } from '../src/lib/addonPricing.js'
import { CRUISE_TERMINAL, hasCruiseTerminal } from '../src/lib/bookingLocations.js'
import { cancellationTerms } from '../src/lib/cancellationPolicy.js'
import { hasLuggageCount } from '../src/lib/luggageRequirements.js'
import { normalizePartners, normalizeReferralCode } from '../src/lib/referrals.js'
import { isAfterHoursTime, validateRentalDates } from '../src/lib/rentalPricing.js'
import { normalizeMetaTracking, validateBookingRequestInput } from './bookingService.mjs'
import { NomoraError } from './nomoraClient.mjs'
import {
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
  invalidFee: 'We could not add the card processing fee to this request. Please contact us to reserve.',
  inProgress: 'Your booking request is still being processed. Please wait a moment and try again.',
  tooMany: 'We are receiving too many booking requests right now. Please try again in a few minutes.',
  changed: 'Your booking details changed since your last attempt. Please review the total and send it again.',
  promoInvalid: 'This promo or referral code is invalid or no longer active.',
  discountChanged: 'The discount has changed. Please apply your code again and review the updated total.',
  vehicleUnavailable: 'Selected vehicle is not available.',
  phoneRequired: 'A WhatsApp or phone number is required.',
}

function fail(message, statusCode, extra = {}) {
  return Object.assign(new Error(message), { statusCode, expose: true, ...extra })
}

function logError(message, details = {}) {
  console.error(JSON.stringify({ level: 'error', message, ...details }))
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

function joinedAddress(name, address) {
  return [cleanLine(name, 200), cleanLine(address, 240)].filter(Boolean).join(', ').slice(0, 200)
}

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

// What Nomora refused, as the customer should hear it. Never a success.
export function customerErrorFromNomora(error, { booking = false } = {}) {
  if (!(error instanceof NomoraError)) return error
  const retryAfter = error.retryAfterSeconds
  if (error.network || error.status >= 500) {
    return fail(booking ? NOMORA_MESSAGES.notSent : NOMORA_MESSAGES.unavailable, 502, { publicCode: 'NOMORA_UNAVAILABLE' })
  }
  if (error.status === 401 || error.status === 403 || error.status === 404) {
    return fail(NOMORA_MESSAGES.offline, 503, { publicCode: 'NOMORA_REFUSED_ACCESS' })
  }
  if (error.status === 429) return fail(NOMORA_MESSAGES.tooMany, 429, { publicCode: 'TOO_MANY_BOOKINGS', retryAfter })
  if (error.status === 422 && error.code === 'IDEMPOTENCY_KEY_REUSED') return fail(NOMORA_MESSAGES.changed, 409, { publicCode: 'IDEMPOTENCY_KEY_REUSED' })
  if (error.status === 409 && error.code === 'IDEMPOTENCY_KEY_IN_PROGRESS') return fail(NOMORA_MESSAGES.inProgress, 409, { publicCode: error.code, retryAfter })
  if (error.status === 409) return fail(error.message, 409, { publicCode: error.code || 'CONFLICT', retryAfter })
  if (error.status === 400 && error.code === 'BOOKING_RULES') return fail(NOMORA_MESSAGES.bookingRules, 400, { publicCode: 'BOOKING_RULES' })
  if (error.status === 400 && error.code === 'PICKUP_IN_PAST') return fail(NOMORA_MESSAGES.pickupInPast, 400, { publicCode: 'PICKUP_IN_PAST' })
  if (error.status === 400 && error.code === 'INVALID_FEE') return fail(NOMORA_MESSAGES.invalidFee, 400, { publicCode: 'INVALID_FEE' })
  if (error.status === 400 && /^promo code not found$/i.test(error.message)) return fail(NOMORA_MESSAGES.promoInvalid, 400, { publicCode: 'PROMO_INVALID' })
  if (error.status === 400) return fail(error.message || 'Request failed.', 400, { publicCode: error.code || 'REFUSED' })
  return fail(booking ? NOMORA_MESSAGES.notSent : NOMORA_MESSAGES.unavailable, 502, { publicCode: 'NOMORA_UNAVAILABLE' })
}

function promoRefusalMessage(reason) {
  return /not found|not active|not yet active|expired|usage limit|invalid discount/i.test(String(reason || ''))
    ? NOMORA_MESSAGES.promoInvalid
    : cleanLine(reason, 240) || NOMORA_MESSAGES.promoInvalid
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

  function readPricing({ vehicleClass, start, end, pickupSlug, returnSlug }, { fresh = false } = {}) {
    return cache.get(`${scope}|quote|${vehicleClass}|${start}|${end}|${pickupSlug}|${returnSlug}`, {
      ttlMs: QUOTE_TTL_MS,
      fresh,
      load: () => client.pricingQuote({ vehicleClass, startDate: start, endDate: end, pickupLocationSlug: pickupSlug, returnLocationSlug: returnSlug }),
    })
  }

  function readBookingConfig(vehicleClass) {
    return cache.get(`${scope}|config|${vehicleClass}`, {
      ttlMs: CATALOGUE_TTL_MS,
      staleMs: CATALOGUE_STALE_MS,
      load: () => client.bookingConfig(vehicleClass),
    })
  }

  function readClasses() {
    return cache.get(`${scope}|classes`, {
      ttlMs: CATALOGUE_TTL_MS,
      staleMs: CATALOGUE_STALE_MS,
      load: () => client.vehicleClasses(),
    })
  }

  function mappedCars(siteData) {
    return (siteData?.cars || [])
      .filter((car) => car.status === 'active')
      .map((car) => ({ car, vehicleClass: nomoraClassForCar(car, config.classByCarId) }))
      .filter((entry) => entry.vehicleClass)
  }

  // ── Catalogue ──────────────────────────────────────────────────────────
  // Takes the public site data and lays Nomora's cars, add-ons and service
  // prices over it. Settings text and the fields Nomora lacks stay as stored.
  async function publicSiteData(publicData, siteData) {
    const cars = mappedCars(siteData)
    const referenceClass = cars[0]?.vehicleClass
    const [classes, bookingConfig] = await Promise.all([
      readClasses().catch((error) => { logError('nomora_catalogue_unavailable', { part: 'vehicle-classes', reason: error.message, status: error.status }); return null }),
      referenceClass
        ? readBookingConfig(referenceClass).catch((error) => { logError('nomora_catalogue_unavailable', { part: 'booking-config', reason: error.message, status: error.status }); return null })
        : null,
    ])
    const equipment = Array.isArray(bookingConfig?.equipment) ? bookingConfig.equipment : null
    const priceOf = (name) => {
      const item = equipment ? findNomoraItem(equipment, name) : null
      const price = Number(item?.pricePerDay)
      return item && Number.isFinite(price) ? round2(price) : null
    }
    const under25Price = priceOf(NOMORA_RULE_ITEMS.under25)

    const nextCars = publicData.cars.map((car) => {
      const vehicleClass = nomoraClassForCar(car, config.classByCarId)
      const listed = (classes || []).find((entry) => entry?.slug === vehicleClass)
      const lowest = Number(listed?.minPricePerDay)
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
          pricePerDay: Number.isFinite(lowest) && lowest > 0 ? lowest : car.pricePerDay,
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
    if (!datePattern.test(String(pickup || '')) || !datePattern.test(String(ret || '')) || !validateRentalDates(pickup, ret).valid) {
      throw fail('The return date must be at least 1 day after pickup.', 400)
    }
    const startTime = timePattern.test(String(pickupTime || '')) ? pickupTime : '08:00'
    const endTime = timePattern.test(String(returnTime || '')) ? returnTime : startTime
    const start = wallClock(pickup, startTime)
    const end = wallClock(ret, endTime)
    return cache.get(`${scope}|availability|${start}|${end}`, {
      ttlMs: AVAILABILITY_TTL_MS,
      load: async () => {
        const cars = mappedCars(await getSiteData())
        const [classes, ...quotes] = await Promise.all([
          client.vehicleClasses({ startDate: start, endDate: end }).catch((error) => {
            logError('nomora_availability_unavailable', { reason: error.message, status: error.status })
            return null
          }),
          ...cars.map(({ vehicleClass }) => readPricing({ vehicleClass, start, end, pickupSlug: '', returnSlug: '' }).catch(() => null)),
        ])
        if (!classes && quotes.every((quote) => !quote)) throw new NomoraError('Nomora availability and prices are both unavailable.', { network: true })
        return {
          pickup,
          return: ret,
          cars: cars.map(({ car, vehicleClass }, index) => {
            const listed = (classes || []).find((entry) => entry?.slug === vehicleClass)
            const firstDay = (quotes[index]?.quote?.perUnitBreakdown || []).find((entry) => entry?.date !== 'hourly')
            const rate = Number(firstDay?.effectiveRate)
            return {
              id: car.id,
              dailyRate: Number.isFinite(rate) && rate > 0 ? round2(rate) : null,
              // Sold out means the class has cars and none is free. A class
              // Nomora does not list has no cars yet and stays requestable.
              soldOut: Boolean(listed) && Number(listed.totalCount) > 0 && (listed.isAvailable === false || Number(listed.availableCount) <= 0),
            }
          }),
        }
      },
    }).catch((error) => { throw customerErrorFromNomora(error) })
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
    if (!datePattern.test(trip.pickupDate) || !datePattern.test(trip.returnDate) || !validateRentalDates(trip.pickupDate, trip.returnDate).valid) {
      throw fail('Rental duration must be at least 1 day.', 400)
    }
    if (!timePattern.test(trip.pickupTime) || !timePattern.test(trip.returnTime)) throw fail('Choose valid pickup and return times.', 400)
    if (trip.referralCode.length > 50) throw fail('Enter a valid promo or referral code.', 400)
    return trip
  }

  async function resolvePromo({ trip, vehicleClass, start, end, vehicleCharge, fullTotal, partners }) {
    const typed = trip.referralCode
    const partner = normalizePartners(partners).find((item) => item.code === typed) || null
    // A partner's high season: the discount is off, the referral still counts.
    const blackout = Boolean(partner) && partner.discountBlackouts.some((range) => trip.pickupDate >= range.startDate && trip.pickupDate <= range.endDate)
    const twin = blackout ? config.twinCodes[typed] || '' : ''
    const sentCode = twin || typed
    const answer = await cache.get(`${scope}|promo|${sentCode}|${vehicleClass}|${start}|${end}|${vehicleCharge}`, {
      ttlMs: PROMO_TTL_MS,
      load: () => client.validatePromo({ code: sentCode, classSlug: vehicleClass, subtotal: fullTotal, rentalSubtotal: vehicleCharge, bookingStart: start, bookingEnd: end }),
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
        readBookingConfig(vehicleClass),
      ])
    } catch (error) {
      logError('nomora_quote_failed', { vehicleClass, reason: error.message, status: error.status })
      throw customerErrorFromNomora(error)
    }
    if (!pricing?.quote) {
      logError('nomora_quote_failed', { vehicleClass, reason: 'answer without a quote' })
      throw fail(NOMORA_MESSAGES.unavailable, 502, { publicCode: 'NOMORA_UNAVAILABLE' })
    }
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
          partners: siteData?.partners,
        })
      } catch (error) {
        logError('nomora_promo_failed', { reason: error.message, status: error.status })
        throw customerErrorFromNomora(error)
      }
      if (resolved.error) referralError = resolved.error
      else {
        composed = composeNomoraQuote({ ...base, promo: resolved.promo })
        referral = resolved.promo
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

  // POST /api/quote
  async function quote(payload) {
    const priced = await priceTrip(payload?.trip || payload || {})
    const { composed } = priced
    return {
      quote: composed.quote,
      addonDetails: composed.addonDetails,
      notices: composed.notices,
      referral: publicReferral(priced.referral, composed.quote),
      ...(priced.referralError ? { referralError: priced.referralError } : {}),
    }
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
  function bookingNotes({ input, flightNotBooked, composed, pickupSlug, returnSlug }) {
    const lines = []
    const add = (label, value) => { const text = cleanLine(value); if (text) lines.push(`${label}: ${text}`) }
    const cruisePickup = input.pickupLocation === CRUISE_TERMINAL
    if (!flightNotBooked && !cruisePickup) add('Airline', input.airline)
    // The form pre-fills the arrival date with the pickup date, so it only
    // counts when a time came with it or the pickup is at the airport.
    if (!cruisePickup && (input.flightArrivalTime || /airport/i.test(input.pickupLocation || ''))) {
      add('Flight arrival', [input.flightArrivalDate, input.flightArrivalTime].filter(Boolean).join(' '))
    }
    if (flightNotBooked) lines.push('Flight: not booked yet, details pending')
    if (hasCruiseTerminal(input)) add('Cruise ship', input.cruiseShipName)
    add('Driver age', input.driverAge)
    const cardFee = composed.quote.cardFee
    add('Payment method', input.paymentMethod === 'Credit' && !cardFee.applied ? 'Credit (card fee not added online)' : input.paymentMethod)
    if (input.returnAccommodationNotKnown === true) lines.push('Return accommodation: not decided yet')
    if (!pickupSlug) add('Pickup option', input.pickupLocation)
    if (!returnSlug) add('Return option', input.returnLocation)
    if (input.preferredLanguage === 'Dutch') lines.push('Preferred language: Dutch')
    if (!input.customerWhatsapp && input.customerPhone) lines.push('Contact: phone, no WhatsApp')
    if (composed.missingItems.length) add('Not charged online, item missing in Nomora', composed.missingItems.join(', '))
    add('Customer note', String(input.notes || '').slice(0, 1000))
    const lastTouch = input.attribution?.last_touch || {}
    add('Source', [lastTouch.source, lastTouch.medium].map((value) => cleanLine(value, 80)).filter(Boolean).join(' / '))
    add('Campaign', cleanLine(lastTouch.campaign, 100))
    return lines.join('\n')
  }

  function classBookingBody({ input, flightNotBooked, priced }) {
    const { composed, vehicleClass, pickupSlug, returnSlug, trip } = priced
    const firstName = cleanLine(input.customerFirstName, 120) || cleanLine(input.customerName, 240).split(' ')[0] || ''
    const lastName = cleanLine(input.customerLastName, 120) || cleanLine(input.customerName, 240).split(' ').slice(1).join(' ')
    if (!firstName || !lastName) throw fail('First name and last name are required.', 400)
    const phone = cleanLine(input.customerWhatsapp || input.customerPhone, 40)
    if (!phone) throw fail(NOMORA_MESSAGES.phoneRequired, 400)
    const hotelPickup = /hotel\/airbnb/i.test(input.pickupLocation || '')
    const hotelReturn = /hotel\/airbnb/i.test(input.returnLocation || '')
    const pickupAddress = hotelPickup ? joinedAddress(input.pickupAccommodationName, input.pickupAccommodationAddress) : ''
    const returnAddress = hotelReturn && input.returnAccommodationNotKnown !== true ? joinedAddress(input.returnAccommodationName, input.returnAccommodationAddress) : ''
    const language = { English: 'en', Spanish: 'es' }[input.preferredLanguage]
    const cruisePickup = input.pickupLocation === CRUISE_TERMINAL
    const flightNumber = flightNotBooked || cruisePickup ? '' : cleanLine(input.flightNumber, 100)
    const passengers = boundedInteger(input.passengerCount, 1, 99)
    const luggage = hasLuggageCount(input.luggageCount) ? boundedInteger(input.luggageCount, 0, 99) : undefined
    const notes = bookingNotes({ input, flightNotBooked, composed, pickupSlug, returnSlug })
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
      ...(pickupAddress ? { pickupAddress } : {}),
      ...(returnAddress ? { returnAddress } : {}),
      ...(language ? { language } : {}),
      ...(flightNumber ? { flightNumber } : {}),
      ...(passengers !== undefined ? { numberOfPassengers: passengers } : {}),
      ...(luggage !== undefined ? { luggageCount: luggage } : {}),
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
    // The price is always recomputed here; the browser's figures are ignored.
    const priced = await priceTrip(input, { fresh: true })
    const { composed, car, referral } = priced
    const quote = composed.quote
    if (priced.trip.referralCode && priced.referralError) throw fail(priced.referralError, 409, { publicCode: 'PROMO_INVALID' })
    if (priced.trip.referralCode && input.quotedVehicleDiscount !== undefined
      && (!Number.isFinite(Number(input.quotedVehicleDiscount)) || Math.abs(Number(input.quotedVehicleDiscount) - quote.vehicleDiscount) > 0.001)) {
      throw fail(NOMORA_MESSAGES.discountChanged, 409, { publicCode: 'DISCOUNT_CHANGED' })
    }
    const body = classBookingBody({ input, flightNotBooked, priced })
    const requestId = String(input.id || '').trim()
    const idempotencyKey = idempotencyKeyPattern.test(requestId) ? requestId : uuid()

    let answer
    try {
      answer = await sendBooking(body, { idempotencyKey, clientIp: cleanLine(clientIp, 80) })
    } catch (error) {
      logError('nomora_booking_refused', { status: error.status, code: error.code, reason: error.message, requestId: idempotencyKey })
      throw customerErrorFromNomora(error, { booking: true })
    }
    // Only a confirmed booking with a reference is a success.
    if (answer?.success !== true || !answer.bookingReference) {
      logError('nomora_booking_unconfirmed', { requestId: idempotencyKey })
      throw fail(NOMORA_MESSAGES.notSent, 502, { publicCode: 'NOMORA_UNAVAILABLE' })
    }

    // Nomora's figures win. A difference means this site's arithmetic drifted.
    const savedTotal = Number(answer.totalPrice)
    const hasSavedTotal = answer.totalPrice !== undefined && Number.isFinite(savedTotal)
    const totalDiffers = hasSavedTotal && Math.abs(savedTotal - quote.total) > 0.01
    if (totalDiffers) {
      logError('nomora_total_mismatch', { bookingReference: answer.bookingReference, quoted: quote.total, saved: savedTotal })
    }
    const savedFees = Array.isArray(answer.fees) ? answer.fees : null
    const savedCardFee = savedFees && config.cardFeeId
      ? savedFees.find((fee) => String(fee?.feeId || '').toLowerCase() === config.cardFeeId)
      : null
    const savedVat = answer.vatOnTop && typeof answer.vatOnTop === 'object' ? answer.vatOnTop : null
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
      creditCardFee: savedCardFee && Number.isFinite(Number(savedCardFee.amount)) ? Number(savedCardFee.amount) : quote.creditCardFee,
      pricingLineItems: quote.lineItems,
      subtotalPrice: totalDiffers && Number.isFinite(Number(savedVat?.netTotal)) ? Number(savedVat.netTotal) : quote.subtotal,
      estimatedTax: totalDiffers && Number.isFinite(Number(savedVat?.vatAmount)) ? Number(savedVat.vatAmount) : quote.estimatedTax,
      totalPrice: hasSavedTotal ? savedTotal : quote.total,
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

    // The GA and Meta "lead" events fire as before. Nomora sends the emails.
    if (analytics?.trackBookingRequestCreated) {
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
