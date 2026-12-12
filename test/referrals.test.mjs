import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { createReferralSnapshot, normalizePartners, publicReferral, referralReportCsv, referralReportRows, referralReportSummary, resolveReferralPartner, validatePartnersPatch } from '../src/lib/referrals.js'
import { createFileSiteDataStore } from '../server/siteDataStore.mjs'
import { sanitizeSiteData } from '../server/siteDataCore.mjs'
import { createBookingService } from '../server/bookingService.mjs'
import { toCustomerBooking } from '../server/publicBookings.mjs'
import { translateText } from '../src/lib/i18n.js'
import { renderBookingReceivedCustomerEmail } from '../server/emailTemplates.mjs'

const [partner] = normalizePartners([{ id: 'top-tier', name: 'Top Tier', code: 'TOPTIER', enabled: true, discountEnabled: true, discountType: 'percent', discountValue: 10, commissionPercent: 10 }])
const quoteInput = { car: { pricePerDay: 100 }, pickupDate: '2026-11-20', returnDate: '2026-11-25', referral: partner }
const bookingInput = { id: 'referral-test', carId: 'c1', pickupDate: '2026-11-20', pickupTime: '08:00', returnDate: '2026-11-25', returnTime: '08:00', pickupLocation: 'Aruba Airport (AUA) (Shuttle)', returnLocation: 'Office → Airport Shuttle', flightNumber: 'AA123', airline: 'American Airlines', customerName: 'Referral Test', customerEmail: 'referral-test@example.com', passengerCount: 2, luggageCount: 1, paymentMethod: 'Cash', preferredLanguage: 'English', driverAge: 30, referralCode: ' topTier ' }

function setup() {
  const records = new Map(), sent = []
  const site = { cars: [{ id: 'c1', name: 'Compact', status: 'active', pricePerDay: 100 }], addons: [], partners: [structuredClone(partner)], settings: {} }
  const store = { async create(booking) { records.set(booking.id, structuredClone(booking)); return booking }, async get(id) { return structuredClone(records.get(id)) }, async list() { return [...records.values()].map(booking => structuredClone(booking)) }, async update(id, patch) { const saved = { ...records.get(id), ...structuredClone(patch) }; records.set(id, saved); return structuredClone(saved) } }
  const service = createBookingService({ store, now: () => new Date('2026-11-14T12:00:00Z'), getSiteData: async () => site, emailer: { async sendBookingReceived(payload) { sent.push(payload); return { customer: { skipped: true }, team: { skipped: true } } } } })
  return { service, site, store, records, sent }
}

