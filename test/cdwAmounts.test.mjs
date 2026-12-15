import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

// Mina, 13 Dec 2026: with CDW the renter pays up to US $1,500 for cars and
// US $3,000 for SUVs, vans and jeeps (was $1,000 / $1,500 / $3,000).
test('CDW amounts match in English, Spanish and Dutch', async () => {
  const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
  const i18n = await readFile(new URL('../src/lib/i18n.js', import.meta.url), 'utf8')
  for (const source of [main, i18n]) assert.doesNotMatch(source, /US \$1[.,]000/)
  assert.match(main, /US \$1,500 for cars and US \$3,000 for SUVs, vans, jeeps/)
  assert.match(i18n, /US \$1\.500 para autos y US \$3\.000 para SUV, vans, jeeps/)
  assert.match(i18n, /US \$1\.500 voor auto’s en US \$3\.000 voor SUV’s, bussen, jeeps/)
})
