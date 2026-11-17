import React, { useEffect, useRef, useState } from 'react'
import { isCarAvailable, isCarSoldOut, validSoldOutDate } from './lib/availability.js'
import { addIsoDays, arubaTodayIso } from './lib/bookingDates.js'
import { availabilityMonthDays, applyAvailabilitySelection, selectionContains, updateAvailabilitySelection } from './lib/soldOutEditing.js'

const displayDate = value => new Date(`${value}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Aruba' })
const dayOfWeek = value => new Date(`${value}T12:00:00Z`).getUTCDay()

export default function AdminAvailability({ data, components: { Button, Select, Field, DateInput } }) {
  const cars = data.cars.filter(car => car.status === 'active')
  const [view, setView] = useState('table')
  const [anchor, setAnchor] = useState(arubaTodayIso)
  const [carId, setCarId] = useState(cars[0]?.id || '')
  const [selection, setSelection] = useState({})
  const [manualRange, setManualRange] = useState({ startDate: '', endDate: '' })
  const drag = useRef(null)
  const lastAnchor = useRef(null)
  const suppressClick = useRef(false)
  const surface = useRef(null)
  const [saving, setSaving] = useState(false)
  const car = cars.find(item => item.id === carId) || cars[0]
  const weekStart = addIsoDays(anchor, -dayOfWeek(anchor))
  const week = Array.from({ length: 7 }, (_, index) => addIsoDays(weekStart, index))
  const month = availabilityMonthDays(anchor)
  const selectedIds = Object.keys(selection).filter(id => selection[id]?.length)
  const selectedDays = selectedIds.reduce((total, id) => total + selection[id].reduce((sum, range) => sum + Math.round((Date.parse(range.endDate) - Date.parse(range.startDate)) / 86400000) + 1, 0), 0)
  const canSave = selectedDays > 0
  const canAddRange = car && !car.soldOut && validSoldOutDate(manualRange.startDate) && validSoldOutDate(manualRange.endDate) && manualRange.startDate <= manualRange.endDate
  const live = useRef(null)
  live.current = { cars, selection, saving, view }

  function rectangle(from, to, snapshot) {
    const first = snapshot.cars.findIndex(item => item.id === from.carId)
    const last = snapshot.cars.findIndex(item => item.id === to.carId)
    const ids = snapshot.view === 'calendar' ? [from.carId] : snapshot.cars.slice(Math.min(first, last), Math.max(first, last) + 1).filter(item => !item.soldOut).map(item => item.id)
    return { ids, start: from.date < to.date ? from.date : to.date, end: from.date > to.date ? from.date : to.date }
  }
  function toggleDate(id, date, shift = false) {
    const snapshot = live.current
    if (snapshot.saving || snapshot.cars.find(item => item.id === id)?.soldOut) return
    setCarId(id)
    if (shift && lastAnchor.current) {
      const area = rectangle(lastAnchor.current, { carId: id, date }, snapshot)
      setSelection(current => updateAvailabilitySelection(current, area.ids, area.start, area.end))
    } else {
      setSelection(current => updateAvailabilitySelection(current, [id], date, date, !selectionContains(current, id, date)))
      lastAnchor.current = { carId: id, date }
    }
  }
  useEffect(() => {
    function pointerMove(event) {
      const current = drag.current
      if (!current) return
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-availability-cell]')
      if (!target || !surface.current?.contains(target)) return
      const to = { carId: target.dataset.carId, date: target.dataset.date }
      if (to.carId === current.origin.carId && to.date === current.origin.date && !current.moved) return
      current.moved = true
      const area = rectangle(current.origin, to, current.snapshot)
      setSelection(updateAvailabilitySelection(current.base, area.ids, area.start, area.end))
    }
    function pointerUp() {
      const current = drag.current
      if (!current) return
      drag.current = null
      suppressClick.current = true
      if (!current.moved) toggleDate(current.origin.carId, current.origin.date, current.shift)
      else lastAnchor.current = current.origin
    }
    function cancelDrag() {
      if (drag.current) { setSelection(drag.current.base); suppressClick.current = true }
      drag.current = null
    }
    function escape(event) { if (event.key === 'Escape') cancelDrag() }
    window.addEventListener('pointermove', pointerMove)
    window.addEventListener('pointerup', pointerUp)
    window.addEventListener('pointercancel', cancelDrag)
    window.addEventListener('blur', cancelDrag)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', cancelDrag)
      window.removeEventListener('blur', cancelDrag)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  function startDrag(event, id, date) {
    suppressClick.current = false
    if (event.pointerType !== 'mouse' || event.button !== 0 || saving) return
    event.preventDefault()
    event.currentTarget.focus()
    suppressClick.current = false
    setCarId(id)
    drag.current = { origin: { carId: id, date }, base: selection, snapshot: live.current, shift: event.shiftKey, moved: false }
  }
  function selectGroup(ids, start, end) {
    setSelection(current => updateAvailabilitySelection(current, ids, start, end))
    lastAnchor.current = null
  }
  function status(item, date) {
    if (item.soldOut) return 'Sold out indefinitely'
    if (isCarSoldOut(item, date, date)) return 'Sold out'
    if (!isCarAvailable(item.id, date, addIsoDays(date, 1), [], data.blocks)) return 'Blocked'
    return 'Available'
  }
  function cell(item, date, calendar = false) {
    const state = status(item, date)
    const selected = selectionContains(selection, item.id, date)
    return <button type="button" disabled={saving || item.soldOut} data-availability-cell="true" data-car-id={item.id} data-date={date} key={date} className={`availability-day ${state === 'Available' ? 'is-available' : state === 'Blocked' ? 'is-blocked' : 'is-sold-out'} ${selected ? 'is-selected' : ''}`} aria-label={`${item.name}, ${displayDate(date)}, ${state}`} aria-pressed={selected} onPointerDown={event => startDrag(event, item.id, date)} onClick={event => { if (event.detail !== 0 && suppressClick.current) { suppressClick.current = false; return }; toggleDate(item.id, date, event.shiftKey) }}>
      {calendar && <span className="availability-day-number">{Number(date.slice(-2))}</span>}
      <span>{calendar && state === 'Available' ? <span className="sr-only">Available</span> : state === 'Sold out indefinitely' ? 'Sold out' : state}</span>
    </button>
  }
  async function apply(soldOut) {
    if (!canSave || saving) return
    setSaving(true)
    try {
      const nextCars = applyAvailabilitySelection(data.cars, selection, soldOut)
      await data.saveSiteData({ cars: nextCars })
      data.toast(soldOut ? 'Sold-out dates saved.' : 'Sold-out dates cleared. Existing calendar blocks still apply.')
    } catch (error) { data.toast(error.message || 'Unable to save availability.', 'error') }
    finally { setSaving(false) }
  }
  function move(direction) {
    if (view === 'table') setAnchor(addIsoDays(anchor, direction * 7))
    else {
      const [year, month] = anchor.split('-').map(Number)
      const next = new Date(Date.UTC(year, month - 1 + direction, 1))
      setAnchor(next.toISOString().slice(0, 10))
    }
  }
  return <div className="admin-page space-y-6">
    <div className="admin-page-header"><h1 className="text-3xl font-bold tracking-tight">Fleet availability</h1><p className="mt-1 text-muted-foreground">Manage sold-out dates. Table and calendar share the same saved availability.</p></div>
    <div className="availability-tabs" role="tablist" aria-label="Availability view">
      {['table', 'calendar'].map(tab => <button type="button" key={tab} role="tab" id={`availability-${tab}-tab`} aria-controls="availability-panel" aria-selected={view === tab} tabIndex={view === tab ? 0 : -1} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 'table' : event.key === 'End' ? 'calendar' : view === 'table' ? 'calendar' : 'table'; setView(next); event.currentTarget.parentElement.querySelector(`#availability-${next}-tab`)?.focus() } }} onClick={() => setView(tab)} className={view === tab ? 'is-active' : ''}>{tab === 'table' ? 'Table' : 'Calendar'}</button>)}
    </div>
    {cars.length === 0 ? <p>Add an active vehicle in Cars to manage its availability.</p> : <>
      <div className="availability-toolbar">
        <div className="flex flex-wrap items-center gap-2"><Button variant="outline" aria-label={`Previous ${view === 'table' ? 'week' : 'month'}`} onClick={() => move(-1)}>←</Button><strong>{view === 'table' ? `${displayDate(week[0])} – ${displayDate(week[6])}` : new Date(`${anchor}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'America/Aruba' })}</strong><Button variant="outline" aria-label={`Next ${view === 'table' ? 'week' : 'month'}`} onClick={() => move(1)}>→</Button></div>
        <Field label="Go to date"><DateInput aria-label="Availability go to date" value={anchor} onChange={event => setAnchor(event.target.value || arubaTodayIso())} /></Field>
      </div>
      <div className="availability-bulk-bar rounded-2xl border border-border bg-card p-3">
        <p className="font-semibold" aria-live="polite">{canSave ? `${selectedDays} selected days · ${selectedIds.length} ${selectedIds.length === 1 ? 'vehicle' : 'vehicles'}` : 'Select dates and vehicles'}</p>
        <div className="flex flex-wrap gap-2"><Button disabled={!canSave || saving} onClick={() => apply(true)}>{saving ? 'Saving…' : 'Mark sold out'}</Button><Button variant="outline" disabled={!canSave || saving} onClick={() => apply(false)}>Mark available</Button><Button variant="outline" disabled={!canSave || saving} onClick={() => { setSelection({}); lastAnchor.current = null }} aria-label="Clear selection">Clear</Button></div>
      </div>
      <p className="text-sm text-muted-foreground">Drag to add groups. Click or tap days to toggle. Vehicle names select rows; date headings select columns.</p>
      <div ref={surface} id="availability-panel" role="tabpanel" aria-labelledby={`availability-${view}-tab`}>
        {view === 'table' ? <div className="availability-table-scroll"><table className="availability-table"><caption className="sr-only">Sold-out availability by vehicle and date</caption><thead><tr><th scope="col">Vehicle category</th>{week.map(date => <th scope="col" key={date}><button type="button" className="availability-group-select" disabled={saving} aria-label={`Select ${displayDate(date)} for all editable vehicles`} onClick={() => selectGroup(cars.filter(item => !item.soldOut).map(item => item.id), date, date)}><span className="block text-xs text-muted-foreground">{new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/Aruba' })}</span>{displayDate(date).replace(/, \d{4}$/, '')}</button></th>)}</tr></thead><tbody>{cars.map(item => <tr key={item.id}><th scope="row"><button type="button" className="availability-group-select" disabled={saving || item.soldOut} aria-label={`Select visible week for ${item.name}`} onClick={() => { setCarId(item.id); selectGroup([item.id], week[0], week[6]) }}>{item.name}</button>{item.soldOut && <span className="block text-xs text-muted-foreground">Until further notice</span>}</th>{week.map(date => <td key={date}>{cell(item, date)}</td>)}</tr>)}</tbody></table></div> : <>
          <div className="mb-4 max-w-sm"><Field label="Vehicle category"><Select aria-label="Availability vehicle" value={car?.id || ''} onChange={event => { setCarId(event.target.value); lastAnchor.current = null }}>{cars.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field></div>
          <div className="availability-calendar"><div className="availability-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <div key={day}>{day}</div>)}</div><div className="availability-month">{Array.from({ length: dayOfWeek(month[0]) }, (_, i) => <div className="availability-empty" key={`empty-${i}`} />)}{month.map(date => cell(car, date, true))}</div></div>
        </>}
      </div>
      <div className="availability-editor rounded-2xl border border-border bg-card p-4">
        <div className="availability-selection-bar">
          <p className="font-semibold" aria-live="polite">{canSave ? `${selectedDays} selected days across ${selectedIds.length} ${selectedIds.length === 1 ? 'vehicle' : 'vehicles'}` : 'Select dates and vehicles to edit'}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={saving} onClick={() => selectGroup(view === 'table' ? cars.filter(item => !item.soldOut).map(item => item.id) : car.soldOut ? [] : [car.id], view === 'table' ? week[0] : month[0], view === 'table' ? week[6] : month.at(-1))}>Select visible dates</Button>
          </div>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Drag across dates and vehicle rows to add a group. Click or tap individual days to select or deselect them. Repeat to add separate groups; Shift-click extends a selection.</p>
        {canSave && <details className="availability-selection-details mt-3"><summary>Review selected dates (including other weeks and tabs)</summary><ul className="mt-2 text-sm space-y-1">{selectedIds.map(id => <li key={id}><strong>{data.cars.find(item => item.id === id)?.name || id}:</strong> {selection[id].map(range => `${displayDate(range.startDate)}${range.startDate === range.endDate ? '' : ` – ${displayDate(range.endDate)}`}`).join('; ')}</li>)}</ul></details>}
        <details className="mt-4"><summary className="text-sm font-semibold">Add a date range</summary>
          <div className="availability-edit-fields mt-3">
            <Field label="Vehicle category"><Select aria-label="Range vehicle" disabled={saving} value={car?.id || ''} onChange={event => setCarId(event.target.value)}>{cars.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
            <Field label="Start date"><DateInput aria-label="Availability start date" disabled={saving} value={manualRange.startDate} onChange={event => setManualRange(current => ({ ...current, startDate: event.target.value }))} /></Field>
            <Field label="End date"><DateInput aria-label="Availability end date" disabled={saving} min={manualRange.startDate || undefined} value={manualRange.endDate} onChange={event => setManualRange(current => ({ ...current, endDate: event.target.value }))} /></Field>
            <Button variant="outline" disabled={!canAddRange || saving} onClick={() => selectGroup([car.id], manualRange.startDate, manualRange.endDate)}>Add to selection</Button>
          </div>
        </details>
        {car?.soldOut && <p className="mt-3 text-sm font-semibold">{car.name} is sold out until further notice and cannot be selected. Turn that switch off in Cars → Edit to use date ranges.</p>}
        <p className="mt-3 text-sm text-muted-foreground">Selections stay when switching tabs, dates or vehicles. No changes are saved until you apply an action. Mark available removes only sold-out dates; calendar blocks still apply.</p>
      </div>
    </>}
  </div>
}
