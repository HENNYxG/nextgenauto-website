import assert from 'node:assert/strict'
import { pbkdf2Sync } from 'node:crypto'
import test from 'node:test'
import { applyBookingPatch, createBookingService } from '../server/bookingService.mjs'
import {
  renderBookingConfirmedEmail,
  renderBookingReceivedCustomerEmail,
  renderBookingRejectedEmail,
} from '../server/emailTemplates.mjs'
import * as emailTemplates from '../server/emailTemplates.mjs'
import { createEmailer } from '../server/emailer.mjs'
import { createServerAnalytics } from '../server/analytics.mjs'
import { createAdminToken, getAdminSession, verifyAdminToken } from '../server/adminAuth.mjs'
import { bookingToRow, rowToBooking } from '../server/bookingRows.mjs'
import { toAvailabilityBookings } from '../server/publicBookings.mjs'
import { createD1BookingStore } from '../server/d1BookingStore.mjs'
import { normalizeSiteData } from '../server/siteDataCore.mjs'
import worker from '../worker/index.mjs'
import * as bookingApi from '../src/lib/bookingApi.js'


const sampleBooking = {
  id: 'abc123',
  carId: 'c1',
  vehicleName: 'Compact',
  pickupDate: '2026-08-10',
  pickupTime: '08:00',
  returnDate: '2026-08-14',
  returnTime: '18:00',
  pickupLocation: 'Aruba Airport (AUA) (Shuttle)',
  returnLocation: 'Office to Airport Shuttle',
  customerName: 'Jane Traveler',
  customerFirstName: 'Jane',
  customerLastName: 'Traveler',
  customerEmail: 'jane@example.com',
  customerPhone: '+1 555 123 4567',
  customerWhatsapp: '+1 555 123 4567',
  driverAge: '34',
  passengerCount: 2,
  luggageCount: 1,
  paymentMethod: 'Credit',
  preferredLanguage: 'English',
  flightNumber: 'AA 1021',
  airline: 'American Airlines',
  flightArrivalDate: '2026-08-10',
  flightArrivalTime: '06:45',
  days: 4,
  vehiclePricePerDay: 39,
  subtotalPrice: 181,
  estimatedTax: 12.67,
  totalPrice: 193.67,
  carTotal: 156,
  addonTotalPrice: 25,
  addonDetails: [{ id: 'after-hours', label: 'After Hours Pickup/Dropoff', price: 25, total: 25 }],
}

test('airport pickup instructions email maps reservation details and safe contact links', () => {
  assert.equal(typeof emailTemplates.renderPickupInstructionsEmail, 'function')
  const email = emailTemplates.renderPickupInstructionsEmail({
    ...sampleBooking,
    customerFirstName: '<Jane>',
  })

  assert.match(email.subject, /Airport pickup instructions #ABC123/)
  assert.match(email.html, /Dear <strong>&lt;Jane&gt;<\/strong>/)
  assert.match(email.html, /Aug 10, 2026 at 8:00 AM/)
  assert.match(email.html, /ABC123/)
  assert.match(email.html, /Aruba Airport \(AUA\) \(Shuttle\)/)
  assert.match(email.html, /https:\/\/carsnextgen\.com\/faqs#pickup-instructions/)
  assert.match(email.html, /https:\/\/wa\.me\/2975614064/)
  assert.match(email.html, /\+297 561 ?4064/)
  assert.doesNotMatch(email.html, /742 8545|2977428545|Unsubscribe/i)
  assert.match(email.text, /Aug 10, 2026 at 8:00 AM/)
  assert.match(email.text, /Detailed instructions: https:\/\/carsnextgen\.com\/faqs#pickup-instructions/)
})

test('airport pickup instructions email follows the reservation language', () => {
  const spanish = emailTemplates.renderPickupInstructionsEmail({ ...sampleBooking, preferredLanguage: 'Spanish' })
  const dutch = emailTemplates.renderPickupInstructionsEmail({ ...sampleBooking, preferredLanguage: 'Dutch' })

  assert.match(spanish.subject, /Instrucciones de recogida en el aeropuerto/)
  assert.match(spanish.html, /Dónde encontrarnos/)
  assert.match(spanish.text, /DETALLES DE SU RECOGIDA/)
  assert.match(dutch.subject, /Ophaalinstructies luchthaven/)
  assert.match(dutch.html, /Waar u ons vindt/)
  assert.match(dutch.text, /UW OPHAALGEGEVENS/)
})

function memoryStore() {
  const bookings = new Map()
  return {
    async create(booking) {
      if (bookings.has(booking.id)) throw new Error('duplicate')
      bookings.set(booking.id, structuredClone(booking))
      return structuredClone(booking)
    },
    async get(id) {
      const booking = bookings.get(id)
      return booking ? structuredClone(booking) : null
    },
    async update(id, patch) {
      const booking = bookings.get(id)
      if (!booking) return null
      const updated = { ...booking, ...structuredClone(patch) }
      bookings.set(id, updated)
      return structuredClone(updated)
    },
    async delete(id) {
      const booking = bookings.get(id)
      if (!booking) return null
      bookings.delete(id)
      return structuredClone(booking)
    },
    async list() {
      return [...bookings.values()].map((booking) => structuredClone(booking))
    },
  }
}

function recordingEmailer(sent) {
  return {
    async sendBookingReceived(payload) {
      sent.push({ type: 'received', payload })
      return { customer: { skipped: true }, team: { skipped: true } }
    },
    async sendBookingConfirmed(payload) {
      sent.push({ type: 'confirmed', payload })
      return { skipped: true }
    },
    async sendBookingRejected(payload) {
      sent.push({ type: 'rejected', payload })
      return { skipped: true }
    },
  }
}

function fakeD1() {
  const siteData = new Map()
  const adminAuth = new Map()
  function statement(sql, args = []) {
    return {
      bind(...nextArgs) {
        return statement(sql, nextArgs)
      },
      async all() {
        if (/SELECT key, value FROM site_data/i.test(sql)) {
          return {
            results: [...siteData.entries()].map(([key, value]) => ({ key, value })),
          }
        }
        return { results: [] }
      },
      async first() {
        if (/SELECT value FROM admin_auth/i.test(sql)) {
          const [key] = args
          const value = adminAuth.get(key)
          return value ? { value } : null
        }
        return null
      },
      async run() {
        if (/INSERT INTO site_data/i.test(sql)) {
          const [key, value] = args
          siteData.set(key, value)
        }
        if (/INSERT INTO admin_auth/i.test(sql)) {
          const [key, value, , previousHash] = args
          if (adminAuth.has(key) && adminAuth.get(key) !== previousHash) return { success: true, meta: { changes: 0 } }
          adminAuth.set(key, value)
          return { success: true, meta: { changes: 1 } }
        }
        return { success: true }
      },
    }
  }
  return {
    prepare(sql) {
      return statement(sql)
    },
    async batch(statements) {
      return Promise.all(statements.map((item) => item.run()))
    },
  }
}

test('site settings default the minimum rental charge to $185', () => {
  const siteData = normalizeSiteData({ settings: { companyName: 'Configured company' } })

  assert.equal(siteData.settings.minimumRentalCharge, 185)
})

test('site data normalization preserves a client-configured phone number', () => {
  const siteData = normalizeSiteData({
    settings: { phone: '+297 742 8545', whatsapp: '+297 742 8545' },
  })

  assert.equal(siteData.settings.phone, '+297 742 8545')
  assert.equal(siteData.settings.whatsapp, '+297 742 8545')
})

function fakeBookingD1() {
  const rows = new Map()
  const insertKeys = [
    'id',
    'reservation_number',
    'car_id',
    'pickup_date',
    'pickup_time',
    'return_date',
    'return_time',
    'pickup_location',
    'return_location',
    'customer_first_name',
    'customer_last_name',
    'customer_name',
    'customer_email',
    'customer_whatsapp',
    'customer_phone',
    'driver_age',
    'subtotal_price',
    'estimated_tax',
    'total_price',
    'status',
    'rejection_reason',
    'rejection_category',
    'email_state',
    'raw_payload',
    'created_at',
    'updated_at',
  ]
  const updateKeys = [
    'reservation_number', 'car_id', 'pickup_date', 'pickup_time', 'return_date', 'return_time',
    'pickup_location', 'return_location', 'customer_first_name', 'customer_last_name', 'customer_name',
    'customer_email', 'customer_whatsapp', 'customer_phone', 'driver_age', 'subtotal_price',
    'estimated_tax', 'total_price', 'status', 'rejection_reason', 'rejection_category', 'email_state',
    'raw_payload', 'updated_at',
  ]
  function statement(sql, args = []) {
    return {
      bind(...nextArgs) {
        return statement(sql, nextArgs)
      },
      async all() {
        if (/SELECT \* FROM bookings ORDER BY created_at DESC/i.test(sql)) {
          return { results: [...rows.values()].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))) }
        }
        return { results: [] }
      },
      async first() {
        if (/SELECT \* FROM bookings WHERE id = \? LIMIT 1/i.test(sql)) {
          return rows.get(args[0]) || null
        }
        return null
      },
      async run() {
        if (/INSERT INTO bookings/i.test(sql)) {
          const row = Object.fromEntries(insertKeys.map((key, index) => [key, args[index]]))
          rows.set(row.id, row)
        }
        if (/UPDATE bookings SET/i.test(sql)) {
          const id = args.at(-1)
          const current = rows.get(id)
          if (current) rows.set(id, { ...current, ...Object.fromEntries(updateKeys.map((key, index) => [key, args[index]])) })
        }
        if (/DELETE FROM bookings WHERE id = \?/i.test(sql)) rows.delete(args[0])
        return { success: true }
      },
    }
  }
  return {
    prepare(sql) {
      return statement(sql)
    },
  }
}

test('creating a booking persists pending request and queues customer/team received emails', async () => {
  const sent = []
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer(sent),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })

  const booking = await service.createBookingRequest(sampleBooking)

  assert.equal(booking.status, 'pending')
  assert.equal(booking.createdAt, '2026-07-03T12:00:00.000Z')
  assert.equal(sent.length, 1)
  assert.equal(sent[0].type, 'received')
  assert.match(sent[0].payload.customerEmail.html, /Booking request received/)
  assert.match(sent[0].payload.customerEmail.text, /Booking request received/)
  assert.match(sent[0].payload.teamEmail.html, /New booking request/)
})

test('customer emails use the phone saved in site settings', async () => {
  const sent = []
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer(sent),
    getSiteData: async () => ({
      cars: [{
        id: 'c1',
        name: 'Compact',
        status: 'active',
        soldOut: false,
        pricePerDay: 39,
        hourlyRate: 10,
        gracePeriodHours: 2,
        under25FeeEnabled: true,
        under25FeePerDay: 18,
        dynamicPricing: [],
      }],
      addons: [],
      settings: { phone: '+297 7428545', minimumRentalCharge: 185 },
    }),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })

  await service.createBookingRequest(sampleBooking)

  assert.match(sent[0].payload.customerEmail.html, /\+297 7428545/)
  assert.doesNotMatch(sent[0].payload.customerEmail.html, /2975614064/)
})

test('booking creation forwards consented Meta context without storing network identifiers', async () => {
  const analyticsCalls = []
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    analytics: {
      async trackBookingRequestCreated(booking, tracking) {
        analyticsCalls.push({ booking, tracking })
      },
    },
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })

  const saved = await service.createBookingRequest({
    booking: sampleBooking,
    tracking: {
      consent: true,
      eventId: 'booking-lead-event-123',
      fbp: 'fb.1.1720000000.123456789',
      fbc: 'fb.1.1720000000.click-id',
      eventSourceUrl: 'https://carsnextgen.com/booking?private=value',
      clientIp: '203.0.113.10',
      clientUserAgent: 'Meta test agent',
    },
  })

  assert.equal(saved.metaMarketingConsent, true)
  assert.equal(saved.metaLeadEventId, 'booking-lead-event-123')
  assert.equal(saved.fbp, undefined)
  assert.equal(saved.fbc, undefined)
  assert.equal(saved.clientIp, undefined)
  assert.equal(saved.clientUserAgent, undefined)
  assert.equal(analyticsCalls[0].tracking.fbp, 'fb.1.1720000000.123456789')
  assert.equal(analyticsCalls[0].tracking.eventSourceUrl, 'https://carsnextgen.com/booking')
})

test('server rejects short rentals and sold-out cars, then replaces browser totals with an authoritative quote', async () => {
  const car = {
    id: 'c2',
    name: 'Mid-Size',
    category: 'Mid-Size',
    status: 'active',
    soldOut: false,
    pricePerDay: 55,
    hourlyRate: 10,
    gracePeriodHours: 2,
    under25FeeEnabled: true,
    under25FeePerDay: 18,
    dynamicPricing: [],
  }
  const makeService = (overrides = {}) => createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    getSiteData: async () => ({ cars: [{ ...car, ...overrides }] }),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })

  await assert.rejects(
    makeService().createBookingRequest({
      ...sampleBooking,
      id: 'too-short',
      carId: 'c2',
      pickupDate: '2026-08-10',
      returnDate: '2026-08-10',
    }),
    /at least 1 day/i,
  )
  await assert.rejects(
    makeService({ soldOut: true }).createBookingRequest({
      ...sampleBooking,
      id: 'sold-out',
      carId: 'c2',
    }),
    /sold out/i,
  )
  await assert.rejects(
    makeService().createBookingRequest({
      ...sampleBooking,
      id: 'missing-hotel-details',
      carId: 'c2',
      pickupTime: '08:30',
      pickupLocation: 'Hotel/Airbnb Drop Off',
      pickupAccommodationName: '',
      pickupAccommodationAddress: '',
    }),
    /pickupAccommodationName, pickupAccommodationAddress/,
  )

  const saved = await makeService().createBookingRequest({
    ...sampleBooking,
    id: 'server-quote',
    returnAccommodationName: 'Return hotel',
    returnAccommodationAddress: 'Return address',
    carId: 'c2',
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-12',
    returnTime: '11:00',
    returnLocation: 'Hotel/Airbnb Pick-up',
    driverAge: 24,
    subtotalPrice: 1,
    estimatedTax: 0,
    totalPrice: 1,
  })

  assert.equal(saved.actualRentalDays, 2)
  assert.equal(saved.vehicleDaysTotal, 110)
  assert.equal(saved.minimumRentalCharge, 185)
  assert.equal(saved.minimumChargeAdjustment, 75)
  assert.equal(saved.minimumChargeApplied, true)
  assert.equal(saved.carTotal, 185)
  assert.equal(saved.hourlyTotal, 10)
  assert.equal(saved.hotelPickupFee, 15)
  assert.equal(saved.under25FeeTotal, 36)
  assert.equal(saved.subtotalPrice, 246)
  assert.equal(saved.estimatedTax, 17.22)
  assert.equal(saved.creditCardFee, 9.21)
  assert.equal(saved.totalPrice, 272.43)
  assert.ok(saved.pricingLineItems.some((item) => item.type === 'minimum_charge' && item.total === 75))
  assert.ok(saved.pricingLineItems.some((item) => item.type === 'free_hours'))
  assert.ok(saved.pricingLineItems.some((item) => item.type === 'credit_card_fee' && item.total === 9.21))
})

