import React from 'react'
import { MapPin, ArrowUpRight } from 'lucide-react'
import { cancellationPolicySummary, cancellationTerms, customerPolicyText, holidayCancellationFee, isHolidayPickup } from './lib/cancellationPolicy.js'
import { localeFromPath, localizedPath, translateText } from './lib/i18n.js'
import { AIRPORT_SHUTTLE_PICKUP } from './lib/airportFlight.js'

export function AirportMeetingButton({ compact = false }) {
  const locale = localeFromPath(window.location.pathname)
  return <a className={compact ? 'airport-meeting-button airport-meeting-button--compact' : 'airport-meeting-button'} target="_blank" rel="noreferrer" href={`${localizedPath('/faqs', locale)}#pickup-instructions`}><MapPin aria-hidden="true" /><span>Where to meet for airport pickup</span><ArrowUpRight aria-hidden="true" /></a>
}

// The FAQ and Rental Terms text, with the key words in bold (Mina, Dec 15 2026).
// Each piece is translated on its own (see i18n.js).
export function CancellationPolicyDetails() {
  return <div className="space-y-4 text-sm leading-6">
    <p><span>Cancel for free until</span> <strong>7 days before pickup</strong>. <span>After that, or if you book within 7 days of pickup, the fee is</span> <strong>one day’s rental</strong> (<strong>US$150</strong> <span>for pickups December 15 to January 31).</span></p>
    <HolidayCancellationNotice />
  </div>
}

// High season box: last-minute bookings first, since most December bookings
// are made within a week of pickup.
export function HolidayCancellationNotice({ className = '' }) {
  return <div className={'rounded-2xl border-2 border-primary bg-primary/15 p-4 text-sm leading-6 text-foreground ' + className}>
    <p className="text-xs font-bold uppercase tracking-wider">High season: Dec 15 to Jan 31</p>
    <p className="mt-1"><strong>Last-minute bookings</strong> <span>(made within 7 days of pickup) pay a</span> <strong>US$150</strong> <span>fee for any cancellation. Bookings made earlier cancel for free until 7 days before pickup, then the fee is</span> <strong>US$150</strong>.</p>
  </div>
}

export function freeCancellationDeadline({ pickupDate, pickupTime, locale }) {
  const terms = cancellationTerms({ pickupDate, pickupTime: pickupTime || '08:00' })
  if (!terms?.freeCancellationUntil) return ''
  return new Intl.DateTimeFormat({ en: 'en-US', es: 'es-ES', nl: 'nl-NL' }[locale] || 'en-US', { timeZone: 'America/Aruba', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(terms.freeCancellationUntil))
}

export default function BookingInformation({ trip, settings, quote }) {
  const locale = localeFromPath(window.location.pathname)
  const t = value => translateText(value, locale)
  const terms = cancellationTerms({ pickupDate: trip.pickupDate, pickupTime: trip.pickupTime })
  const deadline = terms?.freeCancellationUntil && new Intl.DateTimeFormat({ en: 'en-US', es: 'es-ES', nl: 'nl-NL' }[locale], { timeZone: 'America/Aruba', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(terms.freeCancellationUntil))
  const holiday = isHolidayPickup(trip.pickupDate)
  // High season (Dec 15 - Jan 31): a flat US$150 instead of one day's rental.
  const fee = holiday ? `US$${holidayCancellationFee}` : quote.cancellationCharge && `US$${quote.cancellationCharge.total.toFixed(2)}`
  return <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-label={t('Before you send your request')}>
    <h3 className="text-xl font-bold">Before you send your request</h3>
    <p className="mt-3 text-sm leading-6"><strong>Your reservation is pending review.</strong> We’ll email you within 24 hours after checking availability and your trip details.</p>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl border border-border p-4"><h4 className="font-semibold">Your total</h4><p className="mt-2 text-sm leading-6">Your total includes the services and extras selected above.</p><p className="mt-3 text-2xl font-bold">{`US$${Number(quote.total).toFixed(2)}`}</p></div>
      <div className="rounded-2xl border border-border p-4"><h4 className="font-semibold">Security deposit</h4><p className="mt-2 text-sm leading-6"><strong className="rounded bg-primary/20 px-1">US$350</strong> <span>security deposit, always on a</span> <strong>credit card</strong>.</p><p className="mt-2 text-sm text-muted-foreground">The card must match the name on the reservation.</p></div>
    </div>
    {holiday && <HolidayCancellationNotice className="mt-4" />}
    {/* Shown open (not folded away), so the free-cancellation date is seen. */}
    <div className="booking-cancellation-terms mt-4 border-t border-border pt-4 text-sm">
      <h4 className="font-semibold">{t('Cancellation policy')}</h4>
      {deadline
        ? <p className="mt-2 leading-6">{t('Cancel for free until')} <strong className="booking-policy-deadline">{deadline}</strong> {t('(Aruba time)')}.</p>
        : <p className="mt-2 leading-6"><strong>{t(holiday ? 'This is a last-minute booking in high season. Your pickup is within 7 days, so free cancellation is not available.' : 'Your pickup is within 7 days, so free cancellation is not available.')}</strong></p>}
      {fee && <p className="mt-2 leading-6">
        {t(deadline ? 'After that, the fee is' : 'If you cancel or miss pickup, the fee is')} <strong>{fee}</strong>{deadline ? t(', even if you miss pickup.') : '.'}
      </p>}
    </div>
    {trip.pickupLocation === AIRPORT_SHUTTLE_PICKUP && <div className="mt-5 text-sm font-semibold">
      <AirportMeetingButton />
    </div>}
    <details className="mt-5 border-t border-border pt-4 text-sm"><summary className="cursor-pointer font-semibold">More rental information</summary><p className="mt-3 text-sm"><strong>{`US$${settings.minimumRentalCharge ?? 185}`}</strong> <span>minimum vehicle rental before tax.</span></p><p className="mt-3 whitespace-pre-line leading-6 text-muted-foreground">{customerPolicyText(settings.policies, t(cancellationPolicySummary))}</p></details>
  </section>
}
