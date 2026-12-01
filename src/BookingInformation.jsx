import React from 'react'
import WhatsAppIcon from './WhatsAppIcon.jsx'
import { MapPin, ArrowUpRight } from 'lucide-react'
import { cancellationPolicySummary, cancellationTerms, customerPolicyText } from './lib/cancellationPolicy.js'
import { localeFromPath, localizedPath, translateText } from './lib/i18n.js'
import { AIRPORT_SHUTTLE_PICKUP } from './lib/airportFlight.js'

export function AirportMeetingButton() {
  const locale = localeFromPath(window.location.pathname)
  return <a className="airport-meeting-button" target="_blank" rel="noreferrer" href={`${localizedPath('/faqs', locale)}#pickup-instructions`}><MapPin aria-hidden="true" /><span>Where to meet for airport pickup</span><ArrowUpRight aria-hidden="true" /></a>
}

export function CancellationPolicyDetails() {
  return <div className="space-y-4 text-sm leading-6">
    <p>{translateText(cancellationPolicySummary, localeFromPath(window.location.pathname))}</p>
    <p><strong>No-show fee</strong> — <span>If you miss pickup without canceling, we charge one day’s rental.</span></p>
  </div>
}

export default function BookingInformation({ trip, settings, quote, reservationsEmail }) {
  const locale = localeFromPath(window.location.pathname)
  const t = value => translateText(value, locale)
  const terms = cancellationTerms({ pickupDate: trip.pickupDate, pickupTime: trip.pickupTime })
  const deadline = terms?.freeCancellationUntil && new Intl.DateTimeFormat({ en: 'en-US', es: 'es-ES', nl: 'nl-NL' }[locale], { timeZone: 'America/Aruba', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(terms.freeCancellationUntil))
  const fee = quote.cancellationCharge && `US$${quote.cancellationCharge.total.toFixed(2)}`
  const phone = settings.phone || '+297 7428545'
  const whatsapp = `https://wa.me/${phone.replace(/\D/g, '')}`
  return <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-label={t('Before you send your request')}>
    <h3 className="text-xl font-bold">Before you send your request</h3>
    <p className="mt-3 text-sm leading-6"><strong>Your reservation is pending review.</strong> We’ll email you within 24 hours after checking availability and your trip details.</p>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl border border-border p-4"><h4 className="font-semibold">Your total</h4><p className="mt-2 text-sm leading-6">Your total includes the services and extras selected above.</p><p className="mt-3 text-2xl font-bold">{`US$${Number(quote.total).toFixed(2)}`}</p></div>
      <div className="rounded-2xl border border-border p-4"><h4 className="font-semibold">Security deposit</h4><p className="mt-2 text-sm leading-6"><strong className="rounded bg-primary/20 px-1">US$350</strong> <span>security deposit, always on a</span> <strong>credit card</strong>.</p><p className="mt-2 text-sm text-muted-foreground">The card must match the name on the reservation.</p></div>
    </div>
    <details className="mt-4 border-t border-border pt-4 text-sm">
      <summary className="cursor-pointer font-semibold">{t('Cancellation policy')}</summary>
      {deadline && <p className="mt-2 leading-6">{t('Free cancellation until')} <strong>{deadline}</strong> {t('(Aruba time)')}.</p>}
      {fee && <p className="mt-2 leading-6">{t(deadline ? 'After that, the cancellation fee is' : 'If you cancel this booking, the fee is')} <strong>{fee}</strong>.</p>}
      <p className="mt-2 leading-6">{t('If you miss your pickup without canceling, the fee is one day’s rental.')}</p>
    </details>
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold">{t('How to cancel')}</summary>
      <p className="mt-2 leading-6">{t('Contact us on WhatsApp with your reservation number.')}</p>
      <a className="booking-availability-whatsapp" href={whatsapp} target="_blank" rel="noreferrer" title={phone}>
        <WhatsAppIcon className="h-5 w-5" /> {t('Open WhatsApp')}
      </a>
      <p className="mt-3 leading-6">{t('Or email')} <a className="font-semibold underline underline-offset-4" href={`mailto:${reservationsEmail}`}>{reservationsEmail}</a>.</p>
    </details>
    {trip.pickupLocation === AIRPORT_SHUTTLE_PICKUP && <div className="mt-5 text-sm font-semibold">
      <AirportMeetingButton />
    </div>}
    <details className="mt-5 border-t border-border pt-4 text-sm"><summary className="cursor-pointer font-semibold">More rental information</summary><p className="mt-3 text-sm"><strong>{`US$${settings.minimumRentalCharge ?? 185}`}</strong> <span>minimum vehicle rental before tax.</span></p><p className="mt-3 whitespace-pre-line leading-6 text-muted-foreground">{customerPolicyText(settings.policies, t(cancellationPolicySummary))}</p></details>
  </section>
}