test('server uses the saved minimum rental charge instead of a submitted customer value', async () => {
  const car = {
    id: 'c2',
    name: 'Mid-Size',
    category: 'Mid-Size',
    status: 'active',
    soldOut: false,
    pricePerDay: 55,
    hourlyRate: 10,
    gracePeriodHours: 2,
    under25FeeEnabled: true,
    under25FeePerDay: 18,
    dynamicPricing: [],
  }
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    getSiteData: async () => ({
      cars: [car],
      addons: [],
      settings: { minimumRentalCharge: 200, chargeTaxForCashPayments: false },
    }),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })

  const saved = await service.createBookingRequest({
    ...sampleBooking,
    id: 'saved-minimum-charge',
    carId: 'c2',
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-12',
    returnTime: '08:00',
    returnLocation: 'Office to Airport Shuttle',
    driverAge: 30,
    paymentMethod: 'Cash',
    minimumRentalCharge: 1,
    minimumChargeAdjustment: 0,
    subtotalPrice: 1,
    totalPrice: 1,
  })

  assert.equal(saved.minimumRentalCharge, 200)
  assert.equal(saved.minimumChargeAdjustment, 90)
  assert.equal(saved.carTotal, 200)
  assert.equal(saved.subtotalPrice, 200)
  assert.equal(saved.totalPrice, 200)
})

test('after-hours pickup and drop-off are charged once per selected service', async () => {
  const car = {
    id: 'c2',
    name: 'Mid-Size',
    category: 'Mid-Size',
    status: 'active',
    soldOut: false,
    pricePerDay: 55,
    hourlyRate: 10,
    gracePeriodHours: 2,
    under25FeeEnabled: true,
    under25FeePerDay: 18,
    dynamicPricing: [],
  }

  async function createAfterHoursCase(id, afterHoursPickup, afterHoursDropoff) {
    const service = createBookingService({
      store: memoryStore(),
      emailer: recordingEmailer([]),
      getSiteData: async () => ({ cars: [car], addons: [], settings: { afterHoursFee: 25 } }),
      now: () => new Date('2026-07-03T12:00:00.000Z'),
    })
    return service.createBookingRequest({
      ...sampleBooking,
      id,
      carId: car.id,
      pickupDate: '2026-08-10',
      pickupTime: afterHoursPickup ? '07:00' : '08:00',
      returnDate: '2026-08-14',
      returnTime: afterHoursDropoff ? '18:00' : '08:00',
      paymentMethod: 'Cash',
      addons: ['after-hours'],
      addonQuantities: { 'after-hours': 99 },
      afterHoursPickup,
      afterHoursDropoff,
    })
  }

  const pickupOnly = await createAfterHoursCase('pickup-only', true, false)
  const dropoffOnly = await createAfterHoursCase('dropoff-only', false, true)
  const both = await createAfterHoursCase('both', true, true)
  const neither = await createAfterHoursCase('neither', false, false)

  assert.equal(pickupOnly.addonDetails[0].quantity, 1)
  assert.equal(pickupOnly.addonTotalPrice, 25)
  assert.equal(dropoffOnly.addonDetails[0].quantity, 1)
  assert.equal(dropoffOnly.addonTotalPrice, 25)
  assert.equal(both.addonDetails[0].quantity, 2)
  assert.equal(both.addonDetails[0].total, 50)
  assert.equal(both.addonTotalPrice, 50)
  assert.equal(neither.addonTotalPrice, 0)
  assert.match(both.pricingLineItems.find((item) => item.id === 'after-hours').label, /2.*\$25|\$25.*2/)
  const bothEmail = renderBookingReceivedCustomerEmail(both)
  assert.match(bothEmail.html, /After Hours Pickup\/Dropoff \(2 × \$25\)/)
  assert.match(bothEmail.text, /After Hours Pickup\/Dropoff \(2 × \$25\)/)
})

test('add-on pricing uses the catalog billing type and quantity setting', async () => {
  const car = { id: 'c2', name: 'Mid-Size', category: 'Mid-Size', status: 'active', pricePerDay: 55 }
  const addons = [
    { id: 'child-seat', name: 'Child Seat', pricePerDay: 5 },
    { id: 'beach-chairs', name: 'Beach Chairs', pricePerDay: 5, quantity: true },
    { id: 'kit', name: 'Welcome Kit', pricePerDay: 12.35, billingType: 'one-time', quantity: true },
    { id: 'map', name: 'Map', pricePerDay: 7.25, billingType: 'one-time', quantity: false },
    { id: 'umbrella', name: 'Umbrella', pricePerDay: 2.15, billingType: 'daily', quantity: true },
  ]
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    getSiteData: async () => ({ cars: [car], addons }),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  const saved = await service.createBookingRequest({
    ...sampleBooking,
    id: 'addon-billing-types',
    carId: car.id,
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-14',
    returnTime: '08:00',
    addons: addons.map(({ id }) => id),
    addonQuantities: { 'child-seat': 9, 'beach-chairs': 2, kit: 3, map: 9, umbrella: 1.5 },
    addonDetails: [],
    addonTotalPrice: 1,
  })

  assert.deepEqual(saved.addonQuantities, { 'child-seat': 1, 'beach-chairs': 2, kit: 3, map: 1, umbrella: 1 })
  assert.deepEqual(saved.addonDetails.map(({ billingType, total }) => [billingType, total]), [
    ['daily', 20], ['daily', 40], ['one-time', 37.05], ['one-time', 7.25], ['daily', 8.6],
  ])
  assert.equal(saved.addonTotalPrice, 112.9)
  assert.deepEqual(saved.pricingLineItems.find((item) => item.id === 'kit'), {
    type: 'addon', id: 'kit', label: 'Welcome Kit x3 (one-time)', quantity: 3, unitPrice: 12.35, total: 37.05,
  })
  assert.match(renderBookingReceivedCustomerEmail(saved).text, /Welcome Kit x3 \(one-time\)/)
  assert.match(renderBookingReceivedCustomerEmail({ ...saved, pricingLineItems: [], days: 1 }).text,
    /Add-on: Welcome Kit x3 \(one-time\): \$37\.05/)
})

test('server enforces the rounded half-hour pickup and accepts one-day rentals', async () => {
  const car = {
    id: 'c2', name: 'Mid-Size', category: 'Mid-Size', status: 'active', soldOut: false,
    pricePerDay: 55, dynamicPricing: [],
  }
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    getSiteData: async () => ({ cars: [car], addons: [] }),
    now: () => new Date('2026-08-10T14:07:00.000Z'),
  })

  await assert.rejects(
    service.createBookingRequest({
      ...sampleBooking,
      id: 'before-half-hour',
      carId: car.id,
      pickupDate: '2026-08-10',
      pickupTime: '10:29',
      returnDate: '2026-08-13',
    }),
    /next half-hour/i,
  )

  const accepted = await service.createBookingRequest({
    ...sampleBooking,
    id: 'next-half-hour',
    carId: car.id,
    pickupDate: '2026-08-10',
    pickupTime: '10:30',
    returnDate: '2026-08-11',
  })
  assert.equal(accepted.pickupTime, '10:30')
  assert.equal(accepted.minimumRentalCharge, 185)
  assert.equal(accepted.minimumChargeAdjustment, 130)
})

test('admin schedules airport pickup instructions in Resend for a confirmed reservation within 30 days', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, status: 'confirmed', emailState: {}, events: [] })
  const calls = []
  const service = createBookingService({
    store,
    emailer: {
      assertReady() {},
      async schedulePickupInstructions(payload) {
        calls.push(payload)
        return { id: 'pickup_scheduled_1' }
      },
    },
    now: () => new Date('2026-07-20T14:00:00.000Z'),
  })

  assert.equal(typeof service.schedulePickupInstructions, 'function')
  const updated = await service.schedulePickupInstructions(sampleBooking.id, { actor: 'admin@example.com' })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].scheduledAt, '2026-08-08T12:00:00.000Z')
  assert.equal(calls[0].revision, 1)
  assert.match(calls[0].pickupEmail.subject, /Airport pickup instructions #ABC123/)
  assert.deepEqual(updated.emailState.pickupInstructions, {
    status: 'scheduled',
    scheduledFor: '2026-08-08T12:00:00.000Z',
    requestedAt: '2026-07-20T14:00:00.000Z',
    requestedBy: 'admin@example.com',
    revision: 1,
    resendEmailId: 'pickup_scheduled_1',
  })
})

test('rescheduling pickup instructions cancels the previous Resend email and increments its revision', async () => {
  const store = memoryStore()
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    emailState: {
      pickupInstructions: {
        status: 'scheduled',
        scheduledFor: '2026-08-08T12:00:00.000Z',
        revision: 1,
        resendEmailId: 'pickup_old',
      },
    },
    events: [],
  })
  const calls = []
  const service = createBookingService({
    store,
    emailer: {
      assertReady() {},
      async cancelScheduledEmail(id) { calls.push({ type: 'cancel', id }) },
      async schedulePickupInstructions(payload) {
        calls.push({ type: 'schedule', revision: payload.revision })
        return { id: 'pickup_new' }
      },
    },
    now: () => new Date('2026-07-20T14:00:00.000Z'),
  })

  const updated = await service.schedulePickupInstructions(sampleBooking.id, { actor: 'admin@example.com' })

  assert.deepEqual(calls, [
    { type: 'cancel', id: 'pickup_old' },
    { type: 'schedule', revision: 2 },
  ])
  assert.equal(updated.emailState.pickupInstructions.revision, 2)
  assert.equal(updated.emailState.pickupInstructions.resendEmailId, 'pickup_new')
})

test('changing the preferred language recreates an unsent pickup email with updated content', async () => {
  const store = memoryStore()
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    preferredLanguage: 'English',
    emailState: {
      pickupInstructions: {
        status: 'scheduled',
        scheduledFor: '2026-08-08T12:00:00.000Z',
        revision: 1,
        resendEmailId: 'pickup_english',
      },
    },
    events: [],
  })
  const calls = []
  const service = createBookingService({
    store,
    emailer: {
      async cancelScheduledEmail(id) { calls.push({ type: 'cancel', id }) },
      async schedulePickupInstructions(payload) {
        calls.push({ type: 'schedule', subject: payload.pickupEmail.subject, revision: payload.revision })
        return { id: 'pickup_spanish' }
      },
    },
    now: () => new Date('2026-07-20T14:00:00.000Z'),
  })

  const updated = await service.updateBookingDetails(sampleBooking.id, {
    preferredLanguage: 'Spanish',
    actor: 'admin@example.com',
  })

  assert.deepEqual(calls, [
    { type: 'cancel', id: 'pickup_english' },
    { type: 'schedule', subject: 'Instrucciones de recogida en el aeropuerto #ABC123 | Next Gen Car Rental Aruba', revision: 2 },
  ])
  assert.equal(updated.preferredLanguage, 'Spanish')
  assert.equal(updated.emailState.pickupInstructions.revision, 2)
  assert.equal(updated.emailState.pickupInstructions.resendEmailId, 'pickup_spanish')
})

test('pickup instructions send immediately after the 8 AM two-day cutoff', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, status: 'confirmed', emailState: {}, events: [] })
  const calls = []
  const service = createBookingService({
    store,
    emailer: {
      assertReady() {},
      async schedulePickupInstructions(payload) {
        calls.push(payload)
        return { id: 'pickup_immediate' }
      },
    },
    now: () => new Date('2026-08-08T12:01:00.000Z'),
  })

  const updated = await service.schedulePickupInstructions(sampleBooking.id)

  assert.equal(calls[0].scheduledAt, undefined)
  assert.equal(updated.emailState.pickupInstructions.status, 'sent')
  assert.equal(updated.emailState.pickupInstructions.sentAt, '2026-08-08T12:01:00.000Z')
})

test('pickup instructions stay queued locally until they enter Resend’s 30-day window', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, status: 'confirmed', emailState: {}, events: [] })
  const service = createBookingService({
    store,
    emailer: { assertReady() {} },
    now: () => new Date('2026-07-01T12:00:00.000Z'),
  })

  const updated = await service.schedulePickupInstructions(sampleBooking.id)

  assert.equal(updated.emailState.pickupInstructions.status, 'queued')
  assert.equal(updated.emailState.pickupInstructions.scheduledFor, '2026-08-08T12:00:00.000Z')
  assert.equal(updated.emailState.pickupInstructions.resendEmailId, undefined)
})

test('pickup instructions are limited to confirmed Aruba Airport reservations', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, id: 'pending-airport', status: 'pending' })
  await store.create({ ...sampleBooking, id: 'confirmed-hotel', status: 'confirmed', pickupLocation: 'Hotel/Airbnb Drop Off' })
  const service = createBookingService({ store, emailer: { assertReady() {} } })

  await assert.rejects(service.schedulePickupInstructions('pending-airport'), /confirmed reservation/i)
  await assert.rejects(service.schedulePickupInstructions('confirmed-hotel'), /Aruba Airport pickup/i)
})

test('scheduled worker promotes a long-range queued pickup email into Resend', async () => {
  const store = memoryStore()
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    emailState: {
      pickupInstructions: {
        status: 'queued',
        scheduledFor: '2026-08-08T12:00:00.000Z',
        requestedAt: '2026-07-01T12:00:00.000Z',
        requestedBy: 'admin@example.com',
        revision: 1,
      },
    },
    events: [],
  })
  const calls = []
  const service = createBookingService({
    store,
    emailer: {
      assertReady() {},
      async schedulePickupInstructions(payload) {
        calls.push(payload)
        return { id: 'pickup_scheduled_from_queue' }
      },
    },
    now: () => new Date('2026-07-20T12:00:00.000Z'),
  })

  assert.equal(typeof service.processPickupInstructionsQueue, 'function')
  const processed = await service.processPickupInstructionsQueue()
  const updated = await store.get(sampleBooking.id)

  assert.equal(processed.length, 1)
  assert.equal(calls[0].scheduledAt, '2026-08-08T12:00:00.000Z')
  assert.equal(calls[0].revision, 1)
  assert.equal(updated.emailState.pickupInstructions.status, 'scheduled')
  assert.equal(updated.emailState.pickupInstructions.resendEmailId, 'pickup_scheduled_from_queue')
})

test('scheduled worker keeps a failed pickup email queued and continues processing other reservations', async () => {
  const store = memoryStore()
  const queuedState = {
    status: 'queued',
    scheduledFor: '2026-08-08T12:00:00.000Z',
    requestedAt: '2026-07-01T12:00:00.000Z',
    revision: 1,
  }
  await store.create({ ...sampleBooking, id: 'fails', status: 'confirmed', emailState: { pickupInstructions: queuedState }, events: [] })
  await store.create({ ...sampleBooking, id: 'succeeds', status: 'confirmed', emailState: { pickupInstructions: queuedState }, events: [] })
  const service = createBookingService({
    store,
    emailer: {
      assertReady() {},
      async schedulePickupInstructions({ booking }) {
        if (booking.id === 'fails') throw new Error('Resend temporarily unavailable')
        return { id: 'pickup_success' }
      },
    },
    now: () => new Date('2026-07-20T12:00:00.000Z'),
  })

  const processed = await service.processPickupInstructionsQueue()
  const failed = await store.get('fails')
  const succeeded = await store.get('succeeds')

  assert.deepEqual(processed.map((booking) => booking.id), ['succeeds'])
  assert.equal(failed.emailState.pickupInstructions.status, 'queued')
  assert.equal(failed.emailState.pickupInstructions.lastError, 'Resend temporarily unavailable')
  assert.equal(failed.emailState.pickupInstructions.lastAttemptAt, '2026-07-20T12:00:00.000Z')
  assert.equal(succeeded.emailState.pickupInstructions.status, 'scheduled')
})

