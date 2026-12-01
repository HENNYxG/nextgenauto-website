// Nomora's money arithmetic, copied so the total the website shows is the
// total Nomora saves. Sources in the Nomora repository:
//   src/lib/fees.ts          priceQuotableFees, quoteFeeBaseAmounts
//   src/lib/vat-on-top.ts    applyVatOnTop
//   src/app/api/public/[operatorSlug]/class-booking/route.ts   the order
// The order class-booking uses: quote total (vehicle + add-ons + location
// surcharges), minus the promo discount, plus tax on that, plus fees. A
// percentage fee is taken from the booking's net parts, and from the tax too
// when the fee lists the `tax` part, never from another fee.

export function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

// vat-on-top.ts rounds with an epsilon nudge; keep it, a cent depends on it.
function vatRound(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function applyVatOnTop(net, ratePercent) {
  const netTotal = vatRound(net)
  const grossTotal = vatRound(net * (1 + ratePercent / 100))
  return { netTotal, ratePercent, vatAmount: vatRound(grossTotal - netTotal), grossTotal }
}

export function quoteFeeBaseAmounts({ vehicleTotal, discountAmount, equipmentTotal, insuranceTotal = 0, locationTotal = 0, taxTotal = 0 }) {
  // The discount left over once the rent is at zero, up to what the rest of
  // the rental comes to.
  const discountBeyondRent = Math.max(0, Math.min(round2(discountAmount - vehicleTotal), round2(equipmentTotal + insuranceTotal + locationTotal)))
  return {
    rent: Math.max(0, round2(vehicleTotal - discountAmount)),
    addons: equipmentTotal,
    insurance: insuranceTotal,
    location: locationTotal,
    charges: 0,
    // The tax added on top of the booking. A fee that lists it takes its
    // percentage from the total with tax.
    tax: taxTotal,
    ...(discountBeyondRent > 0 ? { discountBeyondRent } : {}),
  }
}

const RENTAL_PARTS = ['rent', 'addons', 'insurance', 'location']

function feeBaseAmount(amounts, appliesTo) {
  // A part counts once however often the fee names it.
  const parts = new Set(Array.isArray(appliesTo) ? appliesTo : [])
  const cents = [...parts].reduce((sum, part) => sum + Math.round((Number(amounts[part]) || 0) * 100), 0)
  // A fee on the whole rental and its tax comes from what the customer pays,
  // so a discount bigger than the rent comes off its base too.
  const beyondRentCents = parts.has('tax') && RENTAL_PARTS.every((part) => parts.has(part)) ? Math.round((Number(amounts.discountBeyondRent) || 0) * 100) : 0
  return Math.max(0, cents - beyondRentCents) / 100
}

function computeFeeAmount({ calculation, rate, base, days }) {
  if (calculation === 'percentage') return round2((base * rate) / 100)
  if (calculation === 'per_day') return round2(rate * days)
  return round2(rate)
}

// `fees` are the entries of pricing-quote's `fees` / `optionalFees`.
export function priceQuotableFees({ fees, amounts, days }) {
  return (Array.isArray(fees) ? fees : []).map((fee) => {
    if (fee.rate === null || fee.rate === undefined) {
      return { fee, description: fee.description, amount: Number(fee.fixedAmount) || 0, base: null }
    }
    const base = fee.calculation === 'percentage' ? feeBaseAmount(amounts, fee.appliesTo) : null
    return {
      fee,
      description: fee.description,
      amount: computeFeeAmount({ calculation: fee.calculation, rate: Number(fee.rate), base: base ?? 0, days }),
      base,
    }
  })
}

export function quotedFeesTotal(lines) {
  return lines.reduce((cents, line) => cents + Math.round(line.amount * 100), 0) / 100
}

// The discount promo/validate and class-booking both compute.
export function promoDiscountAmount({ discountType, discountValue, base }) {
  const value = Number(discountValue) || 0
  const amount = discountType === 'percentage' ? base * (value / 100) : Math.min(value, base)
  return Math.round(amount * 100) / 100
}
