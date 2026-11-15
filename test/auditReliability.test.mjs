import test from 'node:test'
import assert from 'node:assert/strict'
import { createBookingService } from '../server/bookingService.mjs'
import { renderBookingReceivedCustomerEmail, renderBookingReceivedTeamEmail, renderBookingConfirmedEmail, renderBookingRejectedEmail, renderPickupInstructionsEmail, prepareHostedEmail } from '../server/emailTemplates.mjs'
import { OFFICE_RETURN, dropoffLocationOptions } from '../src/lib/bookingLocations.js'
import { calculateRentalQuote } from '../src/lib/rentalPricing.js'
import { luggageCountRequired } from '../src/lib/luggageRequirements.js'
import { translateText } from '../src/lib/i18n.js'

const base = { id:'ref-days', status:'confirmed', customerFirstName:'Airline',customerLastName:'Traveler', customerName:'Airline Traveler',customerEmail:'airline@example.test',airline:'American Airlines',flightNumber:'AA123',pickupDate:'2026-12-10',pickupTime:'08:00',returnDate:'2026-12-15',returnTime:'08:00',pickupLocation:'Aruba Airport (AUA) (Shuttle)',returnLocation:OFFICE_RETURN, notes:'Email Airline & <Flight> days',pickupAccommodationName:'Airline Hotel',pickupAccommodationAddress:'123 Airline Road',preferredLanguage:'English',events:[] }
function fixture({ cancelFails=false, failures=1 }={}) {
  let row=structuredClone({...base,emailState:{pickupInstructions:{status:'scheduled',scheduledFor:'2026-12-08T12:00:00.000Z',resendEmailId:'old-email',revision:1,contentMode:'hosted'}}})
  const calls=[]
  const store={get:async()=>row,list:async()=>[row], update:async(id,patch)=>(row={...row,...patch})}
  const service=createBookingService({store,now:()=>new Date('2026-11-20T12:00:00Z'),emailer:{templateMode:'hosted',cancelScheduledEmail:async id=>{calls.push(['cancel',id]);if(cancelFails)throw Error('Cannot cancel')},schedulePickupInstructions:async input=>{calls.push(['send',input.revision,input.booking.preferredLanguage,input.contentMode]);assert.equal(row.emailState.pickupInstructions.status,'queued');assert.equal(row.emailState.pickupInstructions.resendEmailId,undefined);if(failures-->0)throw Error('Provider unavailable');return {id:'replacement'}}}})
  return {service,calls,get row(){return row}}
}
for(const action of ['language','reschedule'])test(`${action} replacement failure is saved as queued and manual retry reuses its revision`,async()=>{
 const f=fixture()
 const saved=await (action==='language'?f.service.updateBookingDetails(base.id,{preferredLanguage:'Spanish'}):f.service.schedulePickupInstructions(base.id))
 assert.equal(saved.emailState.pickupInstructions.status,'queued')
 assert.equal(saved.emailState.pickupInstructions.resendEmailId,undefined)
 assert.equal(saved.emailState.pickupInstructions.cancelledResendEmailId,'old-email')
 assert.equal(saved.emailState.pickupInstructions.revision,2)
 assert.match(saved.emailState.pickupInstructions.lastError,/Provider unavailable/)
 const retry=await f.service.schedulePickupInstructions(base.id)
 assert.equal(retry.emailState.pickupInstructions.status,'scheduled')
 assert.equal(retry.emailState.pickupInstructions.resendEmailId,'replacement')
 assert.equal(retry.emailState.pickupInstructions.lastError,undefined)
 assert.deepEqual(f.calls.map(c=>c.slice(0,2)),[['cancel','old-email'],['send',2],['send',2]])
})
test('failed cancellation preserves the original reminder and language',async()=>{
 const f=fixture({cancelFails:true})
 await assert.rejects(f.service.updateBookingDetails(base.id,{preferredLanguage:'Dutch'}),/Cannot cancel/)
 assert.equal(f.row.preferredLanguage,'English');assert.equal(f.row.emailState.pickupInstructions.resendEmailId,'old-email');assert.equal(f.row.emailState.pickupInstructions.status,'scheduled')
})
test('automatic queue recovery uses the replacement language, mode and revision',async()=>{
 const f=fixture();await f.service.updateBookingDetails(base.id,{preferredLanguage:'Dutch'})
 await f.service.processPickupInstructionsQueue()
 assert.equal(f.row.emailState.pickupInstructions.status,'scheduled');assert.equal(f.row.emailState.pickupInstructions.lastError,undefined)
 assert.deepEqual(f.calls.at(-1),['send',2,'Dutch','hosted'])
})
for (const preferredLanguage of ['Spanish','Dutch']) test(`${preferredLanguage} translates labels while preserving entered data in inline and hosted emails`,()=>{
 const b={...base,preferredLanguage,rejectionReason:'Airline day: email us & <help>'}
 for(const render of [renderBookingReceivedCustomerEmail,renderBookingReceivedTeamEmail,renderBookingConfirmedEmail,renderBookingRejectedEmail]){
   const out=render(b)
   assert.match(out.text,/American Airlines/);assert.match(out.html,/American Airlines/)
   assert.match(out.text,/Email Airline & <Flight> days/);assert.match(out.html,/Email Airline &amp; &lt;Flight&gt; days/)
   assert.match(out.text,/123 Airline Road/);assert.doesNotMatch(out.html,/ZXQDATA/)
   assert.match(out.text,preferredLanguage==='Spanish'?/Aerolínea: American Airlines/:/Luchtvaartmaatschappij: American Airlines/)
 }
 for(const kind of ['booking-received-customer','booking-received-team','booking-confirmed','booking-rejected']){
  const vars=prepareHostedEmail(kind,b).variables;const details=Object.entries(vars).filter(([k])=>k.startsWith('BOOKING_DETAILS_')).map(([,v])=>v).join('')
  assert.match(details,/American Airlines/);assert.match(details,/Email Airline &amp; &lt;Flight&gt; days/);assert.doesNotMatch(details,/ZXQDATA/)
  if (vars.CUSTOMER_NAME !== undefined) assert.equal(vars.CUSTOMER_NAME,'Airline')
  if (vars.CUSTOMER_FULL_NAME !== undefined) assert.equal(vars.CUSTOMER_FULL_NAME,'Airline Traveler')
 }
 assert.match(renderBookingRejectedEmail(b).text,/Airline day: email us & <help>/)
 assert.match(renderPickupInstructionsEmail(b).text,/Airline/)
})
test('office return is included, distinct from airport shuttle and needs no shuttle luggage count',()=>{
 assert.ok(dropoffLocationOptions.includes(OFFICE_RETURN));assert.ok(dropoffLocationOptions.includes('Office → Airport Shuttle'))
 const quote=calculateRentalQuote({car:{pricePerDay:50},pickupDate:base.pickupDate,returnDate:base.returnDate,pickupTime:'08:00',returnTime:'08:00',pickupLocation:'NextGen Rental Office Walk-In',returnLocation:OFFICE_RETURN,serviceSettings:{hotelCollectionFee:99}})
 assert.equal(quote.hotelPickupFee,0)
 assert.equal(quote.lineItems.some(row=>row.type==='hotel_pickup'),false)
 assert.equal(luggageCountRequired({pickupLocation:'NextGen Rental Office Walk-In',returnLocation:OFFICE_RETURN}),false)
 assert.notEqual(translateText(OFFICE_RETURN,'es'),OFFICE_RETURN);assert.notEqual(translateText(OFFICE_RETURN,'nl'),OFFICE_RETURN)
})


test('office-return booking is accepted and saved without a collection fee or luggage count',async()=>{
 let saved
 const service=createBookingService({store:{create:async b=>(saved=b),update:async(id,patch)=>(saved={...saved,...patch})},now:()=>new Date('2026-11-20T12:00:00Z'),getSiteData:async()=>({cars:[{id:'c1',name:'Compact',status:'active',pricePerDay:50}],addons:[],settings:{minimumRentalCharge:185,hotelCollectionFee:99}}),emailer:{sendBookingReceived:async()=>({})}})
 await service.createBookingRequest({...base,id:'office-test',carId:'c1',pickupLocation:'NextGen Rental Office Walk-In',passengerCount:2,paymentMethod:'Cash'})
 assert.equal(saved.returnLocation,OFFICE_RETURN);assert.equal(saved.luggageCount,undefined)
 assert.equal(saved.hotelPickupFee,0)
 assert.equal(saved.pricingLineItems.some(row=>row.type==='hotel_pickup'),false)
})