test('admin can cancel an unsent airport pickup instructions email', async () => {
  const store = memoryStore()
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    emailState: {
      pickupInstructions: {
        status: 'scheduled',
        scheduledFor: '2026-08-08T12:00:00.000Z',
        requestedAt: '2026-07-20T12:00:00.000Z',
        requestedBy: 'admin@example.com',
        revision: 1,
        resendEmailId: 'pickup_scheduled_1',
      },
    },
    events: [],
  })
  const cancelled = []
  const service = createBookingService({
    store,
    emailer: {
      assertReady() {},
      async cancelScheduledEmail(id) {
        cancelled.push(id)
        return { id }
      },
    },
    now: () => new Date('2026-07-21T12:00:00.000Z'),
  })

  assert.equal(typeof service.cancelPickupInstructions, 'function')
  const updated = await service.cancelPickupInstructions(sampleBooking.id, { actor: 'admin@example.com' })

  assert.deepEqual(cancelled, ['pickup_scheduled_1'])
  assert.equal(updated.emailState.pickupInstructions.status, 'cancelled')
  assert.equal(updated.emailState.pickupInstructions.cancelledAt, '2026-07-21T12:00:00.000Z')
  assert.equal(updated.emailState.pickupInstructions.cancelledBy, 'admin@example.com')
})

test('cancelling a reservation also cancels its unsent pickup email', async () => {
  const store = memoryStore()
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    emailState: {
      pickupInstructions: {
        status: 'scheduled',
        scheduledFor: '2026-08-08T12:00:00.000Z',
        revision: 1,
        resendEmailId: 'pickup_scheduled_1',
      },
    },
    events: [],
  })
  const cancelled = []
  const service = createBookingService({
    store,
    emailer: {
      async cancelScheduledEmail(id) {
        cancelled.push(id)
        return { id }
      },
    },
    now: () => new Date('2026-07-21T12:00:00.000Z'),
  })

  const updated = await service.updateBookingStatus(sampleBooking.id, {
    status: 'cancelled',
    actor: 'admin@example.com',
  })

  assert.deepEqual(cancelled, ['pickup_scheduled_1'])
  assert.equal(updated.status, 'cancelled')
  assert.equal(updated.emailState.pickupInstructions.status, 'cancelled')
})

test('deleting a reservation cancels its unsent pickup email first', async () => {
  const store = memoryStore()
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    emailState: { pickupInstructions: { status: 'scheduled', resendEmailId: 'pickup_scheduled_1' } },
    events: [],
  })
  const cancelled = []
  const service = createBookingService({
    store,
    emailer: {
      async cancelScheduledEmail(id) {
        cancelled.push(id)
        return { id }
      },
    },
  })

  await service.deleteBooking(sampleBooking.id)

  assert.deepEqual(cancelled, ['pickup_scheduled_1'])
  const deleted = await store.get(sampleBooking.id)
  assert.ok(deleted.deletedAt)
  assert.equal(deleted.emailState.pickupInstructions.status, 'cancelled')
})

test('server removes tax from cash bookings only when the saved setting disables it', async () => {
  const car = {
    id: 'c2',
    name: 'Mid-Size',
    category: 'Mid-Size',
    status: 'active',
    soldOut: false,
    pricePerDay: 55,
    hourlyRate: 10,
    gracePeriodHours: 2,
    under25FeeEnabled: true,
    under25FeePerDay: 18,
    dynamicPricing: [],
  }
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    getSiteData: async () => ({
      cars: [car],
      addons: [],
      settings: { chargeTaxForCashPayments: false, minimumRentalCharge: 0 },
    }),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })

  const saved = await service.createBookingRequest({
    ...sampleBooking,
    id: 'cash-no-tax',
    carId: 'c2',
    pickupDate: '2026-08-10',
    pickupTime: '08:00',
    returnDate: '2026-08-13',
    returnTime: '08:00',
    returnLocation: 'Office to Airport Shuttle',
    driverAge: 30,
    paymentMethod: 'Cash',
    subtotalPrice: 1,
    estimatedTax: 99,
    totalPrice: 100,
  })

  assert.equal(saved.subtotalPrice, 165)
  assert.equal(saved.estimatedTax, 0)
  assert.equal(saved.creditCardFee, 0)
  assert.equal(saved.totalPrice, 165)
})

test('booking lifecycle analytics tracks created, accepted, and rejected without blocking booking flow', async (t) => {
  const events = []
  const warnings = []
  t.mock.method(console, 'warn', (message) => warnings.push(message))
  const analytics = {
    async trackBookingRequestCreated(booking) {
      events.push({ type: 'created', id: booking.id, status: booking.status })
    },
    async trackBookingRequestAccepted(booking) {
      events.push({ type: 'accepted', id: booking.id, status: booking.status })
    },
    async trackBookingPickedUp(booking) {
      events.push({ type: 'picked_up', id: booking.id, status: booking.status })
    },
    async trackBookingCompleted(booking) {
      events.push({ type: 'completed', id: booking.id, status: booking.status })
    },
    async trackBookingRequestRejected() {
      throw new Error('GA unavailable')
    },
  }
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    analytics,
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)
  await service.updateBookingStatus('abc123', { status: 'confirmed', actor: 'office@carsnextgen.com' })
  await service.updateBookingStatus('abc123', { status: 'active', actor: 'office@carsnextgen.com' })
  await service.updateBookingStatus('abc123', { status: 'completed', actor: 'office@carsnextgen.com' })

  const second = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer([]),
    analytics,
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  await second.createBookingRequest({ ...sampleBooking, id: 'reject-me' })
  const rejected = await second.updateBookingStatus('reject-me', {
    status: 'rejected',
    rejectionReason: 'Vehicle unavailable for this test.',
  })

  assert.equal(rejected.status, 'rejected')
  assert.deepEqual(events, [
    { type: 'created', id: 'abc123', status: 'pending' },
    { type: 'accepted', id: 'abc123', status: 'confirmed' },
    { type: 'picked_up', id: 'abc123', status: 'active' },
    { type: 'completed', id: 'abc123', status: 'completed' },
    { type: 'created', id: 'reject-me', status: 'pending' },
  ])
  assert.match(warnings[0], /Booking analytics failed: GA unavailable/)
})

test('confirming a booking stores acceptance metadata and sends confirmation email', async () => {
  const sent = []
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer(sent),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)

  const confirmed = await service.updateBookingStatus('abc123', { status: 'confirmed', actor: 'office@carsnextgen.com' })

  assert.equal(confirmed.status, 'confirmed')
  assert.equal(confirmed.acceptedBy, 'office@carsnextgen.com')
  assert.equal(sent.at(-1).type, 'confirmed')
  assert.match(sent.at(-1).payload.confirmationEmail.html, /Booking request accepted/)
})

test('decision email failure leaves booking pending for retry', async () => {
  const store = memoryStore()
  const service = createBookingService({
    store,
    emailer: {
      ...recordingEmailer([]),
      async sendBookingConfirmed() {
        throw new Error('Resend unavailable')
      },
    },
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)

  await assert.rejects(
    service.updateBookingStatus('abc123', { status: 'confirmed', actor: 'office@carsnextgen.com' }),
    /Resend unavailable/,
  )

  const booking = await store.get('abc123')
  assert.equal(booking.status, 'pending')
  assert.equal(booking.acceptedAt, undefined)
  assert.equal(booking.emailState.confirmation, undefined)
})

test('rejecting a booking requires and stores a customer-facing reason', async () => {
  const sent = []
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer(sent),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)

  await assert.rejects(
    service.updateBookingStatus('abc123', { status: 'rejected' }),
    /rejection reason is required/i,
  )
  const rejected = await service.updateBookingStatus('abc123', {
    status: 'rejected',
    rejectionCategory: 'Vehicle unavailable',
    rejectionReason: 'The compact class is already booked for your selected dates.',
  })

  assert.equal(rejected.status, 'rejected')
  assert.equal(rejected.rejectionCategory, 'Vehicle unavailable')
  assert.equal(sent.at(-1).type, 'rejected')
  assert.match(sent.at(-1).payload.rejectionEmail.html, /compact class is already booked/)
  assert.match(sent.at(-1).payload.rejectionEmail.text, /compact class is already booked/)
})

test('rejection email escapes admin-provided reason', () => {
  const email = renderBookingRejectedEmail({
    ...sampleBooking,
    rejectionReason: '<script>alert("x")</script>',
  })

  assert.doesNotMatch(email.html, /<script>/)
  assert.match(email.html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/)
})

