import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

function clone(value) {
  return structuredClone(value)
}

function byNewest(a, b) {
  return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
}

export function createFileBookingStore(filePath = process.env.BOOKING_STORAGE_FILE || 'data/bookings.json') {
  const resolved = resolve(process.cwd(), filePath)

  async function readAll() {
    try {
      const raw = await readFile(resolved, 'utf8')
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
  }

  async function writeAll(bookings) {
    await mkdir(dirname(resolved), { recursive: true })
    await writeFile(resolved, `${JSON.stringify(bookings, null, 2)}\n`)
  }

  return {
    async list() {
      return (await readAll()).sort(byNewest).map(clone)
    },
    async get(id) {
      const booking = (await readAll()).find((item) => item.id === id)
      return booking ? clone(booking) : null
    },
    async create(booking) {
      const bookings = await readAll()
      if (bookings.some((item) => item.id === booking.id)) {
        throw Object.assign(new Error('A booking with this id already exists.'), { statusCode: 409 })
      }
      bookings.unshift(clone(booking))
      await writeAll(bookings)
      return clone(booking)
    },
    async update(id, patch) {
      const bookings = await readAll()
      const index = bookings.findIndex((item) => item.id === id)
      if (index === -1) return null
      const updated = { ...bookings[index], ...clone(patch) }
      bookings[index] = updated
      await writeAll(bookings)
      return clone(updated)
    },
    async delete(id) {
      const bookings = await readAll()
      const index = bookings.findIndex((item) => item.id === id)
      if (index === -1) return null
      const [deleted] = bookings.splice(index, 1)
      await writeAll(bookings)
      return clone(deleted)
    },
  }
}

function createMissingProductionStore() {
  async function fail() {
    throw Object.assign(
      new Error('Booking storage is not configured. Deploy the Cloudflare Worker with the DB binding, or use BOOKING_STORAGE_FILE for local development.'),
      { statusCode: 503 },
    )
  }
  return {
    list: fail,
    get: fail,
    create: fail,
    update: fail,
    delete: fail,
  }
}

export function createBookingStore(env = process.env) {
  if (env.VERCEL) return createMissingProductionStore()
  return createFileBookingStore(env.BOOKING_STORAGE_FILE)
}
