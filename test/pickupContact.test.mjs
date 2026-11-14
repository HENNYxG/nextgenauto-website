import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { normalizeSiteData } from '../server/siteDataCore.mjs'
import { createFileSiteDataStore } from '../server/siteDataStore.mjs'

const office = '+1 202 555 0101'
const pickup = '+1 202 555 0102'

test('legacy settings retain the saved office number for pickup until a separate number is configured', () => {
  for (const pickupPhone of [undefined, null, '', '   ']) {
    const upgraded = normalizeSiteData({ settings: { phone: office, whatsapp: office, pickupPhone } })
    assert.equal(upgraded.settings.pickupPhone, office)
    assert.equal(upgraded.settings.phone, office)
    assert.deepEqual(normalizeSiteData(upgraded), upgraded)
  }
  const separate = normalizeSiteData({ settings: { phone: office, pickupPhone: ` ${pickup} ` } })
  assert.equal(separate.settings.pickupPhone, pickup)
  assert.equal(separate.settings.phone, office)
})

test('pickup and office numbers save independently across fresh file-store reads without changing other settings', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nextgen-pickup-contact-'))
  const path = join(dir, 'site.json')
  try {
    await writeFile(path, JSON.stringify({ settings: { phone: office, whatsapp: office, afterHoursFee: 32.5, policies: 'Saved policies' } }))
    const store = createFileSiteDataStore(path)
    await store.update({ settings: { pickupPhone: pickup } })
    let saved = await createFileSiteDataStore(path).getAll()
    assert.equal(saved.settings.pickupPhone, pickup)
    assert.equal(saved.settings.phone, office)
    assert.equal(saved.settings.whatsapp, office)
    await store.update({ settings: { phone: '+1 202 555 0103', whatsapp: '+1 202 555 0103' } })
    saved = await createFileSiteDataStore(path).getAll()
    assert.equal(saved.settings.pickupPhone, pickup)
    assert.equal(saved.settings.phone, '+1 202 555 0103')
    assert.equal(saved.settings.afterHoursFee, 32.5)
    assert.equal(saved.settings.policies, 'Saved policies')
    await store.update({ settings: { companyName: 'Saved company' } })
    assert.equal((await createFileSiteDataStore(path).getAll()).settings.pickupPhone, pickup)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