test('customer email includes dynamic name, details, 24-hour copy, and pricing breakdown', () => {
  const email = renderBookingReceivedCustomerEmail(sampleBooking, { companyName: 'Next Gen Car Rental Aruba' })

  assert.match(email.subject, /Booking request received #ABC123 \| Next Gen Car Rental Aruba/)
  assert.match(email.html, /Hi Jane, we received your booking request/)
  assert.match(email.html, /within 24 hours/)
  assert.match(email.html, /Pickup and return/)
  assert.match(email.html, /Customer information/)
  assert.match(email.html, /Pricing breakdown/)
  assert.match(email.html, /Compact/)
  assert.match(email.html, /Last name/)
  assert.doesNotMatch(email.html, /Full name/)
  assert.match(email.html, /Flight number/)
  assert.match(email.html, /Arrival date/)
  assert.match(email.html, /Arrival time/)
  assert.match(email.html, /Vehicle rental \(\$39 x 4 days\)/)
  assert.match(email.html, /Add-on: After Hours Pickup\/Dropoff/)
  assert.match(email.html, /Estimated taxes \(7%\)/)
  assert.match(email.html, /\$193\.67/)
  assert.match(email.text, /Pricing:/)
})

test('customer email labels and includes optional rental information', () => {
  const email = renderBookingReceivedCustomerEmail({
    ...sampleBooking,
    notes: 'Please include space for a folding wheelchair.',
  })

  assert.match(email.html, /Additional information/)
  assert.match(email.html, /Please include space for a folding wheelchair\./)
  assert.match(email.text, /Additional information/)
})

test('cash promotion emails omit the zero-value tax row', () => {
  const email = renderBookingReceivedCustomerEmail({
    ...sampleBooking,
    paymentMethod: 'Cash',
    estimatedTax: 0,
    totalPrice: 181,
  })

  assert.doesNotMatch(email.html, /Estimated taxes/)
  assert.doesNotMatch(email.text, /Estimated taxes/)
})

test('confirmed and rejected emails keep pricing and customer-facing decision content', () => {
  const confirmed = renderBookingConfirmedEmail(sampleBooking)
  const rejected = renderBookingRejectedEmail({
    ...sampleBooking,
    rejectionReason: 'The compact class is already booked for your selected dates.',
  })

  assert.match(confirmed.html, /Booking request accepted/)
  assert.match(confirmed.html, /next-gen-logo-mark\.png/)
  assert.match(confirmed.html, /next-gen-logo-wordmark\.png/)
  assert.match(confirmed.html, /Next steps to confirm your reservation/)
  assert.match(confirmed.html, /Pricing breakdown/)
  assert.match(rejected.html, /Booking request update/)
  assert.match(rejected.html, /next-gen-logo-mark\.png/)
  assert.match(rejected.html, /next-gen-logo-wordmark\.png/)
  assert.match(rejected.html, /Reason/)
  assert.match(rejected.html, /compact class is already booked/)
  assert.match(rejected.html, /Pricing breakdown/)
})

test('customer emails use the horizontal logo, include new booking fields, and show server pricing line items', () => {
  const booking = {
    ...sampleBooking,
    preferredLanguage: 'English',
    paymentMethod: 'Credit',
    passengerCount: 3,
    luggageCount: 2,
    pickupAccommodationName: 'Ocean View Resort',
    pickupAccommodationAddress: 'J.E. Irausquin Blvd 1',
    returnAccommodationName: 'Palm Beach Airbnb',
    returnAccommodationAddress: 'Palm Beach 10',
    creditCardFee: 6.78,
    pricingLineItems: [
      { type: 'free_hours', label: '2 hours → FREE', total: 0 },
      { type: 'paid_hours', label: '3 hours × $10', total: 30 },
      { type: 'hotel_pickup', label: 'Hotel/AirBnb Pick Up', total: 15 },
      { type: 'under_25', label: 'Under 25 fee (4 days × $18)', total: 72 },
      { type: 'credit_card_fee', label: 'Credit card processing fee (3.5%)', total: 6.78 },
    ],
  }
  const received = renderBookingReceivedCustomerEmail(booking)
  const confirmed = renderBookingConfirmedEmail(booking)

  assert.match(received.html, /<img[^>]+next-gen-logo-mark\.png/)
  assert.match(received.html, /<img[^>]+next-gen-logo-wordmark\.png/)
  assert.doesNotMatch(received.html, />Next Gen Car Rental Aruba<\/div>/)
  assert.match(received.html, /Passengers/)
  assert.match(received.html, />3</)
  assert.match(received.html, /Luggage/)
  assert.match(received.html, /Payment method/)
  assert.match(received.html, /Preferred language/)
  assert.match(received.html, /Pickup Hotel\/Airbnb name/)
  assert.match(received.html, /Return Hotel\/Airbnb address/)
  assert.match(received.html, /2 hours → FREE/)
  assert.match(received.html, /3 hours × \$10/)
  assert.match(received.html, /Credit card processing fee \(3\.5%\)/)
  assert.match(received.html, /\$6\.78/)
  assert.match(received.html, /Hotel\/AirBnb Pick Up/)
  assert.match(received.html, /Under 25 fee/)
  assert.match(confirmed.html, /Next steps to confirm your reservation/i)
  assert.match(confirmed.html, /will not be confirmed until this email is completed/i)
  assert.match(confirmed.html, /WhatsApp/i)
})

test('customer emails keep actual rental days and show the minimum charge adjustment', () => {
  const booking = {
    ...sampleBooking,
    pickupDate: '2026-08-10',
    returnDate: '2026-08-12',
    days: 2,
    actualRentalDays: 2,
    chargedRentalDays: 4,
    carTotal: 185,
    subtotalPrice: 185,
    estimatedTax: 12.95,
    totalPrice: 197.95,
    pricingLineItems: [
      { type: 'vehicle_days', label: 'Vehicle rental (2 days × $55)', total: 110 },
      { type: 'minimum_charge', label: 'Minimum charge adjustment (to $185)', total: 75 },
    ],
  }
  const email = renderBookingReceivedCustomerEmail(booking)
  const spanish = renderBookingReceivedCustomerEmail({ ...booking, preferredLanguage: 'Spanish' })
  const dutch = renderBookingReceivedCustomerEmail({ ...booking, preferredLanguage: 'Dutch' })

  assert.match(email.text, /Rental days: 2 days/)
  assert.match(email.text, /Vehicle rental \(2 days × \$55\): \$110/)
  assert.match(email.text, /Minimum charge adjustment \(to \$185\): \$75/)
  assert.match(spanish.text, /Ajuste por cargo mínimo \(hasta \$185\): \$75/)
  assert.match(dutch.text, /Aanpassing minimumtarief \(tot \$185\): \$75/)
})

test('Spanish preference renders the complete customer email lifecycle in Spanish', () => {
  const booking = {
    ...sampleBooking,
    preferredLanguage: 'Spanish',
    paymentMethod: 'Credit',
    passengerCount: 2,
    luggageCount: 1,
    creditCardFee: 6.78,
    pricingLineItems: [
      ...(sampleBooking.pricingLineItems || []),
      { type: 'credit_card_fee', label: 'Credit card processing fee (3.5%)', total: 6.78 },
    ],
    rejectionReason: 'El vehículo seleccionado no está disponible para estas fechas.',
  }
  const received = renderBookingReceivedCustomerEmail(booking)
  const confirmed = renderBookingConfirmedEmail(booking)
  const rejected = renderBookingRejectedEmail(booking)

  assert.match(received.subject, /Solicitud de reserva recibida/)
  assert.match(received.html, /Esta no es la confirmación de su reserva/)
  assert.match(received.html, /Recogida y devolución/)
  assert.match(received.html, /Información del cliente/)
  assert.match(received.html, /Desglose de precios/)
  assert.match(received.html, /Cargo por procesamiento de tarjeta de crédito \(3\.5%\)/)
  assert.doesNotMatch(received.html, /Pickup and return|Customer information|Pricing breakdown|Unsubscribe/)
  assert.match(confirmed.subject, /Solicitud de reserva aceptada/)
  assert.match(confirmed.html, /Próximos pasos para confirmar su reserva/)
  assert.match(rejected.subject, /Actualización de la solicitud de reserva/)
  assert.match(rejected.html, /Motivo/)
  assert.doesNotMatch(rejected.html, /Booking request update|Reason:/)
})

test('Dutch preference renders the complete customer email lifecycle in Dutch', () => {
  const booking = {
    ...sampleBooking,
    preferredLanguage: 'Dutch',
    paymentMethod: 'Credit',
    passengerCount: 2,
    luggageCount: 1,
    creditCardFee: 6.78,
    pricingLineItems: [
      ...(sampleBooking.pricingLineItems || []),
      { type: 'credit_card_fee', label: 'Credit card processing fee (3.5%)', total: 6.78 },
    ],
    rejectionReason: 'Het geselecteerde voertuig is niet beschikbaar voor deze datums.',
  }
  const received = renderBookingReceivedCustomerEmail(booking)
  const confirmed = renderBookingConfirmedEmail(booking)
  const rejected = renderBookingRejectedEmail(booking)

  assert.match(received.subject, /Boekingsaanvraag ontvangen/)
  assert.match(received.html, /Dit is niet uw boekingsbevestiging/)
  assert.match(received.html, /Ophalen en inleveren/)
  assert.match(received.html, /Klantgegevens/)
  assert.match(received.html, /Prijsoverzicht/)
  assert.match(received.html, /Creditcardverwerkingskosten \(3\.5%\)/)
  assert.doesNotMatch(received.html, /Pickup and return|Customer information|Pricing breakdown|Unsubscribe/)
  assert.match(confirmed.subject, /Boekingsaanvraag geaccepteerd/)
  assert.match(confirmed.html, /Volgende stappen om uw reservering te bevestigen/)
  assert.match(rejected.subject, /Update over uw boekingsaanvraag/)
  assert.match(rejected.html, /Reden/)
  assert.doesNotMatch(rejected.html, /Booking request update|Reason:/)
})

test('admin can change preferred language before making a decision', async () => {
  const sent = []
  const store = memoryStore()
  const service = createBookingService({
    store,
    emailer: recordingEmailer(sent),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)

  const updated = await service.updateBookingDetails(sampleBooking.id, {
    preferredLanguage: 'Spanish',
    actor: 'office@carsnextgen.com',
  })
  assert.equal(updated.preferredLanguage, 'Spanish')
  assert.deepEqual(updated.events.at(-1), {
    type: 'booking_details_updated',
    at: '2026-07-03T12:00:00.000Z',
    by: 'office@carsnextgen.com',
  })

  const confirmed = await service.updateBookingStatus(sampleBooking.id, {
    status: 'confirmed',
    actor: 'office@carsnextgen.com',
  })
  assert.equal(confirmed.preferredLanguage, 'Spanish')
  assert.match(sent.at(-1).payload.confirmationEmail.subject, /Solicitud de reserva aceptada/)
})

test('admin can change preferred language to Dutch before making a decision', async () => {
  const sent = []
  const store = memoryStore()
  const service = createBookingService({
    store,
    emailer: recordingEmailer(sent),
    now: () => new Date('2026-07-03T12:00:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)

  const updated = await service.updateBookingDetails(sampleBooking.id, {
    preferredLanguage: 'Dutch',
    actor: 'office@carsnextgen.com',
  })
  assert.equal(updated.preferredLanguage, 'Dutch')

  await service.updateBookingStatus(sampleBooking.id, {
    status: 'confirmed',
    actor: 'office@carsnextgen.com',
  })
  assert.match(sent.at(-1).payload.confirmationEmail.subject, /Boekingsaanvraag geaccepteerd/)
})

test('email template normalizes control characters and invalid display values', () => {
  const email = renderBookingReceivedCustomerEmail({
    ...sampleBooking,
    pickupDate: 'not-a-date',
    pickupTime: '25:99',
    totalPrice: Number.NaN,
    notes: 'First line\nSecond line<script>',
  })

  assert.match(email.html, />-</)
  assert.match(email.html, /First line Second line&lt;script&gt;/)
  assert.doesNotMatch(email.text, /First line\nSecond line/)
})

test('production emailer requires real Resend configuration', () => {
  const emailer = createEmailer({
    ENVIRONMENT: 'production',
    RESEND_FROM: 'Next Gen Car Rental Aruba <office@carsnextgen.com>',
    RESEND_REPLY_TO: 'office@carsnextgen.com',
    BOOKING_TEAM_EMAIL: 'office@carsnextgen.com',
  })

  assert.throws(() => emailer.assertReady(), /RESEND_API_KEY/)
})

test('resend sender validates recipients and uses idempotency key', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options })
    return new Response(JSON.stringify({ id: 'email_123' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const emailer = createEmailer({
    ENVIRONMENT: 'production',
    RESEND_API_KEY: 're_test',
    RESEND_FROM: 'Next Gen Car Rental Aruba <office@carsnextgen.com>',
    RESEND_REPLY_TO: 'office@carsnextgen.com',
    BOOKING_TEAM_EMAIL: 'office@carsnextgen.com',
  })

  await emailer.sendBookingConfirmed({
    booking: sampleBooking,
    confirmationEmail: renderBookingConfirmedEmail(sampleBooking),
  })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].options.headers['Idempotency-Key'], 'booking-confirmed/abc123')
  await assert.rejects(
    emailer.sendBookingConfirmed({
      booking: { ...sampleBooking, customerEmail: 'not an email' },
      confirmationEmail: renderBookingConfirmedEmail(sampleBooking),
    }),
    /recipient list/i,
  )
})

test('resend sender schedules and cancels airport pickup instructions', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options, body: options.body ? JSON.parse(options.body) : null })
    return new Response(JSON.stringify({ id: 'pickup_email_123' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const emailer = createEmailer({
    ENVIRONMENT: 'production',
    RESEND_API_KEY: 're_test',
    RESEND_FROM: 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>',
    RESEND_REPLY_TO: 'reservations@carsnextgen.com',
    BOOKING_TEAM_EMAIL: 'reservations@carsnextgen.com',
  })

  const result = await emailer.schedulePickupInstructions({
    booking: sampleBooking,
    pickupEmail: emailTemplates.renderPickupInstructionsEmail(sampleBooking),
    scheduledAt: '2026-08-08T12:00:00.000Z',
    revision: 3,
  })
  await emailer.cancelScheduledEmail(result.id)

  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.equal(calls[0].body.scheduled_at, '2026-08-08T12:00:00.000Z')
  assert.equal(calls[0].body.tags[0].value, 'airport_pickup_instructions')
  assert.equal(calls[0].options.headers['Idempotency-Key'], 'booking-pickup-instructions/abc123/3')
  assert.equal(calls[1].url, 'https://api.resend.com/emails/pickup_email_123/cancel')
  assert.equal(calls[1].options.method, 'POST')
})

test('production emailer routes customers directly and admin notifications to reservations', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) })
    return new Response(JSON.stringify({ id: `email_${calls.length}` }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const emailer = createEmailer({
    ENVIRONMENT: 'production',
    RESEND_API_KEY: 're_test',
    RESEND_FROM: 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>',
    RESEND_REPLY_TO: 'reservations@carsnextgen.com',
    EMAIL_TO_OVERRIDE: 'george8001@gmail.com',
  })

  await emailer.sendBookingReceived({
    booking: sampleBooking,
    customerEmail: renderBookingReceivedCustomerEmail(sampleBooking),
    teamEmail: { subject: 'New booking request', html: '<p>Team</p>', text: 'Team' },
  })

  const byCategory = Object.fromEntries(calls.map((call) => [call.body.tags[0].value, call.body.to]))
  assert.deepEqual(byCategory.booking_received_customer, ['jane@example.com'])
  assert.deepEqual(byCategory.booking_received_team, ['reservations@carsnextgen.com'])
  assert.equal(calls[0].body.from, 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>')
  assert.equal(calls[0].body.reply_to, 'reservations@carsnextgen.com')
  assert.equal(calls[1].body.from, 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>')
  assert.equal(calls[1].body.reply_to, 'reservations@carsnextgen.com')
})

test('contact messages are delivered to reservations@carsnextgen.com with the submitted reply-to details', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) })
    return new Response(JSON.stringify({ id: 'contact_email_1' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const emailer = createEmailer({
    ENVIRONMENT: 'production',
    RESEND_API_KEY: 're_test_key',
    RESEND_FROM: 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>',
    RESEND_REPLY_TO: 'reservations@carsnextgen.com',
    BOOKING_TEAM_EMAIL: 'reservations@carsnextgen.com',
  })

  await emailer.sendContactMessage({
    firstName: 'Test',
    lastName: 'Visitor',
    email: 'visitor@example.com',
    phone: '+297 555 1234',
    contactMethod: 'WhatsApp',
    message: 'I would like help choosing a car.',
  })

  assert.deepEqual(calls[0].body.to, ['reservations@carsnextgen.com'])
  assert.match(calls[0].body.subject, /Website contact from Test Visitor/)
  assert.match(calls[0].body.html, /visitor@example\.com/)
  assert.match(calls[0].body.html, /WhatsApp/)
  assert.match(calls[0].body.html, /next-gen-logo-mark\.png/)
  assert.match(calls[0].body.html, /next-gen-logo-wordmark\.png/)
})

test('worker contact endpoint validates input and accepts a complete website message', async () => {
  const invalid = await worker.fetch(new Request('https://carsnextgen.com/api/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ firstName: 'Only' }),
  }), { RESEND_DRY_RUN: 'true' })
  const valid = await worker.fetch(new Request('https://carsnextgen.com/api/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Test',
      lastName: 'Visitor',
      email: 'visitor@example.com',
      phone: '+297 555 1234',
      contactMethod: 'Phone',
      message: 'Please call me about a rental.',
    }),
  }), { RESEND_DRY_RUN: 'true' })

  assert.equal(invalid.status, 400)
  assert.equal(valid.status, 202)
  assert.deepEqual(await valid.json(), { ok: true })
})

test('production email override only applies when explicitly enabled', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) })
    return new Response(JSON.stringify({ id: 'email_override' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const emailer = createEmailer({
    ENVIRONMENT: 'production',
    RESEND_API_KEY: 're_test',
    RESEND_FROM: 'Next Gen Car Rental Aruba <office@carsnextgen.com>',
    RESEND_REPLY_TO: 'office@carsnextgen.com',
    BOOKING_TEAM_EMAIL: 'reservations@carsnextgen.com',
    EMAIL_TO_OVERRIDE: 'george8001@gmail.com',
    ALLOW_EMAIL_TO_OVERRIDE: 'true',
  })

  await emailer.sendBookingConfirmed({
    booking: sampleBooking,
    confirmationEmail: renderBookingConfirmedEmail(sampleBooking),
  })

  assert.deepEqual(calls[0].body.to, ['george8001@gmail.com'])
})

test('server analytics sends non-PII booking lifecycle event payloads when configured', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) })
    return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const analytics = createServerAnalytics({
    GA_MEASUREMENT_ID: 'G-TEST123',
    GA_API_SECRET: 'secret',
    GA_DEBUG_MODE: 'true',
  })

  const result = await analytics.trackBookingRequestCreated({
    ...sampleBooking,
    analyticsClientId: '12345.67890',
    analyticsSessionId: '1753567890',
    pickupLocation: 'Hotel/Airbnb Drop Off: Private Villa Name',
    returnLocation: 'Aruba Airport (AUA) (Shuttle)',
    notes: 'Do not send me to GA.',
  })

  assert.equal(result.sent, true)
  assert.equal(calls.length, 1)
  assert.match(calls[0].url, /measurement_id=G-TEST123/)
  assert.equal(calls[0].body.client_id, '12345.67890')
  assert.equal(calls[0].body.non_personalized_ads, true)
  assert.equal(calls[0].body.events[0].name, 'booking_request_created')
  assert.equal(calls[0].body.events[0].params.session_id, 1753567890)
  assert.equal(calls[0].body.events[0].params.engagement_time_msec, 1)
  assert.equal(calls[0].body.events[0].params.source, undefined)
  assert.equal(calls[0].body.events[0].params.pickup_location_type, 'hotel_airbnb')
  assert.equal(calls[0].body.events[0].params.return_location_type, 'airport')
  assert.equal(calls[0].body.events[0].params.value, 193.67)
  assert.equal(calls[0].body.events[0].params.customerEmail, undefined)
  assert.equal(calls[0].body.events[0].params.customerName, undefined)
  assert.equal(calls[0].body.events[0].params.notes, undefined)
})

test('booking row round trip preserves decision metadata and rich payload details', () => {
  const booking = {
    ...sampleBooking,
    status: 'confirmed',
    acceptedAt: '2026-07-03T13:49:01.456Z',
    acceptedBy: 'office@carsnextgen.com',
    acceptanceNote: 'Approved after manual review.',
    emailState: {
      receivedCustomer: { id: 'email_received_customer' },
      receivedTeam: { id: 'email_received_team' },
      confirmation: { id: 'email_confirmation' },
    },
    events: [
      { type: 'request_received', at: '2026-07-03T12:00:00.000Z' },
      { type: 'status_confirmed', at: '2026-07-03T13:49:01.456Z', by: 'office@carsnextgen.com' },
    ],
    createdAt: '2026-07-03T12:00:00.000Z',
    updatedAt: '2026-07-03T13:49:01.456Z',
  }
  const row = bookingToRow(booking)
  const restored = rowToBooking({
    ...row,
    raw_payload: JSON.stringify(row.raw_payload),
    email_state: JSON.stringify(row.email_state),
  })

  assert.equal(restored.status, 'confirmed')
  assert.equal(restored.acceptedBy, 'office@carsnextgen.com')
  assert.equal(restored.acceptanceNote, 'Approved after manual review.')
  assert.equal(restored.emailState.confirmation.id, 'email_confirmation')
  assert.equal(restored.addonDetails[0].label, 'After Hours Pickup/Dropoff')
  assert.deepEqual(restored.events.at(-1), { type: 'status_confirmed', at: '2026-07-03T13:49:01.456Z', by: 'office@carsnextgen.com' })
})

test('D1 booking store deletes reservations by id', async () => {
  const store = createD1BookingStore(fakeBookingD1())
  await store.create({
    ...sampleBooking,
    status: 'pending',
    createdAt: '2026-07-03T12:00:00.000Z',
    updatedAt: '2026-07-03T12:00:00.000Z',
  })

  const deleted = await store.delete(sampleBooking.id)
  const remaining = await store.list()

  assert.equal(deleted.id, sampleBooking.id)
  assert.deepEqual(remaining, [])
  assert.equal(await store.delete(sampleBooking.id), null)
})

