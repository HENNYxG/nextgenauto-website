import React, { useEffect, useState } from 'react'

export default function GoogleReviewsStatus() {
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function load(method = 'GET') {
    setBusy(true)
    try {
      const response = await fetch('/api/admin/google-reviews', { method, credentials: 'same-origin', cache: 'no-store' })
      if (!response.ok) throw new Error()
      const data = await response.json()
      setStatus(data)
      setMessage(data.result ? (data.result.ok ? 'Google review totals updated.' : 'Could not refresh Google reviews. The last valid totals are preserved. Check Google access and connection settings.') : '')
    } catch { setMessage('Unable to check the Google review connection.') }
    finally { setBusy(false) }
  }
  useEffect(() => { void load() }, [])
  return (
    <section className="admin-form-card space-y-3 rounded-3xl border border-border bg-card p-6 sm:p-8" aria-label="Google review updates">
      <h2 className="text-lg font-semibold">Google review updates</h2>
      <p className="text-sm text-muted-foreground">The homepage rating and review count refresh daily from your Google Business Profile. Moving review cards stay unchanged.</p>
      <p className="text-sm">{status ? (status.configured ? 'Google connection configured' : 'Google connection not set up yet') : 'Checking connection…'}</p>
      {status?.summary && <p className="text-sm">Last successful update: {new Date(status.summary.fetchedAt).toLocaleString()} · {status.summary.count.toLocaleString()} reviews · {status.summary.rating.toFixed(1)} stars</p>}
      {status && !status.configured && <p className="text-sm text-muted-foreground">Google must approve API access, then the server’s Google connection can be completed. No paid Places API is used.</p>}
      <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-medium disabled:opacity-50" disabled={busy || !status?.configured} onClick={() => load('POST')}>{busy ? 'Checking…' : 'Refresh from Google'}</button>
      <p role="status" className="text-sm">{message}</p>
    </section>
  )
}