test('percentage discount reduces the vehicle rental before tax and commission excludes all extras and fees', () => {
  const quote = calculateRentalQuote({ ...quoteInput, car: { pricePerDay: 100, hourlyRate: 10 }, returnTime: '13:30', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', serviceSettings: { hotelDeliveryIncluded: false, hotelDeliveryFee: 100, hotelCollectionFee: 80 }, driverAge: 23, paymentMethod: 'Credit', addonDetails: [{ total: 85 }] })
  assert.equal(quote.vehicleRentalTotal, 500)
  assert.equal(quote.vehicleDiscount, 50)
  assert.equal(quote.vehicleRentalAfterDiscount, 450)
  assert.equal(quote.hourlyTotal, 40)
  assert.equal(quote.under25FeeTotal, 90)
  assert.equal(quote.subtotal, 845)
  assert.equal(quote.estimatedTax, 59.15)
  assert.equal(quote.creditCardFee, 31.65)
  assert.equal(quote.total, 935.8)
  const snapshot = createReferralSnapshot(partner, quote, '2026-11-14T12:00:00Z')
  assert.equal(snapshot.commissionBase, 450)
  assert.equal(snapshot.commissionAmount, 45)
  assert.equal(quote.lineItems.find(line => line.type === 'referral_discount').total, -50)
  assert.equal(Math.round(quote.lineItems.filter(line => line.type !== 'credit_card_fee').reduce((sum, line) => sum + line.total, 0) * 100) / 100, quote.subtotal)
})

test('fixed and percentage discounts respect the minimum; cent rounding is consistent', () => {
  for (const referral of [{ ...partner, discountType: 'fixed', discountValue: 400 }, { ...partner, discountValue: 100 }]) {
    const quote = calculateRentalQuote({ ...quoteInput, referral })
    assert.equal(quote.vehicleDiscount, 315)
    assert.equal(quote.vehicleRentalAfterDiscount, 185)
    assert.equal(quote.referralDiscountLimitedByMinimum, true)
  }
  const minimum = calculateRentalQuote({ ...quoteInput, returnDate: '2026-11-21' })
  assert.equal(minimum.vehicleRentalTotal, 185)
  assert.equal(minimum.vehicleDiscount, 0)
  const rounded = calculateRentalQuote({ ...quoteInput, car: { pricePerDay: 111.11 }, referral: { ...partner, discountValue: 12.5 } })
  assert.equal(rounded.vehicleDiscount, 69.44)
  assert.equal(rounded.vehicleRentalAfterDiscount, 486.11)
  assert.equal(createReferralSnapshot({ ...partner, commissionPercent: 7.5 }, rounded, '').commissionAmount, 36.46)
})

test('turning discounts off and high-season pickup dates preserve referral tracking and commission', () => {
  const seasonal = { ...partner, discountStart: '2026-11-01', discountEnd: '2026-11-30', discountBlackouts: [{ startDate: '2026-11-20', endDate: '2026-11-25' }] }
  for (const [pickupDate, eligible] of [['2026-10-31', false], ['2026-11-01', true], ['2026-11-19', true], ['2026-11-20', false], ['2026-11-25', false], ['2026-11-26', true], ['2026-11-30', true], ['2026-12-01', false]]) {
    const quote = calculateRentalQuote({ ...quoteInput, pickupDate, returnDate: '2026-12-05', referral: seasonal })
    assert.equal(quote.referralDiscountEligible, eligible)
    assert.equal(quote.vehicleDiscount > 0, eligible)
  }
  const quote = calculateRentalQuote({ ...quoteInput, referral: { ...partner, discountEnabled: false } })
  const snapshot = createReferralSnapshot(partner, quote, '')
  assert.equal(quote.vehicleDiscount, 0)
  assert.equal(snapshot.commissionBase, 500)
  assert.equal(snapshot.commissionAmount, 50)
  assert.equal(resolveReferralPartner([seasonal], ' topTier ').id, partner.id)
  assert.throws(() => resolveReferralPartner([{ ...partner, enabled: false }], 'TOPTIER'), /invalid or no longer active/)
  assert.throws(() => resolveReferralPartner([partner], 'UNKNOWN'), /invalid or no longer active/)
})

test('partner edits validate duplicate codes, rates and date ranges; public data omits commission settings', () => {
  validatePartnersPatch({ partners: [partner] })
  for (const value of [-1, 101, '', null, true, 'bad', Infinity]) assert.throws(() => validatePartnersPatch({ partners: [{ ...partner, commissionPercent: value }] }))
  assert.throws(() => validatePartnersPatch({ partners: [partner, { ...partner, id: 'other', code: 'toptier' }] }), /unique/)
  assert.throws(() => validatePartnersPatch({ partners: [{ ...partner, discountStart: '2026-02-30' }] }), /valid discount/)
  assert.throws(() => validatePartnersPatch({ partners: [{ ...partner, discountBlackouts: [{ startDate: '2026-12-20', endDate: '2026-12-01' }] }] }), /valid high-season/)
  assert.throws(() => validatePartnersPatch({ partners: [{ ...partner, discountBlackouts: [null] }] }), /valid high-season/)
  assert.equal(publicReferral(partner).commissionPercent, undefined)
  assert.equal(sanitizeSiteData({ partners: [partner] }).partners, undefined)
  assert.equal(sanitizeSiteData({ partners: [partner] }, { admin: true }).partners[0].commissionPercent, 10)
})

test('partner settings persist through fresh file reads without altering other site settings', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nextgen-referrals-')), path = join(dir, 'site.json')
  try {
    await writeFile(path, JSON.stringify({ settings: { phone: '+1 202 555 0101', pickupPhone: '+1 202 555 0102', hotelCollectionFee: 42 } }))
    const store = createFileSiteDataStore(path)
    await store.update({ partners: [partner] })
    let saved = await createFileSiteDataStore(path).getAll()
    assert.equal(saved.partners[0].commissionPercent, 10)
    assert.equal(saved.settings.pickupPhone, '+1 202 555 0102')
    assert.equal(saved.settings.hotelCollectionFee, 42)
    await store.update({ settings: { afterHoursFee: 32.5 } })
    saved = await createFileSiteDataStore(path).getAll()
    assert.deepEqual(saved.partners, [partner])
    await assert.rejects(store.update({ partners: [partner, { ...partner, id: 'duplicate' }] }), /unique/)
    assert.equal(JSON.parse(await readFile(path, 'utf8')).partners.length, 1)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('server calculates referral terms from saved settings and preserves historical snapshots', async () => {
  const { service, site, sent } = setup()
  const saved = await service.createBookingRequest({ ...bookingInput, totalPrice: 1, vehicleDiscount: 499, referral: { commissionPercent: 99, commissionAmount: 999, payoutStatus: 'paid' } })
  assert.equal(saved.totalPrice, 481.5)
  assert.equal(saved.referral.commissionPercent, 10)
  assert.equal(saved.referral.commissionAmount, 45)
  assert.equal(saved.referral.payoutStatus, 'unapproved')
  site.partners[0].commissionPercent = 15
  site.partners[0].discountEnabled = false
  const second = await service.createBookingRequest({ ...bookingInput, id: 'new-terms' })
  assert.equal(second.referral.discountAmount, 0)
  assert.equal(second.referral.commissionAmount, 75)
  const first = (await service.listBookings()).find(booking => booking.id === saved.id)
  assert.equal(first.referral.commissionAmount, 45)
  assert.equal(first.referral.discountAmount, 50)
  const customer = toCustomerBooking(saved)
  assert.equal(customer.referral.commissionPercent, undefined)
  assert.equal(customer.referral.commissionAmount, undefined)
  assert.equal(customer.referral.discountAmount, 50)
  assert.ok(!sent[0].customerEmail.text.includes('commission'))
  await assert.rejects(service.createBookingRequest({ ...bookingInput, id: 'stale-discount', quotedVehicleDiscount: 50 }), /discount has changed/)
})

test('invalid codes fail before booking/email; uncoded requests cannot forge referral commissions', async () => {
  const { service, records, sent } = setup()
  await assert.rejects(service.createBookingRequest({ ...bookingInput, referralCode: 'WRONG' }), /invalid or no longer active/)
  assert.equal(records.size, 0); assert.equal(sent.length, 0)
  const saved = await service.createBookingRequest({ ...bookingInput, referralCode: '', referral: { partnerId: 'forged', commissionAmount: 999 } })
  assert.equal(saved.referral, null)
  assert.equal(saved.vehicleDiscount, 0)
})

test('only completed referrals can be approved, paid once, and kept unchanged after partner rate edits', async () => {
  const { service, store, sent } = setup()
  const saved = await service.createBookingRequest(bookingInput)
  await assert.rejects(service.updateReferralPayout(saved.id, { payoutStatus: 'approved' }), { statusCode: 409 })
  await store.update(saved.id, { status: 'completed' })
  await assert.rejects(service.updateReferralPayout(saved.id, { payoutStatus: 'paid' }), { statusCode: 409 })
  const approved = await service.updateReferralPayout(saved.id, { payoutStatus: 'approved', actor: 'admin@example.com' })
  assert.equal(approved.referral.commissionAmount, 45)
  assert.equal(approved.referral.approvedBy, 'admin@example.com')
  const paid = await service.updateReferralPayout(saved.id, { payoutStatus: 'paid', actor: 'admin@example.com', commissionAmount: 1 })
  assert.equal(paid.referral.commissionAmount, 45)
  assert.equal(paid.referral.paidBy, 'admin@example.com')
  assert.deepEqual(await service.updateReferralPayout(saved.id, { payoutStatus: 'paid' }), paid)
  await assert.rejects(service.updateReferralPayout(saved.id, { payoutStatus: 'unapproved' }), { statusCode: 409 })
  assert.equal(sent.length, 1)
  await service.deleteBooking(saved.id)
  await assert.rejects(service.updateReferralPayout(saved.id, { payoutStatus: 'paid' }), { statusCode: 409 })
})

test('reports use rental return dates, separate expected/review/approved/paid, and exclude cancelled/deleted by default', () => {
  const referral = createReferralSnapshot(partner, calculateRentalQuote(quoteInput), '')
  const base = { ...bookingInput, createdAt: '2026-11-01T02:00:00Z', referral }
  const records = ['pending', 'confirmed', 'active', 'completed', 'rejected', 'cancelled'].map(status => ({ ...base, id: status, status }))
  records.push({ ...base, id: 'approved', status: 'completed', referral: { ...referral, payoutStatus: 'approved' } }, { ...base, id: 'paid', status: 'completed', referral: { ...referral, payoutStatus: 'paid' } }, { ...base, id: 'deleted', status: 'completed', deletedAt: '2026-11-14T12:00:00Z' })
  const rows = referralReportRows(records, { from: '2026-11-01', to: '2026-11-30' })
  assert.equal(rows.length, 5)
  assert.deepEqual(referralReportSummary(rows), { bookings: 5, forecast: 90, review: 45, approved: 45, paid: 45, discounts: 250 })
  assert.equal(referralReportRows(records, { dateBasis: 'createdAt', from: '2026-11-01', to: '2026-11-30' }).length, 0)
  assert.equal(referralReportRows(records, { status: 'all' }).length, 8)
  assert.equal(referralReportRows(records, { partnerId: 'other' }).length, 0)
  const csv = referralReportCsv([{ ...rows[0], customerName: ' =HYPERLINK("bad")' }])
  assert.ok(csv.startsWith('\uFEFF'))
  assert.ok(csv.includes("' =HYPERLINK"))
  assert.ok(csv.includes('Commission %'))
})

test('discount lines and code messages are localized without exposing private commission terms', () => {
  for (const [locale, language] of [['es', 'Spanish'], ['nl', 'Dutch']]) {
    for (const text of ['Referral discount (TOPTIER)', 'Have a promo or referral code?', 'Apply code', 'Code applied.', 'Referral applied. No rental discount.', 'Referral recorded.']) assert.notEqual(translateText(text, locale), text)
    const quote = calculateRentalQuote(quoteInput)
    const email = renderBookingReceivedCustomerEmail({ ...bookingInput, preferredLanguage: language, pricingLineItems: quote.lineItems, subtotalPrice: quote.subtotal, estimatedTax: quote.estimatedTax, totalPrice: quote.total, referral: createReferralSnapshot(partner, quote, '') })
    assert.ok(email.text.includes('-$50'))
    assert.ok(!email.text.includes('Referral discount'))
    assert.ok(!email.text.includes('commission'))
  }
})
