CREATE TABLE IF NOT EXISTS booking_push_devices (
  endpoint TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  subscription TEXT NOT NULL
);
