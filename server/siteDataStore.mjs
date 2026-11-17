import { validateSoldOutCarsPatch } from '../src/lib/availability.js'
import { validatePartnersPatch } from '../src/lib/referrals.js'
import { validateServiceSettingsPatch } from '../src/lib/servicePricing.js'
import { validateAfterHoursFeePatch, validateLuggageTransferPatch } from '../src/lib/addonPricing.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { cloneSiteData, defaultSiteData } from './siteDataDefaults.mjs'
import { createD1SiteDataStore, normalizeSiteData, sanitizeSiteData } from './siteDataCore.mjs'

export { createD1SiteDataStore, sanitizeSiteData }

export function createFileSiteDataStore(filePath = process.env.SITE_DATA_STORAGE_FILE || 'data/site-data.json') {
  const resolved = resolve(process.cwd(), filePath)

  async function readAll() {
    try {
      const raw = await readFile(resolved, 'utf8')
      return normalizeSiteData(JSON.parse(raw))
    } catch (error) {
      if (error.code === 'ENOENT') return cloneSiteData(defaultSiteData)
      throw error
    }
  }

  async function writeAll(data) {
    await mkdir(dirname(resolved), { recursive: true })
    await writeFile(resolved, `${JSON.stringify(normalizeSiteData(data), null, 2)}\n`)
  }

  return {
    async getAll() {
      return readAll()
    },
    async update(patch = {}) {
      validateSoldOutCarsPatch(patch)
      validatePartnersPatch(patch)
      validateLuggageTransferPatch(patch)
      validateServiceSettingsPatch(patch)
      validateAfterHoursFeePatch(patch)
      const current = await readAll()
      const next = normalizeSiteData({ ...current, ...patch, settings: { ...current.settings, ...patch.settings } })
      await writeAll(next)
      return next
    },
  }
}

export function createSiteDataStore(env = process.env) {
  if (env.DB) return createD1SiteDataStore(env.DB)
  return createFileSiteDataStore(env.SITE_DATA_STORAGE_FILE)
}