test('admin can save internal booking notes without resending customer emails', async () => {
  const sent = []
  const service = createBookingService({
    store: memoryStore(),
    emailer: recordingEmailer(sent),
    now: () => new Date('2026-07-03T14:10:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)
  sent.length = 0

  const updated = await service.updateBookingInternalNote(sampleBooking.id, {
    internalNote: 'Assign a newer compact if available.',
    actor: 'office@carsnextgen.com',
  })

  assert.equal(updated.internalNote, 'Assign a newer compact if available.')
  assert.equal(updated.updatedAt, '2026-07-03T14:10:00.000Z')
  assert.deepEqual(updated.events.at(-1), {
    type: 'internal_note_updated',
    at: '2026-07-03T14:10:00.000Z',
    by: 'office@carsnextgen.com',
  })
  assert.deepEqual(sent, [])
})

test('admin deletion retains the booking in Deleted until restored', async () => {
  const store = memoryStore()
  const service = createBookingService({
    store,
    emailer: recordingEmailer([]),
    now: () => new Date('2026-07-03T14:30:00.000Z'),
  })
  await service.createBookingRequest(sampleBooking)

  const deleted = await service.deleteBooking(sampleBooking.id)
  const remaining = await service.listBookings()

  assert.equal(deleted.id, sampleBooking.id)
  assert.equal(remaining.length, 1)
  assert.equal(remaining[0].deletedAt, '2026-07-03T14:30:00.000Z')
  assert.deepEqual(await service.deleteBooking(sampleBooking.id), deleted)
  const restored = await service.restoreBooking(sampleBooking.id)
  assert.equal(restored.deletedAt, null)
  assert.equal(restored.status, 'pending')
})

test('public availability feed only includes blocking booking statuses', () => {
  const records = [
    { ...sampleBooking, id: 'pending', status: 'pending' },
    { ...sampleBooking, id: 'confirmed', status: 'confirmed' },
    { ...sampleBooking, id: 'active', status: 'active' },
    { ...sampleBooking, id: 'rejected', status: 'rejected' },
    { ...sampleBooking, id: 'cancelled', status: 'cancelled' },
    { ...sampleBooking, id: 'completed', status: 'completed' },
  ]

  const publicBookings = toAvailabilityBookings(records)

  assert.deepEqual(publicBookings.map((booking) => booking.status), ['pending', 'confirmed', 'active'])
  assert.deepEqual(Object.keys(publicBookings[0]).sort(), ['carId', 'pickupDate', 'pickupTime', 'returnDate', 'returnTime', 'status'])
})

test('invalid email override does not fall through to real customer recipient', async () => {
  const emailer = createEmailer({
    ENVIRONMENT: 'production',
    RESEND_API_KEY: 're_test',
    RESEND_FROM: 'Next Gen Car Rental Aruba <office@carsnextgen.com>',
    RESEND_REPLY_TO: 'office@carsnextgen.com',
    BOOKING_TEAM_EMAIL: 'office@carsnextgen.com',
    EMAIL_TO_OVERRIDE: 'not an email',
    ALLOW_EMAIL_TO_OVERRIDE: 'true',
  })

  await assert.rejects(
    emailer.sendBookingConfirmed({
      booking: sampleBooking,
      confirmationEmail: renderBookingConfirmedEmail(sampleBooking),
    }),
    /recipient list/i,
  )
})

test('admin session token verifies and rejects tampering', async () => {
  const env = {
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_PASSWORD: 'secret-password',
    ADMIN_SESSION_SECRET: 'test-session-secret',
  }
  const token = await createAdminToken(env.ADMIN_EMAIL, env)
  const request = {
    headers: new Headers({ cookie: `nga_admin=${encodeURIComponent(token)}` }),
  }

  assert.deepEqual(await getAdminSession(request, env), { email: env.ADMIN_EMAIL })
  assert.equal(await verifyAdminToken(`${token.slice(0, -2)}xx`, env), null)
})

test('worker CORS allows same-origin credentials and blocks unlisted origins', async () => {
  const allowed = await worker.fetch(new Request('https://carsnextgen.com/api/bookings', {
    method: 'OPTIONS',
    headers: { origin: 'https://carsnextgen.com' },
  }), { ALLOWED_ORIGINS: 'https://www.carsnextgen.com' })
  const blocked = await worker.fetch(new Request('https://carsnextgen.com/api/bookings', {
    method: 'OPTIONS',
    headers: { origin: 'https://example.com' },
  }), { ALLOWED_ORIGINS: 'https://www.carsnextgen.com' })

  assert.equal(allowed.status, 204)
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://carsnextgen.com')
  assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true')
  assert.equal(blocked.headers.get('access-control-allow-origin'), null)
  assert.equal(blocked.headers.get('access-control-allow-credentials'), null)
})

test('worker site data persists admin catalog changes and sanitizes public output', async () => {
  const env = {
    DB: fakeD1(),
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_API_TOKEN: 'admin-token',
  }
  const adminPatch = await worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH',
    headers: {
      authorization: 'Bearer admin-token',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      siteData: {
        cars: [
          { id: 'c1', name: 'Compact', status: 'active', pricePerDay: 41 },
          { id: 'hidden', name: 'Hidden car', status: 'disabled', pricePerDay: 999 },
        ],
        blocks: [{ id: 'b1', carId: 'c1', startDate: '2026-08-01', endDate: '2026-08-03', reason: 'Maintenance' }],
        templates: {
          English: { 'Vehicle unavailable': 'Custom English rejection.' },
          Spanish: { 'Vehicle unavailable': 'Rechazo personalizado.' },
        },
      },
    }),
  }), env)
  const adminBody = await adminPatch.json()
  const publicRead = await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)
  const publicBody = await publicRead.json()

  assert.equal(adminPatch.status, 200)
  assert.equal(adminBody.siteData.cars.find((car) => car.id === 'c1').pricePerDay, 41)
  assert.equal(adminBody.siteData.cars.some((car) => car.id === 'hidden'), true)
  assert.equal(adminBody.siteData.templates.Spanish['Vehicle unavailable'], 'Rechazo personalizado.')
  assert.equal(publicRead.status, 200)
  assert.deepEqual(publicBody.siteData.cars.map((car) => car.id), ['c1'])
  assert.equal(publicBody.siteData.blocks[0].reason, undefined)
  assert.equal(publicBody.siteData.templates, undefined)
})

test('worker injects the saved site phone into crawlable HTML and schema', async () => {
  const env = {
    DB: fakeD1(),
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_API_TOKEN: 'admin-token',
    ASSETS: {
      async fetch(request) {
        if (new URL(request.url).pathname === '/llms.txt') {
          return new Response('Phone and WhatsApp: +297 7428545; Airport pickup: +297 5614064', {
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        }
        return new Response('<!doctype html><html><head><script type="application/ld+json">{"telephone":"+297 7428545"}</script></head><body><a href="https://wa.me/2977428545">+297 7428545</a><a href="https://wa.me/2975614064">Airport pickup +297 5614064</a></body></html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  }
  await worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH',
    headers: {
      authorization: 'Bearer admin-token',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ siteData: { settings: { phone: '+297 7001234' } } }),
  }), env)

  const response = await worker.fetch(new Request('https://carsnextgen.com/contact', {
    headers: { accept: 'text/html' },
  }), env)
  const html = await response.text()

  assert.match(html, /href="https:\/\/wa\.me\/2977001234"/)
  assert.match(html, /"telephone":"\+297 7001234"/)
  assert.match(html, /href="https:\/\/wa\.me\/2975614064"/)
  assert.match(html, /Airport pickup \+297 5614064/)

  const llms = await worker.fetch(new Request('https://carsnextgen.com/llms.txt', {
    headers: { accept: 'text/plain' },
  }), env)
  assert.match(await llms.text(), /Phone and WhatsApp: \+297 7001234/)
})

test('worker stores authenticated car image uploads in R2 and serves them publicly', async () => {
  const objects = new Map()
  const env = {
    DB: fakeD1(),
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_API_TOKEN: 'admin-token',
    CAR_IMAGES: {
      async put(key, body, options) {
        objects.set(key, { body: new Uint8Array(body), httpMetadata: options.httpMetadata })
      },
      async get(key) {
        const object = objects.get(key)
        if (!object) return null
        return { ...object, httpEtag: '"test-etag"' }
      },
    },
  }
  const uploaded = await worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/car-images', {
    method: 'POST',
    headers: {
      authorization: 'Bearer admin-token',
      'content-type': 'image/webp',
    },
    body: new Uint8Array([82, 73, 70, 70]),
  }), env)
  const uploadBody = await uploaded.json()
  const served = await worker.fetch(new Request(`https://carsnextgen.com${uploadBody.url}`), env)

  assert.equal(uploaded.status, 201)
  assert.match(uploadBody.url, /^\/car-images\/cars\//)
  assert.equal(served.status, 200)
  assert.equal(served.headers.get('content-type'), 'image/webp')
  assert.equal(served.headers.get('cache-control'), 'public, max-age=31536000, immutable')
})

test('worker changes the admin password within the production PBKDF2 limit and renews this browser', async (t) => {
  const deriveBits = crypto.subtle.deriveBits.bind(crypto.subtle)
  t.mock.method(crypto.subtle, 'deriveBits', (algorithm, ...args) => {
    if (algorithm.iterations > 100000) throw new DOMException('PBKDF2 iteration limit exceeded', 'NotSupportedError')
    return deriveBits(algorithm, ...args)
  })
  const env = {
    DB: fakeD1(),
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_PASSWORD: 'old-admin-password',
    ADMIN_SESSION_SECRET: 'test-session-secret',
  }
  const login = (password) => worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: env.ADMIN_EMAIL, password }),
  }), env)

  const initialLogin = await login('old-admin-password')
  assert.equal(initialLogin.status, 200)
  const cookie = initialLogin.headers.get('set-cookie').split(';', 1)[0]

  const updatePassword = (currentPassword, newPassword) => worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/password', {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  }), env)
  const rejected = await updatePassword('wrong-admin-password', 'new-admin-password-2026')
  assert.equal(rejected.status, 401)

  const changed = await updatePassword('old-admin-password', 'new-admin-password-2026')
  assert.equal(changed.status, 200)
  const renewedCookie = changed.headers.get('set-cookie').split(';', 1)[0]
  const session = (cookie) => worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/session', {
    headers: { cookie },
  }), env)
  assert.equal((await session(cookie)).status, 401)
  assert.equal((await session(renewedCookie)).status, 200)

  assert.equal((await login('old-admin-password')).status, 401)
  const newLogin = await login('new-admin-password-2026')
  assert.equal(newLogin.status, 200)
  assert.equal((await newLogin.json()).session.email, env.ADMIN_EMAIL)
})

test('worker verifies legacy PBKDF2 hashes even when the runtime rejects their iteration count', async (t) => {
  const deriveBits = crypto.subtle.deriveBits.bind(crypto.subtle)
  t.mock.method(crypto.subtle, 'deriveBits', (algorithm, ...args) => {
    if (algorithm.iterations > 100000) throw new DOMException('PBKDF2 iteration limit exceeded', 'NotSupportedError')
    return deriveBits(algorithm, ...args)
  })
  const env = {
    DB: fakeD1(),
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_SESSION_SECRET: 'test-session-secret',
  }
  const password = 'legacy-admin-password'
  const salt = Buffer.from('fixed-salt-for-test')
  const digest = pbkdf2Sync(password, salt, 210000, 32, 'sha256').toString('base64url')
  const hash = `PBKDF2-SHA256$210000$${salt.toString('base64url')}$${digest}`
  await env.DB.prepare('INSERT INTO admin_auth').bind('admin_password_hash', hash).run()

  const login = await worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: env.ADMIN_EMAIL, password }),
  }), env)
  assert.equal(login.status, 200)
  assert.equal((await login.json()).session.email, env.ADMIN_EMAIL)
})

test('worker keeps the browser signed in past 12 hours and refreshes the persistent cookie', async () => {
  const env = {
    DB: fakeD1(),
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_SESSION_SECRET: 'test-session-secret',
  }
  const dayMs = 24 * 60 * 60 * 1000
  const token = await createAdminToken(env.ADMIN_EMAIL, env, Date.now() - 2 * dayMs)
  const session = await worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/session', {
    headers: { cookie: `nga_admin=${token}` },
  }), env)

  assert.equal(session.status, 200)
  assert.equal(session.headers.get('cache-control'), 'no-store')
  const renewedCookie = session.headers.get('set-cookie')
  assert.match(renewedCookie, /HttpOnly; SameSite=Lax; Path=\/; Max-Age=31536000; Secure/)
  const renewedToken = renewedCookie.split(';', 1)[0].slice('nga_admin='.length)
  assert.deepEqual(await verifyAdminToken(renewedToken, env, Date.now() + 364 * dayMs), { email: env.ADMIN_EMAIL })
  assert.equal(await verifyAdminToken(renewedToken, env, Date.now() + 366 * dayMs), null)

  const signedOut = await worker.fetch(new Request('https://admin.carsnextgen.com/api/admin/logout', { method: 'POST' }), env)
  assert.match(signedOut.headers.get('set-cookie'), /^nga_admin=; .*Max-Age=0; Secure$/)
})

