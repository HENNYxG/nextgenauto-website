// Safari and other browsers refuse all access to storage when the visitor
// blocks cookies or site data: even reading window.localStorage throws, and an
// uncaught error there takes down the whole page. These helpers never throw.
// What can't be saved is kept in memory, so it still counts for this visit.
const memory = { localStorage: new Map(), sessionStorage: new Map() }

function read(storageName, key) {
  if (memory[storageName].has(key)) return memory[storageName].get(key)
  try {
    return globalThis[storageName]?.getItem(key) ?? null
  } catch {
    return null
  }
}

function write(storageName, key, value) {
  try {
    globalThis[storageName].setItem(key, value)
    memory[storageName].delete(key)
  } catch {
    memory[storageName].set(key, String(value))
  }
}

export const readSaved = (key) => read('localStorage', key)
export const saveInBrowser = (key, value) => write('localStorage', key, value)
export const readSavedForTab = (key) => read('sessionStorage', key)
export const saveInTab = (key, value) => write('sessionStorage', key, value)
