import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildBookingAddonDetails } from '../src/lib/addonPricing.js'
import { hotelServiceCharge, normalizeServiceSettings } from '../src/lib/servicePricing.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { normalizeSiteData } from '../server/siteDataCore.mjs'
import { createFileSiteDataStore } from '../server/siteDataStore.mjs'
import { translateText } from '../src/lib/i18n.js'

const legacyLuggage = { id: 'a1788481865272', name: 'Luggage Transfer — $25 each way', pricePerDay: 25, billingType: 'one-time', quantity: true, icon: 'Package' }
const quoteBase = { car: { pricePerDay: 55 }, pickupDate: '2027-01-01', returnDate: '2027-01-04', pickupTime: '08:00', returnTime: '08:00', minimumRentalCharge: 185 }

test('migrates the saved luggage item to $20 directional billing once, preserving ID and future saved rates', () => {
  const data = normalizeSiteData({ addons: [legacyLuggage] })
  assert.equal(data.addons[0].id, legacyLuggage.id)
  assert.equal(data.addons[0].pricePerDay, 20)
  assert.equal(data.addons[0].quantity, false)
  assert.equal(data.addons[0].serviceType, 'luggage-transfer')
  assert.deepEqual(normalizeSiteData(data), data)
  data.addons[0].pricePerDay = 32.5
  assert.equal(normalizeSiteData(data).addons[0].pricePerDay, 32.5)
})

test('luggage flags independently charge 0/20/35 with a round-trip offer, ignoring quantities and rental length', () => {
  const addons = normalizeSiteData({ addons: [legacyLuggage] }).addons
  for (const pickup of [false, true]) for (const ret of [false, true]) for (const days of [1, 7]) {
    const details = buildBookingAddonDetails({ addons, selectedAddonIds: [legacyLuggage.id], addonQuantities: { [legacyLuggage.id]: 99 }, days, trip: { luggageTransferPickup: pickup, luggageTransferReturn: ret } })
    assert.equal(details.length, pickup || ret ? 1 : 0)
    if (details.length) {
      assert.equal(details[0].total, pickup && ret ? 35 : 20)
      assert.deepEqual(details[0].directions, { pickup, return: ret })
      assert.equal(details[0].label.includes('At pickup'), pickup)
      assert.equal(details[0].label.includes('At return'), ret)
    }
  }
  assert.equal(buildBookingAddonDetails({ addons, days: 3, trip: { luggageTransferPickup: 'true' } }).length, 0)
  const details = buildBookingAddonDetails({ addons, days: 7, trip: { luggageTransferPickup: true, luggageTransferReturn: true, afterHoursPickup: true, afterHoursDropoff: true }, settings: { afterHoursFee: 25 } })
  assert.equal(details.reduce((sum, line) => sum + line.total, 0), 85)
})

test('delivery and collection apply only to the two car services, independently of shuttles and included switches', () => {
  const pickups = ['Aruba Airport (AUA) (Shuttle)', 'Hotel/Airbnb Drop Off', 'Hotel/Airbnb (Pick-Up → Office)', 'NextGen Rental Office Walk-In']
  const returns = ['Office → Airport Shuttle', 'Office → Hotel/Airbnb Shuttle', 'Hotel/Airbnb Pick-up']
  for (const deliveryIncluded of [false, true]) for (const collectionIncluded of [false, true]) {
    const settings = { hotelDeliveryFee: 35, hotelDeliveryIncluded: deliveryIncluded, hotelCollectionFee: 45, hotelCollectionIncluded: collectionIncluded }
    for (const pickupLocation of pickups) for (const returnLocation of returns) {
      const expectedDelivery = pickupLocation === pickups[1] && !deliveryIncluded ? 35 : 0
      const expectedCollection = returnLocation === returns[2] && !collectionIncluded ? 45 : 0
      const quote = calculateRentalQuote({ ...quoteBase, pickupLocation, returnLocation, serviceSettings: settings })
      assert.equal(quote.hotelDeliveryFee, expectedDelivery)
      assert.equal(quote.hotelPickupFee, expectedCollection)
      assert.equal(quote.subtotal, 185 + expectedDelivery + expectedCollection)
    }
  }
  assert.equal(hotelServiceCharge(pickups[1], 'pickup'), 0)
  assert.equal(hotelServiceCharge(returns[2], 'return'), 15)
  const included = calculateRentalQuote({ ...quoteBase, pickupLocation: pickups[1] })
  assert.equal(included.lineItems.find((line) => line.type === 'hotel_delivery').label, 'Hotel/Airbnb car delivery — Included')
})