test('worker keeps admin host private without exposing it from public admin paths', async () => {
  const env = {
    ASSETS: {
      async fetch() {
        return new Response('<!doctype html><html><head><meta name="robots" content="index, follow, max-image-preview:large" /><title>App</title></head><body></body></html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  }
  const adminRoot = await worker.fetch(new Request('https://admin.carsnextgen.com/'), env)
  const publicAdmin = await worker.fetch(new Request('https://carsnextgen.com/admin/bookings'), env)
  const publicAdminApi = await worker.fetch(new Request('https://carsnextgen.com/api/admin/session'), env)
  const adminPage = await worker.fetch(new Request('https://admin.carsnextgen.com/admin/bookings'), env)
  const adminRobots = await worker.fetch(new Request('https://admin.carsnextgen.com/robots.txt'), env)
  const adminSitemap = await worker.fetch(new Request('https://admin.carsnextgen.com/sitemap.xml', {
    headers: { accept: '*/*' },
  }), env)
  const adminLlms = await worker.fetch(new Request('https://admin.carsnextgen.com/llms.txt', {
    headers: { accept: '*/*' },
  }), env)
  const adminPageBody = await adminPage.text()
  const adminRobotsBody = await adminRobots.text()

  assert.equal(adminRoot.status, 301)
  assert.equal(adminRoot.headers.get('location'), 'https://admin.carsnextgen.com/admin')
  assert.equal(publicAdmin.status, 404)
  assert.equal(publicAdmin.headers.get('x-robots-tag'), 'noindex, nofollow')
  assert.equal(publicAdminApi.status, 404)
  assert.equal(publicAdminApi.headers.get('x-robots-tag'), 'noindex, nofollow')
  assert.equal(adminPage.status, 200)
  assert.equal(adminPage.headers.get('x-robots-tag'), 'noindex, nofollow')
  assert.match(adminPageBody, /<meta name="robots" content="noindex, nofollow" \/>/)
  assert.doesNotMatch(adminPageBody, /index, follow, max-image-preview/)
  assert.equal(adminRobots.status, 200)
  assert.match(adminRobotsBody, /Disallow: \//)
  assert.equal(adminRobots.headers.get('x-robots-tag'), 'noindex, nofollow')
  assert.equal(adminSitemap.status, 404)
  assert.equal(adminSitemap.headers.get('x-robots-tag'), 'noindex, nofollow')
  assert.equal(adminLlms.status, 404)
  assert.equal(adminLlms.headers.get('x-robots-tag'), 'noindex, nofollow')
})

test('worker serves hashed app assets on public and admin hosts', async () => {
  const env = {
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url)
        if (url.pathname === '/assets/index-test.js') {
          return new Response('console.log("ok")', {
            headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
          })
        }
        return new Response('<!doctype html><title>Not found</title>', {
          status: 404,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  }

  const publicAsset = await worker.fetch(new Request('https://carsnextgen.com/assets/index-test.js', {
    headers: { accept: '*/*' },
  }), env)
  const adminAsset = await worker.fetch(new Request('https://admin.carsnextgen.com/assets/index-test.js', {
    headers: { accept: '*/*' },
  }), env)

  assert.equal(publicAsset.status, 200)
  assert.equal(await publicAsset.text(), 'console.log("ok")')
  assert.equal(publicAsset.headers.get('x-robots-tag'), null)
  assert.equal(adminAsset.status, 200)
  assert.equal(await adminAsset.text(), 'console.log("ok")')
  assert.equal(adminAsset.headers.get('x-robots-tag'), 'noindex, nofollow')
})

test('worker permanently consolidates www documents onto the canonical apex host', async () => {
  const env = {
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url)
        if (url.pathname === '/booking') {
          return new Response(null, { status: 307, headers: { location: '/booking/' } })
        }
        return new Response('<!doctype html><title>Public</title>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  }
  const apex = await worker.fetch(new Request('https://carsnextgen.com/booking'), env)
  const www = await worker.fetch(new Request('https://www.carsnextgen.com/booking'), env)

  assert.equal(apex.status, 200)
  assert.match(await apex.text(), /Public/)
  assert.equal(apex.headers.get('location'), null)
  assert.equal(www.status, 301)
  assert.equal(www.headers.get('location'), 'https://carsnextgen.com/booking')
})

test('worker permanently redirects public HTTP documents to HTTPS', async () => {
  const env = {
    ASSETS: {
      async fetch() {
        return new Response('<!doctype html><title>Public</title>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  }
  const response = await worker.fetch(new Request('http://carsnextgen.com/es/cars'), env)
  const wwwResponse = await worker.fetch(new Request('http://www.carsnextgen.com/es/cars'), env)

  assert.equal(response.status, 301)
  assert.equal(response.headers.get('location'), 'https://carsnextgen.com/es/cars')
  assert.equal(wwwResponse.status, 301)
  assert.equal(wwwResponse.headers.get('location'), 'https://carsnextgen.com/es/cars')
})

test('worker serves dedicated Spanish documents and exposes a privacy-safe locale hint', async () => {
  const requestedAssets = []
  const env = {
    META_DATASET_ID: '987654321098765',
    ASSETS: {
      async fetch(request) {
        requestedAssets.push(new URL(request.url).pathname)
        return new Response('<!doctype html><html><head></head><body>Español</body></html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  }

  const spanishPage = await worker.fetch(new Request('https://carsnextgen.com/es/booking', {
    headers: { accept: 'text/html', 'CF-IPCountry': 'MX' },
  }), env)
  const spanishHtml = await spanishPage.text()
  const locale = await worker.fetch(new Request('https://carsnextgen.com/api/locale', {
    headers: { 'CF-IPCountry': 'MX', 'accept-language': 'es-MX,es;q=0.9,en;q=0.7' },
  }), env)
  const localeBody = await locale.json()

  assert.equal(spanishPage.status, 200)
  assert.equal(requestedAssets[0], '/es/booking/index.html')
  assert.match(spanishHtml, /<meta name="nga-country" content="MX" \/>/)
  assert.match(spanishHtml, /<meta name="nga-meta-pixel-id" content="987654321098765" \/>/)
  assert.equal(spanishPage.headers.get('vary')?.includes('CF-IPCountry'), true)
  assert.deepEqual(localeBody, { country: 'MX', suggestedLanguage: 'es' })
})

test('worker serves dedicated Dutch documents and recognizes Dutch locale hints', async () => {
  const requestedAssets = []
  const env = {
    ASSETS: {
      async fetch(request) {
        requestedAssets.push(new URL(request.url).pathname)
        return new Response('<!doctype html><html><head></head><body>Nederlands</body></html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  }

  const dutchPage = await worker.fetch(new Request('https://carsnextgen.com/nl/booking', {
    headers: { accept: 'text/html', 'CF-IPCountry': 'NL' },
  }), env)
  const locale = await worker.fetch(new Request('https://carsnextgen.com/api/locale', {
    headers: { 'CF-IPCountry': 'NL', 'accept-language': 'nl-NL,nl;q=0.9,en;q=0.7' },
  }), env)

  assert.equal(dutchPage.status, 200)
  assert.equal(requestedAssets[0], '/nl/booking/index.html')
  assert.deepEqual(await locale.json(), { country: 'NL', suggestedLanguage: 'nl' })
})

test('worker hides internal server errors from public API responses', async () => {
  const originalError = console.error
  console.error = () => {}
  try {
  const response = await worker.fetch(new Request('https://carsnextgen.com/api/bookings'), {
    ENVIRONMENT: 'production',
    ALLOWED_ORIGINS: 'https://carsnextgen.com',
  })
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.deepEqual(body, { error: 'Unexpected server error.' })
  } finally {
    console.error = originalError
  }
})

test('a rental auto-completes once its return date has passed, whether or not it was marked picked up', async () => {
  const store = memoryStore()
  // Aruba is UTC-4, so 02:00Z on the 16th is still the 15th on the island.
  const service = createBookingService({
    store,
    emailer: recordingEmailer([]),
    now: () => new Date('2026-08-16T02:00:00.000Z'),
  })

  const seed = async (id, status, returnDate) => {
    await store.create({ ...sampleBooking, id, status, returnDate, events: [] })
  }
  await seed('past-active', 'active', '2026-08-14')
  await seed('past-confirmed', 'confirmed', '2026-08-14')
  await seed('returning-today', 'active', '2026-08-15')
  await seed('future', 'confirmed', '2026-08-20')
  await seed('past-cancelled', 'cancelled', '2026-08-14')
  await seed('past-pending', 'pending', '2026-08-14')

  const byId = Object.fromEntries((await service.listBookings()).map((b) => [b.id, b]))

  assert.equal(byId['past-active'].status, 'completed')
  assert.equal(byId['past-confirmed'].status, 'completed')
  assert.equal(byId['past-active'].completedBy, 'system')
  // The return day itself is still an active rental — the car comes back that afternoon.
  assert.equal(byId['returning-today'].status, 'active')
  assert.equal(byId['future'].status, 'confirmed')
  // Cancelled and pending bookings are never swept into completed.
  assert.equal(byId['past-cancelled'].status, 'cancelled')
  assert.equal(byId['past-pending'].status, 'pending')

  // The sweep persists, and re-listing does not append duplicate events.
  const again = Object.fromEntries((await service.listBookings()).map((b) => [b.id, b]))
  assert.equal(again['past-active'].status, 'completed')
  assert.equal(again['past-active'].events.filter((e) => e.type === 'status_completed').length, 1)
})

test('addedToRc is a flag that survives later status changes', async () => {
  const store = memoryStore()
  const service = createBookingService({
    store,
    emailer: recordingEmailer([]),
    now: () => new Date('2026-08-01T12:00:00.000Z'),
  })
  await store.create({ ...sampleBooking, id: 'rc1', status: 'confirmed', events: [] })

  const added = await service.updateBookingRcState('rc1', { addedToRc: true, actor: 'office@carsnextgen.com' })
  assert.equal(added.addedToRc, true)
  assert.equal(added.addedToRcAt, '2026-08-01T12:00:00.000Z')
  assert.equal(added.addedToRcBy, 'office@carsnextgen.com')
  assert.equal(added.events.at(-1).type, 'added_to_rc')

  // Moving the booking on must not clear the flag — that is the whole point of
  // tracking it separately from status.
  const pickedUp = await service.updateBookingStatus('rc1', { status: 'active' })
  assert.equal(pickedUp.status, 'active')
  assert.equal(pickedUp.addedToRc, true)

  const undone = await service.updateBookingRcState('rc1', { addedToRc: false })
  assert.equal(undone.addedToRc, false)
  assert.equal(undone.addedToRcAt, null)
  assert.equal(undone.events.at(-1).type, 'removed_from_rc')
})

test('setting RC state on a missing booking is a 404', async () => {
  const service = createBookingService({ store: memoryStore(), emailer: recordingEmailer([]) })
  await assert.rejects(() => service.updateBookingRcState('nope', { addedToRc: true }), (error) => {
    assert.equal(error.statusCode, 404)
    return true
  })
})

test('every admin PATCH action routes to its own service call', async () => {
  // Both the Node handler and the Cloudflare worker go through applyBookingPatch.
  // Testing the dispatch directly is what stops an action being wired into one
  // entry point and silently falling through to updateBookingStatus in the other
  // — which is exactly how "Added to RC" returned "Invalid booking status".
  const calls = []
  const spy = new Proxy({}, {
    get: (_, method) => (id, payload) => {
      calls.push({ method, id, payload })
      return Promise.resolve({ id })
    },
  })

  await applyBookingPatch(spy, 'b1', { action: 'internal_note', internalNote: 'x' })
  await applyBookingPatch(spy, 'b1', { action: 'booking_details' })
  await applyBookingPatch(spy, 'b1', { action: 'rc_state', addedToRc: true })
  await applyBookingPatch(spy, 'b1', { action: 'pickup_instructions_send_now' })
  await applyBookingPatch(spy, 'b1', { action: 'pickup_instructions_schedule' })
  await applyBookingPatch(spy, 'b1', { action: 'pickup_instructions_cancel' })
  await applyBookingPatch(spy, 'b1', { status: 'confirmed' })
  await applyBookingPatch(spy, 'b1')

  assert.deepEqual(calls.map((c) => c.method), [
    'updateBookingInternalNote',
    'updateBookingDetails',
    'updateBookingRcState',
    'sendPickupInstructionsNow',
    'schedulePickupInstructions',
    'cancelPickupInstructions',
    'updateBookingStatus',
    'updateBookingStatus',
  ])
  assert.equal(calls[2].payload.addedToRc, true)
})

test('worker accepts the Added to RC patch instead of rejecting it as a status change', async () => {
  // This is the regression that shipped: the worker had its own copy of the
  // PATCH dispatch, so `rc_state` fell through to updateBookingStatus and came
  // back as "Invalid booking status." Exercise the real worker route.
  const env = {
    DB: fakeBookingD1(),
    ADMIN_EMAIL: 'office@carsnextgen.com',
    ADMIN_API_TOKEN: 'admin-token',
    ADMIN_HOST: 'admin.carsnextgen.com',
  }
  const store = createD1BookingStore(env.DB)
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    events: [],
    createdAt: '2026-07-03T12:00:00.000Z',
    updatedAt: '2026-07-03T12:00:00.000Z',
  })

  const response = await worker.fetch(new Request(`https://admin.carsnextgen.com/api/bookings/${sampleBooking.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', authorization: 'Bearer admin-token' },
    body: JSON.stringify({ action: 'rc_state', addedToRc: true }),
  }), env)

  const body = await response.json()
  assert.equal(response.status, 200, body.error || '')
  assert.equal(body.booking.addedToRc, true)
  // The flag must not disturb the booking's status.
  assert.equal(body.booking.status, 'confirmed')
})

test('Cloudflare scheduled handler promotes queued pickup instructions into Resend', async () => {
  const env = {
    DB: fakeBookingD1(),
    RESEND_DRY_RUN: 'true',
  }
  const store = createD1BookingStore(env.DB)
  await store.create({
    ...sampleBooking,
    status: 'confirmed',
    emailState: {
      pickupInstructions: {
        status: 'queued',
        scheduledFor: '2026-08-08T12:00:00.000Z',
        requestedAt: '2026-07-01T12:00:00.000Z',
        revision: 1,
      },
    },
    events: [],
    createdAt: '2026-07-01T12:00:00.000Z',
    updatedAt: '2026-07-01T12:00:00.000Z',
  })

  assert.equal(typeof worker.scheduled, 'function')
  await worker.scheduled({ scheduledTime: new Date('2026-07-20T12:00:00.000Z').getTime() }, env, {})

  const updated = await store.get(sampleBooking.id)
  assert.equal(updated.emailState.pickupInstructions.status, 'scheduled')
  assert.equal(updated.emailState.pickupInstructions.scheduledFor, '2026-08-08T12:00:00.000Z')
})

test('admin booking API exposes schedule and cancel pickup email actions', async (t) => {
  assert.equal(typeof bookingApi.scheduleBookingPickupInstructions, 'function')
  assert.equal(typeof bookingApi.cancelBookingPickupInstructions, 'function')
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) })
    return new Response(JSON.stringify({ booking: { ...sampleBooking, status: 'confirmed' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  await bookingApi.scheduleBookingPickupInstructions('abc123', 'admin@example.com')
  await bookingApi.cancelBookingPickupInstructions('abc123', 'admin@example.com')

  assert.deepEqual(calls.map((call) => call.body.action), [
    'pickup_instructions_schedule',
    'pickup_instructions_cancel',
  ])
  assert.ok(calls.every((call) => call.options.credentials === 'include'))
})

test('after-hours setting requires admin authentication and survives D1 save/re-read', async () => {
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const patch = (fee, authenticated = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer admin-token' } : {}) },
    body: JSON.stringify({ siteData: { settings: { afterHoursFee: fee } } }),
  }), env)
  assert.equal((await patch(32.5, false)).status, 401)
  assert.equal((await patch(32.5)).status, 200)
  const read = async () => (await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)).json()).siteData
  let saved = await read()
  assert.equal(saved.settings.afterHoursFee, 32.5)
  assert.equal(saved.addons.some((addon) => addon.id === 'after-hours'), false)
  for (const value of [-1, '', 'bad', null]) assert.equal((await patch(value)).status, 400)
  assert.equal((await read()).settings.afterHoursFee, 32.5)
  assert.equal((await patch(0)).status, 200)
  assert.equal((await read()).settings.afterHoursFee, 0)
})

test('saved booking after-hours snapshot is not repriced when fee changes', async () => {
  const site = normalizeSiteData({ settings: { afterHoursFee: 32.5 }, addons: [] })
  const service = createBookingService({ store: memoryStore(), emailer: recordingEmailer([]), getSiteData: async () => site, now: () => new Date('2026-07-03T12:00:00.000Z') })
  const first = await service.createBookingRequest({ ...sampleBooking, id: 'old-rate', pickupTime: '07:00', returnTime: '08:00', addons: [], afterHoursPickup: true, afterHoursDropoff: false })
  assert.equal(first.addonTotalPrice, 32.5)
  site.settings.afterHoursFee = 40
  const second = await service.createBookingRequest({ ...sampleBooking, id: 'new-rate', pickupTime: '07:00', returnTime: '18:00', addons: [], afterHoursPickup: true, afterHoursDropoff: true })
  assert.equal(second.addonTotalPrice, 80)
  const original = (await service.listBookings()).find((booking) => booking.id === first.id)
  assert.equal(original.addonTotalPrice, 32.5)
  assert.equal(original.addonDetails[0].pricePerDay, 32.5)
  assert.match(renderBookingReceivedCustomerEmail(original).text, /1 × \$32.5/)
})

test('server prices directional luggage and hotel services from saved settings and retains historical snapshots', async () => {
  const site = normalizeSiteData({
    cars: [{ id: 'c1', name: 'Compact', status: 'active', pricePerDay: 55 }],
    addons: [{ id: 'a1788481865272', name: 'Luggage Transfer — $25 each way', pricePerDay: 25, quantity: true }],
    settings: { hotelDeliveryFee: 35, hotelDeliveryIncluded: false, hotelCollectionFee: 45, hotelCollectionIncluded: false },
  })
  const service = createBookingService({ store: memoryStore(), emailer: recordingEmailer([]), getSiteData: async () => site, now: () => new Date('2026-07-03T12:00:00Z') })
  await assert.rejects(service.createBookingRequest({ ...sampleBooking, addons: ['a1788481865272'], luggageTransferPickup: undefined, luggageTransferReturn: undefined }), /options have changed/)
  await assert.rejects(service.createBookingRequest({ ...sampleBooking, luggageTransferPickup: 'true' }), /checkboxes/)
  const booking = await service.createBookingRequest({
    ...sampleBooking, id: 'directional-services', pickupTime: '08:30', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up',
    pickupAccommodationName: 'Test Hotel', pickupAccommodationAddress: 'Test Street', returnAccommodationSameAsPickup: true,
    luggageTransferPickup: true, luggageTransferReturn: true, afterHoursPickup: true, afterHoursDropoff: false,
    addons: [], addonQuantities: { a1788481865272: 99 }, hotelDeliveryFee: 0, hotelPickupFee: 0,
    serviceSettings: { hotelDeliveryIncluded: true }, addonDetails: [], totalPrice: 1,
  })
  assert.equal(booking.hotelDeliveryFee, 35)
  assert.equal(booking.hotelPickupFee, 45)
  assert.equal(booking.addonTotalPrice, 60)
  assert.equal(booking.addonDetails.find((a) => a.id === 'a1788481865272').quantity, 2)
  assert.equal(booking.addons.includes('a1788481865272'), true)
  assert.match(renderBookingReceivedCustomerEmail(booking).text, /At pickup \+ At return; round trip — \$35/)
  const roundTrip = rowToBooking(bookingToRow(booking))
  assert.equal(roundTrip.luggageTransferPickup, true)
  assert.equal(roundTrip.luggageTransferReturn, true)
  assert.equal(roundTrip.hotelDeliveryFee, 35)
  for (const language of ['Spanish', 'Dutch']) {
    const text = renderBookingReceivedCustomerEmail({ ...booking, preferredLanguage: language }).text
    assert.doesNotMatch(text, /Hotel\/Airbnb car delivery|Luggage transfer/)
    assert.match(text, /\$35/)
  }
  site.settings.hotelDeliveryIncluded = true
  site.settings.hotelCollectionIncluded = true
  site.addons[0].pricePerDay = 30
  const changed = await service.createBookingRequest({
    ...booking, id: 'included-services', luggageTransferReturn: false,
  })
  assert.equal(changed.hotelDeliveryFee, 0)
  assert.equal(changed.hotelPickupFee, 0)
  assert.equal(changed.addonTotalPrice, 55)
  const original = (await service.listBookings()).find((b) => b.id === booking.id)
  assert.equal(original.hotelDeliveryFee, 35)
  assert.equal(original.hotelPickupFee, 45)
  assert.equal(original.addonDetails.find((a) => a.id === 'a1788481865272').total, 35)
})

test('admin logistics settings and luggage price persist through D1; invalid and unauthenticated writes fail', async () => {
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const patch = (siteData, authenticated = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH', headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer admin-token' } : {}) }, body: JSON.stringify({ siteData }),
  }), env)
  const settings = { hotelDeliveryFee: 35.5, hotelDeliveryIncluded: false, hotelCollectionFee: 42, hotelCollectionIncluded: true }
  assert.equal((await patch({ settings }, false)).status, 401)
  assert.equal((await patch({ settings })).status, 200)
  const read = async () => (await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)).json()).siteData
  let loaded = await read()
  for (const [key, value] of Object.entries(settings)) assert.equal(loaded.settings[key], value)
  assert.equal((await patch({ settings: { hotelDeliveryIncluded: true } })).status, 200)
  assert.equal((await read()).settings.hotelDeliveryFee, 35.5)
  loaded.addons.find((a) => a.serviceType === 'luggage-transfer').pricePerDay = 23
  assert.equal((await patch({ addons: loaded.addons })).status, 200)
  assert.equal((await read()).addons.find((a) => a.serviceType === 'luggage-transfer').pricePerDay, 23)
  for (const value of [-1, '', null, 'bad', true]) assert.equal((await patch({ settings: { hotelCollectionFee: value } })).status, 400)
  assert.equal((await patch({ settings: { hotelDeliveryIncluded: 'true' } })).status, 400)
  assert.equal((await read()).settings.hotelCollectionFee, 42)
})

test('luggage round-trip changes affect new quotes while preserving older $40 and $35 booking snapshots', async () => {
  const store = memoryStore()
  const historical = { ...sampleBooking, id: 'historical-luggage-40', status: 'pending', luggageTransferPickup: true, luggageTransferReturn: true, addonDetails: [{ id: 'a1788481865272', name: 'Luggage Transfer', label: 'Luggage transfer (At pickup + At return; 2 × $20)', quantity: 2, pricePerDay: 20, total: 40 }], addonTotalPrice: 40, pricingLineItems: [{ id: 'a1788481865272', type: 'addon', label: 'Luggage transfer (At pickup + At return; 2 × $20)', quantity: 2, unitPrice: 20, total: 40 }] }
  await store.create(historical)
  const site = normalizeSiteData({ addons: [{ id: 'a1788481865272', name: 'Luggage Transfer', pricePerDay: 20 }] })
  const service = createBookingService({ store, emailer: recordingEmailer([]), getSiteData: async () => site, now: () => new Date('2026-07-03T12:00:00Z') })
  const first = await service.createBookingRequest({ ...sampleBooking, id: 'round-trip-35', returnTime: '08:00', addons: [], luggageTransferPickup: true, luggageTransferReturn: true })
  assert.equal(first.addonTotalPrice, 35)
  assert.equal(first.addonDetails[0].discount, 5)
  assert.match(renderBookingReceivedCustomerEmail(first).text, /round trip — \$35/)
  site.addons[0].roundTripPrice = 30
  const second = await service.createBookingRequest({ ...sampleBooking, id: 'round-trip-30', returnTime: '08:00', addons: [], luggageTransferPickup: true, luggageTransferReturn: true })
  assert.equal(second.addonTotalPrice, 30)
  assert.equal(second.addonDetails[0].discount, 10)
  const saved = await service.listBookings()
  assert.equal(saved.find((b) => b.id === first.id).addonTotalPrice, 35)
  const old = saved.find((b) => b.id === historical.id)
  assert.equal(old.addonTotalPrice, 40)
  assert.deepEqual(old.pricingLineItems, historical.pricingLineItems)
  assert.deepEqual(old.addonDetails, historical.addonDetails)
})

test('round-trip rate and offer switch persist through authenticated D1 saves and reject invalid writes', async () => {
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const patch = (addons, authenticated = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH', headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer admin-token' } : {}) }, body: JSON.stringify({ siteData: { addons } }),
  }), env)
  const addon = { id: 'luggage-transfer', serviceType: 'luggage-transfer', name: 'Luggage Transfer', pricePerDay: 20, roundTripPrice: 30, roundTripEnabled: true }
  assert.equal((await patch([addon], false)).status, 401)
  assert.equal((await patch([addon])).status, 200)
  const read = async () => (await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)).json()).siteData.addons[0]
  let saved = await read()
  assert.equal(saved.roundTripPrice, 30)
  assert.equal(saved.roundTripEnabled, true)
  assert.equal((await patch([{ ...saved, roundTripEnabled: false }])).status, 200)
  saved = await read()
  assert.equal(saved.roundTripPrice, 30)
  assert.equal(saved.roundTripEnabled, false)
  for (const value of ['', -1, null, 'bad', true]) assert.equal((await patch([{ ...saved, roundTripPrice: value }])).status, 400)
  assert.equal((await read()).roundTripPrice, 30)
})


test('pickup contact requires authentication and persists independently of office contact through D1 updates', async () => {
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const patch = (settings, authenticated = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH', headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer admin-token' } : {}) },
    body: JSON.stringify({ siteData: { settings } }),
  }), env)
  const read = async () => (await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)).json()).siteData
  const office = '+1 202 555 0101'
  const pickup = '+1 202 555 0102'
  assert.equal((await patch({ pickupPhone: pickup }, false)).status, 401)
  assert.equal((await patch({ phone: office, whatsapp: office, pickupPhone: pickup, afterHoursFee: 32.5 })).status, 200)
  let saved = await read()
  assert.equal(saved.settings.pickupPhone, pickup)
  assert.equal(saved.settings.phone, office)
  assert.equal(saved.settings.whatsapp, office)
  assert.equal((await patch({ pickupPhone: '+1 202 555 0103' })).status, 200)
  saved = await read()
  assert.equal(saved.settings.phone, office)
  assert.equal(saved.settings.whatsapp, office)
  assert.equal(saved.settings.pickupPhone, '+1 202 555 0103')
  assert.equal((await patch({ phone: '+1 202 555 0104', whatsapp: '+1 202 555 0104' })).status, 200)
  const after = await read()
  assert.equal(after.settings.pickupPhone, saved.settings.pickupPhone)
  assert.equal(after.settings.afterHoursFee, 32.5)
  assert.deepEqual(after.cars, saved.cars)
  assert.deepEqual(after.addons, saved.addons)
  assert.deepEqual(after.blocks, saved.blocks)
})


test('deleted bookings retain their snapshots and RC state, block ordinary edits, and restore without emails', async () => {
  const store = memoryStore()
  const sent = []
  const original = { ...sampleBooking, status: 'confirmed', addedToRc: true, internalNote: 'Keep this note', events: [] }
  await store.create(original)
  const service = createBookingService({ store, emailer: recordingEmailer(sent), now: () => new Date('2026-07-03T14:30:00Z') })
  const deleted = await service.deleteBooking(original.id, { actor: 'admin@example.com' })
  assert.equal(deleted.deletedBy, 'admin@example.com')
  assert.equal(deleted.status, 'confirmed')
  for (const change of [
    () => service.updateBookingStatus(original.id, { status: 'confirmed' }),
    () => service.updateBookingRcState(original.id, { addedToRc: false }),
    () => service.updateBookingInternalNote(original.id, { internalNote: 'Changed' }),
    () => service.updateBookingDetails(original.id, { preferredLanguage: 'Dutch' }),
    () => service.schedulePickupInstructions(original.id),
    () => service.cancelPickupInstructions(original.id),
  ]) await assert.rejects(change(), { statusCode: 409 })
  const restored = await applyBookingPatch(service, original.id, { action: 'restore', actor: 'admin@example.com' })
  for (const key of ['status', 'addedToRc', 'internalNote', 'totalPrice', 'addonDetails', 'pickupDate', 'customerEmail']) assert.deepEqual(restored[key], original[key])
  assert.equal(restored.deletedAt, null)
  assert.deepEqual(restored.events.map(event => event.type), ['booking_deleted', 'booking_restored'])
  assert.deepEqual(sent, [])
  assert.deepEqual(await service.restoreBooking(original.id), restored)
})

test('deletion cancels queued pickup instructions and restoration leaves them cancelled', async () => {
  const store = memoryStore()
  const sent = []
  await store.create({ ...sampleBooking, status: 'confirmed', emailState: { pickupInstructions: { status: 'queued', scheduledFor: '2026-08-08T12:00:00Z' } } })
  const service = createBookingService({ store, emailer: recordingEmailer(sent), now: () => new Date('2026-07-03T12:00:00Z') })
  assert.equal((await service.deleteBooking(sampleBooking.id)).emailState.pickupInstructions.status, 'cancelled')
  assert.equal((await service.restoreBooking(sampleBooking.id)).emailState.pickupInstructions.status, 'cancelled')
  assert.deepEqual(await service.processPickupInstructionsQueue(), [])
  assert.deepEqual(sent, [])
})

test('failed provider cancellation leaves a booking outside Deleted', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, emailState: { pickupInstructions: { status: 'scheduled', resendEmailId: 'scheduled-1' } } })
  const service = createBookingService({ store, emailer: { async cancelScheduledEmail() { throw new Error('Cancellation failed') } } })
  await assert.rejects(service.deleteBooking(sampleBooking.id), /Cancellation failed/)
  assert.equal((await store.get(sampleBooking.id)).deletedAt, undefined)
})

test('deleted bookings are skipped by completion and pickup-email scheduling sweeps', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, status: 'confirmed', deletedAt: '2026-07-01T12:00:00Z', emailState: { pickupInstructions: { status: 'queued' } } })
  const service = createBookingService({ store, emailer: { assertReady() { throw new Error('Must not send emails') } }, now: () => new Date('2026-09-01T12:00:00Z') })
  assert.equal((await service.listBookings())[0].status, 'confirmed')
  assert.deepEqual(await service.processPickupInstructionsQueue(), [])
  assert.equal((await store.get(sampleBooking.id)).status, 'confirmed')
})

test('public requests cannot inject deletion metadata to hide a booking', async () => {
  const service = createBookingService({ store: memoryStore(), emailer: recordingEmailer([]), now: () => new Date('2026-07-03T12:00:00Z') })
  const saved = await service.createBookingRequest({ ...sampleBooking, deletedAt: '2026-07-03T12:00:00Z', deletedBy: 'attacker' })
  assert.equal(saved.deletedAt, null)
  assert.equal(saved.deletedBy, null)
})

test('admin DELETE and restore require authentication, persist in D1, and exclude deleted data from public output', async () => {
  const env = { DB: fakeBookingD1(), ADMIN_EMAIL: 'admin@example.com', ADMIN_API_TOKEN: 'admin-token' }
  const store = createD1BookingStore(env.DB)
  await store.create({ ...sampleBooking, pickupDate: '2099-01-01', returnDate: '2099-01-04', status: 'confirmed', internalNote: 'Private note' })
  const request = (method, body, authenticated = true) => worker.fetch(new Request(`https://admin.carsnextgen.com/api/bookings/${sampleBooking.id}`, {
    method, headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer admin-token' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
  }), env)
  const publicBefore = await (await worker.fetch(new Request('https://carsnextgen.com/api/bookings'), env)).json()
  assert.equal(publicBefore.bookings.length, 1)
  assert.equal((await request('DELETE', null, false)).status, 401)
  assert.equal((await request('DELETE')).status, 200)
  assert.equal((await store.get(sampleBooking.id)).deletedBy, 'admin@example.com')
  const publicList = await (await worker.fetch(new Request('https://carsnextgen.com/api/bookings'), env)).json()
  assert.deepEqual(publicList.bookings, [])
  const adminList = await (await worker.fetch(new Request('https://admin.carsnextgen.com/api/bookings', { headers: { authorization: 'Bearer admin-token' } }), env)).json()
  assert.ok(adminList.bookings[0].deletedAt)
  assert.equal((await request('PATCH', { action: 'restore' }, false)).status, 401)
  assert.equal((await request('PATCH', { action: 'restore' })).status, 200)
  const restored = await store.get(sampleBooking.id)
  assert.equal(restored.deletedAt, null)
  assert.equal(restored.status, 'confirmed')
  assert.equal(restored.internalNote, 'Private note')
})


test('partner settings require admin access, survive D1 updates, and public code validation hides commission rates', async () => {
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const partner = { id: 'top-tier', name: 'Top Tier', code: 'TOPTIER', enabled: true, discountEnabled: true, discountType: 'percent', discountValue: 10, commissionPercent: 10 }
  const patch = (siteData, authenticated = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', { method: 'PATCH', headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer admin-token' } : {}) }, body: JSON.stringify({ siteData }) }), env)
  assert.equal((await patch({ partners: [partner] }, false)).status, 401)
  assert.equal((await patch({ partners: [partner] })).status, 200)
  const read = async (admin) => (await (await worker.fetch(new Request(`https://${admin ? 'admin.' : ''}carsnextgen.com/api/site-data`, { headers: admin ? { authorization: 'Bearer admin-token' } : {} }), env)).json()).siteData
  assert.equal((await read(true)).partners[0].commissionPercent, 10)
  assert.equal((await read(false)).partners, undefined)
  assert.equal((await patch({ partners: [partner, { ...partner, id: 'duplicate' }] })).status, 400)
  assert.equal((await patch({ settings: { afterHoursFee: 32.5 } })).status, 200)
  assert.equal((await read(true)).partners[0].code, 'TOPTIER')
  const validate = async (code) => worker.fetch(new Request('https://carsnextgen.com/api/referrals/validate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) }), env)
  const response = await validate(' topTier ')
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.referral.discountValue, 10)
  assert.equal(body.referral.commissionPercent, undefined)
  assert.equal((await validate('BAD')).status, 400)
  assert.equal((await validate('')).status, 400)
  assert.equal((await worker.fetch(new Request('https://carsnextgen.com/api/referrals/validate'), env)).status, 405)
})

test('public booking API saves authoritative referral commission privately and authenticates payout updates', async () => {
  const bookingDb = fakeBookingD1(), siteDb = fakeD1()
  const env = { DB: { prepare(sql) { return /site_data|admin_auth/.test(sql) ? siteDb.prepare(sql) : bookingDb.prepare(sql) }, async batch(statements) { return Promise.all(statements.map(statement => statement.run())) } }, ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token', RESEND_DRY_RUN: 'true' }
  const partner = { id: 'top-tier', name: 'Top Tier', code: 'TOPTIER', enabled: true, discountEnabled: true, discountType: 'percent', discountValue: 10, commissionPercent: 10 }
  const setup = await worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', { method: 'PATCH', headers: { authorization: 'Bearer admin-token', 'content-type': 'application/json' }, body: JSON.stringify({ siteData: { partners: [partner], cars: [{ id: 'c1', name: 'Compact', pricePerDay: 100, status: 'active' }] } }) }), env)
  assert.equal(setup.status, 200)
  const create = await worker.fetch(new Request('https://carsnextgen.com/api/bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...sampleBooking, id: 'referral-api', pickupDate: '2099-01-01', returnDate: '2099-01-06', referralCode: 'TOPTIER', referral: { payoutStatus: 'paid', commissionPercent: 99 }, events: [{ type: 'referral_commission_paid' }] }) }), env)
  const customer = await create.json()
  assert.equal(create.status, 201, customer.error)
  assert.equal(customer.booking.referral.commissionPercent, undefined)
  assert.equal(customer.booking.referral.commissionAmount, undefined)
  assert.equal(customer.booking.referral.discountAmount, 50)
  const store = createD1BookingStore(env.DB)
  const stored = await store.get('referral-api')
  assert.equal(stored.referral.commissionAmount, 45)
  assert.equal(stored.referral.payoutStatus, 'unapproved')
  assert.equal(stored.events.some(event => event.type === 'referral_commission_paid'), false)
  await store.update(stored.id, { status: 'completed' })
  const payout = (payoutStatus, authenticated = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/bookings/referral-api', { method: 'PATCH', headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer admin-token' } : {}) }, body: JSON.stringify({ action: 'referral_payout', payoutStatus, actor: 'forged@example.com', commissionAmount: 1 }) }), env)
  assert.equal((await payout('approved', false)).status, 401)
  assert.equal((await payout('paid')).status, 409)
  assert.equal((await payout('approved')).status, 200)
  assert.equal((await store.get(stored.id)).referral.approvedBy, env.ADMIN_EMAIL)
  assert.equal((await payout('paid')).status, 200)
  assert.equal((await store.get(stored.id)).referral.commissionAmount, 45)
  assert.equal((await payout('unapproved')).status, 409)
})

for (const monthsAhead of [1, 6]) {
  test(`send pickup now preserves a future reminder ${monthsAhead} months ahead and survives re-read`, async () => {
    const store = memoryStore()
    await store.create({ ...sampleBooking, pickupDate: monthsAhead === 6 ? '2027-01-20' : '2026-08-10', status: 'confirmed' })
    const calls = []
    const service = createBookingService({ store, now: () => new Date('2026-07-20T14:00:00Z'), emailer: {
      async schedulePickupInstructions(payload) { calls.push(payload); return { id: `email-${calls.length}` } },
    } })
    await service.sendPickupInstructionsNow(sampleBooking.id)
    const saved = await store.get(sampleBooking.id)
    assert.equal(saved.emailState.pickupInstructions.status, monthsAhead === 6 ? 'queued' : 'scheduled')
    assert.equal(saved.emailState.pickupInstructionsNow.status, 'sent')
    assert.equal(calls.at(-1).deliveryKind, 'early')
    assert.equal(calls.at(-1).scheduledAt, undefined)
    const count = calls.length
    await service.sendPickupInstructionsNow(sampleBooking.id)
    assert.equal(calls.length, count + 1)
    assert.equal(calls.at(-1).revision, 2)
    assert.equal((await store.get(sampleBooking.id)).events.filter(e => e.type === 'pickup_instructions_early_sent').length, 2)
  })
}

test('send now retains an existing provider reminder without cancellation', async () => {
  const store = memoryStore()
  const reminder = { status: 'scheduled', resendEmailId: 'keep-me', scheduledFor: '2026-08-08T12:00:00Z', revision: 4 }
  await store.create({ ...sampleBooking, status: 'confirmed', emailState: { pickupInstructions: reminder } })
  const calls = []
  const service = createBookingService({ store, now: () => new Date('2026-07-20T14:00:00Z'), emailer: {
    async schedulePickupInstructions(payload) { calls.push(payload); return { id: 'early' } },
    async cancelScheduledEmail() { assert.fail('must retain existing reminder') },
  } })
  const saved = await service.sendPickupInstructionsNow(sampleBooking.id)
  assert.deepEqual(saved.emailState.pickupInstructions, reminder)
  assert.equal(calls.length, 1)
  assert.equal((await store.get(sampleBooking.id)).emailState.pickupInstructionsNow.resendEmailId, 'early')
})

test('early-copy failure can retry independently without replacing reminder', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, status: 'confirmed' })
  let fail = true
  const calls = []
  const service = createBookingService({ store, now: () => new Date('2026-07-20T14:00:00Z'), emailer: {
    async schedulePickupInstructions(payload) {
      calls.push(payload)
      if (payload.deliveryKind === 'early' && fail) throw new Error('temporary provider failure')
      return { id: payload.deliveryKind === 'early' ? 'early' : 'reminder' }
    },
  } })
  const failed = await service.sendPickupInstructionsNow(sampleBooking.id)
  assert.equal(failed.emailState.pickupInstructions.status, 'scheduled')
  assert.match(failed.emailState.pickupInstructionsNow.lastError, /temporary/)
  fail = false
  const saved = await service.sendPickupInstructionsNow(sampleBooking.id)
  assert.equal(saved.emailState.pickupInstructionsNow.status, 'sent')
  assert.equal(saved.emailState.pickupInstructionsNow.lastError, null)
  assert.equal(calls.filter(x => !x.deliveryKind).length, 1)
  assert.equal(calls[1].revision, calls[2].revision)
})

test('reminder retry alone does not duplicate an already-sent immediate copy', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, status: 'confirmed' })
  let fail = true
  const calls = []
  const service = createBookingService({ store, now: () => new Date('2026-07-20T14:00:00Z'), emailer: {
    async schedulePickupInstructions(payload) {
      calls.push(payload)
      if (!payload.deliveryKind && fail) throw new Error('reminder failure')
      return { id: 'ok' }
    },
  } })
  const failed = await service.sendPickupInstructionsNow(sampleBooking.id)
  assert.equal(failed.emailState.pickupInstructionsNow.status, 'sent')
  assert.equal(failed.emailState.pickupInstructions.status, 'queued')
  fail = false
  const saved = await service.schedulePickupInstructions(sampleBooking.id)
  assert.equal(saved.emailState.pickupInstructions.status, 'scheduled')
  assert.equal(calls.filter(x => x.deliveryKind === 'early').length, 1)
})

test('send now after reminder deadline sends one copy per deliberate action', async () => {
  const store = memoryStore()
  await store.create({ ...sampleBooking, status: 'confirmed' })
  const calls = []
  const service = createBookingService({ store, now: () => new Date('2026-08-09T14:00:00Z'), emailer: {
    async schedulePickupInstructions(payload) { calls.push(payload); return { id: 'due' } },
  } })
  const saved = await service.sendPickupInstructionsNow(sampleBooking.id)
  assert.equal(saved.emailState.pickupInstructions.status, 'sent')
  assert.equal(saved.emailState.pickupInstructionsNow, undefined)
  await service.sendPickupInstructionsNow(sampleBooking.id)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].deliveryKind, 'early')
})

test('send now rejects pending, non-airport, deleted and missing bookings', async () => {
  const store = memoryStore()
  const service = createBookingService({ store, emailer: {} })
  await assert.rejects(service.sendPickupInstructionsNow('missing'), /not found/)
  for (const patch of [{ status: 'pending' }, { status: 'confirmed', pickupLocation: 'Office' }, { status: 'confirmed', deletedAt: '2026-07-01T00:00:00Z' }]) {
    await store.create({ ...sampleBooking, id: JSON.stringify(patch), ...patch })
    await assert.rejects(service.sendPickupInstructionsNow(JSON.stringify(patch)))
  }
})

test('early and reminder provider keys are independent', async (t) => {
  const calls = []
  const emailer = createEmailer({ RESEND_API_KEY: 'fake-key', RESEND_DRY_RUN: 'false' })
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    calls.push(options)
    return new Response(JSON.stringify({ id: 'fake-email' }), { status: 200 })
  })
  const payload = { booking: sampleBooking, pickupEmail: { subject: 'Pickup', html: '<p>Pickup</p>', text: 'Pickup' }, revision: 1 }
  await emailer.schedulePickupInstructions(payload)
  await emailer.schedulePickupInstructions({ ...payload, deliveryKind: 'early' })
  assert.notEqual(calls[0].headers['Idempotency-Key'], calls[1].headers['Idempotency-Key'])
})

