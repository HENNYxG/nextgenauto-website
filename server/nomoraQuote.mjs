// Turns Nomora's answers into the quote object the booking form already
// renders (the fields calculateRentalQuote returns), and into the add-ons,
// fees and promo code a booking carries to Nomora. No network access here.
//
// The money is Nomora's: the vehicle charge and its day and hour lines come
// from pricing-quote, add-on lines from its addonRates, tax and fees in the
// order class-booking computes them (see nomoraMoney.mjs). The site's own
// rules decide only which Nomora add-ons go on the booking.
//
// The minimum rental charge comes one of two ways. Once the vehicle class has
// a minimum in Nomora, the quote carries it (`minimumRentalCharge`), Nomora
// adds the top-up to the vehicle charge itself and stops promo codes at the
// minimum; the site only prints it. Until then the site's own minimum
// (settings.minimumRentalCharge) is topped up with the "Minimum rental
// charge" add-on, as before.
//
// Row labels: a row that the site's own formula also prints (vehicle days,
// free hours, the minimum line, hotel delivery and collection, luggage) keeps
// that wording. Paid hours, the after-hours row and the add-on rows have a
// wording of their own here, so that their Spanish and Dutch entries in
// src/lib/i18n.js can never touch a row of the switch-off site.

import { AFTER_HOURS_ADDON_ID } from '../src/lib/addonPricing.js'
import { afterHoursSelectionCount, validateRentalDates } from '../src/lib/rentalPricing.js'
import { normalizeServiceSettings } from '../src/lib/servicePricing.js'
import { NOMORA_CUSTOMER_ADDONS, NOMORA_RULE_ITEMS, findNomoraItem } from './nomoraConfig.mjs'
import { applyVatOnTop, priceQuotableFees, promoDiscountAmount, quoteFeeBaseAmounts, quotedFeesTotal, round2 } from './nomoraMoney.mjs'

const HOTEL_DELIVERY_PICKUP = 'Hotel/Airbnb Drop Off'
const HOTEL_COLLECTION_RETURN = /^hotel\/airbnb pick[- ]?up$/i
const MAX_ADDON_QUANTITY = 99
const MAX_MINIMUM_QUANTITY = 100000

// A site charge whose Nomora item is missing is not in the total. The customer
// reads which one, and that the team will price it. English here; i18n.js
// holds the Spanish and Dutch.
export const UNPRICED_RULE_NOTICES = {
  under25: 'The under-25 fee is not included in this total. Our team will confirm its price.',
  afterHours: 'The after-hours fee is not included in this total. Our team will confirm its price.',
  hotelDelivery: 'Hotel delivery is not included in this total. Our team will confirm its price.',
  hotelCollection: 'Hotel collection is not included in this total. Our team will confirm its price.',
  luggage: 'Luggage transfer is not included in this total. Our team will confirm its price.',
  minimumCharge: 'The minimum rental charge is not included in this total. Our team will confirm its price.',
}

