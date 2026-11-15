import React from 'react'
import { cancellationPolicySummary, cancellationTerms } from './lib/cancellationPolicy.js'
import { localeFromPath, localizedPath, translateText } from './lib/i18n.js'
import { AIRPORT_SHUTTLE_PICKUP } from './lib/airportFlight.js'

export function CancellationPolicyDetails() {
  return <div className="space-y-4 text-sm leading-6">
    <p><strong>Booked more than 7 days before pickup:</strong> free cancellation at least <strong>72 hours</strong> before pickup.</p>
    <p><strong>Booked more than 72 hours and up to 7 days before pickup:</strong> free cancellation at least <strong>48 hours</strong> before pickup.</p>
    <p><strong>Booked within 72 hours of pickup, or canceling after your deadline:</strong> the charge is <strong>one pickup-day vehicle rate before referral discounts plus applicable tax</strong>.</p>
    <p>If already paid, the remaining amount is refunded.</p>
    <p>All cancellation deadlines use Aruba time.</p>
  </div>
}

export default function BookingInformation({ trip, settings, quote }) {
  const locale = localeFromPath(window.location.pathname)
  const t = value => translateText(value, locale)
  const terms = cancellationTerms({ pickupDate: trip.pickupDate, pickupTime: trip.pickupTime })
  const deadline = terms?.freeCancellationUntil && new Intl.DateTimeFormat({ en: 'en-US', es: 'es-ES', nl: 'nl-NL' }[locale], { timeZone: 'America/Aruba', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(terms.freeCancellationUntil))
  const phone = settings.phone || '+297 7428545'
  const whatsapp = `https://wa.me/${phone.replace(/\D/g, '')}`
  return <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-label={t('Before you send your request')}>
    <h3 className="text-xl font-bold">Before you send your request</h3>
    <p className="mt-3 text-sm leading-6"><strong>Your reservation is pending review.</strong> We’ll email you within 24 hours after checking availability and your trip details.</p>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl border border-border p-4"><h4 className="font-semibold">Your estimate</h4><p className="mt-2 text-sm leading-6">Your estimate includes the services and extras selected above.</p><p className="mt-2 text-sm"><strong className="rounded bg-primary/20 px-1">{`US$${settings.minimumRentalCharge ?? 185}`}</strong> <span>minimum vehicle rental before tax.</span></p></div>
      <div className="rounded-2xl border border-border p-4"><h4 className="font-semibold">Security deposit</h4><p className="mt-2 text-sm leading-6"><strong className="rounded bg-primary/20 px-1">US$350</strong> <span>security deposit, always on a</span> <strong>credit card</strong>.</p><p className="mt-2 text-sm text-muted-foreground">The card must match the name on the reservation.</p></div>
    </div>
    <div className="mt-4 rounded-2xl border border-border p-4">
      <h4 className="font-semibold">Cancellation for this request</h4>
      {deadline ? <><p className="mt-2 text-sm"><strong>Free cancellation until</strong></p><p className="mt-1 text-base font-bold"><mark className="rounded bg-primary/25 px-1">{deadline}</mark> <span className="text-sm">(Aruba time)</span></p><p className="mt-2 text-sm"><span>At least</span> <strong>{terms.cutoffHours} <span>hours before pickup.</span></strong></p></> : <p className="mt-2 text-sm"><strong>Requests made within 72 hours of pickup have a cancellation charge of one pickup-day vehicle rate before referral discounts plus applicable tax.</strong></p>}
      <p className="mt-3 text-sm leading-6">{deadline ? t('After this deadline, the cancellation charge is one pickup-day vehicle rate before referral discounts plus applicable tax.') : t('If already paid, the remaining amount is refunded.')}</p>
      {quote?.cancellationCharge && <p className="mt-3 text-sm"><strong>Cancellation charge if applicable:</strong> <strong>{`US$${quote.cancellationCharge.total.toFixed(2)}`}</strong> <span>including applicable tax.</span></p>}
      <p className="mt-3 text-sm"><span>To cancel or change your request, contact us on WhatsApp at</span> <a className="font-semibold underline underline-offset-4" href={whatsapp} target="_blank" rel="noreferrer">{phone}</a> <span>with your reservation number.</span></p>
    </div>
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
      <a className="underline underline-offset-4" target="_blank" rel="noreferrer" href={`${localizedPath('/rental-terms', locale)}#cancellation`}>View cancellation details</a>
      {trip.pickupLocation === AIRPORT_SHUTTLE_PICKUP && <a className="underline underline-offset-4" target="_blank" rel="noreferrer" href={`${localizedPath('/faqs', locale)}#pickup-instructions`}>Where to meet for airport pickup</a>}
      <a className="underline underline-offset-4" target="_blank" rel="noreferrer" href={localizedPath('/rental-terms', locale)}>Rental information</a>
    </div>
    <details className="mt-5 border-t border-border pt-4 text-sm"><summary className="cursor-pointer font-semibold">More rental information</summary><p className="mt-3 whitespace-pre-line leading-6 text-muted-foreground">{String(settings.policies || '').replace(/Free cancellation up to 48 hours before pickup\./g, cancellationPolicySummary).replace(cancellationPolicySummary, t(cancellationPolicySummary))}</p></details>
  </section>
}