test('high-season service ranges require authentication and survive D1 re-read without invalid overwrites', async () => {
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const range = { id: 'season', startDate: '2026-12-20', endDate: '2027-01-05', deliveryFee: '20.50', collectionFee: 25, enabled: true }
  const patch = (hotelServiceSeasons, auth = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH', headers: { 'content-type': 'application/json', ...(auth ? { authorization: 'Bearer admin-token' } : {}) },
    body: JSON.stringify({ siteData: { settings: { hotelServiceSeasons } } }),
  }), env)
  const read = async () => (await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)).json()).siteData.settings.hotelServiceSeasons
  assert.equal((await patch([range], false)).status, 401)
  assert.equal((await patch([range])).status, 200)
  const saved = await read()
  assert.equal(saved[0].deliveryFee, 20.5)
  assert.equal((await patch([{ ...range, startDate: '2026-02-30' }])).status, 400)
  assert.equal((await patch([range, { ...range, id: 'overlap' }])).status, 400)
  assert.deepEqual(await read(), saved)
  assert.equal((await patch([{ ...range, enabled: false }])).status, 200)
  assert.equal((await read())[0].enabled, false)
})

test('server recalculates seasonal hotel fees from saved settings and preserves booking/email snapshots', async () => {
  const site = normalizeSiteData({ cars: [{ id: 'c1', name: 'Compact', status: 'active', pricePerDay: 55 }], addons: [], settings: {
    hotelDeliveryIncluded: true, hotelCollectionIncluded: true,
    hotelServiceSeasons: [{ id: 'high', startDate: '2026-08-12', endDate: '2026-08-20', deliveryFee: 20, collectionFee: 25, enabled: true }],
  } })
  const store = memoryStore()
  const service = createBookingService({ store, emailer: recordingEmailer([]), getSiteData: async () => site, now: () => new Date('2026-07-03T12:00:00Z') })
  const booking = await service.createBookingRequest({ ...sampleBooking, id: 'seasonal-snapshot', addons: [], pickupTime: '08:30', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up',
    pickupAccommodationName: 'Test Hotel', pickupAccommodationAddress: 'Test Street', returnAccommodationSameAsPickup: true,
    hotelDeliveryFee: 0, hotelPickupFee: 0, totalPrice: 1,
  })
  assert.equal(booking.hotelDeliveryFee, 0)
  assert.equal(booking.hotelPickupFee, 25)
  assert.equal(booking.pricingLineItems.find(x => x.type === 'hotel_pickup').total, 25)
  site.settings.hotelServiceSeasons[0].collectionFee = 99
  const stored = rowToBooking(bookingToRow(await store.get(booking.id)))
  assert.equal(stored.hotelPickupFee, 25)
  for (const preferredLanguage of ['English', 'Spanish', 'Dutch']) {
    assert.match(renderBookingReceivedCustomerEmail({ ...stored, preferredLanguage }).text, /\$25/)
  }
  const next = await service.createBookingRequest({ ...booking, id: 'seasonal-new' })
  assert.equal(next.hotelPickupFee, 99)
})


