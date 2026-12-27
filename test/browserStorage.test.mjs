import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { hasAnalyticsConsent } from '../src/lib/analytics.js'
import { readSaved, readSavedForTab, saveInBrowser, saveInTab } from '../src/lib/browserStorage.js'
import { consentStorageKey } from '../src/lib/consent.js'
import { hasMarketingConsent } from '../src/lib/metaPixel.js'

function withStorage(descriptor, run) {
  const names = ['localStorage', 'sessionStorage']
  const originals = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name))
  names.forEach((name) => Object.defineProperty(globalThis, name, { configurable: true, ...descriptor }))
  try {
    run()
  } finally {
    names.forEach((name, index) => {
      if (originals[index]) Object.defineProperty(globalThis, name, originals[index])
      else delete globalThis[name]
    })
  }
}

// What Safari does with site data blocked: even touching the property throws.
const blocked = { get() { throw new DOMException('The operation is insecure.', 'SecurityError') } }

function workingStorage({ full = false } = {}) {
  const items = new Map()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      if (full) throw new DOMException('Full', 'QuotaExceededError')
      items.set(key, String(value))
    },
  }
}

test('blocked storage never throws and keeps the value for the visit', () => {
  withStorage(blocked, () => {
    assert.equal(readSaved('blocked-test'), null)
    saveInBrowser('blocked-test', 'es')
    assert.equal(readSaved('blocked-test'), 'es')
    assert.equal(readSavedForTab('blocked-test'), null)
    saveInTab('blocked-test', 'true')
    assert.equal(readSavedForTab('blocked-test'), 'true')
  })
})

test('working storage is used, and full storage falls back to memory', () => {
  const storage = workingStorage()
  withStorage({ value: storage }, () => {
    saveInBrowser('working-test', 'nl')
    assert.equal(storage.getItem('working-test'), 'nl')
    assert.equal(readSaved('working-test'), 'nl')
  })
  withStorage({ value: workingStorage({ full: true }) }, () => {
    saveInBrowser('full-test', 'nl')
    assert.equal(readSaved('full-test'), 'nl')
  })
})

test('a cookie choice made with storage blocked is still respected', () => {
  withStorage(blocked, () => {
    assert.equal(hasAnalyticsConsent(), true)
    saveInBrowser(consentStorageKey, 'rejected')
    assert.equal(hasAnalyticsConsent(), false)
    assert.equal(hasMarketingConsent(), false)
  })
})

test('the app only touches browser storage where a failure is caught', () => {
  const lines = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8').split('\n')
  lines.forEach((line, index) => {
    if (!/\b(localStorage|sessionStorage)\b/.test(line)) return
    const before = lines.slice(Math.max(0, index - 2), index).join('\n')
    assert.match(before, /try \{/, `main.jsx:${index + 1} reads browser storage without a try: ${line.trim()}`)
  })
})
