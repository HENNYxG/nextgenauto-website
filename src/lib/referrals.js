import { arubaTodayIso } from './bookingDates.js'
import { isDeletedBooking } from './bookingDeletion.js'

const acceptedStatuses = new Set(['confirmed', 'active', 'completed'])
const fail = (message) => { throw Object.assign(new Error(message), { statusCode: 400 }) }
const cents = (value) => Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0
export const normalizeReferralCode = (value) => String(value || '').trim().toUpperCase()
export const validReferralDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value

export function normalizePartners(partners = []) {
  return (Array.isArray(partners) ? partners : []).filter((partner) => partner && typeof partner === 'object' && !Array.isArray(partner)).map((partner) => ({
    id: String(partner.id || `partner-${normalizeReferralCode(partner.code).toLowerCase()}`),
    name: String(partner.name || '').trim(),
    code: normalizeReferralCode(partner.code),
    enabled: partner.enabled !== false,
    discountEnabled: partner.discountEnabled === true,
    discountType: partner.discountType === 'fixed' ? 'fixed' : 'percent',
    discountValue: Math.max(0, cents(partner.discountValue) / 100),
    commissionPercent: Math.max(0, cents(partner.commissionPercent) / 100),
    discountStart: String(partner.discountStart || ''),
    discountEnd: String(partner.discountEnd || ''),
    discountBlackouts: (Array.isArray(partner.discountBlackouts) ? partner.discountBlackouts : []).map((range) => ({ startDate: String(range?.startDate || ''), endDate: String(range?.endDate || '') })),
  }))
}

export function validatePartnersPatch(patch = {}) {
  if (!Object.hasOwn(patch, 'partners')) return
  if (!Array.isArray(patch.partners) || patch.partners.length > 500) fail('Partners must be a list of up to 500 partners.')
  const ids = new Set(), codes = new Set()
  for (const raw of patch.partners) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('Invalid partner.')
    const [partner] = normalizePartners([raw])
    if (!partner.name || partner.name.length > 100) fail('Partner name is required and must be 100 characters or fewer.')
    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(partner.code)) fail('Use a code of 3–32 letters, numbers, hyphens or underscores.')
    if (ids.has(partner.id) || codes.has(partner.code)) fail('Each partner must have a unique ID and code.')
    ids.add(partner.id); codes.add(partner.code)
    for (const key of ['enabled', 'discountEnabled']) if (raw[key] !== undefined && typeof raw[key] !== 'boolean') fail(`Invalid ${key}: choose on or off.`)
    if (raw.discountType !== undefined && !['percent', 'fixed'].includes(raw.discountType)) fail('Discount type must be percent or fixed.')
    for (const key of ['discountValue', 'commissionPercent']) {
      const value = raw[key] === undefined ? 0 : raw[key]
      if (!['string', 'number'].includes(typeof value) || String(value).trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0) fail(`${key} must be a non-negative number.`)
    }
    if (partner.commissionPercent > 100 || (partner.discountType === 'percent' && partner.discountValue > 100)) fail('Percentages cannot exceed 100%.')
    for (const value of [partner.discountStart, partner.discountEnd]) if (value && !validReferralDate(value)) fail('Enter valid discount dates.')
    if (partner.discountStart && partner.discountEnd && partner.discountStart > partner.discountEnd) fail('Discount end date must be on or after its start date.')
    if (raw.discountBlackouts !== undefined && (!Array.isArray(raw.discountBlackouts) || raw.discountBlackouts.length > 100)) fail('Use up to 100 high-season date ranges.')
    for (const range of partner.discountBlackouts) if (!validReferralDate(range.startDate) || !validReferralDate(range.endDate) || range.startDate > range.endDate) fail('Enter valid high-season start and end dates.')
  }
}

export function resolveReferralPartner(partners, code) {
  const normalized = normalizeReferralCode(code)
  if (!normalized) fail('Enter a promo or referral code.')
  const partner = normalizePartners(partners).find((item) => item.code === normalized && item.enabled)
  if (!partner) fail('This promo or referral code is invalid or no longer active.')
  return partner
}

export function publicReferral(partner) {
  const { id, name, code, enabled, discountEnabled, discountType, discountValue, discountStart, discountEnd, discountBlackouts } = partner
  return { id, name, code, enabled, discountEnabled, discountType, discountValue, discountStart, discountEnd, discountBlackouts }
}

