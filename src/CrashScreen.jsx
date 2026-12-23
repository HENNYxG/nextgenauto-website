import React, { useEffect } from 'react'
import { Mail, Phone, RefreshCw } from 'lucide-react'
import WhatsAppIcon from './WhatsAppIcon.jsx'
import { getCrashContact, reportCrash } from './lib/crashReport.js'
import { localeFromPath } from './lib/i18n.js'

// Kept here, not in the i18n dictionary: the translator runs inside the app,
// which is gone when this screen shows.
export const crashCopy = {
  en: {
    title: 'Something went wrong',
    body: 'Sorry, this page stopped working. Reload to try again, or message us and we will help you book your car.',
    reload: 'Reload page',
    whatsapp: 'Chat on WhatsApp',
    message: 'Hi! The website stopped working while I was looking for a rental car. Can you help me?',
    other: 'No WhatsApp? Call or email us:',
  },
  es: {
    title: 'Algo salió mal',
    body: 'Lo sentimos, esta página dejó de funcionar. Recárgala para intentarlo de nuevo o escríbenos y te ayudamos a reservar tu auto.',
    reload: 'Recargar la página',
    whatsapp: 'Chatear por WhatsApp',
    message: '¡Hola! El sitio web dejó de funcionar mientras buscaba un auto de alquiler. ¿Me pueden ayudar?',
    other: '¿No tienes WhatsApp? Llámanos o escríbenos un correo:',
  },
  nl: {
    title: 'Er ging iets mis',
    body: 'Sorry, deze pagina werkt niet meer. Laad de pagina opnieuw of stuur ons een bericht, dan helpen wij u met uw reservering.',
    reload: 'Pagina opnieuw laden',
    whatsapp: 'Chat via WhatsApp',
    message: 'Hallo! De website werkte niet meer terwijl ik een huurauto zocht. Kunt u mij helpen?',
    other: 'Geen WhatsApp? Bel of mail ons:',
  },
}

function CrashScreen() {
  const locale = localeFromPath(window.location.pathname)
  const admin = window.location.pathname.startsWith('/admin')
  const copy = crashCopy[locale] || crashCopy.en
  const { phone, email } = getCrashContact()
  const digits = phone.replace(/\D/g, '')

  // The app that answers the back button is gone, so load that page fresh.
  useEffect(() => {
    const reload = () => window.location.reload()
    window.addEventListener('popstate', reload)
    window.scrollTo(0, 0)
    return () => window.removeEventListener('popstate', reload)
  }, [])

  return (
    <main className="crash-screen" role="alert">
      <div className="crash-screen-card">
        <img src="/assets/next-gen-logo-clean.png" alt="Next Gen Auto" className="crash-screen-logo" />
        <h1>{copy.title}</h1>
        <p>{admin ? 'The dashboard stopped working. Reload to try again.' : copy.body}</p>
        <div className="crash-screen-actions">
          <button type="button" className="crash-screen-button is-reload" onClick={() => window.location.reload()}>
            <RefreshCw aria-hidden="true" />{copy.reload}
          </button>
          {!admin && (
            <a className="crash-screen-button is-whatsapp" href={`https://wa.me/${digits}?text=${encodeURIComponent(copy.message)}`} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon />{copy.whatsapp}
            </a>
          )}
        </div>
        {!admin && (
          <div className="crash-screen-contact">
            <p>{copy.other}</p>
            <a href={`tel:+${digits}`}><Phone aria-hidden="true" />{phone}</a>
            <a href={`mailto:${email}`}><Mail aria-hidden="true" />{email}</a>
          </div>
        )}
      </div>
    </main>
  )
}

// React only supports catching render crashes in a class component.
export default class CrashBoundary extends React.Component {
  state = { crashed: false }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  componentDidCatch(error, info) {
    reportCrash(error, info?.componentStack)
  }

  render() {
    return this.state.crashed ? <CrashScreen /> : this.props.children
  }
}
