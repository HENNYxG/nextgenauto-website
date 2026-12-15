import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSiteData } from '../server/siteDataCore.mjs'
import { cancellationPolicySummary, cancellationTerms } from '../src/lib/cancellationPolicy.js'
import { accommodationDetails, returnAccommodationErrors } from '../src/lib/accommodationDetails.js'
import { isAfterHoursTime, afterHoursSelectionCount, calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { createBookingService } from '../server/bookingService.mjs'
import { prepareHostedEmail, renderPickupInstructionsEmail, renderBookingReceivedCustomerEmail } from '../server/emailTemplates.mjs'

test('cancellation windows use exact Aruba instants with one inclusive 7-day cutoff', () => {
  const trip = { pickupDate: '2026-12-10', pickupTime: '08:00' }
  for (const [hours, cutoff] of [[720,168],[169,168],[168.001,168],[168,168],[167.999,null],[72,null],[12,null]]) {
    const bookedAt = new Date(Date.parse('2026-12-10T12:00:00Z') - hours * 3600000)
    const result = cancellationTerms({ ...trip, bookedAt })
    assert.equal(result.cutoffHours, cutoff)
    assert.equal(result.freeCancellationUntil, cutoff === null ? null : new Date(Date.parse('2026-12-10T12:00:00Z') - cutoff * 3600000).toISOString())
    assert.match(result.lateCancellationCharge, /before-referral-discounts/)
  }
  assert.equal(cancellationTerms({ pickupDate: 'bad' }), null)
})

test('saved policies receive the current cancellation rule and retain surrounding business terms', () => {
  const oldRule = 'Bookings made more than 7 days before pickup: free cancellation at least 72 hours before pickup. Bookings made more than 72 hours and up to 7 days before pickup: free cancellation at least 48 hours before pickup. Bookings made within 72 hours of pickup, and cancellations after the applicable deadline: one day’s rental plus tax.'
  const otherTerms = 'No-shows will be subject to a one-day rental charge.'
  const settings = { policies: `Fuel policy: full-to-full. ${oldRule} If already paid, the remaining amount is refunded. ${otherTerms}` }
  const updated = normalizeSiteData({ settings })
  assert.equal(updated.settings.policies, `Fuel policy: full-to-full. ${cancellationPolicySummary} ${otherTerms}`)
  assert.equal(normalizeSiteData(updated).settings.policies, updated.settings.policies)
})

test('clock times override checkbox claims at both standard-hours boundaries', () => {
  for (const time of ['08:00','08:30','16:30','17:00']) assert.equal(isAfterHoursTime(time), false)
  for (const time of ['00:00','07:30','17:30','23:30']) assert.equal(isAfterHoursTime(time), true)
  assert.equal(afterHoursSelectionCount({ pickupTime:'08:00',returnTime:'17:00',afterHoursPickup:true,afterHoursDropoff:true }),0)
  assert.equal(afterHoursSelectionCount({ pickupTime:'07:30',returnTime:'17:30',afterHoursPickup:false,afterHoursDropoff:false }),2)
})

test('return lodging follows changed pickup details, explicit unknown, and changed service choices', () => {
  const trip={pickupLocation:'Hotel/Airbnb Drop Off',returnLocation:'Hotel/Airbnb Pick-up',pickupAccommodationName:'Hotel A',pickupAccommodationAddress:'Address A',returnAccommodationSameAsPickup:true}
  assert.equal(accommodationDetails(trip).returnAccommodationAddress,'Address A')
  assert.equal(accommodationDetails({...trip,pickupAccommodationAddress:'Address B'}).returnAccommodationAddress,'Address B')
  assert.ok(returnAccommodationErrors({...trip,returnAccommodationSameAsPickup:false}).returnAccommodationAddress)
  assert.deepEqual(returnAccommodationErrors({...trip,returnAccommodationSameAsPickup:false,returnAccommodationNotKnown:true}),{})
  assert.equal(accommodationDetails({...trip,pickupLocation:'Cruise ship terminal'}).returnAccommodationSameAsPickup,false)
  assert.equal(accommodationDetails({...trip,returnLocation:'Cruise ship terminal'}).returnAccommodationAddress,undefined)
})

test('server enforces time-derived fees and lodging choices and snapshots the new policy',async()=>{
  let row
  const site={cars:[{id:'c1',status:'active',name:'Compact',pricePerDay:50}],addons:[],settings:{afterHoursFee:25,minimumRentalCharge:185}}
  const service=createBookingService({store:{create:async b=>(row=b),update:async(id,p)=>(row={...row,...p})},getSiteData:async()=>site,now:()=>new Date('2026-11-15T12:00:00Z'),emailer:{sendBookingReceived:async()=>({})}})
  const base={id:'local-review',carId:'c1',pickupDate:'2026-12-10',returnDate:'2026-12-15',pickupTime:'07:30',returnTime:'17:30',pickupLocation:'Hotel/Airbnb Drop Off',returnLocation:'Hotel/Airbnb Pick-up',pickupAccommodationName:'Hotel',pickupAccommodationAddress:'Address',passengerCount:2,paymentMethod:'Cash',preferredLanguage:'English',customerName:'Test Guest',customerEmail:'test@example.test',afterHoursPickup:false,afterHoursDropoff:false,returnAccommodationSameAsPickup:true}
  const saved=await service.createBookingRequest(base)
  assert.deepEqual(saved.cancellationCharge,{vehicleRate:50,tax:3.5,total:53.5})
  assert.equal(saved.afterHoursPickup,true);assert.equal(saved.afterHoursDropoff,true)
  assert.equal(saved.addonDetails.find(x=>x.id==='after-hours').total,50)
  assert.equal(saved.returnAccommodationAddress,'Address');assert.equal(saved.cancellationPolicy.cutoffHours,168)
  const standard=await service.createBookingRequest({...base,pickupTime:'08:00',returnTime:'17:00',afterHoursPickup:true,afterHoursDropoff:true})
  assert.equal(standard.addonDetails.some(x=>x.id==='after-hours'),false)
  await assert.rejects(service.createBookingRequest({...base,returnAccommodationSameAsPickup:false}),/Return Hotel\/Airbnb/)
  const pending=await service.createBookingRequest({...base,returnAccommodationSameAsPickup:false,returnAccommodationNotKnown:true})
  assert.equal(pending.returnAccommodationAddress,undefined)
  assert.match(renderBookingReceivedCustomerEmail(pending).text,/Not decided yet/)
})

test('airport email contact uses pickup setting in every language while general email keeps office contact',()=>{
  const settings={phone:'+297 7428545',whatsapp:'+297 7428545',pickupPhone:'+297 5614064'}
  for(const preferredLanguage of ['English','Spanish','Dutch']){
    const b={id:'airport-phone',customerFirstName:'Test',pickupDate:'2026-12-10',pickupTime:'08:00',returnDate:'2026-12-15',preferredLanguage}
    const hosted=prepareHostedEmail('airport-pickup',b,settings)
    assert.equal(hosted.variables.WHATSAPP_DIGITS,'2975614064')
    assert.equal(hosted.variables.COMPANY_PHONE,'+297 5614064')
    assert.match(renderPickupInstructionsEmail(b,settings).html,/wa\.me\/2975614064/)
    assert.equal(prepareHostedEmail('booking-received-customer',b,settings).variables.COMPANY_WHATSAPP,'+297 7428545')
    assert.match(renderPickupInstructionsEmail(b).html,/wa\.me\/2975614064/)
    assert.equal(prepareHostedEmail('booking-received-customer',b).variables.COMPANY_WHATSAPP,'+297 7428545')
    assert.equal(settings.phone,'+297 7428545')
  }
})

// A later season day and referral discount must not change the quoted pickup-day charge.
test('cancellation charge uses the pickup-day seasonal rate before referral discount and excludes extras', () => {
  const quote = calculateRentalQuote({car:{pricePerDay:50,dynamicPricing:[{startDate:'2026-12-11',endDate:'2026-12-20',pricePerDay:90}]},pickupDate:'2026-12-10',returnDate:'2026-12-15',referral:{enabled:true,discountEnabled:true,discountType:'percent',discountValue:10},addonDetails:[{total:100}]})
  assert.ok(quote.vehicleDiscount > 0)
  assert.deepEqual(quote.cancellationCharge,{vehicleRate:50,tax:3.5,total:53.5})
})
