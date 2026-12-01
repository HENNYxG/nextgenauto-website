import { customerPolicyText } from '../src/lib/cancellationPolicy.js'
import { validateSoldOutCarsPatch } from '../src/lib/availability.js'
import { normalizePartners, validatePartnersPatch } from '../src/lib/referrals.js'
import { normalizeServiceSettings, validateServiceSettingsPatch } from '../src/lib/servicePricing.js'
import { isAfterHoursAddon, normalizeLuggageTransferAddon, resolveAfterHoursFee, validateAfterHoursFeePatch, validateLuggageTransferPatch } from '../src/lib/addonPricing.js'
import { cloneSiteData, defaultSiteData } from './siteDataDefaults.mjs'

const siteDataKeys = ['cars', 'addons', 'blocks', 'settings', 'templates', 'partners']

export function nowIso() {
  return new Date().toISOString()
}

export function normalizeSiteData(input = {}) {
  const data = cloneSiteData(defaultSiteData)
  if (Array.isArray(input.cars)) {
    data.cars = input.cars.map((car) => ({
      hourlyRate: 10,
      gracePeriodHours: 2,
      under25FeeEnabled: true,
      under25FeePerDay: 18,
      soldOut: false,
      ...car,
      soldOutRanges: Array.isArray(car?.soldOutRanges) ? car.soldOutRanges : [],
      dynamicPricing: Array.isArray(car?.dynamicPricing) ? car.dynamicPricing : [],
    }))
  }
  if (Array.isArray(input.addons)) {
    data.addons = input.addons.filter((addon) => !isAfterHoursAddon(addon)).map(normalizeLuggageTransferAddon)
  }
  if (Array.isArray(input.blocks)) data.blocks = input.blocks
  data.partners = normalizePartners(input.partners)
  if (input.settings && typeof input.settings === 'object') {
    data.settings = { ...data.settings, ...input.settings }
    data.settings.policies = customerPolicyText(data.settings.policies)
    // Keep the existing pickup number when upgrading settings saved before
    // pickup and reservations had separate contact fields.
    data.settings.pickupPhone = String(input.settings.pickupPhone || '').trim() || String(data.settings.phone).trim()
    const minimumRentalCharge = Number(data.settings.minimumRentalCharge)
    data.settings.minimumRentalCharge = Number.isFinite(minimumRentalCharge)
      ? Math.round(Math.max(0, minimumRentalCharge) * 100) / 100
      : defaultSiteData.settings.minimumRentalCharge
  }
  Object.assign(data.settings, normalizeServiceSettings(input.settings || {}))
  data.settings.afterHoursFee = resolveAfterHoursFee(input.settings, input.addons)
  if (input.templates && typeof input.templates === 'object') {
    data.templates = {
      English: { ...data.templates.English, ...(input.templates.English || {}) },
      Spanish: { ...data.templates.Spanish, ...(input.templates.Spanish || {}) },
      Dutch: { ...data.templates.Dutch, ...(input.templates.Dutch || {}) },
    }
  }
  return data
}

function publicSiteData(data) {
  return {
    cars: data.cars.filter((car) => car.status === 'active'),
    addons: data.addons,
    blocks: data.blocks.map(({ id, carId, startDate, endDate }) => ({ id, carId, startDate, endDate })),
    settings: data.settings,
  }
}

export function sanitizeSiteData(data, { admin = false } = {}) {
  const normalized = normalizeSiteData(data)
  return admin ? normalized : publicSiteData(normalized)
}

export function createD1SiteDataStore(db) {
  if (!db) {
    throw Object.assign(new Error('D1 binding DB is not configured.'), { statusCode: 503 })
  }

  return {
    async getAll() {
      const { results = [] } = await db.prepare('SELECT key, value FROM site_data').all()
      const data = {}
      for (const row of results) {
        if (!siteDataKeys.includes(row.key)) continue
        try {
          data[row.key] = JSON.parse(row.value)
        } catch {
          data[row.key] = defaultSiteData[row.key]
        }
      }
      return normalizeSiteData(data)
    },
    async update(patch = {}) {
      validateSoldOutCarsPatch(patch)
      validatePartnersPatch(patch)
      validateLuggageTransferPatch(patch)
      validateServiceSettingsPatch(patch)
      validateAfterHoursFeePatch(patch)
      const current = await this.getAll()
      const next = normalizeSiteData({ ...current, ...patch, settings: { ...current.settings, ...patch.settings } })
      const updatedAt = nowIso()
      const statements = siteDataKeys.map((key) => (
        db.prepare('INSERT INTO site_data (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
          .bind(key, JSON.stringify(next[key]), updatedAt)
      ))
      await db.batch(statements)
      return next
    },
  }
}
