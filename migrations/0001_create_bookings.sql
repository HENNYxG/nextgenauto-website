CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  reservation_number TEXT NOT NULL,
  car_id TEXT NOT NULL,
  pickup_date TEXT NOT NULL,
  pickup_time TEXT,
  return_date TEXT NOT NULL,
  return_time TEXT,
  pickup_location TEXT,
  return_location TEXT,
  customer_first_name TEXT,
  customer_last_name TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_whatsapp TEXT,
  customer_phone TEXT,
  driver_age INTEGER,
  subtotal_price REAL,
  estimated_tax REAL,
  total_price REAL,
  status TEXT NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  rejection_category TEXT,
  email_state TEXT,
  raw_payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bookings_status_created_at ON bookings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_pickup_return ON bookings (pickup_date, return_date);
CREATE INDEX IF NOT EXISTS idx_bookings_car_dates ON bookings (car_id, pickup_date, return_date);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_email ON bookings (customer_email);

CREATE TABLE IF NOT EXISTS site_data (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
