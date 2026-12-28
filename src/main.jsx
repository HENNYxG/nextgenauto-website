import WhatsAppIcon from './WhatsAppIcon.jsx'
import BookingAlerts from './BookingAlerts.jsx'
import { availabilityWhatsappMessage } from './lib/availabilityContact.js'
import BookingInformation, { AirportMeetingButton, CancellationPolicyDetails, freeCancellationDeadline } from './BookingInformation.jsx'
import { accommodationDetails, typedStreetAddress, returnAccommodationErrors } from './lib/accommodationDetails.js'
import { cancellationPolicySummary, isHolidayPickup, isLastMinuteBooking } from './lib/cancellationPolicy.js'
import AccommodationSearch from './AccommodationSearch.jsx'
import { tripUsesPassengerShuttle, OFFICE_RETURN, CRUISE_TERMINAL, pickupLocationOptions, dropoffLocationOptions, hasCruiseTerminal, allowsSameDayReturn, returnLocationFor } from './lib/bookingLocations.js'
import { luggageCountError } from './lib/luggageRequirements.js'
import { cancellationCategories, cancellationTemplateKey, cancellationMessage, defaultCancellationTemplates } from './lib/cancellationTemplates.js'
import { renderBookingCancelledEmail } from './lib/cancellationEmail.js'
import AdminReferrals from './AdminReferrals.jsx'
import AdminAvailability from './AdminAvailability.jsx'
import GoogleReviewsStatus from './GoogleReviewsStatus.jsx'
import { googleReviewPresentation } from './lib/googleReviewPresentation.js'
import { normalizeReferralCode } from './lib/referrals.js'
import { QUOTE_DEBOUNCE_MS, availabilityQuery, cardFeeNotice, carsWithRemoteAvailability, NOMORA_RECORD_STATUS, clearNomoraReceipt, clearPendingBooking, isNomoraBooking, isNomoraRecord, pendingBooking, pendingRemoteQuote, promisesRequestEmail, readNomoraReceipt, remoteQuoteTrip, saveNomoraReceipt, taxLabel, usesNomoraPricing } from './lib/nomoraPricing.js'
import { isDeletedBooking, partitionBookings } from './lib/bookingDeletion.js'
import { AIRPORT_SHUTTLE_PICKUP, FLIGHT_FOLLOWUP_MESSAGE, FLIGHT_NOT_BOOKED_LABEL } from './lib/airportFlight.js'
import { bookingSteps, driverAgeValidationMessage } from './lib/bookingFlow.js'
import { defaultServiceSettings, hotelServiceCharge, normalizeServiceSettings, validateServiceSettingsPatch } from './lib/servicePricing.js'
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Modal from './Modal.jsx'
import CrashBoundary from './CrashScreen.jsx'
import { rememberCrashContact } from './lib/crashReport.js'
import { reportBookingProblem } from './lib/bookingProblemReport.js'
import { readSaved, readSavedForTab, saveInBrowser, saveInTab } from './lib/browserStorage.js'
import { CONNECTION_LOST_MESSAGE, adminLogin, adminLogout, cancelBookingPickupInstructions, changeAdminPassword, createBookingRequest, deleteBookingRequest, restoreBookingRequest, fetchAdminMessages, fetchAdminSession, fetchBookingRequests, fetchRentalQuote, fetchSiteData, fetchVehicleAvailability, validateReferralCode, updateReferralPayout, scheduleBookingPickupInstructions, sendBookingPickupInstructionsNow, sendContactMessage, updateBookingDetails, updateBookingInternalNote, updateBookingRcState, updateBookingRequestStatus, updateSiteData, uploadCarImage } from './lib/bookingApi.js'
import { createAvailabilityPrefetch } from './lib/availabilityPrefetch.js'
import { getAnalyticsClientId, getAttributionSnapshot, notifyAnalyticsConsentChanged, trackEvent, trackPageView } from './lib/analytics.js'
import {
  consentChoiceFromPreferences,
  consentDefaults,
  consentStorageKey,
  effectiveConsentLabel,
  isConsentRequiredCountry,
} from './lib/consent.js'
import { createMetaEventId, getMetaTrackingSnapshot } from './lib/metaPixel.js'
import { carSelectionLabel, getLocaleSuggestion, localeFromPath, localizedPath, shouldShowLocaleSuggestion, stripLocalePath, translatePublicDom, translatePublicMutations, translateText } from './lib/i18n.js'
import { carriedPreferredLanguage, forgetKept, keepForLanguageSwitch, languageNames, takeAfterLanguageSwitch } from './lib/languageCarry.js'
import { isCarAvailable, isCarSoldOut, validateSoldOutRanges } from './lib/availability.js'
import { getAdminBookingStatusPresentation } from './lib/adminBookingPresentation.js'
import { datesForPickupLocation, defaultPickupDate, defaultReturnDate, earliestPickupDate, flightArrivalTimeOptions, hasMinimumPickupLeadTime, isLastMinutePickup, isShortLeadPickup, minimumReturnDate, normalizeRentalDates, pickupInstructionsSendAt, returnTimeFollowsPickup } from './lib/bookingDates.js'
import { afterHoursSelectionCount, isAfterHoursTime, calculateRentalQuote, dailyRateForDate, validateRentalDates } from './lib/rentalPricing.js'
import { buildBookingAddonDetails, buildLuggageTransferDetail, luggageTransferBothWaysPrice, isLuggageTransferAddon, validateLuggageTransferPatch, validateAfterHoursFeePatch, addonPriceLabel, addonQuantity, addonShowsQuantity, buildAddonDetail, isAfterHoursAddon } from './lib/addonPricing.js'
import { applySeo, carIdFromRoute, carPath, carSlugById, fleetCategoryLinks, getCarCollection, getCarHeading, getCarSeoContent, getFleetPageContent, homeHero } from './seo.js'
import { carPricesBySlug } from './lib/liveCarPrices.js'
import { AIRPORT_PAGE_PATH, getAirportPageContent } from './airportPageContent.js'
import { LONG_TERM_PAGE_PATH, getLongTermPageContent } from './longTermPageContent.js'
import { DRIVING_GUIDE_PATH, ROAD_SERVICE_PHONE, getDrivingGuideContent } from './drivingGuideContent.js'
import RoundaboutDiagram from './RoundaboutDiagram.jsx'
import { SPANISH_INSURANCE_LOCALE, SPANISH_INSURANCE_PATH, isSpanishOnlyPath, spanishInsuranceContent } from './spanishInsuranceContent.js'
import { FORENSYS_PHONES, ROADSIDE_HELP_PATH, getRoadsideHelpContent } from './roadsideHelpContent.js'
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  Car,
  ChevronDown,
  Check,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  ClipboardList,
  Clock,
  Cog,
  Compass,
  DoorOpen,
  DollarSign,
  Info as InfoIcon,
  ExternalLink,
  FileText,
  Heart,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  PlaneLanding,
  PlaneTakeoff,
  Phone,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Star,
  Search,
  StickyNote,
  Sun,
  Trash2,
  Umbrella,
  Users,
  Wifi,
  X,
} from 'lucide-react'
import { AsYouType, getCountries, getCountryCallingCode, getExampleNumber, isValidPhoneNumber, parsePhoneNumberFromString } from 'libphonenumber-js'
import examples from 'libphonenumber-js/mobile/examples'
import { heroJpg, heroJpgSrcSet, heroLandscapeMedia, heroLandscapeSizes, heroLandscapeSrcSet, heroPortraitMedia, heroPortraitSizes, heroPortraitSrcSet } from './heroImage.js'

const logo = '/assets/next-gen-logo-clean.webp'
const logoMark = '/assets/next-gen-logo-mark.webp'
const logoWordmark = '/assets/next-gen-logo-wordmark.webp'
const aboutTeam = '/assets/about-team-CZ2Waz1d.jpg'
const aboutTeamWebp = '/assets/about-team-760.webp 760w, /assets/about-team-1280.webp 1280w'
// Widths the team photo band actually renders at: max-w-7xl (80rem) minus the
// responsive page padding. Kept in sync with the preload in
// scripts/generate-static-seo.mjs.
const aboutTeamSizes = '(min-width: 1280px) 1216px, (min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)'
const googleMapsShortUrl = 'https://maps.app.goo.gl/CD1mBsPLgDf1HXNW7'
const googleMapsUrl = 'https://www.google.com/maps/place/Next+Gen+Car+Rental+Aruba/@12.5213419,-69.9998143,1155m/data=!3m2!1e3!4b1!4m6!3m5!1s0x8e85399119ca114f:0x7e62ccbf3ff011c2!8m2!3d12.5213419!4d-69.9998143!16s%2Fg%2F11xdl_h9nb?entry=tts'
const googleMapsEmbedUrl = 'https://www.google.com/maps?q=Next%20Gen%20Car%20Rental%20Aruba%2C%20Hooiberg%2026C%2C%20Santa%20Cruz%2C%20Aruba&output=embed'
const companyEmail = 'reservations@carsnextgen.com'
const companyAddress = 'Hooiberg 26C, Santa Cruz, Aruba'
const companyPhone = '+297 7428545'
const pickupPhone = '+297 5614064'
const reservationsEmail = 'reservations@carsnextgen.com'
const companyHours = 'Mon–Sun · 7:00 AM – 9:00 PM · After hours pickup/drop-off available'
const initialCars = [
  {
    id: 'c1',
    name: 'Compact',
    category: 'Compact',
    image: '/assets/fleet-compact.webp',
    transmission: 'Automatic',
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: 'Kia Picanto, Nissan March or similar',
    pricePerDay: 39,
    description: 'Fuel-efficient and easy to park. A practical island car for couples, solo travelers, and quick Aruba errands.',
    status: 'active',
    featured: true,
    createdAt: '2026-06-28T18:26:13.692Z',
  },
  {
    id: 'c2',
    name: 'Mid-Size',
    category: 'Mid-Size',
    image: '/assets/fleet-mid-size.webp',
    transmission: 'Automatic',
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: 'Hyundai Accent, Kia Rio or similar',
    pricePerDay: 55,
    description: 'A comfortable step up with efficient driving, easy handling, and room for beach bags or day-trip gear.',
    status: 'active',
    featured: true,
    createdAt: '2026-06-28T18:26:13.695Z',
  },
  {
    id: 'c3',
    name: 'Full-Size',
    category: 'Full-Size',
    image: '/assets/fleet-full-size.webp',
    transmission: 'Automatic',
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: 'Hyundai Sonata, Hyundai Elantra or similar',
    pricePerDay: 69,
    description: 'More cabin space for longer drives, shopping stops, and comfortable island cruising with family or friends.',
    status: 'active',
    featured: true,
    createdAt: '2026-06-28T18:26:13.698Z',
  },
  {
    id: 'c4',
    name: 'SUV',
    category: 'SUV',
    image: '/assets/fleet-suv.webp',
    transmission: 'Automatic',
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: 'Mazda CX-5, Kia Sportage or similar',
    pricePerDay: 79,
    description: 'Higher seating, flexible luggage room, and confident comfort for exploring more of the island.',
    status: 'active',
    featured: true,
    createdAt: '2026-06-28T18:26:13.700Z',
  },
  {
    id: 'c5',
    name: 'Mini-Van',
    category: 'Mini-Van',
    image: '/assets/fleet-mini-van.webp',
    transmission: 'Automatic',
    seats: 9,
    doors: 5,
    airCon: true,
    similarModels: 'Kia Carnival or similar',
    pricePerDay: 119,
    description: 'Roomy group transport with easy access, generous seating, and space for luggage or family beach gear.',
    status: 'active',
    featured: true,
    createdAt: '2026-06-28T18:26:13.702Z',
  },
  {
    id: 'c6',
    name: 'Sprinter Van',
    category: 'Sprinter Van',
    image: '/assets/fleet-sprinter-van.webp',
    transmission: 'Automatic',
    seats: 12,
    doors: 5,
    airCon: true,
    similarModels: 'Hyundai H-1 or similar',
    pricePerDay: 149,
    description: 'A 12-seat option for larger groups, wedding parties, and families traveling together around Aruba.',
    status: 'active',
    featured: true,
    createdAt: '2026-06-28T18:26:13.704Z',
  },
]

const initialAddons = [
  { id: 'luggage-transfer', serviceType: 'luggage-transfer', roundTripEnabled: true, roundTripPrice: 35, name: 'Luggage Transfer', description: 'For luggage that will not fit comfortably in your rental car. Select transfer at pickup, at return, or both.', pricePerDay: 20, billingType: 'per-service', quantity: false, icon: 'Package' },
  { id: 'child-seat', name: 'Child Seat', description: 'Forward-facing child seat for young passengers.', pricePerDay: 5, icon: 'Baby' },
  { id: 'additional-driver', name: 'Additional Driver', description: 'Add a second authorized driver at no charge.', pricePerDay: 0, icon: 'Users' },
  { id: 'beach-cooler', name: 'Beach Cooler', description: 'Insulated cooler for beach days.', pricePerDay: 5, icon: 'Snowflake' },
  { id: 'beach-chairs', name: 'Beach Chairs', description: 'Add beach chairs to your rental.', pricePerDay: 5, icon: 'Armchair', quantity: true },
  { id: 'beach-package', name: 'Beach Package', description: '2x Beach Chairs & a cooler, delivered with your rental!', pricePerDay: 10, icon: 'Package' },
]

const initialSettings = {
  ...defaultServiceSettings,
  companyName: 'Next Gen Auto',
  email: companyEmail,
  phone: companyPhone,
  whatsapp: companyPhone,
  pickupPhone,
  address: companyAddress,
  mapsUrl: googleMapsUrl,
  hours: companyHours,
  minimumRentalCharge: 185,
  afterHoursFee: 25,
  chargeTaxForCashPayments: true,
  policies:
    `Minimum age: 21 years. Valid driver's license held for at least 2 years required. Credit card in driver's name for security deposit. Fuel policy: full-to-full. ${cancellationPolicySummary} Late returns charged at hourly rate. Off-road driving is not permitted. All vehicles include Basic Third-Party Liability; optional coverage upgrades are available at pickup.`,
}

const SiteSettingsContext = React.createContext(initialSettings)

function sitePhone(settings = {}) {
  return String(settings.phone || companyPhone).trim()
}

function whatsappHrefFor(settings = {}, message = '') {
  const digits = sitePhone(settings).replace(/\D/g, '')
  const query = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${digits}${query}`
}

function useSiteContact() {
  const settings = React.useContext(SiteSettingsContext)
  const phone = sitePhone(settings)
  return {
    phone,
    whatsappHref: whatsappHrefFor(settings),
    availabilityHref: car => whatsappHrefFor(settings, availabilityWhatsappMessage(car, '', '', localeFromPath(window.location.pathname))),
  }
}

const faqItems = [
  {
    question: 'Is my booking confirmed as soon as I submit it?',
    answer: 'Your request is received right away, then our team reviews vehicle availability and trip details. You will receive the official booking confirmation by email within 24 hours.',
  },
  {
    question: 'Where can I pick up the car?',
    answer: 'You can choose Aruba Airport shuttle service, hotel or Airbnb drop-off, hotel or Airbnb pick-up to our office, or walk in at the Next Gen Rental Office.',
  },
  {
    question: 'What are the standard pickup and return hours?',
    answer: 'Standard pickup and return times are available from 8:00 AM to 5:00 PM. Choose your pickup and return times directly; the configured after-hours fee is automatically included for each time outside that window.',
  },
  {
    question: 'Do I need WhatsApp to book?',
    answer: 'WhatsApp is the fastest way for us to coordinate arrivals, delivery, and quick questions. If you do not have WhatsApp, you can select that option and provide a regular phone number instead.',
  },
  {
    question: 'What do I need at pickup?',
    answer: 'Bring a valid driver license, matching ID or passport, and a payment method for the rental balance and security hold. Any additional driver must be listed on the rental agreement.',
  },
  {
    id: 'card-fee',
    question: 'Is there a fee for paying by card?',
    answer: 'Credit card: 3.5%. Amex: 2% extra. Cash: no fee.',
  },
  {
    id: 'insurance',
    question: 'Is insurance included?',
    answer: 'Basic Third-Party Liability is included with every booking. Optional coverage upgrades may be available at pickup if you want to reduce your responsibility for damage to the rental vehicle.',
  },
  {
    question: 'Can I drive anywhere in Aruba?',
    answer: 'The vehicle must stay on public, paved roads and be used according to Aruban traffic laws. Driving in Arikok National Park, beach driving, sand dunes, off-road driving, racing, towing, and restricted areas are not allowed.',
  },
  {
    id: 'flat-tire',
    question: 'What should I do if I get a flat tire?',
    answer: 'Pull over somewhere safe and contact our 24/7 road service partner with the buttons below. They come to you, day or night, and put on your spare tire. Afterwards, any tire shop on the island can fix the flat for about $10–15. Keep the receipt and bring the repaired tire back with the car.',
  },
  {
    id: 'change-or-cancel',
    question: 'Can I change or cancel my reservation?',
  },
]

const rentalTerms = [
  {
    icon: CalendarCheck,
    title: 'Reservations and confirmation',
    body: 'Online bookings are reservation requests until reviewed by our team. We confirm by email within 24 hours and may offer a similar or upgraded vehicle if the selected class is unavailable.',
  },
  {
    icon: BadgeCheck,
    title: 'Driver requirements',
    body: 'The primary driver must be at least 21 years old, hold a valid driver license, and present matching identification at pickup. Only the renter and additional drivers named on the rental agreement are authorized to drive. If an unnamed driver operates the vehicle, insurance may become invalid and the renter may be responsible for all direct and indirect loss.',
  },
  {
    icon: ClipboardList,
    title: 'Pickup, return, and inspection',
    body: 'Please review the vehicle condition at pickup and report anything before leaving. The vehicle must be returned on the agreed date, time, and location. Late returns, missed appointments, or after-hours handling may create additional charges.',
  },
  {
    icon: Car,
    title: 'Vehicle use',
    body: 'Vehicles may be used only on public, paved roads in Aruba. Driving in Arikok National Park, off-road driving, beach or sand driving, racing, towing, reckless driving, driving under the influence, and use by unauthorized drivers are not permitted.',
  },
  {
    icon: Sparkles,
    title: 'Fuel, cleaning, and smoking',
    body: 'Fuel policy: full-to-full. We provide the vehicle with a full tank; return it with a full tank. Excessive sand, stains, smoke odor, or unusual cleaning needs may be charged after return. Smoking is not permitted inside the vehicle.',
  },
  {
    icon: DollarSign,
    title: 'Tickets, fines, and charges',
    body: 'The renter is responsible for traffic violations, parking tickets, towing, missing keys, missing accessories, damage, extra cleaning, and other charges that occur during the rental period.',
  },
  {
    icon: ShieldCheck,
    title: 'Accidents and incidents',
    body: 'Contact Next Gen Auto immediately after any accident, damage, theft, vandalism, warning light, or irregularity. For any collision, remain at the scene and obtain a police and/or Forensys report where required. Extra insurance or waiver benefits are valid only when the incident is properly reported.',
  },
]

const insuranceTerms = [
  {
    icon: ShieldCheck,
    title: 'Basic Third-Party Liability',
    body: 'Basic Third-Party Liability is included with every rental. It is intended to cover damage or injury caused to third parties, subject to policy limits, Aruban law, and the signed rental agreement. It does not cover damage to the rental vehicle itself.',
  },
  {
    icon: Car,
    title: 'Collision Damage Waiver',
    body: 'Optional Collision Damage Waiver may be available at pickup. If accepted, renter responsibility for damage to the rental vehicle is US $1,500 for cars and US $3,000 for SUVs, vans, jeeps, and specialty vehicles if offered. CDW is not unlimited coverage and is valid only with proper police and/or Forensys reporting.',
  },
  {
    icon: BadgeCheck,
    title: 'Coverage conditions',
    body: 'Insurance and waiver benefits require the vehicle to be used lawfully and according to the rental agreement. Coverage may be void if the vehicle is driven by an unlisted driver, used off-road, driven under the influence, used recklessly, or involved in an incident without proper reporting.',
  },
  {
    icon: X,
    title: 'CDW exclusions',
    body: 'Extra insurance or CDW does not cover single-vehicle accidents, driving under the influence of alcohol or drugs, speeding, hitting rocks or stones, parking-lot damage, off-road driving, beach or sand damage, or third-party damage above policy limits. If extra insurance is not accepted, the renter is responsible for the total amount of loss.',
  },
  {
    icon: DollarSign,
    title: 'Third-party deductible',
    body: 'Basic Third-Party Liability may carry a US $250 deductible. If damage to the rental vehicle occurs in a collision that is not the renter\'s fault, liability depends on the third party\'s insurance. If the third party is uninsured or cannot be held liable, the renter may be responsible for vehicle damage or the selected insurance deductible.',
  },
  {
    icon: ClipboardList,
    title: 'Common uncovered items',
    body: 'Glass, tires, wheels, interior damage, keys, personal belongings, optional accessories, water damage, beach or sand damage, and damage from gross negligence may not be covered by liability insurance or CDW.',
  },
  {
    icon: BadgeCheck,
    title: 'Credit card or travel coverage',
    body: 'Some credit cards or travel policies may cover rental vehicle damage in Aruba, but they often do not replace local Third-Party Liability. Bring written proof if you plan to rely on outside coverage, and expect that damage may be charged first while you seek reimbursement from that provider.',
  },
  {
    icon: FileText,
    title: 'Final rental agreement controls',
    body: 'This page summarizes common rental terms for customer clarity. The signed rental agreement, selected coverage, vehicle class, and pickup documents control the final terms for each reservation.',
  },
]

const privacyPolicySections = [
  {
    title: 'Who we are',
    body: 'Next Gen Vacations and More VBA operates Next Gen Auto, a car rental business in Aruba. This policy explains how we collect, use, store, and protect personal information when you browse the website, contact us, or submit a booking request.',
  },
  {
    title: 'Information you provide',
    body: 'We collect the details you submit through forms, including first name, last name, email, phone or WhatsApp number, driver age, pickup and return details, flight details, selected vehicle class, add-ons, and any message you send us.',
  },
  {
    title: 'How we use your information',
    body: 'We use your information to answer questions, review reservation requests, confirm availability, coordinate pickup and drop-off, provide customer support, prevent fraud or misuse, keep business records, and comply with legal or accounting obligations.',
  },
  {
    title: 'Cookies and local storage',
    body: 'The site uses necessary local storage for booking flow data, admin access, saved preferences, and remembering your cookie consent choice. These are needed for the website to work properly and cannot be disabled through the banner.',
  },
  {
    title: 'Google Analytics',
    body: 'We use Google Analytics with Google Consent Mode to understand visits, page views, device and browser information, approximate location, traffic sources, and booking-flow performance. Where prior consent is required, analytics storage remains denied until you accept; limited cookieless measurement may still be sent. You can opt out through cookie preferences.',
  },
  {
    title: 'Advertising measurement',
    body: 'Advertising measurement and audience features use the marketing preference shown in cookie settings. Where prior consent is required, the Meta Pixel and Conversions API remain disabled until you accept. When permitted, we share website events with Meta for measurement, retargeting, and ad optimization. For a submitted booking request, email or phone may be normalized and SHA-256 hashed on our server for conversion matching; browser and server events use a shared identifier to prevent double-counting. You can withdraw marketing consent at any time.',
  },
  {
    title: 'Legal basis and consent',
    body: 'For visitors covered by GDPR or similar privacy laws, we rely on your consent for analytics and marketing cookies. We may rely on contract necessity, legitimate interests, or legal obligations for reservation handling, customer support, fraud prevention, records, and compliance.',
  },
  {
    title: 'Sharing information',
    body: 'We do not sell your personal information. We may share limited information with service providers that help operate the website, email, analytics, advertising, maps, hosting, booking operations, payment handling, professional advice, or legal compliance.',
  },
  {
    title: 'International transfers',
    body: 'Some service providers may process information outside Aruba or outside your country. When required, we use reasonable safeguards and work with providers that offer appropriate privacy and security commitments.',
  },
  {
    title: 'Retention',
    body: 'We keep personal information only as long as needed for reservations, customer service, legal compliance, accounting, security, and business records. Cookie consent choices are stored locally in your browser until you clear them or change your preference.',
  },
  {
    title: 'Your rights',
    body: 'Depending on where you live, you may request access, correction, deletion, restriction, portability, or objection to certain processing. You may also withdraw consent for analytics and marketing cookies at any time.',
  },
  {
    title: 'Contact',
    body: `For privacy questions or requests, contact us at ${companyEmail}. We may need to verify your identity before completing certain privacy requests.`,
  },
]

const renterValueReasons = [
  {
    rank: 1,
    icon: Navigation,
    title: 'Unlimited mileage',
    desc: 'Explore beaches, restaurants, and scenic stops without watching the odometer.',
  },
  {
    rank: 2,
    icon: DollarSign,
    title: 'No hidden fees',
    desc: 'Clear pricing before you reserve, with add-ons shown up front.',
  },
  {
    rank: 3,
    icon: ShieldCheck,
    title: 'Third-Party Liability included',
    desc: 'Basic Third-Party Liability is included with every booking.',
  },
  {
    rank: 4,
    icon: MapPin,
    title: 'Free pickup options',
    desc: 'Airport shuttle, hotel, Airbnb, and office options for an easier arrival.',
  },
  {
    rank: 5,
    icon: Clock,
    title: '24-hour roadside assistance',
    desc: 'Support is available if something unexpected happens while you are out exploring.',
  },
  {
    rank: 6,
    icon: Heart,
    title: 'Family-owned service',
    desc: 'Local care, fast replies, and a team that treats your trip personally.',
  },
]

const compactRenterValueReasons = renterValueReasons.slice(0, 4)

const categories = ['All', 'Compact', 'Mid-Size', 'Full-Size', 'SUV', 'Mini-Van', 'Sprinter Van']
// The van's category is still saved as "Sprinter Van"; visitors see this name.
const categoryLabel = (category) => category === 'Sprinter Van' ? '12-Passenger Van' : category
const carCategories = ['Compact', 'Mid-Size', 'Full-Size', 'SUV', 'Mini-Van', 'Sprinter Van']
const fleetDataVersion = 'nextgen-fleet-classes-2026-06-29-v1'
const addonsDataVersion = 'nextgen-addons-2026-07-04-v4'
const contactDataVersion = 'nextgen-contact-2026-06-29-v1'
const siteContentDataVersion = 'nextgen-site-content-2026-06-29-v1'
const taxRate = 0.07
const statuses = ['all', 'pending', NOMORA_RECORD_STATUS, 'confirmed', 'active', 'completed', 'rejected', 'cancelled', 'deleted', 'not_in_rc', 'in_rc']
const statusLabels = {
  all: 'All',
  pending: 'Requests',
  // A booking Nomora holds. It is accepted, changed and cancelled there.
  [NOMORA_RECORD_STATUS]: 'In Nomora',
  confirmed: 'Confirmed',
  active: 'Active',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  deleted: 'Deleted',
  not_in_rc: 'Not in RC',
  in_rc: 'In RC',
}

// RC is the external fleet management system. These two views cut across status
// rather than being statuses themselves: a booking that has been confirmed is
// either already entered in RC or still waiting to be.
//
// Scoped to confirmed on purpose. Bookings that predate RC tracking have no
// flag, so widening this to active/completed would bury the actionable queue
// under every historical rental. The button in the modal stays available on
// active and completed bookings so a late entry can still be recorded.
const rcRelevantStatuses = new Set(['confirmed'])
const rcFilters = {
  not_in_rc: (booking) => rcRelevantStatuses.has(booking.status) && !booking.addedToRc,
  in_rc: (booking) => rcRelevantStatuses.has(booking.status) && !!booking.addedToRc,
}

function matchesBookingFilter(booking, filter) {
  if (filter === 'deleted') return isDeletedBooking(booking)
  if (isDeletedBooking(booking)) return false
  if (filter === 'all') return true
  if (rcFilters[filter]) return rcFilters[filter](booking)
  return booking.status === filter
}
const statusBadgeLabels = {
  ...statusLabels,
  pending: 'New',
}
const bookingStepLabels = Object.fromEntries(bookingSteps.map((label, index) => [index + 1, label]))
const rejectionCategories = ['Vehicle unavailable', 'Dates unavailable', 'Driver requirement', 'Duplicate request', 'Other']
const rejectionTemplates = {
  English: {
    'Vehicle unavailable': 'Unfortunately, the selected vehicle is not available for your requested dates. Please contact us and we will be happy to help you choose another option.',
    'Dates unavailable': 'Unfortunately, we cannot accommodate the requested pickup and return dates. Please contact us so we can help find alternative dates.',
    'Driver requirement': 'We are unable to accept this request because the driver requirements for this rental have not been met. Please contact us if you would like to discuss another option.',
    'Duplicate request': 'This request appears to duplicate another reservation request we already received. We have closed this duplicate and will continue with the original request.',
    Other: 'Unfortunately, we are unable to accept this booking request. Please contact us and we will be happy to help with another option.',
  },
  Spanish: {
    'Vehicle unavailable': 'Lamentablemente, el vehículo seleccionado no está disponible para las fechas solicitadas. Contáctenos y con gusto le ayudaremos a elegir otra opción.',
    'Dates unavailable': 'Lamentablemente, no podemos aceptar las fechas de recogida y devolución solicitadas. Contáctenos para ayudarle a encontrar fechas alternativas.',
    'Driver requirement': 'No podemos aceptar esta solicitud porque no se cumplen los requisitos del conductor para este alquiler. Contáctenos si desea analizar otra opción.',
    'Duplicate request': 'Esta solicitud parece duplicar otra solicitud de reserva que ya recibimos. Cerramos este duplicado y continuaremos con la solicitud original.',
    Other: 'Lamentablemente, no podemos aceptar esta solicitud de reserva. Contáctenos y con gusto le ayudaremos con otra opción.',
  },
  Dutch: {
    'Vehicle unavailable': 'Helaas is het geselecteerde voertuig niet beschikbaar voor de gewenste datums. Neem contact met ons op; we helpen u graag een andere optie te kiezen.',
    'Dates unavailable': 'Helaas kunnen we de gewenste ophaal- en inleverdatums niet aanbieden. Neem contact met ons op, zodat we alternatieve datums kunnen zoeken.',
    'Driver requirement': 'We kunnen deze aanvraag niet accepteren omdat niet aan de vereisten voor de bestuurder is voldaan. Neem contact met ons op als u een andere optie wilt bespreken.',
    'Duplicate request': 'Deze aanvraag lijkt een dubbele versie van een boekingsaanvraag die we al hebben ontvangen. We sluiten deze dubbele aanvraag en gaan verder met de oorspronkelijke aanvraag.',
    Other: 'Helaas kunnen we deze boekingsaanvraag niet accepteren. Neem contact met ons op; we helpen u graag met een andere optie.',
  },
}
const rejectionCategoryLabels = {
  English: Object.fromEntries(rejectionCategories.map((category) => [category, category])),
  Spanish: {
    'Vehicle unavailable': 'Vehículo no disponible',
    'Dates unavailable': 'Fechas no disponibles',
    'Driver requirement': 'Requisito del conductor',
    'Duplicate request': 'Solicitud duplicada',
    Other: 'Otro',
  },
  Dutch: {
    'Vehicle unavailable': 'Voertuig niet beschikbaar',
    'Dates unavailable': 'Datums niet beschikbaar',
    'Driver requirement': 'Vereisten bestuurder',
    'Duplicate request': 'Dubbele aanvraag',
    Other: 'Overig',
  },
}
function pricedLocationLabel(value, leg, settings, serviceDate) {
  if (value === OFFICE_RETURN || value === 'Hotel/Airbnb (Pick-Up → Office)' || value === 'Office → Hotel/Airbnb Shuttle') {
    const locale = localeFromPath(window.location.pathname)
    return `${translateText(value, locale)} — ${translateText('Included', locale)}`
  }
  if (value === CRUISE_TERMINAL) {
    const locale = localeFromPath(window.location.pathname)
    return `${translateText(leg === 'pickup' ? 'Cruise terminal car delivery' : 'Cruise terminal car collection', locale)} — ${translateText('Included', locale)}`
  }
  const isDelivery = leg === 'pickup' && value === 'Hotel/Airbnb Drop Off'
  const isCollection = leg === 'return' && value === 'Hotel/Airbnb Pick-up'
  if (!isDelivery && !isCollection) return value
  const locale = localeFromPath(window.location.pathname)
  const fee = hotelServiceCharge(value, leg, settings, serviceDate)
  return `${translateText(isDelivery ? 'Hotel/Airbnb car delivery' : 'Hotel/Airbnb car collection', locale)} — ${fee === 0 ? translateText('Included', locale) : formatCurrency(fee)}`
}

const countryNameFormatter = new Intl.DisplayNames(['en'], { type: 'region' })
const priorityCountries = ['AW', 'US', 'CA', 'NL', 'CO', 'VE', 'GB']
const countryCallingOptions = getCountries()
  .map((country) => {
    // Only format the example for countries actually selected by a renter.
    // Eagerly formatting every country's number adds work to every page load.
    let phoneExample
    const exampleNumber = () => (phoneExample ??= getExampleNumber(country, examples) || null)
    return {
      country,
      name: countryNameFormatter.of(country) || country,
      callingCode: `+${getCountryCallingCode(country)}`,
      get example() { return exampleNumber()?.formatNational() || '' },
      get digits() { return exampleNumber()?.nationalNumber?.length || 10 },
    }
  })
  .sort((a, b) => {
    const aPriority = priorityCountries.indexOf(a.country)
    const bPriority = priorityCountries.indexOf(b.country)
    if (aPriority !== -1 || bPriority !== -1) {
      return (aPriority === -1 ? 999 : aPriority) - (bPriority === -1 ? 999 : bPriority)
    }
    return a.name.localeCompare(b.name)
  })
const bookingCountryOrder = ['US', 'CA', 'AR', 'BR', 'CO']
const bookingCountryOptions = [
  ...bookingCountryOrder.map(country => countryOption(country)),
  ...countryCallingOptions.filter(option => !bookingCountryOrder.includes(option.country)),
]
const rentalTimeOptions = buildTimeOptions(8, 17, 30)
const allDayTimeOptions = buildTimeOptions(0, 23, 30, true)
// Clock order (12 AM → 11:30 PM). Nothing is chosen at first, so the menu opens on 8 AM
// and early-morning times sit right above it instead of at the very bottom.
const bookingTimeOptions = allDayTimeOptions
const flightTimeOptions = flightArrivalTimeOptions
function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => readStorage(key, fallback))
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Browser storage can be full or unavailable. Keep using the current state.
    }
  }, [key, value])
  return [value, setValue]
}

// Keeps a form's answers when the customer switches language (see
// lib/languageCarry.js). `carried` is what the same form held in the previous
// language, or null; useKeepForLanguage stores the current answers.
function useLanguageCarry(name) {
  const [page] = useState(() => ({ locale: localeFromPath(window.location.pathname), path: stripLocalePath(window.location.pathname) }))
  const key = `${page.path}|${name}`
  const [carried] = useState(() => takeAfterLanguageSwitch(key, page.locale))
  // Leaving for another page, rather than another language, drops the copy.
  useEffect(() => () => {
    const { pathname } = window.location
    if (stripLocalePath(pathname) !== page.path || localeFromPath(pathname) === page.locale) forgetKept(key)
  }, [])
  return { carried, locale: page.locale, key }
}

function useKeepForLanguage({ key, locale }, value) {
  useEffect(() => { keepForLanguageSwitch(key, locale, value) })
}

// After a lost connection, asks again as soon as the phone is back online or the
// customer returns to the page, so they don't have to find a retry button.
function useRetryWhenBack(lost, setAttempt) {
  useEffect(() => {
    if (!lost) return undefined
    const retry = () => { if (document.visibilityState === 'visible') setAttempt((count) => count + 1) }
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', retry)
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', retry)
    }
  }, [lost, setAttempt])
}

// Nomora mode: asks /api/quote for the price of `trip`, a short while after the
// last change. The last answer stays on screen while a new one loads, and
// `current` says whether that answer is for the trip as it stands now.
function useRemoteQuote(trip) {
  const key = trip ? JSON.stringify(trip) : ''
  const [state, setState] = useState({ key: '', answer: null, error: '' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!key) return undefined
    const controller = new AbortController()
    setState((current) => current.key === key && current.error ? { ...current, key: '' } : current)
    const timer = window.setTimeout(() => {
      fetchRentalQuote(JSON.parse(key), controller.signal)
        .then((answer) => { if (!controller.signal.aborted) setState({ key, answer, error: '' }) })
        .catch((error) => {
          if (controller.signal.aborted) return
          setState((current) => ({ ...current, key, error: error.message || 'We could not load the price. Please try again.', failure: error }))
        })
    }, QUOTE_DEBOUNCE_MS)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [key, attempt])
  const settled = Boolean(key) && state.key === key
  useRetryWhenBack(settled && state.error === CONNECTION_LOST_MESSAGE, setAttempt)
  return {
    retry: () => setAttempt((count) => count + 1),
    // Takes an answer that came another way: the Worker sends the new quote
    // with its "the price has changed" refusal.
    adopt: (answer) => { if (key && answer?.quote) setState({ key, answer, error: '' }) },
    answer: state.answer,
    error: settled ? state.error : '',
    // The error itself, for the alert to the team: its status and code.
    failure: settled && state.error ? state.failure : null,
    current: settled && !state.error && Boolean(state.answer),
    loading: Boolean(key) && !settled,
  }
}

const failureDetails = (failure) => ({ code: failure?.code, status: failure?.status })

const availabilityPrefetch = createAvailabilityPrefetch(fetchVehicleAvailability)

// Nomora mode: which cars are free, and each car's day rate. `query` holds the
// dates, and the times once the customer has seen the time pickers. An error
// means no car can be offered until a retry succeeds.
function useVehicleAvailability(query) {
  const key = query ? JSON.stringify(query) : ''
  const [state, setState] = useState({ key: '', answer: null, error: '' })
  const [attempt, setAttempt] = useState(0)
  // Only edits are debounced: the first lookup has nothing to wait for.
  const askedBefore = useRef(false)
  useEffect(() => {
    if (!key) return undefined
    const controller = new AbortController()
    setState((current) => current.key === key && current.error ? { ...current, key: '' } : current)
    const timer = window.setTimeout(() => {
      askedBefore.current = true
      const ask = () => fetchVehicleAvailability(JSON.parse(key), controller.signal)
      const started = availabilityPrefetch.take(JSON.parse(key))
      ;(started ? started.catch(ask) : ask())
        .then((answer) => { if (!controller.signal.aborted) setState({ key, answer, error: '' }) })
        .catch((error) => {
          if (controller.signal.aborted) return
          console.warn('Vehicle availability unavailable:', error)
          setState({ key, answer: null, error: error.message || 'We could not check availability. Please try again.', failure: error })
        })
    }, askedBefore.current ? 200 : 0)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [key, attempt])
  const settled = Boolean(key) && state.key === key
  useRetryWhenBack(settled && state.error === CONNECTION_LOST_MESSAGE, setAttempt)
  return {
    answer: settled ? state.answer : null,
    error: settled ? state.error : '',
    // The error itself, for the alert to the team: its status and code.
    failure: settled && state.error ? state.failure : null,
    loading: Boolean(key) && !settled,
    retry: () => setAttempt((count) => count + 1),
  }
}

// The tab's session storage, or null where the browser blocks it.
function browserSessionStorage() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function todayISO() {
  return dateValue(new Date())
}

function addDays(date, days) {
  const next = parseDateValue(date) || new Date(date)
  next.setDate(next.getDate() + days)
  return dateValue(next)
}

function buildTimeOptions(startHour, endHour, minutesStep, includeFullEndHour = false) {
  const options = []
  for (let hour = startHour; hour <= endHour; hour += 1) {
    for (let minute = 0; minute < 60; minute += minutesStep) {
      if (!includeFullEndHour && hour === endHour && minute > 0) continue
      const value = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
      const hour12 = hour % 12 || 12
      const suffix = hour < 12 ? 'AM' : 'PM'
      const label = `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`
      options.push({ value, label })
    }
  }
  return options
}

// A chosen return time that no longer fits a day trip is cleared, never
// swapped for another time the customer did not pick.
function withValidReturnTime(trip) {
  return returnTimeFollowsPickup(trip) ? trip : { ...trip, returnTime: '' }
}

function eligiblePickupTimeOptions(pickupDate, afterHoursPickup, now = new Date()) {
  const options = allDayTimeOptions
  return options.filter((option) => hasMinimumPickupLeadTime(pickupDate, option.value, now))
}

// Contact buttons wherever a customer sees our number, in Mina's order: WhatsApp, call, then email (optional).
function PhoneActions({ phone, whatsappHref, email, source }) {
  return <div className="phone-actions mt-3 flex flex-wrap gap-3">
    <a className="booking-availability-whatsapp" style={{ marginTop: 0 }} href={whatsappHref} target="_blank" rel="noreferrer" onClick={() => trackContactIntent('whatsapp', source)}>
      <WhatsAppIcon aria-hidden="true" className="h-5 w-5" /> <span>Message us on WhatsApp</span>
    </a>
    <a className="contact-reservation-call" href={`tel:+${onlyDigits(phone)}`} onClick={() => trackContactIntent('phone', source)}>
      <Phone aria-hidden="true" className="h-5 w-5" /> <span>Call us</span> <span className="font-normal">{phone}</span>
    </a>
    {email && <a className="contact-reservation-call" href={`mailto:${email}`} onClick={() => trackContactIntent('email', source)}>
      <Mail aria-hidden="true" className="h-5 w-5" /> <span>Email us</span>
    </a>}
  </div>
}

function onlyDigits(value) {
  return value.replace(/\D/g, '')
}

function countryFlag(country) {
  return country.replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)))
}

function countryOption(country) {
  return countryCallingOptions.find((item) => item.country === country) || countryCallingOptions.find((item) => item.country === 'AW') || countryCallingOptions[0]
}

function phoneDigitsFor(country) {
  return countryOption(country)?.digits || 10
}

function phoneExampleFor(country) {
  return countryOption(country)?.example || ''
}

function formatNationalPhone(country, value) {
  const digits = onlyDigits(value)
  if (!digits) return ''
  try {
    const formatted = new AsYouType(country).input(digits)
    return onlyDigits(formatted) === digits ? formatted : digits
  } catch {
    return digits
  }
}

function countryNameFor(country) {
  return countryOption(country)?.name || country
}

function fullPhone(code, number) {
  const digits = onlyDigits(number)
  return digits ? `${code} ${digits}` : ''
}

function fullPhoneForCountry(country, number) {
  return fullPhone(countryOption(country)?.callingCode || '', number)
}

function isValidNationalPhone(value, country) {
  const digits = onlyDigits(value)
  return digits.length > 0 && isValidPhoneNumber(digits, country)
}

function fieldErrorStyle(error) {
  return error ? { borderColor: '#ef4444' } : undefined
}

function estimatedTax(subtotal) {
  return Math.round(Number(subtotal || 0) * taxRate * 100) / 100
}

function totalWithTax(subtotal) {
  return Math.round((Number(subtotal || 0) + estimatedTax(subtotal)) * 100) / 100
}

function formatCurrency(value) {
  const amount = Number(value || 0)
  return `${amount < 0 ? '-' : ''}$${Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

function formatTime(value) {
  return [...allDayTimeOptions, ...flightTimeOptions].find((option) => option.value === value)?.label || value || '-'
}

function formatCompactTime(value) {
  return formatTime(value).replace(':00 ', ' ')
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function dayCount(start, end) {
  const s = (parseDateValue(start) || new Date(start)).getTime()
  const e = (parseDateValue(end) || new Date(end)).getTime()
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0
  return Math.ceil((e - s) / (1000 * 60 * 60 * 24))
}

function overlaps(start, end, otherStart, otherEnd) {
  return (parseDateValue(start) || new Date(start)) < (parseDateValue(otherEnd) || new Date(otherEnd)) &&
    (parseDateValue(otherStart) || new Date(otherStart)) < (parseDateValue(end) || new Date(end))
}

// Dates on the public site follow the page language (10 feb 2027 on /es and
// /nl). The admin lives outside /es and /nl, so it keeps US English dates.
const intlLocales = { en: 'en-US', es: 'es-ES', nl: 'nl-NL' }
function uiDateLocale() {
  return intlLocales[localeFromPath(typeof window === 'undefined' ? '/' : window.location.pathname)] || 'en-US'
}

function formatDate(date) {
  const parsedDate = parseDateValue(date) || (date ? new Date(date) : null)
  return parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toLocaleDateString(uiDateLocale(), { month: 'short', day: 'numeric', year: 'numeric' })
    : '-'
}

function formatCompactDate(date) {
  const parsedDate = parseDateValue(date) || (date ? new Date(date) : null)
  return parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toLocaleDateString(uiDateLocale(), { month: 'short', day: 'numeric' })
    : '-'
}

function formatCompactDateTime(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString(uiDateLocale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '-'
}

function formatDateTime(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString(uiDateLocale(), { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '-'
}

function formatArubaDateTime(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString('en-US', { timeZone: 'America/Aruba', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })
    : '-'
}

function bookingRef(booking) {
  return `#${String(booking?.id || '').slice(0, 8).toUpperCase()}`
}

function bookingDuration(booking) {
  return Math.max(1, dayCount(booking?.pickupDate, booking?.returnDate))
}

function bookingDailyRate(booking, car) {
  const direct = Number(booking?.vehiclePricePerDay || booking?.carPricePerDay || booking?.pricePerDay)
  if (direct > 0) return direct
  const fallback = Number(car?.pricePerDay)
  return fallback > 0 ? fallback : 0
}

function answeredAt(booking) {
  return booking?.acceptedAt || booking?.rejectedAt || booking?.cancelledAt || booking?.completedAt || ''
}

function normalizeSearch(value) {
  return String(value || '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function compactSearch(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function bookingSearchText(booking, car) {
  return normalizeSearch([
    booking?.id,
    bookingRef(booking),
    booking?.customerName,
    booking?.customerEmail,
    booking?.customerPhone,
    booking?.customerWhatsapp,
    booking?.vehicleName,
    car?.name,
    car?.category,
    booking?.pickupDate,
    booking?.pickupTime,
    booking?.returnDate,
    booking?.returnTime,
    booking?.pickupLocation,
    booking?.returnLocation,
    booking?.flightNumber,
    booking?.airline,
    booking?.status,
    booking?.notes,
    booking?.internalNote,
  ].filter(Boolean).join(' '))
}

function parseMessageDate(value) {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const text = String(value).trim()
  if (!text || ['none', 'null', 'undefined', 'n/a', 'na'].includes(text.toLowerCase())) return null
  const parts = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?(Z)?$/)
  const normalized = parts
    ? `${parts[1]}-${parts[2]}-${parts[3]}T${parts[4].padStart(2, '0')}:${parts[5]}:${parts[6] || '00'}${parts[7] || ''}${parts[8] || ''}`
    : text
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatMessageDateTime(value) {
  const date = parseMessageDate(value)
  return date ? date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-'
}

function messageDateValue(value) {
  const date = parseMessageDate(value)
  return date ? dateValue(date) : ''
}

function messageSearchText(message) {
  return normalizeSearch(Object.values(message || {}).filter((value) => value !== null && value !== undefined).join(' '))
}

function messageSearchCompact(message) {
  return compactSearch(Object.values(message || {}).filter((value) => value !== null && value !== undefined).join(' '))
}

function messageMatchesSearch(message, term, compactTerm, digitTerm) {
  if (!term) return true
  if (messageSearchText(message).includes(term)) return true
  if (compactTerm && messageSearchCompact(message).includes(compactTerm)) return true
  if (digitTerm && onlyDigits(Object.values(message || {}).join('')).includes(digitTerm)) return true
  return false
}

function messageSortValue(message, key) {
  if (['deliverySchedule', 'appointmentDateTime', 'lastUpdate', 'sentAt', 'createdAt', 'updatedAt'].includes(key)) {
    return parseMessageDate(message?.[key])?.getTime() || 0
  }
  return normalizeSearch(message?.[key])
}

function messageRowKey(message, index) {
  return `${message?.source || 'message'}-${message?.id || message?.messageID || index}`
}

function messageColumnsForTab(tab) {
  return [
    ...(tab === 'sent' ? [{ key: 'updatedAt', label: 'Updated at', format: formatMessageDateTime }] : []),
    { key: 'deliverySchedule', label: 'Delivery schedule', format: formatMessageDateTime },
    { key: 'appointmentDateTime', label: 'Appointment date/time', format: formatMessageDateTime },
    { key: 'clientName', label: 'Client name' },
    { key: 'rID', label: 'RID' },
    { key: 'messageKey', label: 'Message key' },
    { key: 'clientPhoneNumber', label: 'Client phone' },
    { key: 'locationID', label: 'Location ID' },
    { key: 'status', label: 'Status' },
    { key: 'lastUpdate', label: 'Last update', format: formatMessageDateTime },
    { key: 'messageID', label: 'Message ID' },
    { key: 'preferredLanguage', label: 'Language' },
  ]
}

function defaultMessageColumnPrefs(tab) {
  return { order: messageColumnsForTab(tab).map((column) => column.key), hidden: [] }
}

function normalizeMessageColumnPrefs(prefs, tab) {
  const available = messageColumnsForTab(tab)
  const availableKeys = available.map((column) => column.key)
  const savedOrder = Array.isArray(prefs?.order) ? prefs.order : []
  const order = [
    ...savedOrder.filter((key) => availableKeys.includes(key)),
    ...availableKeys.filter((key) => !savedOrder.includes(key)),
  ]
  let hidden = Array.isArray(prefs?.hidden) ? prefs.hidden.filter((key) => availableKeys.includes(key)) : []
  if (hidden.length >= availableKeys.length) hidden = []
  return { order, hidden }
}

function bookingLifecycleEvents(booking) {
  const events = Array.isArray(booking?.events) ? booking.events : []
  const fallback = [
    booking?.createdAt && { type: 'request_received', at: booking.createdAt },
    booking?.acceptedAt && { type: 'status_confirmed', at: booking.acceptedAt, by: booking.acceptedBy },
    booking?.rejectedAt && { type: 'status_rejected', at: booking.rejectedAt, by: booking.rejectedBy },
    booking?.confirmationEmailSentAt && { type: 'confirmation_email_sent', at: booking.confirmationEmailSentAt },
    booking?.rejectionEmailSentAt && { type: 'rejection_email_sent', at: booking.rejectionEmailSentAt },
  ].filter(Boolean)
  const combined = [...events, ...fallback]
  const seen = new Set()
  return combined
    .filter((event) => event?.at)
    .filter((event) => {
      const key = `${event.type}-${event.at}-${event.by || ''}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => String(a.at).localeCompare(String(b.at)))
}

function lifecycleLabel(type) {
  const labels = {
    request_received: 'Request came in',
    sent_to_nomora: 'Sent to Nomora',
    copied_from_nomora: 'Copied here from Nomora',
    request_received_emails_queued: 'Received emails queued',
    status_confirmed: 'Accepted',
    status_rejected: 'Rejected',
    status_cancelled: 'Cancelled',
    cancellation_email_sent: 'Cancellation email sent',
    cancellation_email_failed: 'Cancellation email failed',
    cancellation_email_preview: 'Cancellation email preview only',
    status_active: 'Marked picked up',
    status_completed: 'Rental completed',
    internal_note_updated: 'Internal note updated',
    booking_deleted: 'Moved to Deleted',
    booking_restored: 'Booking restored',
    referral_commission_approved: 'Referral commission approved',
    referral_commission_unapproved: 'Referral commission approval removed',
    referral_commission_paid: 'Referral commission marked paid',
    added_to_rc: 'Added to RC',
    removed_from_rc: 'Removed from RC',
    confirmation_email_sent: 'Confirmation email sent',
    rejection_email_sent: 'Rejection email sent',
    pickup_instructions_early_sent: 'Early pickup instructions email sent',
    pickup_instructions_queued: 'Pickup instructions email queued',
    pickup_instructions_scheduled: 'Pickup instructions email scheduled',
    pickup_instructions_sent: 'Pickup instructions email sent',
    pickup_instructions_cancelled: 'Pickup instructions email cancelled',
    pickup_instructions_retry_failed: 'Pickup instructions scheduling will retry',
  }
  return labels[type] || String(type || 'Updated').replaceAll('_', ' ')
}

function parseDateValue(value) {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

function dateValue(date) {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addMonths(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

function monthName(date) {
  const label = new Intl.DateTimeFormat(uiDateLocale(), { month: 'long', year: 'numeric' }).format(date)
  return label.charAt(0).toLocaleUpperCase() + label.slice(1)
}

// Sun–Sat headings of the date picker, in the page language.
function weekdayNames() {
  const sunday = new Date(2026, 0, 4)
  return Array.from({ length: 7 }, (_, index) => {
    const label = new Intl.DateTimeFormat(uiDateLocale(), { weekday: 'short' }).format(new Date(sunday.getFullYear(), 0, 4 + index)).replace('.', '')
    return label.charAt(0).toLocaleUpperCase() + label.slice(1)
  })
}

function formatDateValue(value) {
  const date = parseDateValue(value)
  return date ? new Intl.DateTimeFormat(uiDateLocale(), { month: 'short', day: 'numeric', year: 'numeric' }).format(date) : ''
}

function navigate(to, { localeAware = true, replace = false, scroll = true } = {}) {
  const isPublicInternal = String(to).startsWith('/') && !String(to).startsWith('/admin')
  const destination = localeAware && isPublicInternal
    ? localizedPath(to, localeFromPath(window.location.pathname))
    : to
  window.history[replace ? 'replaceState' : 'pushState']({}, '', destination)
  window.dispatchEvent(new PopStateEvent('popstate'))
  if (scroll) window.scrollTo(0, 0)
}

let pageSectionScrollFrame = null

function smoothScrollToPageSection(event, sectionId) {
  event.preventDefault()
  const section = document.getElementById(sectionId)
  if (!section) return
  const nextHash = `#${sectionId}`
  if (window.location.hash !== nextHash) window.history.pushState({}, '', nextHash)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const scrollMargin = Number(window.getComputedStyle(section).scrollMarginTop.replace('px', '')) || 0
  const startY = window.scrollY
  const targetY = Math.max(0, section.getBoundingClientRect().top + startY - scrollMargin)
  if (pageSectionScrollFrame) window.cancelAnimationFrame(pageSectionScrollFrame)
  if (reduceMotion) {
    window.scrollTo(0, targetY)
    return
  }
  const distance = targetY - startY
  const duration = 560
  const startedAt = window.performance.now()
  const animate = (now) => {
    const progress = Math.min(1, (now - startedAt) / duration)
    const eased = progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2
    window.scrollTo(0, startY + distance * eased)
    if (progress < 1) {
      pageSectionScrollFrame = window.requestAnimationFrame(animate)
    } else {
      pageSectionScrollFrame = null
    }
  }
  pageSectionScrollFrame = window.requestAnimationFrame(animate)
}

function useLocation() {
  const [location, setLocation] = useState(() => ({ pathname: window.location.pathname, search: window.location.search }))
  useEffect(() => {
    const onPop = () => setLocation({ pathname: window.location.pathname, search: window.location.search })
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  return location
}

function classNames(...items) {
  return items.filter(Boolean).join(' ')
}

function trackContactIntent(type, placement) {
  trackEvent(`${type}_click`, { placement })
}

function analyticsLabel(value, max = 80) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function Button({ className = '', variant = 'default', size = 'default', disabled, children, ...props }) {
  const variants = {
    default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
    outline: 'border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground',
    ghost: 'hover:bg-accent hover:text-accent-foreground',
    destructive: 'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90',
  }
  const sizes = {
    default: 'h-9 px-4 py-2',
    sm: 'h-8 px-3 text-xs',
    lg: 'h-10 px-8',
    icon: 'h-9 w-9',
  }
  return (
    <button
      className={classNames(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  )
}

function Input({ className = '', ...props }) {
  return (
    <input
      className={classNames(
        'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        className,
      )}
      {...props}
    />
  )
}

function DateInput({ className = '', style, value, onChange, min, max, id, disabled, ...props }) {
  const [open, setOpen] = useState(false)
  const selectedDate = parseDateValue(value)
  const [viewDate, setViewDate] = useState(selectedDate || parseDateValue(min) || new Date())
  const rootRef = useRef(null)
  const popoverRef = useRef(null)
  const [popoverShift, setPopoverShift] = useState(0)
  const firstOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1)
  const startOffset = firstOfMonth.getDay()
  const daysInView = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: open ? startOffset + daysInView : 0 }, (_, index) => (
    index < startOffset ? null : new Date(viewDate.getFullYear(), viewDate.getMonth(), index - startOffset + 1)
  ))

  useEffect(() => {
    if (!open) return undefined
    setViewDate(parseDateValue(value) || parseDateValue(min) || new Date())
    const closeOnOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('touchstart', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutside)
      document.removeEventListener('touchstart', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open, value, min])

  // The calendar is wider than a phone date field. Slide it left just enough
  // to stay inside the screen, so the next-month arrow is never cut off.
  // Measure once per opening, from the field, which does not move. Measuring the
  // calendar again after each slide never settles on phones with a fractional
  // pixel ratio or page zoom, and that endless loop blanks the whole page.
  useLayoutEffect(() => {
    if (!open || !rootRef.current || !popoverRef.current) return
    const margin = 8
    const viewportWidth = document.documentElement.clientWidth
    const left = rootRef.current.getBoundingClientRect().left
    const overflow = left + popoverRef.current.offsetWidth - (viewportWidth - margin)
    setPopoverShift(overflow > 0 ? -Math.ceil(Math.min(overflow, Math.max(0, left - margin))) : 0)
  }, [open])

  function selectDate(nextDate) {
    const nextValue = dateValue(nextDate)
    onChange?.({ target: { value: nextValue } })
    setOpen(false)
  }

  function isDisabled(nextValue) {
    return (min && nextValue < min) || (max && nextValue > max)
  }

  return (
    <div ref={rootRef} className="date-picker-root">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={classNames('date-picker-trigger', className)}
        style={style}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        {...props}
      >
        <CalendarDays className="h-4 w-4 text-muted-foreground" />
        <span>{selectedDate ? formatDateValue(value) : 'Select date'}</span>
      </button>
      {open && (
        <div ref={popoverRef} className="date-picker-popover" role="dialog" aria-label="Choose date" style={popoverShift ? { left: `${popoverShift}px` } : undefined}>
          <div className="date-picker-header">
            <button type="button" aria-label="Previous month" onClick={() => setViewDate((current) => addMonths(current, -1))}>
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>{monthName(viewDate)}</div>
            <button type="button" aria-label="Next month" onClick={() => setViewDate((current) => addMonths(current, 1))}>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="date-picker-weekdays">
            {weekdayNames().map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="date-picker-grid">
            {cells.map((cell, index) => {
              if (!cell) return <span key={`blank-${index}`} />
              const nextValue = dateValue(cell)
              const selected = nextValue === value
              const today = nextValue === todayISO()
              return (
                <button
                  key={nextValue}
                  type="button"
                  disabled={isDisabled(nextValue)}
                  className={classNames(selected && 'is-selected', today && 'is-today')}
                  onClick={() => selectDate(cell)}
                >
                  {cell.getDate()}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function Textarea({ className = '', ...props }) {
  return (
    <textarea
      className={classNames(
        'flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        className,
      )}
      {...props}
    />
  )
}

function Label({ className = '', ...props }) {
  return <label className={classNames('text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70', className)} {...props} />
}

function Select({ className = '', children, icon: Icon, style, value, onChange, disabled, id, scrollToValue = '', ...props }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const options = useMemo(() => React.Children.toArray(children)
    .filter((child) => React.isValidElement(child) && child.type === 'option')
    .map((child) => ({
      value: child.props.value ?? String(child.props.children ?? ''),
      label: child.props.children,
      disabled: child.props.disabled,
      // A hidden option is a placeholder ("Please select"): it labels the
      // button while nothing is chosen but is not offered in the list.
      hidden: Boolean(child.props.hidden),
    })), [children])
  const selected = options.find((option) => option.value === value) || options[0]
  const placeholderShown = Boolean(selected?.hidden)
  const popoverRef = useRef(null)

  // Open the list on the chosen option (e.g. 8:00 AM), with two earlier options
  // peeking above it so people can see they can scroll up for earlier times.
  useLayoutEffect(() => {
    const list = popoverRef.current
    const current = list?.querySelector('[aria-selected="true"]') || (scrollToValue && list?.querySelector(`[data-value="${scrollToValue}"]`))
    if (!list || !current) return
    list.scrollTop = Math.max(0, current.offsetTop - current.offsetHeight * 2)
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('touchstart', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutside)
      document.removeEventListener('touchstart', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  function selectOption(option) {
    if (option.disabled) return
    onChange?.({ target: { value: option.value } })
    setOpen(false)
  }

  return (
    <div ref={rootRef} className="select-shell">
      {Icon && <Icon className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={classNames('select-trigger', className)}
        style={{ paddingLeft: Icon ? '2.65rem' : '1rem', ...style }}
        onClick={() => {
          if (!disabled) setOpen((current) => !current)
        }}
        {...props}
      >
        <span className={classNames('select-trigger-label', placeholderShown && 'is-placeholder')}>{selected?.label ?? 'Select'}</span>
      </button>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      {open && (
        <div ref={popoverRef} className="select-popover" role="listbox" aria-labelledby={id}>
          {options.filter((option) => !option.hidden).map((option) => {
            const active = option.value === value
            return (
              <button
                key={`${option.value}-${option.label}`}
                type="button"
                data-value={option.value}
                role="option"
                aria-selected={active}
                disabled={option.disabled}
                className={classNames('select-option', active && 'is-selected')}
                onClick={() => selectOption(option)}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CountryCodePicker({ value, onChange, disabled, error, options = countryCallingOptions, label = 'Country code' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = value ? countryOption(value) : null
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter((option) => (
      option.name.toLowerCase().includes(term) ||
      option.country.toLowerCase().includes(term) ||
      option.callingCode.includes(term.replace(/\s/g, ''))
    ))
  }, [query, options])

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      style={{ width: 210 }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setOpen((current) => !current)
            setQuery('')
          }
        }}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-input bg-background px-3 py-2 text-left text-sm shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        style={error ? { borderColor: '#ef4444' } : undefined}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected && <span style={{ fontSize: 18 }}>{countryFlag(selected.country)}</span>}
          <span className="truncate font-medium">{selected?.callingCode || 'Select country'}</span>
        </span>
        <span className="text-muted-foreground">⌄</span>
      </button>
      {open && (
        <div className="absolute left-0 z-50 mt-2 w-full overflow-hidden rounded-2xl border border-border bg-card shadow-xl" style={{ width: 330, maxWidth: 'calc(100vw - 4.5rem)' }}>
          <div className="border-b border-border p-3">
            <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search country or code"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className="overflow-auto p-2" style={{ maxHeight: 290 }}>
            {filtered.map((option) => (
              <button
                key={option.country}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(option.country)
                  setOpen(false)
                  setQuery('')
                }}
                className={classNames(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-accent',
                  selected?.country === option.country && 'bg-accent',
                )}
              >
                <span style={{ fontSize: 18 }}>{countryFlag(option.country)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{option.name}</span>
                  <span className="block text-xs text-muted-foreground">{option.country}</span>
                </span>
                <span className="font-semibold">{option.callingCode}</span>
              </button>
            ))}
            {filtered.length === 0 && <div className="px-3 py-6 text-center text-sm text-muted-foreground">No countries found.</div>}
          </div>
        </div>
      )}
    </div>
  )
}


function App() {
  const location = useLocation()
  const [cars, setCars] = useState(initialCars)
  const [addons, setAddons] = useState(initialAddons)
  const [bookings, setBookings] = useStoredState('nga.bookings', [])
  const bookingViews = useMemo(() => partitionBookings(bookings), [bookings])
  const [blocks, setBlocks] = useState([])
  const [partners, setPartners] = useState([])
  const [settings, setSettings] = useState(initialSettings)
  // "nomora" when the rental system prices and stores bookings; the Worker says so.
  const [pricingSource, setPricingSource] = useState('')
  // Nomora mode: the receipt of the request just sent, in memory only.
  const [nomoraReceipt, setNomoraReceipt] = useState(null)
  const [templates, setTemplates] = useState(Object.fromEntries(['English', 'Spanish', 'Dutch'].map(language => [language, { ...rejectionTemplates[language], ...defaultCancellationTemplates[language] }])))
  const [session, setSession] = useStoredState('nga.session', null)
  const sessionCheck = useRef(null)
  const signingOut = useRef(false)
  const [toasts, setToasts] = useState([])
  const [successNotice, setSuccessNotice] = useState(null)
  const [siteDataLoaded, setSiteDataLoaded] = useState(false)
  const [bookingsLoaded, setBookingsLoaded] = useState(false)
  const isAdmin = location.pathname.startsWith('/admin')

  // The admin refetches every 15 seconds. Rebuilding these objects each time
  // handed every consumer a brand-new identity even when nothing had changed,
  // which re-fired the effects that sync admin forms from props — wiping
  // whatever was being typed. Only replace state when the content differs.
  function replaceIfChanged(setState, next) {
    setState((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next))
  }

  function applyRemoteSiteData(siteData) {
    if (!siteData) return
    setPricingSource(usesNomoraPricing(siteData.pricingSource) ? siteData.pricingSource : '')
    if (Array.isArray(siteData.cars)) replaceIfChanged(setCars, siteData.cars)
    if (Array.isArray(siteData.addons)) replaceIfChanged(setAddons, siteData.addons)
    if (Array.isArray(siteData.blocks)) replaceIfChanged(setBlocks, siteData.blocks)
    if (Array.isArray(siteData.partners)) replaceIfChanged(setPartners, siteData.partners)
    if (siteData.settings) replaceIfChanged(setSettings, { ...initialSettings, ...siteData.settings })
    if (siteData.settings) rememberCrashContact(siteData.settings)
    if (siteData.templates) replaceIfChanged(setTemplates, {
      English: { ...rejectionTemplates.English, ...defaultCancellationTemplates.English, ...(siteData.templates.English || {}) },
      Spanish: { ...rejectionTemplates.Spanish, ...defaultCancellationTemplates.Spanish, ...(siteData.templates.Spanish || {}) },
      Dutch: { ...rejectionTemplates.Dutch, ...defaultCancellationTemplates.Dutch, ...(siteData.templates.Dutch || {}) },
    })
  }

  useEffect(() => {
    let cancelled = false
    fetchSiteData()
      .then((siteData) => {
        if (cancelled) return
        applyRemoteSiteData(siteData)
        setSiteDataLoaded(true)
      })
      .catch((error) => {
        console.warn('Site data backend unavailable:', error)
        if (!cancelled) setSiteDataLoaded(false)
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin, session])

  // Search engines get the daily prices customers see, once they are loaded;
  // until then car offers carry no price rather than the build-time numbers.
  const seoCarPrices = useMemo(() => (siteDataLoaded ? carPricesBySlug(cars, carSlugById) : null), [siteDataLoaded, cars])
  const seoCarPricesKey = JSON.stringify(seoCarPrices)
  useEffect(() => {
    applySeo(location.pathname, settings, seoCarPrices)
  }, [location.pathname, location.search, settings.phone, seoCarPricesKey])

  const lastMeasuredPage = useRef(null)
  useEffect(() => {
    if (isAdmin) {
      lastMeasuredPage.current = null
      return
    }
    const page = location.pathname + location.search
    if (lastMeasuredPage.current === page) return
    lastMeasuredPage.current = page
    trackPageView(location.pathname, location.search)
  }, [isAdmin, location.pathname, location.search])

  useEffect(() => {
    if (!isAdmin) return undefined
    async function refreshSession() {
      if (sessionCheck.current || signingOut.current) return
      const controller = new AbortController()
      sessionCheck.current = controller
      try {
        const remoteSession = await fetchAdminSession(controller.signal)
        if (!controller.signal.aborted) {
          setSession((current) => current?.email === remoteSession?.email ? current : remoteSession)
        }
      } catch (error) {
        if (!controller.signal.aborted) console.warn('Admin session check failed:', error)
      } finally {
        if (sessionCheck.current === controller) sessionCheck.current = null
      }
    }
    refreshSession()
    window.addEventListener('focus', refreshSession)
    const interval = window.setInterval(refreshSession, 60 * 60 * 1000)
    return () => {
      sessionCheck.current?.abort()
      sessionCheck.current = null
      window.removeEventListener('focus', refreshSession)
      window.clearInterval(interval)
    }
  }, [isAdmin, setSession])

  function setAdminSession(nextSession) {
    sessionCheck.current?.abort()
    setSession(nextSession)
  }

  async function signOutAdmin() {
    signingOut.current = true
    sessionCheck.current?.abort()
    try {
      await adminLogout()
      setAdminSession(null)
    } finally {
      signingOut.current = false
    }
  }

  useEffect(() => {
    let cancelled = false
    if (isAdmin && !session) {
      setBookings([])
      setBookingsLoaded(false)
      return undefined
    }
    fetchBookingRequests()
      .then((remoteBookings) => {
        if (cancelled) return
        setBookings(remoteBookings)
        setBookingsLoaded(true)
      })
      .catch((error) => {
        console.warn('Booking backend unavailable:', error)
        if (!cancelled) setBookingsLoaded(false)
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin, session, setBookings])

  // A corner chip is too easy to miss for a change that was just committed, so
  // meaningful admin mutations get a centred confirmation that plays a check
  // animation and clears itself. Errors stay as toasts — they need to sit still
  // and be readable, not congratulate anyone.
  function confirmAction(message) {
    const locale = localeFromPath(window.location.pathname)
    setSuccessNotice({ id: Date.now(), message: translateText(message, locale) })
  }

  function toast(message, type = 'success') {
    const id = crypto.randomUUID()
    setToasts((items) => [...items, { id, message: translateText(message, localeFromPath(window.location.pathname)), type }])
    // Errors explain what to do next, so they stay long enough to be read.
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), type === 'error' ? 6000 : 2800)
  }

  async function saveBookingRequest(booking, tracking = null) {
    const saved = await createBookingRequest(booking, tracking)
    // A Nomora booking lives in Nomora. It is not added to the stored list,
    // which is kept in the browser's persistent storage; the receipt is held
    // in memory for the confirmation page. The answer itself says which kind
    // it is, so a tab that loaded before the switch decides correctly too.
    if (isNomoraBooking(saved)) setNomoraReceipt(saved)
    else setBookings((items) => [saved, ...items.filter((item) => item.id !== saved.id)])
    return saved
  }

  async function updateBookingStatus(id, payload) {
    const saved = await updateBookingRequestStatus(id, payload)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function saveBookingNote(id, internalNote) {
    const saved = await updateBookingInternalNote(id, internalNote)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function saveBookingRcState(id, addedToRc) {
    const saved = await updateBookingRcState(id, addedToRc)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function saveBookingDetails(id, payload) {
    const saved = await updateBookingDetails(id, payload)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function sendPickupInstructionsNow(id) {
    const saved = await sendBookingPickupInstructionsNow(id, session?.email)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function schedulePickupInstructions(id) {
    const saved = await scheduleBookingPickupInstructions(id, session?.email)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function cancelPickupInstructions(id) {
    const saved = await cancelBookingPickupInstructions(id, session?.email)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function deleteBooking(id) {
    const deleted = await deleteBookingRequest(id)
    setBookings((items) => items.map((item) => item.id === id ? deleted : item))
    return deleted
  }

  async function restoreBooking(id) {
    const restored = await restoreBookingRequest(id, session?.email)
    setBookings((items) => items.map((item) => item.id === id ? restored : item))
    return restored
  }

  async function saveReferralPayout(id, payoutStatus) {
    const saved = await updateReferralPayout(id, payoutStatus)
    setBookings((items) => items.map((item) => item.id === id ? saved : item))
    return saved
  }

  async function saveSiteData(patch) {
    const saved = await updateSiteData(patch)
    applyRemoteSiteData(saved)
    return saved
  }

  async function refreshAdminData() {
    if (!isAdmin || !session || location.pathname === '/admin/messages') return
    const [remoteSiteData, remoteBookings] = await Promise.all([fetchSiteData(), fetchBookingRequests()])
    applyRemoteSiteData(remoteSiteData)
    setBookings(remoteBookings)
    setSiteDataLoaded(true)
    setBookingsLoaded(true)
  }

  useEffect(() => {
    if (!isAdmin || !session || location.pathname === '/admin/messages') return undefined
    let cancelled = false
    const refresh = () => {
      if (cancelled) return
      refreshAdminData().catch((error) => console.warn('Admin live refresh unavailable:', error))
    }
    refresh()
    const interval = window.setInterval(refresh, 15000)
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [isAdmin, session, location.pathname])

  const data = { pricingSource, nomoraReceipt, forgetNomoraReceipt: () => setNomoraReceipt(null), partners, saveReferralPayout, cars, setCars, addons, setAddons, bookings: bookingViews.bookings, deletedBookings: bookingViews.deletedBookings, setBookings, blocks, setBlocks, settings, setSettings, templates, setTemplates, session, setSession: setAdminSession, signOutAdmin, toast, confirmAction, saveBookingRequest, updateBookingStatus, saveBookingNote, saveBookingDetails, saveBookingRcState, schedulePickupInstructions, sendPickupInstructionsNow, cancelPickupInstructions, deleteBooking, restoreBooking, saveSiteData, refreshAdminData, siteDataLoaded, bookingsLoaded }

  return (
    <>
      {isAdmin ? <AdminApp location={location} data={data} /> : <PublicShell location={location} data={data} />}
      {!isAdmin && <CookieConsent locale={localeFromPath(location.pathname)} />}
      <section aria-label={translateText('Notifications alt+T', localeFromPath(window.location.pathname))} tabIndex="-1" aria-live="polite" aria-relevant="additions text" aria-atomic="false" />
      <div className={classNames('fixed right-4 top-4 z-[60] space-y-2', !isAdmin && 'site-toasts')}>
        {toasts.map((toast) => (
          <div key={toast.id} className={classNames('rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-xl', toast.type === 'error' && 'border-red-200 text-red-900')}>
            {toast.message}
          </div>
        ))}
      </div>
      <SuccessNotice notice={successNotice} onDone={() => setSuccessNotice(null)} />
    </>
  )
}

// Sits above modals so it reads as the result of the action just taken. It
// dismisses itself and never blocks the pointer, so it confirms without
// becoming another thing to close.
function SuccessNotice({ notice, onDone }) {
  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(onDone, 1900)
    return () => window.clearTimeout(timer)
  }, [notice?.id])

  if (!notice) return null
  return (
    <div className="success-notice" role="status" aria-live="polite">
      <div className="success-notice-card" key={notice.id}>
        <svg className="success-notice-mark" viewBox="0 0 52 52" aria-hidden="true">
          <circle className="success-notice-ring" cx="26" cy="26" r="23" fill="none" />
          <path className="success-notice-tick" fill="none" d="M15 27.5 L22.5 35 L37.5 19" />
        </svg>
        <p className="success-notice-message">{notice.message}</p>
      </div>
    </div>
  )
}

function PublicShell({ location, data }) {
  const shellRef = useRef(null)
  const locale = localeFromPath(location.pathname)
  const [languageSuggestion, setLanguageSuggestion] = useState(null)

  useLayoutEffect(() => {
    const root = shellRef.current
    if (!root || !['es', 'nl'].includes(locale)) return undefined
    const observerOptions = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'placeholder', 'title', 'alt'] }
    const observer = new MutationObserver((mutations) => {
      observer.disconnect()
      translatePublicMutations(root, mutations, locale)
      observer.observe(root, observerOptions)
    })
    translatePublicDom(root, locale)
    observer.observe(root, observerOptions)
    return () => observer.disconnect()
  }, [locale, location.pathname])

  useEffect(() => {
    if (locale !== 'en') return undefined
    if (readSaved('nga.languageChoice')) return undefined
    if (readSavedForTab('nga.geoLanguageChecked')) return undefined
    saveInTab('nga.geoLanguageChecked', 'true')
    let cancelled = false
    fetch('/api/locale')
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (cancelled) return
        const suggestion = getLocaleSuggestion(
          location.pathname,
          location.search,
          result?.suggestedLanguage,
          result?.country,
        )
        if (!suggestion) return
        setLanguageSuggestion(suggestion)
        trackEvent('language_suggestion_shown', {
          language: suggestion.language,
          country: suggestion.country || '',
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [locale, location.pathname, location.search])

  useEffect(() => {
    if (locale !== 'en' || readSaved('nga.languageChoice')) {
      setLanguageSuggestion(null)
    }
  }, [locale])

  return (
    <SiteSettingsContext.Provider value={data.settings}>
    <div key={locale} ref={shellRef} className="public-locale-shell flex min-h-screen flex-col">
      <Header pathname={location.pathname} />
      {shouldShowLocaleSuggestion(location.pathname, languageSuggestion) && (
        <aside className="border-b border-border bg-secondary/70 px-4 py-2" aria-live="polite">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center text-sm sm:justify-end sm:text-left">
            <span className="font-medium">
              {languageSuggestion.language === 'es'
                ? '¿Prefieres ver este sitio en español?'
                : 'Wilt u deze website in het Nederlands bekijken?'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background"
                onClick={() => {
                  saveInBrowser('nga.languageChoice', languageSuggestion.language)
                  setLanguageSuggestion(null)
                  trackEvent('language_suggestion_accepted', {
                    language: languageSuggestion.language,
                    country: languageSuggestion.country || '',
                  })
                  navigate(languageSuggestion.destination, { localeAware: false })
                }}
              >
                {languageSuggestion.language === 'es' ? 'Ver en español' : 'Bekijk in het Nederlands'}
              </button>
              <button
                type="button"
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold"
                onClick={() => {
                  trackEvent('language_suggestion_dismissed', {
                    language: languageSuggestion.language,
                    country: languageSuggestion.country || '',
                  })
                  setLanguageSuggestion(null)
                }}
              >
                {languageSuggestion.language === 'es' ? 'Continue in English' : 'Continue in English'}
              </button>
            </div>
          </div>
        </aside>
      )}
      <main className="flex-1">
        <PublicRoutes location={location} data={data} />
      </main>
      <Footer settings={data.settings} />
      <WhatsAppWidget />
    </div>
    </SiteSettingsContext.Provider>
  )
}

function CookieConsent({ locale = 'en' }) {
  const [choice, setChoice] = useState(() => readSaved(consentStorageKey))
  const [managing, setManaging] = useState(false)
  const country = document.querySelector('meta[name="nga-country"]')?.content || ''
  const consentRequired = isConsentRequiredCountry(country)
  const initialGranted = consentDefaults({ country, choice }).analytics_storage === 'granted'
  const [analytics, setAnalytics] = useState(initialGranted)
  const [marketing, setMarketing] = useState(initialGranted)
  const t = (value) => translateText(value, locale)

  useEffect(() => {
    document.body.classList.toggle('cookie-notice-visible', !choice)
    return () => document.body.classList.remove('cookie-notice-visible')
  }, [choice])

  if (choice) return null

  function save(nextChoice) {
    saveInBrowser(consentStorageKey, nextChoice)
    saveInBrowser('nga.cookieConsent.updatedAt', new Date().toISOString())
    setChoice(nextChoice)
    notifyAnalyticsConsentChanged()
  }

  return (
    <aside className="cookie-notice fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border border-border bg-card p-3 shadow-2xl sm:px-4" aria-label={t('Cookie preferences')}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-5 text-muted-foreground">
            {consentRequired
              ? locale === 'es'
                ? 'Usamos cookies necesarias. Selecciona Aceptar para permitir cookies de analítica y marketing, o Administrar para cambiar tus preferencias.'
                : locale === 'nl'
                  ? 'We gebruiken noodzakelijke cookies. Kies Oké om analytische en marketingcookies toe te staan, of Beheren om uw voorkeuren te wijzigen.'
                  : 'We use necessary cookies. Choose OK to allow analytics and marketing cookies, or Manage to change your preferences.'
              : locale === 'es'
                ? 'Al usar este sitio aceptas las cookies necesarias, de analítica y marketing. Selecciona Administrar para desactivarlas.'
                : locale === 'nl'
                  ? 'Door deze site te gebruiken accepteert u noodzakelijke, analytische en marketingcookies. Kies Beheren om u af te melden.'
                  : 'By using this site, you accept necessary, analytics, and marketing cookies. Choose Manage to opt out.'}
            {' '}<Link to="/privacy-policy" className="font-semibold text-foreground underline underline-offset-2">{t('Privacy Policy')}</Link>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => setManaging((value) => !value)}>{t('Manage')}</Button>
          <Button type="button" size="sm" className="rounded-full" onClick={() => save('accepted')}>{t('OK')}</Button>
          <button type="button" className="rounded-full p-2 text-muted-foreground hover:bg-secondary" aria-label={t('Dismiss')} onClick={() => save(consentRequired ? 'rejected' : 'accepted')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {managing && (
        <div className="cookie-preferences-panel mt-3 border-t border-border pt-3 text-xs">
          <label className="cookie-preference-item rounded-xl bg-secondary/60 px-3 py-2">
            <input type="checkbox" checked disabled className="h-4 w-4 accent-primary" />
            <span>{t('Necessary cookies')} <small className="block text-muted-foreground">{t('Always active')}</small></span>
          </label>
          <label className="cookie-preference-item rounded-xl bg-secondary/60 px-3 py-2">
            <input type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} className="h-4 w-4 accent-primary" />
            <span>{t('Analytics cookies')}</span>
          </label>
          <label className="cookie-preference-item rounded-xl bg-secondary/60 px-3 py-2">
            <input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} className="h-4 w-4 accent-primary" />
            <span>{t('Marketing cookies')}</span>
          </label>
          <div className="cookie-preferences-actions">
            <Button
              type="button"
              size="sm"
              className="rounded-full"
              onClick={() => save(consentChoiceFromPreferences({ analytics, marketing }))}
            >
              {t('Save preferences')}
            </Button>
          </div>
        </div>
      )}
    </aside>
  )
}

function Link({ to, className = '', children, onClick, ...props }) {
  const isPublicInternal = String(to).startsWith('/') && !String(to).startsWith('/admin')
  const resolvedTo = isPublicInternal ? localizedPath(to, localeFromPath(window.location.pathname)) : to
  return (
    <a
      href={resolvedTo}
      className={className}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        trackEvent('navigation_click', {
          link_url: resolvedTo,
          link_text: analyticsLabel(event.currentTarget.textContent),
          source_path: window.location.pathname,
          destination_path: resolvedTo.split('?')[0],
        })
        if (stripLocalePath(resolvedTo).startsWith('/booking')) {
          trackEvent('book_now_click', {
            link_url: resolvedTo,
            source_path: window.location.pathname,
          })
        }
        event.preventDefault()
        navigate(resolvedTo)
      }}
      {...props}
    >
      {children}
    </a>
  )
}

function BrandLogo({ compact = false, tight = false, markOnly = false, className = '' }) {
  const markStyle = compact
    ? { width: 'auto', height: 38, objectFit: 'contain' }
    : { width: 'auto', height: 59, objectFit: 'contain' }
  const wordmarkStyle = compact
    ? { width: 132, height: 39, objectFit: 'contain' }
    : { width: 146, height: 43, objectFit: 'contain' }
  return (
    <span className={classNames('inline-flex items-center', tight ? 'gap-0.5' : 'gap-1.5', className)}>
      <img src={logoMark} alt="" width="410" height="330" style={markStyle} />
      {!markOnly && <img src={logoWordmark} alt="Next Gen Auto" width="590" height="175" style={wordmarkStyle} />}
    </span>
  )
}

function LanguageSwitch({ pathname }) {
  const locale = localeFromPath(pathname)
  // The Spanish-only insurance page has no English or Dutch version, so those
  // buttons open the insurance part of the rental terms instead of a 404.
  const spanishOnly = isSpanishOnlyPath(stripLocalePath(pathname))
  const pathWithQuery = `${pathname}${window.location.search}`
  const englishPath = spanishOnly ? '/rental-terms#insurance' : localizedPath(pathWithQuery, 'en')
  const spanishPath = localizedPath(pathWithQuery, 'es')
  const dutchPath = spanishOnly ? '/nl/rental-terms#insurance' : localizedPath(pathWithQuery, 'nl')

  function remember(nextLocale, destination, event) {
    if (nextLocale === locale) {
      event.preventDefault()
      return
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    saveInBrowser('nga.languageChoice', nextLocale)
    document.cookie = `nga_language=${nextLocale}; Max-Age=31536000; Path=/; SameSite=Lax; Secure`
    trackEvent('language_switch', { from_language: locale, to_language: nextLocale })
    navigate(destination, { localeAware: false })
  }

  return (
    <div className="language-switch" role="group" aria-label="Language" translate="no">
      <a href={englishPath} hrefLang="en-AW" lang="en" className={classNames('language-switch-option', locale === 'en' && 'is-active')} aria-current={locale === 'en' ? 'page' : undefined} onClick={(event) => remember('en', englishPath, event)}>
        <span aria-hidden="true">🇺🇸</span><span>EN</span>
      </a>
      <a href={spanishPath} hrefLang="es-AW" lang="es" className={classNames('language-switch-option', locale === 'es' && 'is-active')} aria-current={locale === 'es' ? 'page' : undefined} onClick={(event) => remember('es', spanishPath, event)}>
        <span aria-hidden="true">🇪🇸</span><span>ES</span>
      </a>
      <a href={dutchPath} hrefLang="nl-AW" lang="nl" className={classNames('language-switch-option', locale === 'nl' && 'is-active')} aria-current={locale === 'nl' ? 'page' : undefined} onClick={(event) => remember('nl', dutchPath, event)}>
        <span aria-hidden="true">🇳🇱</span><span>NL</span>
      </a>
    </div>
  )
}

function Header({ pathname }) {
  const [open, setOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const routePathname = stripLocalePath(pathname)
  const desktopLinks = [
    ['/', 'Home'],
    ['/cars', 'Fleet'],
    ['/contact', 'Contact'],
  ]
  const aboutLinks = [
    ['/about', 'About Us'],
    ['/faqs', 'FAQs'],
    ['/rental-terms', 'Rental Terms'],
  ]
  const mobileLinks = [
    ['/', 'Home'],
    ['/cars', 'Fleet'],
    ...aboutLinks,
    ['/contact', 'Contact'],
  ]
  const aboutActive = aboutLinks.some(([to]) => routePathname.startsWith(to))
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/85 backdrop-blur-xl">
      <div className="public-header-inner mx-auto h-20 max-w-[90rem] px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="Next Gen Auto home">
          <BrandLogo className="public-header-logo" />
        </Link>
        <div className="public-header-center items-center">
          <nav className="flex items-center gap-1">
            {desktopLinks.slice(0, 2).map(([to, label]) => {
              const active = to === '/' ? routePathname === '/' : routePathname.startsWith(to)
              return (
                <Link
                  key={to}
                  to={to}
                  className={classNames(
                    'rounded-full px-4 py-2 text-sm font-medium text-foreground/70 transition-colors hover:bg-accent hover:text-foreground',
                    active && 'rounded-full px-4 py-2 text-sm font-semibold text-foreground bg-accent',
                  )}
                >
                  {label}
                </Link>
              )
            })}
            <div
              className="relative"
              onMouseEnter={() => setAboutOpen(true)}
              onMouseLeave={() => setAboutOpen(false)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setAboutOpen(false)
              }}
            >
              <Link
                to="/about"
                onFocus={() => setAboutOpen(true)}
                className={classNames(
                  'flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium text-foreground/70 transition-colors hover:bg-accent hover:text-foreground',
                  aboutActive && 'font-semibold text-foreground bg-accent',
                )}
              >
                About <ChevronDown className={classNames('h-3.5 w-3.5 transition-transform', aboutOpen && 'rotate-180')} />
              </Link>
              {aboutOpen && (
                <div className="absolute left-0 top-full z-50 pt-3" style={{ minWidth: '12rem' }}>
                  <div className="rounded-2xl border border-border bg-card p-2 shadow-xl">
                    {aboutLinks.map(([to, label]) => {
                      const active = routePathname.startsWith(to)
                      return (
                        <Link
                          key={to}
                          to={to}
                          onClick={() => setAboutOpen(false)}
                          onFocus={() => setAboutOpen(true)}
                          className={classNames(
                            'block rounded-xl px-3 py-2 text-sm font-medium text-foreground/70 hover:bg-accent hover:text-foreground',
                            active && 'bg-accent text-foreground',
                          )}
                        >
                          {label}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
            {desktopLinks.slice(2).map(([to, label]) => {
              const active = routePathname.startsWith(to)
              return (
                <Link
                  key={to}
                  to={to}
                  className={classNames(
                    'rounded-full px-4 py-2 text-sm font-medium text-foreground/70 transition-colors hover:bg-accent hover:text-foreground',
                    active && 'rounded-full px-4 py-2 text-sm font-semibold text-foreground bg-accent',
                  )}
                >
                  {label}
                </Link>
              )
            })}
          </nav>
        </div>
        <Link to="/booking" className="public-header-cta">
          <Button size="lg" className="h-11 rounded-full px-7 text-base font-semibold shadow-sm">Book Now</Button>
        </Link>
        <div className="public-header-tools flex items-center gap-2">
          <LanguageSwitch pathname={pathname} />
          <button className="public-header-menu-button rounded-full p-2 hover:bg-accent" aria-label="Toggle menu" onClick={() => setOpen(!open)}>
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
      {open && (
        <div className="public-mobile-menu absolute inset-x-0 top-full z-50 px-4 pt-3">
          <nav className="origin-top rounded-3xl border border-border bg-background p-3 shadow-2xl shadow-foreground/10 animate-mobile-menu">
            {mobileLinks.map(([to, label]) => (
              <Link key={to} to={to} className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-accent" onClick={() => setOpen(false)}>
                {label}
              </Link>
            ))}
            <Link to="/booking" className="mt-2 block" onClick={() => setOpen(false)}>
              <Button className="w-full rounded-full font-semibold">Book Now</Button>
            </Link>
          </nav>
        </div>
      )}
    </header>
  )
}

function Footer({ settings }) {
  const phone = sitePhone(settings)
  const roadsideHelp = getRoadsideHelpContent(localeFromPath(window.location.pathname))
  return (
    <footer className="border-t border-border bg-secondary/40">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-5 lg:px-8">
        <div className="lg:col-span-2">
          <BrandLogo compact className="public-footer-logo" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Premium car rentals in Aruba. From compact cars to group vans, pick up at the airport or your hotel and start exploring the One Happy Island.
          </p>
        </div>
        <div className="grid gap-8 sm:grid-cols-3 lg:col-span-2">
          <div>
            <h2 className="text-sm font-semibold">Explore</h2>
            <ul className="mt-4 space-y-1 text-sm text-muted-foreground">
              <li><Link to="/" className="inline-block py-1 hover:text-foreground">Home</Link></li>
              <li><Link to="/cars" className="inline-block py-1 hover:text-foreground">Our Fleet</Link></li>
              <li><Link to="/booking" className="inline-block py-1 hover:text-foreground">Book a Car</Link></li>
              <li><Link to="/about" className="inline-block py-1 hover:text-foreground">About Us</Link></li>
              <li><Link to="/contact" className="inline-block py-1 hover:text-foreground">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Learn More</h2>
            <ul className="mt-4 space-y-1 text-sm text-muted-foreground">
              <li><Link to="/faqs" className="inline-block py-1 hover:text-foreground">FAQs</Link></li>
              <li><Link to={AIRPORT_PAGE_PATH} className="inline-block py-1 hover:text-foreground">Airport car rental</Link></li>
              <li><Link to={LONG_TERM_PAGE_PATH} className="inline-block py-1 hover:text-foreground">Long-term car rental</Link></li>
              <li><Link to={DRIVING_GUIDE_PATH} className="inline-block py-1 hover:text-foreground">Driving in Aruba</Link></li>
              <li><Link to="/rental-terms" className="inline-block py-1 hover:text-foreground">Rental Terms</Link></li>
              {localeFromPath(window.location.pathname) === SPANISH_INSURANCE_LOCALE && (
                <li><Link to={SPANISH_INSURANCE_PATH} className="inline-block py-1 hover:text-foreground">{spanishInsuranceContent.footerLabel}</Link></li>
              )}
              <li><Link to="/privacy-policy" className="inline-block py-1 hover:text-foreground">Privacy Policy</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Rental cars</h2>
            <ul className="mt-4 space-y-1 text-sm text-muted-foreground">
              {fleetCategoryLinks().map((item) => (
                <li key={item.id}><Link to={item.path} className="inline-block py-1 hover:text-foreground">{item.name}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Contact</h2>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <a href={settings.mapsUrl || googleMapsUrl} target="_blank" rel="noreferrer" className="inline-block py-1 hover:text-foreground" onClick={() => trackContactIntent('map', 'footer')}>{settings.address}</a>
            </li>
            <li className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0" />
              <a href={`tel:+${onlyDigits(phone)}`} className="inline-block py-1 hover:text-foreground" onClick={() => trackContactIntent('phone', 'footer')}>{phone}</a>
            </li>
            <li className="flex items-start gap-2">
              <WhatsAppIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <a href={whatsappHrefFor(settings)} target="_blank" rel="noreferrer" className="inline-block py-1 hover:text-foreground" onClick={() => trackContactIntent('whatsapp', 'footer')}>WhatsApp</a>
            </li>
            <li className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0" />
              <a href={`mailto:${settings.email}`} className="inline-block py-1 hover:text-foreground" onClick={() => trackContactIntent('email', 'footer')}>{/* Lets a long address wrap after the @ on narrow footer columns (1024-wide laptops) instead of sticking out. */}{String(settings.email || '').split('@').map((part, index) => index === 0 ? part : <React.Fragment key={index}>@<wbr />{part}</React.Fragment>)}</a>
            </li>
          </ul>
        </div>
      </div>
      <div className="roadside-footer">
        <Link to={ROADSIDE_HELP_PATH} className="roadside-footer-link">
          <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span><strong>{roadsideHelp.footerLabel}</strong> <span className="roadside-footer-hint">{roadsideHelp.footerHint}</span></span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p>© 2026 Next Gen Car Rental Aruba · Next Gen Vacations and More VBA. All rights reserved.</p>
          <p>Made in Aruba 🇦🇼</p>
        </div>
      </div>
    </footer>
  )
}

function GoogleGlyph({ className = '' }) {
  return (
    <svg className={className} width="24" height="24" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17Z" />
      <path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7A21.99 21.99 0 0 0 24 46Z" />
      <path fill="#FBBC05" d="M11.69 28.18a13.2 13.2 0 0 1 0-8.36v-5.7H4.34a21.99 21.99 0 0 0 0 19.76l7.35-5.7Z" />
      <path fill="#EA4335" d="M24 9.5c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 2.96 29.93 1 24 1 15.4 1 7.96 5.93 4.34 13.12l7.35 5.7C13.42 13.62 18.27 9.5 24 9.5Z" />
    </svg>
  )
}

function WhatsAppWidget() {
  const { phone, whatsappHref } = useSiteContact()
  return (
    <a
      className="whatsapp-widget"
      href={whatsappHref}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat on WhatsApp"
      onClick={() => {
        trackContactIntent('whatsapp', 'floating_widget')
      }}
    >
      <span className="whatsapp-widget-icon" aria-hidden="true"><WhatsAppIcon className="h-6 w-6" /></span>
      <span className="whatsapp-widget-copy">
        <strong><span className="whatsapp-booking-label">Message us</span><span className="whatsapp-default-label">Message us for instant booking</span></strong>
        <small>WhatsApp · {phone}</small>
      </span>
    </a>
  )
}

function PublicRoutes({ location, data }) {
  const pathname = stripLocalePath(location.pathname)
  const localizedLocation = { ...location, pathname }
  if (pathname === '/') return <Home data={data} />
  if (pathname === '/cars') return <CarsPage data={data} />
  if (pathname.startsWith('/cars/') && getCarCollection(decodeURIComponent(pathname.split('/')[2] || ''))) return <CarCollectionPage slug={decodeURIComponent(pathname.split('/')[2])} data={data} />
  if (pathname.startsWith('/cars/')) return <CarDetail id={carIdFromRoute(decodeURIComponent(pathname.split('/')[2] || ''))} data={data} />
  if (pathname === '/booking') return <BookingPage location={localizedLocation} data={data} />
  if (pathname === '/booking/confirmed') return <BookingConfirmed location={localizedLocation} data={data} />
  if (pathname === '/about') return <AboutPage />
  if (pathname === '/contact') return <ContactPage data={data} />
  if (pathname === '/faqs') return <FaqPage />
  if (pathname === AIRPORT_PAGE_PATH) return <AirportCarRentalPage data={data} />
  if (pathname === LONG_TERM_PAGE_PATH) return <LongTermCarRentalPage data={data} />
  if (pathname === DRIVING_GUIDE_PATH) return <DrivingGuidePage />
  if (pathname === ROADSIDE_HELP_PATH) return <RoadsideHelpPage />
  if (pathname === SPANISH_INSURANCE_PATH) return localeFromPath(location.pathname) === SPANISH_INSURANCE_LOCALE ? <SpanishInsurancePage /> : <NotFound />
  if (pathname === '/rental-terms') return <RentalTermsPage />
  if (pathname === '/privacy-policy') return <PrivacyPolicyPage />
  return <NotFound />
}

function Home({ data }) {
  const heroCopy = homeHero[localeFromPath(window.location.pathname)]
  const featured = data.cars.filter((car) => car.status === 'active' && car.featured)
  const languageCarry = useLanguageCarry('home-results')
  const [searchQuery, setSearchQuery] = useState(languageCarry.carried)
  useKeepForLanguage(languageCarry, searchQuery)

  return (
    <>
      <section className="relative">
        <div className="absolute inset-0 -z-10">
          <picture className="block h-full w-full">
            <source type="image/webp" media={heroPortraitMedia} srcSet={heroPortraitSrcSet} sizes={heroPortraitSizes} />
            <source type="image/webp" media={heroLandscapeMedia} srcSet={heroLandscapeSrcSet} sizes={heroLandscapeSizes} />
            <img src={heroJpg} srcSet={heroJpgSrcSet} sizes={`${heroPortraitMedia} ${heroPortraitSizes}, ${heroLandscapeSizes}`} alt="Driving on Aruba coast" width="1920" height="1280" fetchPriority="high" className="h-full w-full object-cover" />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/30" />
        </div>
        <div className="home-hero-inner mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:px-8 lg:pb-32 lg:pt-24">
          <div className="max-w-2xl">
            <h1 className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-4 py-1.5 text-xs font-medium backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {heroCopy.lead} {heroCopy.place}
            </h1>
            <p className="home-hero-title mt-6 text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
              {heroCopy.headline}{' '}<br />
              <span className="bg-gradient-to-r from-primary to-amber-400 bg-clip-text text-transparent">{heroCopy.highlight}</span>
            </p>
            <p className="home-hero-intro-short text-base text-muted-foreground">
              Free airport pickup. Compact cars to 12-seater vans. WhatsApp us for special pricing.
            </p>
            <p className="home-hero-intro-long mt-6 max-w-xl text-lg text-muted-foreground">
              From weekend trips to monthly rentals; compact cars to 12-seater vans, our family-owned rental agency makes pickup fast, easy and FREE to help you start discovering Aruba as soon as you land! Message us directly on WhatsApp for special pricing.
            </p>
          </div>
          <HomeSearch toast={data.toast} cars={data.cars} nomoraPricing={usesNomoraPricing(data.pricingSource)} featuredCount={featured.length} onSearch={setSearchQuery} />
        </div>
      </section>
      {searchQuery && (
        <section id="home-search-results" className="border-b border-border bg-background">
          <BookingPage
            key={searchQuery}
            location={{ pathname: '/booking', search: searchQuery }}
            data={data}
            startAtCars
            embedded
          />
        </section>
      )}
      <section className="border-y border-border bg-secondary/30">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            { icon: ShieldCheck, title: 'Insurance included', desc: 'Basic Third-Party Liability on every booking' },
            { icon: DollarSign, title: 'Competitive rates', desc: 'Some of the best prices on the island, with no hidden fees' },
            { icon: PlaneTakeoff, title: 'Aruba-Wide Delivery', desc: 'Easy airport, hotel, Airbnb, and office pickup options' },
            { icon: BadgeCheck, title: 'Cancellation policy', desc: 'See cancellation deadlines' },
          ].map((item) => (
            <FeatureStripItem key={item.title} {...item} />
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary-foreground bg-primary inline-block rounded-full px-3 py-1">Popular rentals in Aruba</span>
            <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">Pick your ride</h2>
            <p className="mt-3 max-w-xl text-muted-foreground">Hand-picked vehicles maintained to the highest standard. All categories available year-round.</p>
          </div>
          <Link to="/cars">
            <Button variant="outline" className="pill-button rounded-full">
              View all cars <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </Link>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((car) => <CarCard key={car.id} car={car} />)}
        </div>
      </section>
      <RenterValueSection />
      <GoogleReviewsSection />
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-foreground p-10 text-background sm:p-16">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <div className="flex gap-1 text-primary">{Array.from({ length: 5 }).map((_, index) => <Star key={index} className="h-5 w-5 fill-current" />)}</div>
              <p className="mt-6 text-2xl font-medium leading-snug sm:text-3xl">Family-owned in Aruba. Airport pickup, hotel delivery, and quick replies on WhatsApp.</p>
              <p className="mt-6 text-sm text-background/70">Next Gen Car Rental Aruba</p>
            </div>
            <div className="lg:text-right">
              <h3 className="text-3xl font-bold sm:text-4xl">Ready to ride?</h3>
              <p className="mt-3 text-background/70">Reserve in under two minutes. No deposit required at booking.</p>
              <Link to="/booking" className="mt-8 inline-block">
                <Button size="lg" className="h-14 rounded-full px-8 text-base font-semibold">
                  Book your car <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

const SAME_DAY_RETURN_HINT = 'On a cruise? You can return the car the same day.'

// Keep date/location edits local so each keystroke or selection does not
// reconcile the fleet, reviews, and animated content below the search form.
function HomeSearch({ toast, cars, nomoraPricing, featuredCount, onSearch }) {
  const settings = React.useContext(SiteSettingsContext)
  const languageCarry = useLanguageCarry('home-search')
  const { carried } = languageCarry
  const [pickup, setPickup] = useState(carried?.pickup ?? defaultPickupDate())
  const [ret, setRet] = useState(carried?.ret ?? defaultReturnDate(defaultPickupDate()))
  const [location, setLocation] = useState(carried?.location ?? AIRPORT_SHUTTLE_PICKUP)
  const [showLocationError, setShowLocationError] = useState(false)
  const [driverAge, setDriverAge] = useState(carried?.driverAge ?? '')
  useKeepForLanguage(languageCarry, { pickup, ret, location, driverAge })
  const sameDay = allowsSameDayReturn(location)
  const days = validateRentalDates(pickup, ret, { sameDay }).rentalDays
  const lastMinutePickup = isShortLeadPickup(pickup) || isLastMinutePickup(pickup, '08:00', 16)

  // The customer is about to search: once the return date or the age is filled
  // in, the cars are looked up and their photos loaded in the background.
  function prepareCars(nextReturn = ret) {
    if (!nomoraPricing || !validateRentalDates(pickup, nextReturn, { sameDay }).valid) return
    availabilityPrefetch.prefetch(availabilityQuery({ pickup, ret: nextReturn }))
    preloadVehicleStepPhotos(cars)
  }

  function searchCars() {
    if (!location) {
      setShowLocationError(true)
      document.getElementById('loc')?.focus()
      return
    }
    if (days < 1) {
      toast('Select a return date at least 1 day after pickup.', 'error')
      return
    }
    const ageError = driverAgeValidationMessage(driverAge)
    if (ageError) return toast(ageError, 'error')
    const nextQuery = `?driverAge=${encodeURIComponent(driverAge)}&pickup=${encodeURIComponent(pickup)}&return=${encodeURIComponent(ret)}&location=${encodeURIComponent(location)}`
    trackEvent('booking_dates_selected', {
      pickup_date: pickup,
      return_date: ret,
      pickup_location: location,
      duration_days: days,
      source: 'home_search',
    })
    trackEvent('home_search_submit', {
      pickup_date: pickup,
      return_date: ret,
      pickup_location: location,
      duration_days: days,
      available_featured_count: featuredCount,
    })
    onSearch(nextQuery)
    setTimeout(() => document.getElementById('home-search-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  return (
    <div className="home-search-card mt-10 rounded-3xl border border-border bg-card/95 p-6 shadow-2xl shadow-primary/10 backdrop-blur-xl lg:p-8">
      <div className="home-search-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Pick-up location" id="loc" error={showLocationError && !location && 'Select pickup location'}>
          <Select id="loc" icon={MapPin} value={location} onChange={(event) => {
            const dates = datesForPickupLocation({ pickup, ret, sameDay: allowsSameDayReturn(event.target.value) })
            setLocation(event.target.value)
            setRet(dates.ret)
          }} className="h-12 w-full rounded-xl">
            <option value="" disabled>Select pickup location</option>
            {pickupLocationOptions.map((option) => <option key={option} value={option}>{pricedLocationLabel(option, 'pickup', settings, pickup)}</option>)}
          </Select>
        </Field>
        <Field label="Pick-up date" id="pickup">
          <DateInput id="pickup" value={pickup} min={earliestPickupDate()} onChange={(event) => {
            const normalized = normalizeRentalDates({ pickup: event.target.value, ret, sameDay, previousPickup: pickup })
            setPickup(normalized.pickup)
            setRet(normalized.ret)
          }} className="h-12 rounded-xl" />
        </Field>
        <Field label="Return date" id="ret" hint={sameDay && SAME_DAY_RETURN_HINT}>
          <DateInput id="ret" value={ret} min={minimumReturnDate(pickup, { sameDay })} onChange={(event) => { setRet(event.target.value); prepareCars(event.target.value) }} className="h-12 rounded-xl" />
        </Field>
        <Field label="Driver age *" hint="Primary driver must be at least 21.">
          <Input aria-label="Driver age" type="number" min="21" max="99" value={driverAge} onChange={(event) => { setDriverAge(event.target.value); prepareCars() }} className="h-12 rounded-xl" />
        </Field>
        {/* An invisible label keeps the button level with the inputs when a
            field below a label also shows a hint or error. */}
        <div className="space-y-2">
          <Label aria-hidden="true" className="home-search-button-spacer text-xs font-semibold uppercase tracking-wider">&nbsp;</Label>
          <Button size="lg" className="h-12 w-full rounded-xl text-base font-semibold" onClick={searchCars}>
            Search cars <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>
      {lastMinutePickup && <LastMinutePickupNotice className="mt-4" placement="home_search_last_minute" />}
    </div>
  )
}

// The same three actions appear on the fleet page and under the home page's
// review panel, so they live in one component with a per-placement analytics tag.
function FleetActionCards({ fleetContent, placement = 'fleet_action_card', className = '' }) {
  const { whatsappHref } = useSiteContact()
  return (
      <nav className={classNames("fleet-action-grid", className)} aria-label="Aruba car rental actions">
        <Link to="/booking" className="fleet-action-card fleet-action-card--book">
          <div className="fleet-action-top">
            <span className="fleet-action-icon"><CalendarCheck className="h-5 w-5" aria-hidden="true" /></span>
            <span className="fleet-action-eyebrow">{fleetContent.bookingEyebrow}</span>
          </div>
          <h2 className="fleet-action-title">{fleetContent.bookingTitle}</h2>
          <p className="fleet-action-desc">{fleetContent.bookingDesc}</p>
          <span className="fleet-action-link">
            {fleetContent.bookingLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
        <Link to="/rental-terms" className="fleet-action-card fleet-action-card--terms">
          <div className="fleet-action-top">
            <span className="fleet-action-icon"><ShieldCheck className="h-5 w-5" aria-hidden="true" /></span>
            <span className="fleet-action-eyebrow">{fleetContent.termsEyebrow}</span>
          </div>
          <h2 className="fleet-action-title">{fleetContent.termsTitle}</h2>
          <p className="fleet-action-desc">{fleetContent.termsDesc}</p>
          <span className="fleet-action-link">
            {fleetContent.termsLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="fleet-action-card fleet-action-card--chat"
          onClick={() => trackContactIntent('whatsapp', placement)}
        >
          <div className="fleet-action-top">
            <span className="fleet-action-icon"><WhatsAppIcon className="h-5 w-5" /></span>
            <span className="fleet-action-eyebrow">{fleetContent.whatsappEyebrow}</span>
          </div>
          <h2 className="fleet-action-title">{fleetContent.whatsappTitle}</h2>
          <p className="fleet-action-desc">{fleetContent.whatsappDesc}</p>
          <span className="fleet-action-link">
            {fleetContent.whatsappLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </a>
      </nav>
  )
}

function GoogleReviewsSection() {
  const [selectedReview, setSelectedReview] = useState(null)
  const [googleSummary, setGoogleSummary] = useState(null)
  // Real Google reviews (newest five-star ones), refreshed daily on the server.
  const [googleReviews, setGoogleReviews] = useState([])
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/google-reviews', { cache: 'no-store', signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        setGoogleSummary(data?.summary || null)
        setGoogleReviews(Array.isArray(data?.reviews) ? data.reviews : [])
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])
  const reviewCopy = googleReviewPresentation(googleSummary, localeFromPath(window.location.pathname))
  // The list is shown twice so the sliding strip can loop without a gap.
  const marqueeReviews = [...googleReviews, ...googleReviews]
  const fleetContent = getFleetPageContent(localeFromPath(window.location.pathname))
  return (
    <section id="google-reviews" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-3xl border border-border bg-card">
        <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-3 lg:items-center lg:p-10">
          <div className="flex h-full flex-col justify-between gap-6">
            <div>
            <span className="inline-flex rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">Google reviews</span>
            <h2 className="mt-4 text-4xl font-bold tracking-tight">{reviewCopy.title}</h2>
            <p className="mt-3 text-muted-foreground">{reviewCopy.description}</p>
            </div>
            <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="google-listing-button" onClick={() => trackContactIntent('map', 'reviews')}>
              <GoogleGlyph className="h-4 w-4" />
              View Google listing
              <ExternalLink className="google-listing-button-icon h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
          <div className="min-w-0 lg:col-span-2">
            {reviewCopy.available && <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-primary/30 bg-primary/15 p-5">
                <div className="flex items-center gap-2 text-3xl font-bold">{reviewCopy.ratingValue} <Star className="h-6 w-6 fill-current text-primary" /></div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{reviewCopy.rating}</div>
              </div>
              <div className="rounded-2xl border border-border bg-secondary p-5">
                <div className="text-3xl font-bold">{reviewCopy.count}</div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{reviewCopy.reviews}</div>
              </div>
            </div>}
            {googleReviews.length > 0 && <div className="reviews-marquee mt-5 overflow-hidden">
              <div className="reviews-marquee-track flex gap-4">
                {marqueeReviews.map((review, index) => (
                  <button
                    key={`${review.name}-${index}`}
                    type="button"
                    onClick={() => setSelectedReview(review)}
                    className="min-h-44 w-72 max-w-[78vw] shrink-0 rounded-2xl border border-border bg-background p-5 text-left shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl"
                  >
                    <div className="flex gap-1 text-primary">{Array.from({ length: 5 }).map((_, starIndex) => <Star key={starIndex} className="h-4 w-4 fill-current" />)}</div>
                    <p className="review-card-text mt-4 text-sm font-medium leading-relaxed">"{review.text}"</p>
                    <p className="mt-4 text-xs text-muted-foreground">{review.name} · <span>Google review</span></p>
                  </button>
                ))}
              </div>
            </div>}
          </div>
        </div>
      </div>
      <Modal open={!!selectedReview} onClose={() => setSelectedReview(null)} title="Google review">
        {selectedReview && (
          <div>
            <div className="flex gap-1 text-primary">{Array.from({ length: 5 }).map((_, index) => <Star key={index} className="h-5 w-5 fill-current" />)}</div>
            <p className="mt-4 whitespace-pre-line text-lg font-medium leading-snug">"{selectedReview.text}"</p>
            <p className="mt-4 text-sm text-muted-foreground">{selectedReview.name} · <span>Google review</span></p>
            <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground" onClick={() => trackContactIntent('map', 'reviews_modal')}>
              Open on Google Maps <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        )}
      </Modal>
      <FleetActionCards fleetContent={fleetContent} placement="home_action_card" className="home-action-cards" />
    </section>
  )
}

function Field({ label, id, children, full, error, hint, className = '' }) {
  const generatedId = React.useId()
  const fieldId = id || generatedId
  const messageId = `${fieldId}-message`
  const boundChildren = React.isValidElement(children) ? React.cloneElement(children, {
    id: children.props.id || fieldId,
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': error || hint ? messageId : undefined,
  }) : children
  return (
    <div data-field-error={error ? "true" : undefined} className={classNames('space-y-2', full && 'sm:col-span-2', className)}>
      <Label htmlFor={fieldId} className="text-xs font-semibold uppercase tracking-wider text-muted-foreground" style={error ? { color: '#dc2626' } : undefined}>{label}</Label>
      {boundChildren}
      {error && <p id={messageId} className="text-sm" style={{ color: '#dc2626' }}>{error}</p>}
      {!error && hint && <p id={messageId} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function TripCount({ label, min, max, value, onChange, ...inputProps }) {
  const current = value === '' ? min : Number(value)
  return (
    <div className="booking-trip-count" role="group" aria-label={label}>
      <button type="button" aria-label="Decrease quantity" disabled={current <= min} onClick={() => onChange(String(current - 1))}>−</button>
      <Input {...inputProps} type="number" inputMode="numeric" min={min} max={max} value={value} onChange={event => onChange(event.target.value)} onBlur={() => { if (value === '') onChange(String(min)) }} />
      <button type="button" aria-label="Increase quantity" disabled={current >= max} onClick={() => onChange(String(current + 1))}>+</button>
    </div>
  )
}

function PillChoice({ value, options, onChange, label, layout = 'inline' }) {
  return (
    <div
      className={classNames(
        'pill-choice',
        layout === 'stacked-three' ? 'pill-choice--stacked-three' : 'pill-choice--inline',
      )}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          className={classNames('pill-choice-option', value === option && 'is-selected')}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}

function FeatureStripItem({ icon: Icon, title, desc }) {
  return (
    <div className="flex items-start gap-4">
      <div className="rounded-2xl bg-primary/15 p-3"><Icon className="h-5 w-5 text-foreground" /></div>
      <div className="feature-strip-text">
        <div className="font-semibold">{title}</div>
        <div className="text-sm text-muted-foreground">{desc}</div>
      </div>
    </div>
  )
}

function RenterValueSection() {
  const { whatsappHref } = useSiteContact()
  const valueBenefits = [
    renterValueReasons[0],
    renterValueReasons[1],
    { ...renterValueReasons[2], title: 'Liability included' },
    {
      icon: CalendarDays,
      title: 'Flexible lengths',
      desc: 'Book for a weekend, a full vacation, or a longer monthly stay.',
    },
    { ...renterValueReasons[4], title: '24h roadside help' },
    renterValueReasons[5],
  ]
  return (
    <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
      <div className="renter-value-shell">
        <div className="renter-value-intro">
          <div>
            <h2 className="renter-value-title text-4xl font-bold tracking-tight sm:text-5xl">Explore Aruba without the fine print.</h2>
            <p className="mt-5 max-w-md text-muted-foreground">
              The rental details travelers ask about first, organized by what usually matters most once you land.
            </p>
          </div>
          <div className="renter-value-stamp">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/20">
              <Navigation className="h-6 w-6" />
            </div>
            <span>Island-ready</span>
          </div>
        </div>
        <div className="renter-value-body">
          <div className="renter-pickup-banner">
            <div>
              <h3>Pickup options across the island.</h3>
              <p>Choose airport shuttle, hotel/Airbnb delivery, or office pickup. Any service fees are shown when booking.</p>
            </div>
            <div className="pickup-free-badge pickup-free-badge-dark">
              <div className="text-xs font-bold uppercase tracking-wider">Airport shuttle</div>
              <div className="text-2xl font-bold">Included</div>
            </div>
          </div>
          <div className="renter-value-layout">
            <div className="renter-benefit-grid">
              {valueBenefits.map((item) => {
                const Icon = item.icon
                return (
                  <article key={item.title} className="renter-benefit-card">
                    <div className="renter-benefit-icon">
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.desc}</p>
                  </article>
                )
              })}
            </div>
            <div className="renter-value-side">
              <IslandScene />
              <div className="special-pricing-callout rounded-2xl p-5">
                <div className="special-pricing-content">
                  <div className="special-pricing-copy">
                    <div className="special-pricing-kicker">Special rate</div>
                    <div className="text-xl font-bold">Special pricing is available.</div>
                    <p className="mt-1 text-sm leading-6">Weekend and monthly renters can message us directly on WhatsApp.</p>
                  </div>
                  <a href={whatsappHref} target="_blank" rel="noreferrer" className="special-pricing-button" onClick={() => trackContactIntent('whatsapp', 'special_pricing')}>
                    <WhatsAppIcon className="h-5 w-5" />
                    Message us
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// One IntersectionObserver drives every scroll reveal on the page. Targets
// unobserve on first intersection, and the hidden state lives in CSS rather
// than being written on mount, so nothing flashes and nothing reflows.
let revealObserver = null

function observeReveal(node) {
  if (!node) return undefined
  if (typeof IntersectionObserver === 'undefined') {
    node.classList.add('is-revealed')
    return undefined
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-revealed')
        revealObserver.unobserve(entry.target)
      }
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' })
  }
  revealObserver.observe(node)
  return () => revealObserver.unobserve(node)
}

// `scene` also registers the node with the off-screen animation pause below,
// for elements that both reveal and hold a running animation.
function Reveal({ as: Tag = 'div', delay = 0, scene = false, className = '', style, children, ...props }) {
  const ref = useRef(null)
  useEffect(() => observeReveal(ref.current), [])
  useEffect(() => (scene ? observeScene(ref.current) : undefined), [scene])
  const revealStyle = delay ? { ...style, '--ng-reveal-delay': `${delay}ms` } : style
  return (
    <Tag ref={ref} className={classNames('ng-reveal', scene && 'ng-scene', className)} style={revealStyle} {...props}>
      {children}
    </Tag>
  )
}

// Illustrated scenes stop animating while they are scrolled out of view. A
// paused scene resumes exactly where it left off, so this is invisible to the
// viewer — it just keeps the compositor idle when the artwork is off screen.
let sceneObserver = null

function observeScene(node) {
  if (!node || typeof IntersectionObserver === 'undefined') return undefined
  if (!sceneObserver) {
    sceneObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.classList.toggle('is-idle', !entry.isIntersecting)
    }, { rootMargin: '120px 0px' })
  }
  node.classList.add('is-idle')
  sceneObserver.observe(node)
  return () => sceneObserver.unobserve(node)
}

// The four vehicles are defined once per page and referenced with <use>, so a
// scene that shows all four still ships a single copy of each shape.
function VehicleSprite() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        <symbol id="ngCar" viewBox="0 0 92 50">
          <ellipse cx="47" cy="46" rx="41" ry="3.5" fill="rgba(20,24,29,.16)" />
          <path d="M21 24 C 24 16 30 9 39 9 L56 9 C61 9 64 12 67 17 L74 25 Z" fill="#ffd84a" />
          <rect x="3" y="22" width="86" height="19" rx="9" fill="#FFD43B" />
          <path d="M28 23 C30 16 35 13 41 13 L54 13 C58 13 60 15 62 19 L66 23 Z" fill="#1b2026" />
          <rect x="45.8" y="13" width="2.4" height="10" fill="#FFD43B" />
          <circle cx="27" cy="40" r="8.5" fill="#14181d" />
          <circle cx="27" cy="40" r="3.2" fill="#FBFAF6" />
          <circle cx="65" cy="40" r="8.5" fill="#14181d" />
          <circle cx="65" cy="40" r="3.2" fill="#FBFAF6" />
          <rect x="84.5" y="26" width="4" height="5" rx="2" fill="#fff" opacity=".9" />
        </symbol>
        <symbol id="ngSedan" viewBox="0 0 126 50">
          <ellipse cx="64" cy="46" rx="57" ry="3.5" fill="rgba(20,24,29,.16)" />
          <path d="M32 24 C36 14 45 9 57 9 L78 9 C88 9 93 12.5 98 18.5 L103 25 Z" fill="#ffd84a" />
          <rect x="3" y="22" width="120" height="19" rx="9" fill="#FFD43B" />
          <path d="M39 23 C42 16 48 13 57 13 L76 13 C82 13 86 15 90 19.5 L93 23 Z" fill="#1b2026" />
          <rect x="64.8" y="13" width="2.4" height="10" fill="#FFD43B" />
          <circle cx="31" cy="40" r="8.5" fill="#14181d" />
          <circle cx="31" cy="40" r="3.2" fill="#FBFAF6" />
          <circle cx="95" cy="40" r="8.5" fill="#14181d" />
          <circle cx="95" cy="40" r="3.2" fill="#FBFAF6" />
          <rect x="118.5" y="26" width="4" height="5" rx="2" fill="#fff" opacity=".9" />
        </symbol>
        <symbol id="ngVan" viewBox="0 0 132 58">
          <ellipse cx="68" cy="54" rx="60" ry="3.5" fill="rgba(20,24,29,.16)" />
          <path d="M24 11 L86 11 C99 11 107 16 115 26 L123 35.5 C126.5 39 128 42 128 45.5 C128 48.5 126 50 123 50 L13 50 C8 50 6 47 6 43 L6 28 C6 17 12.5 11 24 11 Z" fill="#FFD43B" />
          <path d="M104 15 C109 18 114 24 117.5 29.5 L96 29.5 L96 15 Z" fill="#1b2026" />
          <rect x="30" y="15" width="27" height="14.5" rx="3" fill="#1b2026" />
          <rect x="61" y="15" width="27" height="14.5" rx="3" fill="#1b2026" />
          <path d="M92 12 L92 46" stroke="rgba(20,24,29,.18)" strokeWidth="2" />
          <circle cx="33" cy="48" r="9" fill="#14181d" />
          <circle cx="33" cy="48" r="3.4" fill="#FBFAF6" />
          <circle cx="101" cy="48" r="9" fill="#14181d" />
          <circle cx="101" cy="48" r="3.4" fill="#FBFAF6" />
          <rect x="123" y="38" width="4.5" height="5.5" rx="2" fill="#fff" opacity=".9" />
        </symbol>
        <symbol id="ngSprinter" viewBox="0 0 150 66">
          <ellipse cx="76" cy="62" rx="68" ry="3.5" fill="rgba(20,24,29,.16)" />
          <path d="M20 7 L100 7 C112 7 119 11.5 127 21.5 L138.5 36.5 C142.5 41.5 144 45.5 144 49.5 C144 54 141 56.5 136 56.5 L14 56.5 C8.5 56.5 6 53.5 6 48.5 L6 20 C6 12 11 7 20 7 Z" fill="#FFD43B" />
          <path d="M116 12 C121.5 16 127.5 24 132.5 31.5 L112 31.5 L112 12 Z" fill="#1b2026" />
          <rect x="96" y="12" width="12" height="19.5" rx="2.5" fill="#1b2026" />
          <path d="M108 9 L108 54" stroke="rgba(20,24,29,.14)" strokeWidth="2" />
          <path d="M14 36 L88 36" stroke="rgba(20,24,29,.1)" strokeWidth="2.5" />
          <circle cx="38" cy="56" r="9.5" fill="#14181d" />
          <circle cx="38" cy="56" r="3.6" fill="#FBFAF6" />
          <circle cx="116" cy="56" r="9.5" fill="#14181d" />
          <circle cx="116" cy="56" r="3.6" fill="#FBFAF6" />
          <rect x="139" y="42" width="4.5" height="6" rx="2" fill="#fff" opacity=".9" />
        </symbol>
      </defs>
    </svg>
  )
}

function VehicleConvoy() {
  return (
    <div className="ng-convoy" aria-hidden="true">
      <svg className="ng-vehicle-sprinter" viewBox="0 0 150 66"><use href="#ngSprinter" /></svg>
      <svg className="ng-vehicle-van" viewBox="0 0 132 58"><use href="#ngVan" /></svg>
      <svg className="ng-vehicle-sedan" viewBox="0 0 126 50"><use href="#ngSedan" /></svg>
      <svg className="ng-vehicle-car" viewBox="0 0 92 50"><use href="#ngCar" /></svg>
    </div>
  )
}

function IslandScene() {
  const ref = useRef(null)
  useEffect(() => observeScene(ref.current), [])
  return (
    <div ref={ref} className="island-scene ng-scene">
      <VehicleSprite />
      <div className="island-sun" aria-hidden="true" />
      <div className="island-cloud island-cloud-a" aria-hidden="true" />
      <div className="island-cloud island-cloud-b" aria-hidden="true" />
      <svg className="island-art" viewBox="0 0 400 320" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
        <path d="M0 298 C 70 274 130 286 200 286 C 270 286 330 276 400 294 L400 320 L0 320 Z" fill="#f1e2ad" />
        <path d="M0 298 C 70 274 130 286 200 286 C 270 286 330 276 400 294" fill="none" stroke="#e7d191" strokeWidth="3" />
        <g className="island-tree">
          <path d="M92 288 C 96 246 100 198 110 152" fill="none" stroke="#a07a2c" strokeWidth="9" strokeLinecap="round" />
          <path d="M110 152 C 84 150 58 134 30 132 C 58 142 88 150 112 158 Z" fill="#3a925b" />
          <path d="M110 152 C 80 158 50 178 28 206 C 56 184 88 166 112 160 Z" fill="#46a96c" />
          <path d="M111 151 C 92 122 70 102 42 92 C 66 112 98 138 113 156 Z" fill="#52b878" />
          <path d="M112 150 C 108 114 100 86 90 60 C 110 88 118 122 116 152 Z" fill="#3a925b" />
          <path d="M113 151 C 132 120 158 102 188 94 C 160 110 130 136 115 156 Z" fill="#46a96c" />
          <path d="M114 152 C 144 150 174 136 200 134 C 172 144 140 152 116 158 Z" fill="#52b878" />
          <path d="M114 153 C 144 160 174 180 196 208 C 168 186 138 168 115 160 Z" fill="#3a925b" />
          <circle cx="106" cy="158" r="4.5" fill="#7a5a22" />
          <circle cx="116" cy="160" r="4.5" fill="#8a682a" />
          <circle cx="111" cy="166" r="4.5" fill="#7a5a22" />
        </g>
      </svg>
      <div className="island-chip">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
        One Happy Island
      </div>
      <div className="island-road" aria-hidden="true" />
      <div className="island-road-line" aria-hidden="true" />
      <VehicleConvoy />
    </div>
  )
}

function BookingTrustPanel() {
  return (
    <section className="booking-benefits-card mt-6 rounded-3xl border border-border p-5 sm:p-6">
      <div className="booking-benefits-layout">
        <div className="booking-benefits-copy">
          <span className="booking-benefits-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider"><BadgeCheck className="h-3.5 w-3.5" /> Included benefits</span>
          <h3 className="text-xl font-bold">Before you choose dates</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">These are included or clearly shown before your booking request is sent.</p>
        </div>
        <div className="booking-benefits-grid">
          {compactRenterValueReasons.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="booking-benefit-item flex items-center gap-3 rounded-2xl bg-background px-4 py-3">
                <span className="booking-benefit-icon"><Icon className="h-4 w-4 shrink-0" /></span>
                <div>
                  <div className="text-sm font-semibold">{item.title}</div>
                  <div className="text-xs text-muted-foreground">{item.rank === 1 ? 'No mileage limit around Aruba.' : item.rank === 2 ? 'Pricing stays visible.' : item.rank === 3 ? 'Basic liability is included.' : 'Pickup options stay flexible.'}</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function LongTermRateCard() {
  const { whatsappHref } = useSiteContact()
  return (
    <aside className="long-term-rate-card mt-6 rounded-3xl p-4 sm:px-5 sm:py-4">
      <div className="long-term-rate-copy">
        <span className="long-term-rate-icon"><CalendarCheck className="h-6 w-6" /></span>
        <div>
          <span className="text-xs font-bold uppercase tracking-wider">Long-stay savings</span>
          <h3 className="mt-1 text-base font-bold">For long term booking, contact us for special rates.</h3>
          <p className="mt-1 text-sm opacity-80">Tell us your dates and preferred vehicle for a personalized monthly or extended-stay quote.</p>
        </div>
      </div>
      <a href={whatsappHref} target="_blank" rel="noreferrer" className="long-term-rate-action rental-ready-whatsapp" onClick={() => trackContactIntent('whatsapp', 'booking_long_term')}>
        <WhatsAppIcon className="h-5 w-5" /> Message us
      </a>
    </aside>
  )
}

function BookingMinimumNotice({ className = '', children }) {
  return (
    <div className={classNames('booking-minimum-notice rounded-2xl px-4 py-3 text-sm', className)}>
      <span className="booking-minimum-notice-icon" aria-hidden="true"><InfoIcon className="h-4 w-4" /></span>
      <p>{children}</p>
    </div>
  )
}

// The online total carries the regular card fee. Amex costs us more, and we only
// learn the card brand at payment, so the difference is announced, not added.
function AmexFeeNotice({ paymentMethod }) {
  if (paymentMethod !== 'Credit') return null
  return <p className="amex-fee-notice">Amex: 2% extra</p>
}

// Stays beside the button until the next try, with a way to reach the team.
function BookingRequestProblem({ message, className = '' }) {
  const { whatsappHref } = useSiteContact()
  return (
    <section className={classNames('booking-request-problem', className)} aria-label="Booking request problem">
      <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <strong>We could not complete your request</strong>
        <p>{message}</p>
      </div>
      <a href={whatsappHref} target="_blank" rel="noreferrer" className="last-minute-pickup-action" onClick={() => trackContactIntent('whatsapp', 'booking_request_problem')}>
        <WhatsAppIcon className="h-4 w-4" /> Message us
      </a>
    </section>
  )
}

function LastMinutePickupNotice({ className = '', placement = 'booking' }) {
  const settings = React.useContext(SiteSettingsContext)
  return (
    <div className={classNames('last-minute-pickup-notice rounded-2xl', className)}>
      <span className="last-minute-pickup-icon" aria-hidden="true"><Clock className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <strong>Last-minute request</strong>
        <p>Pickups less than two days away are not guaranteed. Message us on WhatsApp and we will confirm availability.</p>
      </div>
      <a
        href={whatsappHrefFor(settings, translateText('Hi Next Gen, I would like to confirm a last-minute car rental.', localeFromPath(window.location.pathname)))}
        target="_blank"
        rel="noreferrer"
        className="last-minute-pickup-action"
        onClick={() => trackContactIntent('whatsapp', placement)}
      >
        <WhatsAppIcon className="h-4 w-4" /> Message us
      </a>
    </div>
  )
}

// Match individual uploads so a future dashboard photo takes effect automatically.
const captivaUpload = 'K5dCw3vhnCVtKcoa2wvhnCVtrJAEwRplZ6xmyzP2sua9d380'
const rioCardPhoto = ['car-ad-kia-rio.webp', 'rio']
const fleetCardPhotos = {
  'fleet-mid-size.webp': rioCardPhoto,
  K5dCw3vhnCVtvNpRRKXM8InCK1PcjftZhGi32UYk4dX5NF0A: ['car-ad-4runner.webp', 'offroad'],
  K5dCw3vhnCVtXMkIvae7VbTnWZ9qCryKmQEvgYchaz2wGAJL: ['car-ad-jeep.webp', 'offroad'],
  K5dCw3vhnCVt6Tn5HFJKRGWwQNaxInzJBks9CdZ10g5VU6EF: ['car-ad-compact.webp', 'picanto'],
  K5dCw3vhnCVtvW114wFXM8InCK1PcjftZhGi32UYk4dX5NF0: rioCardPhoto,
  K5dCw3vhnCVtOAYTkr6dzFBf0kMUT7yLIc98eD5GV4mQWasP: ['fleet-suv.webp', 'vehicle'],
  K5dCw3vhnCVtTgT8GAZzoelWayKFOsc8vikY4Hx05fgI6MAJ: ['car-ad-full-size.webp', 'square'],
  K5dCw3vhnCVtS4OGASRPJWaKiCvxMzG1tENDuh0yHglTeYs2: ['car-ad-minivan.webp', 'wide'],
  K5dCw3vhnCVtoU7yEEvhlNRywdQExj0aSVHBqhkreugOfbAi: ['car-ad-h1.webp', 'studio'],
}

// Booking Summary: the same framed photo as the car's Fleet card, so it stays
// sharp and big instead of a tiny padded square with a smudged logo.
function SummaryCarPhoto({ car }) {
  const photo = fleetCardPhoto(car)
  const captiva = !photo && car.image?.split(/[?#]/)[0].endsWith('/' + captivaUpload)
  return (
    <div className={classNames('summary-car-media car-detail-media fleet-card-media relative overflow-hidden rounded-2xl border border-border bg-secondary', photo && `fleet-ad fleet-ad--${photo[1]}`, captiva && 'fleet-ad fleet-ad--captiva')}>
      <img src={photo ? `/assets/${photo[0]}` : car.image} alt={car.name} decoding="async" className="fleet-card-image" />
      {photo && photo[1] !== 'studio' && <img src={logo} alt="" className="fleet-ad-logo" />}
    </div>
  )
}

function fleetCardPhoto(car) {
  return fleetCardPhotos[car.image?.split(/[?#]/)[0].split('/').pop()]
}

// Loads the vehicle step's photos while the customer is still on the dates, so
// they are already there when the cars appear.
let vehicleStepPhotosLoading = false
function preloadVehicleStepPhotos(cars) {
  if (vehicleStepPhotosLoading || navigator.connection?.saveData) return
  vehicleStepPhotosLoading = true
  const photos = cars.filter((car) => car.status === 'active').map((car) => {
    const photo = fleetCardPhoto(car)
    return photo ? `/assets/${photo[0]}` : car.image
  })
  for (const src of new Set([logo, ...photos].filter(Boolean))) new Image().src = src
}

function CarCard({ car, quote = null }) {
  // quote: { label, href } shows a quote button instead of the daily price and
  // Reserve, for pages (long-term rentals) where the daily rate does not apply.
  const photo = fleetCardPhoto(car)
  const { availabilityHref } = useSiteContact()
  function openCar() {
    navigate(carPath(car.id))
  }

  function openCarFromKeyboard(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    openCar()
  }

  function stopCardNavigation(event) {
    event.stopPropagation()
  }

  return (
    <div
      role="link"
      tabIndex={0}
      aria-label={`View ${car.name}`}
      onClick={openCar}
      onKeyDown={openCarFromKeyboard}
      className="fleet-card group flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-border bg-card transition-all hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className={classNames('fleet-card-media relative overflow-hidden bg-secondary', photo && `fleet-ad fleet-ad--${photo[1]}`, car.image?.split(/[?#]/)[0].endsWith('/' + captivaUpload) && 'fleet-ad fleet-ad--captiva')}>
        <img src={photo ? `/assets/${photo[0]}` : car.image} alt={car.name} loading="lazy" decoding="async" className="fleet-card-image transition-transform duration-500 group-hover:scale-105" />
        {photo && photo[1] !== 'studio' && <img src={logo} alt="" className="fleet-ad-logo" />}
        {car.soldOut && <span className="fleet-sold-out-badge">Sold out</span>}
        <span className="fleet-card-arrow absolute right-3 top-3 inline-flex items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
          <ArrowRight className="h-3.5 w-3.5 -rotate-45" />
        </span>
      </div>
      <div className="fleet-card-body flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="fleet-card-title font-semibold">
          {carPath(car.id) !== `/cars/${car.id}`
            ? <Link to={carPath(car.id)} className="text-inherit no-underline" onClick={stopCardNavigation}>{car.name}</Link>
            : car.name}
        </h3>
        <div className="fleet-card-specs mt-3 flex flex-wrap gap-x-3 gap-y-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{car.seats} seats</span>
          <span className="flex items-center gap-1.5"><Cog className="h-3.5 w-3.5" />{car.transmission}</span>
          <span className="flex items-center gap-1.5"><DoorOpen className="h-3.5 w-3.5" />{car.doors} doors</span>
          <span className="flex items-center gap-1.5"><Car className="h-3.5 w-3.5" />{car.similarModels}</span>
        </div>
        <div className="fleet-card-footer mt-auto flex items-end justify-between gap-3 pt-5">
          {!quote && <div className="fleet-card-price font-bold text-foreground">${car.pricePerDay}<span className="text-xs font-normal text-muted-foreground sm:text-sm">/day</span></div>}
          {quote ? (
            <a
              href={quote.href}
              target="_blank"
              rel="noreferrer"
              className="fleet-card-soldout-cta"
              onClick={(event) => {
                stopCardNavigation(event)
                trackContactIntent('whatsapp', 'long_term_fleet_card')
              }}
            >
              <WhatsAppIcon className="h-4 w-4" /> {quote.label}
            </a>
          ) : car.soldOut ? (
            <a
              href={availabilityHref(car)}
              target="_blank"
              rel="noreferrer"
              className="fleet-card-soldout-cta"
              onClick={(event) => {
                stopCardNavigation(event)
                trackContactIntent('whatsapp', 'sold_out_fleet_card')
              }}
            >
              <WhatsAppIcon className="h-4 w-4" /> Contact us
            </a>
          ) : (
            <Link to={`/booking?car=${car.id}`} onClick={stopCardNavigation} className="shrink-0">
              <Button className="fleet-card-reserve rounded-full font-semibold">Reserve</Button>
            </Link>
          )}
        </div>
        {car.soldOut && !quote && <p className="mt-2 text-sm font-medium">Ask us about availability or alternatives.</p>}
      </div>
    </div>
  )
}

function CarsPage({ data }) {
  const { whatsappHref } = useSiteContact()
  const active = data.cars.filter((car) => car.status === 'active')
  const fleetContent = getFleetPageContent(localeFromPath(window.location.pathname))
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  // Phones: the intro starts as three lines with "Read more" so the cars show sooner.
  const [introOpen, setIntroOpen] = useState(false)
  const filtered = active.filter((car) => {
    const matchesCategory = category === 'All' || car.category === category
    const searchable = `${car.name} ${car.category} ${car.similarModels || ''}`.toLowerCase()
    return matchesCategory && (!search || searchable.includes(search.toLowerCase()))
  })
  return (
    <div className="fleet-page mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="fleet-intro max-w-4xl">
        <h1 className="fleet-page-title text-4xl font-bold tracking-tight sm:text-5xl">{fleetContent.heading}</h1>
        <p id="fleet-intro-text" className={classNames('fleet-intro-text mt-5 text-lg leading-8 text-muted-foreground', introOpen && 'is-open')}>
          {fleetContent.introLead}{' '}
          <strong className="font-semibold text-foreground">{fleetContent.longTerm}</strong>{' '}
          (<a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4"
            onClick={() => trackContactIntent('whatsapp', 'fleet_long_term')}
          >
            {fleetContent.longTermContact}
          </a>).{' '}
          {fleetContent.introEnd}
        </p>
        <button type="button" className="fleet-intro-more" aria-expanded={introOpen} aria-controls="fleet-intro-text" onClick={() => setIntroOpen(open => !open)}>{introOpen ? 'Show less' : 'Read more'}</button>
      </div>
      <FleetActionCards fleetContent={fleetContent} placement="fleet_action_card" />
      <div className="fleet-filters mt-10 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {categories.map((item) => (
            <Button key={item} variant={category === item ? 'default' : 'outline'} onClick={() => setCategory(item)} className="rounded-full" size="sm">{categoryLabel(item)}</Button>
          ))}
        </div>
        <div className="ml-auto w-full sm:w-64">
          <Input placeholder="Search cars..." value={search} onChange={(event) => setSearch(event.target.value)} className="rounded-full" />
        </div>
      </div>
      <div className="fleet-grid mt-10 grid gap-4 sm:gap-5 lg:gap-6">{filtered.map((car) => <CarCard key={car.id} car={car} />)}</div>
      {filtered.length === 0 && <p className="py-20 text-center text-muted-foreground">No cars match your filters.</p>}
    </div>
  )
}

function CarDetail({ id, data }) {
  const car = data.cars.find((item) => item.id === id)
  if (!car) {
    return <CarsPage data={data} />
  }
  const locale = localeFromPath(window.location.pathname)
  const guidance = getCarSeoContent(id, locale)
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Link to="/cars" className="text-sm text-muted-foreground hover:text-foreground">← Back to fleet</Link>
      <CarDetailBlock car={car} data={data} heading={getCarHeading(id, locale) || car.name} headingLevel="h1" />
      {guidance && (
        <CarGuidance title={guidance.title} paragraphs={[guidance.guide, guidance.rental]} fleetTitle={guidance.fleetTitle} fleet={guidance.fleet.filter((item) => item.id !== id)} />
      )}
    </div>
  )
}

// One vehicle: photo, name, specs, price and the Reserve button.
function CarDetailBlock({ car, data, heading, headingLevel = 'h1', first = false }) {
  const { availabilityHref } = useSiteContact()
  const photo = fleetCardPhoto(car)
  const Heading = headingLevel
  const details = [
    { icon: Users, label: `${car.seats} seats` },
    { icon: Cog, label: car.transmission },
    { icon: DoorOpen, label: `${car.doors} doors` },
    car.similarModels && { icon: Car, label: car.similarModels },
  ].filter(Boolean)
  return (
    <div className={classNames('grid gap-10 lg:grid-cols-5', headingLevel === 'h1' || first ? 'mt-6' : 'car-collection-item mt-12 border-t border-border pt-12')}>
      <div className="lg:col-span-3">
        {/* Same framed photo as the car's Fleet card, only bigger. */}
        <div className={classNames('car-detail-media fleet-card-media relative overflow-hidden rounded-3xl border border-border bg-secondary', photo && `fleet-ad fleet-ad--${photo[1]}`, !photo && car.image?.split(/[?#]/)[0].endsWith('/' + captivaUpload) && 'fleet-ad fleet-ad--captiva')}>
          <img src={photo ? `/assets/${photo[0]}` : car.image} alt={car.name} decoding="async" className="fleet-card-image" />
          {photo && photo[1] !== 'studio' && <img src={logo} alt="" className="fleet-ad-logo" />}
        </div>
      </div>
      <div className="lg:col-span-2">
        <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">{categoryLabel(car.category)}</span>
        {car.soldOut && <span className="car-detail-sold-out-badge ml-2">Sold out</span>}
        <Heading className={classNames('mt-4 font-bold tracking-tight', headingLevel === 'h1' ? 'text-4xl' : 'text-3xl')}>{heading}</Heading>
        {heading !== car.name && <p className="car-detail-name mt-2 text-lg font-semibold">{car.name}</p>}
        <p className="mt-4 text-muted-foreground">{car.description}</p>
        <div className="mt-8 grid grid-cols-2 gap-4">
          {details.map((detail) => (
            <div key={detail.label} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="rounded-xl bg-primary/15 p-2"><detail.icon className="h-4 w-4" /></div>
              <span className="text-sm font-medium">{detail.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-8 rounded-3xl border-2 border-primary bg-accent/30 p-6">
          <div className="text-sm text-muted-foreground">From</div>
          <div className="mt-1 text-4xl font-bold">${car.pricePerDay}<span className="text-base font-normal text-muted-foreground"> /day</span></div>
          {car.soldOut ? (
            <div className="mt-5">
              <a
                href={availabilityHref(car)}
                target="_blank"
                rel="noreferrer"
                className="car-detail-soldout-cta rental-ready-whatsapp"
                onClick={() => trackContactIntent('whatsapp', 'sold_out_car_detail')}
              >
                <WhatsAppIcon className="h-5 w-5" /> Contact us
              </a>
              <div className="mt-3 text-center text-sm font-medium">Ask us about availability or alternatives.</div>
            </div>
          ) : (
            <Link to={`/booking?car=${car.id}`} className="mt-5 block">
              <Button size="lg" className="w-full rounded-full text-base font-semibold">Reserve this car <ArrowRight className="ml-1 h-4 w-4" /></Button>
            </Link>
          )}
        </div>
        <div className="mt-8">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Available add-ons</h3>
          <ul className="mt-3 space-y-2">
            {data.addons.filter((addon) => !isAfterHoursAddon(addon)).map((addon) => (
              <li key={addon.id} className="flex items-center gap-2 text-sm">
                <Check className="h-4 w-4 text-primary-foreground bg-primary rounded-full p-0.5" />
                <span className="font-medium">{addon.name}</span>
                <span className="text-muted-foreground">· {addonPriceLabel(addon)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function CarGuidance({ title, paragraphs, fleetTitle, fleet }) {
  return (
    <section className="mt-14 grid gap-6 rounded-3xl border border-border bg-secondary/35 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        {paragraphs.map((text) => <p key={text} className="mt-4 leading-7 text-muted-foreground">{text}</p>)}
      </div>
      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-bold">{fleetTitle}</h3>
        <ul className="mt-4 space-y-2 text-sm">
          {fleet.map((item) => (
            <li key={item.id}>
              <Link to={item.path} className="inline-flex items-center gap-2 font-medium text-muted-foreground hover:text-foreground">
                <ArrowRight className="h-3.5 w-3.5 text-primary-foreground" />
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// A page for a group of cars, such as /cars/7-seater-suv-rental-aruba.
function CarCollectionPage({ slug, data }) {
  const content = getCarCollection(slug, localeFromPath(window.location.pathname))
  const cars = content.carIds.map((id) => data.cars.find((car) => car.id === id && car.status === 'active')).filter(Boolean)
  return (
    <div className="car-collection-page mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Link to="/cars" className="text-sm text-muted-foreground hover:text-foreground">← Back to fleet</Link>
      <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl">{content.heading}</h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">{content.intro}</p>
      {cars.map((car, index) => <CarDetailBlock key={car.id} car={car} data={data} heading={car.name} headingLevel="h2" first={index === 0} />)}
      {cars.length === 0 && <p className="py-12 text-muted-foreground">Ask us on WhatsApp about this vehicle.</p>}
      <CarGuidance title={content.guideTitle} paragraphs={[content.guide, content.rental]} fleetTitle={content.fleetTitle} fleet={content.fleet} />
    </div>
  )
}

const flightNumberPlaceholder = 'e.g. AA1234, so we can track your landing'
const airlinePlaceholder = 'e.g. American Airlines'

function FlightInput({ placeholder, ...props }) {
  return (
    <div className="booking-flight-field">
      <Input {...props} placeholder={placeholder} className="h-11 rounded-xl" />
      <span aria-hidden="true">{placeholder}</span>
    </div>
  )
}

function BookingPage({ location, data, startAtCars = false, embedded = false }) {
  const params = new URLSearchParams(location.search)
  const languageCarry = useLanguageCarry(`booking${location.search}`)
  const { carried } = languageCarry
  const addonOrder = { 'child-seat': 0, 'beach-package': 1, 'beach-cooler': 2, 'beach-chairs': 3 }
  const addonPosition = (addon) => addon.id === 'additional-driver' ? 6 : isLuggageTransferAddon(addon) ? 5 : addonOrder[addon.id] ?? 4
  const bookingAddons = data.addons.filter((addon) => !isAfterHoursAddon(addon))
    .sort((a, b) => addonPosition(a) - addonPosition(b))
  const initialLocation = pickupLocationOptions.includes(params.get('location')) ? params.get('location') : AIRPORT_SHUTTLE_PICKUP
  const initialDates = normalizeRentalDates({ pickup: params.get('pickup'), ret: params.get('return'), sameDay: allowsSameDayReturn(initialLocation) })
  const initialStep = startAtCars && initialLocation && !driverAgeValidationMessage(params.get('driverAge')) ? 2 : 1
  const [step, setStep] = useState(carried?.step ?? initialStep)
  const [maxStepReached, setMaxStepReached] = useState(carried?.maxStepReached ?? initialStep)
  const [pickup, setPickup] = useState(carried?.pickup ?? initialDates.pickup)
  const [ret, setRet] = useState(carried?.ret ?? initialDates.ret)
  const nomoraPricing = usesNomoraPricing(data.pricingSource)
  const [pickupLocation, setPickupLocation] = useState(carried?.pickupLocation ?? initialLocation)
  const [carId, setCarId] = useState(carried ? carried.carId : params.get('car') || null)
  const [selectedAddons, setSelectedAddons] = useState(carried?.selectedAddons ?? [])
  const [addonQuantities, setAddonQuantities] = useState(carried?.addonQuantities ?? {})
  const [customer, setCustomer] = useState(carried?.customer ?? {
    firstName: '',
    lastName: '',
    email: '',
    whatsappCountry: 'US',
    whatsappPhone: '',
    noWhatsapp: false,
    phoneCountry: 'US',
    phone: '',
    driverAge: params.get('driverAge') || '',
  })
  const [customerErrors, setCustomerErrors] = useState({})
  const [tripErrors, setTripErrors] = useState({})
  const [trip, setTrip] = useState(carried ? {
    ...carried.trip,
    preferredLanguage: carriedPreferredLanguage(carried.trip.preferredLanguage, carried.locale, languageCarry.locale),
  } : {
    pickupDate: initialDates.pickup,
    // Left empty on purpose: customers must pick a time themselves (Mina, Dec
    // 2026: too many requests came in at the old 8 AM default by accident).
    pickupTime: '',
    afterHoursPickup: false,
    luggageTransferPickup: false,
    luggageTransferReturn: false,
    returnDate: initialDates.ret,
    returnTime: '',
    afterHoursDropoff: false,
    pickupLocation: initialLocation,
    returnLocation: returnLocationFor(initialLocation, dropoffLocationOptions[0]),
    flightArrivalDate: initialDates.pickup,
    flightArrivalTime: '',
    flightNumber: '',
    flightNotBooked: false,
    airline: '',
    cruiseShipName: '',
    passengerCount: '1',
    luggageCount: '0',
    paymentMethod: 'Cash',
    preferredLanguage: languageNames[languageCarry.locale],
    returnAccommodationSameAsPickup: true,
    pickupAccommodationName: '',
    pickupAccommodationAddress: '',
    returnAccommodationName: '',
    returnAccommodationAddress: '',
    notes: '',
  })
  const [referralDraft, setReferralDraft] = useState(carried?.referralDraft ?? '')
  const [referralPolicy, setReferralPolicy] = useState(carried?.referralPolicy ?? null)
  useKeepForLanguage(languageCarry, { locale: languageCarry.locale, step, maxStepReached, pickup, ret, pickupLocation, carId, selectedAddons, addonQuantities, customer, trip, referralDraft, referralPolicy })
  const [referralError, setReferralError] = useState('')
  const [referralValidating, setReferralValidating] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  // The customer must tick the cancellation policy box in the review window
  // before the request can be sent. It starts unticked each time it opens.
  const [policyAgreed, setPolicyAgreed] = useState(false)
  const [policyError, setPolicyError] = useState(false)
  // Why the request did not go through. A toast is gone after 6 seconds and
  // then the form looks as if the button did nothing, so the reason also stays
  // next to the button until the customer tries again.
  const [requestProblem, setRequestProblem] = useState('')
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [confirmingAnimation, setConfirmingAnimation] = useState(false)
  const [carSelectionPulse, setCarSelectionPulse] = useState('')
  const bookingShellRef = useRef(null)
  const lastCarSelection = useRef(null)
  const formStartTrackedRef = useRef(Boolean(carried))
  const noVehicleTrackedKeyRef = useRef('')
  const bookingRequestRef = useRef(null)
  // Only a cruise passenger's pickup may come back the same day.
  const sameDay = allowsSameDayReturn(pickupLocation)
  const days = validateRentalDates(pickup, ret, { sameDay }).rentalDays
  // Nomora mode: free units and day rates come from the rental system.
  // Otherwise the stored sold-out switches decide, as before. The vehicle step
  // comes before the times, so until the customer has reached the trip step
  // only the dates are sent; from then on the times go too.
  const timesKnown = maxStepReached >= 3
  const availabilityPickup = trip.pickupDate || pickup
  const availabilityReturn = trip.returnDate || ret
  const availabilityRequest = useMemo(() => (nomoraPricing && validateRentalDates(availabilityPickup, availabilityReturn, { sameDay }).valid
    ? availabilityQuery({ pickup: availabilityPickup, ret: availabilityReturn, pickupTime: trip.pickupTime, returnTime: trip.returnTime, timesKnown })
    : null), [nomoraPricing, sameDay, availabilityPickup, availabilityReturn, trip.pickupTime, trip.returnTime, timesKnown])
  const vehicleAvailability = useVehicleAvailability(availabilityRequest)
  // The cars are known at this point (site data says Nomora is live), and the
  // next screen shows their photos.
  useEffect(() => { if (nomoraPricing) preloadVehicleStepPhotos(data.cars) }, [nomoraPricing, data.cars])
  // Nomora refused the availability read: no car can be offered. The same
  // holds while the answer is still on its way.
  const availabilityBlocked = nomoraPricing && Boolean(vehicleAvailability.error)
  const availabilityPending = nomoraPricing && Boolean(availabilityRequest) && !vehicleAvailability.answer && !vehicleAvailability.error
  const activeCars = useMemo(() => {
    const active = data.cars.filter(car => car.status === 'active')
    return nomoraPricing
      ? carsWithRemoteAvailability(active, vehicleAvailability.answer)
      : active.map(car => ({ ...car, soldOut: isCarSoldOut(car, pickup, ret) }))
  }, [data.cars, pickup, ret, nomoraPricing, vehicleAvailability.answer])
  const selectedCar = activeCars.find((car) => car.id === carId)
  // A picked car with no free unit at the customer's own times stays picked:
  // Nomora takes that request as an inquiry and the team follows up.
  const keepsPickedCar = nomoraPricing && timesKnown
  useEffect(() => { if (selectedCar?.soldOut && !keepsPickedCar) setCarId(null) }, [selectedCar?.soldOut, keepsPickedCar])
  const selectedAddonQuoteDetails = useMemo(() => buildBookingAddonDetails({
    addons: data.addons,
    selectedAddonIds: selectedAddons,
    addonQuantities,
    trip,
    settings: data.settings,
    days,
  }), [selectedAddons, data.addons, trip.pickupTime, trip.returnTime, trip.afterHoursPickup, trip.afterHoursDropoff, trip.luggageTransferPickup, trip.luggageTransferReturn, data.settings.afterHoursFee, addonQuantities, days])
  const quoteOptions = useMemo(() => ({
    referral: referralPolicy,
    pickupDate: trip.pickupDate || pickup,
    pickupTime: trip.pickupTime,
    returnDate: trip.returnDate || ret,
    returnTime: trip.returnTime,
    returnLocation: trip.returnLocation,
    pickupLocation: trip.pickupLocation,
    serviceSettings: data.settings,
    driverAge: customer.driverAge,
    paymentMethod: trip.paymentMethod,
    addonDetails: selectedAddonQuoteDetails,
    chargeTaxForCashPayments: data.settings.chargeTaxForCashPayments !== false,
    minimumRentalCharge: data.settings.minimumRentalCharge ?? 185,
  }), [referralPolicy, trip.pickupDate, pickup, trip.pickupTime, trip.returnDate, ret,
    trip.returnTime, trip.returnLocation, trip.pickupLocation, data.settings.hotelDeliveryFee, data.settings.hotelDeliveryIncluded, data.settings.hotelCollectionFee, data.settings.hotelCollectionIncluded, data.settings.hotelServiceSeasons, customer.driverAge, trip.paymentMethod,
    selectedAddonQuoteDetails, data.settings.chargeTaxForCashPayments, data.settings.minimumRentalCharge])
  const localQuote = useMemo(() => calculateRentalQuote({ ...quoteOptions, car: selectedCar }), [quoteOptions, selectedCar])
  // Nomora mode: the Worker prices the trip. The request is rebuilt whenever
  // anything that moves the price changes; the hook debounces the call.
  const remoteTrip = useMemo(() => (nomoraPricing && selectedCar && days >= 1 ? remoteQuoteTrip({
    carId: selectedCar.id,
    pickupDate: trip.pickupDate || pickup,
    pickupTime: trip.pickupTime,
    returnDate: trip.returnDate || ret,
    returnTime: trip.returnTime,
    pickupLocation: trip.pickupLocation,
    returnLocation: trip.returnLocation,
    driverAge: customer.driverAge,
    paymentMethod: trip.paymentMethod,
    addons: selectedAddons,
    addonQuantities,
    luggageTransferPickup: trip.luggageTransferPickup,
    luggageTransferReturn: trip.luggageTransferReturn,
    referralCode: referralPolicy?.code || '',
  }) : null), [nomoraPricing, selectedCar?.id, days, trip.pickupDate, pickup, trip.pickupTime, trip.returnDate, ret, trip.returnTime,
    trip.pickupLocation, trip.returnLocation, customer.driverAge, trip.paymentMethod, selectedAddons, addonQuantities,
    trip.luggageTransferPickup, trip.luggageTransferReturn, referralPolicy?.code])
  const remoteQuote = useRemoteQuote(remoteTrip)
  const quote = nomoraPricing
    ? remoteQuote.answer?.quote || pendingRemoteQuote({ minimumRentalCharge: data.settings.minimumRentalCharge ?? 185, actualRentalDays: days })
    : localQuote
  const quoteAddonDetails = nomoraPricing ? remoteQuote.answer?.addonDetails || [] : selectedAddonQuoteDetails
  // True while the price on screen is not yet the price of the trip as entered.
  const priceUpdating = nomoraPricing && Boolean(remoteTrip) && !remoteQuote.current && !remoteQuote.error
  const priceError = nomoraPricing && Boolean(remoteTrip) ? remoteQuote.error : ''
  const total = selectedCar ? quote.subtotal : 0
  const tax = selectedCar ? quote.estimatedTax : 0
  const grandTotal = selectedCar ? quote.total : 0
  const available = activeCars.filter((car) => !car.soldOut && isCarAvailable(car.id, pickup, ret, data.bookings, data.blocks))
  const selectionCars = activeCars.filter((car) => car.soldOut || isCarAvailable(car.id, pickup, ret, data.bookings, data.blocks))
  const needsFlightDetails = /airport|office walk-in|rental office/i.test(trip.pickupLocation)
  const airportPickup = trip.pickupLocation === AIRPORT_SHUTTLE_PICKUP
  const needsPassengerCount = tripUsesPassengerShuttle(trip)
  const needsLuggageCount = needsPassengerCount || trip.luggageTransferPickup || trip.luggageTransferReturn
  const needsPickupAccommodation = /hotel\/airbnb/i.test(trip.pickupLocation)
  const needsReturnAccommodation = /hotel\/airbnb/i.test(trip.returnLocation)
  const whatsappCountry = customer.whatsappCountry
  const phoneCountry = customer.phoneCountry
  const whatsappDigits = phoneDigitsFor(whatsappCountry)
  const phoneDigits = phoneDigitsFor(phoneCountry)
  const whatsappExample = phoneExampleFor(whatsappCountry)
  const phoneExample = phoneExampleFor(phoneCountry)
  const eligiblePickupTimes = new Set(eligiblePickupTimeOptions(trip.pickupDate, trip.afterHoursPickup).map(option => option.value))
  const pickupTimeOptions = bookingTimeOptions.filter(option => eligiblePickupTimes.has(option.value))
  const returnTimeOptions = bookingTimeOptions.filter(option => returnTimeFollowsPickup({ ...trip, returnTime: option.value }))
  const lastMinutePickupDate = step === 1 ? pickup : trip.pickupDate
  const lastMinutePickup = isShortLeadPickup(lastMinutePickupDate) || isLastMinutePickup(lastMinutePickupDate, trip.pickupTime, 16)

  function bookingAnalyticsParams(extra = {}) {
    return {
      step,
      step_name: bookingStepLabels[step],
      pickup_date: pickup,
      return_date: ret,
      pickup_location: pickupLocation,
      return_location: trip.returnLocation,
      duration_days: days,
      vehicle_id: selectedCar?.id,
      vehicle_name: selectedCar?.name,
      vehicle_category: selectedCar?.category,
      addon_count: selectedAddons.length,
      value: grandTotal,
      currency: 'USD',
      ...extra,
    }
  }

  useEffect(() => {
    if (formStartTrackedRef.current) return
    formStartTrackedRef.current = true
    trackEvent('booking_form_start', bookingAnalyticsParams({
      source: embedded ? 'embedded_home_search' : startAtCars ? 'home_search_results' : 'booking_page',
    }))
  }, [])

  useEffect(() => { setSummaryOpen(false); setRequestProblem('') }, [step])

  // Nomora mode: a code can stop applying when the dates or the car change.
  // The quote says so; the code comes off and the panel explains why.
  useEffect(() => {
    if (!nomoraPricing || !remoteQuote.current || !referralPolicy) return
    const answer = remoteQuote.answer
    if (answer.referralError) {
      setReferralPolicy(null)
      setReferralError(answer.referralError)
    } else if (answer.referral && answer.referral.code === referralPolicy.code && answer.referral.discountEnabled !== referralPolicy.discountEnabled) {
      setReferralPolicy(answer.referral)
    }
  }, [nomoraPricing, remoteQuote.current, remoteQuote.answer])

  useEffect(() => {
    trackEvent('booking_step_viewed', bookingAnalyticsParams({
      step_name: bookingStepLabels[step],
      max_step_reached: maxStepReached,
    }))
  }, [step])

  useEffect(() => {
    if (step !== 2 || available.length > 0) return
    const key = `${pickup}|${ret}|${pickupLocation}`
    if (noVehicleTrackedKeyRef.current === key) return
    noVehicleTrackedKeyRef.current = key
    trackEvent('booking_no_vehicle_available', bookingAnalyticsParams({
      reason: 'date_inventory_unavailable',
      available_count: 0,
    }))
  }, [step, available.length, pickup, ret, pickupLocation])

  useEffect(() => {
    window.requestAnimationFrame(() => {
      const target = bookingShellRef.current
      if (!target) return
      const offset = window.innerWidth < 768 ? 88 : 96
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset)
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top, left: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    })
  }, [step])

  function goToStep(nextStep) {
    setStep(nextStep)
    setMaxStepReached((current) => Math.max(current, nextStep))
  }

  function trackStepCompleted(completedStep, extra = {}) {
    trackEvent('booking_step_completed', bookingAnalyticsParams({
      step: completedStep,
      step_name: bookingStepLabels[completedStep],
      next_step: Math.min(completedStep + 1, bookingSteps.length),
      next_step_name: bookingStepLabels[Math.min(completedStep + 1, bookingSteps.length)],
      ...extra,
    }))
  }

  function chooseCar(car, displayedDailyRate) {
    const nextId = car.id
    setCarId(nextId)
    lastCarSelection.current = { carId: nextId, pickup, ret }
    trackEvent('select_item', {
      item_id: nextId,
      item_name: car?.name,
      item_category: car?.category,
      value: car?.pricePerDay,
      currency: 'USD',
      pickup_date: pickup,
      return_date: ret,
      duration_days: days,
      available_count: available.length,
    }, { googleParams: {
      vehicle_id: nextId,
      vehicle_name: car.name,
      vehicle_category: car.category,
      value: displayedDailyRate,
      displayed_daily_rate: displayedDailyRate,
      displayed_total: nomoraPricing ? undefined : calculateRentalQuote({ ...quoteOptions, car }).total,
    } })
    setCarSelectionPulse('')
    window.requestAnimationFrame(() => {
      setCarSelectionPulse(nextId)
      window.setTimeout(() => {
        setCarSelectionPulse((current) => (current === nextId ? '' : current))
      }, 520)
    })
    // Tapping a car is the choice: go straight on to the trip step instead of
    // waiting for a separate Next tap.
    continueFromCars(car)
  }

  function focusFirstBookingError() {
    requestAnimationFrame(() => {
      const field = bookingShellRef.current?.querySelector('[data-field-error="true"]')
      const control = field?.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])') ?? field?.querySelector('button:not([disabled])')
      if (!control) return
      control.focus({ preventScroll: true })
      field.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
  }

  function setBookingPhone(field, countryField, value) {
    if (value.trimStart().startsWith('+')) {
      const parser = new AsYouType()
      parser.input(value)
      const parsed = parser.getNumber()
      if (parsed?.country && parsed.isPossible() && parsed.number === '+' + onlyDigits(value)) {
        setCustomerField({ [countryField]: parsed.country, [field]: parsed.nationalNumber })
        return
      }
      setCustomerField({ [field]: value.trimStart() })
      return
    }
    setCustomerField({ [field]: onlyDigits(value) })
  }

  function pasteBookingPhone(event, field, countryField) {
    const text = event.clipboardData.getData('text').trim()
    const input = event.currentTarget
    if (input.value && (input.selectionStart !== 0 || input.selectionEnd !== input.value.length)) return
    if (!text || /[^+()0-9.\s-]/.test(text)) return
    const digits = onlyDigits(text)
    const national = parsePhoneNumberFromString(digits, customer[countryField])
    if (!text.startsWith('+') && national?.isValid() && national.nationalNumber === digits) return
    const international = parsePhoneNumberFromString('+' + digits)
    if (international?.country && international.isValid() && international.number === '+' + digits) {
      event.preventDefault()
      setCustomerField({ [countryField]: international.country, [field]: international.nationalNumber })
    }
  }

  function setCustomerField(patch, clearKeys = Object.keys(patch)) {
    setCustomer((current) => ({ ...current, ...patch }))
    setCustomerErrors((current) => {
      const next = { ...current }
      clearKeys.forEach((key) => delete next[key])
      if (['pickupLocation', 'returnLocation', 'luggageTransferPickup', 'luggageTransferReturn'].some(key => Object.hasOwn(patch, key))) delete next.luggageCount
      return next
    })
  }

  // A new pickup location decides whether the car may come back the same day,
  // and a cruise passenger's return location follows it back to the terminal.
  // On the first step the untouched default dates become a day trip too; later
  // the customer has already confirmed their dates, so they stay.
  function choosePickupLocation(value, { keepDates = false } = {}) {
    const nextSameDay = allowsSameDayReturn(value)
    const nextRet = !keepDates ? datesForPickupLocation({ pickup, ret, sameDay: nextSameDay }).ret
      : !nextSameDay && ret === pickup ? minimumReturnDate(pickup) : ret
    setPickupLocation(value)
    setRet(nextRet)
    setTripField({ pickupLocation: value, returnLocation: returnLocationFor(value, trip.returnLocation), returnDate: nextRet })
  }

  function setTripField(patch, clearKeys = Object.keys(patch)) {
    setTrip((current) => withValidReturnTime({ ...current, ...patch }))
    setTripErrors((current) => {
      const next = { ...current }
      clearKeys.forEach((key) => delete next[key])
      if (['pickupLocation', 'returnLocation', 'luggageTransferPickup', 'luggageTransferReturn'].some(key => Object.hasOwn(patch, key))) delete next.luggageCount
      if ('pickupLocation' in patch || 'returnLocation' in patch) delete next.passengerCount
      return next
    })
  }

  function setAddonChecked(id, checked) {
    const addon = data.addons.find((item) => item.id === id)
    trackEvent('booking_addon_selected', {
      addon_id: id,
      addon_name: addon?.name,
      checked,
      value: addon?.pricePerDay || 0,
      currency: 'USD',
      vehicle_id: selectedCar?.id,
      vehicle_category: selectedCar?.category,
      duration_days: days,
    })
    setSelectedAddons((items) => {
      const withoutAddon = items.filter((item) => item !== id)
      return checked ? [...withoutAddon, id] : withoutAddon
    })
    setAddonQuantities((items) => {
      const next = { ...items }
      if (checked && addonShowsQuantity(addon)) next[id] = next[id] || 1
      if (!checked) delete next[id]
      return next
    })
  }

  function setAddonQuantity(id, quantity) {
    const addon = data.addons.find((item) => item.id === id)
    const nextQuantity = addonQuantity(addon, quantity)
    trackEvent('booking_addon_quantity_changed', {
      addon_id: id,
      addon_name: addon?.name,
      quantity: nextQuantity,
      vehicle_id: selectedCar?.id,
      duration_days: days,
      value: buildAddonDetail(addon, days, { quantity: nextQuantity })?.total ?? 0,
      currency: 'USD',
    })
    setAddonQuantities((items) => ({ ...items, [id]: nextQuantity }))
  }

  function validateDriverAge() {
    const message = driverAgeValidationMessage(customer.driverAge)
    if (!message) return true
    setCustomerErrors((current) => ({ ...current, driverAge: message }))
    setStep(1)
    data.toast(message, 'error')
    return false
  }

  function continueFromTrip() {
    if (!validateDriverAge() || !validateTripDetails()) return
    trackStepCompleted(3)
    goToStep(4)
  }

  function continueFromDates() {
    if (!pickupLocation) {
      setTripErrors(current => ({ ...current, pickupLocation: 'Select pickup location' }))
      focusFirstBookingError()
      return
    }
    if (!validateDriverAge()) return
    if (!validateRentalDates(pickup, ret, { sameDay }).valid) {
      trackEvent('booking_validation_failed', bookingAnalyticsParams({
        step: 1,
        step_name: bookingStepLabels[1],
        reason: 'invalid_dates',
      }))
      data.toast('The return date must be at least 1 day after pickup.', 'error')
      return
    }
    setTrip((current) => withValidReturnTime({
      ...current,
      pickupDate: pickup,
      // A chosen time that is no longer possible on the new date is cleared,
      // never swapped for another time the customer did not pick.
      pickupTime: eligiblePickupTimeOptions(pickup, current.afterHoursPickup).some((option) => option.value === current.pickupTime)
        ? current.pickupTime
        : '',
      returnDate: ret,
      pickupLocation,
      flightArrivalDate: current.flightArrivalDate || pickup,
    }))
    trackEvent('booking_dates_selected', {
      pickup_date: pickup,
      return_date: ret,
      pickup_location: pickupLocation,
      duration_days: days,
    })
    // Nomora mode: a new booking has started, so the receipt of the last one
    // is dropped from memory and from session storage.
    if (nomoraPricing) {
      clearNomoraReceipt(browserSessionStorage())
      data.forgetNomoraReceipt()
    }
    trackStepCompleted(1, {
      available_count: available.length,
    })
    goToStep(2)
  }

  function validateCustomerDetails() {
    const errors = {}
    if (!customer.firstName.trim()) errors.firstName = 'First name is required.'
    if (!customer.lastName.trim()) errors.lastName = 'Last name is required.'
    if (!customer.email.trim()) {
      errors.email = 'Email is required.'
    } else if (!validEmail(customer.email)) {
      errors.email = 'Enter a valid email address.'
    }
    if (!customer.noWhatsapp) {
      if (!onlyDigits(customer.whatsappPhone)) {
        errors.whatsappPhone = 'WhatsApp phone is required.'
      } else if (!whatsappCountry) {
        errors.whatsappPhone = 'Choose the country for this phone number.'
      } else if (customer.whatsappPhone.startsWith('+') || !isValidNationalPhone(customer.whatsappPhone, whatsappCountry)) {
        errors.whatsappPhone = `Enter a valid WhatsApp number for ${countryNameFor(whatsappCountry)}${whatsappExample ? `, for example ${whatsappExample}` : ''}.`
      }
    }
    if (customer.noWhatsapp) {
      if (!onlyDigits(customer.phone)) {
        errors.phone = 'Phone number is required when WhatsApp is not available.'
      } else if (!phoneCountry) {
        errors.phone = 'Choose the country for this phone number.'
      } else if (customer.phone.startsWith('+') || !isValidNationalPhone(customer.phone, phoneCountry)) {
        errors.phone = `Enter a valid phone number for ${countryNameFor(phoneCountry)}${phoneExample ? `, for example ${phoneExample}` : ''}.`
      }
    }
    setCustomerErrors(errors)
    if (Object.keys(errors).length > 0) {
      trackEvent('booking_validation_failed', bookingAnalyticsParams({
        step: 5,
        step_name: bookingStepLabels[5],
        reason: 'customer_details_invalid',
        field_count: Object.keys(errors).length,
        fields: Object.keys(errors).join(','),
      }))
      focusFirstBookingError()
      data.toast('Please fix the highlighted fields.', 'error')
      return false
    }
    return true
  }

  function continueFromCustomer() {
    reviewBooking()
  }

  function validateTripDetails() {
    const errors = { ...returnAccommodationErrors(trip) }
    if (!trip.pickupDate) errors.pickupDate = 'Pickup date is required.'
    if (!trip.pickupTime) errors.pickupTime = 'Please select a pickup time.'
    if (trip.pickupDate && trip.pickupTime && !hasMinimumPickupLeadTime(trip.pickupDate, trip.pickupTime)) {
      errors.pickupTime = 'Pickup time must be at or after the current time rounded up to the next half-hour.'
    }
    if (!trip.returnDate) errors.returnDate = 'Return date is required.'
    if (!trip.returnTime) errors.returnTime = 'Please select a return time.'
    else if (!returnTimeFollowsPickup(trip)) errors.returnTime = 'Return time must be later than the pickup time.'
    if (!trip.pickupLocation) errors.pickupLocation = 'Pickup location is required.'
    if (!trip.returnLocation) errors.returnLocation = 'Return location is required.'
    if (trip.pickupDate && trip.returnDate && !validateRentalDates(trip.pickupDate, trip.returnDate, { sameDay }).valid) {
      errors.returnDate = 'Return date must be at least 1 day after pickup.'
    }
    const addressPrompt = 'Select the hotel from the suggestions or enter its street address.'
    if (needsPickupAccommodation && !trip.pickupAccommodationAddress.trim()) {
      errors.pickupAccommodationName = addressPrompt
    }
    if (errors.returnAccommodationAddress) {
      if (!accommodationDetails(trip).returnAccommodationSameAsPickup) errors.returnAccommodationName = addressPrompt
      delete errors.returnAccommodationAddress
    }
    if (needsPassengerCount && trip.passengerCount !== '' && (!Number.isInteger(Number(trip.passengerCount)) || Number(trip.passengerCount) < 1)) {
      errors.passengerCount = 'Passenger count must be at least 1.'
    }
    const luggageError = needsLuggageCount ? luggageCountError(trip) : ''
    if (luggageError) errors.luggageCount = luggageError
    setTripErrors(errors)
    if (Object.keys(errors).length > 0) {
      trackEvent('booking_validation_failed', bookingAnalyticsParams({
        step: 3,
        step_name: bookingStepLabels[3],
        reason: 'trip_details_invalid',
        field_count: Object.keys(errors).length,
        fields: Object.keys(errors).join(','),
      }))
      setStep(3)
      focusFirstBookingError()
      data.toast('Please fix the highlighted fields.', 'error')
      return false
    }
    return true
  }

  function editReferralCode(event) {
    const draft = event.target.value.toUpperCase()
    setReferralDraft(draft)
    setReferralError('')
    setRequestProblem('')
    // The applied policy drives both the quote and the booking payload.
    if (referralPolicy && normalizeReferralCode(draft) !== referralPolicy.code) setReferralPolicy(null)
  }

  async function applyReferralCode() {
    setReferralValidating(true); setReferralError(''); setRequestProblem('')
    try {
      const policy = await validateReferralCode(referralDraft, nomoraPricing && remoteTrip ? { ...remoteTrip, referralCode: '' } : null)
      setReferralDraft(policy.code); setReferralPolicy(policy)
    } catch (error) {
      setReferralPolicy(null); setReferralError(error.message || 'Unable to apply code. Please try again.')
    } finally { setReferralValidating(false) }
  }

  function showRequestProblem(message) {
    setRequestProblem(message)
    data.toast(message, 'error')
  }

  // The team hears about it too, so they can call the customer.
  function reportProblem(stage, { message, code, status }) {
    reportBookingProblem({
      stage, message, code, status,
      requestId: bookingRequestRef.current?.id,
      trip: {
        vehicle: selectedCar?.name,
        pickup: `${trip.pickupDate} ${trip.pickupTime}`,
        ret: `${trip.returnDate} ${trip.returnTime}`,
        pickupLocation: trip.pickupLocation,
        returnLocation: trip.returnLocation,
        total: quote.pending ? '' : formatCurrency(grandTotal),
      },
      customer: {
        name: `${customer.firstName} ${customer.lastName}`,
        email: customer.email,
        phone: customer.noWhatsapp ? fullPhoneForCountry(phoneCountry, customer.phone) : fullPhoneForCountry(whatsappCountry, customer.whatsappPhone),
      },
    })
  }

  function validateAppliedReferral() {
    if (referralValidating || (referralDraft.trim() && normalizeReferralCode(referralDraft) !== referralPolicy?.code)) {
      const message = 'Apply or remove your promo or referral code before continuing.'
      setReferralError(message); showRequestProblem(message); return false
    }
    return true
  }

  // Nomora mode: a request goes out only with the price of the trip as it
  // stands, so the customer never confirms a total that is still loading.
  function validateCurrentPrice() {
    if (!nomoraPricing) return true
    if (availabilityBlocked) {
      showRequestProblem(vehicleAvailability.error)
      reportProblem('price', { ...failureDetails(vehicleAvailability.failure), message: vehicleAvailability.error })
      return false
    }
    if (remoteQuote.current) {
      if (quote.bookingRulesOutcome !== 'block') return true
      showRequestProblem('These dates and times cannot be requested online. Please contact us and we will help you.')
      return false
    }
    if (priceError) {
      reportProblem('price', { ...failureDetails(remoteQuote.failure), message: priceError })
      remoteQuote.retry()
    }
    showRequestProblem(priceError || 'The price is still updating. Please try again in a moment.')
    return false
  }

  function reviewBooking() {
    if (!selectedCar) return
    setRequestProblem('')
    if (!validateAppliedReferral() || !validateDriverAge() || !validateTripDetails() || !validateCustomerDetails() || !validateCurrentPrice()) return
    trackStepCompleted(5, {
      review_opened: true,
    })
    trackEvent('begin_checkout', {
      currency: 'USD',
      value: grandTotal,
      items: [{ item_id: selectedCar.id, item_name: selectedCar.name, item_category: selectedCar.category }],
    })
    trackEvent('booking_review_opened', {
      vehicle_id: selectedCar.id,
      vehicle_category: selectedCar.category,
      duration_days: days,
      addon_count: selectedAddons.length,
      value: grandTotal,
      currency: 'USD',
    })
    setPolicyAgreed(false)
    setPolicyError(false)
    setReviewOpen(true)
  }

  async function confirmBooking() {
    if (!selectedCar) return
    setRequestProblem('')
    // Messages and marked fields are on the page, behind the review window.
    if (!validateAppliedReferral() || !validateDriverAge() || !validateTripDetails() || !validateCustomerDetails() || !validateCurrentPrice()) {
      setReviewOpen(false)
      return
    }
    // Every booking must tick the cancellation policy box (Mina, Dec 26 2026).
    if (!policyAgreed) {
      setPolicyError(true)
      // On phones the box can sit below the fold of the review window: bring
      // it into view so the red message is seen.
      // The red message is centered after it has rendered.
      document.getElementById('booking-policy-agree')?.focus({ preventScroll: true })
      setTimeout(() => document.getElementById('booking-policy-agree-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50)
      trackEvent('booking_validation_failed', bookingAnalyticsParams({ step: 5, step_name: bookingStepLabels[5], reason: 'cancellation_policy_not_agreed', field_count: 1, fields: 'cancellationPolicyAccepted' }))
      return
    }
    trackEvent('booking_confirm_clicked', bookingAnalyticsParams({
      vehicle_id: selectedCar.id,
      vehicle_category: selectedCar.category,
    }))
    setConfirmingAnimation(true)
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      await new Promise((resolve) => setTimeout(resolve, 520))
    }
    setReviewOpen(false)
    setSubmitting(true)
    const addonDetails = quoteAddonDetails
    const carTotal = quote.vehicleRentalTotal
    const addonTotalPrice = quote.addonTotal
    // Nomora mode: the id is the booking's Idempotency-Key. It is kept, in
    // session storage too, until a booking comes back, so a retry or a reload
    // sends the same id and cannot book twice.
    if (nomoraPricing && !bookingRequestRef.current) {
      bookingRequestRef.current = pendingBooking(browserSessionStorage(), () => crypto.randomUUID().slice(0, 12), () => createMetaEventId('booking-lead'))
    }
    const booking = {
      id: nomoraPricing ? bookingRequestRef.current.id : crypto.randomUUID().slice(0, 12),
      carId: selectedCar.id,
      vehicleName: selectedCar.name,
      vehicleCategory: selectedCar.category,
      vehicleImage: selectedCar.image,
      vehicleSimilarModels: selectedCar.similarModels,
      vehiclePricePerDay: selectedCar.pricePerDay,
      pickupDate: trip.pickupDate,
      pickupTime: trip.pickupTime,
      returnDate: trip.returnDate,
      returnTime: trip.returnTime,
      pickupLocation: trip.pickupLocation,
      returnLocation: trip.returnLocation,
      addons: addonDetails.map((addon) => addon.id),
      addonQuantities,
      luggageTransferPickup: trip.luggageTransferPickup,
      luggageTransferReturn: trip.luggageTransferReturn,
      afterHoursPickup: isAfterHoursTime(trip.pickupTime),
      afterHoursDropoff: isAfterHoursTime(trip.returnTime),
      customerName: `${customer.firstName} ${customer.lastName}`,
      customerFirstName: customer.firstName,
      customerLastName: customer.lastName,
      customerEmail: customer.email,
      customerWhatsapp: customer.noWhatsapp ? undefined : fullPhoneForCountry(whatsappCountry, customer.whatsappPhone),
      customerPhone: customer.noWhatsapp ? fullPhoneForCountry(phoneCountry, customer.phone) : undefined,
      driverAge: customer.driverAge || undefined,
      flightArrivalDate: trip.flightArrivalDate || undefined,
      flightArrivalTime: trip.flightArrivalTime || undefined,
      flightNumber: airportPickup && trip.flightNotBooked ? undefined : trip.flightNumber.trim() || undefined,
      flightNotBooked: airportPickup && trip.flightNotBooked,
      airline: airportPickup && trip.flightNotBooked ? undefined : trip.airline.trim() || undefined,
      cruiseShipName: hasCruiseTerminal(trip) ? trip.cruiseShipName.trim() || undefined : undefined,
      passengerCount: needsPassengerCount ? Number(trip.passengerCount || 1) : undefined,
      luggageCount: needsLuggageCount ? Number(trip.luggageCount || 0) : undefined,
      paymentMethod: trip.paymentMethod,
      preferredLanguage: trip.preferredLanguage,
      notes: trip.notes.trim() || undefined,
      cancellationPolicyAccepted: true,
      pickupAccommodationName: needsPickupAccommodation ? trip.pickupAccommodationName || undefined : undefined,
      pickupAccommodationAddress: needsPickupAccommodation ? trip.pickupAccommodationAddress || undefined : undefined,
      ...accommodationDetails(trip),
      days: quote.actualRentalDays,
      actualRentalDays: quote.actualRentalDays,
      vehicleDaysTotal: quote.vehicleDaysTotal,
      minimumRentalCharge: quote.minimumRentalCharge,
      minimumChargeAdjustment: quote.minimumChargeAdjustment,
      minimumChargeApplied: quote.minimumChargeApplied,
      carTotal,
      hourlyRate: quote.hourlyRate,
      gracePeriodHours: quote.gracePeriodHours,
      freeGraceHours: quote.freeGraceHours,
      billableExtraHours: quote.billableExtraHours,
      hourlyTotal: quote.hourlyTotal,
      hourlyDailyMaximumApplied: quote.hourlyDailyMaximumApplied,
      hotelPickupFee: quote.hotelPickupFee,
      hotelDeliveryFee: quote.hotelDeliveryFee,
      under25FeePerDay: quote.under25FeePerDay,
      under25FeeTotal: quote.under25FeeTotal,
      addonTotalPrice,
      addonDetails,
      creditCardFee: quote.creditCardFee,
      referralCode: referralPolicy?.code || undefined,
      quotedVehicleDiscount: referralPolicy ? quote.vehicleDiscount : undefined,
      pricingLineItems: quote.lineItems,
      subtotalPrice: total,
      estimatedTax: tax,
      totalPrice: grandTotal,
      status: 'pending',
      createdAt: new Date().toISOString(),
      analyticsClientId: getAnalyticsClientId() || undefined,
      attribution: getAttributionSnapshot() || undefined,
    }
    try {
      // Nomora mode: one lead event id per pending booking, so a retry after a
      // lost answer reports the same event the server already sent.
      const metaEventId = nomoraPricing ? bookingRequestRef.current.metaEventId : createMetaEventId('booking-lead')
      const metaTracking = getMetaTrackingSnapshot({ eventId: metaEventId })
      const saved = await data.saveBookingRequest(booking, metaTracking)
      const selection = lastCarSelection.current
      const matchesSelection = selection?.carId === saved.carId && selection.pickup === saved.pickupDate && selection.ret === saved.returnDate
      trackEvent('generate_lead', {
        booking_id: saved.id,
        vehicle_id: saved.carId,
        vehicle_name: saved.vehicleName,
        vehicle_category: saved.vehicleCategory,
        duration_days: saved.days,
        pickup_date: saved.pickupDate,
        return_date: saved.returnDate,
        pickup_location: saved.pickupLocation,
        return_location: saved.returnLocation,
        addon_count: saved.addons?.length || 0,
        value: saved.totalPrice,
        currency: 'USD',
      }, { eventId: metaEventId, googleParams: { matches_car_selection: matchesSelection ? 'yes' : 'no' } })
      if (isNomoraBooking(saved)) {
        // A definite answer: the request id is done, and the receipt goes into
        // its own storage entry so a reload of the confirmation still shows it.
        bookingRequestRef.current = null
        clearPendingBooking(browserSessionStorage())
        saveNomoraReceipt(browserSessionStorage(), saved)
      }
      data.toast(promisesRequestEmail(saved) ? 'Booking received. Final confirmation will be emailed within 24 hours.' : 'Request received. Our team will contact you to confirm availability.')
      navigate(`/booking/confirmed?id=${saved.id}`)
    } catch (error) {
      // No definite answer, or a refusal: the request id stays, whatever the
      // refusal was. If Nomora already holds a booking under it, a changed
      // request is refused (IDEMPOTENCY_KEY_REUSED) and the customer is told
      // to contact the office; no new id is started here.
      if (nomoraPricing && error.code === 'PRICE_CHANGED') remoteQuote.adopt(error.body)
      if (nomoraPricing && (String(error.code || '').startsWith('PROMO_') || error.code === 'DISCOUNT_CHANGED')) remoteQuote.retry()
      trackEvent('booking_submit_failed', {
        vehicle_id: selectedCar.id,
        vehicle_category: selectedCar.category,
        step: 5,
        step_name: bookingStepLabels[5],
        error_message: String(error.message || 'unknown').slice(0, 120),
      })
      showRequestProblem(error.message || 'We could not send the booking request. Please try again.')
      reportProblem('send', error)
    } finally {
      setSubmitting(false)
      setConfirmingAnimation(false)
    }
  }

  // Called with the car just tapped (its state update has not landed yet) or,
  // from the Next buttons, with the car already picked.
  function continueFromCars(car = selectedCar) {
    if (!car || (car.soldOut && !keepsPickedCar) || availabilityBlocked || availabilityPending || !validateDriverAge()) return
    trackEvent('booking_trip_step_reached', { vehicle_id: car.id, value: car.id === selectedCar?.id ? grandTotal : undefined, currency: 'USD' })
    trackStepCompleted(2, {
      vehicle_id: car.id,
      vehicle_category: car.category,
      available_count: available.length,
    })
    goToStep(3)
  }

  function continueFromAddons() {
    const luggageError = needsLuggageCount ? luggageCountError(trip) : ''
    if (luggageError) { setTripErrors(current => ({ ...current, luggageCount: luggageError })); data.toast(luggageError, 'error'); return }
    trackStepCompleted(4, {
      selected_addons_count: selectedAddons.length,
    })
    trackEvent('booking_customer_step_reached', {
      vehicle_id: selectedCar?.id,
      selected_addons_count: selectedAddons.length,
      value: grandTotal,
      currency: 'USD',
    })
    goToStep(5)
  }

  const priceStatus = priceUpdating ? 'Updating price…' : priceError
  // The Jeep has a 3-day minimum: a shorter trip is priced as 3 days, so say so
  // next to the price instead of only on the car's own page.
  const minimumDaysNote = quote.minimumDaysApplied
    ? `This vehicle has a ${quote.minimumRentalDays}-day minimum rental, so your ${quote.requestedRentalDays}-day trip is charged as ${quote.minimumRentalDays} days.`
    : ''
  const priceNotes = nomoraPricing ? [
    ...(remoteQuote.current ? [
      cardFeeNotice(quote),
      ...(remoteQuote.answer?.notices || []).filter((notice) => notice.code === 'ADDON_UNAVAILABLE').map(() => 'One of the selected extras is not available for this vehicle and was left out of the total.').slice(0, 1),
      ...(remoteQuote.answer?.notices || []).filter((notice) => notice.code === 'RULE_UNPRICED' && notice.message).map((notice) => notice.message),
      quote.bookingRulesOutcome === 'block' ? 'These dates and times cannot be requested online. Please contact us and we will help you.' : '',
    ] : []),
    selectedCar?.soldOut && keepsPickedCar && !priceError ? 'This vehicle may not be free at your times. You can still send the request and our team will contact you.' : '',
  ].filter(Boolean) : []

  const stepNavigation = {
    1: { showBack: false, onNext: continueFromDates, nextDisabled: days < 1 },
    2: { onBack: () => setStep(1), onNext: () => continueFromCars(), nextDisabled: !carId || availabilityBlocked || availabilityPending },
    3: { onBack: () => setStep(2), onNext: continueFromTrip },
    4: { onBack: () => setStep(3), onNext: continueFromAddons },
    5: { onBack: () => setStep(4), onNext: reviewBooking, nextLabel: submitting ? 'Sending...' : 'Review request', nextDisabled: submitting, icon: Check },
  }[step]

  const trackingOnly = nomoraPricing && referralPolicy && !referralPolicy.discountEnabled
  // Keep the full rejected value readable when it scrolls past the input edge.
  const codeError = referralError && referralDraft.length > 20
    ? <>{referralError}<span className="block text-xs text-muted-foreground" style={{ overflowWrap: 'anywhere' }}>{referralDraft}</span></>
    : referralError
  const promoCodePanel = (<section className="booking-referral-panel rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">Have a promo or referral code?</h3>
        </div>
        <div className="mt-4 space-y-3">
          {/* The panel often sits in a narrow column, so the code box always
              gets its own full-width line and the buttons go underneath. */}
          <Field label="Promo / referral code" error={codeError}><Input aria-label="Promo / referral code" value={referralDraft} disabled={referralValidating} maxLength={nomoraPricing ? 50 : 32} autoCapitalize="characters" onChange={editReferralCode} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyReferralCode() } }} /></Field>
          <div className="flex flex-wrap gap-3">
            <Button type="button" disabled={referralValidating || !referralDraft.trim()} className="rounded-full" onClick={applyReferralCode}>{referralValidating ? 'Applying…' : 'Apply code'}</Button>
            {(referralPolicy || referralDraft) && <Button type="button" variant="outline" disabled={referralValidating} className="rounded-full" onClick={() => { setReferralPolicy(null); setReferralDraft(''); setReferralError(''); setRequestProblem('') }}>Remove code</Button>}
          </div>
          {referralPolicy && <div className="rounded-xl bg-secondary/60 p-3 text-sm leading-6" role="status">
            <p className="font-semibold" style={{ overflowWrap: 'anywhere' }}>
              {referralPolicy.name}{!trackingOnly && ` · ${referralPolicy.code}`}
            </p>
            {priceStatus ? <p>{priceStatus}</p> : trackingOnly ? (
              <p>Referral applied. No rental discount.</p>
            ) : <>
              <p>{nomoraPricing ? 'Code applied.' : 'Referral recorded.'}</p>
              {quote.vehicleDiscount > 0 ? <p><span>Vehicle rental savings:</span> <strong>{formatCurrency(quote.vehicleDiscount)}</strong></p> : <p>{referralPolicy.discountEnabled ? quote.referralDiscountEligible ? 'Your vehicle rental is at the minimum charge; no discount applies.' : 'No customer discount applies to these pickup dates. Your referral is still recorded.' : 'This code tracks your referral without a customer discount.'}</p>}
            </>}
            {!priceStatus && quote.vehicleDiscount > 0 && quote.referralDiscountLimitedByMinimum && <p>Discount limited to preserve the minimum vehicle charge.</p>}
          </div>}
        </div>
      </section>)

  return (
    <div ref={bookingShellRef} className={classNames('booking-flow mx-auto max-w-7xl px-4 sm:px-6 lg:px-8', selectedCar && step >= 3 && 'has-visible-estimate', embedded ? 'py-16' : 'py-12')}>
      {/* The booking page's main title for search engines and screen readers.
          Not on the homepage, which embeds this form under its own title. */}
      {!embedded && <h1 className="sr-only">Book your Aruba car rental</h1>}
      {import.meta.env.VITE_BOOKING_PREVIEW === 'true' && <div className="booking-preview-notice">Local test preview · Requests are saved locally and emails are not sent.</div>}
      <StepIndicator step={step} maxStepReached={maxStepReached} onStepClick={(nextStep) => { if (nextStep === 1 || validateDriverAge()) setStep(nextStep) }} />
      <BookingNav {...stepNavigation} top step={step} />
      <div className={selectedCar && step >= 3 ? 'booking-estimate-layout' : undefined}>
      <div className="booking-estimate-main">

      {step === 1 && (
        <>
          <section className="booking-date-card rounded-3xl border border-border bg-card p-8">
            <h2 className="text-2xl font-bold">When and where?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Tell us your dates so we can show you what's available.</p>
              <div className="booking-dates-grid mt-6">
              <Field label="Pick-up location" error={tripErrors.pickupLocation} className="booking-location-field">
                <Select icon={MapPin} value={pickupLocation} onChange={(event) => choosePickupLocation(event.target.value)} className="h-11 w-full rounded-xl">
                  <option value="" disabled>Select pickup location</option>
                  {pickupLocationOptions.map((option) => <option key={option} value={option}>{pricedLocationLabel(option, 'pickup', data.settings, pickup)}</option>)}
                </Select>
              </Field>
              <Field label="Pick-up date" className="booking-pickup-date-field"><DateInput value={pickup} min={earliestPickupDate()} onChange={(event) => {
                const normalized = normalizeRentalDates({ pickup: event.target.value, ret, sameDay, previousPickup: pickup })
                setPickup(normalized.pickup)
                setRet(normalized.ret)
                setTrip((current) => ({ ...current, pickupDate: normalized.pickup, returnDate: normalized.ret, flightArrivalDate: current.flightArrivalDate === current.pickupDate ? normalized.pickup : current.flightArrivalDate }))
              }} className="h-11 rounded-xl" /></Field>
              <Field label="Return date" className="booking-return-date-field" hint={sameDay && SAME_DAY_RETURN_HINT}><DateInput value={ret} min={minimumReturnDate(pickup, { sameDay })} onChange={(event) => { setRet(event.target.value); setTrip((current) => ({ ...current, returnDate: event.target.value })) }} className="h-11 rounded-xl" /></Field>
                <Field label="Driver age *" error={customerErrors.driverAge} hint="Primary driver must be at least 21.">
                  <Input aria-label="Driver age" type="number" min="21" max="99" value={customer.driverAge} onChange={(event) => setCustomerField({ driverAge: event.target.value })} style={fieldErrorStyle(customerErrors.driverAge)} />
                </Field>
            </div>
            {days === 2 && (
              <BookingMinimumNotice className="mt-5">
                A 2-day rental can be requested. Please contact us directly if you would like to discuss a different rental duration.
              </BookingMinimumNotice>
            )}
            {lastMinutePickup && <LastMinutePickupNotice className="mt-4" placement="booking_dates_last_minute" />}
            <div className="mt-8 flex items-center justify-between">
              <div className="text-sm text-muted-foreground">{pickup === ret && days >= 1 ? 'Same day' : days >= 1 ? `${days} day${days > 1 ? 's' : ''}` : 'Minimum rental duration is 1 day'}</div>
              <Button size="lg" className="rounded-full" disabled={days < 1} onClick={continueFromDates}>Continue <ArrowRight className="ml-1 h-4 w-4" /></Button>
            </div>
          </section>
          <LongTermRateCard />
          <BookingTrustPanel />
        </>
      )}
      {step === 2 && (
        <section>
          <h2 className="text-2xl font-bold">Pick a car</h2>
          {!availabilityBlocked && !availabilityPending && <p className="mt-1 text-sm text-muted-foreground">{translateText(`${available.length} of ${activeCars.length} cars available for your dates.`, localeFromPath(window.location.pathname))}</p>}
          {nomoraPricing && vehicleAvailability.loading && <p className="mt-1 text-sm font-medium text-muted-foreground" role="status" aria-live="polite">Updating prices…</p>}
          {availabilityBlocked && (
            <div className="mt-6 rounded-2xl border border-border bg-card p-6" role="alert">
              <p className="font-semibold">{vehicleAvailability.error}</p>
              <Button type="button" variant="outline" className="mt-4 rounded-full" onClick={vehicleAvailability.retry}>Check again</Button>
            </div>
          )}
          <div data-locale={localeFromPath(window.location.pathname)} className={classNames('booking-car-grid mt-6 grid gap-3 sm:gap-4', nomoraPricing && selectionCars.some((car) => car.remoteDailyRate === null) && 'has-rate-fallback')}>
            {(availabilityBlocked || availabilityPending ? [] : selectionCars).map((car) => {
              const Card = car.soldOut ? 'article' : 'button'
              // Nomora mode: only Nomora's own rate for these dates is shown. When
              // that read failed the card carries no rate; the price comes with the quote.
              const displayedDailyRate = nomoraPricing ? car.remoteDailyRate : dailyRateForDate(car, pickup)
              const fleetPhoto = fleetCardPhoto(car)
              const captivaPhoto = !fleetPhoto && car.image?.split(/[?#]/)[0].endsWith('/' + captivaUpload)
              const framedPhoto = !!(fleetPhoto || captivaPhoto)
              return <Card key={car.id} disabled={car.soldOut ? undefined : false} aria-pressed={car.soldOut ? undefined : carId === car.id} aria-label={car.soldOut ? translateText(`${car.name} is unavailable for your dates`, localeFromPath(window.location.pathname)) : carSelectionLabel(car.name, car.similarModels, localeFromPath(window.location.pathname))} onClick={car.soldOut ? undefined : () => chooseCar(car, displayedDailyRate ?? undefined)} className={classNames('car-select-card rounded-3xl border-2 bg-card p-4 text-left transition-all hover:shadow-md', carId === car.id ? 'border-primary ring-2 ring-primary/30' : 'border-border', carSelectionPulse === car.id && 'is-just-selected', car.soldOut && 'is-unavailable')}>
                {/* Same framed photo as the Fleet page card, so the car fills the box. */}
                <div className={classNames('car-select-image w-full overflow-hidden rounded-2xl bg-secondary', framedPhoto ? 'car-select-framed fleet-ad' : 'p-2', fleetPhoto && `fleet-ad--${fleetPhoto[1]}`, captivaPhoto && 'fleet-ad--captiva')}>
                  <img src={fleetPhoto ? `/assets/${fleetPhoto[0]}` : car.image} alt={car.name} decoding="async" className={framedPhoto ? 'fleet-card-image' : 'h-full w-full object-contain'} />
                  {fleetPhoto && fleetPhoto[1] !== 'studio' && <img src={logo} alt="" className="fleet-ad-logo" />}
                  {!car.soldOut && car.fewLeft && <span className="car-select-few-left-badge">{car.fewLeft === 1 ? 'Only 1 left' : 'Only 2 left'}</span>}
                  {car.soldOut && <span className="car-select-unavailable-badge"><span className="car-select-badge-long">Unavailable for your dates</span><span className="car-select-badge-short">Unavailable</span></span>}
                </div>
                <div className="flex-1">
                  <div className="text-lg font-bold">{car.name}</div>
                  <div className="mt-1 flex items-start gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
                    <Car className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{car.similarModels}</span>
                  </div>
                  <div className="car-select-specs mt-1 flex gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Users className="h-3 w-3" />{car.seats}</span>
                    <span className="flex items-center gap-1"><Cog className="h-3 w-3" />{car.transmission}</span>
                  </div>
                  <div className="car-select-price-row">
                    {displayedDailyRate === null
                      ? <div className="text-sm font-semibold text-muted-foreground">Price in the next step</div>
                      : <div className="text-xl font-bold">${displayedDailyRate}<span className="text-xs font-normal text-muted-foreground">/day</span></div>}
                    {car.soldOut ? (
                      <a href={whatsappHrefFor(data.settings, availabilityWhatsappMessage(car, pickup, ret, localeFromPath(window.location.pathname)))} target="_blank" rel="noreferrer" className="car-select-action is-contact" onClick={() => trackContactIntent('whatsapp', 'sold_out_booking_card')}>
                        <span className="car-select-action-label"><WhatsAppIcon className="h-4 w-4 shrink-0" /><span className="car-select-contact-desktop">Please contact us</span><span className="car-select-contact-long">Contact us</span><span className="car-select-contact-short">Contact</span><span className="sr-only"> on WhatsApp</span></span>
                        {/* Invisible copies of the select button's labels keep this button at least as wide as its neighbours'. */}
                        <span className="car-select-action-label car-select-action-idle car-select-action-ghost" aria-hidden="true">Select vehicle</span>
                        <span className="car-select-action-label car-select-action-done car-select-action-ghost" aria-hidden="true"><Check className="h-4 w-4 shrink-0" />Selected</span>
                      </a>
                    ) : (
                      <span className={classNames('car-select-action', carId === car.id && 'is-selected')} aria-hidden="true">
                        <span className="car-select-action-label car-select-action-idle">Select vehicle</span>
                        <span className="car-select-action-label car-select-action-done"><Check className="h-4 w-4 shrink-0" />Selected</span>
                      </span>
                    )}
                  </div>
                  {car.soldOut && carId === car.id && <span className="sr-only">Selected</span>}
                </div>
              </Card>
            })}
            {!availabilityBlocked && !availabilityPending && selectionCars.length === 0 && <p className="col-span-full py-12 text-center text-muted-foreground">No cars available for the selected dates.</p>}
          </div>
          <BookingNav onBack={() => setStep(1)} onNext={() => continueFromCars()} nextDisabled={!carId || availabilityBlocked || availabilityPending} />
        </section>
      )}
      {step === 4 && (
        <section>
          <h2 className="text-2xl font-bold">Add-ons</h2>
          <p className="mt-1 text-sm text-muted-foreground">Optional extras for your reservation. <strong>Subject to availability</strong></p>
          <div className="mt-6 grid items-start gap-3 sm:grid-cols-2">
            {bookingAddons.map((addon) => {
              const checked = selectedAddons.includes(addon.id)
              const quantity = addonQuantity(addon, addonQuantities[addon.id])
              if (isLuggageTransferAddon(addon)) {
                const luggageDetail = buildLuggageTransferDetail(addon, trip)
                const bothWaysPrice = luggageTransferBothWaysPrice(addon)
                const savings = Math.round((Number(addon.pricePerDay) * 2 - bothWaysPrice) * 100) / 100
                return (
                  <div key={addon.id} className="rounded-2xl border-2 border-border bg-card p-5 sm:col-span-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-semibold">{addon.name}</div>
                      <div className="text-sm font-semibold">{formatCurrency(addon.pricePerDay)} <span>each way</span></div>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{addon.description}</p>
                    {savings > 0 && <p className="mt-3 text-sm font-semibold"><span>Both ways</span>: {formatCurrency(bothWaysPrice)} · <span>Save</span> {formatCurrency(savings)}</p>}
                    <div className="mt-4 space-y-3">
                      {[['luggageTransferPickup', 'At pickup'], ['luggageTransferReturn', 'At return']].map(([flag, label]) => (
                        <label key={flag} className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2">
                            <input type="checkbox" aria-label={`Luggage transfer: ${label}`} checked={trip[flag]} onChange={(event) => setTripField({ [flag]: event.target.checked })} className="h-4 w-4 accent-primary" />
                            <span>{label}</span>
                          </span>
                          <span>{formatCurrency(addon.pricePerDay)}</span>
                        </label>
                      ))}
                    </div>
                    {(trip.luggageTransferPickup || trip.luggageTransferReturn) && <div className="mt-4"><Field label="Number of luggage items" error={tripErrors.luggageCount}><TripCount label="Number of luggage items" min={0} max={30} value={trip.luggageCount} onChange={value => setTripField({ luggageCount: value })} /></Field></div>}
                    {luggageDetail && <p className="mt-4 border-t border-border pt-3 text-sm font-semibold"><span>Luggage transfer total</span>: {formatCurrency(luggageDetail.total)}</p>}
                  </div>
                )
              }
              return (
                <label key={addon.id} className={classNames('flex cursor-pointer items-start gap-3 rounded-2xl border-2 bg-card p-5 transition-all', addon.id === 'additional-driver' && 'sm:col-span-2', checked ? 'border-primary ring-2 ring-primary/30' : 'border-border')}>
                  <input type="checkbox" checked={checked} onChange={(event) => setAddonChecked(addon.id, event.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold">{addon.name}</div>
                      <div className="text-sm font-semibold">{addonPriceLabel(addon, quantity)}</div>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">{addon.description}</div>
                    {checked && addonShowsQuantity(addon) && (
                      <div className="mt-4 flex items-center justify-between rounded-xl bg-secondary px-3 py-2">
                        <span className="text-sm font-medium">Quantity</span>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Decrease quantity"
                            className="h-8 w-8 rounded-full"
                            onClick={(event) => {
                              event.preventDefault()
                              event.stopPropagation()
                              setAddonQuantity(addon.id, quantity - 1)
                            }}
                            disabled={quantity <= 1}
                          >-</Button>
                          <span className="w-8 text-center text-sm font-semibold">{quantity}</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Increase quantity"
                            className="h-8 w-8 rounded-full"
                            onClick={(event) => {
                              event.preventDefault()
                              event.stopPropagation()
                              setAddonQuantity(addon.id, quantity + 1)
                            }}
                          >+</Button>
                        </div>
                      </div>
                    )}
                  </div>
                </label>
              )
            })}
          </div>
          <BookingNav onBack={() => setStep(3)} onNext={continueFromAddons} />
        </section>
      )}
      {step === 5 && selectedCar && (
        <section>
          <div className="space-y-6">
          <div className="space-y-6">
            <div className="rounded-3xl border border-border bg-card p-8">
              <h2 className="text-2xl font-bold">Customer details</h2>
              {Object.keys(customerErrors).length > 0 && (
                <div className="mt-4 rounded-2xl border p-4 text-sm" style={{ borderColor: '#fecaca', backgroundColor: '#fef2f2', color: '#991b1b' }}>
                  <div className="font-semibold">Please fix the highlighted fields.</div>
                  <div className="mt-1">Required fields and invalid contact details are marked below.</div>
                </div>
              )}
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Field label="First name *" error={customerErrors.firstName}>
                  <Input value={customer.firstName} onChange={(event) => setCustomerField({ firstName: event.target.value })} maxLength="80" style={fieldErrorStyle(customerErrors.firstName)} />
                </Field>
                <Field label="Last name *" error={customerErrors.lastName}>
                  <Input value={customer.lastName} onChange={(event) => setCustomerField({ lastName: event.target.value })} maxLength="80" style={fieldErrorStyle(customerErrors.lastName)} />
                </Field>
                <Field label="Email *" error={customerErrors.email}>
                  <Input type="email" value={customer.email} onChange={(event) => setCustomerField({ email: event.target.value })} maxLength="255" style={fieldErrorStyle(customerErrors.email)} />
                </Field>

                <Field label="WhatsApp phone *" full error={customerErrors.whatsappPhone} hint={customer.noWhatsapp ? undefined : 'Different country? Tap the flag.'}>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <CountryCodePicker
                      options={bookingCountryOptions}
                      value={whatsappCountry}
                      disabled={customer.noWhatsapp}
                      error={customerErrors.whatsappPhone}
                      label="WhatsApp country code"
                      onChange={(country) => setCustomerField({
                        whatsappCountry: country,
                        whatsappPhone: customer.whatsappPhone,
                      }, ['whatsappPhone'])}
                    />
                    <Input
                      aria-label="WhatsApp phone number"
                      inputMode="tel"
                      disabled={customer.noWhatsapp}
                      value={!whatsappCountry || customer.whatsappPhone.startsWith('+') ? customer.whatsappPhone : formatNationalPhone(whatsappCountry, customer.whatsappPhone)}
                      onPaste={(event) => pasteBookingPhone(event, 'whatsappPhone', 'whatsappCountry')}
                      onChange={(event) => setBookingPhone('whatsappPhone', 'whatsappCountry', event.target.value)}
                      className="h-11 rounded-xl"
                      placeholder={!whatsappCountry ? 'Phone number' : whatsappExample ? `Example: ${whatsappExample}` : `${whatsappDigits} digit number`}
                      style={fieldErrorStyle(customerErrors.whatsappPhone)}
                    />
                  </div>
                </Field>
                <div className="sm:col-span-2">
                  {/* Only the box itself toggles: a tap beside it (or on the words) does nothing. */}
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      aria-labelledby="booking-no-whatsapp-label"
                      checked={customer.noWhatsapp}
                      onChange={(event) => setCustomerField({ noWhatsapp: event.target.checked }, ['whatsappPhone', 'phone'])}
                      className="h-5 w-5 shrink-0 cursor-pointer accent-primary"
                    />
                    <span id="booking-no-whatsapp-label">I don't have WhatsApp</span>
                  </div>
                </div>
                <Field label={customer.noWhatsapp ? 'Phone number *' : 'Phone number'} full error={customerErrors.phone} hint={customer.noWhatsapp ? 'Different country? Tap the flag.' : 'Only required if you do not have WhatsApp.'}>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <CountryCodePicker
                      options={bookingCountryOptions}
                      value={phoneCountry}
                      disabled={!customer.noWhatsapp}
                      error={customerErrors.phone}
                      label="Phone country code"
                      onChange={(country) => setCustomerField({
                        phoneCountry: country,
                        phone: customer.phone,
                      }, ['phone'])}
                    />
                    <Input
                      aria-label="Phone number"
                      inputMode="tel"
                      disabled={!customer.noWhatsapp}
                      value={!phoneCountry || customer.phone.startsWith('+') ? customer.phone : formatNationalPhone(phoneCountry, customer.phone)}
                      onPaste={(event) => pasteBookingPhone(event, 'phone', 'phoneCountry')}
                      onChange={(event) => setBookingPhone('phone', 'phoneCountry', event.target.value)}
                      className="h-11 rounded-xl"
                      placeholder={!phoneCountry ? 'Phone number' : phoneExample ? `Example: ${phoneExample}` : `${phoneDigits} digit number`}
                      style={fieldErrorStyle(customerErrors.phone)}
                    />
                  </div>
                </Field>
              </div>
            </div>
            <BookingInformation trip={trip} settings={data.settings} quote={quote} />
          </div>
          </div>
          <div className="booking-referral-mobile mt-6">{promoCodePanel}</div>
          {requestProblem && <BookingRequestProblem className="booking-request-problem-page mt-6" message={requestProblem} />}
          <BookingNav onBack={() => setStep(4)} onNext={continueFromCustomer} nextLabel="Review request" />
        </section>
      )}
      {step === 3 && selectedCar && (
        <section>
          <div className="space-y-6">
            <div className="space-y-6">
              <div className="rounded-3xl border border-border bg-card p-8">
                <div className="booking-chosen-car">
                  <span className="booking-chosen-car-label">Your car</span>
                  <strong className="booking-chosen-car-name">{selectedCar.name}</strong>
                  <button type="button" className="booking-chosen-car-change" onClick={() => setStep(2)}>Change car</button>
                </div>
                <h2 className="text-2xl font-bold">Trip details</h2>
                <div className="booking-trip-details-grid mt-6 grid gap-4 sm:grid-cols-2">
                  <Field label="Pickup date *" error={tripErrors.pickupDate}><DateInput value={trip.pickupDate} min={earliestPickupDate()} aria-invalid={!!tripErrors.pickupDate} style={fieldErrorStyle(tripErrors.pickupDate)} onChange={(event) => {
                    const normalized = normalizeRentalDates({ pickup: event.target.value, ret: trip.returnDate, sameDay, previousPickup: trip.pickupDate })
                    const nextPickupTimes = eligiblePickupTimeOptions(normalized.pickup, trip.afterHoursPickup)
                    const pickupTime = nextPickupTimes.some((option) => option.value === trip.pickupTime)
                      ? trip.pickupTime
                      : ''
                    setTrip(withValidReturnTime({ ...trip, pickupDate: normalized.pickup, pickupTime, returnDate: normalized.ret, flightArrivalDate: trip.flightArrivalDate || normalized.pickup }))
                    setTripErrors((current) => ({ ...current, pickupDate: undefined, returnDate: undefined }))
                    setPickup(normalized.pickup)
                    setRet(normalized.ret)
                  }} className="h-11 rounded-xl" /></Field>
                  <Field label="Pickup time *" error={tripErrors.pickupTime}>
                    <div>
                      <Select icon={Clock} aria-label="Pickup time *" scrollToValue="08:00" aria-invalid={!!tripErrors.pickupTime} style={fieldErrorStyle(tripErrors.pickupTime)} value={trip.pickupTime} onChange={(event) => setTripField({ pickupTime: event.target.value })} className="h-11 w-full rounded-xl">
                        {pickupTimeOptions.length === 0
                          ? <option value="" hidden>No pickup times remaining for this date</option>
                          : <option value="" hidden>Please select</option>}
                        {pickupTimeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </Select>
                      <div className="mt-3 text-sm" role="status">
                        <p className="text-muted-foreground">Standard pickup hours: 8 AM–5 PM.</p>
                        <p className="mt-1 text-xs text-muted-foreground"><span>Pickup before 8 AM or after 5 PM adds</span> {formatCurrency(data.settings.afterHoursFee ?? 25)}.</p>
                        {isAfterHoursTime(trip.pickupTime) && <p className="mt-1 font-semibold"><span>After-hours pickup fee automatically included:</span> {formatCurrency(data.settings.afterHoursFee ?? 25)}</p>}
                      </div>
                    </div>
                  </Field>
                  <Field label="Return date *" error={tripErrors.returnDate} hint={sameDay && SAME_DAY_RETURN_HINT}><DateInput value={trip.returnDate} min={minimumReturnDate(trip.pickupDate, { sameDay })} aria-invalid={!!tripErrors.returnDate} style={fieldErrorStyle(tripErrors.returnDate)} onChange={(event) => { setTripField({ returnDate: event.target.value }); setRet(event.target.value) }} className="h-11 rounded-xl" /></Field>
                  <Field label="Return time *" error={tripErrors.returnTime}>
                    <div>
                      <Select icon={Clock} aria-label="Return time *" scrollToValue="08:00" aria-invalid={!!tripErrors.returnTime} style={fieldErrorStyle(tripErrors.returnTime)} value={trip.returnTime} onChange={(event) => setTripField({ returnTime: event.target.value })} className="h-11 w-full rounded-xl">
                        <option value="" hidden>Please select</option>
                        {returnTimeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </Select>
                      {/* Right under the box so it is read while choosing the time. */}
                      <div className="booking-time-notice mt-3" role="note">
                        <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span>{trip.returnLocation === CRUISE_TERMINAL ? 'Please give the time you will return the car, NOT your ship departure time.' : 'Please give the time you will return the car, NOT your flight departure time.'}</span>
                      </div>
                      <div className="mt-3 text-sm" role="status">
                        <p className="text-muted-foreground">Standard return hours: 8 AM–5 PM.</p>
                        <p className="mt-1 text-xs text-muted-foreground"><span>Return before 8 AM or after 5 PM adds</span> {formatCurrency(data.settings.afterHoursFee ?? 25)}.</p>
                        {isAfterHoursTime(trip.returnTime) && <p className="mt-1 font-semibold"><span>After-hours return fee automatically included:</span> {formatCurrency(data.settings.afterHoursFee ?? 25)}</p>}
                      </div>
                    </div>
                  </Field>
                  {/* Pickup and return location stacked as one block (like the dates), with the airport meeting link under the pair. */}
                  <div className="booking-trip-locations">
                  <Field label="Pickup location *" error={tripErrors.pickupLocation}>
                    <Select icon={MapPin} aria-invalid={!!tripErrors.pickupLocation} style={fieldErrorStyle(tripErrors.pickupLocation)} value={trip.pickupLocation} onChange={(event) => choosePickupLocation(event.target.value, { keepDates: true })} className="h-11 w-full rounded-xl">
                      <option value="" disabled>Select pickup location</option>
                      {pickupLocationOptions.map((option) => <option key={option} value={option}>{pricedLocationLabel(option, 'pickup', data.settings, trip.pickupDate)}</option>)}
                    </Select>
                  </Field>
                  <Field label="Return location *" error={tripErrors.returnLocation}>
                    <Select icon={MapPin} aria-invalid={!!tripErrors.returnLocation} style={fieldErrorStyle(tripErrors.returnLocation)} value={trip.returnLocation} onChange={(event) => setTripField({ returnLocation: event.target.value })} className="h-11 w-full rounded-xl">
                      <option value="" disabled>Select return location</option>
                      {dropoffLocationOptions.map((option) => <option key={option} value={option}>{pricedLocationLabel(option, 'return', data.settings, trip.returnDate)}</option>)}
                    </Select>
                  </Field>
                  {airportPickup && <AirportMeetingButton compact />}
                  </div>
                  {needsPickupAccommodation && (
                      <Field full label="Pickup hotel name or Airbnb address *" error={tripErrors.pickupAccommodationName}
                        hint={trip.pickupAccommodationAddress && trip.pickupAccommodationAddress !== trip.pickupAccommodationName.trim() ? trip.pickupAccommodationAddress : undefined}>
                        <AccommodationSearch inputComponent={Input} value={trip.pickupAccommodationName}
                          placeholder="Hotel name or street address"
                          onChange={text => setTripField({ pickupAccommodationName: text, pickupAccommodationAddress: typedStreetAddress(text) })}
                          onSelect={(name, address) => setTripField({ pickupAccommodationName: name, pickupAccommodationAddress: address })}
                          style={fieldErrorStyle(tripErrors.pickupAccommodationName)} />
                      </Field>
                  )}
                  {needsReturnAccommodation && (
                    <>
                      <div className="sm:col-span-2 space-y-3 rounded-2xl border border-border p-4">
                        <p className="font-semibold">Your return accommodation</p>
                        {needsPickupAccommodation && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-primary" checked={trip.returnAccommodationSameAsPickup === true} onChange={event => setTripField({ returnAccommodationSameAsPickup: event.target.checked }, ['returnAccommodationName', 'returnAccommodationAddress'])} /><span>Same address as pickup</span></label>}
                        {accommodationDetails(trip).returnAccommodationSameAsPickup && <p className="text-sm text-muted-foreground" role="status">{[...new Set([trip.pickupAccommodationName.trim(), trip.pickupAccommodationAddress].filter(Boolean))].join(' · ')}</p>}
                      </div>
                      {!accommodationDetails(trip).returnAccommodationSameAsPickup && <>
                      <Field full label="Return hotel name or Airbnb address *" error={tripErrors.returnAccommodationName}
                        hint={trip.returnAccommodationAddress && trip.returnAccommodationAddress !== trip.returnAccommodationName.trim() ? trip.returnAccommodationAddress : undefined}>
                        <AccommodationSearch inputComponent={Input} value={trip.returnAccommodationName}
                          placeholder="Hotel name or street address"
                          onChange={text => setTripField({ returnAccommodationName: text, returnAccommodationAddress: typedStreetAddress(text) })}
                          onSelect={(name, address) => setTripField({ returnAccommodationName: name, returnAccommodationAddress: address })}
                          style={fieldErrorStyle(tripErrors.returnAccommodationName)} />
                      </Field>
                      </>}
                    </>
                  )}
                  {needsFlightDetails && (
                    <>
                      <Field label="Flight arrival date"><DateInput value={trip.flightArrivalDate} onChange={(event) => setTrip({ ...trip, flightArrivalDate: event.target.value })} className="h-11 rounded-xl" /></Field>
                      <Field label="Flight arrival time">
                        <Select icon={PlaneLanding} value={trip.flightArrivalTime} onChange={(event) => setTrip({ ...trip, flightArrivalTime: event.target.value })} className="h-11 w-full rounded-xl">
                          <option value="">Select time</option>
                          {flightTimeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </Select>
                        <div className="booking-time-notice mt-3" role="note">
                          <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span>Please enter your correct flight arrival time. We use it to track your flight and be there when you land, so nobody has to wait.</span>
                        </div>
                      </Field>
                      <div role="group" aria-label="Flight details" className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                        {airportPickup && <div className="sm:col-span-2">
                          {/* Only the box itself toggles: a tap beside it (or on the words) does nothing. */}
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <input type="checkbox" aria-labelledby="booking-flight-not-booked-label" checked={trip.flightNotBooked} onChange={(event) => setTripField({ flightNotBooked: event.target.checked }, ['flightNumber'])} className="h-5 w-5 shrink-0 cursor-pointer accent-primary" />
                            <span id="booking-flight-not-booked-label">I haven't booked my flight yet</span>
                          </div>
                          {trip.flightNotBooked && <p className="mt-3 text-sm leading-6 text-muted-foreground" role="status">{FLIGHT_FOLLOWUP_MESSAGE} <span>Airport pickup WhatsApp:</span> <a className="font-semibold underline" href={`https://wa.me/${String(data.settings.pickupPhone || data.settings.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{data.settings.pickupPhone || data.settings.phone}</a></p>}
                        </div>}
                        {!(airportPickup && trip.flightNotBooked) && <>
                          <Field label="Flight number" hint="Add your flight so we're waiting for you when you land.">
                            <FlightInput placeholder={flightNumberPlaceholder} value={trip.flightNumber} onChange={(event) => setTripField({ flightNumber: event.target.value.toUpperCase() })} maxLength="20" />
                          </Field>
                          <Field label="Airline">
                            <FlightInput placeholder={airlinePlaceholder} value={trip.airline} onChange={(event) => setTripField({ airline: event.target.value })} maxLength="80" />
                          </Field>
                        </>}
                      </div>

                    </>
                  )}
                  {hasCruiseTerminal(trip) && <Field label="Cruise ship name (optional)"><Input value={trip.cruiseShipName} maxLength="120" onChange={event => setTripField({ cruiseShipName: event.target.value })} className="h-11 rounded-xl" /></Field>}
                  {needsPassengerCount && <Field label="Number of passengers" error={tripErrors.passengerCount}><TripCount label="Number of passengers" min={1} max={selectedCar.seats || 20} value={trip.passengerCount} onChange={value => setTripField({ passengerCount: value })} /></Field>}
                  {needsLuggageCount && <Field label="Number of luggage items" error={tripErrors.luggageCount}><TripCount label="Number of luggage items" min={0} max={30} value={trip.luggageCount} onChange={value => setTripField({ luggageCount: value })} /></Field>}
                  <Field label="Payment method">
                    <PillChoice label="Payment method" value={trip.paymentMethod} options={['Cash', 'Credit']} onChange={(paymentMethod) => setTrip({ ...trip, paymentMethod })} />
                    <AmexFeeNotice paymentMethod={trip.paymentMethod} />
                  </Field>
                  <Field label="Preferred language">
                    <PillChoice
                      label="Preferred language"
                      value={trip.preferredLanguage}
                      options={['English', 'Spanish', 'Dutch']}
                      layout="stacked-three"
                      onChange={(preferredLanguage) => setTrip({ ...trip, preferredLanguage })}
                    />
                  </Field>
                  <Field label="Additional information (optional)" full>
                    <Textarea
                      rows="4"
                      value={trip.notes}
                      onChange={(event) => setTripField({ notes: event.target.value })}
                      maxLength="1000"
                      placeholder="Share any additional rental details, accessibility needs, luggage notes, or special requests."
                      className="min-h-28 rounded-xl"
                    />
                  </Field>
                </div>
                {minimumDaysNote && <BookingMinimumNotice className="mt-4">{minimumDaysNote}</BookingMinimumNotice>}
                {quote.minimumChargeApplied && (
                  <BookingMinimumNotice className="mt-4">
                    {`This ${quote.actualRentalDays}-day request is priced at our ${formatCurrency(quote.minimumChargeTotal ?? quote.minimumRentalCharge)} minimum vehicle charge.`}
                  </BookingMinimumNotice>
                )}
                {lastMinutePickup && <LastMinutePickupNotice className="mt-4" placement="booking_trip_last_minute" />}
                <p className="mt-4 text-sm text-muted-foreground">
                  Standard pickup and return times are available from 8:00 AM to 5:00 PM. After-hours fees are calculated automatically from your selected times.
                </p>
              </div>
            </div>
          </div>
          <BookingNav onBack={() => setStep(2)} onNext={continueFromTrip} />
        </section>
      )}
      </div>
      {selectedCar && step >= 3 && (
        <div className="booking-estimate-sidebar space-y-4">
          <Field label="Payment method">
            <PillChoice label="Payment method" value={trip.paymentMethod} options={['Cash', 'Credit']} onChange={(paymentMethod) => setTrip((current) => ({ ...current, paymentMethod }))} />
            {/* The trip step already shows it under its own payment choice. */}
            {step > 3 && <AmexFeeNotice paymentMethod={trip.paymentMethod} />}
          </Field>
          <BookingSummary selectedCar={selectedCar} quote={quote} pickup={trip.pickupDate} ret={trip.returnDate} pickupTime={timesKnown ? trip.pickupTime : ''} returnTime={timesKnown ? trip.returnTime : ''} pickupLocation={trip.pickupLocation} returnLocation={trip.returnLocation} showTaxes priceStatus={priceStatus} priceNotes={minimumDaysNote ? [minimumDaysNote, ...priceNotes] : priceNotes} />
          {step === 5 && promoCodePanel}
          <p className="mt-3 text-sm text-muted-foreground">Your total updates when you change your trip services or extras.</p>
        </div>
      )}
      </div>
      {selectedCar && step >= 3 && (
        <>
          <div className="booking-mobile-pricebar">
            {step === 5 && requestProblem && <BookingRequestProblem message={requestProblem} />}
            <div>
              <span>Your total</span> <span>({trip.paymentMethod})</span>
              <strong>{quote.pending ? '—' : formatCurrency(grandTotal)}</strong>
              {priceUpdating && <span className="text-xs" role="status" aria-live="polite">Updating price…</span>}
              <button type="button" className="min-h-6 text-sm underline" onClick={() => setSummaryOpen(true)}>View breakdown</button>
            </div>
            <Button size="lg" className="min-h-11" disabled={stepNavigation.nextDisabled} onClick={stepNavigation.onNext}>
              {stepNavigation.nextLabel || 'Continue'} <ArrowRight aria-hidden="true" />
            </Button>
          </div>
          <Modal open={summaryOpen} onClose={() => setSummaryOpen(false)} title="Price breakdown">
            <Field label="Payment method">
              <PillChoice label="Payment method" value={trip.paymentMethod} options={['Cash', 'Credit']} onChange={(paymentMethod) => setTrip((current) => ({ ...current, paymentMethod }))} />
              <AmexFeeNotice paymentMethod={trip.paymentMethod} />
            </Field>
            <BookingSummary selectedCar={selectedCar} quote={quote} pickup={trip.pickupDate} ret={trip.returnDate} pickupTime={timesKnown ? trip.pickupTime : ''} returnTime={timesKnown ? trip.returnTime : ''} pickupLocation={trip.pickupLocation} returnLocation={trip.returnLocation} showTaxes priceStatus={priceStatus} priceNotes={minimumDaysNote ? [minimumDaysNote, ...priceNotes] : priceNotes} />
          </Modal>
        </>
      )}
      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} title="Review booking" footer={
        <div className="booking-review-actions">
          <Button type="button" variant="outline" className="booking-review-back pill-button rounded-full" onClick={() => setReviewOpen(false)}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button type="button" className="booking-review-complete pill-button rounded-full font-semibold" disabled={submitting || confirmingAnimation} onClick={confirmBooking}>
            <span>{submitting || confirmingAnimation ? 'Sending...' : 'Send booking request'}</span>
            <Check className={classNames('h-4 w-4', confirmingAnimation && 'animate-confirm-check')} />
          </Button>
        </div>
      }>
        <div className="booking-review-modal space-y-4">
          <p className="text-sm leading-6 text-muted-foreground">
            This will send your reservation request to Next Gen. Your booking will remain pending until our team confirms it.
          </p>
          <div className="booking-review-card rounded-2xl bg-secondary/50 p-4 text-sm">
            <SummaryRow k="Vehicle" v={selectedCar?.name || '-'} />
            {referralPolicy && <SummaryRow k="Promo / referral code" v={`${referralPolicy.name} · ${referralPolicy.code}`} />}
            <SummaryRow k="Pickup" v={`${formatDate(trip.pickupDate)} · ${translateText(formatTime(trip.pickupTime), localeFromPath(window.location.pathname))}`} />
            <SummaryRow k="Return" v={`${formatDate(trip.returnDate)} · ${translateText(formatTime(trip.returnTime), localeFromPath(window.location.pathname))}`} />
            {trip.notes.trim() && <SummaryRow k="Additional information" v={trip.notes.trim()} />}
            {withoutCreditCardFee(quote.lineItems).map((item, index) => <SummaryRow key={`${item.type}-${index}`} k={item.label} v={lineItemValue(item)} />)}
            <SummaryRow k="Subtotal" v={formatCurrency(total)} />
            {tax > 0 && <SummaryRow k={taxLabel(quote)} v={formatCurrency(tax)} />}
            <AfterTaxFeeRows lineItems={quote.lineItems} />
            {quote.creditCardFee > 0 && <SummaryRow k={<>{creditCardFeeLabel(quote.lineItems)}<span className="amex-fee-subline">Amex: 2% extra</span></>} v={formatCurrency(quote.creditCardFee)} />}
            {priceNotes.map((note) => <p key={note} className="mt-2 text-xs leading-5 text-muted-foreground">{note}</p>)}
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <span className="font-semibold">Your total</span>
              <span className="text-xl font-bold">{formatCurrency(grandTotal)}</span>
            </div>
          </div>
          {minimumDaysNote && <BookingMinimumNotice>{minimumDaysNote}</BookingMinimumNotice>}
          <CancellationPolicyAgreement pickupDate={trip.pickupDate} pickupTime={trip.pickupTime} fee={quote.cancellationCharge ? formatCurrency(quote.cancellationCharge.total) : ''} checked={policyAgreed} error={policyError} onChange={(checked) => { setPolicyAgreed(checked); if (checked) setPolicyError(false) }} />
        </div>
      </Modal>
    </div>
  )
}

// Review window, just above Send. Every customer must tick the box (Mina, Dec
// 26 2026: a customer who booked early and did not show up had agreed to
// nothing). Bookings made at least 7 days ahead see the date until which they
// can cancel for free (green box); bookings within 7 days of pickup have no
// free cancellation (yellow box).
function CancellationPolicyAgreement({ pickupDate, pickupTime, fee, checked, error, onChange }) {
  const holiday = isHolidayPickup(pickupDate)
  const lastMinute = isLastMinuteBooking({ pickupDate, pickupTime })
  const locale = localeFromPath(window.location.pathname)
  const deadline = freeCancellationDeadline({ pickupDate, pickupTime, locale })
  // High season (Dec 15 - Jan 31): a flat US$150 instead of one day's rental.
  const feeText = holiday ? <strong>US$150</strong> : fee ? <strong>{fee}</strong> : <span>one day’s rental</span>
  const feeNote = holiday ? <span> (high season fee)</span> : fee ? <span> (one day’s rental)</span> : null
  const policyLink = <a className="booking-policy-agree-link" href={`${localizedPath('/faqs', locale)}#cancellation-policy`} target="_blank" rel="noreferrer">Read the full cancellation policy</a>
  return (
    <div className={classNames('booking-policy-agree', lastMinute ? 'is-holiday' : 'is-free', error && 'has-error')}>
      <div className="flex items-start gap-3">
        <input id="booking-policy-agree" type="checkbox" checked={checked} aria-invalid={error} aria-describedby={error ? 'booking-policy-agree-error' : undefined} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 shrink-0 cursor-pointer accent-primary" />
        <label htmlFor="booking-policy-agree" className="cursor-pointer text-sm leading-6">
          <strong>I agree to the cancellation policy.</strong>{' '}
          {!lastMinute
            ? <><span>Free cancellation until</span> <strong className="booking-policy-deadline">{deadline}</strong> <span>(Aruba time)</span>. <span>After that, the fee is</span> {feeText}{feeNote}.</>
            : holiday
              ? <><span>This is a last-minute booking in high season (December 15 to January 31). My pickup is within 7 days, so free cancellation is not available. If I cancel, the fee is</span> <strong>US$150</strong>.</>
              : <><span>My pickup is within 7 days, so free cancellation is not available. If I cancel, the fee is</span> {feeText}{feeNote}.</>}
        </label>
      </div>
      {policyLink}
      {error && <p id="booking-policy-agree-error" role="alert" className="booking-policy-agree-error">Please tick the box to agree to the cancellation policy.</p>}
    </div>
  )
}

function BookingSummary({ selectedCar, quote, pickup, ret, pickupTime, returnTime, pickupLocation, returnLocation, showTaxes = true, priceStatus = '', priceNotes = [] }) {
  const finalTotal = showTaxes ? quote.total : quote.subtotal
  const durationDays = quote.minimumDaysApplied ? quote.requestedRentalDays : quote.actualRentalDays
  return (
    <aside className="booking-summary-shell lg:sticky lg:top-24 lg:h-fit">
      <div className="booking-summary-card rounded-3xl border border-border bg-card p-6">
        <h3 className="booking-summary-title text-lg font-bold">Summary</h3>
        <div className="booking-summary-vehicle mt-4 flex flex-col gap-3">
          <SummaryCarPhoto car={selectedCar} />
          <div className="min-w-0">
            <div className="font-semibold">{selectedCar.name}</div>
            <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{selectedCar.similarModels}</div>
          </div>
        </div>
        <dl className="booking-trip-list mt-4 text-sm">
          {/* Easy-to-read dates ("Dec 22, 2026"); the time shows once the customer has seen the time menus. */}
          <SummaryRow k="Pickup" v={<SummaryDateTime date={pickup} time={pickupTime} />} />
          <SummaryRow k="Return" v={<SummaryDateTime date={ret} time={returnTime} />} />
          <SummaryRow k="Pickup location" v={pickupLocation} />
          {returnLocation && <SummaryRow k="Return location" v={returnLocation} />}
          <SummaryRow k="Duration" v={pickup === ret ? 'Same day' : durationDays === 1 ? '1 day' : `${durationDays} days`} />
        </dl>
        <div className="booking-price-list mt-5 text-sm">
          {withoutCreditCardFee(quote.lineItems).map((item, index) => <SummaryRow key={`${item.type}-${item.id || index}`} k={item.label} v={lineItemValue(item)} />)}
          {showTaxes && (
            <>
              <SummaryRow k="Subtotal" v={formatCurrency(quote.subtotal)} />
              {quote.estimatedTax > 0 && <SummaryRow k={taxLabel(quote)} v={formatCurrency(quote.estimatedTax)} />}
              <AfterTaxFeeRows lineItems={quote.lineItems} />
              {quote.creditCardFee > 0 && <SummaryRow k={creditCardFeeLabel(quote.lineItems)} v={formatCurrency(quote.creditCardFee)} />}
            </>
          )}
          {priceNotes.map((note) => <p key={note} className="mt-2 text-xs leading-5 text-muted-foreground">{note}</p>)}
        </div>
        <div className="booking-summary-total mt-5 flex items-center justify-between gap-4 border-t border-border pt-5">
          <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{showTaxes ? 'Your total' : 'Total'}</span>
          <span className="text-3xl font-bold" style={priceStatus && !quote.pending ? { opacity: 0.55 } : undefined}>{quote.pending ? '—' : formatCurrency(finalTotal)}</span>
        </div>
        {priceStatus && <p className="mt-2 text-right text-sm font-medium text-muted-foreground" role="status" aria-live="polite">{priceStatus}</p>}
      </div>
    </aside>
  )
}

function StepIndicator({ step, maxStepReached, onStepClick }) {
  const labels = bookingSteps
  const shortLabels = ['Dates', 'Car', 'Trip', 'Extras', 'Info']
  return (
    <ol className="booking-stepper">
      {labels.map((label, index) => {
        const current = index + 1
        const active = current === step
        const done = current < maxStepReached
        const unlocked = current <= maxStepReached
        const marker = (
          <span className={classNames('booking-step-marker', active ? 'is-active' : done ? 'is-done' : 'is-locked')}>
            {done ? <Check className="h-4 w-4" /> : current}
          </span>
        )
        const content = (
          <>
            {marker}
            <span className={classNames('booking-step-label', active ? 'is-active' : unlocked ? 'is-unlocked' : 'is-locked')}>
              <span className="booking-step-label-full">{label}</span>
              <span className="booking-step-label-short">{shortLabels[index]}</span>
            </span>
          </>
        )
        return (
          <li key={label} className={classNames('booking-step-item', active && 'is-active')}>
            {unlocked ? (
              <button
                type="button"
                onClick={() => onStepClick(current)}
                aria-current={active ? 'step' : undefined}
                className="booking-step-button"
              >
                {content}
              </button>
            ) : (
              <span className="booking-step-static" aria-disabled="true">{content}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function BookingNav({ onBack, onNext, nextDisabled, nextLabel = 'Continue', icon: Icon = ArrowRight, showBack = true, top = false, step }) {
  const { whatsappHref } = useSiteContact()
  const navRef = useRef(null)
  const [whatsappCompact, setWhatsappCompact] = useState(false)
  // The green "Message us" button shows its words when they fit beside Back and
  // Continue, and only the WhatsApp logo when they don't (small phones, long words).
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!top || !nav || typeof ResizeObserver === 'undefined') return undefined
    const fit = () => {
      const actions = nav.querySelector('.booking-nav-actions')
      const whatsapp = nav.querySelector('.booking-nav-whatsapp')
      const measure = nav.querySelector('.booking-nav-whatsapp-measure')
      if (!actions || !whatsapp || !measure) return
      const navStyle = getComputedStyle(nav)
      const inner = nav.clientWidth - parseFloat(navStyle.paddingLeft) - parseFloat(navStyle.paddingRight)
      const stepLabel = nav.querySelector('.booking-nav-step-label')
      const stepLabelWidth = stepLabel && stepLabel.getClientRects().length ? stepLabel.getBoundingClientRect().width + 16 : 0
      const gap = parseFloat(getComputedStyle(actions).columnGap) || 0
      const others = [...actions.children].filter(child => child !== whatsapp && child.getClientRects().length)
      const othersWidth = others.reduce((sum, child) => sum + child.getBoundingClientRect().width, 0) + gap * others.length
      const fullWhatsappWidth = measure.getBoundingClientRect().width + 56
      setWhatsappCompact(stepLabelWidth + othersWidth + fullWhatsappWidth > inner - 1)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(nav)
    nav.querySelectorAll('.booking-nav-whatsapp-measure, .booking-nav-actions > button').forEach(element => observer.observe(element))
    return () => observer.disconnect()
  }, [top, step, showBack, nextLabel])
  return (
    <div ref={navRef} className={classNames('booking-nav flex items-center justify-between', top ? 'booking-nav-top' : 'mt-8')} aria-label={top ? `Step ${step} navigation` : undefined}>
      {top && <span className="booking-nav-whatsapp-measure" aria-hidden="true">Message us</span>}
      {top && <span className="booking-nav-step-label">{`Step ${step} of 5`}</span>}
      <div className={classNames('booking-nav-actions flex items-center gap-3', !top && 'w-full justify-between', !showBack && 'justify-end')}>
        {/* On booking pages WhatsApp sits in this bar instead of floating, so it never covers a button, price or field. */}
        {top && <a className={classNames('booking-nav-whatsapp', whatsappCompact && 'is-compact')} href={whatsappHref} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp" onClick={() => trackContactIntent('whatsapp', 'booking_nav')}><WhatsAppIcon className="h-5 w-5" /><span className="booking-nav-whatsapp-label">Message us</span></a>}
        {showBack && <Button variant="outline" className="booking-nav-back rounded-full" aria-label="Back" onClick={onBack}><ArrowLeft className="mr-1 h-4 w-4" /> <span className="booking-nav-back-label">Back</span></Button>}
        <Button size={top ? 'default' : 'lg'} className="booking-nav-next rounded-full" disabled={nextDisabled} onClick={onNext}>{nextLabel} <Icon className="ml-1 h-4 w-4" /></Button>
      </div>
    </div>
  )
}

// Date on one line, time underneath, so "8:00 AM" never splits across lines.
function SummaryDateTime({ date, time }) {
  return (
    <>
      <span className="whitespace-nowrap">{formatDate(date)}</span>
      {time && <span className="block whitespace-nowrap text-muted-foreground">{formatTime(time)}</span>}
    </>
  )
}

function SummaryRow({ k, v }) {
  return (
    <div className="summary-row grid grid-cols-[minmax(0,1fr)_minmax(7rem,auto)] items-start gap-4 py-1.5">
      <dt className="min-w-0 text-muted-foreground">{k}</dt>
      <dd className="min-w-0 justify-self-end text-right font-medium leading-snug">{v}</dd>
    </div>
  )
}

// What a price row shows on the right. A row marked `unpriced` is a service
// that is not in the total: the team prices it, so it is never shown as $0.
function lineItemValue(item) {
  if (item.type === 'free_hours') return 'FREE'
  if (item.unpriced) return 'Priced by our team'
  return formatCurrency(item.total)
}

// Fees go on after tax, so they print below the tax row, not among the lines
// the subtotal adds up.
function withoutCreditCardFee(lineItems = []) {
  return (Array.isArray(lineItems) ? lineItems : []).filter((item) => item.type !== 'credit_card_fee' && item.type !== 'fee')
}

function AfterTaxFeeRows({ lineItems = [] }) {
  return (Array.isArray(lineItems) ? lineItems : []).filter((item) => item.type === 'fee')
    .map((item, index) => <SummaryRow key={`fee-${item.feeId || index}`} k={item.label} v={formatCurrency(item.total)} />)
}

// The card fee's own line carries its rate when Nomora prices the booking.
function creditCardFeeLabel(lineItems = []) {
  const line = (Array.isArray(lineItems) ? lineItems : []).find((item) => item.type === 'credit_card_fee')
  return line?.label || 'Credit card processing fee (3.5%)'
}

function bookingCreditCardFee(booking = {}) {
  const explicit = Number(booking.creditCardFee)
  if (Number.isFinite(explicit) && explicit > 0) return explicit
  const feeLine = (Array.isArray(booking.pricingLineItems) ? booking.pricingLineItems : [])
    .find((item) => item.type === 'credit_card_fee')
  return Math.max(0, Number(feeLine?.total) || 0)
}

function BookingConfirmed({ location, data }) {
  const id = new URLSearchParams(location.search).get('id')
  // A Nomora booking is not in the stored booking list, which replaces local
  // state on load, so its receipt is read from its own storage entry.
  const storedReceipt = useMemo(() => readNomoraReceipt(browserSessionStorage(), id), [id])
  const booking = data.bookings.find((item) => item.id === id) || (data.nomoraReceipt?.id === id ? data.nomoraReceipt : null) || storedReceipt
  const car = booking ? data.cars.find((item) => item.id === booking.carId) : null
  useEffect(() => {
    if (!booking) return
    trackEvent('booking_confirmed_page_viewed', {
      booking_id: booking.id,
      vehicle_id: booking.carId,
      vehicle_name: booking.vehicleName,
      vehicle_category: booking.vehicleCategory,
      pickup_date: booking.pickupDate,
      return_date: booking.returnDate,
      duration_days: booking.days || dayCount(booking.pickupDate, booking.returnDate),
      addon_count: booking.addons?.length || 0,
      value: booking.totalPrice,
      currency: 'USD',
    })
  }, [booking?.id])
  if (!booking) {
    return <BookingPage location={{ pathname: '/booking', search: '' }} data={data} />
  }
  const days = Math.max(1, dayCount(booking.pickupDate, booking.returnDate))
  const carTotal = booking.carTotal ?? (car ? car.pricePerDay * days : 0)
  const subtotal = booking.subtotalPrice ?? carTotal
  const tax = booking.estimatedTax ?? estimatedTax(subtotal)
  const creditCardFee = bookingCreditCardFee(booking)
  const grandTotal = booking.totalPrice && booking.estimatedTax !== undefined
    ? booking.totalPrice
    : Math.round((totalWithTax(subtotal) + creditCardFee) * 100) / 100
  const reservationNumber = booking.id.toUpperCase()
  const t = value => translateText(value, localeFromPath(window.location.pathname))
  const contactNumber = booking.customerWhatsapp || booking.customerPhone || '-'
  return (
    <div className="booking-confirmed-page mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <div className="mx-auto inline-flex rounded-full bg-primary/20 p-4"><CircleCheck className="h-12 w-12 text-foreground" /></div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{`Reservation #${reservationNumber}`}</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">BOOKING REQUEST RECEIVED</h1>
        <p className="mt-3 text-xl font-bold">THIS IS NOT A CONFIRMATION</p>
        {promisesRequestEmail(booking) ? (
          <p className="mt-4 text-muted-foreground sm:text-lg">
            <span>We sent a booking REQUEST confirmation to</span>{' '}<span className="font-medium text-foreground">{booking.customerEmail}</span>.
          </p>
        ) : (
          <p className="mt-4 text-muted-foreground sm:text-lg">We received your request. Our team will contact you to confirm availability.</p>
        )}
        <p className="mt-3 font-bold">THIS IS NOT A Booking CONFIRMATION, we will respond to the booking request within 24hrs.</p>
        <div className="mt-5 flex justify-center">
          <span className="inline-flex rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Pending confirmation</span>
        </div>
        <details className="mx-auto mt-5 max-w-md rounded-2xl border border-border bg-card p-4 text-left text-sm">
          <summary className="cursor-pointer font-semibold">{t('Change or cancel this request')}</summary>
          <p className="mt-2 leading-6">{t('Contact us on WhatsApp with your reservation number.')}</p>
          <a className="booking-availability-whatsapp" href={whatsappHrefFor(data.settings)} target="_blank" rel="noreferrer" title={sitePhone(data.settings)}>
            <WhatsAppIcon className="h-5 w-5" /> {t('Open WhatsApp')}
          </a>
          <p className="mt-3 leading-6">{t('Or email')} <a className="font-semibold underline underline-offset-4" href={`mailto:${reservationsEmail}`}>{reservationsEmail}</a>.</p>
        </details>
      </div>

      <div className="booking-confirmed-grid mt-10 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(340px,2fr)] lg:items-stretch">
        <div className="space-y-6">
          <section className="booking-confirmed-details-card rounded-3xl border border-border bg-card p-6">
            <h2 className="text-xl font-bold">Reservation details</h2>
            <div className="mt-7">
              <div className="booking-confirmed-reservation-layout grid gap-8 md:items-start">
                {car && (
                  <div className="booking-confirmed-car-image mx-auto w-full overflow-hidden rounded-2xl bg-secondary p-4 md:mx-0" style={{ maxWidth: 350 }}>
                    <img src={car.image} alt={car.name} className="aspect-[4/3] h-auto w-full object-contain" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-2xl font-bold">{car?.name || 'Selected vehicle'}</h2>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">Pending confirmation</span>
                  </div>
                  {car && (
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="rounded-full bg-secondary px-3 py-1">{car.category}</span>
                      <span className="rounded-full bg-secondary px-3 py-1">{car.seats} seats</span>
                      <span className="rounded-full bg-secondary px-3 py-1">{car.transmission}</span>
                      <span className="rounded-full bg-secondary px-3 py-1">{car.similarModels}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="booking-confirmed-selected-details mt-7 rounded-2xl bg-secondary/45 p-4 sm:p-5">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Selected reservation</h3>
                <dl className="mt-4 grid gap-x-6 gap-y-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label="Pickup date" value={formatDate(booking.pickupDate)} />
                  <Detail label="Pickup time" value={formatTime(booking.pickupTime)} />
                  <Detail label="Return date" value={formatDate(booking.returnDate)} />
                  {booking.referral?.code && <Detail label="Promo / referral code" value={`${booking.referral.partnerName} · ${booking.referral.code}`} />}
                  <Detail label="Return time" value={formatTime(booking.returnTime)} />
                  <Detail label="Pickup location" value={booking.pickupLocation} />
                  <Detail label="Return location" value={booking.returnLocation || booking.pickupLocation} />
                  {booking.cruiseShipName && <Detail label="Cruise ship" value={booking.cruiseShipName} />}
                  <Detail label="Duration" value={`${days} day${days === 1 ? '' : 's'}`} />
                  <Detail label="Status" value="Pending confirmation" strong />
                </dl>
              </div>
            </div>
            {(booking.flightNotBooked || booking.flightArrivalDate || booking.flightArrivalTime || booking.flightNumber || booking.airline) && <div className="mt-9 border-t border-border pt-8">
              <h3 className="text-lg font-bold">Flight details</h3>
              <dl className="mt-5 grid gap-x-6 gap-y-5 text-sm sm:grid-cols-2">
                {booking.flightNotBooked && <Detail label="Flight status" value={FLIGHT_NOT_BOOKED_LABEL} />}
                {booking.flightArrivalDate && <Detail label="Arrival date" value={formatDate(booking.flightArrivalDate)} />}
                {booking.flightArrivalTime && <Detail label="Arrival time" value={formatTime(booking.flightArrivalTime)} />}
                {booking.flightNumber && <Detail label="Flight number" value={booking.flightNumber} />}
                {booking.airline && <Detail label="Airline" value={booking.airline} />}
              </dl>
              {booking.flightNotBooked && <p className="mt-3 text-sm leading-6">{FLIGHT_FOLLOWUP_MESSAGE} <span>Airport pickup WhatsApp:</span> <a className="font-semibold underline" href={`https://wa.me/${String(data.settings.pickupPhone || data.settings.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{data.settings.pickupPhone || data.settings.phone}</a></p>}
            </div>}
            {(booking.pickupAccommodationName || booking.pickupAccommodationAddress || booking.returnAccommodationName || booking.returnAccommodationAddress || booking.returnAccommodationNotKnown) && (
              <div className="mt-9 border-t border-border pt-8">
                <h3 className="text-lg font-bold">Hotel/Airbnb details</h3>
                <dl className="mt-5 grid gap-x-6 gap-y-5 text-sm sm:grid-cols-2">
                  {booking.pickupAccommodationName && <Detail label="Pickup name" value={booking.pickupAccommodationName} />}
                  {booking.pickupAccommodationAddress && <Detail label="Pickup address" value={booking.pickupAccommodationAddress} />}
                  {booking.returnAccommodationNotKnown && <Detail label="Return Hotel/Airbnb" value="Not decided yet" />}
                  {booking.returnAccommodationName && <Detail label="Return name" value={booking.returnAccommodationName} />}
                  {booking.returnAccommodationAddress && <Detail label="Return address" value={booking.returnAccommodationAddress} />}
                </dl>
              </div>
            )}
          </section>

          <section className="booking-confirmed-customer-card rounded-3xl border border-border bg-card p-6">
            <h2 className="text-xl font-bold">Customer details</h2>
            <dl className="mt-5 grid gap-x-6 gap-y-5 text-sm sm:grid-cols-2">
              <Detail label="Name" value={booking.customerName} />
              <Detail label="Email" value={booking.customerEmail} />
              <Detail label={booking.customerWhatsapp ? 'WhatsApp' : 'Phone'} value={contactNumber} />
              <Detail label="Driver age" value={booking.driverAge || 'Not provided'} />
              <Detail label="Passengers" value={booking.passengerCount ?? 'Not provided'} />
              <Detail label="Luggage" value={booking.luggageCount ?? 'Not provided'} />
              <Detail label="Payment method" value={booking.paymentMethod || 'Not provided'} />
              <Detail label="Preferred language" value={booking.preferredLanguage || 'English'} />
            </dl>
          </section>
          {booking.notes && (
            <section className="booking-confirmed-customer-card rounded-3xl border border-border bg-card p-6">
              <h2 className="text-xl font-bold">Additional information</h2>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{booking.notes}</p>
            </section>
          )}
        </div>

        <aside className="booking-confirmed-price-card rounded-3xl border border-border bg-card p-6 lg:sticky lg:top-24 lg:h-fit">
          <div>
            <div className="booking-confirmed-price-heading">
              <span>Your total</span>
              <h2 className="text-xl font-bold">Price breakdown</h2>
            </div>
            <dl className="booking-confirmed-price-list mt-4 text-sm">
              {withoutCreditCardFee(booking.pricingLineItems?.length
                ? booking.pricingLineItems
                : [{ type: 'vehicle_days', label: `Car rental (${days} day${days === 1 ? '' : 's'})`, total: carTotal }]
              ).map((item, index) => <SummaryRow key={`${item.type}-${item.id || index}`} k={item.label} v={lineItemValue(item)} />)}
              <SummaryRow k="Subtotal" v={formatCurrency(subtotal)} />
              {tax > 0 && <SummaryRow k={taxLabel(booking)} v={formatCurrency(tax)} />}
              <AfterTaxFeeRows lineItems={booking.pricingLineItems} />
              {creditCardFee > 0 && <SummaryRow k={creditCardFeeLabel(booking.pricingLineItems)} v={formatCurrency(creditCardFee)} />}
            </dl>
          </div>
          <div className="booking-confirmed-total mt-4">
            <div className="flex items-start justify-between gap-4">
              <span className="text-sm font-semibold uppercase tracking-wider">Your total</span>
              <span className="text-2xl font-bold">{formatCurrency(grandTotal)}</span>
            </div>
          </div>
        </aside>
      </div>

      <div className="mt-8 flex justify-end">
        <Link to="/" className="booking-confirmed-continue w-full sm:w-auto">
          <Button size="lg" className="pill-button w-full rounded-full px-10 text-base font-semibold sm:w-auto">
            Continue <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  )
}

function Detail({ label, value, strong }) {
  return (
    <div className="min-w-0 rounded-2xl bg-secondary/45 px-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={classNames('mt-1 break-words leading-snug', strong ? 'font-bold' : 'font-medium')}>{value}</dd>
    </div>
  )
}

// Pin positions are derived from each location's real latitude and longitude —
// they are data, not layout. Do not nudge them to make labels fit.
const arubaMapPins = [
  {
    name: 'Lighthouse',
    left: '15.95%',
    top: '10.4%',
    ping: 'rgba(255, 212, 59, .55)',
    pingDelay: '0.4s',
    marker: (
      <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path d="M16 3l5.2 4.2H10.8z" fill="#e05252" />
        <rect x="12.4" y="7.4" width="7.2" height="3.4" rx="1" fill="#1f2937" />
        <path d="M12.2 11h7.6l1.7 17.5H10.5z" fill="#fff" stroke="#c9d0d8" strokeWidth=".8" />
        <path d="M11.8 15.2h8.4l.4 3.8h-9.2z" fill="#e05252" />
        <path d="M11.2 22.2h9.6l.4 3.8H10.8z" fill="#e05252" />
        <rect x="8.6" y="28.2" width="14.8" height="2.4" rx="1.2" fill="#8a6a33" />
        <path d="M9.6 9L5.6 7.2M22.4 9l4-1.8" stroke="#f2c94c" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
  { name: 'Bushiribana Ruins', left: '39.78%', top: '31.2%', emoji: '🏰' },
  { name: 'Palm Beach', left: '15.6%', top: '26%', emoji: '🌴' },
  { name: 'Eagle Beach', left: '13.9%', top: '34.5%', emoji: '🦅' },
  { name: 'Oranjestad', left: '17%', top: '44.9%', emoji: '✈️' },
  { name: 'Flamingo Island', left: '25.6%', top: '61.6%', emoji: '🦩', label: 'below' },
  { name: 'Arikok Park', left: '57.9%', top: '58.2%', emoji: '🌵', ping: 'rgba(95, 182, 198, .5)', pingDelay: '0.8s' },
  { name: 'Baby Beach', left: '81.7%', top: '83.6%', emoji: '🌊', label: 'left' },
]

// Both island outlines trace the real coastline; the dashed line is the main
// road running north to south.
const arubaCoastline = 'M61.6 30 L89.7 52.6 L101.4 58.9 L103.3 62.7 L116.9 79.9 L129.2 88 L131.1 92.7 L143.3 97.6 L148.8 95.4 L156.4 112.5 L161.9 126.2 L168.7 135.7 L172.8 138.4 L176.8 137.9 L183.7 153.4 L189.6 160.2 L199.5 162.4 L214.4 165.7 L224 172.5 L236.8 184.7 L235.4 195.6 L238.1 200.5 L248.5 209.3 L266.7 212 L279.6 218.8 L294 238.7 L299.4 258.3 L303.5 262.4 L319.3 263.2 L327.5 284.2 L333.5 293.7 L344.9 302.4 L341.7 319.6 L348.5 331.9 L351.2 350.4 L345.8 362.4 L333.5 361.3 L325.9 359.6 L315.8 369.5 L308.4 364 L301.3 350.4 L292.6 344.9 L282.3 337.3 L272.2 330.5 L264 325.9 L253.1 318.8 L247.7 317.7 L236.8 315 L224 307.9 L210.9 303.3 L198.6 295.9 L183.7 284.2 L173.3 276.8 L161.3 267 L148.8 257.8 L136.8 248.8 L127 242.5 L115 235.1 L101.9 226.2 L91.6 216.1 L81.5 206.5 L76 198.9 L72 194.3 L64.3 187.5 L58.3 177.9 L57 173.3 L61.6 155.3 L60.5 146.6 L55.1 140.6 L51.5 127 L55.1 118.8 L61.6 110.6 L61.1 91.6 L61.6 79 L58.3 60 L59.7 43.1 Z'
const arubaReefs = 'M82.9 198.4 L88.8 196.7 L91 202.2 L86.1 206.5 L81.2 202.7 Z M98.7 219.6 L105.2 220.7 L116.6 231.6 L128.6 242 L127 247.4 L117.7 243.6 L105.5 232.1 L97.6 224 Z M139.5 253.4 L150.4 255 L165.1 263.8 L180.9 272.5 L178.8 277.4 L164 270.3 L147.1 261.6 L138.4 257.8 Z M227.2 310.6 L238.7 309.5 L252.9 313.3 L262.7 317.7 L260.5 322.1 L246.3 318.8 L231.6 315.5 L225.6 313.9 Z M276.8 332.4 L285 331.3 L287.2 337.3 L280.6 340.6 L275.7 337.3 Z M289.9 342.8 L298.1 342.2 L300.3 347.7 L293.2 350.9 L288.8 347.1 Z'
const arubaMainRoad = 'M63.8 41.6 L62.4 104 L55.6 138 L67.9 179.6 L231.6 232.9 L326.7 334.4'

function ArubaMap() {
  return (
    <Reveal className="aruba-map" scene>
      <div className="aruba-map-frame" aria-hidden="true" />
      <svg className="aruba-map-art" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of Aruba marking the California Lighthouse, Palm Beach, Bushiribana Ruins, Eagle Beach, Oranjestad, Flamingo Island, Arikok National Park, and Baby Beach">
        <path d={arubaCoastline} fill="none" stroke="rgba(95,182,198,.5)" strokeWidth="11" strokeLinejoin="round" />
        <path d={arubaReefs} fill="none" stroke="rgba(95,182,198,.5)" strokeWidth="7" strokeLinejoin="round" transform="translate(-13,11)" />
        <path d={arubaCoastline} fill="#f4e4a6" stroke="#e1c577" strokeWidth="2" strokeLinejoin="round" />
        <path d={arubaReefs} fill="#f4e4a6" stroke="#e1c577" strokeWidth="1.5" strokeLinejoin="round" transform="translate(-13,11)" />
        <path d={arubaMainRoad} fill="none" stroke="rgba(20,24,29,.22)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 9" />
      </svg>
      {arubaMapPins.map((pin) => (
        <div key={pin.name} className="aruba-pin" style={{ left: pin.left, top: pin.top }}>
          {pin.ping && <span className="aruba-pin-ping" style={{ background: pin.ping, animationDelay: pin.pingDelay }} aria-hidden="true" />}
          <span className="aruba-pin-dot" aria-hidden="true">{pin.marker || pin.emoji}</span>
          <span className={classNames('aruba-pin-label', pin.label === 'left' && 'aruba-pin-label-left', pin.label === 'below' && 'aruba-pin-label-below')}>{pin.name}</span>
        </div>
      ))}
      <div className="aruba-map-stamp">
        <Navigation className="h-4 w-4" style={{ color: 'var(--primary)' }} aria-hidden="true" />
        Aruba
      </div>
    </Reveal>
  )
}

const aboutRentalSteps = [
  { title: 'Message us', desc: 'Tell us your dates and where you are staying — WhatsApp or the booking form, whichever is easier.' },
  { title: 'We confirm and come to you', desc: 'Pick your car and your pickup option — airport, hotel, Airbnb, or our office. Service fees are shown when booking.' },
  { title: 'Drive the island', desc: 'Keys in hand, unlimited mileage, and 24h roadside help a message away.' },
]

const aboutRenterBenefits = [
  { icon: Navigation, title: 'Unlimited mileage', desc: 'Explore the island without watching the odometer.' },
  { icon: DollarSign, title: 'No hidden fees', desc: 'Clear pricing before you reserve.' },
  { icon: ShieldCheck, title: 'Liability included', desc: 'Basic Third-Party Liability on every booking.' },
  { icon: CalendarDays, title: 'Flexible rentals', desc: 'Weekend trips, vacations, and monthly stays.' },
]

const aboutRentalStandard = [
  { icon: Heart, title: 'Family owned', desc: 'Direct care from a local Aruba team.' },
  { icon: Sparkles, title: 'Prepared cars', desc: 'Clean, reliable vehicles before every pickup.' },
  { icon: MapPin, title: 'Flexible pickup', desc: 'Airport, hotel, Airbnb, or office options.' },
  { icon: WhatsAppIcon, title: 'Easy to reach', desc: 'Message us on WhatsApp for trip help.' },
]

const aboutIslandTips = [
  { icon: Umbrella, title: 'Beaches for every mood', desc: 'Calm, shallow water on the west coast; wild, windswept views on the east.' },
  { icon: Navigation, title: 'Drive the full island', desc: 'From Oranjestad to the lighthouse and Baby Beach, most highlights are under an hour apart.' },
  { icon: Sun, title: 'Sunsets worth planning for', desc: 'Park up on the west coast by 6:30 PM and watch the sky turn gold over the water.' },
  { icon: Compass, title: 'Paved roads only, please', desc: 'Our cars are not allowed on gravel, sand or in Arikok National Park. For those spots, book a guided jeep or UTV tour.' },
]

function AboutTileGrid({ items }) {
  return (
    <div className="about-tiles">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <div key={item.title} className="about-tile">
            <Icon aria-hidden="true" />
            <div>
              <div className="about-tile-title">{item.title}</div>
              <div className="about-tile-desc">{item.desc}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function AboutPage() {
  const { whatsappHref } = useSiteContact()
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="about-hero-grid">
        <Reveal className="about-hero-copy">
          <span className="about-eyebrow">About us</span>
          <h1 className="about-title">Bon bini to Next Gen Car Rental Aruba.</h1>
          <p className="about-lede">
            We are a family-owned car rental company in Aruba, built around friendly service, clean vehicles, and fair rental options for visitors who want to enjoy the island without stress.
          </p>
          <div className="about-cta-row">
            <Link to="/booking" className="about-btn about-btn-primary">
              Book your car
              <ArrowRight className="about-btn-arrow h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="about-btn about-btn-whatsapp"
              onClick={() => trackContactIntent('whatsapp', 'about_hero')}
            >
              <WhatsAppIcon className="h-5 w-5" />
              Message on WhatsApp
            </a>
          </div>
        </Reveal>
        <Reveal delay={120}>
          <IslandScene />
        </Reveal>
        </div>
      </section>

      <section className="about-team-section mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="about-team-band">
          {/* This is the LCP element on mobile — it sits inside the fold, so it
              is eager, high priority, and served as WebP at the width actually
              rendered (43 KB on a phone rather than the 143 KB JPEG). */}
          <picture>
            <source type="image/webp" srcSet={aboutTeamWebp} sizes={aboutTeamSizes} />
            <img src={aboutTeam} alt="Next Gen team handing over keys in Aruba" width="1280" height="960" loading="eager" fetchPriority="high" decoding="async" />
          </picture>
          <div className="about-team-scrim" aria-hidden="true" />
          <div className="about-team-caption">
            <span className="about-team-badge">Santa Cruz, Aruba</span>
            <p className="about-team-line">A local team that treats your trip personally.</p>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="about-split">
          <Reveal>
            <h2 className="about-h2">Family-owned, island-ready.</h2>
            <p className="about-body">
              Whether you are visiting Aruba for a few days, planning a longer stay, or need a last-minute rental, our goal is to make the process simple. We help you choose the right vehicle, arrange a convenient pickup, and get you on the road with confidence.
            </p>
            <p className="about-body">
              Next Gen focuses on quality over quantity. Every rental should feel personal, dependable, and worth what you spend, from your first message to the moment you return the keys.
            </p>
            <Reveal className="about-card" delay={60} style={{ marginTop: '1.75rem' }}>
              <div className="about-card-head">
                <span className="about-card-icon"><KeyRound className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="about-card-title">How renting works</h3>
              </div>
              <div className="about-steps">
                {aboutRentalSteps.map((step, index) => (
                  <div key={step.title} className="about-step">
                    <div className="about-step-rail">
                      <span className="about-step-num">{index + 1}</span>
                      {index < aboutRentalSteps.length - 1 && <span className="about-step-line" aria-hidden="true" />}
                    </div>
                    <div className="about-step-body">
                      <div className="about-step-title">{step.title}</div>
                      <div className="about-step-desc">{step.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          </Reveal>
          <div className="about-stack">
            <Reveal className="about-card" delay={80}>
              <div className="about-card-head">
                <span className="about-card-icon"><Navigation className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="about-card-title">Renter benefits</h3>
              </div>
              <AboutTileGrid items={aboutRenterBenefits} />
            </Reveal>
            <Reveal className="about-card-dark" delay={160}>
              <div className="about-card-head">
                <span className="about-card-icon"><Heart className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="about-card-title">Our rental standard</h3>
              </div>
              <AboutTileGrid items={aboutRentalStandard} />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="about-local">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <Reveal className="about-local-intro">
            <span className="about-eyebrow about-eyebrow-dark">Local knowledge</span>
            <h2 className="about-h2" style={{ marginTop: '1.25rem' }}>We know the island, not just the cars.</h2>
            <p className="about-body">
              Aruba is small enough to explore in a day and rich enough to enjoy for weeks. Ask us where to go — we will point you to the right beach, the best sunset, and the roads worth the detour.
            </p>
          </Reveal>
          <div className="about-local-grid">
            <ArubaMap />
            <div className="about-tips">
              {aboutIslandTips.map((tip, index) => {
                const Icon = tip.icon
                return (
                  <Reveal key={tip.title} className="about-tip" delay={80 + index * 60}>
                    <span className="about-tip-icon"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <div>
                      <h3>{tip.title}</h3>
                      <p>{tip.desc}</p>
                    </div>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <AboutClosingCta whatsappHref={whatsappHref} />
      </section>
    </>
  )
}

function AboutClosingCta({ whatsappHref }) {
  const ref = useRef(null)
  useEffect(() => observeScene(ref.current), [])
  return (
    <Reveal className="about-cta-card">
      <div className="about-cta-glow" aria-hidden="true" />
      <div className="about-cta-copy">
        <h2 className="about-cta-title">Ready to explore Aruba?</h2>
        <p className="about-cta-lede">Reserve in under two minutes. Clear service pricing and a local team a message away.</p>
        <div className="about-cta-row">
          <Link to="/booking" className="about-btn about-btn-primary">
            Book your car
            <ArrowRight className="about-btn-arrow h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="about-btn about-btn-ghost"
            onClick={() => trackContactIntent('whatsapp', 'about_closing_cta')}
          >
            <WhatsAppIcon className="h-5 w-5" />
            WhatsApp us
          </a>
        </div>
      </div>
      <div ref={ref} className="about-cta-road ng-scene">
        <div className="about-cta-road-line" aria-hidden="true" />
        <VehicleConvoy />
      </div>
    </Reveal>
  )
}

function ContactPage({ data }) {
  const { phone: publicPhone, whatsappHref } = useSiteContact()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [whatsappCountry, setWhatsappCountry] = useState('US')
  const [whatsappPhone, setWhatsappPhone] = useState('')
  const [noWhatsapp, setNoWhatsapp] = useState(false)
  const [phoneCountry, setPhoneCountry] = useState('US')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  // The toast alone was easy to miss, so the form itself confirms the send.
  const [sentTo, setSentTo] = useState('')
  async function submit(event) {
    event.preventDefault()
    const contactNumber = noWhatsapp
      ? fullPhoneForCountry(phoneCountry, phone)
      : fullPhoneForCountry(whatsappCountry, whatsappPhone)
    if (!firstName || !lastName || !contactNumber || !email || !message) {
      data.toast('Please fill in all fields.', 'error')
      return
    }
    if (!validEmail(email)) {
      data.toast('Please enter a valid email address.', 'error')
      return
    }
    if (!isValidNationalPhone(noWhatsapp ? phone : whatsappPhone, noWhatsapp ? phoneCountry : whatsappCountry)) {
      data.toast('Please enter a valid phone number.', 'error')
      return
    }
    trackEvent('contact_form_submit', { form_name: 'contact' })
    setSending(true)
    try {
      await sendContactMessage({
        firstName,
        lastName,
        email,
        phone: contactNumber,
        contactMethod: noWhatsapp ? 'Phone' : 'WhatsApp',
        message,
      })
      setFirstName('')
      setLastName('')
      setWhatsappPhone('')
      setPhone('')
      setSentTo(email)
      setEmail('')
      setMessage('')
      data.toast("Message sent! We'll get back to you shortly.")
    } catch (error) {
      data.toast(error.message || 'We could not send your message. Please try again.', 'error')
    } finally {
      setSending(false)
    }
  }
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <span className="text-xs font-semibold uppercase tracking-wider bg-primary inline-block rounded-full px-3 py-1">Contact</span>
        <h1 className="mt-6 text-5xl font-bold tracking-tight">Get in touch</h1>
        <p className="mt-4 text-lg text-muted-foreground">Questions about a booking, special requests, or just want to chat about your trip? We're here.</p>
        <div className="contact-reservation-actions">
          <a className="booking-availability-whatsapp" href={whatsappHref} target="_blank" rel="noreferrer" onClick={() => trackContactIntent('whatsapp', 'contact_page')}>
            <WhatsAppIcon aria-hidden="true" className="h-5 w-5" /> <span>Message us on WhatsApp</span>
          </a>
          <a className="contact-reservation-call" href={`tel:+${onlyDigits(publicPhone)}`} onClick={() => trackContactIntent('phone', 'contact_page')}>
            <Phone aria-hidden="true" className="h-5 w-5" /> <span>Call reservations</span>
          </a>
        </div>
      </div>
      <div className="contact-layout mt-12 grid items-start gap-10 lg:grid-cols-2">
        <div className="contact-form-shell rounded-3xl border border-border bg-card">
        {sentTo ? (
          <div className="contact-sent" role="status" aria-live="polite">
            <span className="contact-sent-check" aria-hidden="true">
              <Check className="h-8 w-8" />
            </span>
            <h2 className="contact-sent-title">Message sent</h2>
            <p className="contact-sent-copy">
              <span>Thanks — your message is on its way to our team in Santa Cruz. We reply to</span>
              {' '}<strong>{sentTo}</strong>{' '}
              <span>within 24 hours, usually much sooner.</span>
            </p>
            <div className="contact-sent-actions">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="about-btn about-btn-whatsapp"
                onClick={() => trackContactIntent('whatsapp', 'contact_sent')}
              >
                <WhatsAppIcon className="h-5 w-5" />
                Need a faster reply?
              </a>
              <button type="button" className="contact-sent-reset" onClick={() => setSentTo('')}>
                Send another message
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={submit} className="contact-form space-y-5 p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" id="first-name"><Input id="first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} maxLength="80" /></Field>
            <Field label="Last name" id="last-name"><Input id="last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} maxLength="80" /></Field>
          </div>
          <Field label="WhatsApp number">
            <div className="flex flex-col gap-2 sm:flex-row">
              <CountryCodePicker
                value={whatsappCountry}
                disabled={noWhatsapp}
                label="WhatsApp country code"
                onChange={(country) => {
                  setWhatsappCountry(country)
                  setWhatsappPhone((value) => onlyDigits(value).slice(0, phoneDigitsFor(country)))
                }}
              />
              <Input
                inputMode="tel"
                disabled={noWhatsapp}
                aria-label="WhatsApp number"
                value={formatNationalPhone(whatsappCountry, whatsappPhone)}
                onChange={(event) => setWhatsappPhone(onlyDigits(event.target.value).slice(0, phoneDigitsFor(whatsappCountry)))}
                placeholder={phoneExampleFor(whatsappCountry)}
                className="h-11 rounded-xl"
              />
            </div>
          </Field>
          <div className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" aria-labelledby="contact-no-whatsapp-label" checked={noWhatsapp} onChange={(event) => setNoWhatsapp(event.target.checked)} className="h-5 w-5 shrink-0 cursor-pointer accent-primary" />
            <span id="contact-no-whatsapp-label">I don't have WhatsApp</span>
          </div>
          {noWhatsapp && (
            <Field label="Phone number">
              <div className="flex flex-col gap-2 sm:flex-row">
                <CountryCodePicker
                  value={phoneCountry}
                  label="Phone country code"
                  onChange={(country) => {
                    setPhoneCountry(country)
                    setPhone((value) => onlyDigits(value).slice(0, phoneDigitsFor(country)))
                  }}
                />
                <Input
                  inputMode="tel"
                  aria-label="Phone number"
                  value={formatNationalPhone(phoneCountry, phone)}
                  onChange={(event) => setPhone(onlyDigits(event.target.value).slice(0, phoneDigitsFor(phoneCountry)))}
                  placeholder={phoneExampleFor(phoneCountry)}
                  className="h-11 rounded-xl"
                />
              </div>
            </Field>
          )}
          <Field label="Email" id="email"><Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength="255" /></Field>
          <Field label="Message" id="message"><Textarea id="message" rows="6" value={message} onChange={(event) => setMessage(event.target.value)} maxLength="1000" /></Field>
          <Button type="submit" disabled={sending} className="w-full rounded-full text-base font-semibold" size="lg">{sending ? 'Sending...' : 'Send message'}</Button>
        </form>
        )}
        </div>
        <div className="space-y-4">
          {[
            { icon: MapPin, label: 'Visit us', value: data.settings.address, href: data.settings.mapsUrl || googleMapsUrl, external: true },
            { icon: WhatsAppIcon, label: 'WhatsApp', value: publicPhone, href: whatsappHref, external: true },
            { icon: Mail, label: 'Email', value: reservationsEmail, href: `mailto:${reservationsEmail}` },
            { icon: Clock, label: 'Hours', value: data.settings.hours },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5">
              <div className="rounded-xl bg-primary/15 p-2.5"><item.icon className="h-5 w-5" /></div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{item.label}</div>
                {item.href ? (
                  <a
                    href={item.href}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noreferrer' : undefined}
                    className="mt-1 inline-block font-medium hover:text-foreground"
                    onClick={() => {
                      if (item.label === 'WhatsApp') trackContactIntent('whatsapp', 'contact_page')
                      if (item.label === 'Email') trackContactIntent('email', 'contact_page')
                      if (item.label === 'Visit us') trackContactIntent('map', 'contact_page')
                    }}
                  >
                    {item.value}
                  </a>
                ) : (
                  <div className="mt-1 font-medium">{item.value}</div>
                )}
              </div>
            </div>
          ))}
          <div className="overflow-hidden rounded-3xl border border-border bg-card">
            <iframe
              title="Directions to Next Gen Car Rental Aruba"
              src={`${googleMapsEmbedUrl}&hl=${localeFromPath(window.location.pathname)}`}
              className="aspect-video w-full"
              style={{ border: 0, minHeight: 320 }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <div className="flex items-center justify-between gap-3 p-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Directions</div>
                <div className="mt-1 font-medium">{data.settings.address}</div>
              </div>
              <a href={data.settings.mapsUrl || googleMapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground" onClick={() => trackContactIntent('map', 'contact_map')}>
                Open map <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const airportBenefitIcons = {
  shuttle: PlaneLanding,
  mileage: Navigation,
  roadside: Clock,
  liability: ShieldCheck,
  cancel: CalendarDays,
  family: Heart,
}

function AirportCarRentalPage({ data }) {
  const settings = React.useContext(SiteSettingsContext)
  const { whatsappHref } = useSiteContact()
  const locale = localeFromPath(window.location.pathname)
  const content = getAirportPageContent(locale)
  const phone = String(settings.pickupPhone || pickupPhone).trim()
  const pickupWhatsappHref = `https://wa.me/${phone.replace(/\D/g, '')}`
  const activeCars = data.cars.filter((car) => car.status === 'active')

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">
          <PlaneLanding className="h-4 w-4" aria-hidden="true" /> {content.eyebrow}
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">{content.heading}</h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">{content.intro}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link to="/booking" className="inline-flex">
            <Button size="lg" className="rounded-full text-base font-semibold">{content.bookLabel} <ArrowRight className="ml-1 h-4 w-4" /></Button>
          </Link>
          <a href={whatsappHref} target="_blank" rel="noreferrer" className="booking-availability-whatsapp" onClick={() => trackContactIntent('whatsapp', 'airport_page_hero')}>
            <WhatsAppIcon className="h-5 w-5" /> <span>{content.whatsappLabel}</span>
          </a>
        </div>
      </div>

      <section className="mt-14" aria-labelledby="airport-benefits-title">
        <h2 id="airport-benefits-title" className="text-3xl font-bold tracking-tight">{content.benefitsTitle}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {content.benefits.map((item) => {
            const Icon = airportBenefitIcons[item.key] || Check
            return (
              <article key={item.key} className="flex items-start gap-4 rounded-3xl border border-border bg-card p-6">
                <div className="rounded-xl bg-primary/15 p-2"><Icon className="h-5 w-5" aria-hidden="true" /></div>
                <div>
                  <h3 className="text-lg font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.desc}</p>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section id="airport-pickup" className="pickup-instructions mt-14 overflow-hidden rounded-[2rem] border border-border bg-card" aria-labelledby="airport-steps-title">
        <div className="pickup-instructions-header">
          <div className="pickup-instructions-icon"><PlaneLanding className="h-6 w-6" /></div>
          <div>
            <h2 id="airport-steps-title" className="text-2xl font-bold tracking-tight sm:text-3xl">{content.stepsTitle}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{content.stepsIntro}</p>
          </div>
        </div>
        <div className="pickup-instructions-grid">
          <ol className="pickup-steps">
            {content.steps.map((step, index) => (
              <li key={step}>
                <span>{index + 1}</span>
                {index === 0
                  ? <div><p>{step.replace('{phone}', phone)}</p><PhoneActions phone={phone} whatsappHref={pickupWhatsappHref} source="airport_page_pickup" /></div>
                  : <p>{step}</p>}
              </li>
            ))}
          </ol>
          <p className="pickup-whatsapp-note" role="note">{content.stepsNote}</p>
          <section className="pickup-video-card" aria-labelledby="airport-video-title">
            <h3 id="airport-video-title">{content.videoTitle}</h3>
            <div className="pickup-video-frame">
              <iframe
                src="https://www.youtube-nocookie.com/embed/kvzWH-8ugeI"
                title={content.videoTitle}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </section>
        </div>
      </section>

      <section className="mt-14 max-w-3xl" aria-labelledby="airport-why-title">
        <h2 id="airport-why-title" className="text-3xl font-bold tracking-tight">{content.whyTitle}</h2>
        {content.whyParagraphs.map((text) => <p key={text} className="mt-4 leading-7 text-muted-foreground">{text}</p>)}
      </section>

      <section className="mt-14" aria-labelledby="airport-fleet-title">
        <h2 id="airport-fleet-title" className="text-3xl font-bold tracking-tight">{content.fleetTitle}</h2>
        <p className="mt-2 text-muted-foreground">{content.fleetIntro}</p>
        <div className="fleet-grid mt-8 grid gap-4 sm:gap-5 lg:gap-6">{activeCars.map((car) => <CarCard key={car.id} car={car} />)}</div>
      </section>

      <section className="mt-14 max-w-3xl rounded-3xl border border-border bg-card p-6" aria-labelledby="airport-return-title">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-primary/15 p-2"><PlaneTakeoff className="h-5 w-5" aria-hidden="true" /></div>
          <div>
            <h2 id="airport-return-title" className="text-xl font-bold">{content.returnTitle}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{content.returnText}</p>
          </div>
        </div>
      </section>

      <section className="mt-14" aria-labelledby="airport-faq-title">
        <h2 id="airport-faq-title" className="text-3xl font-bold tracking-tight">{content.faqTitle}</h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {content.faq.map(([question, answer]) => (
            <article key={question} className="rounded-3xl border border-border bg-card p-6">
              <h3 className="text-lg font-bold">{question}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="faq-contact-card mt-14">
        <div className="faq-contact-icon"><PlaneLanding className="h-7 w-7" /></div>
        <div className="faq-contact-copy">
          <h2 className="text-xl font-bold">{content.ctaTitle}</h2>
          <p className="mt-1 text-sm text-white/70">{content.ctaText}</p>
        </div>
        <div className="faq-contact-actions">
          <Link to="/booking" className="inline-flex">
            <Button className="rounded-full font-semibold">{content.bookLabel} <ArrowRight className="ml-1 h-4 w-4" /></Button>
          </Link>
          <a href={whatsappHref} target="_blank" rel="noreferrer" className="faq-contact-whatsapp" onClick={() => trackContactIntent('whatsapp', 'airport_page_cta')}>
            <WhatsAppIcon className="h-5 w-5" /> WhatsApp
          </a>
        </div>
      </section>
    </div>
  )
}

const longTermBenefitIcons = {
  monthly: CalendarCheck,
  quote: MessageCircle,
  mileage: Navigation,
  roadside: Clock,
  liability: ShieldCheck,
  pickup: MapPin,
}

function LongTermCarRentalPage({ data }) {
  const settings = React.useContext(SiteSettingsContext)
  const locale = localeFromPath(window.location.pathname)
  const content = getLongTermPageContent(locale)
  const quoteWhatsappHref = whatsappHrefFor(settings, content.whatsappMessage)
  const activeCars = data.cars.filter((car) => car.status === 'active')

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">
          <CalendarDays className="h-4 w-4" aria-hidden="true" /> {content.eyebrow}
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">{content.heading}</h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">{content.intro}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a href={quoteWhatsappHref} target="_blank" rel="noreferrer" className="booking-availability-whatsapp" onClick={() => trackContactIntent('whatsapp', 'long_term_page_hero')}>
            <WhatsAppIcon className="h-5 w-5" /> <span>{content.quoteLabel}</span>
          </a>
          <Link to="/contact" className="inline-flex">
            <Button size="lg" variant="outline" className="rounded-full text-base font-semibold">{content.contactLabel} <ArrowRight className="ml-1 h-4 w-4" /></Button>
          </Link>
        </div>
      </div>

      <section className="mt-14" aria-labelledby="long-term-benefits-title">
        <h2 id="long-term-benefits-title" className="text-3xl font-bold tracking-tight">{content.benefitsTitle}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {content.benefits.map((item) => {
            const Icon = longTermBenefitIcons[item.key] || Check
            return (
              <article key={item.key} className="flex items-start gap-4 rounded-3xl border border-border bg-card p-6">
                <div className="rounded-xl bg-primary/15 p-2"><Icon className="h-5 w-5" aria-hidden="true" /></div>
                <div>
                  <h3 className="text-lg font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.desc}</p>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="mt-14 grid gap-8 lg:grid-cols-2" aria-label={content.whoTitle}>
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{content.whoTitle}</h2>
          <p className="mt-3 leading-7 text-muted-foreground">{content.whoIntro}</p>
          <ul className="mt-5 space-y-3">
            {content.who.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm leading-6">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{content.stepsTitle}</h2>
          <ol className="pickup-steps mt-5">
            {content.steps.map((step, index) => (
              <li key={step}><span>{index + 1}</span><p>{step}</p></li>
            ))}
          </ol>
          <p className="mt-5 text-sm leading-6 text-muted-foreground">{content.shorterNote}</p>
        </div>
      </section>

      <section className="mt-14" aria-labelledby="long-term-fleet-title">
        <h2 id="long-term-fleet-title" className="text-3xl font-bold tracking-tight">{content.fleetTitle}</h2>
        <p className="mt-2 max-w-3xl text-muted-foreground">{content.fleetIntro}</p>
        <div className="fleet-grid mt-8 grid gap-4 sm:gap-5 lg:gap-6">{activeCars.map((car) => <CarCard key={car.id} car={car} quote={{ label: content.carQuoteLabel, href: whatsappHrefFor(settings, content.carWhatsappMessage.replace('{car}', car.name)) }} />)}</div>
      </section>

      <section className="mt-14" aria-labelledby="long-term-faq-title">
        <h2 id="long-term-faq-title" className="text-3xl font-bold tracking-tight">{content.faqTitle}</h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {content.faq.map(([question, answer]) => (
            <article key={question} className="rounded-3xl border border-border bg-card p-6">
              <h3 className="text-lg font-bold">{question}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="faq-contact-card mt-14">
        <div className="faq-contact-icon"><CalendarCheck className="h-7 w-7" /></div>
        <div className="faq-contact-copy">
          <h2 className="text-xl font-bold">{content.ctaTitle}</h2>
          <p className="mt-1 text-sm text-white/70">{content.ctaText}</p>
        </div>
        <div className="faq-contact-actions">
          <a href={quoteWhatsappHref} target="_blank" rel="noreferrer" className="faq-contact-whatsapp" onClick={() => trackContactIntent('whatsapp', 'long_term_page_cta')}>
            <WhatsAppIcon className="h-5 w-5" /> WhatsApp
          </a>
          <Link to="/contact" className="inline-flex">
            <Button className="rounded-full font-semibold">{content.contactLabel} <ArrowRight className="ml-1 h-4 w-4" /></Button>
          </Link>
        </div>
      </section>
    </div>
  )
}

// Turns the road service number inside guide text into a tap-to-call link.
function withRoadServiceLink(text, source) {
  const parts = text.split(ROAD_SERVICE_PHONE)
  if (parts.length === 1) return text
  return parts.flatMap((part, index) => index === 0 ? [part] : [
    <a key={index} className="whitespace-nowrap font-semibold text-foreground underline" href={`tel:+${onlyDigits(ROAD_SERVICE_PHONE)}`} onClick={() => trackContactIntent('phone', source)}>{ROAD_SERVICE_PHONE}</a>,
    part,
  ])
}

function DrivingGuidePage() {
  const { phone, whatsappHref } = useSiteContact()
  const locale = localeFromPath(window.location.pathname)
  const content = getDrivingGuideContent(locale)

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">
          <Navigation className="h-4 w-4" aria-hidden="true" /> {content.eyebrow}
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">{content.heading}</h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">{content.intro}</p>
      </div>

      <nav className="mt-10 max-w-3xl rounded-3xl border border-border bg-card p-6" aria-labelledby="driving-toc-title">
        <h2 id="driving-toc-title" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{content.tocTitle}</h2>
        <ol className="mt-3 space-y-2">
          {content.sections.map((section, index) => (
            <li key={section.id}>
              <a href={`#${section.id}`} className="font-medium hover:underline">{index + 1}. {section.title}</a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-6 max-w-3xl">
        {content.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className={classNames('mt-12', section.warning && 'rounded-3xl border-2 border-primary bg-primary/10 p-6 sm:p-8')}
            style={{ scrollMarginTop: '6rem' }}
            aria-labelledby={`${section.id}-title`}
          >
            <h2 id={`${section.id}-title`} className="flex items-start gap-3 text-2xl font-bold tracking-tight sm:text-3xl">
              {section.warning && <CircleAlert className="mt-1 h-7 w-7 shrink-0" aria-hidden="true" />}
              <span>{section.title}</span>
            </h2>
            {(section.paragraphs || []).map((text) => <p key={text} className="mt-4 leading-7 text-muted-foreground">{text}</p>)}
            {section.diagram && <RoundaboutDiagram content={section.diagram} />}
            {section.tips && (
              <ul className="mt-5 space-y-3">
                {section.tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-3 leading-7">
                    <Check className="mt-1.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}
            {section.help && (
              <div id={`${section.id}-help`} className="mt-6 rounded-3xl border-2 border-primary bg-card p-6">
                <h3 className="flex items-start gap-3 text-xl font-bold">
                  <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" /> <span>{section.help.title}</span>
                </h3>
                {section.help.paragraphs.map((text) => <p key={text} className="mt-3 leading-7 text-muted-foreground">{withRoadServiceLink(text, 'driving_guide_road_service')}</p>)}
                <div className="mt-4 flex flex-wrap gap-3">
                  <a className="booking-availability-whatsapp" style={{ marginTop: 0 }} href={`https://wa.me/${onlyDigits(ROAD_SERVICE_PHONE)}`} target="_blank" rel="noreferrer" onClick={() => trackContactIntent('whatsapp', 'driving_guide_road_service')}>
                    <WhatsAppIcon aria-hidden="true" className="h-5 w-5" /> <span>{section.help.roadServiceWhatsappLabel}</span>
                  </a>
                  <a className="contact-reservation-call" href={`tel:+${onlyDigits(ROAD_SERVICE_PHONE)}`} onClick={() => trackContactIntent('phone', 'driving_guide_road_service')}>
                    <Phone aria-hidden="true" className="h-5 w-5" /> <span>{section.help.roadServiceLabel}</span> <span className="whitespace-nowrap font-normal">{ROAD_SERVICE_PHONE}</span>
                  </a>
                </div>
                <p className="mt-5 text-sm leading-6">{section.help.otherHelp}</p>
                <PhoneActions phone={phone} whatsappHref={whatsappHref} source="driving_guide_flat_tire" />
              </div>
            )}
            {section.note && (
              <p className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-sm leading-6">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> <span>{section.note}</span>
              </p>
            )}
          </section>
        ))}
      </div>

      <section className="mt-14" aria-labelledby="driving-faq-title">
        <h2 id="driving-faq-title" className="text-3xl font-bold tracking-tight">{content.faqTitle}</h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {content.faq.map(([question, answer]) => (
            <article key={question} className="rounded-3xl border border-border bg-card p-6">
              <h3 className="text-lg font-bold">{question}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{withRoadServiceLink(answer, 'driving_guide_faq_road_service')}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="faq-contact-card mt-14">
        <div className="faq-contact-icon"><Car className="h-7 w-7" /></div>
        <div className="faq-contact-copy">
          <h2 className="text-xl font-bold">{content.ctaTitle}</h2>
          <p className="mt-1 text-sm text-white/70">{content.ctaText}</p>
        </div>
        <div className="faq-contact-actions">
          <Link to="/booking" className="inline-flex">
            <Button className="rounded-full font-semibold">{content.bookLabel} <ArrowRight className="ml-1 h-4 w-4" /></Button>
          </Link>
          <a href={whatsappHref} target="_blank" rel="noreferrer" className="faq-contact-whatsapp" onClick={() => trackContactIntent('whatsapp', 'driving_guide_cta')}>
            <WhatsAppIcon className="h-5 w-5" /> WhatsApp
          </a>
        </div>
      </section>
    </div>
  )
}

// Who to call after a breakdown or an accident; linked from every footer.
function RoadsideHelpPage() {
  const { phone, whatsappHref } = useSiteContact()
  const content = getRoadsideHelpContent(localeFromPath(window.location.pathname))
  const { flatTire, roadside, accident, contact } = content

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{content.heading}</h1>
      <p className="mt-5 text-lg leading-8 text-muted-foreground">{content.intro}</p>

      <div className="roadside-grid">
        <section id="roadside" className="roadside-card" aria-labelledby="roadside-title">
          <h2 id="roadside-title" className="text-2xl font-bold tracking-tight">{roadside.title}</h2>
          <p className="mt-3 font-semibold leading-7">{roadside.lead}</p>
          <div className="roadside-actions">
            <a className="contact-reservation-call" href={`tel:+${onlyDigits(ROAD_SERVICE_PHONE)}`} onClick={() => trackContactIntent('phone', 'roadside_help_road_service')}>
              <Phone aria-hidden="true" className="h-5 w-5" /> <span>{flatTire.roadServiceLabel}</span> <span className="whitespace-nowrap font-normal">{ROAD_SERVICE_PHONE}</span>
            </a>
            <a className="booking-availability-whatsapp" style={{ marginTop: 0 }} href={`https://wa.me/${onlyDigits(ROAD_SERVICE_PHONE)}`} target="_blank" rel="noreferrer" onClick={() => trackContactIntent('whatsapp', 'roadside_help_road_service')}>
              <WhatsAppIcon aria-hidden="true" className="h-5 w-5" /> <span>{flatTire.roadServiceWhatsappLabel}</span>
            </a>
          </div>
          <h3 className="mt-6 font-bold">{flatTire.title}</h3>
          {flatTire.paragraphs.map((text) => <p key={text} className="mt-3 leading-7 text-muted-foreground">{withRoadServiceLink(text, 'roadside_help_road_service')}</p>)}
        </section>

        <section id="accident" className="roadside-card" aria-labelledby="accident-title">
          <h2 id="accident-title" className="text-2xl font-bold tracking-tight">{accident.title}</h2>
          <ol className="spanish-insurance-steps mt-5">
            {accident.steps.map((step, index) => (
              <li key={step}><span className="spanish-insurance-nav-number" aria-hidden="true">{index + 1}</span><span>{step.replace(/\+297 \d{3} \d{4}/, (number) => number.replaceAll(' ', '\u00a0'))}</span></li>
            ))}
          </ol>
          <div className="roadside-actions">
            {FORENSYS_PHONES.map(([label, digits]) => (
              <a key={digits} href={`tel:${digits}`} className="contact-reservation-call" onClick={() => trackContactIntent('phone', 'roadside_help_forensys')}>
                <Phone aria-hidden="true" className="h-5 w-5" /> <span>{accident.forensysLabel}</span> <span className="whitespace-nowrap font-normal">{label}</span>
              </a>
            ))}
          </div>
          <p className="mt-6 font-semibold leading-7">{accident.note}</p>
          <p className="mt-3 leading-7 text-muted-foreground">{accident.lead}</p>
        </section>
      </div>

      <section className="roadside-card mt-6" aria-labelledby="roadside-contact-title">
        <h2 id="roadside-contact-title" className="text-2xl font-bold tracking-tight">{contact.title}</h2>
        <p className="mt-3 leading-7 text-muted-foreground">{contact.text}</p>
        <PhoneActions phone={phone} whatsappHref={whatsappHref} email={reservationsEmail} source="roadside_help" />
      </section>
    </div>
  )
}

// Shown only on Spanish pages: points to the Spanish-only insurance guide.
function SpanishInsuranceTeaser({ source }) {
  const content = spanishInsuranceContent
  return (
    <Link
      to={SPANISH_INSURANCE_PATH}
      className="spanish-insurance-teaser"
      onClick={() => trackEvent('insurance_guide_click', { source })}
    >
      <span className="spanish-insurance-teaser-icon" aria-hidden="true"><ShieldCheck className="h-6 w-6" /></span>
      <span className="spanish-insurance-teaser-copy">
        <strong>{content.teaserTitle}</strong>
        <span>{content.teaserText}</span>
      </span>
      <span className="spanish-insurance-teaser-link">{content.teaserLink} <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
    </Link>
  )
}

function SpanishInsurancePage() {
  const settings = React.useContext(SiteSettingsContext)
  const { phone } = useSiteContact()
  const content = spanishInsuranceContent
  const whatsappHref = whatsappHrefFor(settings, content.whatsappMessage)
  const faqId = 'preguntas-frecuentes'
  const navIds = [...content.sections.map((section) => section.id), faqId]
  const activeSection = useActivePageSection(...navIds)
  // Sections fold open and closed so the page isn't one long scroll (owner, 2026-12-24).
  // The first section answers the question customers ask most, so it starts open.
  const [openSections, setOpenSections] = useState(() => {
    const fromHash = window.location.hash.replace('#', '')
    return new Set([content.sections[0].id, ...(navIds.includes(fromHash) ? [fromHash] : [])])
  })
  const [openFaq, setOpenFaq] = useState(() => new Set())
  const toggle = (setter, key) => setter((current) => {
    const next = new Set(current)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })
  const goToSection = (event, id) => {
    setOpenSections((current) => new Set(current).add(id))
    smoothScrollToPageSection(event, id)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> {content.eyebrow}
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">{content.heading}</h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">{content.intro}</p>
      </div>

      <div className="rental-terms-layout mt-10">
        <aside className="rental-terms-sidebar spanish-insurance-sidebar" aria-label={content.tocTitle}>
          <div className="rental-terms-toc">
            <p>{content.tocTitle}</p>
            <nav>
              {content.sections.map((section, index) => (
                <a key={section.id} href={`#${section.id}`} className={classNames(activeSection === section.id && 'is-active')} aria-current={activeSection === section.id ? 'location' : undefined} onClick={(event) => goToSection(event, section.id)}>
                  <span className="spanish-insurance-nav-number" aria-hidden="true">{index + 1}</span>
                  <span>{section.navLabel || section.title}</span>
                </a>
              ))}
              <a href={`#${faqId}`} className={classNames(activeSection === faqId && 'is-active')} aria-current={activeSection === faqId ? 'location' : undefined} onClick={(event) => smoothScrollToPageSection(event, faqId)}>
                <CircleHelp className="h-5 w-5" aria-hidden="true" />
                <span>{content.faqNavLabel}</span>
              </a>
            </nav>
          </div>
        </aside>

        <div className="rental-terms-content">
          <section className="rounded-3xl border-2 border-primary bg-card p-6 sm:p-8" aria-labelledby="insurance-summary-title">
            <h2 id="insurance-summary-title" className="text-2xl font-bold tracking-tight">{content.summaryTitle}</h2>
            <ul className="mt-4 space-y-3">
              {content.summary.map((item) => (
                <li key={item} className="flex items-start gap-3 leading-7">
                  <Check className="mt-1.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <p className="spanish-insurance-hint">{content.tapHint}</p>

          <div className="spanish-insurance-list">
            {content.sections.map((section, index) => {
              const open = openSections.has(section.id)
              return (
                <section
                  key={section.id}
                  id={section.id}
                  className={classNames('spanish-insurance-item', section.warning && 'is-warning', open && 'is-open')}
                  aria-labelledby={`${section.id}-title`}
                >
                  <h2 id={`${section.id}-title`}>
                    <button type="button" className="spanish-insurance-toggle" aria-expanded={open} aria-controls={`${section.id}-body`} onClick={() => toggle(setOpenSections, section.id)}>
                      {section.warning
                        ? <CircleAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
                        : <span className="spanish-insurance-nav-number" aria-hidden="true">{index + 1}</span>}
                      <span className="flex-1">{section.title}</span>
                      <ChevronDown className="spanish-insurance-chevron h-5 w-5 shrink-0" aria-hidden="true" />
                    </button>
                  </h2>
                  <div id={`${section.id}-body`} className="spanish-insurance-body" hidden={!open}>
                    {(section.paragraphs || []).map((text) => <p key={text} className="mt-4 leading-7 text-muted-foreground">{text}</p>)}
                    {section.table && (
                      <div className="spanish-insurance-table mt-5">
                        <div className="spanish-insurance-table-head" aria-hidden="true">
                          <span>{section.tableHeading[0]}</span><span>{section.tableHeading[1]}</span>
                        </div>
                        <dl>
                          {section.table.map(([vehicle, amount]) => (
                            <div key={vehicle} className="spanish-insurance-table-row">
                              <dt>{vehicle}</dt>
                              <dd>{amount}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                    {section.points && (
                      <ul className="mt-5 space-y-3">
                        {section.points.map(([lead, text]) => (
                          <li key={lead} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 leading-7">
                            <CircleAlert className="mt-1.5 h-5 w-5 shrink-0" aria-hidden="true" />
                            <span><strong>{lead}</strong> {text}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {section.after && <p className="mt-5 font-semibold leading-7">{section.after}</p>}
                    {section.examples && (
                      <ol className="mt-5 space-y-3">
                        {section.examples.map(([situation, outcome], exampleIndex) => (
                          <li key={situation} className="rounded-2xl border border-border bg-card p-4 leading-7">
                            <p className="font-semibold"><span className="spanish-insurance-example-label">Ejemplo {exampleIndex + 1}:</span> {situation}</p>
                            <p className="mt-2 text-muted-foreground">{outcome}</p>
                          </li>
                        ))}
                      </ol>
                    )}
                    {section.steps && (
                      <ol className="spanish-insurance-steps mt-5">
                        {section.steps.map((step, stepIndex) => (
                          <li key={step}><span className="spanish-insurance-nav-number" aria-hidden="true">{stepIndex + 1}</span><span>{step}</span></li>
                        ))}
                      </ol>
                    )}
                    {section.forensys && (
                      <div className="mt-5 flex flex-wrap gap-3">
                        {content.forensysPhones.map(([label, digits]) => (
                          <a key={digits} href={`tel:${digits}`} className="contact-reservation-call" onClick={() => trackContactIntent('phone', 'insurance_guide_forensys')}>
                            <Phone aria-hidden="true" className="h-5 w-5" /> <span>{content.forensysCallLabel}</span> <span className="whitespace-nowrap font-normal">{label}</span>
                          </a>
                        ))}
                        <a href={whatsappHref} target="_blank" rel="noreferrer" className="booking-availability-whatsapp" style={{ marginTop: 0 }} onClick={() => trackContactIntent('whatsapp', 'insurance_guide_accident')}>
                          <WhatsAppIcon className="h-5 w-5" /> <span>{content.notifyUsLabel}</span>
                        </a>
                      </div>
                    )}
                    {section.excluded && (
                      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                        {section.excluded.map((item) => (
                          <li key={item} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-sm leading-6">
                            <X className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" /> <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {section.tips && (
                      <ul className="mt-5 space-y-3">
                        {section.tips.map((tip) => (
                          <li key={tip} className="flex items-start gap-3 leading-7">
                            <Check className="mt-1.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {section.note && (
                      <p className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-sm leading-6">
                        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> <span>{section.note}</span>
                      </p>
                    )}
                  </div>
                </section>
              )
            })}
          </div>

          <section id={faqId} className="rental-terms-section mt-14" aria-labelledby="insurance-faq-title">
            <h2 id="insurance-faq-title" className="text-3xl font-bold tracking-tight">{content.faqTitle}</h2>
            <div className="spanish-insurance-list mt-6">
              {content.faq.map(([question, answer], index) => {
                const open = openFaq.has(index)
                return (
                  <article key={question} className={classNames('spanish-insurance-item is-faq', open && 'is-open')}>
                    <h3>
                      <button type="button" className="spanish-insurance-toggle" aria-expanded={open} aria-controls={`insurance-faq-${index}`} onClick={() => toggle(setOpenFaq, index)}>
                        <span className="flex-1">{question}</span>
                        <ChevronDown className="spanish-insurance-chevron h-5 w-5 shrink-0" aria-hidden="true" />
                      </button>
                    </h3>
                    <p id={`insurance-faq-${index}`} className="spanish-insurance-body mt-3 text-sm leading-6 text-muted-foreground" hidden={!open}>{answer}</p>
                  </article>
                )
              })}
            </div>
          </section>

          <p className="mt-10 text-sm leading-6 text-muted-foreground">
            {content.finalNote}{' '}
            <Link to="/rental-terms" className="font-semibold text-foreground underline">{content.termsLinkLabel}</Link>
          </p>

          <section className="faq-contact-card mt-10">
            <div className="faq-contact-icon"><ShieldCheck className="h-7 w-7" /></div>
            <div className="faq-contact-copy">
              <h2 className="text-xl font-bold">{content.ctaTitle}</h2>
              <p className="mt-1 text-sm text-white/70">{content.ctaText}</p>
            </div>
            <div className="faq-contact-actions">
              <Link to="/booking" className="inline-flex">
                <Button className="rounded-full font-semibold">{content.bookLabel} <ArrowRight className="ml-1 h-4 w-4" /></Button>
              </Link>
            </div>
          </section>
          <div className="mt-4"><PhoneActions phone={phone} whatsappHref={whatsappHref} email={reservationsEmail} source="insurance_guide" /></div>
        </div>
      </div>
    </div>
  )
}

function FaqPage() {
  const settings = React.useContext(SiteSettingsContext)
  const { phone: reservationsPhone, whatsappHref } = useSiteContact()
  const phone = String(settings.pickupPhone || pickupPhone).trim()
  const pickupWhatsappHref = `https://wa.me/${phone.replace(/\D/g, '')}`
  const locale = localeFromPath(window.location.pathname)
  const pickupContactText = locale === 'es'
    ? `Al salir del aeropuerto, llámanos o escríbenos por WhatsApp al ${phone}.`
    : locale === 'nl'
      ? `Zodra u de luchthaven verlaat, belt of WhatsAppt u ons op ${phone}.`
      : `Once you exit the airport, call or message us on WhatsApp at ${phone}.`
  const cancellationWhatsappHref = whatsappHrefFor(settings, translateText('Hi Next Gen! I’d like help changing or cancelling my reservation. My reservation number is _____.', locale))
  const activeSection = useActivePageSection('pickup-instructions', 'frequently-asked-questions', 'cancellation-policy', 'faq-contact')
  useEffect(() => {
    if (window.location.hash === '#change-or-cancel') {
      document.getElementById('change-or-cancel')?.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [])

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-block rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">FAQs</span>
        <h1 className="mt-6 text-5xl font-bold tracking-tight sm:text-6xl">Good to know before you drive.</h1>
        <p className="mt-5 text-lg text-muted-foreground">
          Quick answers about reservations, pickup options, insurance, and driving your rental around Aruba.
        </p>
      </div>

      <div className="rental-terms-layout mt-12">
        <aside className="rental-terms-sidebar" aria-label="On this page">
          <div className="rental-terms-toc">
            <p>On this page</p>
            <nav>
              <a href="#pickup-instructions" className={classNames(activeSection === 'pickup-instructions' && 'is-active')} aria-current={activeSection === 'pickup-instructions' ? 'location' : undefined} onClick={(event) => smoothScrollToPageSection(event, 'pickup-instructions')}>
                <PlaneLanding className="h-5 w-5" />
                <span>Pickup instructions</span>
              </a>
              <a href="#frequently-asked-questions" className={classNames(activeSection === 'frequently-asked-questions' && 'is-active')} aria-current={activeSection === 'frequently-asked-questions' ? 'location' : undefined} onClick={(event) => smoothScrollToPageSection(event, 'frequently-asked-questions')}>
                <CircleHelp className="h-5 w-5" />
                <span>FAQs</span>
              </a>
              <a href="#cancellation-policy" className={classNames(activeSection === 'cancellation-policy' && 'is-active')} aria-current={activeSection === 'cancellation-policy' ? 'location' : undefined} onClick={(event) => smoothScrollToPageSection(event, 'cancellation-policy')}>
                <CalendarX className="h-5 w-5" />
                <span>Cancellation policy</span>
              </a>
              <a href="#faq-contact" className={classNames(activeSection === 'faq-contact' && 'is-active')} aria-current={activeSection === 'faq-contact' ? 'location' : undefined} onClick={(event) => smoothScrollToPageSection(event, 'faq-contact')}>
                <MessageCircle className="h-5 w-5" />
                <span>Contact us</span>
              </a>
            </nav>
          </div>
        </aside>

        <div className="rental-terms-content">
          <section id="pickup-instructions" className="pickup-instructions rental-terms-section overflow-hidden rounded-[2rem] border border-border bg-card">
            <div className="pickup-instructions-header">
              <div className="pickup-instructions-icon"><PlaneLanding className="h-6 w-6" /></div>
              <div>
                <p className="text-sm font-semibold text-muted-foreground">Pickup instructions</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Aruba Airport shuttle pickup</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Follow these steps after leaving the arrivals hall and we will bring you to our nearby office.</p>
              </div>
            </div>
            <div className="pickup-instructions-grid">
              <ol className="pickup-steps">
                <li>
                  <span>1</span>
                  <div><p>{pickupContactText}</p><PhoneActions phone={phone} whatsappHref={pickupWhatsappHref} source="faq_pickup_instructions" /></div>
                </li>
                <li>
                  <span>2</span>
                  <p>After exiting the airport, turn right and walk towards the Hyatt Place Airport Hotel.</p>
                </li>
                <li>
                  <span>3</span>
                  <div className="pickup-step-copy">
                    <p>At the hotel, you&apos;ll see the Aeromall entrance, where our team member Brandon will be waiting to greet you.</p>
                    <p className="pickup-airport-warning">Please note: We DO NOT have an office inside the airport.</p>
                  </div>
                </li>
                <li>
                  <span>4</span>
                  <p>Our shuttle will meet you there and bring you to our office, about two minutes away, to finalize the paperwork.</p>
                </li>
              </ol>
              <p className="pickup-whatsapp-note" role="note" aria-label="Pickup instructions delivery timing">You will receive these pickup instructions via WhatsApp and email two days before your pickup.</p>
              <section className="pickup-video-card" aria-labelledby="pickup-walkthrough-title">
                <h3 id="pickup-walkthrough-title">Watch the pickup walkthrough</h3>
                <div className="pickup-video-frame">
                  <iframe
                    src="https://www.youtube-nocookie.com/embed/kvzWH-8ugeI"
                    title="Pickup walkthrough video"
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              </section>
              <aside className="luggage-service-card">
                <div className="luggage-service-icon"><Package className="h-6 w-6" /></div>
                <div>
                  <h3 className="text-lg font-bold">Luggage delivery service</h3>
                  <p className="mt-2 text-sm leading-6">If your luggage does not fit in the rental car, select luggage transfer at pickup, at return, or both. Each direction is charged separately, with the current price shown when booking.</p>
                </div>
              </aside>
            </div>
          </section>

          <section id="frequently-asked-questions" className="rental-terms-section">
            <div className="faq-section-heading">
              <div className="faq-section-heading-icon"><CircleHelp className="h-6 w-6" /></div>
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Frequently asked questions</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Quick answers about reservations, pickup options, insurance, and driving your rental around Aruba.</p>
              </div>
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              {faqItems.map((item) => (
                <article id={item.id} key={item.question} className="scroll-mt-24 rounded-3xl border border-border bg-card p-6">
                  <h3 className="text-lg font-bold">{item.question}</h3>
                  {item.id === 'change-or-cancel' ? (
                    <div className="mt-3 text-sm leading-6 text-muted-foreground">
                      <p>See our <a href="#cancellation-policy" className="font-semibold text-foreground underline" onClick={(event) => smoothScrollToPageSection(event, 'cancellation-policy')}>cancellation policy</a> for fees and deadlines.</p>
                      <p className="mt-3">Have your reservation number ready when you contact us.</p>
                      <a href={cancellationWhatsappHref} target="_blank" rel="noreferrer" className="booking-availability-whatsapp" onClick={() => trackContactIntent('whatsapp', 'faq_cancellation')}>
                        <WhatsAppIcon className="h-5 w-5" /> <span>Message us on WhatsApp</span>
                      </a>
                      <p className="mt-3"><span>Call us</span> <a href={`tel:+${onlyDigits(reservationsPhone)}`} className="faq-reservations-link font-semibold text-foreground" onClick={() => trackContactIntent('phone', 'faq_cancellation')}>{reservationsPhone}</a></p>
                      <p className="mt-1"><span>Email</span> <a href={`mailto:${reservationsEmail}`} className="faq-reservations-link font-semibold text-foreground" onClick={() => trackContactIntent('email', 'faq_cancellation')}>{reservationsEmail}</a></p>
                    </div>
                  ) : item.id === 'flat-tire' ? (
                    <div className="mt-3 text-sm leading-6 text-muted-foreground">
                      <p>{item.answer}</p>
                      <div className="mt-3 flex flex-wrap gap-3">
                        <a href={`https://wa.me/${onlyDigits(ROAD_SERVICE_PHONE)}`} target="_blank" rel="noreferrer" className="booking-availability-whatsapp" style={{ marginTop: 0 }} onClick={() => trackContactIntent('whatsapp', 'faq_road_service')}>
                          <WhatsAppIcon className="h-5 w-5" /> <span>WhatsApp road service</span>
                        </a>
                        <a href={`tel:+${onlyDigits(ROAD_SERVICE_PHONE)}`} className="contact-reservation-call" onClick={() => trackContactIntent('phone', 'faq_road_service')}>
                          <Phone aria-hidden="true" className="h-5 w-5" /> <span>Call road service</span> <span className="whitespace-nowrap font-normal">{ROAD_SERVICE_PHONE}</span>
                        </a>
                      </div>
                    </div>
                  ) : item.id === 'insurance' && locale === SPANISH_INSURANCE_LOCALE ? (
                    <div className="mt-3 text-sm leading-6 text-muted-foreground">
                      <p>{item.answer}</p>
                      <Link to={SPANISH_INSURANCE_PATH} className="mt-3 inline-flex items-center gap-1 font-semibold text-foreground underline">{spanishInsuranceContent.teaserLink} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                    </div>
                  ) : <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.answer}</p>}
                </article>
              ))}
            </div>
          </section>

          <section id="cancellation-policy" className="rental-terms-section">
            <div className="faq-section-heading">
              <div className="faq-section-heading-icon"><CalendarX className="h-6 w-6" /></div>
              <div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Cancellation policy</h2>
              </div>
            </div>
            <div className="mt-6 rounded-3xl border border-border bg-card p-6"><CancellationPolicyDetails /></div>
          </section>

          <section id="faq-contact" className="faq-contact-card rental-terms-section">
            <div className="faq-contact-icon"><MessageCircle className="h-7 w-7" /></div>
            <div className="faq-contact-copy">
              <h2 className="text-xl font-bold">Still have a question?</h2>
              <p className="mt-1 text-sm text-white/70">Send us your trip dates and pickup plan. We will help you choose the right vehicle.</p>
            </div>
            <div className="faq-contact-actions">
              <Link to="/contact" className="inline-flex">
                <Button className="rounded-full font-semibold">Contact us <ArrowRight className="ml-1 h-4 w-4" /></Button>
              </Link>
              <a href={whatsappHref} target="_blank" rel="noreferrer" className="faq-contact-whatsapp" onClick={() => trackContactIntent('whatsapp', 'faq_contact_cta')}>
                <WhatsAppIcon className="h-5 w-5" /> Message us
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function useActivePageSection(...sectionIds) {
  const [activeSection, setActiveSection] = useState(sectionIds[0])
  const sectionKey = sectionIds.join('|')

  useEffect(() => {
    const sections = sectionKey.split('|').map((id) => document.getElementById(id)).filter(Boolean)
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (visible?.target?.id) setActiveSection(visible.target.id)
      },
      { rootMargin: '-20% 0px -48% 0px', threshold: [0.05, 0.25, 0.6] },
    )
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [sectionKey])

  return activeSection
}

function RentalTermsPage() {
  const { phone, whatsappHref } = useSiteContact()
  const settings = React.useContext(SiteSettingsContext)
  const activeSection = useActivePageSection('terms-conditions', 'insurance')
  const locale = localeFromPath(window.location.pathname)
  // The language switch on the Spanish insurance page sends English and Dutch
  // visitors here, to #insurance.
  useEffect(() => {
    if (window.location.hash === '#insurance') {
      document.getElementById('insurance')?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
  }, [])

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-block rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">Rental terms</span>
        <h1 className="mt-6 text-5xl font-bold tracking-tight sm:text-6xl">Clear terms for renting in Aruba.</h1>
        <p className="mt-5 text-lg text-muted-foreground">
          These summaries explain the main rental responsibilities and insurance basics before pickup. Your signed rental agreement and selected coverage control the final terms.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">Next Gen Auto is operated by Next Gen Vacations and More VBA.</p>
      </div>

      <div className="rental-terms-layout mt-12">
        <aside className="rental-terms-sidebar" aria-label="On this page">
          <div className="rental-terms-toc">
            <p>On this page</p>
            <nav>
              <a href="#terms-conditions" className={classNames(activeSection === 'terms-conditions' && 'is-active')} aria-current={activeSection === 'terms-conditions' ? 'location' : undefined} onClick={(event) => smoothScrollToPageSection(event, 'terms-conditions')}>
                <FileText className="h-5 w-5" />
                <span>Terms & Conditions</span>
              </a>
              <a href="#cancellation" onClick={(event) => smoothScrollToPageSection(event, 'cancellation')}>Cancellation policy</a>
              <a href="#insurance" className={classNames(activeSection === 'insurance' && 'is-active')} aria-current={activeSection === 'insurance' ? 'location' : undefined} onClick={(event) => smoothScrollToPageSection(event, 'insurance')}>
                <ShieldCheck className="h-5 w-5" />
                <span>Insurance</span>
              </a>
            </nav>
          </div>
        </aside>

        <div className="rental-terms-content">
          <section id="terms-conditions" className="rental-terms-section">
            <div className="rental-section-heading">
              <div className="inline-flex rounded-2xl bg-primary/15 p-3"><FileText className="h-6 w-6" /></div>
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Terms & Conditions</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">The practical rules for bookings, pickup, vehicle use, returns, and renter responsibility.</p>
              </div>
            </div>
            <div className="term-reading-grid">
              {rentalTerms.map((item) => (
                <article key={item.title} className="term-reading-card">
                  <div className="term-reading-card-icon"><item.icon className="h-5 w-5" /></div>
                  <div>
                    <h3 className="text-lg font-bold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section id="cancellation" className="rental-terms-section">
            <h2 className="text-3xl font-bold tracking-tight">Cancellation policy</h2>
            <div className="mt-5 rounded-2xl border border-border bg-card p-6"><CancellationPolicyDetails /><p className="mt-4 text-sm">To cancel or change your request, contact us with your reservation number.</p><PhoneActions phone={phone} whatsappHref={whatsappHrefFor(settings, translateText('Hi Next Gen! I’d like help changing or cancelling my reservation. My reservation number is _____.', localeFromPath(window.location.pathname)))} email={reservationsEmail} source="rental_terms_cancellation" /></div>
          </section>

          <section id="insurance" className="rental-terms-section">
            <div className="rental-section-heading">
              <div className="inline-flex rounded-2xl bg-primary/15 p-3"><ShieldCheck className="h-6 w-6" /></div>
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Insurance</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">How basic liability, optional waivers, and common exclusions normally work for local rentals.</p>
              </div>
            </div>
            {locale === SPANISH_INSURANCE_LOCALE && <SpanishInsuranceTeaser source="rental_terms" />}
            <div className="term-reading-grid">
              {insuranceTerms.map((item) => (
                <article key={item.title} className="term-reading-card term-reading-card-insurance">
                  <div className="term-reading-card-icon"><item.icon className="h-5 w-5" /></div>
                  <div>
                    <h3 className="text-lg font-bold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="rental-ready-card">
            <div className="rental-ready-icon"><CalendarCheck className="h-7 w-7" /></div>
            <div className="rental-ready-copy">
              <h2 className="text-2xl font-bold">Ready to book?</h2>
              <p className="mt-1 text-sm text-white/70">Choose your dates, vehicle class, and pickup location in a few steps.</p>
            </div>
            <div className="rental-ready-actions">
              <Link to="/booking" className="rental-terms-cta inline-flex shrink-0">
                <Button className="rounded-full font-semibold">Book now <ArrowRight className="ml-1 h-4 w-4" /></Button>
              </Link>
              <a href={whatsappHref} target="_blank" rel="noreferrer" className="rental-ready-whatsapp" onClick={() => trackContactIntent('whatsapp', 'rental_terms_cta')}>
                <WhatsAppIcon className="h-5 w-5" /> Message us
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function PrivacyPolicyPage() {
  const country = document.querySelector('meta[name="nga-country"]')?.content || ''
  const [choice, setChoice] = useState(() => readSaved(consentStorageKey) || '')

  useEffect(() => {
    const syncChoice = () => setChoice(readSaved(consentStorageKey) || '')
    window.addEventListener('nga:analytics-consent-changed', syncChoice)
    return () => window.removeEventListener('nga:analytics-consent-changed', syncChoice)
  }, [])

  function saveChoice(nextChoice) {
    saveInBrowser(consentStorageKey, nextChoice)
    saveInBrowser('nga.cookieConsent.updatedAt', new Date().toISOString())
    setChoice(nextChoice)
    notifyAnalyticsConsentChanged()
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-block rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-foreground">Privacy policy</span>
        <h1 className="mt-6 text-5xl font-bold tracking-tight sm:text-6xl">How we handle your information.</h1>
        <p className="mt-5 text-lg text-muted-foreground">
          This policy explains what Next Gen Vacations and More VBA, operating as Next Gen Auto, may collect through this website, how we use it, and how cookie consent works for analytics and advertising tools.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">Last updated: July 24, 2026</p>
      </div>

      <section className="mt-12 rounded-3xl border border-border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">Cookie consent</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Current non-essential cookie preference:{' '}
              <span className="font-semibold text-foreground">{effectiveConsentLabel({ country, choice })}</span>
            </p>
          </div>
          <div className="privacy-consent-actions flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="rounded-full" onClick={() => saveChoice('accepted')}>Accept analytics & marketing</Button>
            <Button type="button" variant="outline" className="rounded-full" onClick={() => saveChoice('rejected')}>Reject non-essential</Button>
          </div>
        </div>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        {privacyPolicySections.map((section) => (
          <article key={section.title} className="rounded-3xl border border-border bg-card p-6">
            <h2 className="text-lg font-bold">{section.title}</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{section.body}</p>
          </article>
        ))}
      </section>

      <section className="mt-12 rounded-3xl border border-border bg-secondary/40 p-6">
        <h2 className="text-xl font-bold">Important note</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Google Consent Mode applies your saved choice to analytics and advertising storage. In regions where prior consent is required, optional storage remains denied until you accept it. You can update your preference here at any time.
        </p>
      </section>
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-32 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link to="/" className="mt-6 inline-block"><Button className="rounded-full">Home</Button></Link>
    </div>
  )
}

function AdminApp({ location, data }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const stored = localStorage.getItem('nga.admin.sidebarCollapsed')
      if (stored !== null) return stored === 'true'
      return window.matchMedia('(max-width: 1023px)').matches
    } catch {
      return false
    }
  })
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname])
  if (location.pathname === '/admin/login') return <AdminLogin data={data} />
  if (!data.session) return <AdminLogin data={data} />
  const nav = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { to: '/admin/bookings', label: 'Bookings', icon: ClipboardList },
    { to: '/admin/calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/admin/messages', label: 'Messages', icon: MessageCircle },
    { to: '/admin/cars', label: 'Cars', icon: Car },
    { to: '/admin/availability', label: 'Availability', icon: CalendarDays },
    { to: '/admin/addons', label: 'Add-ons', icon: Package },
    { to: '/admin/referrals', label: 'Partners & referrals', icon: Users },
    { to: '/admin/policies', label: 'Policies', icon: FileText },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ]
  async function signOut() {
    setMobileMenuOpen(false)
    try {
      await data.signOutAdmin()
      navigate('/admin/login')
    } catch (error) {
      data.toast(error.message || 'Unable to sign out.', 'error')
    }
  }
  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current
      try {
        localStorage.setItem('nga.admin.sidebarCollapsed', String(next))
      } catch {}
      return next
    })
  }
  function adminNavClass(active, collapsed = false) {
    return classNames(
      'admin-nav-item group relative flex items-center rounded-xl py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      collapsed ? 'justify-center px-2' : 'gap-3 px-3',
      active
        ? 'is-active bg-foreground text-background shadow-sm'
        : 'text-sidebar-foreground/70 hover:bg-foreground/10 hover:text-sidebar-foreground',
      collapsed && 'is-collapsed',
    )
  }
  function navLabelClass(collapsed) {
    return collapsed ? 'sr-only' : 'truncate'
  }
  return (
    <div className="flex min-h-screen bg-secondary/40">
      <aside className={classNames('admin-sidebar sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-sidebar md:flex', sidebarCollapsed && 'is-collapsed')}>
        <div className={classNames('flex items-center', sidebarCollapsed ? 'justify-center' : 'justify-between gap-3')}>
          <Link to="/admin" aria-label="Next Gen Auto admin dashboard" className={classNames('rounded-2xl py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', sidebarCollapsed ? 'px-0' : 'px-2')}>
            <BrandLogo compact tight markOnly={sidebarCollapsed} />
          </Link>
          {!sidebarCollapsed && (
            <button
              type="button"
              aria-label="Collapse sidebar"
              onClick={toggleSidebar}
              className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>
        {sidebarCollapsed && (
          <button
            type="button"
            aria-label="Expand sidebar"
            onClick={toggleSidebar}
            className="mx-auto mt-3 rounded-full p-2 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}
        <nav className="mt-6 flex-1 space-y-1" aria-label="Admin">
          {nav.map((item) => {
            const active = item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={adminNavClass(active, sidebarCollapsed)}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className={classNames('admin-sidebar-label', navLabelClass(sidebarCollapsed))}>{item.label}</span>
              </Link>
            )
          })}
        </nav>
        <div className="mt-4 space-y-2 border-t border-border pt-4">
          <Link to="/" title={sidebarCollapsed ? 'View site' : undefined} className={classNames('flex items-center rounded-xl py-2 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', sidebarCollapsed ? 'justify-center px-2' : 'gap-2 px-3')}>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span className={classNames('admin-sidebar-label', navLabelClass(sidebarCollapsed))}>View site</span>
          </Link>
          <button type="button" onClick={signOut} title={sidebarCollapsed ? `Sign out ${data.session.email}` : undefined} className={classNames('flex w-full items-center rounded-xl py-2 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', sidebarCollapsed ? 'justify-center px-2' : 'gap-2 px-3 text-left')}>
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className={classNames('admin-sidebar-label', navLabelClass(sidebarCollapsed))}>Sign out · {data.session.email}</span>
          </button>
        </div>
      </aside>
      <div className="relative min-w-0 flex-1 overflow-x-hidden">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background px-4 py-3 sm:px-6 md:hidden">
          <BrandLogo compact tight />
          <button
            className="rounded-full p-2 hover:bg-accent"
            aria-label="Toggle admin menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="admin-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Admin menu" id="admin-mobile-menu">
            <button type="button" aria-label="Close admin menu" className="absolute inset-0 bg-foreground/35" onClick={() => setMobileMenuOpen(false)} />
            <div className="admin-mobile-drawer absolute inset-y-0 left-0 flex flex-col border-r border-border bg-sidebar p-4 shadow-2xl shadow-foreground/20 animate-admin-drawer">
              <div className="flex items-center justify-between gap-3">
                <BrandLogo compact tight />
                <button type="button" aria-label="Close admin menu" className="rounded-full p-2 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setMobileMenuOpen(false)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="mt-6 space-y-1" aria-label="Admin mobile">
                {nav.map((item) => {
                  const active = item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to)
                  return (
                    <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={adminNavClass(active)} onClick={() => setMobileMenuOpen(false)}>
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  )
                })}
              </nav>
              <div className="mt-auto space-y-2 border-t border-border pt-4">
                <Link to="/" className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground" onClick={() => setMobileMenuOpen(false)}>
                  <ExternalLink className="h-3.5 w-3.5" /> View site
                </Link>
                <button onClick={signOut} className="flex w-full items-center gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground">
                  <LogOut className="h-3.5 w-3.5" /> Sign out · {data.session.email}
                </button>
              </div>
            </div>
          </div>
        )}
        <main className="min-w-0 p-4 sm:p-6 lg:p-8 xl:p-10"><AdminRoutes location={location} data={data} /></main>
      </div>
    </div>
  )
}

function AdminLogin({ data }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setFormError('')
    setLoading(true)
    try {
      const session = await adminLogin({ email, password })
      data.setBookings([])
      data.setSession(session)
      data.toast('Welcome back!')
      if (window.location.pathname !== '/admin/bookings') navigate('/admin')
    } catch (error) {
      const message = error.message || 'Invalid credentials.'
      setFormError(message)
      data.toast(message, 'error')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary/40 px-4">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-xl">
        <div className="flex justify-center"><BrandLogo compact tight /></div>
        <h1 className="mt-4 text-center text-2xl font-bold">Admin sign in</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">Manage cars, bookings and settings.</p>
        <form onSubmit={submit} className="mt-6 space-y-4" aria-describedby={formError ? 'admin-login-error' : undefined}>
          {formError && (
            <div id="admin-login-error" role="alert" className="rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
              {formError}
            </div>
          )}
          <Field label="Email" id="e"><Input id="e" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
          <Field label="Password" id="p"><Input id="p" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></Field>
          <Button type="submit" className="w-full rounded-full text-base font-semibold" size="lg" disabled={loading} aria-busy={loading}>{loading ? 'Signing in...' : 'Sign in'}</Button>
        </form>
      </div>
    </div>
  )
}

function AdminRoutes({ location, data }) {
  if (location.pathname === '/admin' || location.pathname === '/admin/') return <AdminDashboard data={data} />
  if (location.pathname === '/admin/bookings') return <AdminBookings data={data} />
  if (location.pathname === '/admin/calendar') return <AdminCalendar data={data} />
  if (location.pathname === '/admin/messages') return <AdminMessages data={data} />
  if (location.pathname === '/admin/cars') return <AdminCars data={data} />
  if (location.pathname === '/admin/availability') return <AdminAvailability data={data} components={{ Button, Select, Field, DateInput }} />
  if (location.pathname === '/admin/addons') return <AdminAddons data={data} />
  if (location.pathname === '/admin/policies') return <AdminPolicies data={data} />
  if (location.pathname === '/admin/referrals') return <AdminReferrals data={data} components={{ Button, Input, Field, Select, Modal }} />
  if (location.pathname === '/admin/settings') return <AdminSettings data={data} />
  return <AdminDashboard data={data} />
}

function AdminPageHeader({ title, description, action }) {
  return (
    <div className="admin-page-header flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="admin-page-header-action flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  )
}

function StatusBadge({ booking }) {
  const { visualStatus, label: presentationLabel } = getAdminBookingStatusPresentation(booking)
  const label = presentationLabel || statusBadgeLabels[booking.status] || statusLabels[booking.status] || booking.status
  return <span aria-label={`Status: ${label}`} className={classNames('admin-status-badge', `admin-status-badge--${visualStatus}`)}>{label}</span>
}

function AdminDashboard({ data }) {
  const [selectedId, setSelectedId] = useState(null)
  const adminBookings = data.bookings.filter((booking) => booking?.id)
  const selected = adminBookings.find((booking) => booking.id === selectedId)
  const pending = adminBookings.filter((booking) => booking.status === 'pending').length
  const upcoming = adminBookings.filter((booking) => ['pending', 'confirmed', NOMORA_RECORD_STATUS].includes(booking.status) && booking.pickupDate >= todayISO()).length
  const pickups = adminBookings.filter((booking) => booking.pickupDate === todayISO() && booking.status !== 'cancelled').length
  const answered = adminBookings.filter((booking) => ['confirmed', 'rejected', 'cancelled'].includes(booking.status)).length
  const recent = [...adminBookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)
  return (
    <div className="admin-page admin-dashboard-page space-y-8">
      <AdminPageHeader title="Dashboard" description="An overview of today's operations." />
      <div className="admin-stat-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pending bookings" value={pending} icon={Clock} />
        <Stat label="Upcoming bookings" value={upcoming} icon={CalendarDays} />
        <Stat label="Pickups today" value={pickups} icon={CalendarCheck} />
        <Stat label="Answered requests" value={answered} icon={CircleCheck} />
      </div>
      <div className="rounded-3xl border border-border bg-card">
        <div className="border-b border-border p-6"><h2 className="text-lg font-bold">Recent bookings</h2></div>
        {recent.length === 0 ? <p className="p-12 text-center text-muted-foreground">No bookings yet. Try the public booking flow to see them appear here.</p> : (
          <>
            <Table className="admin-dashboard-recent-table">
              <thead className="bg-secondary/50 text-xs uppercase tracking-wider text-muted-foreground"><tr>{['Requested', 'Customer', 'Car', 'Dates', 'Daily rate', 'Status'].map((h) => <th key={h} className="px-6 py-3 text-left">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">{recent.map((booking) => {
                const car = data.cars.find((item) => item.id === booking.carId)
                return (
                  <tr key={booking.id} className="cursor-pointer transition-colors hover:bg-secondary/35" onClick={() => setSelectedId(booking.id)}>
                    <td className="px-6 py-4">
                      <div className="font-medium">{formatDateTime(booking.createdAt)}</div>
                      <div className="mt-1 font-mono text-xs text-muted-foreground">{bookingRef(booking)}</div>
                    </td>
                    <td className="px-6 py-4">{booking.customerName}</td>
                    <td className="px-6 py-4">{booking.vehicleName || car?.name || '-'}</td>
                    <td className="px-6 py-4 text-muted-foreground">{formatDate(booking.pickupDate)} → {formatDate(booking.returnDate)}</td>
                    <td className="px-6 py-4 font-semibold">{formatCurrency(bookingDailyRate(booking, car))}/day</td>
                    <td className="px-6 py-4"><StatusBadge booking={booking} /></td>
                  </tr>
                )
              })}</tbody>
            </Table>
            <div className="admin-dashboard-recent-cards divide-y divide-border">
              {recent.map((booking) => {
                const car = data.cars.find((item) => item.id === booking.carId)
                return <DashboardBookingCard key={booking.id} booking={booking} car={car} onOpen={() => setSelectedId(booking.id)} />
              })}
            </div>
          </>
        )}
      </div>
      <AdminBookingActionModal selected={selected} data={data} onClose={() => setSelectedId(null)} />
    </div>
  )
}

function Stat({ label, value, icon: Icon }) {
  return (
    <div className="admin-stat-card rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span><Icon className="h-4 w-4 text-muted-foreground" /></div>
      <div className="mt-3 text-3xl font-bold">{value}</div>
    </div>
  )
}

function DashboardBookingCard({ booking, car, onOpen }) {
  return (
    <button type="button" className="admin-mobile-list-row w-full text-left transition-colors hover:bg-secondary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={onOpen}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-semibold">{booking.customerName || '-'}</div>
          <div className="mt-1 text-xs text-muted-foreground">{booking.vehicleName || car?.name || '-'} · {formatCurrency(bookingDailyRate(booking, car))}/day</div>
        </div>
        <StatusBadge booking={booking} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
        <div><span className="block font-semibold uppercase tracking-wider text-muted-foreground">Requested</span><span className="mt-1 block">{formatCompactDateTime(booking.createdAt)}</span></div>
        <div><span className="block font-semibold uppercase tracking-wider text-muted-foreground">Dates</span><span className="mt-1 block">{formatCompactDate(booking.pickupDate)} → {formatCompactDate(booking.returnDate)}</span></div>
      </div>
    </button>
  )
}

function Table({ children, className = '' }) {
  return <div className={classNames('overflow-x-auto', className)}><table className="w-full min-w-[760px] text-sm">{children}</table></div>
}

function AdminMessages({ data }) {
  const [messages, setMessages] = useState({ upcoming: [], sent: [] })
  const [activeTab, setActiveTab] = useState('upcoming')
  const [searchTerm, setSearchTerm] = useState('')
  const [dateFilter, setDateFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sortConfig, setSortConfig] = useState({ key: 'deliverySchedule', direction: 'asc' })
  const [columnPrefs, setColumnPrefs] = useStoredState('nga.admin.messages.columns.v1', {})
  const [columnEditorOpen, setColumnEditorOpen] = useState(false)
  const [pageSize, setPageSize] = useState('20')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastRefreshedAt, setLastRefreshedAt] = useState('')

  async function loadMessages({ quiet = false } = {}) {
    if (!quiet) setLoading(true)
    setError('')
    try {
      const nextMessages = await fetchAdminMessages()
      setMessages({
        upcoming: Array.isArray(nextMessages.upcoming) ? nextMessages.upcoming : [],
        sent: Array.isArray(nextMessages.sent) ? nextMessages.sent : [],
      })
      setLastRefreshedAt(nextMessages.fetchedAt || new Date().toISOString())
      if (quiet) data.toast('Messages refreshed.')
    } catch (nextError) {
      const message = nextError.message || 'Unable to load messages.'
      setError(message)
      if (quiet) data.toast(message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMessages()
  }, [])

  useEffect(() => {
    setPage(1)
  }, [activeTab, searchTerm, dateFilter, dateFrom, dateTo, pageSize])

  const dateRanges = useMemo(() => {
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)
    const weekStart = new Date(today)
    weekStart.setDate(today.getDate() - today.getDay())
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekStart.getDate() + 6)
    return {
      yesterday: { start: dateValue(yesterday), end: dateValue(yesterday) },
      today: { start: dateValue(today), end: dateValue(today) },
      tomorrow: { start: dateValue(tomorrow), end: dateValue(tomorrow) },
      week: { start: dateValue(weekStart), end: dateValue(weekEnd) },
      custom: { start: dateFrom, end: dateTo },
    }
  }, [dateFrom, dateTo])

  const currentRows = messages[activeTab] || []
  const rows = useMemo(() => {
    const term = normalizeSearch(searchTerm)
    const compactTerm = compactSearch(searchTerm)
    const digitTerm = onlyDigits(searchTerm)
    const range = dateRanges[dateFilter]
    const direction = sortConfig.direction === 'asc' ? 1 : -1
    return [...currentRows]
      .filter((message) => {
        if (!range) return true
        const scheduledDate = messageDateValue(message.deliverySchedule)
        if (!scheduledDate) return false
        if (range.start && scheduledDate < range.start) return false
        if (range.end && scheduledDate > range.end) return false
        return true
      })
      .filter((message) => messageMatchesSearch(message, term, compactTerm, digitTerm))
      .sort((a, b) => {
        const av = messageSortValue(a, sortConfig.key)
        const bv = messageSortValue(b, sortConfig.key)
        if (typeof av === 'number' || typeof bv === 'number') return ((Number(av) || 0) - (Number(bv) || 0)) * direction
        return String(av || '').localeCompare(String(bv || '')) * direction
      })
  }, [currentRows, dateFilter, dateRanges, searchTerm, sortConfig])

  const numericPageSize = Number(pageSize) || 20
  const pageCount = Math.max(1, Math.ceil(rows.length / numericPageSize))
  const safePage = Math.min(page, pageCount)
  const pageRows = rows.slice((safePage - 1) * numericPageSize, safePage * numericPageSize)
  const allColumns = useMemo(() => messageColumnsForTab(activeTab), [activeTab])
  const activeColumnPrefs = useMemo(() => normalizeMessageColumnPrefs(columnPrefs?.[activeTab], activeTab), [activeTab, columnPrefs])
  const orderedColumns = activeColumnPrefs.order.map((key) => allColumns.find((column) => column.key === key)).filter(Boolean)
  const visibleColumns = orderedColumns.filter((column) => !activeColumnPrefs.hidden.includes(column.key))
  const visibleColumnCount = visibleColumns.length

  function updateColumnPrefs(tab, updater) {
    setColumnPrefs((current) => {
      const nextPrefs = updater(normalizeMessageColumnPrefs(current?.[tab], tab))
      return { ...(current || {}), [tab]: nextPrefs }
    })
  }

  function toggleColumn(key) {
    updateColumnPrefs(activeTab, (prefs) => {
      const hidden = prefs.hidden.includes(key)
        ? prefs.hidden.filter((item) => item !== key)
        : visibleColumnCount <= 1
          ? prefs.hidden
          : [...prefs.hidden, key]
      return { ...prefs, hidden }
    })
  }

  function moveColumn(key, direction) {
    updateColumnPrefs(activeTab, (prefs) => {
      const index = prefs.order.indexOf(key)
      const nextIndex = index + direction
      if (index === -1 || nextIndex < 0 || nextIndex >= prefs.order.length) return prefs
      const order = [...prefs.order]
      const [item] = order.splice(index, 1)
      order.splice(nextIndex, 0, item)
      return { ...prefs, order }
    })
  }

  function resetColumns() {
    updateColumnPrefs(activeTab, () => defaultMessageColumnPrefs(activeTab))
  }

  function changeSort(key) {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  function clearFilters() {
    setSearchTerm('')
    setDateFilter('all')
    setDateFrom('')
    setDateTo('')
  }

  return (
    <div className="admin-page admin-messages-page space-y-6">
      <AdminPageHeader
        title="Messages"
        description="Scheduled and sent customer message records from n8n."
        action={(
          <>
          {lastRefreshedAt && <span className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground">Last refreshed {formatMessageDateTime(lastRefreshedAt)}</span>}
          <Button type="button" variant="outline" className="rounded-full" onClick={() => loadMessages({ quiet: true })} disabled={loading}>
            <RefreshCw className={classNames('h-4 w-4', loading && 'animate-spin')} />
            Refresh
          </Button>
          </>
        )}
      />

      <div className="flex gap-2 rounded-2xl border border-border bg-card p-2" aria-label="Message views">
        {[
          ['upcoming', 'Upcoming', messages.upcoming.length],
          ['sent', 'Sent', messages.sent.length],
        ].map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={classNames(
              'flex min-w-fit items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              activeTab === key ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
          >
            {label}
            <span className={classNames('rounded-full px-2 py-0.5 text-xs', activeTab === key ? 'bg-background/20 text-background' : 'bg-secondary text-muted-foreground')}>{count}</span>
          </button>
        ))}
      </div>

      <div className="admin-messages-filter-grid rounded-2xl border border-border bg-card p-3">
        <div className="admin-filter-control admin-messages-search-field">
          <Label className="admin-filter-label">Search messages</Label>
          <div className="admin-search-control">
            <Search className="admin-search-icon" />
            <Input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Name, RID, phone, key, status..." className="admin-search-input" />
          </div>
        </div>
        <div className="admin-messages-filter-presets" aria-label="Delivery schedule quick filters">
          {[
            ['all', 'All'],
            ['yesterday', 'Yesterday'],
            ['today', 'Today'],
            ['tomorrow', 'Tomorrow'],
            ['week', 'This week'],
            ['custom', 'Custom'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setDateFilter(key)
                if (key !== 'custom') {
                  setDateFrom('')
                  setDateTo('')
                }
              }}
              className={classNames(
                'rounded-full border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                dateFilter === key ? 'border-foreground bg-foreground text-background' : 'border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Field label="Delivery from" className="admin-filter-control admin-messages-date-field">
          <DateInput
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => {
              setDateFrom(event.target.value)
              setDateFilter('custom')
            }}
          />
        </Field>
        <Field label="Delivery to" className="admin-filter-control admin-messages-date-field">
          <DateInput
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => {
              setDateTo(event.target.value)
              setDateFilter('custom')
            }}
          />
        </Field>
        <Button type="button" variant="outline" className="admin-messages-clear rounded-full" onClick={clearFilters}>Clear</Button>
      </div>

      <div className="admin-messages-results-card overflow-hidden rounded-3xl border border-border bg-card">
        <div className="admin-messages-table-toolbar border-b border-border px-4 py-3">
          <div className="text-sm font-semibold">{rows.length} {rows.length === 1 ? 'message' : 'messages'}</div>
          <div className="admin-messages-table-actions text-sm">
            <Button type="button" variant="outline" className="rounded-full" size="sm" onClick={() => setColumnEditorOpen(true)}>
              <Settings className="h-4 w-4" />
              Columns
            </Button>
            <span className="text-muted-foreground">Rows</span>
            <Select value={pageSize} onChange={(event) => setPageSize(event.target.value)} className="w-24">
              <option value="20">20</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </Select>
          </div>
        </div>

        {error && <div className="m-4 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">{error}</div>}
        {loading && !error ? (
          <p className="p-12 text-center text-muted-foreground">Loading messages...</p>
        ) : pageRows.length === 0 ? (
          <p className="p-12 text-center text-muted-foreground">No messages found.</p>
        ) : (
          <>
          <div className="admin-messages-mobile-list divide-y divide-border">
            {pageRows.map((message, index) => (
              <MessageMobileCard key={messageRowKey(message, index)} message={message} onOpen={() => setSelected(message)} activeTab={activeTab} />
            ))}
          </div>
          <div className="admin-messages-table">
            <table className="w-full text-sm" style={{ minWidth: `${Math.max(760, visibleColumns.length * 150)}px` }}>
              <thead className="bg-secondary/50 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {visibleColumns.map((column) => (
                    <th key={column.key} className="px-4 py-3 text-left">
                      <button type="button" className="inline-flex items-center gap-1.5 rounded-md text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => changeSort(column.key)}>
                        {column.label}
                        <ArrowUpDown className={classNames('h-3.5 w-3.5', sortConfig.key === column.key ? 'text-foreground' : 'text-muted-foreground/70')} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageRows.map((message, index) => (
                  <tr key={messageRowKey(message, index)} className="cursor-pointer transition-colors hover:bg-secondary/30" onClick={() => setSelected(message)}>
                    {visibleColumns.map((column) => {
                      const value = column.format ? column.format(message[column.key]) : (message[column.key] || '-')
                      return (
                        <td key={column.key} className={classNames('px-4 py-4 align-top', ['messageID', 'messageKey', 'rID'].includes(column.key) && 'font-mono text-xs')}>
                          <span className="block max-w-56 truncate" title={String(value)}>{value}</span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {rows.length > 0 && (
          <div className="admin-messages-pager border-t border-border px-4 py-3 text-sm">
            <span className="text-muted-foreground">Page {safePage} of {pageCount}</span>
            <div className="admin-messages-pager-actions">
              <Button type="button" variant="outline" className="rounded-full" size="sm" disabled={safePage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
              <Button type="button" variant="outline" className="rounded-full" size="sm" disabled={safePage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next</Button>
            </div>
          </div>
        )}
      </div>

      <Modal open={columnEditorOpen} onClose={() => setColumnEditorOpen(false)} title={`${activeTab === 'sent' ? 'Sent' : 'Upcoming'} columns`} className="max-w-2xl">
        <div className="space-y-4">
          <div className="rounded-2xl border border-border">
            {orderedColumns.map((column, index) => {
              const visible = !activeColumnPrefs.hidden.includes(column.key)
              return (
                <div key={column.key} className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0">
                  <label className="flex min-w-0 flex-1 items-center gap-3 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={visible}
                      disabled={visible && visibleColumnCount <= 1}
                      onChange={() => toggleColumn(column.key)}
                      className="h-4 w-4 rounded border-border"
                    />
                    <span className="truncate">{column.label}</span>
                  </label>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" variant="outline" size="icon" aria-label={`Move ${column.label} up`} disabled={index === 0} onClick={() => moveColumn(column.key, -1)}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="outline" size="icon" aria-label={`Move ${column.label} down`} disabled={index === orderedColumns.length - 1} onClick={() => moveColumn(column.key, 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex justify-end">
            <Button type="button" variant="outline" className="rounded-full" onClick={resetColumns}>Reset columns</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.clientName || 'Message'} · ${selected.rID || selected.messageID || selected.id}` : ''} className="max-w-5xl">
        {selected && (
          <div className="space-y-5">
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <Info label="Delivery schedule" value={formatMessageDateTime(selected.deliverySchedule)} />
              <Info label="Appointment date/time" value={formatMessageDateTime(selected.appointmentDateTime)} />
              <Info label="Status" value={selected.status || '-'} />
              <Info label="Updated at" value={formatMessageDateTime(selected.updatedAt)} />
              <Info label="Last update" value={formatMessageDateTime(selected.lastUpdate)} />
              <Info label="Language" value={selected.preferredLanguage || 'English'} />
            </div>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <Info label="Client name" value={selected.clientName || '-'} />
              <Info label="Client phone" value={selected.clientPhoneNumber || '-'} />
              <Info label="RID" value={selected.rID || '-'} />
              <Info label="Location ID" value={selected.locationID || '-'} />
              <Info label="Message key" value={selected.messageKey || '-'} />
              <Info label="Message ID" value={selected.messageID || '-'} />
              <Info label="Created at" value={formatMessageDateTime(selected.createdAt)} />
              <Info label="Sent at" value={formatMessageDateTime(selected.sentAt)} />
            </div>
            {selected.message && (
              <div className="rounded-2xl bg-secondary/45 px-4 py-3 text-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Message</div>
                <div className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{selected.message}</div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

function MessageMobileCard({ message, onOpen, activeTab }) {
  return (
    <button type="button" className="admin-mobile-list-row w-full text-left transition-colors hover:bg-secondary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={onOpen}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-semibold">{message.clientName || 'Customer'}</div>
          <div className="mt-1 truncate font-mono text-xs text-muted-foreground">{message.rID || message.messageID || '-'}</div>
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground">{message.status || activeTab}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
        <div><span className="block font-semibold uppercase tracking-wider text-muted-foreground">Delivery</span><span className="mt-1 block">{formatMessageDateTime(message.deliverySchedule)}</span></div>
        <div><span className="block font-semibold uppercase tracking-wider text-muted-foreground">Appointment</span><span className="mt-1 block">{formatMessageDateTime(message.appointmentDateTime)}</span></div>
      </div>
    </button>
  )
}

function AdminBookings({ data }) {
  // New bookings arrive under "In Nomora" once Nomora takes them. The list
  // opens there unless a request from before the switch still waits here, or
  // the admin has already picked a tab while the data was loading.
  const opensOnNomora = () => usesNomoraPricing(data.pricingSource) && !data.bookings.some((booking) => booking.status === 'pending')
  const [filter, setFilter] = useState(() => (opensOnNomora() ? NOMORA_RECORD_STATUS : 'pending'))
  const filterSettled = useRef(false)
  useEffect(() => {
    if (filterSettled.current || !data.siteDataLoaded || !data.bookingsLoaded) return
    filterSettled.current = true
    if (opensOnNomora()) setFilter(NOMORA_RECORD_STATUS)
  }, [data.siteDataLoaded, data.bookingsLoaded])
  const [searchTerm, setSearchTerm] = useState('')
  const [carFilter, setCarFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sortConfig, setSortConfig] = useState({ key: 'createdAt', direction: 'desc' })
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get('booking'))
  const adminBookings = [...data.bookings, ...(data.deletedBookings || [])].filter((booking) => booking?.id)
  const selected = adminBookings.find((booking) => booking.id === selectedId)
  useEffect(() => {
    data.refreshAdminData?.().catch(() => {})
  }, [filter])
  const counts = statuses.reduce((acc, status) => {
    acc[status] = adminBookings.filter((booking) => matchesBookingFilter(booking, status)).length
    return acc
  }, {})
  const rows = useMemo(() => {
    const term = normalizeSearch(searchTerm)
    const direction = sortConfig.direction === 'asc' ? 1 : -1
    const valueForSort = (booking) => {
      const rowCar = data.cars.find((item) => item.id === booking.carId)
      if (sortConfig.key === 'customer') return normalizeSearch(booking.customerName)
      if (sortConfig.key === 'car') return normalizeSearch(booking.vehicleName || rowCar?.name)
      if (sortConfig.key === 'pickup') return booking.pickupDate || ''
      if (sortConfig.key === 'return') return booking.returnDate || ''
      if (sortConfig.key === 'dailyRate') return bookingDailyRate(booking, rowCar)
      if (sortConfig.key === 'status') return booking.status || ''
      if (sortConfig.key === 'answeredAt') return answeredAt(booking)
      if (sortConfig.key === 'deletedAt') return booking.deletedAt || ''
      return booking.createdAt || ''
    }
    return adminBookings
      .filter((booking) => matchesBookingFilter(booking, filter))
      .filter((booking) => carFilter === 'all' || booking.carId === carFilter)
      .filter((booking) => !dateFrom || booking.pickupDate >= dateFrom)
      .filter((booking) => !dateTo || booking.pickupDate <= dateTo)
      .filter((booking) => {
        if (!term) return true
        const rowCar = data.cars.find((item) => item.id === booking.carId)
        return bookingSearchText(booking, rowCar).includes(term)
      })
      .sort((a, b) => {
        const av = valueForSort(a)
        const bv = valueForSort(b)
        if (typeof av === 'number' || typeof bv === 'number') return ((Number(av) || 0) - (Number(bv) || 0)) * direction
        return String(av || '').localeCompare(String(bv || '')) * direction
      })
  }, [adminBookings, carFilter, data.cars, dateFrom, dateTo, filter, searchTerm, sortConfig])

  function closeSelected() {
    setSelectedId(null)
    if (window.location.search) window.history.replaceState({}, '', '/admin/bookings')
  }

  function openBooking(id) {
    setSelectedId(id)
    window.history.replaceState({}, '', `/admin/bookings?booking=${encodeURIComponent(id)}`)
  }
  function openBookingFromKeyboard(event, id) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    openBooking(id)
  }
  function changeSort(key) {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }))
  }
  const tableColumns = [
    { key: filter === 'deleted' ? 'deletedAt' : 'createdAt', label: filter === 'deleted' ? 'Deleted' : 'Requested' },
    { key: 'customer', label: 'Customer' },
    { key: 'car', label: 'Car' },
    { key: 'pickup', label: 'Pickup' },
    { key: 'return', label: 'Return' },
    { key: 'dailyRate', label: 'Daily rate' },
    { key: 'answeredAt', label: 'Answered' },
    { key: 'status', label: 'Status' },
  ]

  return (
    <div className="admin-page admin-bookings-page space-y-6">
      <AdminPageHeader
        title="Bookings"
        description="Search, review, confirm, reject, and track every reservation request."
      />
      <BookingAlerts />
      <div className="admin-status-filters flex gap-2 rounded-2xl border border-border bg-card p-2" aria-label="Booking status filters">
        {statuses.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={filter === status}
            onClick={() => {
              filterSettled.current = true
              setFilter(status)
              setSortConfig((current) => status === 'deleted' ? { key: 'deletedAt', direction: 'desc' } : current.key === 'deletedAt' ? { key: 'createdAt', direction: 'desc' } : current)
            }}
            className={classNames(
              'admin-status-filter flex min-w-fit items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              filter === status ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
          >
            {statusLabels[status] || status}
            <span className={classNames('rounded-full px-2 py-0.5 text-xs', filter === status ? 'bg-background/20 text-background' : 'bg-secondary text-muted-foreground')}>{counts[status] || 0}</span>
          </button>
        ))}
      </div>
      <div className="admin-bookings-filter-grid rounded-2xl border border-border bg-card p-3">
        <div className="admin-filter-control admin-bookings-search-field">
          <Label className="admin-filter-label">Search any booking</Label>
          <div className="admin-search-control">
            <Search className="admin-search-icon" />
            <Input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Name, email, ID, flight, car, location..." className="admin-search-input" />
          </div>
        </div>
        <Field label="Car type" className="admin-filter-control">
          <Select value={carFilter} onChange={(event) => setCarFilter(event.target.value)} className="w-full">
            <option value="all">All cars</option>
            {data.cars.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </Field>
        <Field label="Pickup from" className="admin-filter-control"><DateInput value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></Field>
        <Field label="Pickup to" className="admin-filter-control"><DateInput value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></Field>
        <div className="admin-bookings-clear-filter flex items-end">
          <Button variant="outline" className="w-full rounded-full" size="sm" onClick={() => { setSearchTerm(''); setCarFilter('all'); setDateFrom(''); setDateTo(''); setFilter(filter === 'deleted' ? 'deleted' : 'all') }}>Clear</Button>
        </div>
      </div>
      {filter === 'deleted' && <p className="text-sm text-muted-foreground">Deleted bookings are kept here and can be restored.</p>}
      <div className="admin-bookings-card overflow-hidden rounded-3xl border border-border bg-card">
        {rows.length === 0 ? <p className="p-12 text-center text-muted-foreground">{filter === 'deleted' ? 'No deleted bookings found.' : 'No bookings yet.'}</p> : (
          <Table className="admin-bookings-table">
            <thead className="bg-secondary/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {tableColumns.map((column) => (
                  <th key={column.key} className="px-4 py-3 text-left">
                    <button type="button" className="inline-flex items-center gap-1.5 rounded-md text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => changeSort(column.key)}>
                      {column.label}
                      <ArrowUpDown className={classNames('h-3.5 w-3.5', sortConfig.key === column.key ? 'text-foreground' : 'text-muted-foreground/70')} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">{rows.map((booking) => {
              const rowCar = data.cars.find((item) => item.id === booking.carId)
              return (
                <tr
                  key={booking.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Open booking ${booking.id.slice(0, 8).toUpperCase()} for ${booking.customerName}`}
                  className={classNames('cursor-pointer outline-none transition-colors hover:bg-secondary/30 focus-visible:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', booking.status === 'pending' && 'border-l-4 border-amber-400')}
                  onClick={() => openBooking(booking.id)}
                  onKeyDown={(event) => openBookingFromKeyboard(event, booking.id)}
                >
                  <td className="px-4 py-4">
                    <div className="font-medium">{formatDateTime(filter === 'deleted' ? booking.deletedAt : booking.createdAt)}</div>
                    <div className="mt-1 font-mono text-xs text-muted-foreground">{bookingRef(booking)}</div>
                  </td>
                  <td className="max-w-48 px-4 py-4 font-medium">
                    <span className="block truncate">{booking.customerName}</span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">{booking.customerEmail}</span>
                    <span className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground">
                      {booking.customerWhatsapp ? <WhatsAppIcon className="h-3 w-3 shrink-0 text-[#25d366]" /> : <Phone className="h-3 w-3 shrink-0" />}
                      {booking.customerWhatsapp || booking.customerPhone || 'No phone provided'}
                    </span>
                  </td>
                  <td className="max-w-44 px-4 py-4"><span className="block truncate font-medium">{booking.vehicleName || rowCar?.name || '-'}</span><span className="mt-1 block text-xs text-muted-foreground">{bookingDuration(booking)} days</span></td>
                  <td className="px-4 py-4 text-muted-foreground">{formatDate(booking.pickupDate)}{booking.pickupTime ? `, ${formatTime(booking.pickupTime)}` : ''}</td>
                  <td className="px-4 py-4 text-muted-foreground">{formatDate(booking.returnDate)}{booking.returnTime ? `, ${formatTime(booking.returnTime)}` : ''}</td>
                  <td className="px-4 py-4 font-semibold">{formatCurrency(bookingDailyRate(booking, rowCar))}/day</td>
                  <td className="px-4 py-4 text-muted-foreground">{answeredAt(booking) ? formatDateTime(answeredAt(booking)) : '-'}</td>
                  <td className="px-4 py-4"><StatusBadge booking={booking} /></td>
                </tr>
              )
            })}</tbody>
          </Table>
        )}
        {rows.length > 0 && (
          <div className="admin-bookings-cards grid gap-3 p-3">
            {rows.map((booking) => {
              const rowCar = data.cars.find((item) => item.id === booking.carId)
              return <AdminBookingCard key={booking.id} booking={booking} car={rowCar} onOpen={() => openBooking(booking.id)} />
            })}
          </div>
        )}
      </div>
      <AdminBookingActionModal selected={selected} data={data} onClose={closeSelected} />
    </div>
  )
}

function AdminBookingCard({ booking, car, onOpen }) {
  const [expanded, setExpanded] = useState(false)
  const pickup = `${formatCompactDate(booking.pickupDate)}${booking.pickupTime ? `, ${formatCompactTime(booking.pickupTime)}` : ''}`
  const ret = `${formatCompactDate(booking.returnDate)}${booking.returnTime ? `, ${formatCompactTime(booking.returnTime)}` : ''}`
  const fullPickup = `${formatDate(booking.pickupDate)}${booking.pickupTime ? `, ${formatTime(booking.pickupTime)}` : ''}`
  const fullReturn = `${formatDate(booking.returnDate)}${booking.returnTime ? `, ${formatTime(booking.returnTime)}` : ''}`
  const dailyRate = bookingDailyRate(booking, car)
  const vehicle = booking.vehicleName || car?.name || 'Selected vehicle'
  const pickupLocation = booking.pickupLocation || '-'
  const returnLocation = booking.returnLocation || '-'
  return (
    <article
      className={classNames(
        'admin-booking-card w-full rounded-2xl border border-border bg-background p-3 text-left shadow-sm transition-colors hover:border-primary/50',
        booking.status === 'pending' && 'border-l-4 border-l-amber-400',
      )}
    >
      <div className="admin-booking-card-row grid items-center gap-2">
        <div className="admin-booking-card-person min-w-0">
          <div className="truncate font-semibold text-muted-foreground">{formatCompactDateTime(booking.createdAt)}</div>
          <div className="mt-0.5 truncate font-mono text-muted-foreground">{bookingRef(booking)}</div>
          <div className="mt-0.5 truncate font-bold">{booking.customerName}</div>
        </div>
        <CompactInfo label="Pickup" value={pickup} className="booking-card-field--date" />
        <CompactInfo label="Return" value={ret} className="booking-card-field--date" />
        <CompactInfo label="Pickup loc." value={pickupLocation} className="booking-card-field--location" />
        <CompactInfo label="Return loc." value={returnLocation} className="booking-card-field--location" />
        <CompactInfo label="Vehicle" value={vehicle} className="booking-card-field--vehicle" />
        <CompactInfo label="Rate" value={`${formatCurrency(dailyRate)}/day`} className="booking-card-field--rate" />
        <div className="admin-booking-card-actions flex shrink-0 items-center justify-end gap-2">
          <StatusBadge booking={booking} />
          <button
            type="button"
            aria-label={expanded ? 'Collapse booking details' : 'Expand booking details'}
            aria-expanded={expanded}
            className="admin-card-expand-button"
            onClick={() => setExpanded((current) => !current)}
          >
            <ChevronDown className={classNames('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
          </button>
        </div>
      </div>
      <div className="admin-booking-card-mobile-summary">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{booking.customerName || '-'}</div>
            <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{formatCompactDateTime(booking.createdAt)} · <span className="font-mono">{bookingRef(booking)}</span></div>
          </div>
          <StatusBadge booking={booking} />
        </div>
        <div className="mt-2 truncate text-xs font-semibold">
          {pickup} <span className="text-muted-foreground">→</span> {ret}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs text-muted-foreground">{vehicle}</div>
            <div className="mt-0.5 text-xs font-semibold">{formatCurrency(dailyRate)}/day · {bookingDuration(booking)} days</div>
          </div>
          <button
            type="button"
            aria-label={expanded ? 'Collapse booking details' : 'Expand booking details'}
            aria-expanded={expanded}
            className="admin-card-expand-button"
            onClick={() => setExpanded((current) => !current)}
          >
            <ChevronDown className={classNames('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
          </button>
        </div>
      </div>
      {expanded && (
        <div className="admin-booking-card-expanded mt-4 border-t border-border pt-4">
          <div className="admin-booking-card-expanded-grid grid gap-3 text-sm lg:grid-cols-3">
            <Info label="Requested" value={`${formatDateTime(booking.createdAt)} · ${bookingRef(booking)}`} />
            <Info label="Customer" value={booking.customerName || '-'} />
            <Info label="Status" value={statusLabels[booking.status] || booking.status || '-'} />
            <Info label="Pickup" value={fullPickup} />
            <Info label="Return" value={fullReturn} />
            <Info label="Vehicle" value={vehicle} />
            <Info label="Pickup location" value={pickupLocation} />
            <Info label="Return location" value={returnLocation} />
            <Info label="Daily rate" value={`${formatCurrency(dailyRate)}/day`} />
            <Info label="Estimated total" value={formatCurrency(booking.totalPrice)} />
            <Info label="Customer email" value={booking.customerEmail || '-'} />
            <Info label="Phone / WhatsApp" value={booking.customerWhatsapp || booking.customerPhone || '-'} />
            {booking.flightNotBooked && <Info label="Flight status" value={FLIGHT_NOT_BOOKED_LABEL} />}
            {booking.flightNumber && <Info label="Flight number" value={booking.flightNumber} />}
            {booking.airline && <Info label="Airline" value={booking.airline} />}
            {booking.internalNote && <Info label="Internal note" value={booking.internalNote} full />}
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="outline" className="rounded-full" size="sm" onClick={onOpen}>Open booking</Button>
          </div>
        </div>
      )}
    </article>
  )
}

function AdminDetailSection({ title, children, columns = 'two' }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-bold">{title}</h3>
      <div className={classNames('mt-3 grid gap-3 text-sm', columns === 'one' ? 'grid-cols-1' : 'sm:grid-cols-2')}>
        {children}
      </div>
    </section>
  )
}

function PriceLine({ label, value, strong, muted }) {
  return (
    <div className={classNames('flex items-start justify-between gap-4 text-sm', strong && 'text-base font-bold', muted && 'text-muted-foreground')}>
      <span className="min-w-0 leading-snug">{label}</span>
      <span className="shrink-0 font-semibold">{value}</span>
    </div>
  )
}

function CompactInfo({ label, value, className = '' }) {
  return (
    <div className={classNames('min-w-0', className)}>
      <div className="compact-info-label text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="compact-info-value mt-1 truncate font-medium leading-snug">{value}</div>
    </div>
  )
}

function Info({ label, value, full, className = '' }) {
  return (
    <div className={classNames('min-w-0 rounded-2xl bg-secondary/45 px-3 py-2.5', full && 'sm:col-span-2', className)}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 break-words font-medium leading-snug">{value}</div>
    </div>
  )
}

function AdminBookingActionModal({ selected, data, onClose }) {
  const [reason, setReason] = useState('')
  const [rejectionCategory, setRejectionCategory] = useState(rejectionCategories[0])
  const [preferredLanguage, setPreferredLanguage] = useState('English')
  const [internalNote, setInternalNote] = useState('')
  const [decisionMode, setDecisionMode] = useState(null)
  const [savingStatus, setSavingStatus] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [savingRc, setSavingRc] = useState(false)
  const [savingPickupEmail, setSavingPickupEmail] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [cancellationReason, setCancellationReason] = useState('')
  const [cancellationCategory, setCancellationCategory] = useState('')
  const [sendCancellationEmail, setSendCancellationEmail] = useState(true)
  const [deletingBooking, setDeletingBooking] = useState(false)
  const [restoringBooking, setRestoringBooking] = useState(false)
  const selectedDeleted = isDeletedBooking(selected)
  // A booking only reaches RC once it has been confirmed; completed rentals stay
  // toggleable so a missed entry can still be recorded after the fact.
  const rcActionable = selected && !selectedDeleted ? ['confirmed', 'active', 'completed'].includes(selected.status) : false
  const pickupEmailState = selected?.emailState?.pickupInstructions || null
  const pickupEmailEligible = !selectedDeleted && selected?.status === 'confirmed' && selected?.pickupLocation === 'Aruba Airport (AUA) (Shuttle)'
  const pickupEmailPending = !selectedDeleted && ['queued', 'scheduled'].includes(pickupEmailState?.status)
  const pickupEmailSendAt = selected ? pickupInstructionsSendAt(selected.pickupDate) : ''
  const pickupEmailSendsImmediately = pickupEmailSendAt ? new Date(pickupEmailSendAt).getTime() <= Date.now() : false
  const car = selected ? data.cars.find((item) => item.id === selected.carId) : null
  const selectedDays = selected ? bookingDuration(selected) : 0
  const selectedDailyRate = selected ? bookingDailyRate(selected, car) : 0
  const selectedVehicle = selected ? {
    name: selected.vehicleName || car?.name || 'Selected vehicle',
    category: selected.vehicleCategory || car?.category || 'Rental vehicle',
    image: selected.vehicleImage || car?.image || '',
  } : null

  useEffect(() => {
    setInternalNote(selected?.internalNote || selected?.acceptanceNote || '')
    setReason('')
    setPreferredLanguage(selected?.preferredLanguage || 'English')
    setDecisionMode(null)
    setRejectionCategory(rejectionCategories[0])
    setDeleteConfirmOpen(false)
    setCancelConfirmOpen(false)
    setCancellationReason('')
    setSendCancellationEmail(true)
  }, [selected?.id, selected?.internalNote, selected?.acceptanceNote])

  function closeModal() {
    setReason('')
    setInternalNote('')
    setDecisionMode(null)
    setRejectionCategory(rejectionCategories[0])
    setDeleteConfirmOpen(false)
    onClose()
  }

  async function changePreferredLanguage(language) {
    if (!selected) return
    setPreferredLanguage(language)
    setReason((data.templates || rejectionTemplates)[language][rejectionCategory])
    try {
      await data.saveBookingDetails(selected.id, { preferredLanguage: language, actor: data.session?.email })
      data.toast(`Preferred language changed to ${language}.`)
    } catch (error) {
      data.toast(error.message || 'Unable to change preferred language.', 'error')
    }
  }

  function chooseRejectionCategory(category) {
    setRejectionCategory(category)
    setReason((data.templates || rejectionTemplates)[preferredLanguage][category])
  }

  async function updateStatus(id, status, payload = {}) {
    setSavingStatus(true)
    try {
      const updated = await data.updateBookingStatus(id, { status, actor: data.session?.email, ...payload })
      if (status === 'cancelled') {
        setCancelConfirmOpen(false)
        const state = updated.emailState?.cancellation?.status
        if (state === 'failed') { data.toast('Booking cancelled, but the cancellation email failed. Retry it from the booking details.', 'error'); return }
        data.confirmAction(state === 'sent' ? 'Booking cancelled and cancellation email sent.' : state === 'preview' ? 'Booking cancelled locally. Email preview only; no email sent.' : 'Booking cancelled without a customer email.')
        closeModal(); return
      }
      data.confirmAction(status === 'confirmed' ? 'Booking accepted and confirmation email sent.' : `Booking ${status}.`)
      closeModal()
    } catch (error) {
      data.toast(error.message || 'Unable to update booking.', 'error')
    } finally {
      setSavingStatus(false)
    }
  }

  function acceptRequest() {
    if (!selected) return
    const available = isCarAvailable(selected.carId, selected.pickupDate, selected.returnDate, data.bookings, data.blocks, selected.id)
    if (!available) {
      data.toast('This vehicle is no longer available for those dates.', 'error')
      return
    }
    updateStatus(selected.id, 'confirmed', { internalNote })
  }

  function rejectRequest() {
    if (!selected) return
    if (!reason.trim()) {
      data.toast('Add a customer-facing rejection reason first.', 'error')
      return
    }
    updateStatus(selected.id, 'rejected', {
      rejectionCategory,
      rejectionReason: reason.trim(),
      internalNote,
    })
  }

  function cancelBooking() {
    if (!selected) return
    updateStatus(selected.id, 'cancelled', { cancelledReason: cancellationReason.trim(), sendCancellationEmail })
  }

  // RC is the external fleet management system. This only records whether the
  // booking has been entered there — it deliberately does not change status.
  async function toggleRcState() {
    if (!selected) return
    const next = !selected.addedToRc
    setSavingRc(true)
    try {
      await data.saveBookingRcState(selected.id, next)
      data.confirmAction(next ? 'Marked as added to RC.' : 'Removed from RC.')
    } catch (error) {
      data.toast(error.message || 'Unable to update RC status.', 'error')
    } finally {
      setSavingRc(false)
    }
  }

  async function sendPickupEmailNow() {
    if (!selected) return
    setSavingPickupEmail(true)
    try {
      const saved = await data.sendPickupInstructionsNow(selected.id)
      const immediate = saved.emailState?.pickupInstructionsNow
      const reminder = saved.emailState?.pickupInstructions
      const errors = [immediate?.lastError && 'The immediate copy failed; use Retry immediate copy.', reminder?.lastError && 'The reminder is queued for retry.'].filter(Boolean)
      if (errors.length) data.toast(errors.join(' '), 'error')
      else data.confirmAction(immediate?.status === 'sent' && new Date(reminder?.scheduledFor).getTime() > Date.now()
        ? 'Pickup email sent now. The usual two-day reminder is retained.'
        : reminder?.status === 'scheduled' ? 'Pickup email is already scheduled with the provider.' : 'Pickup email sent.')
    } catch (error) {
      data.toast(error.message || 'Unable to send pickup email.', 'error')
    } finally {
      setSavingPickupEmail(false)
    }
  }

  async function schedulePickupEmail() {
    if (!selected) return
    setSavingPickupEmail(true)
    try {
      const saved = await data.schedulePickupInstructions(selected.id)
      const state = saved.emailState?.pickupInstructions
      if (state?.lastError) { data.toast('Pickup email could not be scheduled. It is queued for retry; you can also choose Retry pickup email.', 'error'); return }
      data.confirmAction(state?.status === 'sent'
        ? 'Pickup instructions email sent.'
        : state?.status === 'queued'
          ? 'Pickup instructions email queued.'
          : 'Pickup instructions email scheduled.')
    } catch (error) {
      data.toast(error.message || 'Unable to schedule pickup instructions email.', 'error')
    } finally {
      setSavingPickupEmail(false)
    }
  }

  async function cancelPickupEmail() {
    if (!selected) return
    setSavingPickupEmail(true)
    try {
      await data.cancelPickupInstructions(selected.id)
      data.confirmAction('Pickup instructions email cancelled.')
    } catch (error) {
      data.toast(error.message || 'Unable to cancel pickup instructions email.', 'error')
    } finally {
      setSavingPickupEmail(false)
    }
  }

  async function saveInternalNote() {
    if (!selected) return
    setSavingNote(true)
    try {
      await data.saveBookingNote(selected.id, internalNote)
      data.confirmAction('Changes saved.')
      closeModal()
    } catch (error) {
      data.toast(error.message || 'Unable to save note.', 'error')
    } finally {
      setSavingNote(false)
    }
  }

  async function restoreSelectedBooking() {
    if (!selected) return
    setRestoringBooking(true)
    try {
      await data.restoreBooking(selected.id)
      data.confirmAction('Booking restored. No emails were sent.')
      closeModal()
    } catch (error) {
      data.toast(error.message || 'Unable to restore booking.', 'error')
    } finally {
      setRestoringBooking(false)
    }
  }

  async function confirmDeleteBooking() {
    if (!selected) return
    setDeletingBooking(true)
    try {
      await data.deleteBooking(selected.id)
      data.confirmAction('Reservation moved to Deleted.')
      closeModal()
    } catch (error) {
      data.toast(error.message || 'Unable to delete reservation.', 'error')
    } finally {
      setDeletingBooking(false)
    }
  }

  return (
    <>
      <Modal open={!!selected} onClose={closeModal} title={selected ? `Booking ${bookingRef(selected)}` : ''} className="admin-booking-modal max-w-6xl">
        {selected && selectedVehicle && (
          <div className="space-y-5">
          {selectedDeleted && <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-secondary/40 p-4">
            <div>
              <p className="font-bold">Deleted {formatDateTime(selected.deletedAt)}</p>
              <p className="mt-1 text-sm text-muted-foreground">Restore this booking to its previous status. No customer emails will be sent, and cancelled pickup emails stay cancelled.</p>
            </div>
            <Button className="rounded-full" disabled={restoringBooking} onClick={restoreSelectedBooking}>{restoringBooking ? 'Restoring...' : 'Restore booking'}</Button>
          </div>}
          <div className="admin-booking-vehicle-summary grid gap-4 rounded-2xl border border-border bg-secondary/35 p-4">
            {selectedVehicle.image ? (
              <img src={selectedVehicle.image} alt={selectedVehicle.name} className="h-20 w-28 rounded-xl bg-background object-contain p-2" />
            ) : (
              <div className="flex h-20 w-28 items-center justify-center rounded-xl bg-background"><Car className="h-6 w-6 text-muted-foreground" /></div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{selectedVehicle.category}</div>
              <div className="mt-1 truncate text-lg font-bold">{selectedVehicle.name}</div>
              <div className="mt-1 text-sm text-muted-foreground">{selectedDays} days · {formatCurrency(selectedDailyRate)}/day · {formatCurrency(selected.totalPrice)} estimated total</div>
            </div>
            <div className="sm:justify-self-end"><StatusBadge booking={selected} /></div>
          </div>
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <Info label="Requested at" value={formatDateTime(selected.createdAt)} />
            <Info label="Last updated" value={formatDateTime(selected.updatedAt)} />
            <Info label="Answered at" value={isNomoraRecord(selected) ? 'In Nomora' : answeredAt(selected) ? formatDateTime(answeredAt(selected)) : 'Not answered yet'} />
          </div>
          {!selectedDeleted && isNomoraRecord(selected) && (
            <div className="admin-nomora-notice rounded-2xl p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold">This booking is in Nomora</div>
                  <div className="mt-1">Accept, change or cancel it there. Nomora sends the customer's emails. This copy is for your records and does not follow later changes.</div>
                </div>
                {selected.nomoraUrl && <a className="admin-nomora-link inline-flex items-center gap-2 rounded-full px-4 py-2 font-semibold" href={selected.nomoraUrl} target="_blank" rel="noreferrer">Open in Nomora <ArrowRight className="h-4 w-4" /></a>}
              </div>
            </div>
          )}
          {!selectedDeleted && selected.status === 'pending' && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold">New request awaiting review</div>
                  <div className="mt-1">Accepting sends the confirmation email. Rejecting requires a customer-facing reason.</div>
                </div>
                <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
                  <Button className="rounded-full" disabled={savingStatus} onClick={() => setDecisionMode(decisionMode === 'accept' ? null : 'accept')}>Accept request</Button>
                  <Button className="rounded-full" disabled={savingStatus} variant="destructive" onClick={() => {
                    const opening = decisionMode !== 'reject'
                    setDecisionMode(opening ? 'reject' : null)
                    if (opening) setReason((data.templates || rejectionTemplates)[preferredLanguage][rejectionCategory])
                  }}>Reject request</Button>
                </div>
              </div>
              {decisionMode === 'accept' && (
                <div className="mt-4 border-t border-amber-200 pt-4">
                  <Field label="Preferred language">
                    <Select value={preferredLanguage} onChange={(event) => changePreferredLanguage(event.target.value)} className="mt-2 w-full bg-white sm:max-w-xs">
                    <option value="English">English</option>
                    <option value="Spanish">Spanish</option>
                    <option value="Dutch">Dutch</option>
                    </Select>
                  </Field>
                  <Label className="text-xs font-semibold uppercase tracking-wider">Internal note</Label>
                  <Textarea rows="2" value={internalNote} onChange={(event) => setInternalNote(event.target.value)} className="mt-2 bg-white" placeholder="Optional note for the team." />
                  <Button className="mt-3 rounded-full" disabled={savingStatus} onClick={acceptRequest}>{savingStatus ? 'Sending...' : 'Confirm and email customer'}</Button>
                </div>
              )}
              {decisionMode === 'reject' && (
                <div className="mt-4 grid gap-3 border-t border-amber-200 pt-4 sm:grid-cols-2">
                  <Field label="Preferred language">
                    <Select value={preferredLanguage} onChange={(event) => changePreferredLanguage(event.target.value)} className="w-full bg-white">
                    <option value="English">English</option>
                    <option value="Spanish">Spanish</option>
                    <option value="Dutch">Dutch</option>
                    </Select>
                  </Field>
                  <Field label="Reason category">
                    <Select value={rejectionCategory} onChange={(event) => chooseRejectionCategory(event.target.value)} className="w-full bg-white">
                      {rejectionCategories.map((category) => <option key={category} value={category}>{rejectionCategoryLabels[preferredLanguage][category]}</option>)}
                    </Select>
                  </Field>
                  <Field label="Internal note">
                    <Input value={internalNote} onChange={(event) => setInternalNote(event.target.value)} className="bg-white" placeholder="Optional team note" />
                  </Field>
                  <div className="sm:col-span-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider">Customer-facing reason *</Label>
                    <Textarea rows="3" value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 bg-white" placeholder="Explain why this request could not be accepted." />
                    <Button className="mt-3 rounded-full" variant="destructive" disabled={savingStatus || !reason.trim()} onClick={rejectRequest}>{savingStatus ? 'Sending...' : 'Reject and email customer'}</Button>
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="admin-booking-detail-grid grid gap-5">
            <div className="space-y-4">
              {selected.referral?.partnerId && <AdminDetailSection title="Partner referral" columns="one">
                <Info label="Partner / code" value={`${selected.referral.partnerName} · ${selected.referral.code}`} />
                <Info label="Customer discount" value={formatCurrency(selected.referral.discountAmount)} />
                <Info label="Commission" value={`${formatCurrency(selected.referral.commissionAmount)} (${selected.referral.commissionPercent}% × ${formatCurrency(selected.referral.commissionBase)} net vehicle rental)`} />
                <Info label="Commission payout" value={selected.referral.payoutStatus || 'unapproved'} />
              </AdminDetailSection>}
              <AdminDetailSection title="Customer details">
                <Info label="Customer" value={selected.customerName} />
                <Info label="Email" value={<a className="admin-contact-link" href={`mailto:${selected.customerEmail}`}>{selected.customerEmail}</a>} />
                {selected.customerWhatsapp && <Info label="WhatsApp" value={<a className="admin-contact-link" href={`https://wa.me/${onlyDigits(selected.customerWhatsapp)}`} target="_blank" rel="noreferrer">{selected.customerWhatsapp}</a>} />}
                {selected.customerPhone && <Info label="Phone" value={<a className="admin-contact-link" href={`tel:${onlyDigits(selected.customerPhone)}`}>{selected.customerPhone}</a>} />}
                {selected.driverAge && <Info label="Driver age" value={selected.driverAge} />}
                <Info label="Preferred language" value={selected.preferredLanguage || 'English'} />
                {selected.paymentMethod && <Info label="Payment method" value={selected.paymentMethod} />}
                {selected.passengerCount !== undefined && <Info label="Passengers" value={selected.passengerCount} />}
                {selected.luggageCount !== undefined && <Info label="Luggage" value={selected.luggageCount} />}
                {selected.customerLicense && <Info label="License" value={selected.customerLicense} />}
              </AdminDetailSection>
              <AdminDetailSection title="Trip details">
                <Info label="Pickup" value={`${formatDate(selected.pickupDate)}${selected.pickupTime ? ` · ${formatTime(selected.pickupTime)}` : ''} · ${selected.pickupLocation}`} full />
                <Info label="Return" value={`${formatDate(selected.returnDate)}${selected.returnTime ? ` · ${formatTime(selected.returnTime)}` : ''}${selected.returnLocation ? ` · ${selected.returnLocation}` : ''}`} full />
                <Info label="Duration" value={`${selectedDays} day${selectedDays === 1 ? '' : 's'}`} />
                {selected.flightArrivalDate && <Info label="Flight arrival" value={`${formatDate(selected.flightArrivalDate)}${selected.flightArrivalTime ? ` · ${formatTime(selected.flightArrivalTime)}` : ''}`} />}
                {selected.flightNotBooked && <Info label="Flight status" value={FLIGHT_NOT_BOOKED_LABEL} />}
                {selected.flightNumber && <Info label="Flight number" value={selected.flightNumber} />}
                {selected.airline && <Info label="Airline" value={selected.airline} />}
                {selected.cruiseShipName && <Info label="Cruise ship" value={selected.cruiseShipName} />}
                {selected.pickupAccommodationName && <Info label="Pickup Hotel/Airbnb" value={selected.pickupAccommodationName} />}
                {selected.pickupAccommodationAddress && <Info label="Pickup address" value={selected.pickupAccommodationAddress} full />}
                {selected.returnAccommodationNotKnown && <Info label="Return Hotel/Airbnb" value="Not decided yet — customer will send details" full />}
                {selected.returnAccommodationName && <Info label="Return Hotel/Airbnb" value={selected.returnAccommodationName} />}
                {selected.returnAccommodationAddress && <Info label="Return address" value={selected.returnAccommodationAddress} full />}
                {selected.notes && <Info label="Additional information" value={selected.notes} full />}
              </AdminDetailSection>
            </div>
            <div className="admin-booking-side-stack space-y-4">
              <AdminDetailSection title="Price breakdown" columns="one">
                {selected.pricingLineItems?.length ? withoutCreditCardFee(selected.pricingLineItems).map((item, index) => (
                  <PriceLine key={`${item.type}-${item.id || index}`} label={item.label} value={item.type === 'free_hours' ? 'FREE' : formatCurrency(item.total)} muted={item.total === 0} />
                )) : (
                  <PriceLine label={`Car (${formatCurrency(selectedDailyRate)}/day x ${selectedDays || 0})`} value={formatCurrency(selectedDailyRate * selectedDays)} />
                )}
                {!selected.pricingLineItems?.length && (selected.addonDetails?.length || selected.addons?.length || 0) > 0 && (
                  <div className="space-y-2 border-t border-border pt-3">
                    {(selected.addonDetails?.length
                      ? selected.addonDetails
                      : (selected.addons || []).map((id) => {
                          const addon = data.addons.find((item) => item.id === id)
                          if (!addon) return null
                          const quantity = selected.addonQuantities?.[id]
                          const afterHoursQuantity = afterHoursSelectionCount(selected) || Number(quantity) || 1
                          // Bookings without a pricing snapshot predate configurable billing.
                          return buildAddonDetail({ ...addon, billingType: 'daily', quantity: true }, selectedDays, { quantity, afterHoursQuantity })
                        }).filter(Boolean)
                    ).map((addon, index) => (
                      <PriceLine key={`${addon.id || addon.label}-${index}`} label={addon.label || addon.name} value={formatCurrency(addon.total ?? addon.price ?? addon.pricePerDay ?? 0)} muted />
                    ))}
                  </div>
                )}
                <div className="space-y-2 border-t border-border pt-3">
                  <PriceLine label="Subtotal" value={formatCurrency(selected.subtotalPrice)} />
                  {Number(selected.estimatedTax) > 0 && <PriceLine label="Estimated taxes" value={formatCurrency(selected.estimatedTax)} />}
                  {bookingCreditCardFee(selected) > 0 && <PriceLine label="Credit card processing fee (3.5%)" value={formatCurrency(bookingCreditCardFee(selected))} />}
                  <PriceLine label="Estimated total" value={formatCurrency(selected.totalPrice)} strong />
                </div>
              </AdminDetailSection>
              {selected.status === 'cancelled' && <AdminDetailSection title="Cancellation email" columns="one">
                <Info label="Status" value={({ sent: 'Sent to customer', preview: 'Local preview only — no email sent', not_requested: 'Not requested', failed: 'Failed — email not confirmed sent', pending: 'Pending — not yet confirmed sent' })[selected.emailState?.cancellation?.status] || 'No cancellation email recorded'} />
                {['failed', 'pending'].includes(selected.emailState?.cancellation?.status) && !selectedDeleted && <Button type="button" variant="outline" disabled={savingStatus} onClick={() => updateStatus(selected.id, 'cancelled', { action: 'cancellation_email_retry' })}>Retry cancellation email</Button>}
              </AdminDetailSection>}
              {(selected.cancelledReason || selected.rejectionReason) && (
                <AdminDetailSection title="Customer-facing decision" columns="one">
                  {selected.cancelledReason && <Info label="Cancel reason" value={selected.cancelledReason} full />}
                  {selected.rejectionReason && <Info label="Rejection reason" value={selected.rejectionReason} full />}
                </AdminDetailSection>
              )}
            </div>
          </div>
          <div className="admin-booking-notes-grid grid gap-5">
            <section className="admin-note-section rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Internal notes</h3>
                <span className="admin-internal-note-hint inline-flex items-center gap-1 text-xs text-muted-foreground"><StickyNote className="h-3 w-3" /> Not shared with customer</span>
              </div>
              <Textarea rows="4" readOnly={selectedDeleted} value={internalNote} onChange={(event) => setInternalNote(event.target.value)} className="admin-note-textarea mt-3" placeholder="Vehicle assignment, rate adjustment, call notes, or anything the team needs to know." />
              {!selectedDeleted && <div className="mt-3 flex justify-end"><Button className="rounded-full" variant="outline" disabled={savingNote} onClick={saveInternalNote}>{savingNote ? 'Saving...' : 'Save note'}</Button></div>}
            </section>
            <AdminDetailSection title="Activity log" columns="one">
              <ol className="space-y-3">
                {bookingLifecycleEvents(selected).map((event, index) => (
                  <li key={`${event.type}-${event.at}-${index}`} className="admin-activity-item grid grid-cols-[0.75rem_minmax(0,1fr)] gap-3">
                    <span className="admin-activity-dot h-2.5 w-2.5 rounded-full bg-primary" />
                    <span>
                      <span className="block font-semibold">{lifecycleLabel(event.type)}</span>
                      <span className="block text-xs text-muted-foreground">{formatDateTime(event.at)}{event.by ? ` · ${event.by}` : ''}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </AdminDetailSection>
          </div>
          {(pickupEmailEligible || pickupEmailState) && (
            <section className="admin-pickup-email-status rounded-2xl border border-border bg-secondary/35 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-bold"><Mail className="h-4 w-4" /> Airport pickup instructions email</div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {pickupEmailState?.status === 'queued' && `Queued for ${formatArubaDateTime(pickupEmailState.scheduledFor)}. ${pickupEmailState.lastError ? 'The last scheduling attempt failed and will retry automatically.' : 'It will move into Resend automatically.'}`}
                    {pickupEmailState?.status === 'scheduled' && `Scheduled in Resend for ${formatArubaDateTime(pickupEmailState.scheduledFor)}.`}
                    {pickupEmailState?.status === 'sent' && `Sent ${formatArubaDateTime(pickupEmailState.sentAt || pickupEmailState.requestedAt)}.`}
                    {pickupEmailState?.status === 'cancelled' && `Cancelled ${formatArubaDateTime(pickupEmailState.cancelledAt)}.`}
                    {selected?.emailState?.pickupInstructionsNow?.status === 'sent' && <><br />Last immediate copy sent {formatArubaDateTime(selected.emailState.pickupInstructionsNow.sentAt)}. </>}
                    {selected?.emailState?.pickupInstructionsNow?.lastError && <><br />Immediate copy failed. Retry it separately. </>}
                    {!pickupEmailState && `Delivery time: ${formatArubaDateTime(pickupEmailSendAt)}.`}
                  </p>
                  {!pickupEmailSendsImmediately && !selected?.emailState?.pickupInstructionsNow && <p className="mt-2 text-sm text-muted-foreground">Send now also keeps the usual two-day reminder.</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {pickupEmailEligible && (
                    <Button className="rounded-full" disabled={savingPickupEmail} onClick={sendPickupEmailNow}>
                      <Mail className="h-4 w-4" /> {savingPickupEmail ? 'Working...' : selected?.emailState?.pickupInstructionsNow?.lastError ? 'Retry immediate copy' : 'Send pickup email now'}
                    </Button>
                  )}
                  {pickupEmailEligible && !pickupEmailSendsImmediately && (!pickupEmailPending || (pickupEmailState?.status === 'queued' && pickupEmailState.lastError)) && pickupEmailState?.status !== 'sent' && (
                    <Button className="rounded-full" disabled={savingPickupEmail} onClick={schedulePickupEmail}>
                      <Mail className="h-4 w-4" /> {savingPickupEmail ? 'Working...' : pickupEmailState?.lastError ? 'Retry pickup email' : pickupEmailSendsImmediately ? 'Send pickup email now' : 'Schedule pickup email'}
                    </Button>
                  )}
                  {pickupEmailPending && (
                    <Button className="rounded-full" variant="outline" disabled={savingPickupEmail} onClick={cancelPickupEmail}>
                      {savingPickupEmail ? 'Cancelling...' : 'Cancel pickup email'}
                    </Button>
                  )}
                </div>
              </div>
            </section>
          )}
          {!selectedDeleted && <div className="admin-modal-actions border-t border-border pt-4">
            <div className="admin-modal-actions-primary">
              {selected.status === 'confirmed' && <Button className="rounded-full" disabled={savingStatus} onClick={() => updateStatus(selected.id, 'active')}>Mark picked up</Button>}
              {rcActionable && (
                <Button
                  className={classNames('rounded-full', !selected.addedToRc && 'admin-success-button')}
                  variant={selected.addedToRc ? 'outline' : 'default'}
                  disabled={savingRc}
                  onClick={toggleRcState}
                >
                  {selected.addedToRc
                    ? <><Check className="h-4 w-4" /> In RC · undo</>
                    : 'Added to RC'}
                </Button>
              )}
            </div>
            <div className="admin-modal-actions-destructive">
              {['confirmed', 'active'].includes(selected.status) && <Button className="rounded-full" disabled={savingStatus} variant="destructive" onClick={() => { setCancellationReason(''); setCancellationCategory(''); setSendCancellationEmail(true); setCancelConfirmOpen(true) }}>Cancel booking</Button>}
              <Button className="rounded-full" disabled={savingStatus || deletingBooking} variant="destructive" onClick={() => setDeleteConfirmOpen(true)}><Trash2 className="h-4 w-4" /> Delete reservation</Button>
            </div>
          </div>}
          </div>
        )}
      </Modal>
      <Modal open={cancelConfirmOpen && !!selected && !selectedDeleted} onClose={() => !savingStatus && setCancelConfirmOpen(false)} title="Cancel reservation?">
        {selected && <div className="space-y-5">
          <p>Cancel reservation <strong>{bookingRef(selected)}</strong> for <strong>{selected.customerName}</strong>?</p>
          <p className="text-sm font-semibold">{selectedVehicle?.name} · {formatDate(selected.pickupDate)} → {formatDate(selected.returnDate)}</p>
          <p className="text-sm text-muted-foreground">This releases the vehicle for these dates and stops any unsent pickup instructions. Refunds and changes in RC must be handled separately.</p>
          <Field label="Cancellation message template"><Select value={cancellationCategory} onChange={(event) => { const category = event.target.value; setCancellationCategory(category); setCancellationReason(category ? cancellationMessage(data.templates, selected.preferredLanguage, category, data.settings) : '') }}><option value="">Write your own message</option>{cancellationCategories.map(category => <option key={category} value={category}>{category}</option>)}</Select></Field>
          <Field label="Reason for cancellation (optional)" hint="Visible to the customer and sent as written if you send the email."><Textarea rows="3" maxLength="2000" value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} /></Field>
          <label className="flex items-center gap-3 font-semibold"><input type="checkbox" className="h-4 w-4 accent-primary" checked={sendCancellationEmail} onChange={(event) => setSendCancellationEmail(event.target.checked)} />Send cancellation email to customer</label>
          <p className="text-sm text-muted-foreground">{sendCancellationEmail ? `To: ${selected.customerEmail} · Language: ${selected.preferredLanguage || 'English'}` : 'No cancellation email will be sent. Please notify the customer separately.'}</p>
          {sendCancellationEmail && <details className="rounded-2xl border border-border p-4"><summary className="cursor-pointer font-semibold">Preview full cancellation email</summary><p className="mt-3 text-sm">Subject: {renderBookingCancelledEmail({ ...selected, cancelledReason: cancellationReason }, data.settings).subject}</p><iframe title="Cancellation email preview" sandbox="" srcDoc={renderBookingCancelledEmail({ ...selected, cancelledReason: cancellationReason }, data.settings).html} style={{ width: '100%', height: 620, border: 0, marginTop: 12 }} /></details>}
          {import.meta.env.VITE_BOOKING_PREVIEW === 'true' && <p className="booking-preview-notice">Local test only · No real emails will be sent.</p>}
          <div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" disabled={savingStatus} onClick={() => setCancelConfirmOpen(false)}>Keep reservation</Button><Button type="button" variant="destructive" disabled={savingStatus} onClick={cancelBooking}>{savingStatus ? 'Cancelling…' : sendCancellationEmail ? 'Cancel booking & send email' : 'Cancel booking without email'}</Button></div>
        </div>}
      </Modal>
      <Modal open={deleteConfirmOpen && !!selected && !selectedDeleted} onClose={() => setDeleteConfirmOpen(false)} title="Delete reservation?" className="max-w-md">
        {selected && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-950">
              <div className="flex items-start gap-3">
                <Trash2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Are you sure you want to delete this reservation?</p>
                  <p className="mt-1 text-red-900/80">This moves {bookingRef(selected)} out of bookings, dashboard, and calendar into Deleted. You can restore it there. Unsent pickup emails will be cancelled.</p>
                </div>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" className="rounded-full" disabled={deletingBooking} onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
              <Button variant="destructive" className="rounded-full" disabled={deletingBooking} onClick={confirmDeleteBooking}>{deletingBooking ? 'Deleting...' : 'Delete reservation'}</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}

function AdminCalendar({ data }) {
  const liveCars = data.cars.filter((car) => car.status === 'active')
  const [carId, setCarId] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [year, setYear] = useState(new Date().getFullYear())
  const [month, setMonth] = useState(new Date().getMonth())
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' })
  const [dayAgenda, setDayAgenda] = useState(null)
  const [selectedCalendarBookingId, setSelectedCalendarBookingId] = useState(null)
  const monthStart = useMemo(() => new Date(year, month, 1), [month, year])
  const monthEndExclusive = useMemo(() => new Date(year, month + 1, 1), [month, year])
  const weeks = useMemo(() => {
    const first = new Date(year, month, 1)
    first.setDate(first.getDate() - first.getDay())
    const last = new Date(year, month + 1, 0)
    last.setDate(last.getDate() + (6 - last.getDay()))
    const result = []
    for (let cursor = new Date(first); cursor <= last; cursor.setDate(cursor.getDate() + 7)) {
      const start = new Date(cursor)
      result.push({
        start,
        days: Array.from({ length: 7 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)),
      })
    }
    return result
  }, [year, month])
  const calendarBookings = data.bookings
    .filter((booking) => ['pending', NOMORA_RECORD_STATUS, 'confirmed', 'active', 'completed', 'rejected', 'cancelled'].includes(booking.status))
    .filter((booking) => matchesBookingFilter(booking, statusFilter))
    .filter((booking) => carId === 'all' || booking.carId === carId)
    .filter((booking) => overlaps(dateValue(monthStart), dateValue(monthEndExclusive), booking.pickupDate, addDays(booking.returnDate, 1)))
  function move(delta) {
    const next = month + delta
    if (next < 0) { setMonth(11); setYear(year - 1) }
    else if (next > 11) { setMonth(0); setYear(year + 1) }
    else setMonth(next)
  }
  async function saveBlocks(nextBlocks, message) {
    try {
      await data.saveSiteData({ blocks: nextBlocks })
      data.confirmAction(message)
      return true
    } catch (error) {
      data.toast(error.message || 'Unable to save blocked dates.', 'error')
      return false
    }
  }

  async function addBlock() {
    if (!form.startDate || !form.endDate || carId === 'all') {
      data.toast('Pick one car type and fill in the dates.', 'error')
      return
    }
    const saved = await saveBlocks([...data.blocks, { id: crypto.randomUUID().slice(0, 10), carId, ...form }], 'Changes saved.')
    if (saved) {
      setOpen(false)
      setForm({ startDate: '', endDate: '', reason: '' })
    }
  }
  const carBlocks = data.blocks.filter((block) => carId === 'all' || block.carId === carId)
  const selectedCalendarBooking = data.bookings.find((booking) => booking.id === selectedCalendarBookingId)
  return (
    <div className="admin-page admin-calendar-page space-y-6">
      <AdminPageHeader
        title="Availability calendar"
        description="Track every reservation across its full rental period."
        action={<Button className="rounded-full" disabled={carId === 'all'} onClick={() => setOpen(true)}><Plus className="mr-1 h-4 w-4" /> Block dates</Button>}
      />
      <div className="admin-calendar-toolbar flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3">
        <div className="admin-calendar-month-controls flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => { setYear(new Date().getFullYear()); setMonth(new Date().getMonth()) }}>Today</Button>
          <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => move(-1)}><ArrowLeft className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => move(1)}><ArrowRight className="h-4 w-4" /></Button>
          <div className="admin-calendar-month-label min-w-36 px-2 font-semibold">{new Date(year, month).toLocaleString('en-US', { month: 'long', year: 'numeric' })}</div>
        </div>
        <Select value={carId} onChange={(event) => setCarId(event.target.value)} className="admin-calendar-car-select">
          <option value="all">All car types</option>
          {liveCars.map((car) => <option key={car.id} value={car.id}>{car.name}</option>)}
        </Select>
        <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="admin-calendar-car-select">
          <option value="all">All statuses</option>
          {statuses.filter((status) => status !== 'all').map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </Select>
      </div>
      <div className="admin-calendar-shell overflow-hidden rounded-2xl border border-border bg-card">
        <div className="admin-calendar-month">
          <div className="admin-calendar-weekdays-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day} className="px-3 py-3 text-center">{day}</div>)}
          </div>
          {weeks.map((week) => (
            <CalendarWeek
              key={dateValue(week.start)}
              week={week}
              month={month}
              bookings={calendarBookings}
              blocks={carBlocks}
              cars={data.cars}
              onOpenBooking={setSelectedCalendarBookingId}
              onOpenDay={setDayAgenda}
            />
          ))}
        </div>
        <div className="admin-calendar-legend flex flex-wrap gap-3 border-t border-border px-3 py-2.5 text-xs text-muted-foreground">
          <Legend color="admin-calendar-dot--pending" label="Requested" />
          <Legend color="admin-calendar-dot--nomora" label="In Nomora" />
          <Legend color="admin-calendar-dot--confirmed" label="Confirmed" />
          <Legend color="admin-calendar-dot--confirmed-in-rc" label="Confirmed · In RC" />
          <Legend color="admin-calendar-dot--active" label="Picked up" />
          <Legend color="admin-calendar-dot--completed" label="Completed" />
          <Legend color="admin-calendar-dot--cancelled" label="Rejected / cancelled" />
          <Legend color="admin-calendar-dot--blocked" label="Blocked / maintenance" />
        </div>
      </div>
      {carBlocks.length > 0 && (
        <div className="rounded-3xl border border-border bg-card p-6">
          <h3 className="font-bold">Blocked periods</h3>
          <ul className="mt-3 divide-y divide-border">
            {carBlocks.map((block) => (
              <li key={block.id} className="flex items-center justify-between py-3 text-sm">
                <div>{block.startDate} → {block.endDate} <span className="ml-2 text-muted-foreground">{data.cars.find((item) => item.id === block.carId)?.name} · {block.reason}</span></div>
                <Button variant="ghost" size="sm" onClick={() => saveBlocks(data.blocks.filter((item) => item.id !== block.id), 'Block removed.')}><Trash2 className="h-3 w-3" /></Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={`Block dates for ${liveCars.find((item) => item.id === carId)?.name || ''}`}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start"><DateInput value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></Field>
            <Field label="End"><DateInput value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></Field>
          </div>
          <Field label="Reason"><Input value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} placeholder="Maintenance, internal use..." /></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => setOpen(false)}>Cancel</Button>
          <Button className="rounded-full" onClick={addBlock}>Add block</Button>
        </div>
      </Modal>
      <Modal open={!!dayAgenda} onClose={() => setDayAgenda(null)} title={dayAgenda ? `Schedule · ${formatDate(dayAgenda.day)}` : ''} className="admin-calendar-agenda-modal max-w-lg">
        {dayAgenda && (
          <div className="admin-calendar-agenda-list">
            {dayAgenda.events.map((event) => {
              const dates = event.type === 'booking'
                ? `${formatCompactDate(event.booking.pickupDate)} → ${formatCompactDate(event.booking.returnDate)}`
                : `${formatCompactDate(event.block.startDate)} → ${formatCompactDate(event.block.endDate)}`
              const content = (
                <>
                  <span className={classNames('admin-calendar-agenda-dot', `admin-calendar-dot--${event.status === 'rejected' ? 'cancelled' : event.status}`)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{event.title}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{dates}</span>
                  </span>
                  {event.type === 'booking' && <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </>
              )
              if (event.type === 'booking') {
                return (
                  <button
                    key={`${event.type}-${event.id}`}
                    type="button"
                    className="admin-calendar-agenda-item"
                    onClick={() => {
                      setDayAgenda(null)
                      setSelectedCalendarBookingId(event.id)
                    }}
                  >
                    {content}
                  </button>
                )
              }
              return <div key={`${event.type}-${event.id}`} className="admin-calendar-agenda-item">{content}</div>
            })}
          </div>
        )}
      </Modal>
      <AdminBookingActionModal selected={selectedCalendarBooking} data={data} onClose={() => setSelectedCalendarBookingId(null)} />
    </div>
  )
}

function CalendarWeek({ week, month, bookings, blocks, cars, onOpenBooking, onOpenDay }) {
  const maxVisibleLanes = 4
  const weekStart = dateValue(week.days[0])
  const weekEnd = addDays(dateValue(week.days[6]), 1)
  const events = [
    ...bookings.map((booking) => {
      const { visualStatus } = getAdminBookingStatusPresentation(booking)
      return {
        id: booking.id,
        type: 'booking',
        status: visualStatus,
        start: booking.pickupDate,
        end: addDays(booking.returnDate, 1),
        title: `${booking.customerName || 'Customer'} · ${booking.vehicleName || cars.find((car) => car.id === booking.carId)?.name || 'Vehicle'}`,
        booking,
      }
    }),
    ...blocks.map((block) => ({
      id: block.id,
      type: 'block',
      status: 'blocked',
      start: block.startDate,
      end: addDays(block.endDate, 1),
      title: `Blocked · ${cars.find((car) => car.id === block.carId)?.name || 'Vehicle'}${block.reason ? ` · ${block.reason}` : ''}`,
      block,
    })),
  ].sort((a, b) => String(a.start).localeCompare(String(b.start)))

  const laneRanges = []
  const segments = events
    .filter((event) => overlaps(weekStart, weekEnd, event.start, event.end))
    .map((event) => {
      const segmentStart = event.start < weekStart ? weekStart : event.start
      const segmentEnd = event.end > weekEnd ? weekEnd : event.end
      return {
        ...event,
        segmentStart,
        segmentEnd,
        startColumn: dayCount(weekStart, segmentStart) + 1,
        span: Math.max(1, dayCount(segmentStart, segmentEnd)),
        continuesBefore: event.start < weekStart,
        continuesAfter: event.end > weekEnd,
      }
    })
    .sort((a, b) => a.startColumn - b.startColumn || b.span - a.span || String(a.title).localeCompare(String(b.title)))
    .map((event) => {
      let lane = laneRanges.findIndex((ranges) => ranges.every((range) => event.segmentEnd <= range.start || event.segmentStart >= range.end))
      if (lane === -1) {
        lane = laneRanges.length
        laneRanges.push([])
      }
      laneRanges[lane].push({ start: event.segmentStart, end: event.segmentEnd })
      return { ...event, lane }
    })
  const visibleSegments = segments.filter((event) => event.lane < maxVisibleLanes)
  const hiddenDays = week.days
    .map((date, columnIndex) => {
      const day = dateValue(date)
      const nextDay = addDays(day, 1)
      const hiddenCount = segments.filter((event) => event.lane >= maxVisibleLanes && overlaps(day, nextDay, event.segmentStart, event.segmentEnd)).length
      if (!hiddenCount) return null
      return {
        day,
        column: columnIndex + 1,
        hiddenCount,
        events: events.filter((event) => overlaps(day, nextDay, event.start, event.end)),
      }
    })
    .filter(Boolean)
  const visibleRowCount = Math.min(maxVisibleLanes, Math.max(1, laneRanges.length)) + (hiddenDays.length ? 1 : 0)

  return (
    <div className="admin-calendar-week" style={{ '--calendar-event-rows': visibleRowCount }}>
      <div className="admin-calendar-days-grid">
        {week.days.map((date) => {
          const day = dateValue(date)
          const dayEvents = events.filter((event) => event.start <= day && event.end > day)
          return (
            <div
              key={day}
              className={classNames('admin-calendar-day-cell', date.getMonth() !== month && 'is-outside-month', day === todayISO() && 'is-today')}
              aria-label={`${formatDate(day)} · ${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'}`}
            >
              <div className="admin-calendar-day-heading">
                <span>{date.getDate()}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="admin-calendar-events-grid">
        {visibleSegments.map((event) => {
          const eventTitle = event.type === 'booking'
            ? `${event.title} · ${formatDate(event.booking.pickupDate)} to ${formatDate(event.booking.returnDate)}`
            : `${event.title} · ${formatDate(event.block.startDate)} to ${formatDate(event.block.endDate)}`
          const content = (
            <>
              <span className="admin-calendar-event-marker" aria-hidden="true" />
              <span className="admin-calendar-event-title">{event.title}</span>
            </>
          )
          const eventClassName = classNames(
            'admin-calendar-event',
            `admin-calendar-event--${event.status}`,
            event.continuesBefore && 'continues-before',
            event.continuesAfter && 'continues-after',
          )
          const eventStyle = {
            gridColumn: `${event.startColumn} / span ${event.span}`,
            gridRow: event.lane + 1,
          }
          if (event.type === 'booking') {
            return (
              <button
                key={`${event.type}-${event.id}`}
                type="button"
                className={eventClassName}
                style={eventStyle}
                title={eventTitle}
                aria-label={`Open ${eventTitle}`}
                onClick={() => onOpenBooking(event.id)}
              >
                {content}
              </button>
            )
          }
          return (
            <div key={`${event.type}-${event.id}`} className={eventClassName} style={eventStyle} title={eventTitle}>
              {content}
            </div>
          )
        })}
        {hiddenDays.map(({ day, column, hiddenCount, events: dayEvents }) => (
          <button
            key={`more-${day}`}
            type="button"
            className="admin-calendar-more-button"
            style={{ gridColumn: column, gridRow: maxVisibleLanes + 1 }}
            aria-label={`Show ${hiddenCount} more ${hiddenCount === 1 ? 'event' : 'events'} on ${formatDate(day)}`}
            onClick={() => onOpenDay({ day, events: dayEvents })}
          >
            +{hiddenCount} more
          </button>
        ))}
      </div>
    </div>
  )
}

function Legend({ color, label }) {
  return <div className="flex items-center gap-2"><span className={classNames('h-3 w-3 rounded-full', color)} />{label}</div>
}

function AdminCars({ data }) {
  const empty = () => ({
    name: '',
    category: 'Compact',
    image: '',
    transmission: 'Automatic',
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: '',
    pricePerDay: 0,
    hourlyRate: 10,
    gracePeriodHours: 2,
    under25FeeEnabled: true,
    under25FeePerDay: 18,
    soldOut: false,
    soldOutRanges: [],
    dynamicPricing: [],
    description: '',
    status: 'active',
    featured: false,
  })
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty())
  const [uploadingImage, setUploadingImage] = useState(false)
  const [imageDragActive, setImageDragActive] = useState(false)
  const [savingRangeId, setSavingRangeId] = useState(null)
  function add() { setEditing(null); setForm(empty()); setOpen(true) }
  function edit(car) { setEditing(car); setForm({ ...empty(), ...car, soldOutRanges: Array.isArray(car.soldOutRanges) ? car.soldOutRanges : [], dynamicPricing: Array.isArray(car.dynamicPricing) ? car.dynamicPricing : [] }); setOpen(true) }
  function validateCar() {
    try { validateSoldOutRanges(form.soldOutRanges) } catch (error) { data.toast(error.message, 'error'); return false }
    if (!form.name || form.pricePerDay <= 0) {
      data.toast('Name and price required.', 'error')
      return false
    }
    if (form.dynamicPricing.some((range) => !range.startDate || !range.endDate || range.endDate < range.startDate || Number(range.pricePerDay) <= 0)) {
      data.toast('Complete each dynamic price range with valid dates and a price.', 'error')
      return false
    }
    return true
  }
  async function save({ close = true, message } = {}) {
    if (!validateCar()) return false
    const savedCar = editing
      ? { ...form, id: editing.id, createdAt: editing.createdAt }
      : { ...form, id: `c${Date.now()}`, createdAt: new Date().toISOString() }
    const nextCars = editing
      ? data.cars.map((car) => car.id === editing.id ? savedCar : car)
      : [...data.cars, savedCar]
    try {
      await data.saveSiteData({ cars: nextCars })
      data.confirmAction(message || 'Changes saved.')
      setEditing(savedCar)
      setForm(savedCar)
      if (close) setOpen(false)
      return true
    } catch (error) {
      data.toast(error.message || 'Unable to save car.', 'error')
      return false
    }
  }
  async function saveRange(range) {
    setSavingRangeId(range.id)
    await save({ close: true, message: 'Changes saved.' })
    setSavingRangeId(null)
  }
  async function selectImage(file) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) {
      data.toast('Upload a JPG, PNG, WebP, or AVIF image.', 'error')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      data.toast('Images must be 5 MB or smaller.', 'error')
      return
    }
    setUploadingImage(true)
    try {
      const image = await uploadCarImage(file)
      setForm((current) => ({ ...current, image }))
      data.toast('Image uploaded. Save the car to publish it.')
    } catch (error) {
      data.toast(error.message || 'Unable to upload image.', 'error')
    } finally {
      setUploadingImage(false)
    }
  }
  return (
    <div className="admin-page admin-cars-page space-y-6">
      <AdminPageHeader
        title="Cars"
        description="Manage your fleet, photos and pricing."
        action={<Button onClick={add} className="rounded-full"><Plus className="mr-1 h-4 w-4" /> Add car</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.cars.map((car) => (
          <div key={car.id} className="admin-car-card overflow-hidden rounded-2xl border border-border bg-card">
            {car.image && <div className="admin-car-media bg-secondary"><img src={car.image} alt={car.name} className="admin-car-image" /></div>}
            <div className="p-5">
              <div className="flex items-center justify-between">
                <div><div className="text-xs font-semibold uppercase text-muted-foreground">{car.category}</div><div className="font-bold">{car.name}</div></div>
                <div className="text-right"><div className="font-bold">${car.pricePerDay}/d</div><div className="text-xs text-muted-foreground capitalize">{car.soldOut ? 'Sold out' : car.status}</div>{!car.soldOut && car.soldOutRanges?.length > 0 && <div className="text-xs text-muted-foreground">{car.soldOutRanges.length} sold-out {car.soldOutRanges.length === 1 ? 'range' : 'ranges'}</div>}</div>
              </div>
              <div className="admin-car-actions mt-4 flex gap-2">
                <Button className="admin-icon-button" variant="outline" size="icon" aria-label={`Edit ${car.name}`} onClick={() => edit(car)}><Pencil className="h-3 w-3" /></Button>
                <Button className="admin-icon-button" variant="outline" size="icon" aria-label={`Delete ${car.name}`} onClick={async () => {
                  if (!confirm('Delete this car?')) return
                  try {
                    await data.saveSiteData({ cars: data.cars.filter((item) => item.id !== car.id) })
                    data.confirmAction('Car deleted.')
                  } catch (error) {
                    data.toast(error.message || 'Unable to delete car.', 'error')
                  }
                }}><Trash2 className="h-3 w-3" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit car' : 'Add car'} className="admin-car-modal max-w-5xl">
        <div className="admin-car-form space-y-6">
          <section className="admin-car-form-section">
            <div className="admin-car-section-heading">
              <h3>Vehicle details</h3>
              <p>Customer-facing name, class, description, and vehicle features.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name"><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
              <Field label="Category"><Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="admin-form-select">{carCategories.map((category) => <option key={category}>{category}</option>)}</Select></Field>
              <Field label="Similar models" full><Input value={form.similarModels || ''} onChange={(event) => setForm({ ...form, similarModels: event.target.value })} placeholder="Kia Picanto, Nissan March or similar" /></Field>
              <Field label="Description" full><Textarea rows="4" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
              <Field label="Transmission"><Select value={form.transmission} onChange={(event) => setForm({ ...form, transmission: event.target.value })} className="admin-form-select"><option>Automatic</option><option>Manual</option></Select></Field>
              <Field label="Status"><Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className="admin-form-select"><option value="active">Active</option><option value="disabled">Disabled</option></Select></Field>
              <Field label="Seats"><Input type="number" min="1" value={form.seats} onChange={(event) => setForm({ ...form, seats: +event.target.value })} /></Field>
              <Field label="Doors"><Input type="number" min="1" value={form.doors} onChange={(event) => setForm({ ...form, doors: +event.target.value })} /></Field>
              <div className="flex flex-wrap gap-x-5 gap-y-3 sm:col-span-2">
                <label className="admin-checkbox"><input type="checkbox" checked={form.airCon} onChange={(event) => setForm({ ...form, airCon: event.target.checked })} /> Air conditioning</label>
                <label className="admin-checkbox"><input type="checkbox" checked={!!form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} /> Featured on homepage</label>
                <label className="admin-checkbox"><input type="checkbox" checked={!!form.soldOut} onChange={(event) => setForm({ ...form, soldOut: event.target.checked })} /> Sold out until further notice</label>
              </div>
            </div>
          </section>

          <section className="admin-car-form-section">
            <div className="admin-car-section-heading">
              <h3>Sold-out date ranges</h3>
              <p>Booking requests that touch any date in a range cannot select this vehicle. Both dates are included. Outside these ranges, normal availability applies.</p>
              {form.soldOut && <p className="font-semibold">Sold out until further notice is on and overrides all date ranges.</p>}
            </div>
            <div className="mt-4 space-y-3">
              {form.soldOutRanges.length === 0 && <p className="text-sm text-muted-foreground">No sold-out date ranges.</p>}
              {form.soldOutRanges.map((range, index) => {
                const updateRange = patch => setForm(current => ({ ...current, soldOutRanges: current.soldOutRanges.map((item, i) => i === index ? { ...item, ...patch } : item) }))
                return <div key={range.id || index} className="rounded-2xl border border-border p-4">
                  <div className="seasonal-service-fields">
                    <Field label="Start date"><DateInput aria-label={`Sold-out range ${index + 1} start date`} value={range.startDate} onChange={event => updateRange({ startDate: event.target.value })} /></Field>
                    <Field label="End date"><DateInput aria-label={`Sold-out range ${index + 1} end date`} value={range.endDate} min={range.startDate || undefined} onChange={event => updateRange({ endDate: event.target.value })} /></Field>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="mt-3" aria-label={`Remove sold-out range ${index + 1}`} onClick={() => setForm(current => ({ ...current, soldOutRanges: current.soldOutRanges.filter((_, i) => i !== index) }))}>Remove range</Button>
                </div>
              })}
              <Button type="button" variant="outline" onClick={() => setForm(current => ({ ...current, soldOutRanges: [...current.soldOutRanges, { id: `sold-${Date.now()}`, startDate: '', endDate: '' }] }))}><Plus className="h-4 w-4" /> Add sold-out range</Button>
              <p className="text-sm text-muted-foreground">Use Save changes below to save these ranges.</p>
            </div>
          </section>

          <section className="admin-car-form-section">
            <div className="admin-car-section-heading">
              <h3>Vehicle image</h3>
              <p>Preview the current image or drag in a replacement (JPG, PNG, WebP, or AVIF up to 5 MB).</p>
            </div>
            <div
              className={classNames('admin-car-image-uploader', imageDragActive && 'is-dragging')}
              onDragEnter={(event) => { event.preventDefault(); setImageDragActive(true) }}
              onDragOver={(event) => { event.preventDefault(); setImageDragActive(true) }}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setImageDragActive(false) }}
              onDrop={(event) => {
                event.preventDefault()
                setImageDragActive(false)
                selectImage(event.dataTransfer.files?.[0])
              }}
            >
              <div className="admin-car-image-preview">
                {form.image ? <img src={form.image} alt={`${form.name || 'Vehicle'} preview`} /> : <Car className="h-10 w-10 text-muted-foreground" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{uploadingImage ? 'Uploading image…' : 'Drop a new vehicle image here'}</div>
                <p className="mt-1 text-sm text-muted-foreground">The current image stays in place until you save the car.</p>
                <label className="button mt-3 inline-flex cursor-pointer rounded-full border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent">
                  Choose image
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={uploadingImage}
                    onChange={(event) => selectImage(event.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          </section>

          <section className="admin-car-form-section">
            <div className="admin-car-section-heading">
              <h3>Pricing</h3>
              <p>Set the standard daily price and late-return pricing rules.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Price per day (USD)"><Input type="number" min="1" value={form.pricePerDay} onChange={(event) => setForm({ ...form, pricePerDay: +event.target.value })} /></Field>
              <Field label="Under 25 fee per day (USD)">
                <Input type="number" min="0" value={form.under25FeePerDay} onChange={(event) => setForm({ ...form, under25FeePerDay: +event.target.value })} disabled={!form.under25FeeEnabled} />
                <label className="admin-checkbox mt-2"><input type="checkbox" checked={form.under25FeeEnabled !== false} onChange={(event) => setForm({ ...form, under25FeeEnabled: event.target.checked })} /> Apply under-25 fee</label>
              </Field>
              <Field label="Grace period (hours)"><Input type="number" min="0" value={form.gracePeriodHours} onChange={(event) => setForm({ ...form, gracePeriodHours: +event.target.value })} /></Field>
              <Field label="Hourly rate after grace (USD)"><Input type="number" min="0" value={form.hourlyRate} onChange={(event) => setForm({ ...form, hourlyRate: +event.target.value })} /></Field>
            </div>
          </section>

          <section className="admin-car-form-section">
            <div className="admin-car-section-heading flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3>Dynamic daily pricing</h3>
                <p>The default daily price is used outside these saved date ranges.</p>
              </div>
              <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setForm((current) => ({
                ...current,
                dynamicPricing: [...(current.dynamicPricing || []), { id: `range-${Date.now()}`, startDate: '', endDate: '', pricePerDay: current.pricePerDay || 0 }],
              }))}><Plus className="h-3.5 w-3.5" /> Add new range</Button>
            </div>
            <div className="mt-4 space-y-3">
              {form.dynamicPricing.length === 0 && <div className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">No special price ranges yet.</div>}
              {form.dynamicPricing.map((range, index) => (
                <div key={range.id || index} className="admin-dynamic-price-row">
                  <Field label="Start date"><DateInput value={range.startDate} onChange={(event) => setForm({ ...form, dynamicPricing: form.dynamicPricing.map((item, itemIndex) => itemIndex === index ? { ...item, startDate: event.target.value } : item) })} /></Field>
                  <Field label="End date"><DateInput value={range.endDate} min={range.startDate} onChange={(event) => setForm({ ...form, dynamicPricing: form.dynamicPricing.map((item, itemIndex) => itemIndex === index ? { ...item, endDate: event.target.value } : item) })} /></Field>
                  <Field label="Price per day (USD)"><Input type="number" min="1" value={range.pricePerDay} onChange={(event) => setForm({ ...form, dynamicPricing: form.dynamicPricing.map((item, itemIndex) => itemIndex === index ? { ...item, pricePerDay: +event.target.value } : item) })} /></Field>
                  <div className="admin-dynamic-price-actions">
                    <Button type="button" size="icon" aria-label="Save dynamic price range" disabled={savingRangeId === range.id} onClick={() => saveRange(range)}><Check className="h-4 w-4" /></Button>
                    <Button type="button" variant="outline" size="icon" aria-label="Delete dynamic price range" onClick={() => setForm({ ...form, dynamicPricing: form.dynamicPricing.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="admin-car-form-actions sticky -bottom-6 -mx-6 mt-6 flex justify-end gap-2 border-t border-border bg-card px-6 pb-1 pt-4">
          <Button variant="outline" className="rounded-full" onClick={() => setOpen(false)}>Cancel</Button>
          <Button className="rounded-full" onClick={save} disabled={uploadingImage}>{editing ? 'Save changes' : 'Add car'}</Button>
        </div>
      </Modal>
    </div>
  )
}

function AdminAddons({ data }) {
  const blank = { name: '', description: '', pricePerDay: 0, billingType: 'daily', quantity: false }
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blank)
  const [saving, setSaving] = useState(false)
  const afterHours = editing && isAfterHoursAddon(editing)
  const luggageTransfer = editing && isLuggageTransferAddon(editing)
  const oneTime = form.billingType === 'one-time'
  const priceLabel = luggageTransfer ? 'Price per luggage transfer (each way, USD)' : afterHours
    ? 'Price per pickup or drop-off (USD)'
    : oneTime ? 'One-time price (USD)' : 'Price per day (USD)'

  function openEditor(addon = null) {
    setEditing(addon)
    setForm(addon ? {
      ...blank,
      ...addon,
      billingType: addon.billingType === 'one-time' ? 'one-time' : 'daily',
      quantity: addonShowsQuantity(addon),
    } : blank)
    setOpen(true)
  }

  async function save(event) {
    event.preventDefault()
    if (saving) return
    const name = form.name.trim()
    if (!name) return data.toast('Name required.', 'error')
    if (luggageTransfer && (String(form.pricePerDay).trim() === '' || !Number.isFinite(Number(form.pricePerDay)) || Number(form.pricePerDay) < 0)) return data.toast('Enter a non-negative luggage transfer price.', 'error')
    const fields = {
      name,
      description: form.description,
      pricePerDay: Number(form.pricePerDay),
      ...(luggageTransfer ? { serviceType: 'luggage-transfer', billingType: 'per-service', quantity: false, roundTripEnabled: form.roundTripEnabled !== false, roundTripPrice: form.roundTripPrice ?? 35 } : afterHours ? {} : { billingType: form.billingType, quantity: form.quantity }),
    }
    const nextAddons = editing
      ? data.addons.map((addon) => addon.id === editing.id ? { ...addon, ...fields } : addon)
      : [...data.addons, { ...fields, icon: 'Package', id: `a${Date.now()}` }]
    if (luggageTransfer) {
      try { validateLuggageTransferPatch({ addons: nextAddons }) } catch (error) { return data.toast(error.message, 'error') }
    }
    setSaving(true)
    try {
      await data.saveSiteData({ addons: nextAddons })
      data.confirmAction('Changes saved.')
      setOpen(false)
    } catch (error) {
      data.toast(error.message || 'Unable to save add-on.', 'error')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="admin-page admin-addons-page space-y-6">
      <AdminPageHeader
        title="Add-ons"
        description="Manage the extras customers can add when booking."
        action={<Button onClick={() => openEditor()} className="rounded-full"><Plus className="mr-1 h-4 w-4" /> Add add-on</Button>}
      />
      <div className="overflow-hidden rounded-3xl border border-border bg-card">
        <div className="admin-addons-mobile-list divide-y divide-border">
          {data.addons.filter((addon) => !isAfterHoursAddon(addon)).map((addon) => (
            <div key={addon.id} className="admin-mobile-list-row">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold">{addon.name}</div>
                  <p className="mt-1 text-sm leading-snug text-muted-foreground">{addon.description}</p>
                </div>
                <div className="shrink-0 text-sm font-bold">{addonPriceLabel(addon)}</div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button className="admin-icon-button" variant="outline" size="icon" aria-label={`Edit ${addon.name}`} onClick={() => openEditor(addon)}><Pencil className="h-3 w-3" /></Button>
                <Button className="admin-icon-button" variant="outline" size="icon" aria-label={`Delete ${addon.name}`} onClick={async () => {
                  if (!confirm('Delete this add-on?')) return
                  try {
                    await data.saveSiteData({ addons: data.addons.filter((item) => item.id !== addon.id) })
                    data.confirmAction('Add-on deleted.')
                  } catch (error) {
                    data.toast(error.message || 'Unable to delete add-on.', 'error')
                  }
                }}><Trash2 className="h-3 w-3" /></Button>
              </div>
            </div>
          ))}
        </div>
        <Table className="admin-addons-table">
          <thead className="bg-secondary/50 text-xs uppercase tracking-wider text-muted-foreground"><tr><th className="px-6 py-3 text-left">Name</th><th className="px-6 py-3 text-left">Description</th><th className="px-6 py-3 text-left">Price</th><th className="px-6 py-3" /></tr></thead>
          <tbody className="divide-y divide-border">
            {data.addons.filter((addon) => !isAfterHoursAddon(addon)).map((addon) => (
              <tr key={addon.id}>
                <td className="px-6 py-4 font-semibold">{addon.name}</td>
                <td className="px-6 py-4 text-muted-foreground">{addon.description}</td>
                <td className="px-6 py-4 font-semibold">{addonPriceLabel(addon)}</td>
                <td className="admin-addon-actions px-6 py-4 text-right">
                  <Button className="admin-icon-button" variant="ghost" size="icon" aria-label={`Edit ${addon.name}`} onClick={() => openEditor(addon)}><Pencil className="h-3 w-3" /></Button>
                  <Button className="admin-icon-button" variant="ghost" size="icon" aria-label={`Delete ${addon.name}`} onClick={async () => {
                    if (!confirm('Delete this add-on?')) return
                    try {
                      await data.saveSiteData({ addons: data.addons.filter((item) => item.id !== addon.id) })
                      data.confirmAction('Add-on deleted.')
                    } catch (error) {
                      data.toast(error.message || 'Unable to delete add-on.', 'error')
                    }
                  }}><Trash2 className="h-3 w-3" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <Modal open={open} onClose={() => { if (!saving) setOpen(false) }} title={editing ? 'Edit add-on' : 'New add-on'}>
        <form onSubmit={save}>
          <fieldset className="space-y-3" disabled={saving}>
            <Field label="Name"><Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
            <Field label="Description"><Textarea rows="2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
            {!afterHours && !luggageTransfer && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Billing</div>
                <PillChoice
                  label="Billing"
                  options={['Daily', 'One-time']}
                  value={oneTime ? 'One-time' : 'Daily'}
                  onChange={(billing) => setForm({ ...form, billingType: billing === 'One-time' ? 'one-time' : 'daily' })}
                />
              </div>
            )}
            <Field label={priceLabel} hint={luggageTransfer ? 'Charged for pickup or return alone. When both are selected, an enabled round-trip offer applies automatically.' : afterHours ? 'Automatically applied for each after-hours pickup or drop-off.' : undefined}>
              <Input type="number" required min="0" step="0.01" value={form.pricePerDay} onChange={(event) => setForm({ ...form, pricePerDay: event.target.value })} />
            </Field>
            {luggageTransfer && (
              <div className="space-y-3 rounded-2xl border border-border p-4">
                <label className="admin-checkbox">
                  <input type="checkbox" checked={form.roundTripEnabled !== false} onChange={(event) => setForm({ ...form, roundTripEnabled: event.target.checked })} />
                  Offer a round-trip price
                </label>
                <Field label="Round-trip price: pickup + return (USD)" hint="Applied automatically when both directions are selected. Customers always pay the lower of this price and two one-way transfers. Turn the offer off to charge each direction separately; the saved price is retained.">
                  <Input aria-label="Luggage round-trip price (USD)" type="number" required min="0" step="0.01" value={form.roundTripPrice ?? 35} onChange={(event) => setForm({ ...form, roundTripPrice: event.target.value })} />
                </Field>
              </div>
            )}
            {!afterHours && !luggageTransfer && (
              <label className="admin-checkbox">
                <input type="checkbox" checked={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.checked })} />
                Show quantity picker
              </label>
            )}
          </fieldset>
          <div className="admin-addons-form-actions mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" className="rounded-full" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" className="rounded-full" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function AdminSettings({ data }) {
  const [form, setForm] = useState(data.settings)
  const [templateForm, setTemplateForm] = useState(data.templates || rejectionTemplates)
  const [selectedTemplate, setSelectedTemplate] = useState(rejectionCategories[0])
  const [templateType, setTemplateType] = useState('rejection')
  const templateCategories = templateType === 'cancellation' ? cancellationCategories.map(cancellationTemplateKey) : rejectionCategories
  const [templatesSaving, setTemplatesSaving] = useState(false)
  // Once either form has unsaved edits it stops accepting values from the poll,
  // so a colleague saving elsewhere cannot delete what is being typed here.
  const [settingsDirty, setSettingsDirty] = useState(false)
  const [templatesDirty, setTemplatesDirty] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [passwordSaving, setPasswordSaving] = useState(false)
  useEffect(() => {
    if (!settingsDirty) setForm(data.settings)
  }, [data.settings, settingsDirty])
  useEffect(() => {
    if (!templatesDirty) setTemplateForm(data.templates || rejectionTemplates)
  }, [data.templates, templatesDirty])
  async function save() {
    try {
      validateServiceSettingsPatch({ settings: form })
      validateAfterHoursFeePatch({ settings: form })
      await data.saveSiteData({ settings: { ...form, ...normalizeServiceSettings(form), afterHoursFee: Number(form.afterHoursFee), whatsapp: form.phone } })
      setSettingsDirty(false)
      data.confirmAction('Settings saved.')
    } catch (error) {
      data.toast(error.message || 'Unable to save settings.', 'error')
    }
  }
  async function savePassword(event) {
    event.preventDefault()
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      data.toast('New password and confirmation do not match.', 'error')
      return
    }
    setPasswordSaving(true)
    try {
      await changeAdminPassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      })
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      data.confirmAction('Admin password updated.')
    } catch (error) {
      data.toast(error.message || 'Unable to update password.', 'error')
    } finally {
      setPasswordSaving(false)
    }
  }
  function updateForm(next) {
    setSettingsDirty(true)
    setForm(next)
  }

  function updateTemplateForm(next) {
    setTemplatesDirty(true)
    setTemplateForm(next)
  }

  async function saveTemplates() {
    setTemplatesSaving(true)
    try {
      await data.saveSiteData({ templates: templateForm })
      setTemplatesDirty(false)
      data.confirmAction('English, Spanish, and Dutch templates saved.')
    } catch (error) {
      data.toast(error.message || 'Unable to save templates.', 'error')
    } finally {
      setTemplatesSaving(false)
    }
  }
  return (
    <div className="admin-page admin-settings-page space-y-6">
      <AdminPageHeader title="Settings" description="Company info shown across the public site." />
      <GoogleReviewsStatus />
      <div className="admin-form-card grid gap-4 rounded-3xl border border-border bg-card p-8 sm:grid-cols-2">
        <Field label="Company name"><Input value={form.companyName} onChange={(event) => updateForm({ ...form, companyName: event.target.value })} /></Field>
        <Field label="Email"><Input type="email" value={form.email} onChange={(event) => updateForm({ ...form, email: event.target.value })} /></Field>
        <Field label="Office / reservations phone / WhatsApp" hint="Used for Contact Us and Message us for instant booking."><Input type="tel" value={form.phone} onChange={(event) => updateForm({ ...form, phone: event.target.value })} /></Field>
        <Field label="Pickup contact phone / WhatsApp" hint="Used for airport pickup instructions and airport coordination emails. Include the country code."><Input type="tel" value={form.pickupPhone ?? ''} onChange={(event) => updateForm({ ...form, pickupPhone: event.target.value })} /></Field>
        <Field label="Address" full><Input value={form.address} onChange={(event) => updateForm({ ...form, address: event.target.value })} /></Field>
        <Field label="Google Maps listing" full><Input value={form.mapsUrl || ''} onChange={(event) => updateForm({ ...form, mapsUrl: event.target.value })} /></Field>
        <Field label="Hours" full><Input value={form.hours} onChange={(event) => updateForm({ ...form, hours: event.target.value })} /></Field>
        <Field label="After-hours fee per pickup/return (USD)" full hint="Automatically charged for each pickup or return before 8 AM or after 5 PM. Standard-hour times have no after-hours fee.">
          <Input
            aria-label="After-hours fee per pickup/return (USD)"
            type="number"
            min="0"
            step="0.01"
            value={form.afterHoursFee ?? 25}
            onChange={(event) => updateForm({ ...form, afterHoursFee: event.target.value })}
          />
        </Field>
        <div className="sm:col-span-2 space-y-4 border-t border-border pt-5">
          <h2 className="text-lg font-semibold">Delivery &amp; collection</h2>
          <p className="text-sm text-muted-foreground">Hotel/Airbnb car delivery and collection are separate from passenger shuttles, luggage transfer, and after-hours service.</p>
          {[['hotelDelivery', 'hotel delivery', 'Car delivery to hotel/Airbnb', true], ['hotelCollection', 'hotel collection', 'Car collection from hotel/Airbnb', false]].map(([key, service, title, includedDefault]) => (
            <div key={key} className="space-y-3 rounded-2xl border border-border p-4">
              <h3 className="font-semibold">{title}</h3>
              <div className="admin-settings-toggle">
                <div className="min-w-0">
                  <Label htmlFor={`${key}-included`}>Include {service} at no extra charge</Label>
                  <p className="mt-1 text-sm text-muted-foreground">When on, customers pay no fee for this service. When off, your configured price applies. The saved price is retained.</p>
                </div>
                <label className="admin-settings-switch" htmlFor={`${key}-included`}>
                  <input id={`${key}-included`} type="checkbox" role="switch" checked={form[`${key}Included`] ?? includedDefault} onChange={(event) => updateForm({ ...form, [`${key}Included`]: event.target.checked })} />
                  <span className="admin-settings-switch-track" aria-hidden="true"><span /></span>
                  <span className="admin-settings-switch-state">{(form[`${key}Included`] ?? includedDefault) ? 'On' : 'Off'}</span>
                </label>
              </div>
              <Field label="Price per service (USD)" hint="Applied once per rental when this service is selected and is not included.">
                <Input aria-label={`${title} price (USD)`} type="number" min="0" step="0.01" value={form[`${key}Fee`] ?? 15} onChange={(event) => updateForm({ ...form, [`${key}Fee`]: event.target.value })} />
              </Field>
            </div>
          ))}
          <section className="space-y-4 rounded-2xl border border-border p-4" aria-label="High-season hotel services">
            <h3 className="font-semibold">High-season hotel delivery &amp; collection</h3>
            <p className="text-sm text-muted-foreground">These prices override the normal Included switches during enabled ranges. Delivery uses the pickup date; collection uses the return date. Both dates are included. Passenger shuttles stay free.</p>
            {(form.hotelServiceSeasons || []).length === 0 && <p className="text-sm text-muted-foreground">No high-season ranges. Normal delivery and collection settings apply.</p>}
            {(form.hotelServiceSeasons || []).map((season, index) => {
              const updateSeason = patch => updateForm({ ...form, hotelServiceSeasons: form.hotelServiceSeasons.map((item, i) => i === index ? { ...item, ...patch } : item) })
              return <div key={season.id} className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="font-semibold">Range {index + 1}</h4>
                  <label className="flex items-center gap-2"><input type="checkbox" aria-label={`Range ${index + 1} enabled`} checked={season.enabled !== false} onChange={event => updateSeason({ enabled: event.target.checked })} /> Enabled</label>
                  <Button type="button" variant="outline" onClick={() => updateForm({ ...form, hotelServiceSeasons: form.hotelServiceSeasons.filter((_, i) => i !== index) })}>Remove range</Button>
                </div>
                <div className="seasonal-service-fields">
                  <Field label="Start date"><DateInput aria-label={`Range ${index + 1} start date`} value={season.startDate} onChange={event => updateSeason({ startDate: event.target.value })} /></Field>
                  <Field label="End date"><DateInput aria-label={`Range ${index + 1} end date`} min={season.startDate || undefined} value={season.endDate} onChange={event => updateSeason({ endDate: event.target.value })} /></Field>
                  <Field label="Car delivery price (USD)"><Input aria-label={`Range ${index + 1} delivery price`} type="number" min="0" step="0.01" value={season.deliveryFee} onChange={event => updateSeason({ deliveryFee: event.target.value })} /></Field>
                  <Field label="Car collection price (USD)"><Input aria-label={`Range ${index + 1} collection price`} type="number" min="0" step="0.01" value={season.collectionFee} onChange={event => updateSeason({ collectionFee: event.target.value })} /></Field>
                </div>
              </div>
            })}
            <Button type="button" variant="outline" onClick={() => updateForm({ ...form, hotelServiceSeasons: [...(form.hotelServiceSeasons || []), { id: crypto.randomUUID(), startDate: '', endDate: '', deliveryFee: form.hotelDeliveryFee ?? 20, collectionFee: form.hotelCollectionFee ?? 20, enabled: true }] })}>Add high-season range</Button>
          </section>
        </div>
        <Field label="Minimum rental charge (USD)" full hint="If the vehicle rental is below this amount, the difference is added as a separate minimum-charge adjustment.">
          <Input
            type="number"
            min="0"
            step="0.01"
            value={form.minimumRentalCharge ?? 185}
            onChange={(event) => updateForm({ ...form, minimumRentalCharge: event.target.value })}
          />
        </Field>
        <div className="admin-settings-toggle sm:col-span-2">
          <div className="min-w-0">
            <Label htmlFor="charge-tax-for-cash-payments" className="text-base font-semibold">Charge tax for cash payments</Label>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">When off, cash bookings exclude the 7% tax. Credit-card bookings always include tax.</p>
          </div>
          <label className="admin-settings-switch" htmlFor="charge-tax-for-cash-payments">
            <input
              id="charge-tax-for-cash-payments"
              type="checkbox"
              role="switch"
              checked={form.chargeTaxForCashPayments !== false}
              onChange={(event) => updateForm({ ...form, chargeTaxForCashPayments: event.target.checked })}
            />
            <span className="admin-settings-switch-track" aria-hidden="true"><span /></span>
            <span className="admin-settings-switch-state">{form.chargeTaxForCashPayments !== false ? 'On' : 'Off'}</span>
          </label>
        </div>
        <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2"><Button onClick={save} className="rounded-full">Save settings</Button></div>
      </div>
      <section className="admin-form-card rounded-3xl border border-border bg-card p-5 sm:p-8">
        <div>
          <h2 className="text-lg font-semibold">Edit templates</h2>
          <p className="mt-1 text-sm text-muted-foreground">Customize rejection and cancellation messages in English, Spanish, and Dutch. Templates fill in the message box and can be edited before sending. Use {'{whatsapp}'} in cancellation messages to insert your dashboard WhatsApp number.</p>
        </div>
        <div className="mt-4"><Field label="Template type"><Select value={templateType} onChange={event => { setTemplateType(event.target.value); setSelectedTemplate(event.target.value === 'cancellation' ? cancellationTemplateKey(cancellationCategories[0]) : rejectionCategories[0]) }}><option value="rejection">Rejection messages</option><option value="cancellation">Cancellation messages</option></Select></Field></div>
        <div className="admin-template-editor mt-6">
          <div className="admin-template-list" role="tablist" aria-label={templateType === 'cancellation' ? 'Cancellation templates' : 'Rejection templates'}>
            {templateCategories.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedTemplate === category}
                className={classNames('admin-template-list-button', selectedTemplate === category && 'is-active')}
                onClick={() => setSelectedTemplate(category)}
              >
                <span>{category.replace('Cancellation: ', '')}</span>
                {templateType === 'rejection' && <small>{rejectionCategoryLabels.Spanish[category]} · {rejectionCategoryLabels.Dutch[category]}</small>}
              </button>
            ))}
          </div>
          <div className="admin-template-fields" role="tabpanel">
            <Field label="English message">
              <Textarea
                rows="6"
                value={templateForm.English?.[selectedTemplate] || ''}
                onChange={(event) => updateTemplateForm({
                  ...templateForm,
                  English: { ...templateForm.English, [selectedTemplate]: event.target.value },
                })}
              />
            </Field>
            <Field label="Spanish message">
              <Textarea
                rows="6"
                value={templateForm.Spanish?.[selectedTemplate] || ''}
                onChange={(event) => updateTemplateForm({
                  ...templateForm,
                  Spanish: { ...templateForm.Spanish, [selectedTemplate]: event.target.value },
                })}
              />
            </Field>
            <Field label="Dutch message">
              <Textarea
                rows="6"
                value={templateForm.Dutch?.[selectedTemplate] || ''}
                onChange={(event) => updateTemplateForm({
                  ...templateForm,
                  Dutch: { ...templateForm.Dutch, [selectedTemplate]: event.target.value },
                })}
              />
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="rounded-full" onClick={() => { setTemplatesDirty(false); setTemplateForm(data.templates || rejectionTemplates) }}>Reset unsaved edits</Button>
              <Button type="button" className="rounded-full" onClick={saveTemplates} disabled={templatesSaving}>{templatesSaving ? 'Saving...' : 'Save templates'}</Button>
            </div>
          </div>
        </div>
      </section>
      <form onSubmit={savePassword} className="admin-form-card rounded-3xl border border-border bg-card p-8">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-primary/15 p-3"><ShieldCheck className="h-5 w-5" /></div>
          <div>
            <h2 className="text-lg font-semibold">Admin password</h2>
            <p className="mt-1 text-sm text-muted-foreground">Change the dashboard password without updating deployment secrets.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Current password">
            <Input
              type="password"
              autoComplete="current-password"
              value={passwordForm.currentPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })}
              required
            />
          </Field>
          <Field label="New password" hint="Use at least 12 characters.">
            <Input
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={passwordForm.newPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
              required
            />
          </Field>
          <Field label="Confirm password">
            <Input
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={passwordForm.confirmPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })}
              required
            />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button type="submit" className="rounded-full" disabled={passwordSaving}>{passwordSaving ? 'Updating...' : 'Update password'}</Button>
        </div>
      </form>
    </div>
  )
}

function AdminPolicies({ data }) {
  const [policies, setPolicies] = useState(data.settings.policies)
  async function save() {
    try {
      await data.saveSiteData({ settings: { ...data.settings, policies } })
      data.confirmAction('Policies saved.')
    } catch (error) {
      data.toast(error.message || 'Unable to save policies.', 'error')
    }
  }
  return (
    <div className="admin-page admin-policies-page space-y-6">
      <AdminPageHeader title="Reservation policies" description="Shown to customers at booking and on policy pages." />
      <div className="admin-form-card space-y-3 rounded-3xl border border-border bg-card p-8">
        <Label>Policies</Label>
        <Textarea rows="18" value={policies} onChange={(event) => setPolicies(event.target.value)} className="font-mono text-sm leading-relaxed" />
        <Button onClick={save} className="rounded-full">Save</Button>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <CrashBoundary>
      <App />
    </CrashBoundary>
  </React.StrictMode>,
)