test('sold-out date ranges require admin authentication, persist in D1, and reject invalid saves', async () => {
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const car = { id: 'range-car', status: 'active', soldOut: false, soldOutRanges: [{ startDate: '2026-12-20', endDate: '2027-01-05' }] }
  const patch = (cars, auth = true) => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', {
    method: 'PATCH', headers: { 'content-type': 'application/json', ...(auth ? { authorization: 'Bearer admin-token' } : {}) },
    body: JSON.stringify({ siteData: { cars } }),
  }), env)
  const read = async () => (await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'), env)).json()).siteData.cars
  assert.equal((await patch([car], false)).status, 401)
  assert.equal((await patch([car])).status, 200)
  assert.deepEqual((await read())[0].soldOutRanges, car.soldOutRanges)
  assert.equal((await patch([{ ...car, soldOutRanges: [{ startDate: 'bad', endDate: '' }] }])).status, 400)
  assert.deepEqual((await read())[0].soldOutRanges, car.soldOutRanges)
})

test('server rejects overlapping sold-out dates while allowing requests outside them', async () => {
  const car = { id: 'c1', name: 'Compact', status: 'active', pricePerDay: 55, soldOutRanges: [{ startDate: '2026-08-12', endDate: '2026-08-20' }] }
  const store = memoryStore()
  const make = overrides => createBookingService({ store, emailer: recordingEmailer([]), getSiteData: async () => ({ cars: [{ ...car, ...overrides }] }), now: () => new Date('2026-07-03T12:00:00Z') })
  await assert.rejects(make().createBookingRequest({ ...sampleBooking }), error => error.statusCode === 409)
  assert.equal(await store.get(sampleBooking.id), null)
  const saved = await make({ soldOutRanges: [{ startDate: '2026-08-15', endDate: '2026-08-20' }] }).createBookingRequest({ ...sampleBooking })
  assert.equal(saved.carId, 'c1')
  await assert.rejects(make({ soldOut: true, soldOutRanges: [] }).createBookingRequest({ ...sampleBooking, id: 'global-sold-out' }), error => error.statusCode === 409)
})

test('bulk availability changes persist multiple vehicles in one authenticated save and reject invalid batches atomically', async () => {
  const { updateAvailabilitySelection: select, applyAvailabilitySelection: apply } = await import('../src/lib/soldOutEditing.js')
  const env = { DB: fakeD1(), ADMIN_EMAIL: 'office@carsnextgen.com', ADMIN_API_TOKEN: 'admin-token' }
  const cars = ['bulk-a','bulk-b','bulk-c'].map(id => ({ id, name:id, status:'active', pricePerDay:55, soldOutRanges:[] }))
  let selection = select({},['bulk-a','bulk-b'],'2026-12-20','2026-12-22')
  selection = select(selection,['bulk-a'],'2026-12-26','2026-12-27')
  const patch = cars => worker.fetch(new Request('https://admin.carsnextgen.com/api/site-data', { method:'PATCH',headers:{'content-type':'application/json',authorization:'Bearer admin-token'},body:JSON.stringify({siteData:{cars}}) }),env)
  const read = async () => (await (await worker.fetch(new Request('https://carsnextgen.com/api/site-data'),env)).json()).siteData.cars
  assert.equal((await patch(apply(cars,selection,true))).status,200)
  const saved = await read()
  assert.equal(saved[0].soldOutRanges.length,2)
  assert.equal(saved[1].soldOutRanges.length,1)
  assert.equal(saved[2].soldOutRanges.length,0)
  const invalid = saved.map((car,index)=>index===1?{...car,soldOutRanges:[{startDate:'bad',endDate:'bad'}]}:{...car,soldOutRanges:[]})
  assert.equal((await patch(invalid)).status,400)
  assert.deepEqual(await read(),saved)
  assert.equal((await patch(apply(saved,selection,false))).status,200)
  assert.deepEqual((await read()).map(car=>car.soldOutRanges),[[],[],[]])
})
