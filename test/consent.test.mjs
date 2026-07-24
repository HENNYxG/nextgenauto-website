import assert from 'node:assert/strict'
import test from 'node:test'
import {
  consentChoiceFromPreferences,
  consentDefaults,
  effectiveConsentLabel,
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
  assert.equal(normalizeConsentChoice('analytics_only'), 'analytics_only')
  assert.equal(normalizeConsentChoice('marketing_only'), 'marketing_only')
  assert.equal(normalizeConsentChoice('unexpected'), '')
  assert.equal(consentDefaults({ country: 'AW', choice: 'rejected' }).analytics_storage, 'denied')
  assert.equal(consentDefaults({ country: 'ES', choice: 'accepted' }).ad_personalization, 'granted')
})

test('new visitors outside consent-required regions are visibly and effectively approved by default', () => {
  assert.equal(effectiveConsentLabel({ country: 'AW' }), 'accepted by default')
  assert.equal(effectiveConsentLabel({ country: '' }), 'accepted by default')
  assert.equal(effectiveConsentLabel({ country: 'NL' }), 'not set — optional cookies disabled')
})

test('analytics and marketing preferences can be disabled independently', () => {
  assert.equal(consentChoiceFromPreferences({ analytics: true, marketing: false }), 'analytics_only')
  assert.equal(consentChoiceFromPreferences({ analytics: false, marketing: true }), 'marketing_only')
  assert.equal(consentDefaults({ country: 'AW', choice: 'analytics_only' }).analytics_storage, 'granted')
  assert.equal(consentDefaults({ country: 'AW', choice: 'analytics_only' }).ad_storage, 'denied')
  assert.equal(consentDefaults({ country: 'AW', choice: 'marketing_only' }).analytics_storage, 'denied')
  assert.equal(consentDefaults({ country: 'AW', choice: 'marketing_only' }).ad_storage, 'granted')
})
