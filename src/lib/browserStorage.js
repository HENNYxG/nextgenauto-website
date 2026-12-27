// Safari with "Block All Cookies", and some strict privacy settings, throw
// "The operation is insecure" as soon as localStorage or sessionStorage is
// touched. An unguarded read while a page renders takes the whole site down,
// so the public site reads and writes through here. What the browser refuses to
// keep is remembered in memory until the page is reloaded.
function safeStorage(area) {
  const memory = new Map()
  return {
    getItem(key) {
      if (memory.has(key)) return memory.get(key)
      try {
        return globalThis[area]?.getItem(key) ?? null
      } catch {
        return null
      }
    },
    setItem(key, value) {
      try {
        globalThis[area].setItem(key, String(value))
        memory.delete(key)
      } catch {
        memory.set(key, String(value))
      }
    },
  }
}

export const safeLocalStorage = safeStorage('localStorage')
export const safeSessionStorage = safeStorage('sessionStorage')
