import { bookingToRow, rowToBooking } from './bookingRows.mjs'

function clone(value) {
  return structuredClone(value)
}

function serializeRow(row) {
  return {
    ...row,
    raw_payload: JSON.stringify(row.raw_payload || {}),
  }
}

function bindRow(row) {
  return [
    row.id,
    row.reservation_number,
    row.car_id,
    row.pickup_date,
    row.pickup_time,
    row.return_date,
    row.return_time,
    row.pickup_location,
    row.return_location,
    row.customer_first_name,
    row.customer_last_name,
    row.customer_name,
    row.customer_email,
    row.customer_whatsapp,
    row.customer_phone,
    row.driver_age,
    row.subtotal_price,
    row.estimated_tax,
    row.total_price,
    row.status,
    row.rejection_reason,
    row.rejection_category,
    JSON.stringify(row.email_state || {}),
    row.raw_payload,
    row.created_at,
    row.updated_at,
  ]
}

const insertSql = `
  INSERT INTO bookings (
    id, reservation_number, car_id, pickup_date, pickup_time, return_date, return_time,
    pickup_location, return_location, customer_first_name, customer_last_name, customer_name,
    customer_email, customer_whatsapp, customer_phone, driver_age, subtotal_price, estimated_tax,
    total_price, status, rejection_reason, rejection_category, email_state, raw_payload, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`

const updateSql = `
  UPDATE bookings SET
    reservation_number = ?, car_id = ?, pickup_date = ?, pickup_time = ?, return_date = ?,
    return_time = ?, pickup_location = ?, return_location = ?, customer_first_name = ?,
    customer_last_name = ?, customer_name = ?, customer_email = ?, customer_whatsapp = ?,
    customer_phone = ?, driver_age = ?, subtotal_price = ?, estimated_tax = ?, total_price = ?,
    status = ?, rejection_reason = ?, rejection_category = ?, email_state = ?, raw_payload = ?, updated_at = ?
  WHERE id = ?
`

export function createD1BookingStore(db) {
  if (!db) {
    throw Object.assign(new Error('D1 binding DB is not configured.'), { statusCode: 503 })
  }

  return {
    async list() {
      const { results = [] } = await db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all()
      return results.map(rowToBooking)
    },
    async get(id) {
      const row = await db.prepare('SELECT * FROM bookings WHERE id = ? LIMIT 1').bind(id).first()
      return row ? rowToBooking(row) : null
    },
    async create(booking) {
      const row = serializeRow(bookingToRow(booking))
      try {
        await db.prepare(insertSql).bind(...bindRow(row)).run()
      } catch (error) {
        if (String(error?.message || '').includes('UNIQUE')) {
          throw Object.assign(new Error('A booking with this id already exists.'), { statusCode: 409 })
        }
        throw error
      }
      return rowToBooking(row)
    },
    async update(id, patch) {
      const current = await this.get(id)
      if (!current) return null
      const next = { ...current, ...clone(patch) }
      const row = serializeRow(bookingToRow(next))
      await db.prepare(updateSql).bind(
        row.reservation_number,
        row.car_id,
        row.pickup_date,
        row.pickup_time,
        row.return_date,
        row.return_time,
        row.pickup_location,
        row.return_location,
        row.customer_first_name,
        row.customer_last_name,
        row.customer_name,
        row.customer_email,
        row.customer_whatsapp,
        row.customer_phone,
        row.driver_age,
        row.subtotal_price,
        row.estimated_tax,
        row.total_price,
        row.status,
        row.rejection_reason,
        row.rejection_category,
        JSON.stringify(row.email_state || {}),
        row.raw_payload,
        row.updated_at,
        id,
      ).run()
      return rowToBooking(row)
    },
    async delete(id) {
      const current = await this.get(id)
      if (!current) return null
      await db.prepare('DELETE FROM bookings WHERE id = ?').bind(id).run()
      return current
    },
  }
}
