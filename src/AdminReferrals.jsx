import React, { useMemo, useState } from 'react'
import { arubaTodayIso } from './lib/bookingDates.js'
import { normalizeReferralCode, referralReportCsv, referralReportRows, referralReportSummary, validatePartnersPatch } from './lib/referrals.js'

const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value) || 0)
const title = (value) => ({ confirmed: 'Confirmed', active: 'Active', completed: 'Completed', pending: 'Request', rejected: 'Rejected', cancelled: 'Cancelled' })[value] || value
const payoutLabel = (booking) => booking.referral.payoutStatus === 'paid' ? 'Paid' : ['cancelled', 'rejected'].includes(booking.status) ? 'Ineligible' : booking.status === 'pending' ? 'Awaiting confirmation' : booking.referral.payoutStatus === 'approved' ? 'Approved' : booking.status === 'completed' ? 'To review' : 'Expected'
const newPartner = () => ({ id: crypto.randomUUID(), name: '', code: '', enabled: true, discountEnabled: false, discountType: 'percent', discountValue: 0, commissionPercent: 0, discountStart: '', discountEnd: '', discountBlackouts: [] })

export default function AdminReferrals({ data, components }) {
  const { Button, Field, Input, Select, Modal } = components
  const month = arubaTodayIso(new Date()).slice(0, 7)
  const [tab, setTab] = useState('report')
  const [partnerId, setPartnerId] = useState('all')
  const [status, setStatus] = useState('accepted')
  const [dateBasis, setDateBasis] = useState('returnDate')
  const [from, setFrom] = useState(`${month}-01`)
  const [to, setTo] = useState(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10))
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [codeAction, setCodeAction] = useState(null)
  const [codeSaving, setCodeSaving] = useState(false)
  const [codeError, setCodeError] = useState('')
  const [payoutBusy, setPayoutBusy] = useState(null)
  const [paying, setPaying] = useState(null)
  const partners = data.partners || []
  const rows = useMemo(() => referralReportRows(data.bookings, { partnerId, status, from, to, dateBasis }), [data.bookings, partnerId, status, from, to, dateBasis])
  const summary = referralReportSummary(rows)
  const partnerChoices = useMemo(() => {
    const names = new Map(data.bookings.filter((booking) => booking.referral?.partnerId).map((booking) => [booking.referral.partnerId, booking.referral.partnerName]))
    partners.forEach((partner) => names.set(partner.id, partner.name))
    return [...names].sort((a, b) => a[1].localeCompare(b[1]))
  }, [partners, data.bookings])
  const change = (patch) => { setError(''); setForm((current) => ({ ...current, ...patch })) }
  const edit = (partner) => { setError(''); setForm(structuredClone(partner)) }

  async function savePartner() {
    setSaving(true); setError('')
    try {
      const saved = { ...form, code: normalizeReferralCode(form.code) }
      const next = partners.some((partner) => partner.id === form.id) ? partners.map((partner) => partner.id === form.id ? saved : partner) : [...partners, saved]
      validatePartnersPatch({ partners: next })
      await data.saveSiteData({ partners: next })
      setForm(null); data.confirmAction('Partner code saved.')
    } catch (failure) { setError(failure.message || 'Unable to save partner.') }
    finally { setSaving(false) }
  }

  async function updatePayout(booking, payoutStatus) {
    setPayoutBusy(booking.id)
    try {
      await data.saveReferralPayout(booking.id, payoutStatus)
      setPaying(null)
      data.confirmAction(payoutStatus === 'paid' ? 'Commission marked as paid.' : payoutStatus === 'approved' ? 'Commission approved.' : 'Commission approval removed.')
    } catch (failure) { data.toast(failure.message || 'Unable to update commission.', 'error') }
    finally { setPayoutBusy(null) }
  }

  async function changeCodeStatus() {
    setCodeSaving(true); setCodeError('')
    try {
      const enabled = !codeAction.enabled
      const next = partners.map((partner) => partner.id === codeAction.id ? { ...partner, enabled } : partner)
      await data.saveSiteData({ partners: next })
      setCodeAction(null)
      data.confirmAction(enabled ? 'Referral code reactivated.' : 'Referral code deactivated.')
    } catch (failure) { setCodeError(failure.message || 'Unable to update referral code.') }
    finally { setCodeSaving(false) }
  }

  function exportCsv() {
    const url = URL.createObjectURL(new Blob([referralReportCsv(rows)], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url; link.download = `referrals-${from || 'all'}-${to || 'dates'}.csv`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="admin-page admin-referrals-page space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">Partners & referrals</h1><p className="mt-2 text-muted-foreground">Manage partner codes and review commissions for referred rentals.</p></div>
      <Button type="button" className="rounded-full" onClick={() => { setTab('partners'); edit(newPartner()) }}>Add partner</Button>
    </div>
    {import.meta.env.VITE_BOOKING_PREVIEW === 'true' && <p className="booking-preview-notice">Local preview · Sample partner terms and bookings. No money or emails are sent.</p>}
    <div className="flex flex-wrap gap-2" aria-label="Referral sections">
      <Button type="button" variant={tab === 'report' ? 'default' : 'outline'} aria-pressed={tab === 'report'} className="rounded-full" onClick={() => setTab('report')}>Referral report</Button>
      <Button type="button" variant={tab === 'partners' ? 'default' : 'outline'} aria-pressed={tab === 'partners'} className="rounded-full" onClick={() => setTab('partners')}>Partners & codes</Button>
    </div>

    {tab === 'partners' ? <>
      {/* Since 2 Dec 2026 the booking page checks codes in Nomora, not in this list. */}
      <div role="note" className="rounded-2xl border p-5 text-sm leading-6" style={{ borderColor: '#f59e0b', background: '#fffbeb' }}>
        <p className="font-semibold">New partner codes must also be added in Nomora.</p>
        <p>The booking page now checks codes in Nomora. A code added only here will be refused as invalid. In Nomora, add the partner under Referral partners, then add a promo code with exactly the same code and link it to that partner.</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5 text-sm leading-6">
        <p className="font-semibold">Discounts and referral commissions are separate.</p>
        <p>Customers can use partner codes with or without a discount. Turn off the customer discount during high season; referral tracking and commission continue. Commission is a percentage of the vehicle rental after discount, before tax, excluding all extras and fees.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {partners.length === 0 && <p className="rounded-2xl border border-border bg-card p-6">No partners yet. Add a partner to create your first code.</p>}
        {partners.map((partner) => <article key={partner.id} className="rounded-3xl border border-border bg-card p-6">
          <div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold">{partner.name}</h2><p className="mt-2 inline-block rounded-full bg-secondary px-3 py-1 font-mono font-bold">{partner.code}</p></div><Button type="button" variant="outline" className="rounded-full" aria-label={`Edit ${partner.name}`} onClick={() => edit(partner)}>Edit</Button></div>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-muted-foreground">Customer discount</dt><dd className="mt-1 font-semibold">{partner.discountEnabled ? partner.discountType === 'percent' ? `${partner.discountValue}%` : money(partner.discountValue) : 'None · referral only'}</dd></div><div><dt className="text-muted-foreground">Partner commission</dt><dd className="mt-1 font-semibold">{partner.commissionPercent}% of vehicle rental after discount</dd></div></dl>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{partner.enabled ? 'Referral tracking active' : 'Code deactivated · existing referrals remain in your report'}{partner.discountBlackouts.length > 0 ? ` · ${partner.discountBlackouts.length} high-season period(s)` : ''}</p>
            <details className="referral-code-actions">
              <summary aria-label={`More options for ${partner.name}`}>More options</summary>
              <div className="referral-code-actions-menu">
                <button type="button" aria-haspopup="dialog" onClick={(event) => { event.currentTarget.closest('details').open = false; setCodeError(''); setCodeAction(partner) }}>{partner.enabled ? 'Deactivate code' : 'Reactivate code'}</button>
              </div>
            </details>
          </div>
        </article>)}
      </div>
    </> : <>
      <div className="referral-report-filters grid gap-4 rounded-3xl border border-border bg-card p-5 sm:grid-cols-2 xl:grid-cols-5">
        <Field label="Partner"><Select className="h-9 w-full" value={partnerId} onChange={(event) => setPartnerId(event.target.value)}><option value="all">All partners</option>{partnerChoices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></Field>
        <Field label="Booking status"><Select className="h-9 w-full" value={status} onChange={(event) => setStatus(event.target.value)}><option value="accepted">Confirmed, active & completed</option>{['confirmed', 'active', 'completed', 'pending', 'cancelled', 'rejected'].map((value) => <option key={value} value={value}>{title(value)}</option>)}<option value="all">All referral statuses</option></Select></Field>
        <Field label="Period based on"><Select className="h-9 w-full" value={dateBasis} onChange={(event) => setDateBasis(event.target.value)}><option value="returnDate">Rental return date</option><option value="pickupDate">Rental pickup date</option><option value="createdAt">Booking request date</option></Select></Field>
        <Field label="From"><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
      </div>
      {from && to && from > to && <p role="alert" className="text-sm text-red-700">The end date must be on or after the start date.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[['Expected · confirmed / active', summary.forecast], ['Completed · to review', summary.review], ['Approved · unpaid', summary.approved], ['Marked paid', summary.paid]].map(([label, value]) => <div key={label} className="rounded-3xl border border-border bg-card p-5"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-3 text-3xl font-bold">{money(value)}</p></div>)}
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 text-sm leading-6">Completed rentals need your review. Approve commission after checking the rental payment, then mark it paid after settling with the partner. Cancelled, rejected and deleted bookings do not enter the normal payout list.</div>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{rows.length} referred booking{rows.length === 1 ? '' : 's'} · Customer discounts: {money(summary.discounts)}</p><Button type="button" variant="outline" className="rounded-full" disabled={!rows.length || (from && to && from > to)} onClick={exportCsv}>Export CSV</Button></div>
      <div className="referral-report-scroll rounded-3xl border border-border bg-card">
        <table className="w-full min-w-[900px] text-left text-sm referral-report-table"><thead className="bg-secondary/50 text-xs uppercase tracking-wide text-muted-foreground"><tr>{['Booking / customer', 'Partner / code', 'Rental after discount', 'Commission', 'Rental status', 'Payout', 'Action'].map((label) => <th key={label} className="px-4 py-4">{label}</th>)}</tr></thead><tbody className="divide-y divide-border">
          {rows.map((booking) => <tr key={booking.id}>
            <td className="px-4 py-4"><a className="font-bold underline-offset-4 hover:underline" href={`/admin/bookings?booking=${encodeURIComponent(booking.id)}`}>#{booking.id.slice(0, 8).toUpperCase()}</a><p className="mt-1 font-medium">{booking.customerName}</p><p className="mt-1 text-xs text-muted-foreground">{booking.pickupDate} → {booking.returnDate}</p></td>
            <td className="px-4 py-4"><p className="font-semibold">{booking.referral.partnerName}</p><p className="mt-1 font-mono text-xs">{booking.referral.code}</p></td>
            <td className="px-4 py-4"><p className="font-bold">{money(booking.referral.vehicleRentalNet)}</p><p className="mt-1 text-xs text-muted-foreground">Rental {money(booking.referral.vehicleRentalGross)} · discount {money(booking.referral.discountAmount)}</p></td>
            <td className="px-4 py-4"><p className="font-bold">{money(booking.referral.commissionAmount)}</p><p className="mt-1 text-xs text-muted-foreground">{booking.referral.commissionPercent}% × {money(booking.referral.commissionBase)}</p></td>
            <td className="px-4 py-4">{title(booking.status)}</td>
            <td className="px-4 py-4"><span className="rounded-full bg-secondary px-3 py-1 font-semibold">{payoutLabel(booking)}</span>{booking.referral.paidAt && <p className="mt-2 text-xs text-muted-foreground">{arubaTodayIso(new Date(booking.referral.paidAt))}</p>}</td>
            <td className="px-4 py-4">{booking.status === 'completed' && booking.referral.payoutStatus !== 'paid' ? booking.referral.payoutStatus === 'approved' ? <div className="flex flex-col items-start gap-2"><Button type="button" className="rounded-full" disabled={payoutBusy === booking.id} onClick={() => setPaying(booking)}>Mark paid</Button><Button type="button" variant="outline" className="rounded-full" disabled={payoutBusy === booking.id} onClick={() => updatePayout(booking, 'unapproved')}>Remove approval</Button></div> : <Button type="button" variant="outline" className="rounded-full" disabled={payoutBusy === booking.id} onClick={() => updatePayout(booking, 'approved')}>Approve commission</Button> : <span className="text-xs text-muted-foreground">{booking.referral.payoutStatus === 'paid' ? 'Recorded' : 'After completion'}</span>}</td>
          </tr>)}
          {!rows.length && <tr><td colSpan="7" className="p-10 text-center text-muted-foreground">No referral bookings match this period.</td></tr>}
        </tbody></table>
      </div>
    </>}

    <Modal open={Boolean(form)} onClose={() => !saving && setForm(null)} title={form && partners.some((partner) => partner.id === form.id) ? 'Edit partner code' : 'Add partner code'} className="referral-partner-modal">
      {form && <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Partner name *"><Input value={form.name} maxLength="100" onChange={(event) => change({ name: event.target.value })} /></Field>
          <Field label="Referral code *" hint="3–32 letters, numbers, hyphens or underscores."><Input value={form.code} maxLength="32" onChange={(event) => change({ code: event.target.value.toUpperCase() })} /></Field>
          <Field label="Commission percentage *" hint="Vehicle rental after discount only. Tax, extras and fees are excluded."><Input type="number" min="0" max="100" step="0.01" value={form.commissionPercent} onChange={(event) => change({ commissionPercent: event.target.value })} /></Field>
        </div>
        {!form.enabled && <p className="rounded-2xl border border-border bg-secondary/50 p-4 text-sm">This code is deactivated. To accept new referrals, choose Reactivate code from More options on the partner card.</p>}
        <div className="rounded-2xl border border-border p-4">
          <label className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={form.discountEnabled} onChange={(event) => change({ discountEnabled: event.target.checked })} className="h-4 w-4 accent-primary" />Give customers a discount</label>
          <p className="mt-2 text-sm text-muted-foreground">Turn this off to charge the normal rental price. Referral tracking and commission continue, and your discount rate is saved for later.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Discount type"><Select className="h-9 w-full" value={form.discountType} onChange={(event) => change({ discountType: event.target.value })}><option value="percent">Percentage</option><option value="fixed">Fixed amount (USD)</option></Select></Field>
            <Field label={form.discountType === 'percent' ? 'Customer discount (%)' : 'Customer discount (USD)'}><Input type="number" min="0" max={form.discountType === 'percent' ? '100' : undefined} step="0.01" value={form.discountValue} onChange={(event) => change({ discountValue: event.target.value })} /></Field>
            <Field label="Discount starts (optional)"><Input type="date" value={form.discountStart} onChange={(event) => change({ discountStart: event.target.value })} /></Field>
            <Field label="Discount ends (optional)"><Input type="date" value={form.discountEnd} onChange={(event) => change({ discountEnd: event.target.value })} /></Field>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Dates use the rental pickup date. Outside the discount dates, the code still records referrals. Discounts cannot reduce the vehicle rental below your minimum charge.</p>
        </div>
        <div><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">High season · no-discount dates</h3><Button type="button" variant="outline" className="rounded-full" onClick={() => change({ discountBlackouts: [...form.discountBlackouts, { startDate: '', endDate: '' }] })}>Add date range</Button></div>
          <p className="mt-2 text-sm text-muted-foreground">Referral tracking and commission continue during these pickup dates.</p>
          {form.discountBlackouts.map((range, index) => <div key={index} className="referral-blackout-row mt-3 grid items-end gap-3"><Field label={`High season ${index + 1} from`}><Input type="date" value={range.startDate} onChange={(event) => change({ discountBlackouts: form.discountBlackouts.map((item, i) => i === index ? { ...item, startDate: event.target.value } : item) })} /></Field><Field label={`High season ${index + 1} to`}><Input type="date" value={range.endDate} onChange={(event) => change({ discountBlackouts: form.discountBlackouts.map((item, i) => i === index ? { ...item, endDate: event.target.value } : item) })} /></Field><Button type="button" variant="outline" onClick={() => change({ discountBlackouts: form.discountBlackouts.filter((_, i) => i !== index) })}>Remove range</Button></div>)}
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-3"><Button type="button" variant="outline" className="rounded-full" disabled={saving} onClick={() => setForm(null)}>Cancel</Button><Button type="button" className="rounded-full" disabled={saving} onClick={savePartner}>{saving ? 'Saving…' : 'Save partner'}</Button></div>
      </div>}
    </Modal>
    <Modal open={Boolean(codeAction)} onClose={() => !codeSaving && setCodeAction(null)} title={codeAction?.enabled ? 'Deactivate referral code?' : 'Reactivate referral code?'}>
      {codeAction && <div className="space-y-5">
        <p>{codeAction.enabled ? <>Stop accepting <strong>{codeAction.code}</strong> for new bookings? Only deactivate a code when you no longer want referrals from this partner.</> : <>Allow customers to use <strong>{codeAction.code}</strong> for new bookings again?</>}</p>
        <p className="text-sm text-muted-foreground">Existing referred bookings and saved commissions remain in your reports. Customer discount settings are kept.</p>
        {codeError && <p role="alert" className="text-sm text-red-700">{codeError}</p>}
        <div className="flex justify-end gap-3"><Button type="button" variant="outline" disabled={codeSaving} onClick={() => setCodeAction(null)}>Cancel</Button><Button type="button" disabled={codeSaving} onClick={changeCodeStatus}>{codeSaving ? 'Saving…' : codeAction.enabled ? 'Deactivate code' : 'Reactivate code'}</Button></div>
      </div>}
    </Modal>
    <Modal open={Boolean(paying)} onClose={() => !payoutBusy && setPaying(null)} title="Mark commission paid?" className="max-w-md">
      {paying && <div className="space-y-5"><p>Record {money(paying.referral.commissionAmount)} as paid to {paying.referral.partnerName} for booking #{paying.id.slice(0, 8).toUpperCase()}?</p><p className="text-sm text-muted-foreground">Use this after settling with the partner. This records the payment; it does not transfer money.</p><div className="flex justify-end gap-3"><Button type="button" variant="outline" disabled={Boolean(payoutBusy)} onClick={() => setPaying(null)}>Cancel</Button><Button type="button" disabled={Boolean(payoutBusy)} onClick={() => updatePayout(paying, 'paid')}>{payoutBusy ? 'Saving…' : 'Mark commission paid'}</Button></div></div>}
    </Modal>
  </div>
}
