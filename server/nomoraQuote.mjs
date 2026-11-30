// Turns Nomora's answers into the quote object the booking form already
// renders (the fields calculateRentalQuote returns), and into the add-ons,
// fees and promo code a booking carries to Nomora. No network access here.
//
// The money is Nomora's: the vehicle charge and its day and hour lines come
// from pricing-quote, add-on lines from its addonRates, tax and fees in the
// order class-booking computes them (see nomoraMoney.mjs). The site's own
// rules decide only which Nomora add-ons go on the booking.

import { AFTER_HOURS_ADDON_ID } from '../src/lib/addonPricing.js'
import { afterHoursSelectionCount, validateRentalDates } from '../src/lib/rentalPricing.js'
import { normalizeServiceSettings } from '../src/lib/servicePricing.js'
import { NOMORA_CUSTOMER_ADDONS, NOMORA_RULE_ITEMS, findNomoraItem } from './nomoraConfig.mjs'
import { applyVatOnTop, priceQuotableFees, promoDiscountAmount, quoteFeeBaseAmounts, quotedFeesTotal, round2 } from './nomoraMoney.mjs'

const HOTEL_DELIVERY_PICKUP = 'Hotel/Airbnb Drop Off'
const HOTEL_COLLECTION_RETURN = /^hotel\/airbnb pick[- ]?up$/i
const MAX_ADDON_QUANTITY = 99
const MAX_MINIMUM_QUANTITY = 100000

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
} = {}) {
  const nomoraQuote = pricing.quote || {}
  const addonRates = pricing.addonRates || {}
  const breakdown = Array.isArray(nomoraQuote.perUnitBreakdown) ? nomoraQuote.perUnitBreakdown : []
  const dayEntries = breakdown.filter((entry) => entry?.date !== 'hourly')
  const hourEntries = breakdown.filter((entry) => entry?.date === 'hourly')
  const vehicleBaseCharge = round2(nomoraQuote.vehicleBaseCharge)
  const addonDays = Math.max(1, Number(nomoraQuote.addonBillableDays ?? nomoraQuote.unitQuantity) || 1)
  const calendarDays = validateRentalDates(trip.pickupDate, trip.returnDate).rentalDays

  // ── Vehicle: days and hours as Nomora priced them ──
  const dailyRates = dayEntries.map((entry) => ({ date: String(entry.date), rate: round2(entry.effectiveRate) }))
  const hasDays = dailyRates.length > 0
  const vehicleDaysTotal = !hasDays ? 0
    : nomoraQuote.billingUnit === 'mixed' && Number.isFinite(Number(nomoraQuote.dailyBaseCharge))
      ? round2(nomoraQuote.dailyBaseCharge)
      : hourEntries.length > 0 ? round2(dailyRates.reduce((sum, entry) => sum + entry.rate, 0)) : vehicleBaseCharge
  const hourlyTotal = round2(vehicleBaseCharge - vehicleDaysTotal)
  const billableExtraHours = hourEntries.length
  const hourlyRate = round2(nomoraQuote.quotedHourlyRate ?? hourEntries[0]?.effectiveRate ?? 0)
  const actualRentalDays = hasDays ? dailyRates.length : addonDays
  const laterMinutes = Math.max(0, timeMinutes(trip.returnTime) - timeMinutes(trip.pickupTime))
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
  const charge = (item, quantity) => {
    nomoraAddons.set(item.id, (nomoraAddons.get(item.id) || 0) + quantity)
    return round2(exactLine(item, quantity))
  }
  // The add-on total as Nomora sums it: its own item order, unrounded lines.
  const exactEquipmentTotal = (extraItem = null, extraQuantity = 0) => equipment.reduce((sum, item) => {
    const quantity = (nomoraAddons.get(item.id) || 0) + (extraItem && item.id === extraItem.id ? extraQuantity : 0)
    return quantity > 0 ? sum + exactLine(item, quantity) : sum
  }, 0)
  const ruleItem = (key) => {
    const item = findNomoraItem(equipment, NOMORA_RULE_ITEMS[key])
    if (!item) missingItems.push(NOMORA_RULE_ITEMS[key])
    return item
  }

  // Driver aged 21 to 24.
  let under25FeePerDay = 0
  let under25FeeTotal = 0
  let under25Label = ''
  const age = Number(trip.driverAge)
  if (car.under25FeeEnabled !== false && age >= 21 && age < 25) {
    const item = ruleItem('under25')
    if (item) {
      under25FeePerDay = rateOf(item)
      under25FeeTotal = charge(item, 1)
      under25Label = isDaily(item) ? `Under 25 fee (${plural(addonDays, 'day')} × $${under25FeePerDay})` : 'Under 25 fee (one-time)'
    }
  }

  // Pickup or return outside 08:00 to 17:00.
  const addonDetails = []
  const afterHoursQuantity = afterHoursSelectionCount({ pickupTime: trip.pickupTime, returnTime: trip.returnTime })
  if (afterHoursQuantity > 0) {
    const item = ruleItem('afterHours')
    if (item) {
      const price = rateOf(item)
      addonDetails.push({
        id: AFTER_HOURS_ADDON_ID,
        name: 'After Hours Pickup/Dropoff',
        label: `After Hours Pickup/Dropoff (${afterHoursQuantity} × $${price})`,
        quantity: afterHoursQuantity,
        billingType: 'per-service',
        pricePerDay: price,
        total: charge(item, afterHoursQuantity),
      })
    }
  }

  // Hotel delivery and collection: the window and the included switches stay
  // in the site's settings, the price is Nomora's.
  let hotelDeliveryFee = 0
  const hotelDelivery = trip.pickupLocation === HOTEL_DELIVERY_PICKUP
  if (hotelDelivery) {
    const inSeason = seasonFor(settings, trip.pickupDate)
    const charged = inSeason || normalizeServiceSettings(settings).hotelDeliveryIncluded === false
    const item = charged ? ruleItem(inSeason ? 'hotelDeliverySeason' : 'hotelDelivery') : null
    if (item) hotelDeliveryFee = charge(item, 1)
  }
  let hotelPickupFee = 0
  const hotelCollection = HOTEL_COLLECTION_RETURN.test(String(trip.returnLocation || ''))
  if (hotelCollection) {
    const inSeason = seasonFor(settings, trip.returnDate)
    const charged = inSeason || normalizeServiceSettings(settings).hotelCollectionIncluded === false
    const item = charged ? ruleItem(inSeason ? 'hotelCollectionSeason' : 'hotelCollection') : null
    if (item) hotelPickupFee = charge(item, 1)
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
    addonDetails.push({
      id: definition.siteId,
      name: item.name,
      label: `${quantity > 1 ? `${item.name} x${quantity}` : item.name} (${daily ? plural(addonDays, 'day') : 'one-time'})`,
      quantity,
      billingType: daily ? 'daily' : 'one-time',
      ...(daily ? { pricePerDay: price } : { price }),
      total: charge(item, quantity),
    })
  }

  // Luggage transfer: one way per direction, the round-trip item for both.
  const luggagePickup = trip.luggageTransferPickup === true
  const luggageReturn = trip.luggageTransferReturn === true
  if (luggagePickup || luggageReturn) {
    const directions = [luggagePickup && 'At pickup', luggageReturn && 'At return'].filter(Boolean)
    const both = directions.length === 2
    const roundTrip = both ? findNomoraItem(equipment, NOMORA_RULE_ITEMS.luggageRoundTrip) : null
    const oneWay = roundTrip ? null : ruleItem('luggageOneWay')
    if (roundTrip) {
      const total = charge(roundTrip, 1)
      addonDetails.push({
        id: luggageAddonId,
        name: 'Luggage Transfer',
        label: `Luggage transfer (At pickup + At return; round trip — $${total})`,
        quantity: 2,
        billingType: 'round-trip',
        pricePerDay: total,
        roundTripPrice: total,
        total,
        directions: { pickup: true, return: true },
      })
    } else if (oneWay) {
      const price = rateOf(oneWay)
      addonDetails.push({
        id: luggageAddonId,
        name: 'Luggage Transfer',
        label: `Luggage transfer (${directions.join(' + ')}; ${directions.length} × $${price})`,
        quantity: directions.length,
        billingType: 'per-service',
        pricePerDay: price,
        total: charge(oneWay, directions.length),
        directions: { pickup: luggagePickup, return: luggageReturn },
      })
    }
  }

  // ── Promo discount and the minimum rental charge ──
  const locationTotal = round2((Number(nomoraQuote.pickupSurcharge) || 0) + (Number(nomoraQuote.returnSurcharge) || 0))
  const insuranceTotal = round2(nomoraQuote.insuranceTotal)
  const minimumRentalCharge = Math.max(0, Number(settings.minimumRentalCharge ?? 185) || 0)
  // The minimum looks at the day charges; a rental billed by the hour alone
  // has none, so its whole vehicle charge counts.
  const minimumBase = hasDays ? vehicleDaysTotal : vehicleBaseCharge
  const minimumItem = minimumRentalCharge > 0 ? findNomoraItem(equipment, NOMORA_RULE_ITEMS.minimumCharge) : null
  const minimumUnit = minimumItem ? exactRate(minimumItem) : 0

  // Everything below is a function of the top-up quantity, because a
  // whole-booking code also discounts the top-up itself.
  const quoteTotalWith = (quantity) => round2(vehicleBaseCharge + exactEquipmentTotal(minimumItem, quantity) + insuranceTotal + locationTotal)
  const discountWith = (quantity, code = promo) => !code ? 0 : promoDiscountAmount({
    discountType: code.discountType,
    discountValue: code.discountValue,
    // A rental-only code (Nomora's default) discounts the vehicle charge
    // alone; any other code discounts the whole quote total.
    base: code.rentalOnly === false ? quoteTotalWith(quantity) : vehicleBaseCharge,
  })
  // The day charges after Nomora's discount, the discount counted against
  // them in full, with `quantity` of the top-up item added.
  const dayChargesWith = (quantity, code = promo) => round2(minimumBase + minimumUnit * quantity - discountWith(quantity, code))
  // The smallest whole quantity that brings the day charges to the minimum.
  const minimumQuantityFor = (code = promo) => {
    if (!minimumItem || !(minimumUnit > 0) || dayChargesWith(0, code) >= minimumRentalCharge) return 0
    const start = Math.max(1, Math.ceil((minimumRentalCharge - dayChargesWith(0, code)) / minimumUnit) - 1)
    for (let quantity = start; quantity <= MAX_MINIMUM_QUANTITY; quantity += 1) {
      if (dayChargesWith(quantity, code) >= minimumRentalCharge) return quantity
    }
    // A code that discounts everything away cannot be topped up.
    return 0
  }
  const minimumQuantity = minimumQuantityFor()
  const minimumQuantityWithoutCode = minimumQuantityFor(null)
  if (minimumRentalCharge > 0 && !minimumItem && round2(minimumBase - discountWith(0)) < minimumRentalCharge) missingItems.push(NOMORA_RULE_ITEMS.minimumCharge)
  const minimumChargeAdjustment = minimumQuantity > 0 ? charge(minimumItem, minimumQuantity) : 0

  // ── Totals, in class-booking's order ──
  const equipmentTotal = round2(exactEquipmentTotal())
  const quoteTotal = round2(vehicleBaseCharge + equipmentTotal + insuranceTotal + locationTotal)
  const vehicleDiscount = Math.min(discountWith(0), quoteTotal)
  // What the day charges come to after the discount and the top-up. The item
  // is sold in whole units, so this can sit up to one unit above the minimum.
  const minimumChargeTotal = round2(minimumBase + minimumChargeAdjustment - vehicleDiscount)
  const subtotal = round2(Math.max(0, quoteTotal - vehicleDiscount))
  const vatRate = Number(pricing.vatOnTop?.ratePercent)
  const vat = Number.isFinite(vatRate) && vatRate > 0 ? applyVatOnTop(subtotal, vatRate) : null
  const estimatedTax = vat ? vat.vatAmount : 0
  const afterTax = vat ? vat.grossTotal : subtotal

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
    amounts: quoteFeeBaseAmounts({ vehicleTotal: vehicleBaseCharge, discountAmount: vehicleDiscount, equipmentTotal, insuranceTotal, locationTotal }),
    days: addonDays,
  })
  const total = round2(afterTax + quotedFeesTotal(feeLines))
  const cardFeeLine = cardFeeEntry ? feeLines.find((line) => line.fee === cardFeeEntry) : null
  const creditCardFee = cardFeeLine ? cardFeeLine.amount : 0

  // ── The lines the summary, the review dialog and the receipt print ──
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
  }
  if (minimumChargeAdjustment > 0) {
    lineItems.push({ type: 'minimum_charge', label: `Minimum charge adjustment (to $${money(minimumChargeTotal)})`, quantity: 1, unitPrice: minimumChargeAdjustment, total: minimumChargeAdjustment })
  }
  if (vehicleDiscount > 0) {
    lineItems.push({ type: 'referral_discount', label: `Referral discount (${promo.code})`, quantity: 1, unitPrice: -vehicleDiscount, total: -vehicleDiscount })
  }
  if (freeGraceHours > 0) {
    lineItems.push({ type: 'free_hours', label: `${plural(freeGraceHours, 'hour')} → FREE`, quantity: freeGraceHours, unitPrice: 0, total: 0 })
  }
  if (billableExtraHours > 0) {
    lineItems.push({ type: 'paid_hours', label: `${plural(billableExtraHours, 'hour')} × $${hourlyRate}`, quantity: billableExtraHours, unitPrice: hourlyRate, total: hourlyTotal })
  }
  if (hotelDelivery) {
    lineItems.push({ type: 'hotel_delivery', label: `Hotel/Airbnb car delivery${hotelDeliveryFee === 0 ? ' — Included' : ''}`, quantity: 1, unitPrice: hotelDeliveryFee, total: hotelDeliveryFee })
  }
  if (hotelCollection) {
    lineItems.push({ type: 'hotel_pickup', label: `Hotel/Airbnb car collection${hotelPickupFee === 0 ? ' — Included' : ''}`, quantity: 1, unitPrice: hotelPickupFee, total: hotelPickupFee })
  }
  if (under25FeeTotal > 0) {
    lineItems.push({ type: 'under_25', label: under25Label, quantity: addonDays, unitPrice: under25FeePerDay, total: under25FeeTotal })
  }
  lineItems.push(...addonDetails.map((addon) => ({
    type: 'addon',
    label: addon.label,
    quantity: addon.billingType === 'round-trip' ? 1 : addon.quantity,
    unitPrice: addon.billingType === 'round-trip' ? addon.total : Number(addon.pricePerDay ?? addon.price ?? 0) || 0,
    total: addon.total,
    id: addon.id,
  })))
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
  const firstDayRate = dailyRates[0]?.rate ?? 0
  const cancellationTax = vat ? round2(firstDayRate * vatRate / 100) : 0
  const discountEligible = Boolean(promo) && promo.twinApplied !== true
  const quote = {
    pricingSource: 'nomora',
    valid: calendarDays >= 1,
    minimumRentalDays: 1,
    actualRentalDays,
    minimumRentalCharge,
    minimumChargeAdjustment,
    minimumChargeApplied: minimumChargeAdjustment > 0,
    minimumChargeTotal,
    dailyRates,
    cancellationCharge: { vehicleRate: firstDayRate, tax: cancellationTax, total: round2(firstDayRate + cancellationTax) },
    vehicleDaysTotal,
    vehicleRentalTotal: round2(vehicleDaysTotal + minimumChargeAdjustment),
    vehicleRentalAfterDiscount: round2(vehicleDaysTotal + minimumChargeAdjustment - vehicleDiscount),
    vehicleDiscount,
    referralDiscountEligible: discountEligible,
    // The discount is given in full; the minimum charge tops the rental back up.
    referralDiscountLimitedByMinimum: vehicleDiscount > 0 && minimumQuantity > minimumQuantityWithoutCode,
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
      quoteTotal,
      total,
    },
  }
}
