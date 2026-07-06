import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createBookingService } from '../server/bookingService.mjs'
import { createEmailer, createSettingsFromEnv } from '../server/emailer.mjs'
import {
  renderBookingConfirmedEmail,
  renderBookingReceivedCustomerEmail,
  renderBookingReceivedTeamEmail,
  renderBookingRejectedEmail,
} from '../server/emailTemplates.mjs'

const targetEmail = process.env.EMAIL_TO_OVERRIDE || 'george8001@gmail.com'
const runId = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)
const previewDir = path.resolve(process.cwd(), 'work/email-previews', runId)

const settings = createSettingsFromEnv({
  ...process.env,
  COMPANY_NAME: process.env.COMPANY_NAME || 'Next Gen Car Rental Aruba',
  COMPANY_EMAIL: process.env.COMPANY_EMAIL || 'reservations@carsnextgen.com',
  COMPANY_PHONE: process.env.COMPANY_PHONE || '+297 742 8545',
  COMPANY_WHATSAPP: process.env.COMPANY_WHATSAPP || '+297 742 8545',
  COMPANY_ADDRESS: process.env.COMPANY_ADDRESS || 'Hooiberg 26C, Santa Cruz, Aruba',
})

const env = {
  ...process.env,
  ENVIRONMENT: process.env.ENVIRONMENT || 'production',
  RESEND_FROM: process.env.RESEND_FROM || 'Next Gen Car Rental Aruba <reservations@carsnextgen.com>',
  RESEND_REPLY_TO: process.env.RESEND_REPLY_TO || 'reservations@carsnextgen.com',
  BOOKING_TEAM_EMAIL: process.env.BOOKING_TEAM_EMAIL || 'reservations@carsnextgen.com',
  EMAIL_TO_OVERRIDE: targetEmail,
}

const emailer = createEmailer(env)
const store = memoryStore()
const service = createBookingService({
  store,
  emailer,
  settings,
  now: createClock(),
  uuid: () => `test${runId}${Math.random().toString(36).slice(2, 6)}`,
})

const acceptBooking = sampleBooking({
  id: `accept-${runId}`,
  customerEmail: `customer.accept.${runId}@example.test`,
  customerName: 'Avery Testcustomer',
  customerFirstName: 'Avery',
  customerLastName: 'Testcustomer',
  vehicleName: 'SUV',
  vehicleCategory: 'SUV',
  vehicleSimilarModels: 'Mazda CX-5, Kia Sportage or similar',
  vehiclePricePerDay: 79,
  carId: 'c4',
  pickupDate: '2026-08-10',
  returnDate: '2026-08-15',
  pickupLocation: 'Aruba Airport (AUA) (Shuttle)',
  returnLocation: 'Hotel / Airbnb pick-up to Office',
  totalPrice: 482.55,
})

const rejectBooking = sampleBooking({
  id: `reject-${runId}`,
  customerEmail: `customer.reject.${runId}@example.test`,
  customerName: 'Riley Testtraveler',
  customerFirstName: 'Riley',
  customerLastName: 'Testtraveler',
  vehicleName: 'Mini-Van',
  vehicleCategory: 'Mini-Van',
  vehicleSimilarModels: 'Kia Carnival or similar',
  vehiclePricePerDay: 119,
  carId: 'c5',
  pickupDate: '2026-08-17',
  returnDate: '2026-08-20',
  pickupLocation: 'Hotel / Airbnb drop-off',
  returnLocation: 'Aruba Airport (AUA) (Shuttle)',
  totalPrice: 408.17,
})

await mkdir(previewDir, { recursive: true })
await writePreviewSet(acceptBooking, 'accept-booking')
await writePreviewSet({
  ...rejectBooking,
  rejectionReason: 'The mini-van category is already booked for your selected dates. Please contact us and we can help choose another vehicle or nearby date.',
}, 'reject-booking')

const createdAccept = await service.createBookingRequest(acceptBooking)
const confirmed = await service.updateBookingStatus(createdAccept.id, {
  status: 'confirmed',
  actor: 'e2e-test',
  internalNote: 'E2E acceptance email test.',
})

const createdReject = await service.createBookingRequest(rejectBooking)
const rejected = await service.updateBookingStatus(createdReject.id, {
  status: 'rejected',
  actor: 'e2e-test',
  rejectionCategory: 'Vehicle unavailable',
  rejectionReason: 'The mini-van category is already booked for your selected dates. Please contact us and we can help choose another vehicle or nearby date.',
})

console.log(JSON.stringify({
  ok: true,
  targetEmail,
  runId,
  previewDir,
  bookings: [
    summarizeBooking(confirmed),
    summarizeBooking(rejected),
  ],
}, null, 2))