// "185" for a whole amount, "185.50" otherwise: the figures a label quotes.
function money(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

function timeMinutes(value) {
  const match = String(value || '').match(/^(\d{2}):(\d{2})$/)
  return match ? (Number(match[1]) * 60) + Number(match[2]) : 0
}

function seasonFor(settings, date) {
  return normalizeServiceSettings(settings).hotelServiceSeasons
    .find((range) => range.enabled && date >= range.startDate && date <= range.endDate) || null
}

// Consecutive days at one rate become one line, as the site has always shown.
function groupDailyRates(dailyRates) {
  return dailyRates.reduce((groups, entry) => {
    const previous = groups.at(-1)
    if (previous && previous.rate === entry.rate) {
      previous.quantity += 1
      previous.endDate = entry.date
      previous.total = round2(previous.quantity * previous.rate)
      return groups
    }
    groups.push({ startDate: entry.date, endDate: entry.date, rate: entry.rate, quantity: 1, total: entry.rate })
    return groups
  }, [])
}

export function composeNomoraQuote({
  trip = {},
  car = {},
  selectedAddonIds = [],
  addonQuantities = {},
  pricing = {},
  equipment = [],
  settings = {},
  promo = null,
  cardFeeId = '',
  luggageAddonId = 'luggage-transfer',
  // The class's rate for one day, given when the rental itself has no day row.
  dayRate = 0,
} = {}) {
  const nomoraQuote = pricing.quote || {}
  const addonRates = pricing.addonRates || {}
  const breakdown = Array.isArray(nomoraQuote.perUnitBreakdown) ? nomoraQuote.perUnitBreakdown : []
  const dayEntries = breakdown.filter((entry) => entry?.date !== 'hourly')
  const hourEntries = breakdown.filter((entry) => entry?.date === 'hourly')
  const vehicleBaseCharge = round2(nomoraQuote.vehicleBaseCharge)
  // The class minimum Nomora applies itself. Its top-up is inside
  // vehicleBaseCharge, not in the day and hour lines: the days and hours are
  // read from the charge without it.
  const nomoraMinimum = round2(nomoraQuote.minimumRentalCharge)
  const nomoraAppliesMinimum = nomoraMinimum > 0
  const nomoraTopUp = nomoraAppliesMinimum ? Math.max(0, round2(nomoraQuote.minimumChargeTopUp)) : 0
  const vehicleCharge = round2(vehicleBaseCharge - nomoraTopUp)
  const addonDays = Math.max(1, Number(nomoraQuote.addonBillableDays ?? nomoraQuote.unitQuantity) || 1)
  const calendarDays = validateRentalDates(trip.pickupDate, trip.returnDate, { sameDay: true }).rentalDays

  // ── Vehicle: days and hours as Nomora priced them ──
  const dailyRates = dayEntries.map((entry) => ({ date: String(entry.date), rate: round2(entry.effectiveRate) }))
  const hasDays = dailyRates.length > 0
  const vehicleDaysTotal = !hasDays ? 0
    : nomoraQuote.billingUnit === 'mixed' && Number.isFinite(Number(nomoraQuote.dailyBaseCharge))
      ? round2(nomoraQuote.dailyBaseCharge)
      : hourEntries.length > 0 ? round2(dailyRates.reduce((sum, entry) => sum + entry.rate, 0)) : vehicleCharge
  const hourlyTotal = round2(vehicleCharge - vehicleDaysTotal)
  const billableExtraHours = hourEntries.length
  const hourlyRate = round2(nomoraQuote.quotedHourlyRate ?? hourEntries[0]?.effectiveRate ?? 0)
  const actualRentalDays = hasDays ? dailyRates.length : addonDays
  // The class's minimum length (the Jeep: 3 days). Nomora prices a shorter trip
  // as that many days; the form then tells the customer why.
  const minimumRentalDays = Math.max(1, Math.round(Number(nomoraQuote.minRentalDays)) || 1)
  const minimumDaysApplied = hasDays && calendarDays >= 1 && minimumRentalDays > calendarDays && dailyRates.length >= minimumRentalDays
  // The hours of a day trip are the day itself, not hours on top of it.
  const laterMinutes = trip.pickupDate === trip.returnDate ? 0 : Math.max(0, timeMinutes(trip.returnTime) - timeMinutes(trip.pickupTime))
  const hoursPastPickupTime = laterMinutes > 0 ? Math.ceil(laterMinutes / 60) : 0
  // Hours Nomora rolled into a further day are neither free nor hourly.
  const hoursBecameDay = hasDays && dailyRates.length > calendarDays
  const extraHours = !hasDays ? billableExtraHours : hoursBecameDay ? 0 : Math.max(hoursPastPickupTime, billableExtraHours)
  // With paid hours on the quote, the rest of the later hours were free. With
  // none, only a return inside the usual grace period is shown as free hours;
  // a longer gap that Nomora did not bill is left unexplained, not invented.
  const usualGraceHours = Math.max(0, Number(car.gracePeriodHours ?? 2) || 0)
  const unbilledHours = Math.max(0, extraHours - billableExtraHours)
  const freeGraceHours = !hasDays ? 0 : billableExtraHours > 0 || unbilledHours <= usualGraceHours ? unbilledHours : 0

  // ── Add-ons sent to Nomora, each priced by Nomora's own line formula ──
  const nomoraAddons = new Map()
  const missingItems = []
  const notices = []
  // Rules that apply but could not be priced, by rule key.
  const unpriced = new Set()
  // Nomora multiplies the unrounded rate (rate × days × quantity), adds the
  // lines up and rounds the sum once. The same steps here; only what is shown
  // is rounded, afterwards.
  const exactRate = (item) => {
    const listed = Number(addonRates[item.id])
    const rate = Number.isFinite(listed) ? listed : Number.parseFloat(item.pricePerDay)
    return Number.isFinite(rate) ? rate : 0
  }
  const rateOf = (item) => round2(exactRate(item))
  const isDaily = (item) => item.pricingType !== 'one_time'
  const exactLine = (item, quantity) => (isDaily(item) ? exactRate(item) * addonDays * quantity : exactRate(item) * quantity)
  // One entry per add-on row. `shown` is the row's rounded amount; the last
  // row takes up the cent or two by which the rounded rows miss Nomora's
  // rounded add-on total (see below).
  const charge = (item, quantity) => {
    nomoraAddons.set(item.id, (nomoraAddons.get(item.id) || 0) + quantity)
    return { item, quantity, shown: round2(exactLine(item, quantity)) }
  }
  // The add-on total as Nomora sums it: its own item order, unrounded lines.
  const exactEquipmentTotal = (extraItem = null, extraQuantity = 0) => equipment.reduce((sum, item) => {
    const quantity = (nomoraAddons.get(item.id) || 0) + (extraItem && item.id === extraItem.id ? extraQuantity : 0)
    return quantity > 0 ? sum + exactLine(item, quantity) : sum
  }, 0)
  // The Nomora item that carries a site rule. When it is missing the rule is
  // not charged: it is logged, noted for the staff, and shown to the customer
  // as a service the team will price, never as free.
  const ruleItem = (key, rule) => {
    const item = findNomoraItem(equipment, NOMORA_RULE_ITEMS[key])
    if (!item) {
      missingItems.push(NOMORA_RULE_ITEMS[key])
      if (!unpriced.has(rule)) {
        unpriced.add(rule)
        notices.push({ code: 'RULE_UNPRICED', rule, message: UNPRICED_RULE_NOTICES[rule] })
      }
    }
    return item
  }
  const rowLabel = (name, item, quantity) => `${name}${quantity > 1 ? ` × ${quantity}` : ''} (${isDaily(item) ? `${plural(addonDays, 'day')} × ` : 'one-time '}$${money(rateOf(item))})`

  // Driver aged 21 to 24.
  let under25 = null
  const age = Number(trip.driverAge)
  const under25Applies = car.under25FeeEnabled !== false && age >= 21 && age < 25
  if (under25Applies) {
    const item = ruleItem('under25', 'under25')
    if (item) under25 = charge(item, 1)
  }

  // Pickup or return outside 08:00 to 17:00.
  const addonRows = []
  const afterHoursQuantity = afterHoursSelectionCount({ pickupTime: trip.pickupTime, returnTime: trip.returnTime })
  if (afterHoursQuantity > 0) {
    const item = ruleItem('afterHours', 'afterHours')
    if (item) {
      const price = rateOf(item)
      addonRows.push({
        entry: charge(item, afterHoursQuantity),
        detail: {
          id: AFTER_HOURS_ADDON_ID,
          name: 'After Hours Pickup/Dropoff',
          label: `After-hours pickup/return (${afterHoursQuantity} × $${money(price)})`,
          quantity: afterHoursQuantity,
          billingType: 'per-service',
          pricePerDay: price,
        },
      })
    }
  }

  // Hotel delivery and collection: the window and the included switches stay
  // in the site's settings, the price is Nomora's.
  let delivery = null
  const hotelDelivery = trip.pickupLocation === HOTEL_DELIVERY_PICKUP
  if (hotelDelivery) {
    const inSeason = seasonFor(settings, trip.pickupDate)
    const charged = inSeason || normalizeServiceSettings(settings).hotelDeliveryIncluded === false
    const item = charged ? ruleItem(inSeason ? 'hotelDeliverySeason' : 'hotelDelivery', 'hotelDelivery') : null
    if (item) delivery = charge(item, 1)
  }
  let collection = null
  const hotelCollection = HOTEL_COLLECTION_RETURN.test(String(trip.returnLocation || ''))
  if (hotelCollection) {
    const inSeason = seasonFor(settings, trip.returnDate)
    const charged = inSeason || normalizeServiceSettings(settings).hotelCollectionIncluded === false
    const item = charged ? ruleItem(inSeason ? 'hotelCollectionSeason' : 'hotelCollection', 'hotelCollection') : null
    if (item) collection = charge(item, 1)
  }

  // The add-ons the customer ticked.
  const wanted = new Set((Array.isArray(selectedAddonIds) ? selectedAddonIds : []).map(String))
  for (const definition of NOMORA_CUSTOMER_ADDONS) {
    if (!wanted.has(definition.siteId)) continue
    const item = findNomoraItem(equipment, definition.item)
    if (!item) {
      notices.push({ code: 'ADDON_UNAVAILABLE', addonId: definition.siteId, name: definition.item })
      continue
    }
    const requested = Number(addonQuantities?.[definition.siteId])
    const limit = Number(item.maxQuantity) > 0 ? Number(item.maxQuantity) : MAX_ADDON_QUANTITY
    const quantity = item.allowQuantity === true && Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, limit) : 1
    const price = rateOf(item)
    const daily = isDaily(item)
    addonRows.push({
      entry: charge(item, quantity),
      detail: {
        id: definition.siteId,
        name: item.name,
        label: rowLabel(item.name, item, quantity),
        quantity,
        billingType: daily ? 'daily' : 'one-time',
        ...(daily ? { pricePerDay: price } : { price }),
      },
    })
  }

  // Luggage transfer: one way per direction, the round-trip item for both.
  const luggagePickup = trip.luggageTransferPickup === true
  const luggageReturn = trip.luggageTransferReturn === true
  if (luggagePickup || luggageReturn) {
    const directions = [luggagePickup && 'At pickup', luggageReturn && 'At return'].filter(Boolean)
    const both = directions.length === 2
    const roundTrip = both ? findNomoraItem(equipment, NOMORA_RULE_ITEMS.luggageRoundTrip) : null
    const oneWay = roundTrip ? null : ruleItem('luggageOneWay', 'luggage')
    if (roundTrip) {
      addonRows.push({
        entry: charge(roundTrip, 1),
        // The label quotes the row's amount, so it is written once that is final.
        detail: (shown) => ({
          id: luggageAddonId,
          name: 'Luggage Transfer',
          label: `Luggage transfer (At pickup + At return; round trip — $${money(shown)})`,
          quantity: 2,
          billingType: 'round-trip',
          pricePerDay: shown,
          roundTripPrice: shown,
          directions: { pickup: true, return: true },
        }),
      })
    } else if (oneWay) {
      const price = rateOf(oneWay)
      addonRows.push({
        entry: charge(oneWay, directions.length),
        detail: {
          id: luggageAddonId,
          name: 'Luggage Transfer',
          label: `Luggage transfer (${directions.join(' + ')}; ${directions.length} × $${money(price)})`,
          quantity: directions.length,
          billingType: 'per-service',
          pricePerDay: price,
          directions: { pickup: luggagePickup, return: luggageReturn },
        },
      })
    }
  }

  // ── Promo discount and the minimum rental charge ──
  const locationTotal = round2((Number(nomoraQuote.pickupSurcharge) || 0) + (Number(nomoraQuote.returnSurcharge) || 0))
  const insuranceTotal = round2(nomoraQuote.insuranceTotal)
  const minimumRentalCharge = nomoraAppliesMinimum ? nomoraMinimum : Math.max(0, Number(settings.minimumRentalCharge ?? 185) || 0)
  // The minimum looks at the day charges; a rental billed by the hour alone
  // has none, so its whole vehicle charge counts. Nomora's own minimum reads
  // them as minimum-rental-charge.ts does (dayChargesOf).
  const minimumBase = !nomoraAppliesMinimum ? (hasDays ? vehicleDaysTotal : vehicleBaseCharge)
    : nomoraQuote.billingUnit === 'mixed'
      ? (typeof nomoraQuote.dailyBaseCharge === 'number' && Number.isFinite(nomoraQuote.dailyBaseCharge)
          ? round2(nomoraQuote.dailyBaseCharge)
          // Without the split, the day rows are the day charges.
          : vehicleDaysTotal)
      : vehicleCharge
  // With Nomora's minimum no add-on tops up: the minimum item stays off the
  // quote and the booking, or the customer would pay the minimum twice.
  const minimumItem = !nomoraAppliesMinimum && minimumRentalCharge > 0 ? findNomoraItem(equipment, NOMORA_RULE_ITEMS.minimumCharge) : null
  const minimumUnit = minimumItem ? exactRate(minimumItem) : 0
  const minimumLimit = Number(minimumItem?.maxQuantity) > 0 ? Number(minimumItem.maxQuantity) : MAX_MINIMUM_QUANTITY

  // Everything below is a function of the top-up quantity, because a
  // whole-booking code also discounts the top-up itself.
  const quoteTotalWith = (quantity) => round2(vehicleBaseCharge + exactEquipmentTotal(minimumItem, quantity) + insuranceTotal + locationTotal)
  const wholeBooking = (code) => Boolean(code) && code.rentalOnly === false
  const discountWith = (quantity, code = promo) => !code ? 0 : promoDiscountAmount({
    discountType: code.discountType,
    discountValue: code.discountValue,
    // A rental-only code (Nomora's default) discounts the vehicle charge
    // alone; any other code discounts the whole quote total.
    base: wholeBooking(code) ? quoteTotalWith(quantity) : vehicleBaseCharge,
  })
  // Nomora's minimum: a code takes off at most what the day charges, top-up
  // included, come to above the minimum (minimumChargeDiscountCap), so 0
  // whenever a top-up applies. The site's own minimum caps nothing.
  const discountCap = nomoraAppliesMinimum ? Math.max(0, round2(minimumBase + nomoraTopUp - minimumRentalCharge)) : null
  let minimum = null
  let neededWithCode = 0
  let neededWithoutCode = 0
  if (!nomoraAppliesMinimum) {
    // The day charges after Nomora's discount, the discount counted against
    // them in full, with `quantity` of the top-up item added.
    const dayChargesWith = (quantity, code = promo) => round2(minimumBase + minimumUnit * quantity - discountWith(quantity, code))
    // The smallest whole quantity of the top-up item that brings the day
    // charges to the minimum, worked out directly, or null when no quantity
    // can: a whole-booking code of 100% discounts every top-up away, and the
    // item may cap its quantity below what is needed.
    const minimumQuantityFor = (code = promo) => {
      if (dayChargesWith(0, code) >= minimumRentalCharge) return 0
      if (!minimumItem || !(minimumUnit > 0)) return null
      const value = Number(code?.discountValue) || 0
      let estimate
      if (!wholeBooking(code)) {
        // The discount does not move with the top-up.
        estimate = (minimumRentalCharge - dayChargesWith(0, code)) / minimumUnit
      } else if (code.discountType === 'fixed') {
        // Once the quote total passes the amount, the discount is that amount.
        estimate = (minimumRentalCharge - minimumBase + value) / minimumUnit
      } else {
        const kept = 1 - value / 100
        if (!(kept > 0)) return null
        estimate = (minimumRentalCharge - minimumBase + (value / 100) * quoteTotalWith(0)) / (minimumUnit * kept)
      }
      if (!Number.isFinite(estimate) || estimate > minimumLimit) return null
      // Cent rounding can move the answer by a unit: settle it within a few
      // steps of the estimate, never by searching.
      let quantity = Math.max(0, Math.ceil(estimate) - 2)
      for (let step = 0; step < 5 && dayChargesWith(quantity, code) < minimumRentalCharge; step += 1) quantity += 1
      return dayChargesWith(quantity, code) >= minimumRentalCharge && quantity <= minimumLimit ? quantity : null
    }
    neededWithCode = minimumQuantityFor()
    neededWithoutCode = minimumQuantityFor(null)
    // A code that leaves the minimum out of reach cannot be used on this
    // booking online. The caller prices the trip again without it.
    if (promo && neededWithCode === null && minimumItem && minimumUnit > 0 && neededWithoutCode !== null) {
      return { promoUnusable: 'minimum' }
    }
    if (neededWithCode === null) {
      // No item to top up with: the minimum is left for the team to price.
      missingItems.push(NOMORA_RULE_ITEMS.minimumCharge)
      unpriced.add('minimumCharge')
      notices.push({ code: 'RULE_UNPRICED', rule: 'minimumCharge', message: UNPRICED_RULE_NOTICES.minimumCharge })
    } else if (neededWithCode > 0) {
      minimum = charge(minimumItem, neededWithCode)
    }
  }

  // ── Totals, in class-booking's order ──
  const equipmentTotal = round2(exactEquipmentTotal())
  const quoteTotal = round2(vehicleBaseCharge + equipmentTotal + insuranceTotal + locationTotal)
  const vehicleDiscount = Math.min(discountWith(0), discountCap ?? Infinity, quoteTotal)
  const subtotal = round2(Math.max(0, quoteTotal - vehicleDiscount))
  const vatRate = Number(pricing.vatOnTop?.ratePercent)
  const vat = Number.isFinite(vatRate) && vatRate > 0 ? applyVatOnTop(subtotal, vatRate) : null
  const estimatedTax = vat ? vat.vatAmount : 0
  const afterTax = vat ? vat.grossTotal : subtotal

  // The rows show rounded amounts; Nomora rounds their sum once. Where the
  // two differ, by a cent or two, the last add-on row with a price carries the
  // difference, so the rows a customer reads add up to the subtotal. A free
  // row stays at zero.
  const shownRows = [minimum, delivery, collection, under25, ...addonRows.map((row) => row.entry)].filter(Boolean)
  const roundingGap = round2(equipmentTotal - shownRows.reduce((sum, entry) => sum + entry.shown, 0))
  const lastPriced = shownRows.findLast((entry) => entry.shown > 0)
  if (roundingGap !== 0 && lastPriced) lastPriced.shown = round2(lastPriced.shown + roundingGap)
  const minimumChargeAdjustment = nomoraAppliesMinimum ? nomoraTopUp : minimum ? minimum.shown : 0
  const hotelDeliveryFee = delivery ? delivery.shown : 0
  const hotelPickupFee = collection ? collection.shown : 0
  const under25FeeTotal = under25 ? under25.shown : 0
  const under25FeePerDay = under25 ? rateOf(under25.item) : 0
  const addonDetails = addonRows.map(({ entry, detail }) => ({ ...(typeof detail === 'function' ? detail(entry.shown) : detail), total: entry.shown }))
  // What the day charges come to after the discount and the top-up. The item
  // is sold in whole units, so this can sit up to one unit above the minimum;
  // Nomora's own top-up lands on it.
  const minimumChargeTotal = round2(minimumBase + minimumChargeAdjustment - vehicleDiscount)

  // Fees: the ones every request takes, plus the card fee when asked for.
  const mandatoryFees = (Array.isArray(pricing.fees) ? pricing.fees : []).filter((fee) => !fee.onlinePaymentOnly)
  const applied = new Set(mandatoryFees.map((fee) => String(fee.feeId || '').toLowerCase()))
  const payingByCard = String(trip.paymentMethod || '').toLowerCase() === 'credit'
  const cardFee = { requested: payingByCard, applied: false, reason: '' }
  let cardFeeEntry = null
  if (payingByCard) {
    const wantedId = String(cardFeeId || '').toLowerCase()
    if (!wantedId) cardFee.reason = 'not_configured'
    else if (applied.has(wantedId)) {
      cardFee.applied = true
      cardFeeEntry = mandatoryFees.find((fee) => String(fee.feeId || '').toLowerCase() === wantedId)
    } else {
      // optionalFees lists it; an online-only mandatory fee may be asked for too.
      const askable = [
        ...(Array.isArray(pricing.optionalFees) ? pricing.optionalFees : []),
        ...(Array.isArray(pricing.fees) ? pricing.fees : []).filter((fee) => fee.onlinePaymentOnly),
      ]
      cardFeeEntry = askable.find((fee) => String(fee.feeId || '').toLowerCase() === wantedId) || null
      if (cardFeeEntry) cardFee.applied = true
      else cardFee.reason = Array.isArray(pricing.optionalFees) ? 'not_offered' : 'not_supported'
    }
  }
  const requestedFees = cardFeeEntry && !applied.has(String(cardFeeEntry.feeId || '').toLowerCase()) ? [cardFeeEntry] : []
  const feeLines = priceQuotableFees({
    fees: [...mandatoryFees, ...requestedFees],
    amounts: quoteFeeBaseAmounts({ vehicleTotal: vehicleBaseCharge, discountAmount: vehicleDiscount, equipmentTotal, insuranceTotal, locationTotal, taxTotal: estimatedTax }),
    days: addonDays,
  })
  const total = round2(afterTax + quotedFeesTotal(feeLines))
  const cardFeeLine = cardFeeEntry ? feeLines.find((line) => line.fee === cardFeeEntry) : null
  const creditCardFee = cardFeeLine ? cardFeeLine.amount : 0

  // ── The lines the summary, the review dialog and the receipt print ──
  // A row with `unpriced: true` has no amount: the team prices that service.
  const unpricedRow = (type, label) => ({ type, label, quantity: 1, unitPrice: 0, total: 0, unpriced: true })
  const dailyGroups = groupDailyRates(dailyRates)
  const groupedDaysTotal = round2(dailyGroups.reduce((sum, group) => sum + group.total, 0))
  const lineItems = []
  if (hasDays && Math.abs(groupedDaysTotal - vehicleDaysTotal) < 0.005) {
    lineItems.push(...dailyGroups.map((group) => ({
      type: 'vehicle_days',
      label: `Vehicle rental (${plural(group.quantity, 'day')} × $${group.rate})`,
      quantity: group.quantity,
      unitPrice: group.rate,
      total: group.total,
      startDate: group.startDate,
      endDate: group.endDate,
    })))
  } else if (hasDays) {
    lineItems.push({ type: 'vehicle_days', label: `Vehicle rental (${plural(dailyRates.length, 'day')})`, quantity: dailyRates.length, unitPrice: round2(vehicleDaysTotal / dailyRates.length), total: vehicleDaysTotal })
  } else if (billableExtraHours > 0) {
    lineItems.push({ type: 'paid_hours', label: `Vehicle rental (${plural(billableExtraHours, 'hour')} × $${money(hourlyRate)})`, quantity: billableExtraHours, unitPrice: hourlyRate, total: hourlyTotal })
  }
  if (minimumChargeAdjustment > 0) {
    lineItems.push({ type: 'minimum_charge', label: `Minimum charge adjustment (to $${money(minimumChargeTotal)})`, quantity: 1, unitPrice: minimumChargeAdjustment, total: minimumChargeAdjustment })
  } else if (unpriced.has('minimumCharge')) {
    lineItems.push(unpricedRow('minimum_charge', 'Minimum rental charge top-up'))
  }
  if (vehicleDiscount > 0) {
    lineItems.push({ type: 'referral_discount', label: `Referral discount (${promo.code})`, quantity: 1, unitPrice: -vehicleDiscount, total: -vehicleDiscount })
  }
  if (freeGraceHours > 0) {
    lineItems.push({ type: 'free_hours', label: `${plural(freeGraceHours, 'hour')} → FREE`, quantity: freeGraceHours, unitPrice: 0, total: 0 })
  }
  if (hasDays && billableExtraHours > 0) {
    lineItems.push({ type: 'paid_hours', label: `Extra hours (${billableExtraHours} × $${money(hourlyRate)})`, quantity: billableExtraHours, unitPrice: hourlyRate, total: hourlyTotal })
  }
  if (hotelDelivery) {
    lineItems.push(unpriced.has('hotelDelivery')
      ? unpricedRow('hotel_delivery', 'Hotel/Airbnb car delivery')
      : { type: 'hotel_delivery', label: `Hotel/Airbnb car delivery${delivery ? '' : ' — Included'}`, quantity: 1, unitPrice: hotelDeliveryFee, total: hotelDeliveryFee })
  }
  if (hotelCollection) {
    lineItems.push(unpriced.has('hotelCollection')
      ? unpricedRow('hotel_pickup', 'Hotel/Airbnb car collection')
      : { type: 'hotel_pickup', label: `Hotel/Airbnb car collection${collection ? '' : ' — Included'}`, quantity: 1, unitPrice: hotelPickupFee, total: hotelPickupFee })
  }
  if (under25) {
    // Billed once, the row carries no bracket: "Under 25 fee" has its own
    // Spanish and Dutch entry, a bracketed one-time variant would not.
    const label = isDaily(under25.item) ? `Under 25 fee (${plural(addonDays, 'day')} × $${money(under25FeePerDay)})` : 'Under 25 fee'
    lineItems.push({ type: 'under_25', label, quantity: addonDays, unitPrice: under25FeePerDay, total: under25FeeTotal })
  } else if (unpriced.has('under25')) {
    lineItems.push(unpricedRow('under_25', 'Under 25 fee'))
  }
  if (unpriced.has('afterHours')) lineItems.push(unpricedRow('addon', 'After Hours Pickup/Dropoff'))
  lineItems.push(...addonDetails.map((addon) => ({
    type: 'addon',
    label: addon.label,
    quantity: addon.billingType === 'round-trip' ? 1 : addon.quantity,
    unitPrice: addon.billingType === 'round-trip' ? addon.total : Number(addon.pricePerDay ?? addon.price ?? 0) || 0,
    total: addon.total,
    id: addon.id,
  })))
  if (unpriced.has('luggage')) lineItems.push(unpricedRow('addon', 'Luggage transfer'))
  if (locationTotal > 0) {
    lineItems.push({ type: 'location_fee', label: 'Location fee', quantity: 1, unitPrice: locationTotal, total: locationTotal })
  }
  // Fees come after tax, so they print below the subtotal and tax rows.
  for (const line of feeLines) {
    if (line === cardFeeLine) {
      const rate = Number(line.fee.rate)
      lineItems.push({
        type: 'credit_card_fee',
        label: line.fee.calculation === 'percentage' && Number.isFinite(rate) ? `Credit card processing fee (${rate}%)` : String(line.description || 'Credit card processing fee'),
        quantity: 1,
        unitPrice: line.fee.calculation === 'percentage' && Number.isFinite(rate) ? rate / 100 : line.amount,
        total: line.amount,
        feeId: line.fee.feeId,
      })
    } else {
      lineItems.push({ type: 'fee', label: String(line.description || 'Fee'), quantity: 1, unitPrice: line.amount, total: line.amount, feeId: line.fee.feeId })
    }
  }

  const addonTotal = round2(addonDetails.reduce((sum, addon) => sum + addon.total, 0))
  // A rental billed by the hour alone has no day row; its cancellation fee is
  // still one day, at the class's daily rate.
  const firstDayRate = dailyRates[0]?.rate ?? round2(dayRate)
  // The rental a discount and a commission are read against: the day rows,
  // or, for a rental Nomora bills by the hour alone under its minimum, the
  // hours, which then count toward the minimum.
  const rentalBase = nomoraAppliesMinimum && !hasDays ? vehicleCharge : vehicleDaysTotal
  const cancellationTax = vat ? round2(firstDayRate * vatRate / 100) : 0
  const discountEligible = Boolean(promo) && promo.twinApplied !== true
  const quote = {
    pricingSource: 'nomora',
    valid: calendarDays >= 1,
    minimumRentalDays,
    minimumDaysApplied,
    requestedRentalDays: calendarDays,
    actualRentalDays,
    minimumRentalCharge,
    minimumChargeAdjustment,
    minimumChargeApplied: minimumChargeAdjustment > 0,
    minimumChargeTotal,
    dailyRates,
    cancellationCharge: firstDayRate > 0 ? { vehicleRate: firstDayRate, tax: cancellationTax, total: round2(firstDayRate + cancellationTax) } : null,
    vehicleDaysTotal,
    vehicleRentalTotal: round2(rentalBase + minimumChargeAdjustment),
    vehicleRentalAfterDiscount: round2(rentalBase + minimumChargeAdjustment - vehicleDiscount),
    vehicleDiscount,
    referralDiscountEligible: discountEligible,
    // The site's minimum gives the discount in full and tops the rental back
    // up; Nomora's stops the discount at the minimum.
    referralDiscountLimitedByMinimum: vehicleDiscount > 0 && (nomoraAppliesMinimum
      ? discountWith(0) > discountCap
      : (neededWithCode || 0) > (neededWithoutCode || 0)),
    extraHours,
    gracePeriodHours: freeGraceHours || usualGraceHours,
    freeGraceHours,
    billableExtraHours,
    hourlyRate,
    hourlyTotal,
    hourlyDailyMaximumApplied: false,
    hotelPickupFee,
    hotelDeliveryFee,
    under25FeePerDay,
    under25FeeTotal,
    addonTotal,
    creditCardFee,
    lineItems,
    subtotal,
    estimatedTax,
    taxRatePercent: vat ? vatRate : 0,
    total,
    bookingRulesOutcome: String(pricing.bookingRules?.outcome || 'ok'),
    cardFee,
  }

  return {
    quote,
    addonDetails,
    notices,
    missingItems,
    nomora: {
      addons: [...nomoraAddons].map(([itemId, quantity]) => ({ itemId, quantity })),
      feeIds: requestedFees.map((fee) => String(fee.feeId)),
      promoCodeId: promo?.promoCodeId || '',
      // The most a code may take off under Nomora's minimum, sent to
      // promo/validate as maxDiscount; null under the site's own minimum.
      maxDiscount: discountCap,
      quoteTotal,
      total,
    },
  }
}
