import test from 'node:test'
import assert from 'node:assert/strict'
import { editSoldOutRanges, availabilityMonthDays } from '../src/lib/soldOutEditing.js'
import { isCarSoldOut } from '../src/lib/availability.js'

test('table/calendar edits union dates without mutating saved ranges', () => {
  const ranges = [{ id: 'winter', startDate: '2026-12-20', endDate: '2026-12-25' }, { id: 'newyear', startDate: '2027-01-02', endDate: '2027-01-05' }]
  const original = structuredClone(ranges)
  const next = editSoldOutRanges(ranges, '2026-12-24', '2027-01-01', true)
  assert.equal(next.length, 1)
  assert.equal(next[0].startDate, '2026-12-20')
  assert.equal(next[0].endDate, '2027-01-05')
  assert.deepEqual(ranges, original)
  for (const date of ['2026-12-20','2026-12-29','2027-01-05']) assert.equal(isCarSoldOut({ soldOutRanges: next }, date, date), true)
  assert.equal(isCarSoldOut({ soldOutRanges: next }, '2027-01-06', '2027-01-06'), false)
})

test('mark available splits, trims and removes overlapping ranges, preserving dates outside selection', () => {
  const source = [{ id: 'winter', startDate: '2026-12-20', endDate: '2027-01-05' }]
  const next = editSoldOutRanges(source, '2026-12-24', '2026-12-26', false)
  assert.deepEqual(next.map(({ startDate, endDate }) => [startDate,endDate]), [['2026-12-20','2026-12-23'],['2026-12-27','2027-01-05']])
  assert.notEqual(next[0].id,next[1].id)
  for (const date of ['2026-12-24','2026-12-25','2026-12-26']) assert.equal(isCarSoldOut({ soldOutRanges: next }, date, date), false)
  assert.equal(editSoldOutRanges(source,'2026-12-01','2027-02-01',false).length,0)
  assert.equal(editSoldOutRanges(source,'2026-12-20','2026-12-20',false)[0].startDate,'2026-12-21')
  assert.equal(editSoldOutRanges(source,'2027-01-05','2027-01-05',false)[0].endDate,'2027-01-04')
  assert.deepEqual(editSoldOutRanges(source,'2027-02-01','2027-02-03',false),source)
})

test('cross-month and leap dates stay calendar dates and invalid edits cannot save', () => {
  assert.equal(availabilityMonthDays('2028-02-14').length,29)
  assert.equal(availabilityMonthDays('2026-02-01').length,28)
  assert.equal(availabilityMonthDays('2026-12-31').at(-1),'2026-12-31')
  assert.deepEqual(availabilityMonthDays('bad'),[])
  assert.throws(()=>editSoldOutRanges([],'2026-02-30','2026-03-04',true))
  assert.throws(()=>editSoldOutRanges([],'2026-12-25','2026-12-20',false))
  const leap = editSoldOutRanges([{startDate:'2028-02-28',endDate:'2028-03-01'}],'2028-02-29','2028-02-29',false)
  assert.equal(leap[0].endDate,'2028-02-28')
  assert.equal(leap[1].startDate,'2028-03-01')
})

test('multiselect preserves separate groups across vehicles, adds rectangles, and toggles days off', async () => {
  const { updateAvailabilitySelection: select, selectionContains: has, applyAvailabilitySelection: apply } = await import('../src/lib/soldOutEditing.js')
  let selection = select({}, ['c1','c2'], '2026-12-20', '2026-12-22')
  selection = select(selection, ['c1'], '2026-12-26', '2026-12-27')
  selection = select(selection, ['c2'], '2026-12-21', '2026-12-21', false)
  assert.equal(has(selection, 'c1', '2026-12-23'), false)
  assert.equal(has(selection, 'c1', '2026-12-26'), true)
  assert.equal(has(selection, 'c2', '2026-12-21'), false)
  assert.equal(has(selection, 'c2', '2026-12-22'), true)
  const cars = ['c1','c2','c3'].map(id => ({id,status:'active',pricePerDay:55,custom:'preserve',soldOutRanges:[]}))
  const original = structuredClone(cars)
  const saved = apply(cars, selection, true)
  assert.equal(isCarSoldOut(saved[0], '2026-12-26','2026-12-27'), true)
  assert.equal(isCarSoldOut(saved[1], '2026-12-21','2026-12-21'), false)
  assert.equal(isCarSoldOut(saved[1], '2026-12-22','2026-12-22'), true)
  assert.deepEqual(saved[2],cars[2])
  assert.deepEqual(cars, original)
  assert.equal(saved[0].custom,'preserve')
  const cleared = apply(saved, selection, false)
  assert.deepEqual(cleared.map(car=>car.soldOutRanges),[[],[],[]])
})

test('bulk edits validate all selected vehicles before saving and preserve unselected dates', async () => {
  const { updateAvailabilitySelection: select, applyAvailabilitySelection: apply } = await import('../src/lib/soldOutEditing.js')
  const cars = [{id:'a',status:'active',soldOutRanges:[{startDate:'2026-12-01',endDate:'2026-12-31'}]},{id:'b',status:'active',soldOut:true,soldOutRanges:[]}]
  const original = structuredClone(cars)
  assert.throws(()=>apply(cars, select({},['a','b'],'2026-12-20','2026-12-21'),false),/until further notice/)
  assert.deepEqual(cars,original)
  assert.throws(()=>apply(cars, select({},['missing'],'2026-12-20','2026-12-21'),true),/disabled/)
  let selection = select({},['a'],'2026-12-10','2026-12-11')
  selection = select(selection,['a'],'2026-12-20','2026-12-21')
  const saved = apply(cars,selection,false)
  assert.equal(isCarSoldOut(saved[0],'2026-12-12','2026-12-19'),true)
  assert.equal(isCarSoldOut(saved[0],'2026-12-20','2026-12-21'),false)
  assert.equal(isCarSoldOut(saved[0],'2026-12-22','2026-12-31'),true)
  assert.deepEqual(saved[1],cars[1])
})
