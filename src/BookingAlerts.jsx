import React, { useEffect, useState } from 'react'

async function request(action, sub) {
  const response = await fetch('/api/admin/alerts/' + action, sub ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub),
  } : {})
  const body = await response.json()
  if (!response.ok) throw new Error(body.error || 'Please try again.')
  return body
}
export default function BookingAlerts() {
  const [setup, setSetup] = useState(null)
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  useEffect(() => {
    if (!supported) return
    let active = true
    async function load() {
      const { publicKey } = await request('config')
      await navigator.serviceWorker.register('/admin/alerts-sw.js')
      const registration = await navigator.serviceWorker.ready
      const sub = await registration.pushManager.getSubscription()
      const status = sub && await request('status', sub)
      if (active) {
        setEnabled(Boolean(status?.enabled))
        setSetup({ registration, publicKey })
      }
    }
    load().catch(err => { if (active) setMessage(err.message) })
    return () => { active = false }
  }, [supported])
  async function act(action) {
    setBusy(true)
    setMessage('')
    try {
      const manager = setup.registration.pushManager
      if (action === 'enable' && await Notification.requestPermission() !== 'granted') {
        throw new Error('Allow notifications for this dashboard in your device settings.')
      }
      let sub = await manager.getSubscription()
      if (action === 'enable') {
        sub ||= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: setup.publicKey })
        await request(action, sub)
        setEnabled(true)
      } else if (action === 'disable') {
        if (sub) {
          await request(action, sub)
          await sub.unsubscribe()
        }
        setEnabled(false)
      } else if (sub) {
        setMessage('Lock your phone now. The test alert will be sent in 10 seconds.')
        await request('test', sub)
        setMessage('Test sent to the notification service. Check this device for the alert.')
      } else {
        setEnabled(false)
        throw new Error('Enable alerts again on this device.')
      }
    } catch (err) { setMessage(err.message) }
    finally { setBusy(false) }
  }
  const sample = new URLSearchParams(window.location.search).get('sampleAlert') === '1'
  return <section className="rounded-2xl border border-border bg-card p-4">
    {sample && <div className="mb-4"><strong>Test booking request</strong><p>Compact car · Nov 25–29<br/>Total US$214.00</p></div>}
    <h2 className="font-bold">Booking alerts</h2>
    <p className="my-2 text-sm text-muted-foreground">{!supported ? 'On iPhone, open this page in Safari, tap Share, choose Add to Home Screen, then open the new icon.' : enabled ? 'Booking alerts are on for this device.' : 'Get an alert on this device when a customer sends a booking request.'}</p>
    {supported && <button disabled={busy || !setup} className="rounded-xl bg-primary px-4 py-2 font-semibold disabled:opacity-50" onClick={() => act(enabled ? 'test' : 'enable')}>{enabled ? 'Send test alert' : 'Enable booking alerts'}</button>}
    {enabled && <button disabled={busy} className="ml-3 underline" onClick={() => act('disable')}>Turn off</button>}
    <p role="status" className="text-sm">{message}</p>
  </section>
}
