import React, { useState } from 'react'
import { isCarAvailable, isCarSoldOut, validSoldOutDate } from './lib/availability.js'
import { addIsoDays, arubaTodayIso } from './lib/bookingDates.js'
import { availabilityMonthDays, editSoldOutRanges } from './lib/soldOutEditing.js'

const displayDate = value => new Date(`${value}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Aruba' })
const dayOfWeek = value => new Date(`${value}T12:00:00Z`).getUTCDay()

export default function AdminAvailability({ data, components: { Button, Select, Field, DateInput } }) {
  const cars = data.cars.filter(car => car.status === 'active')
  const [view, setView] = useState('table')
  const [anchor, setAnchor] = useState(arubaTodayIso)
  const [carId, setCarId] = useState(cars[0]?.id || '')
  const [selection, setSelection] = useState({ startDate: '', endDate: '' })
  const [rangeStart, setRangeStart] = useState(null)
  const [saving, setSaving] = useState(false)
  const car = cars.find(item => item.id === carId) || cars[0]
  const weekStart = addIsoDays(anchor, -dayOfWeek(anchor))
  const week = Array.from({ length: 7 }, (_, index) => addIsoDays(weekStart, index))
  const month = availabilityMonthDays(anchor)
  const canSave = car && validSoldOutDate(selection.startDate) && validSoldOutDate(selection.endDate) && selection.startDate <= selection.endDate

  function chooseDate(id, date) {
    setCarId(id)
    if (rangeStart?.carId === id) {
      setSelection({ startDate: rangeStart.date < date ? rangeStart.date : date, endDate: rangeStart.date > date ? rangeStart.date : date })
      setRangeStart(null)
    } else {
      setSelection({ startDate: date, endDate: date })
      setRangeStart({ carId: id, date })
    }
  }
  function status(item, date) {
    if (item.soldOut) return 'Sold out indefinitely'
    if (isCarSoldOut(item, date, date)) return 'Sold out'
    if (!isCarAvailable(item.id, date, addIsoDays(date, 1), [], data.blocks)) return 'Blocked'
    return 'Available'
  }
  function cell(item, date, calendar = false) {
    const state = status(item, date)
    const selected = item.id === car?.id && date >= selection.startDate && date <= selection.endDate
    return <button type="button" disabled={saving} key={date} className={`availability-day ${state === 'Available' ? 'is-available' : state === 'Blocked' ? 'is-blocked' : 'is-sold-out'} ${selected ? 'is-selected' : ''}`} aria-label={`${item.name}, ${displayDate(date)}, ${state}`} aria-pressed={selected} onClick={() => chooseDate(item.id, date)}>
      {calendar && <span className="availability-day-number">{Number(date.slice(-2))}</span>}
      <span>{calendar && state === 'Available' ? <span className="sr-only">Available</span> : state === 'Sold out indefinitely' ? 'Sold out' : state}</span>
    </button>
  }
  async function apply(soldOut) {
    if (!canSave || saving) return
    if (car.soldOut) return data.toast('Turn off “Sold out until further notice” in Cars → Edit before changing dated availability.', 'error')
    setSaving(true)
    try {
      const soldOutRanges = editSoldOutRanges(car.soldOutRanges || [], selection.startDate, selection.endDate, soldOut)
      await data.saveSiteData({ cars: data.cars.map(item => item.id === car.id ? { ...item, soldOutRanges } : item) })
      setRangeStart(null)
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
      <div id="availability-panel" role="tabpanel" aria-labelledby={`availability-${view}-tab`}>
        {view === 'table' ? <div className="availability-table-scroll"><table className="availability-table"><caption className="sr-only">Sold-out availability by vehicle and date</caption><thead><tr><th scope="col">Vehicle category</th>{week.map(date => <th scope="col" key={date}><span className="block text-xs text-muted-foreground">{new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/Aruba' })}</span>{displayDate(date).replace(/, \d{4}$/, '')}</th>)}</tr></thead><tbody>{cars.map(item => <tr key={item.id}><th scope="row">{item.name}{item.soldOut && <span className="block text-xs text-muted-foreground">Until further notice</span>}</th>{week.map(date => <td key={date}>{cell(item, date)}</td>)}</tr>)}</tbody></table></div> : <>
          <div className="mb-4 max-w-sm"><Field label="Vehicle category"><Select aria-label="Availability vehicle" value={car?.id || ''} onChange={event => { setCarId(event.target.value); setRangeStart(null) }}>{cars.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field></div>
          <div className="availability-calendar"><div className="availability-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <div key={day}>{day}</div>)}</div><div className="availability-month">{Array.from({ length: dayOfWeek(month[0]) }, (_, i) => <div className="availability-empty" key={`empty-${i}`} />)}{month.map(date => cell(car, date, true))}</div></div>
        </>}
      </div>
      <div className="availability-editor rounded-2xl border border-border bg-card p-4">
        <p className="font-semibold" aria-live="polite">{car?.name}{canSave ? ` · ${displayDate(selection.startDate)} – ${displayDate(selection.endDate)}` : ' · Select dates to edit'}</p>
        <p className="mt-1 text-sm text-muted-foreground">{view === 'table' ? 'Click the first and last dates in one vehicle’s row, or enter dates below.' : 'Click the first and last dates in the calendar, or enter dates below.'} Both dates are included.</p>
        {car?.soldOut && <p className="mt-2 font-semibold">This vehicle is sold out until further notice. Turn that switch off in Cars → Edit to use date ranges.</p>}
        <div className="availability-edit-fields mt-4">
          <Field label="Start date"><DateInput aria-label="Availability start date" disabled={saving} value={selection.startDate} onChange={event => { setSelection(current => ({ ...current, startDate: event.target.value })); setRangeStart(null) }} /></Field>
          <Field label="End date"><DateInput aria-label="Availability end date" disabled={saving} min={selection.startDate || undefined} value={selection.endDate} onChange={event => { setSelection(current => ({ ...current, endDate: event.target.value })); setRangeStart(null) }} /></Field>
          <div className="flex flex-wrap gap-2 items-end"><Button disabled={!canSave || saving || car?.soldOut} onClick={() => apply(true)}>{saving ? 'Saving…' : 'Mark sold out'}</Button><Button variant="outline" disabled={!canSave || saving || car?.soldOut} onClick={() => apply(false)}>Mark available</Button></div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Mark available removes only sold-out dates. Calendar blocks still apply; bookings do not automatically use up category availability.</p>
      </div>
    </>}
  </div>
}
