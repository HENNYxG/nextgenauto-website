import assert from 'node:assert/strict'
import test from 'node:test'

let isCarAvailable
try {
  ({ isCarAvailable } = await import('../src/lib/availability.js'))
} catch {}

test('overlapping reservations do not consume category inventory', () => {
  assert.equal(typeof isCarAvailable, 'function')

  const bookings = [
    {
      id: 'existing-booking',
      carId: 'compact',
      pickupDate: '2026-08-10',
      returnDate: '2026-08-15',
      status: 'confirmed',
    },
  ]

  assert.equal(
    isCarAvailable('compact', '2026-08-11', '2026-08-14', bookings, []),
    true,
  )
})

test('an explicit admin block makes a category unavailable for overlapping dates', () => {
  assert.equal(typeof isCarAvailable, 'function')

  const blocks = [
    {
      id: 'maintenance',
      carId: 'compact',
      startDate: '2026-08-10',
      endDate: '2026-08-15',
    },
  ]

  assert.equal(
    isCarAvailable('compact', '2026-08-11', '2026-08-14', [], blocks),
    false,
  )
  assert.equal(
    isCarAvailable('compact', '2026-08-16', '2026-08-18', [], blocks),
    true,
  )
})


test('sold-out ranges include endpoints, support multiple ranges, and preserve indefinite override', async () => {
  const { isCarSoldOut } = await import('../src/lib/availability.js')
  const car = { soldOut: false, soldOutRanges: [
    { startDate: '2026-12-20', endDate: '2027-01-05' },
    { startDate: '2027-02-01', endDate: '2027-02-01' },
  ] }
  for (const [start, end, expected] of [
    ['2026-12-10', '2026-12-19', false], ['2026-12-19', '2026-12-20', true],
    ['2027-01-05', '2027-01-08', true], ['2027-01-06', '2027-01-08', false],
    ['2026-12-01', '2027-01-10', true], ['2026-12-23', '2026-12-24', true],
    ['2027-01-31', '2027-02-02', true],
  ]) assert.equal(isCarSoldOut(car, start, end), expected)
  assert.equal(isCarSoldOut(car), false)
  assert.equal(isCarSoldOut({ ...car, soldOut: true }, '2027-03-01', '2027-03-04'), true)
  assert.equal(isCarSoldOut({}, '2026-12-20', '2026-12-22'), false)
})

test('sold-out ranges reject invalid saved dates and survive durable file reload', async () => {
  const { mkdtemp, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { createFileSiteDataStore } = await import('../server/siteDataStore.mjs')
  const dir = await mkdtemp(join(tmpdir(), 'sold-out-'))
  try {
    const file = join(dir, 'data.json'), store = createFileSiteDataStore(file)
    const cars = [{ id: 'c1', status: 'active', soldOutRanges: [{ startDate: '2026-12-20', endDate: '2027-01-05' }] }]
    await store.update({ cars })
    assert.deepEqual((await createFileSiteDataStore(file).getAll()).cars[0].soldOutRanges, cars[0].soldOutRanges)
    for (const ranges of [null, {}, [{ startDate: '2026-02-30', endDate: '2026-03-01' }], [{ startDate: '2026-12-20', endDate: '2026-12-19' }]]) {
      await assert.rejects(store.update({ cars: [{ ...cars[0], soldOutRanges: ranges }] }), error => error.statusCode === 400)
    }
    assert.deepEqual((await store.getAll()).cars[0].soldOutRanges, cars[0].soldOutRanges)
    await store.update({ cars: [{ ...cars[0], soldOutRanges: [] }] })
    assert.deepEqual((await store.getAll()).cars[0].soldOutRanges, [])
  } finally { await rm(dir, { recursive: true, force: true }) }
})
