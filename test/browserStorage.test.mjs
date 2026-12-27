import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { safeLocalStorage } from '../src/lib/browserStorage.js'
import { hasAnalyticsConsent } from '../src/lib/analytics.js'

// Runs `action` with a localStorage getter like the one given.
function withLocalStorage(get, action) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get })
  try {
    return action()
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  }
}

const blocked = () => { throw new Error('The operation is insecure.') }

test('a browser that blocks storage keeps the visitor\'s cookie choice for the visit', () => {
  withLocalStorage(blocked, () => {
    assert.equal(safeLocalStorage.getItem('nga.cookieConsent'), null)
    safeLocalStorage.setItem('nga.cookieConsent', 'rejected')
    assert.equal(safeLocalStorage.getItem('nga.cookieConsent'), 'rejected')
    assert.equal(hasAnalyticsConsent(), false)
  })
})

test('a browser that allows storage gets the value', () => {
  const kept = new Map()
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }
  withLocalStorage(() => storage, () => {
    safeLocalStorage.setItem('nga.languageChoice', 'es')
    assert.equal(kept.get('nga.languageChoice'), 'es')
    kept.set('nga.languageChoice', 'nl')
    assert.equal(safeLocalStorage.getItem('nga.languageChoice'), 'nl')
  })
})

test('the public site never touches browser storage without protection', async () => {
  const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
  const lines = main.split('\n')
  const unguarded = lines.flatMap((line, index) => {
    if (!/(?<![\w.])(?:window\.)?(?:local|session)Storage\b/.test(line) || /^\s*\/\//.test(line)) return []
    return lines.slice(Math.max(0, index - 2), index).some((before) => /\btry \{/.test(before)) ? [] : [`${index + 1}: ${line.trim()}`]
  })
  assert.deepEqual(unguarded, [])
})