export function referralDiscount({ referral, pickupDate, vehicleRentalTotal, minimumRentalCharge = 0 }) {
  const gross = Math.max(0, cents(vehicleRentalTotal))
  const eligible = Boolean(referral && referral.enabled !== false && referral.discountEnabled && validReferralDate(pickupDate)
    && (!referral.discountStart || pickupDate >= referral.discountStart)
    && (!referral.discountEnd || pickupDate <= referral.discountEnd)
    && !(referral.discountBlackouts || []).some((range) => pickupDate >= range.startDate && pickupDate <= range.endDate))
  const requested = !eligible ? 0 : referral.discountType === 'fixed' ? cents(referral.discountValue) : Math.round(gross * Number(referral.discountValue) / 100)
  const available = Math.max(0, gross - Math.max(0, cents(minimumRentalCharge)))
  const discount = Math.min(Math.max(0, requested), available)
  return { amount: discount / 100, eligible, limitedByMinimum: requested > discount, vehicleRentalNet: (gross - discount) / 100 }
}

export function createReferralSnapshot(partner, quote, at) {
  if (!partner) return null
  return {
    partnerId: partner.id, partnerName: partner.name, code: partner.code,
    discountType: partner.discountType, discountValue: partner.discountValue,
    discountAmount: quote.vehicleDiscount,
    vehicleRentalGross: quote.vehicleRentalTotal,
    vehicleRentalNet: quote.vehicleRentalAfterDiscount,
    commissionBase: quote.vehicleRentalAfterDiscount,
    commissionPercent: partner.commissionPercent,
    commissionAmount: Math.round(cents(quote.vehicleRentalAfterDiscount) * partner.commissionPercent / 100) / 100,
    appliedAt: at, payoutStatus: 'unapproved',
  }
}

export function referralReportRows(bookings = [], { partnerId = 'all', status = 'accepted', from = '', to = '', dateBasis = 'returnDate' } = {}) {
  return bookings.filter((booking) => {
    if (!booking.referral?.partnerId || isDeletedBooking(booking)) return false
    if (partnerId !== 'all' && booking.referral.partnerId !== partnerId) return false
    if (status === 'accepted' ? !acceptedStatuses.has(booking.status) : status !== 'all' && booking.status !== status) return false
    const date = dateBasis === 'createdAt' ? (Number.isFinite(Date.parse(booking.createdAt)) ? arubaTodayIso(new Date(booking.createdAt)) : '') : booking[dateBasis === 'pickupDate' ? 'pickupDate' : 'returnDate']
    return (!from || date >= from) && (!to || date <= to)
  }).sort((a, b) => String(b.returnDate || '').localeCompare(String(a.returnDate || '')))
}

export function referralReportSummary(rows = []) {
  const sum = (predicate, field = 'commissionAmount') => rows.filter(predicate).reduce((total, booking) => total + cents(booking.referral[field]), 0) / 100
  return {
    bookings: rows.length,
    forecast: sum((b) => ['confirmed', 'active'].includes(b.status) && b.referral.payoutStatus !== 'paid'),
    review: sum((b) => b.status === 'completed' && (!b.referral.payoutStatus || b.referral.payoutStatus === 'unapproved')),
    approved: sum((b) => b.status === 'completed' && b.referral.payoutStatus === 'approved'),
    paid: sum((b) => b.referral.payoutStatus === 'paid'),
    discounts: sum((b) => acceptedStatuses.has(b.status), 'discountAmount'),
  }
}

export function referralReportCsv(rows = []) {
  const cell = (value) => {
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
    let text = String(value ?? '')
    if (/^[\s]*[=+\-@\t\r\n]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
  }
  const header = ['Booking', 'Customer', 'Partner', 'Code', 'Status', 'Pickup', 'Return', 'Vehicle rental', 'Discount', 'Vehicle after discount', 'Commission %', 'Commission', 'Payout status', 'Approved at', 'Paid at']
  const values = rows.map((b) => [b.id, b.customerName, b.referral.partnerName, b.referral.code, b.status, b.pickupDate, b.returnDate, b.referral.vehicleRentalGross, b.referral.discountAmount, b.referral.vehicleRentalNet, b.referral.commissionPercent, b.referral.commissionAmount, b.referral.payoutStatus || 'unapproved', b.referral.approvedAt, b.referral.paidAt])
  return '\uFEFF' + [header, ...values].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
