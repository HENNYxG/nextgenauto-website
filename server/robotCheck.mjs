// Cloudflare Turnstile. Off until TURNSTILE_MODE is "on" and the secret is
// set; the site key must be in the build (VITE_TURNSTILE_SITE_KEY) by then.

export const ROBOT_CHECK_MESSAGE = 'We could not complete the security check. Please reload the page and try again, or contact us on WhatsApp.'

export async function requireRobotCheck(env, request, action, fetchImpl = (...args) => fetch(...args)) {
  if (env.TURNSTILE_MODE !== 'on' || !env.TURNSTILE_SECRET_KEY) return
  const token = String(request.headers.get('X-Robot-Check') || '')
  const refuse = (reasons) => {
    console.warn(JSON.stringify({ level: 'warn', message: 'robot_check_refused', action, reasons }))
    throw Object.assign(new Error(ROBOT_CHECK_MESSAGE), { statusCode: 403, expose: true, publicCode: 'ROBOT_CHECK' })
  }
  if (!token || token.length > 2048) refuse(['missing'])
  let answer
  try {
    const response = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: request.headers.get('CF-Connecting-IP') || undefined }),
      signal: AbortSignal.timeout(5000),
    })
    answer = await response.json()
  } catch (error) {
    // Cloudflare's check being down must not stop bookings; the limits remain.
    console.error(JSON.stringify({ level: 'error', message: 'robot_check_unavailable', reason: String(error?.message || error).slice(0, 200) }))
    return
  }
  const reasons = Array.isArray(answer?.['error-codes']) ? answer['error-codes'] : []
  if (answer?.success === true) {
    if (answer.action && answer.action !== action) refuse(['wrong-action'])
    return
  }
  if (reasons.some((reason) => ['internal-error', 'missing-input-secret', 'invalid-input-secret'].includes(reason))) {
    console.error(JSON.stringify({ level: 'error', message: 'robot_check_unavailable', reasons }))
    return
  }
  refuse(reasons)
}
