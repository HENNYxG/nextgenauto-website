function clone(value) {
  return structuredClone(value)
}

function parseRawPayload(value) {
  if (!value) return {}
  if (typeof value === 'object') return value
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function bookingToRow(booking) {
  return {
    id: booking.id,
    reservation_number: booking.id,
    car_id: booking.carId,
    pickup_date: booking.pickupDate,
    pickup_time: booking.pickupTime || null,
    return_date: booking.returnDate,
    return_time: booking.returnTime || null,
    pickup_location: booking.pickupLocation,
    return_location: booking.returnLocation || null,
    customer_first_name: booking.customerFirstName || null,
    customer_last_name: booking.customerLastName || null,
    customer_name: booking.customerName,
    customer_email: booking.customerEmail,
    customer_whatsapp: booking.customerWhatsapp || null,
    customer_phone: booking.customerPhone || null,
    driver_age: booking.driverAge ? Number(booking.driverAge) : null,
    subtotal_price: booking.subtotalPrice ?? null,
    estimated_tax: booking.estimatedTax ?? null,
    total_price: booking.totalPrice ?? null,
    status: booking.status,
    rejection_reason: booking.rejectionReason || null,
    rejection_category: booking.rejectionCategory || null,
    email_state: booking.emailState || null,
    raw_payload: clone(booking),
    created_at: booking.createdAt,
    updated_at: booking.updatedAt || booking.createdAt,
  }
}

export function rowToBooking(row) {
  const raw = parseRawPayload(row.raw_payload)
  const emailState = parseRawPayload(row.email_state)
  return {
    ...raw,
    id: row.id,
    status: row.status || raw.status,
    carId: row.car_id || raw.carId,
    pickupDate: row.pickup_date || raw.pickupDate,
    pickupTime: row.pickup_time || raw.pickupTime,
    returnDate: row.return_date || raw.returnDate,
    returnTime: row.return_time || raw.returnTime,
    pickupLocation: row.pickup_location || raw.pickupLocation,
    returnLocation: row.return_location || raw.returnLocation,
    customerFirstName: row.customer_first_name || raw.customerFirstName,
    customerLastName: row.customer_last_name || raw.customerLastName,
    customerName: row.customer_name || raw.customerName,
    customerEmail: row.customer_email || raw.customerEmail,
    customerWhatsapp: row.customer_whatsapp || raw.customerWhatsapp,
    customerPhone: row.customer_phone || raw.customerPhone,
    driverAge: row.driver_age ?? raw.driverAge,
    subtotalPrice: row.subtotal_price ?? raw.subtotalPrice,
    estimatedTax: row.estimated_tax ?? raw.estimatedTax,
    totalPrice: row.total_price ?? raw.totalPrice,
    rejectionReason: row.rejection_reason || raw.rejectionReason,
    rejectionCategory: row.rejection_category || raw.rejectionCategory,
    emailState: Object.keys(emailState).length > 0 ? emailState : raw.emailState,
    createdAt: row.created_at || raw.createdAt,
    updatedAt: row.updated_at || raw.updatedAt,
  }
}
