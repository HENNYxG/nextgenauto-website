import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { buildBookingAddonDetails } from '../src/lib/addonPricing.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { normalizeSiteData } from '../server/siteDataCore.mjs'
import { createFileSiteDataStore } from '../server/siteDataStore.mjs'

const legacy = { id: 'after-hours', name: 'Old after-hours', pricePerDay: 30 }
const seat = { id: 'seat', name: 'Seat', pricePerDay: 5, quantity: true }

test('migrates legacy rate out of catalog; explicit setting, zero and removed catalog work', () => {
  const upgraded = normalizeSiteData({ addons: [legacy, seat], settings: { phone: 'saved-phone' } })
  assert.equal(upgraded.settings.afterHoursFee, 30)
  assert.equal(upgraded.settings.phone, 'saved-phone')
  assert.deepEqual(upgraded.addons, [seat])
  assert.deepEqual(normalizeSiteData(upgraded), upgraded)
  assert.equal(normalizeSiteData({ addons: [] }).settings.afterHoursFee, 25)
  assert.equal(normalizeSiteData({ addons: [legacy], settings: { afterHoursFee: 0 } }).settings.afterHoursFee, 0)
  assert.equal(normalizeSiteData({ addons: [legacy], settings: { afterHoursFee: 17.5 } }).settings.afterHoursFee, 17.5)
})

test('checkbox fees use settings and stay independent of ordinary quantities, days and catalog', () => {
  for (const pickup of [false, true]) for (const dropoff of [false, true]) {
    for (const days of [1, 7]) for (const rate of [0, 25, 32.5]) {
      const details = buildBookingAddonDetails({
        addons: [seat, legacy], selectedAddonIds: ['seat', 'after-hours', 'seat'],
        addonQuantities: { seat: 2, 'after-hours': 99 },
        trip: { afterHoursPickup: pickup, afterHoursDropoff: dropoff },
        settings: { afterHoursFee: rate }, days,
      })
      const service = details.find((item) => item.id === 'after-hours')
      const count = Number(pickup) + Number(dropoff)
      assert.equal(service?.total ?? 0, rate * count)
      assert.equal(service?.quantity ?? 0, count)
      assert.equal(details.find((item) => item.id === 'seat').total, 5 * 2 * days)
      assert.equal(details.length, count ? 2 : 1)
    }
  }
  const details = buildBookingAddonDetails({ addons: [], trip: { afterHoursPickup: true }, settings: { afterHoursFee: 25 }, days: 3 })
  for (const paymentMethod of ['Cash', 'Credit']) {
    const quote = calculateRentalQuote({ car: { pricePerDay: 55 }, pickupDate: '2027-01-01', returnDate: '2027-01-04', pickupTime: '08:00', returnTime: '08:00', addonDetails: details, paymentMethod, minimumRentalCharge: 185 })
    assert.equal(quote.addonTotal, 25)
    assert.equal(quote.subtotal, 210)
    assert.equal(quote.estimatedTax, 14.7)
  }
})

test('file settings save and fresh reload retain rate, validate bad saves and preserve other data', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nextgen-after-hours-'))
  const file = join(dir, 'site.json')
  try {
    await writeFile(file, JSON.stringify({ addons: [legacy, seat], settings: { phone: 'saved-phone' } }))
    const store = createFileSiteDataStore(file)
    assert.equal((await store.getAll()).settings.afterHoursFee, 30)
    await store.update({ settings: { afterHoursFee: '32.50' } })
    const loaded = await createFileSiteDataStore(file).getAll()
    assert.equal(loaded.settings.afterHoursFee, 32.5)
    assert.equal(loaded.settings.phone, 'saved-phone')
    assert.deepEqual(loaded.addons, [seat])
    await store.update({ settings: { companyName: 'Saved company' } })
    assert.equal((await store.getAll()).settings.afterHoursFee, 32.5)
    for (const value of [-1, '', 'bad', null, true, {}, Infinity]) {
      await assert.rejects(store.update({ settings: { afterHoursFee: value } }), /non-negative/)
    }
    assert.equal((await store.getAll()).settings.afterHoursFee, 32.5)
    await store.update({ settings: { afterHoursFee: 0 } })
    assert.equal((await createFileSiteDataStore(file).getAll()).settings.afterHoursFee, 0)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
