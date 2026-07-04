import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { cloneSiteData, defaultSiteData } from './siteDataDefaults.mjs'

const siteDataKeys = ['cars', 'addons', 'blocks', 'settings']

function nowIso() {
  return new Date().toISOString()
}

function normalizeSiteData(input = {}) {
  const data = cloneSiteData(defaultSiteData)
  if (Array.isArray(input.cars)) data.cars = input.cars
  if (Array.isArray(input.addons)) data.addons = input.addons
  if (Array.isArray(input.blocks)) data.blocks = input.blocks
  if (input.settings && typeof input.settings === 'object') data.settings = { ...data.settings, ...input.settings }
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
      const current = await readAll()
      const next = normalizeSiteData({ ...current, ...patch })
      await writeAll(next)
      return next
    },
  }
}

export function createD1SiteDataStore(db) {
  if (!db) {
    throw Object.assign(new Error('D1 binding DB is not configured.'), { statusCode: 503 })
  }

  return {
    async getAll() {
      const { results = [] } = await db.prepare('SELECT key, value FROM site_data').all()
      const data = cloneSiteData(defaultSiteData)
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
      const current = await this.getAll()
      const next = normalizeSiteData({ ...current, ...patch })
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

export function createSiteDataStore(env = process.env) {
  if (env.DB) return createD1SiteDataStore(env.DB)
  return createFileSiteDataStore(env.SITE_DATA_STORAGE_FILE)
}
