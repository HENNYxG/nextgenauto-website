import test from 'node:test'
import assert from 'node:assert/strict'
import { availabilityWhatsappMessage } from '../src/lib/availabilityContact.js'
import { translateText } from '../src/lib/i18n.js'

test('availability enquiry preserves vehicle and unambiguous selected dates in all public languages', () => {
  for (const locale of ['en','es','nl']) {
    const message = availabilityWhatsappMessage({name:'Full-Size & SUV'},'2026-12-20','2027-01-05',locale)
    assert.match(message,/Full-Size & SUV/)
    assert.match(message,/2026/)
    assert.match(message,/2027/)
    assert.equal(message.split('\n').length,3)
    assert.equal(new URL(`https://wa.me/2977428545?text=${encodeURIComponent(message)}`).searchParams.get('text'),message)
  }
  assert.match(availabilityWhatsappMessage({name:'Compact'},'2026-12-20','2027-01-05'),/alternatives for a compact car\?\nPickup: Dec 20, 2026\nReturn: Jan 5, 2027/)
  assert.match(availabilityWhatsappMessage({name:'Compact'},'2026-12-20','2027-01-05','es'),/alternativas para un auto compacto\?\nRecogida:.*\nDevolución:/)
  assert.match(availabilityWhatsappMessage({name:'Compact'},'2026-12-20','2027-01-05','nl'),/voor een compacte auto bekijken\?\nOphalen:.*\nInleveren:/)
})

test('undated enquiries do not invent dates and new customer wording translates', () => {
  assert.equal(availabilityWhatsappMessage({name:'Mini-Van'}).includes('\n'),false)
  assert.equal(availabilityWhatsappMessage({name:'Mini-Van'},'bad','bad').includes('Invalid Date'),false)
  for (const locale of ['es','nl']) {
    for (const text of ['Unavailable for your dates','Contact us','Ask us about availability or alternatives.','Compact is unavailable for your dates']) assert.notEqual(translateText(text,locale),text)
  }
})
