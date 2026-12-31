// Cloudflare Turnstile in the browser. Most visitors never see it: the box
// only shows, at the bottom of the screen, when Cloudflare wants a tap.
const siteKey = import.meta.env?.VITE_TURNSTILE_SITE_KEY || ''
const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const giveUpMs = 60000
let loading = null

function loadTurnstile() {
  loading ||= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = scriptUrl
    script.async = true
    script.onload = () => resolve(window.turnstile)
    script.onerror = () => { loading = null; script.remove(); reject(new Error('Turnstile did not load.')) }
    document.head.append(script)
  })
  return loading
}

// The headers a form sends along. Empty while no site key is set, and empty
// when the check fails: the server then decides and words the refusal.
export async function robotCheckHeaders(action, key = siteKey) {
  if (!key) return {}
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483000'
  let turnstile
  let widget
  try {
    turnstile = await loadTurnstile()
    document.body.append(holder)
    const token = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Turnstile timed out.')), giveUpMs)
      const settle = (done) => (value) => { clearTimeout(timer); done(value) }
      widget = turnstile.render(holder, {
        sitekey: key,
        action,
        appearance: 'interaction-only',
        language: document.documentElement.lang || 'auto',
        callback: settle(resolve),
        'error-callback': settle(() => reject(new Error('Turnstile failed.'))),
      })
    })
    return { 'X-Robot-Check': token }
  } catch {
    return {}
  } finally {
    if (widget !== undefined) turnstile?.remove(widget)
    holder.remove()
  }
}
