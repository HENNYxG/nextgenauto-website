import assert from 'node:assert/strict'
import test from 'node:test'
import {
  consentDefaults,
  isConsentRequiredCountry,
  normalizeConsentChoice,
} from '../src/lib/consent.js'

test('Consent Mode defaults to denied in consent-required countries', () => {
  assert.equal(isConsentRequiredCountry('ES'), true)
  assert.equal(isConsentRequiredCountry('GB'), true)
  assert.equal(isConsentRequiredCountry('CH'), true)
  assert.deepEqual(consentDefaults({ country: 'ES' }), {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
  })
})

test('Consent Mode preserves measurement outside consent-required countries', () => {
  assert.equal(isConsentRequiredCountry('AW'), false)
  assert.deepEqual(consentDefaults({ country: 'AW' }), {
    analytics_storage: 'granted',
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    functionality_storage: 'granted',
    security_storage: 'granted',
  })
})

test('an explicit visitor choice overrides the regional default', () => {
  assert.equal(normalizeConsentChoice('accepted'), 'accepted')
  assert.equal(normalizeConsentChoice('rejected'), 'rejected')
  assert.equal(normalizeConsentChoice('unexpected'), '')
  assert.equal(consentDefaults({ country: 'AW', choice: 'rejected' }).analytics_storage, 'denied')
  assert.equal(consentDefaults({ country: 'ES', choice: 'accepted' }).ad_personalization, 'granted')
})
