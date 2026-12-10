// Staff devices are left out of analytics and ad tracking, so the team testing
// the booking flow doesn't inflate visitor, booking or ad numbers.
// Open any public page with ?staff=on once on a device to mark it, and
// ?staff=off to undo. The index.html GTM bootstrap reads the same key.
export const staffDeviceStorageKey = 'nga.staffDevice'

export function applyStaffDeviceParam(search = globalThis.location?.search || '') {
  const value = new URLSearchParams(search || '').get('staff')?.toLowerCase()
  try {
    if (value === 'on') globalThis.localStorage?.setItem(staffDeviceStorageKey, '1')
    if (value === 'off') globalThis.localStorage?.removeItem(staffDeviceStorageKey)
  } catch {
    // Storage can be unavailable in private modes; the device then stays counted.
  }
}

export function isStaffDevice() {
  applyStaffDeviceParam()
  try {
    return globalThis.localStorage?.getItem(staffDeviceStorageKey) === '1'
  } catch {
    return false
  }
}
