import { HOTEL_DELIVERY } from './bookingLocations.js'
import { referralDiscount } from './referrals.js'
import { hotelServiceCharge } from './servicePricing.js'

const DAY_MS = 24 * 60 * 60 * 1000
export const CREDIT_CARD_FEE_RATE = 0.035

function parseDate(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return Number.isNaN(date.getTime()) ? null : date
}

function dateString(date) {
  return date.toISOString().slice(0, 10)
}

function addDays(value, amount) {
  const date = parseDate(value)
  if (!date) return ''
  date.setUTCDate(date.getUTCDate() + amount)
  return dateString(date)
}

function money(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

function timeMinutes(value) {
  const match = String(value || '').match(/^(\d{2}):(\d{2})$/)
  if (!match) return 0
  return (Number(match[1]) * 60) + Number(match[2])
}

export function validateRentalDates(pickupDate, returnDate) {
  const pickup = parseDate(pickupDate)
  const dropoff = parseDate(returnDate)
  const rentalDays = pickup && dropoff ? Math.round((dropoff.getTime() - pickup.getTime()) / DAY_MS) : 0
  return {
    valid: rentalDays >= 1,
    rentalDays: Math.max(0, rentalDays),
    minimumRentalDays: 1,
  }
}

// The office opens at 8:00. A car delivered to a hotel or Airbnb before 8:30
// has to leave before opening, so that pickup already takes the fee.
export function isAfterHoursPickup(pickupTime, pickupLocation) {
  return isAfterHoursTime(pickupTime) || isEarlyHotelDelivery(pickupTime, pickupLocation)
}

export function isEarlyHotelDelivery(pickupTime, pickupLocation) {
  return pickupLocation === HOTEL_DELIVERY && isClockTime(pickupTime) && timeMinutes(pickupTime) < 8 * 60 + 30
}

function isClockTime(value) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''))
}

export function isAfterHoursTime(value) {
  if (!isClockTime(value)) return false
  const minutes = timeMinutes(value)
  return minutes < 8 * 60 || minutes > 17 * 60
}

export function afterHoursSelectionCount(trip = {}) {
  // Clock times are authoritative for new quotes; retain compatibility for old
  // callers without clock times. Saved pricing snapshots are never recalculated.
  const pickup = trip.pickupTime ? isAfterHoursPickup(trip.pickupTime, trip.pickupLocation) : trip.afterHoursPickup === true
  const ret = trip.returnTime ? isAfterHoursTime(trip.returnTime) : trip.afterHoursDropoff === true
  return Number(pickup) + Number(ret)
}

export function dailyRateForDate(car = {}, date) {
  const defaultRate = Math.max(0, Number(car.pricePerDay) || 0)
  const matchingRange = (Array.isArray(car.dynamicPricing) ? car.dynamicPricing : [])
    .find((range) => (
      range?.startDate &&
      range?.endDate &&
      date >= range.startDate &&
      date <= range.endDate &&
      Number(range.pricePerDay) > 0
    ))
  return money(matchingRange ? matchingRange.pricePerDay : defaultRate)
}

function groupDailyRates(dailyRates) {
  return dailyRates.reduce((groups, entry) => {
    const previous = groups.at(-1)
    if (previous && previous.rate === entry.rate) {
      previous.quantity += 1
      previous.endDate = entry.date
      previous.total = money(previous.quantity * previous.rate)
      return groups
    }
    groups.push({
      startDate: entry.date,
      endDate: entry.date,
      rate: entry.rate,
      quantity: 1,
      total: entry.rate,
    })
    return groups
  }, [])
}