function sampleBooking(overrides = {}) {
  const days = dayCount(overrides.pickupDate, overrides.returnDate)
  const vehiclePricePerDay = overrides.vehiclePricePerDay || 79
  const carTotal = vehiclePricePerDay * days
  const addonDetails = [
    { id: 'after-hours', name: 'After Hours Pickup/Dropoff', label: 'After Hours Pickup/Dropoff', quantity: 1, pricePerDay: 25, total: 25 },
    { id: 'child-seat', name: 'Child Seat', label: `Child Seat (${days} days)`, quantity: 1, pricePerDay: 5, total: 5 * days },
    { id: 'beach-package', name: 'Beach Package', label: `Beach Package (${days} days)`, quantity: 1, pricePerDay: 10, total: 10 * days },
  ]
  const addonTotalPrice = addonDetails.reduce((sum, addon) => sum + addon.total, 0)
  const subtotalPrice = carTotal + addonTotalPrice
  const estimatedTax = Number((subtotalPrice * 0.07).toFixed(2))
  return {
    id: overrides.id || `booking-${runId}`,
    source: 'e2e-resend-test',
    carId: overrides.carId || 'c4',
    vehicleName: overrides.vehicleName || 'SUV',
    vehicleCategory: overrides.vehicleCategory || 'SUV',
    vehicleImage: '/assets/fleet-suv.webp',
    vehicleSimilarModels: overrides.vehicleSimilarModels || 'Mazda CX-5, Kia Sportage or similar',
    vehiclePricePerDay,
    pickupDate: overrides.pickupDate || '2026-08-10',
    pickupTime: '07:30',
    returnDate: overrides.returnDate || '2026-08-15',
    returnTime: '19:15',
    pickupLocation: overrides.pickupLocation || 'Aruba Airport (AUA) (Shuttle)',
    returnLocation: overrides.returnLocation || 'Hotel / Airbnb pick-up to Office',
    afterHoursPickup: true,
    afterHoursDropoff: true,
    customerName: overrides.customerName || 'Avery Testcustomer',
    customerFirstName: overrides.customerFirstName || 'Avery',
    customerLastName: overrides.customerLastName || 'Testcustomer',
    customerEmail: overrides.customerEmail || `customer.${runId}@example.test`,
    customerWhatsapp: '+1 555 010 9001',
    customerPhone: undefined,
    driverAge: '34',
    flightArrivalDate: overrides.pickupDate || '2026-08-10',
    flightArrivalTime: '06:45',
    flightNumber: 'AA 1021',
    airline: 'American Airlines',
    notes: 'E2E test booking. Customer requested airport shuttle pickup and a child seat.',
    days,
    addons: addonDetails.map((addon) => addon.id),
    addonDetails,
    addonQuantities: { 'child-seat': 1, 'beach-package': 1 },
    carTotal,
    addonTotalPrice,
    subtotalPrice,
    estimatedTax,
    totalPrice: overrides.totalPrice || Number((subtotalPrice + estimatedTax).toFixed(2)),
  }
}

async function writePreviewSet(booking, prefix) {
  const previews = {
    [`${prefix}-customer-received.html`]: renderBookingReceivedCustomerEmail(booking, settings).html,
    [`${prefix}-team-received.html`]: renderBookingReceivedTeamEmail(booking, settings).html,
    [`${prefix}-confirmed.html`]: renderBookingConfirmedEmail(booking, settings).html,
    [`${prefix}-rejected.html`]: renderBookingRejectedEmail(booking, settings).html,
  }
  await Promise.all(Object.entries(previews).map(([filename, html]) => writeFile(path.join(previewDir, filename), html)))
}

function memoryStore() {
  const bookings = new Map()
  return {
    async create(booking) {
      if (bookings.has(booking.id)) throw Object.assign(new Error('duplicate booking'), { statusCode: 409 })
      bookings.set(booking.id, structuredClone(booking))
      return structuredClone(booking)
    },
    async get(id) {
      const booking = bookings.get(id)
      return booking ? structuredClone(booking) : null
    },
    async update(id, patch) {
      const current = bookings.get(id)
      if (!current) return null
      const updated = { ...current, ...structuredClone(patch) }
      bookings.set(id, updated)
      return structuredClone(updated)
    },
    async list() {
      return [...bookings.values()].map((booking) => structuredClone(booking))
    },
  }
}

function createClock() {
  let index = 0
  return () => new Date(Date.parse('2026-07-03T16:00:00.000Z') + (index++ * 1000))
}

function dayCount(start, end) {
  const startTime = Date.parse(`${start}T00:00:00.000Z`)
  const endTime = Date.parse(`${end}T00:00:00.000Z`)
  return Math.max(1, Math.round((endTime - startTime) / 86400000))
}

function summarizeBooking(booking) {
  return {
    id: booking.id,
    status: booking.status,
    customerEmail: booking.customerEmail,
    emailState: booking.emailState,
    confirmationEmailSentAt: booking.confirmationEmailSentAt,
    rejectionEmailSentAt: booking.rejectionEmailSentAt,
  }
}
