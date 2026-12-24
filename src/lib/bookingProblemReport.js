import { localeFromPath } from './i18n.js'

// The customer can fix these on the page (a new price to approve, a code to
// apply), so nobody is told.
const customerCanFix = (code) => code === 'PRICE_CHANGED' || code === 'DISCOUNT_CHANGED' || code.startsWith('PROMO_')

export function shouldReportBookingProblem(problem) {
  return !customerCanFix(String(problem?.code || ''))
}

export function buildBookingProblemReport({ stage, message, code, status, requestId, trip, customer }, view) {
  return {
    stage,
    message: String(message || 'Unknown error').slice(0, 300),
    code: String(code || '').slice(0, 60),
    status: Number(status) || 0,
    requestId: String(requestId || '').slice(0, 60),
    trip,
    // Only after "Send booking request": until then the customer has not
    // given us these details.
    ...(stage === 'send' ? { customer } : {}),
    path: view.location.pathname,
    language: localeFromPath(view.location.pathname),
    screen: `${view.innerWidth}x${view.innerHeight}`,
  }
}

const reported = new Set()

// Tells the team that a request did not go through. A lost connection is the
// most common cause and takes the report down too, so it waits for the
// connection to come back. It must never cause a second failure.
export function reportBookingProblem(problem) {
  try {
    if (!shouldReportBookingProblem(problem)) return
    const key = `${problem.stage}|${problem.code || problem.message}`
    if (reported.has(key)) return
    reported.add(key)
    const body = JSON.stringify(buildBookingProblemReport(problem, window))
    const delays = [5000, 30000, 120000]
    const send = () => fetch('/api/booking-problem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      if (delays.length) window.setTimeout(send, delays.shift())
    })
    send()
  } catch {}
}