export function calculateRentalQuote({
  car = {},
  pickupDate,
  pickupTime = '08:00',
  returnDate,
  returnTime = pickupTime,
  returnLocation = '',
  pickupLocation = '',
  serviceSettings = {},
  driverAge,
  paymentMethod = 'Cash',
  addonDetails = [],
  taxRate = 0.07,
  chargeTaxForCashPayments = true,
  minimumRentalCharge = 185,
  referral = null,
} = {}) {
  const dateValidation = validateRentalDates(pickupDate, returnDate)
  const actualRentalDays = dateValidation.rentalDays
  const dailyRates = Array.from({ length: actualRentalDays }, (_, index) => {
    const date = addDays(pickupDate, index)
    return { date, rate: dailyRateForDate(car, date) }
  })
  const dailyRateGroups = groupDailyRates(dailyRates)
  const vehicleDaysTotal = money(dailyRates.reduce((total, item) => total + item.rate, 0))
  const normalizedMinimumRentalCharge = Math.max(0, Number(minimumRentalCharge) || 0)
  const minimumChargeAdjustment = money(Math.max(0, normalizedMinimumRentalCharge - vehicleDaysTotal))
  const minimumChargeApplied = minimumChargeAdjustment > 0
  const vehicleRentalTotal = money(vehicleDaysTotal + minimumChargeAdjustment)

  const discount = referralDiscount({ referral, pickupDate, vehicleRentalTotal, minimumRentalCharge: normalizedMinimumRentalCharge })
  const vehicleDiscount = discount.amount
  const vehicleRentalAfterDiscount = discount.vehicleRentalNet

  const laterMinutes = Math.max(0, timeMinutes(returnTime) - timeMinutes(pickupTime))
  const extraHours = laterMinutes > 0 ? Math.ceil(laterMinutes / 60) : 0
  const gracePeriodHours = Math.max(0, Number(car.gracePeriodHours ?? 2) || 0)
  const freeGraceHours = Math.min(extraHours, gracePeriodHours)
  const billableExtraHours = Math.max(0, extraHours - freeGraceHours)
  const hourlyRate = Math.max(0, Number(car.hourlyRate ?? 10) || 0)
  const uncappedHourlyTotal = money(billableExtraHours * hourlyRate)
  const hourlyDailyMaximum = dailyRateForDate(car, returnDate)
  const hourlyTotal = money(Math.min(uncappedHourlyTotal, hourlyDailyMaximum))
  const hourlyDailyMaximumApplied = billableExtraHours > 0 && uncappedHourlyTotal >= hourlyDailyMaximum

  const under25FeeEnabled = car.under25FeeEnabled !== false
  const under25FeePerDay = Math.max(0, Number(car.under25FeePerDay ?? 18) || 0)
  const under25FeeTotal = under25FeeEnabled && Number(driverAge) >= 21 && Number(driverAge) < 25
    ? money(under25FeePerDay * actualRentalDays)
    : 0

  const hotelDeliveryFee = hotelServiceCharge(pickupLocation, 'pickup', serviceSettings, pickupDate)
  const hotelPickupFee = hotelServiceCharge(returnLocation, 'return', serviceSettings, returnDate)
  const normalizedAddons = (Array.isArray(addonDetails) ? addonDetails : [])
    .map((addon) => ({ ...addon, total: money(addon?.total) }))
    .filter((addon) => addon.total >= 0)
  const addonTotal = money(normalizedAddons.reduce((total, addon) => total + addon.total, 0))

  const lineItems = [
    ...dailyRateGroups.map((group) => ({
      type: 'vehicle_days',
      label: `Vehicle rental (${group.quantity} day${group.quantity === 1 ? '' : 's'} × $${group.rate})`,
      quantity: group.quantity,
      unitPrice: group.rate,
      total: group.total,
      startDate: group.startDate,
      endDate: group.endDate,
    })),
  ]
  if (minimumChargeApplied) {
    lineItems.push({
      type: 'minimum_charge',
      label: `Minimum charge adjustment (to $${normalizedMinimumRentalCharge})`,
      quantity: 1,
      unitPrice: minimumChargeAdjustment,
      total: minimumChargeAdjustment,
    })
  }
  if (vehicleDiscount > 0) lineItems.push({ type: 'referral_discount', label: `Referral discount (${referral.code})`, quantity: 1, unitPrice: -vehicleDiscount, total: -vehicleDiscount })
  if (freeGraceHours > 0) {
    lineItems.push({
      type: 'free_hours',
      label: `${freeGraceHours} hour${freeGraceHours === 1 ? '' : 's'} → FREE`,
      quantity: freeGraceHours,
      unitPrice: 0,
      total: 0,
    })
  }
  if (billableExtraHours > 0) {
    lineItems.push({
      type: 'paid_hours',
      label: `${billableExtraHours} hour${billableExtraHours === 1 ? '' : 's'} × $${hourlyRate}${hourlyDailyMaximumApplied ? ' (Daily maximum)' : ''}`,
      quantity: billableExtraHours,
      unitPrice: hourlyRate,
      total: hourlyTotal,
    })
  }
  if (pickupLocation === 'Hotel/Airbnb Drop Off') {
    lineItems.push({ type: 'hotel_delivery', label: `Hotel/Airbnb car delivery${hotelDeliveryFee === 0 ? ' — Included' : ''}`, quantity: 1, unitPrice: hotelDeliveryFee, total: hotelDeliveryFee })
  }
  if (/^hotel\/airbnb pick[- ]?up$/i.test(String(returnLocation || ''))) {
    lineItems.push({ type: 'hotel_pickup', label: `Hotel/Airbnb car collection${hotelPickupFee === 0 ? ' — Included' : ''}`, quantity: 1, unitPrice: hotelPickupFee, total: hotelPickupFee })
  }
  if (under25FeeTotal > 0) {
    lineItems.push({
      type: 'under_25',
      label: `Under 25 fee (${actualRentalDays} day${actualRentalDays === 1 ? '' : 's'} × $${under25FeePerDay})`,
      quantity: actualRentalDays,
      unitPrice: under25FeePerDay,
      total: under25FeeTotal,
    })
  }
  lineItems.push(...normalizedAddons.map((addon) => ({
    type: 'addon',
    label: addon.label || addon.name || 'Add-on',
    quantity: addon.billingType === 'round-trip' ? 1 : Math.max(1, Number(addon.quantity) || 1),
    unitPrice: addon.billingType === 'round-trip' ? addon.total : Number(addon.pricePerDay ?? addon.price ?? 0) || 0,
    total: addon.total,
    id: addon.id,
  })))

  const subtotal = money(vehicleRentalAfterDiscount + hourlyTotal + hotelDeliveryFee + hotelPickupFee + under25FeeTotal + addonTotal)
  const normalizedPaymentMethod = String(paymentMethod || '').toLowerCase()
  const taxApplies = normalizedPaymentMethod !== 'cash' || chargeTaxForCashPayments !== false
  const estimatedTax = taxApplies ? money(subtotal * taxRate) : 0
  const creditCardFee = normalizedPaymentMethod === 'credit'
    ? money((subtotal + estimatedTax) * CREDIT_CARD_FEE_RATE)
    : 0
  if (creditCardFee > 0) {
    lineItems.push({
      type: 'credit_card_fee',
      label: 'Credit card processing fee (3.5%)',
      quantity: 1,
      unitPrice: CREDIT_CARD_FEE_RATE,
      total: creditCardFee,
    })
  }
  const total = money(subtotal + estimatedTax + creditCardFee)

  return {
    valid: dateValidation.valid,
    minimumRentalDays: dateValidation.minimumRentalDays,
    actualRentalDays,
    minimumRentalCharge: normalizedMinimumRentalCharge,
    minimumChargeAdjustment,
    minimumChargeApplied,
    dailyRates,
    cancellationCharge: { vehicleRate: dailyRates[0]?.rate ?? 0, tax: taxApplies ? money((dailyRates[0]?.rate ?? 0) * taxRate) : 0, total: money((dailyRates[0]?.rate ?? 0) * (taxApplies ? 1 + taxRate : 1)) },
    vehicleDaysTotal,
    vehicleRentalTotal,
    vehicleRentalAfterDiscount,
    vehicleDiscount,
    referralDiscountEligible: discount.eligible,
    referralDiscountLimitedByMinimum: discount.limitedByMinimum,
    extraHours,
    gracePeriodHours,
    freeGraceHours,
    billableExtraHours,
    hourlyRate,
    hourlyTotal,
    hourlyDailyMaximumApplied,
    hotelPickupFee,
    hotelDeliveryFee,
    under25FeePerDay,
    under25FeeTotal,
    addonTotal,
    creditCardFee,
    lineItems,
    subtotal,
    estimatedTax,
    total,
  }
}