test('service charges stack before tax and card fees without being absorbed into vehicle minimum', () => {
  const addons = normalizeSiteData({ addons: [legacyLuggage] }).addons
  const addonDetails = buildBookingAddonDetails({ addons, days: 3, trip: { luggageTransferPickup: true, luggageTransferReturn: true, afterHoursPickup: true } })
  const quote = calculateRentalQuote({ ...quoteBase, pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', serviceSettings: { hotelDeliveryIncluded: false, hotelDeliveryFee: 30, hotelCollectionFee: 40 }, addonDetails, paymentMethod: 'Credit' })
  assert.equal(quote.subtotal, 315)
  assert.equal(quote.estimatedTax, 22.05)
  assert.equal(quote.creditCardFee, 11.8)
  assert.equal(quote.total, 348.85)
})

test('directional summaries and included labels translate to Spanish and Dutch', () => {
  for (const locale of ['es', 'nl']) {
    for (const text of ['Hotel/Airbnb car delivery — Included', 'Hotel/Airbnb car collection', 'Luggage transfer (At pickup + At return; 2 × $20)', '$20 each way', 'At pickup', 'At return']) {
      assert.notEqual(translateText(text, locale), text)
    }
  }
})

test('settings and luggage rate survive fresh file reads, preserve prices through Included, and reject invalid saves', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nextgen-logistics-'))
  const file = join(dir, 'site.json')
  try {
    await writeFile(file, JSON.stringify({ addons: [legacyLuggage], settings: { phone: 'saved-phone' } }))
    const store = createFileSiteDataStore(file)
    await store.update({ settings: { hotelDeliveryFee: '35.50', hotelDeliveryIncluded: false, hotelCollectionFee: 42, hotelCollectionIncluded: true } })
    let saved = await createFileSiteDataStore(file).getAll()
    assert.equal(saved.settings.hotelDeliveryFee, 35.5)
    assert.equal(saved.settings.phone, 'saved-phone')
    assert.equal(saved.addons[0].pricePerDay, 20)
    await store.update({ settings: { hotelDeliveryIncluded: true } })
    saved = await createFileSiteDataStore(file).getAll()
    assert.equal(hotelServiceCharge('Hotel/Airbnb Drop Off', 'pickup', saved.settings), 0)
    assert.equal(saved.settings.hotelDeliveryFee, 35.5)
    await store.update({ settings: { hotelDeliveryIncluded: false } })
    assert.equal(hotelServiceCharge('Hotel/Airbnb Drop Off', 'pickup', (await store.getAll()).settings), 35.5)
    saved.addons[0].pricePerDay = 27
    await store.update({ addons: saved.addons })
    assert.equal((await createFileSiteDataStore(file).getAll()).addons[0].pricePerDay, 27)
    for (const value of ['', -1, null, 'bad', true]) {
      await assert.rejects(store.update({ settings: { hotelDeliveryFee: value } }), /Invalid hotelDeliveryFee/)
      await assert.rejects(store.update({ addons: [{ ...saved.addons[0], pricePerDay: value }] }), /non-negative/)
    }
    await assert.rejects(store.update({ settings: { hotelCollectionIncluded: 'false' } }), /Invalid/)
    assert.equal((await store.getAll()).settings.hotelDeliveryFee, 35.5)
    assert.equal(normalizeServiceSettings({ hotelCollectionFee: 0 }).hotelCollectionFee, 0)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('round-trip rate is configurable, can be disabled, never surcharges, and preserves direction count', () => {
  const data = normalizeSiteData({ addons: [legacyLuggage] })
  const addon = data.addons[0]
  for (const rate of [30, 35, 0, 50]) {
    addon.roundTripPrice = rate
    const details = buildBookingAddonDetails({ addons: [addon], days: 4, trip: { luggageTransferPickup: true, luggageTransferReturn: true } })
    const expected = Math.min(rate, 40)
    assert.equal(details[0].total, expected)
    assert.equal(details[0].quantity, 2)
    assert.deepEqual(details[0].directions, { pickup: true, return: true })
    const quote = calculateRentalQuote({ ...quoteBase, addonDetails: details })
    const line = quote.lineItems.find((item) => item.id === addon.id)
    assert.equal(line.total, expected)
    assert.equal(line.quantity * line.unitPrice, line.total)
  }
  addon.roundTripEnabled = false
  addon.roundTripPrice = 30
  assert.equal(buildBookingAddonDetails({ addons: [addon], trip: { luggageTransferPickup: true, luggageTransferReturn: true } })[0].total, 40)
  addon.roundTripEnabled = true
  assert.equal(buildBookingAddonDetails({ addons: [addon], trip: { luggageTransferPickup: true } })[0].total, 20)
  assert.equal(buildBookingAddonDetails({ addons: [addon], trip: { luggageTransferReturn: true } })[0].total, 20)
  assert.equal(buildBookingAddonDetails({ addons: [addon], trip: {} }).length, 0)
  for (const locale of ['es', 'nl']) {
    const label = 'Luggage transfer (At pickup + At return; round trip — $30)'
    assert.notEqual(translateText(label, locale), label)
  }
})

test('round-trip settings persist after save/reload, retain disabled rate, and reject invalid values', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nextgen-round-trip-'))
  const file = join(dir, 'site.json')
  try {
    const store = createFileSiteDataStore(file)
    const data = normalizeSiteData({ addons: [legacyLuggage] })
    data.addons[0].roundTripPrice = '30'
    await store.update({ addons: data.addons })
    let loaded = await createFileSiteDataStore(file).getAll()
    assert.equal(loaded.addons[0].roundTripPrice, 30)
    assert.equal(loaded.addons[0].pricePerDay, 20)
    loaded.addons[0].roundTripEnabled = false
    await store.update({ addons: loaded.addons })
    loaded = await createFileSiteDataStore(file).getAll()
    assert.equal(loaded.addons[0].roundTripEnabled, false)
    assert.equal(loaded.addons[0].roundTripPrice, 30)
    for (const bad of [-1, '', null, true, 'bad', Infinity]) {
      await assert.rejects(store.update({ addons: [{ ...loaded.addons[0], roundTripPrice: bad }] }), /non-negative/)
    }
    await assert.rejects(store.update({ addons: [{ ...loaded.addons[0], roundTripEnabled: 'false' }] }), /on or off/)
    assert.equal((await store.getAll()).addons[0].roundTripPrice, 30)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

const hotelSeason = { id: 'winter', startDate: '2026-12-20', endDate: '2027-01-05', deliveryFee: 20, collectionFee: 25, enabled: true }
const seasonalSettings = { hotelDeliveryIncluded: true, hotelCollectionIncluded: true, hotelServiceSeasons: [hotelSeason] }

test('hotel seasons override Included per service date with inclusive boundaries, without charging shuttles', () => {
  for (const date of ['2026-12-20', '2026-12-27', '2027-01-05']) {
    assert.equal(hotelServiceCharge('Hotel/Airbnb Drop Off', 'pickup', seasonalSettings, date), 20)
    assert.equal(hotelServiceCharge('Hotel/Airbnb Pick-up', 'return', seasonalSettings, date), 25)
    for (const location of ['Aruba Airport (AUA) (Shuttle)', 'Hotel/Airbnb (Pick-Up → Office)', 'Office → Hotel/Airbnb Shuttle', 'Return at our office']) {
      for (const leg of ['pickup', 'return']) assert.equal(hotelServiceCharge(location, leg, seasonalSettings, date), 0)
    }
  }
  for (const date of ['2026-12-19', '2027-01-06', '', '2026-02-30']) {
    assert.equal(hotelServiceCharge('Hotel/Airbnb Drop Off', 'pickup', seasonalSettings, date), 0)
  }
  const normalPaid = { ...seasonalSettings, hotelDeliveryIncluded: false, hotelDeliveryFee: 12 }
  assert.equal(hotelServiceCharge('Hotel/Airbnb Drop Off', 'pickup', normalPaid, '2026-12-19'), 12)
  assert.equal(hotelServiceCharge('Hotel/Airbnb Drop Off', 'pickup', normalPaid, '2026-12-20'), 20)
  assert.equal(hotelServiceCharge('Hotel/Airbnb Drop Off', 'pickup', { ...normalPaid, hotelServiceSeasons: [{ ...hotelSeason, enabled: false }] }, '2026-12-20'), 12)
})

test('cross-boundary quotes independently charge delivery on pickup and collection on return', () => {
  const quote = calculateRentalQuote({ ...quoteBase, pickupDate: '2026-12-18', returnDate: '2026-12-27', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', serviceSettings: seasonalSettings })
  assert.equal(quote.hotelDeliveryFee, 0)
  assert.equal(quote.hotelPickupFee, 25)
  assert.equal(quote.subtotal, 520)
  assert.equal(quote.estimatedTax, 36.4)
  assert.equal(quote.total, 556.4)
  assert.equal(quote.lineItems.find(x => x.type === 'hotel_pickup').total, 25)
  const end = calculateRentalQuote({ ...quoteBase, pickupDate: '2027-01-05', returnDate: '2027-01-08', pickupLocation: 'Hotel/Airbnb Drop Off', returnLocation: 'Hotel/Airbnb Pick-up', serviceSettings: seasonalSettings, paymentMethod: 'Credit' })
  assert.equal(end.hotelDeliveryFee, 20)
  assert.equal(end.hotelPickupFee, 0)
  assert.equal(end.creditCardFee, Math.round((end.subtotal + end.estimatedTax) * 3.5) / 100)
})

test('season ranges persist normalized prices across file reloads and reject malformed or overlapping writes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nextgen-seasons-'))
  try {
    const file = join(dir, 'site.json')
    const store = createFileSiteDataStore(file)
    await store.update({ settings: { hotelServiceSeasons: [{ ...hotelSeason, deliveryFee: '20.50', collectionFee: '25' }] } })
    const read = () => createFileSiteDataStore(file).getAll()
    const first = (await read()).settings.hotelServiceSeasons
    assert.equal(first[0].deliveryFee, 20.5)
    for (const seasons of [null, {}, [{ ...hotelSeason, startDate: '2026-02-30' }], [{ ...hotelSeason, endDate: '2026-12-19' }], [{ ...hotelSeason, deliveryFee: -1 }], [{ ...hotelSeason, collectionFee: true }], [{ ...hotelSeason, enabled: 'true' }], [hotelSeason, { ...hotelSeason, id: 'overlap', startDate: '2027-01-05', endDate: '2027-01-10' }]]) {
      await assert.rejects(store.update({ settings: { hotelServiceSeasons: seasons } }), /High-season|high-season/)
      assert.deepEqual((await read()).settings.hotelServiceSeasons, first)
    }
    await store.update({ settings: { hotelServiceSeasons: [{ ...first[0], enabled: false }] } })
    assert.equal((await read()).settings.hotelServiceSeasons[0].enabled, false)
    await store.update({ settings: { hotelServiceSeasons: [] } })
    assert.deepEqual((await read()).settings.hotelServiceSeasons, [])
    assert.deepEqual(normalizeServiceSettings({}).hotelServiceSeasons, [])
  } finally { await rm(dir, { recursive: true, force: true }) }
})
