import { pbkdf2 } from '@noble/hashes/pbkdf2.js'
import { sha256 } from '@noble/hashes/sha2.js'

const encoder = new TextEncoder()
const adminCookieName = 'nga_admin'
const daySeconds = 24 * 60 * 60
const sessionMaxAgeSeconds = 365 * daySeconds
const sessionRefreshAfterSeconds = daySeconds
const passwordHashKey = 'admin_password_hash'
// Cloudflare Workers limits native PBKDF2 to 100,000 iterations.
const passwordHashIterations = 100000
const passwordHashAlgorithm = 'PBKDF2-SHA512'
const legacyPasswordHashAlgorithm = 'PBKDF2-SHA256'
const legacyPasswordHashIterations = 210000

function base64UrlEncodeBytes(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const base64 = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64')
  return base64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function base64UrlEncodeText(value) {
  return base64UrlEncodeBytes(encoder.encode(value))
}

function base64UrlDecodeText(value) {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  if (typeof atob === 'function') {
    const binary = atob(padded)
    return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)))
  }
  return Buffer.from(padded, 'base64').toString('utf8')
}

function timingSafeEqual(a, b) {
  const left = encoder.encode(String(a || ''))
  const right = encoder.encode(String(b || ''))
  let diff = left.length ^ right.length
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    diff |= (left[index] || 0) ^ (right[index] || 0)
  }
  return diff === 0
}

function base64UrlDecodeBytes(value) {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  if (typeof atob === 'function') {
    const binary = atob(padded)
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  }
  return new Uint8Array(Buffer.from(padded, 'base64'))
}

function readAdminCookie(request) {
  const prefix = `${adminCookieName}=`
  const cookies = request.headers.get('cookie') || ''
  const cookie = cookies.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))
  return cookie?.slice(prefix.length) || ''
}

async function sign(payload, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  return base64UrlEncodeBytes(new Uint8Array(signature))
}

function getSessionSecret(env) {
  return env.ADMIN_SESSION_SECRET || env.ADMIN_API_TOKEN || ''
}

export function isAdminAuthConfigured(env) {
  return Boolean(env.ADMIN_EMAIL && getSessionSecret(env))
}

function assertAdminBaseConfigured(env) {
  if (!env.ADMIN_EMAIL || !getSessionSecret(env)) {
    throw Object.assign(new Error('Admin authentication is not configured.'), { statusCode: 503 })
  }
}

export function createD1AdminAuthStore(db) {
  function prepare(sql) {
    if (!db) {
      throw Object.assign(new Error('D1 binding DB is not configured.'), { statusCode: 503 })
    }
    return db.prepare(sql)
  }

  return {
    async getPasswordHash() {
      try {
        const row = await prepare('SELECT value FROM admin_auth WHERE key = ? LIMIT 1').bind(passwordHashKey).first()
        return row?.value || null
      } catch (error) {
        if (/no such table: (?:main\.)?admin_auth\b/i.test(error.message)) return null
        throw error
      }
    },
    async setPasswordHash(hash, previousHash) {
      await prepare('CREATE TABLE IF NOT EXISTS admin_auth (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)').run()
      const updatedAt = new Date().toISOString()
      const result = await prepare(`
        INSERT INTO admin_auth (key, value, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        WHERE admin_auth.value = ?
      `)
        .bind(passwordHashKey, hash, updatedAt, previousHash)
        .run()
      return result.meta.changes === 1
    },
  }
}

function randomBytes(length) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

async function derivePasswordHash(password, salt, iterations, hash) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  try {
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash, salt, iterations }, key, 256)
    return new Uint8Array(bits)
  } catch (error) {
    if (error.name !== 'NotSupportedError' || hash !== 'SHA-256' || iterations !== legacyPasswordHashIterations) throw error
    // Existing hashes may have been saved by a runtime with a higher PBKDF2 limit.
    return pbkdf2(sha256, encoder.encode(password), salt, { c: iterations, dkLen: 32 })
  }
}

export async function hashAdminPassword(password) {
  const salt = randomBytes(16)
  const hash = await derivePasswordHash(password, salt, passwordHashIterations, 'SHA-512')
  return [
    passwordHashAlgorithm,
    String(passwordHashIterations),
    base64UrlEncodeBytes(salt),
    base64UrlEncodeBytes(hash),
  ].join('$')
}

async function verifyPasswordHash(password, encodedHash) {
  const [algorithm, iterationsText, saltText, hashText] = String(encodedHash || '').split('$')
  const iterations = Number(iterationsText)
  const currentHash = algorithm === passwordHashAlgorithm && iterations === passwordHashIterations
  const legacyHash = algorithm === legacyPasswordHashAlgorithm && iterations === legacyPasswordHashIterations
  if ((!currentHash && !legacyHash) || !saltText || !hashText) return false
  const actual = await derivePasswordHash(password, base64UrlDecodeBytes(saltText), iterations, currentHash ? 'SHA-512' : 'SHA-256')
  return timingSafeEqual(base64UrlEncodeBytes(actual), hashText)
}

async function verifyConfiguredPassword(password, env, storedHash) {
  if (storedHash) return verifyPasswordHash(password, storedHash)
  if (!env.ADMIN_PASSWORD) return false
  return timingSafeEqual(password, env.ADMIN_PASSWORD)
}

function getSessionSigningKey(env, passwordHash) {
  const secret = getSessionSecret(env)
  if (!secret || !passwordHash) return secret
  return `${secret}\0${passwordHash}`
}

export async function createAdminToken(email, env, now = Date.now(), passwordHash = null) {
  const signingKey = getSessionSigningKey(env, passwordHash)
  if (!signingKey) throw Object.assign(new Error('Admin session secret is not configured.'), { statusCode: 503 })
  const payload = base64UrlEncodeText(JSON.stringify({
    email,
    exp: now + sessionMaxAgeSeconds * 1000,
  }))
  return `${payload}.${await sign(payload, signingKey)}`
}

async function readAdminToken(token, env, now, passwordHash) {
  const signingKey = getSessionSigningKey(env, passwordHash)
  if (!signingKey || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token || '')) return null
  const [payload, signature] = token.split('.', 2)
  if (!timingSafeEqual(signature, await sign(payload, signingKey))) return null
  try {
    const session = JSON.parse(base64UrlDecodeText(payload))
    if (!session?.email || !Number.isFinite(session.exp) || session.exp <= now) return null
    return session
  } catch {
    return null
  }
}

export async function verifyAdminToken(token, env, now = Date.now(), passwordHash = null) {
  const session = await readAdminToken(token, env, now, passwordHash)
  return session ? { email: session.email } : null
}

export async function authenticateAdminCredentials(credentials, env, authStore) {
  assertAdminBaseConfigured(env)
  const email = String(credentials?.email || '').trim().toLowerCase()
  const expectedEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase()
  const password = String(credentials?.password || '')
  if (!timingSafeEqual(email, expectedEmail)) {
    throw Object.assign(new Error('Invalid credentials.'), { statusCode: 401 })
  }
  const passwordHash = authStore ? await authStore.getPasswordHash() : null
  if (!(await verifyConfiguredPassword(password, env, passwordHash))) {
    throw Object.assign(new Error('Invalid credentials.'), { statusCode: 401 })
  }
  const session = { email: env.ADMIN_EMAIL }
  const token = await createAdminToken(session.email, env, Date.now(), passwordHash)
  return { session, token }
}

export async function changeAdminPassword({ currentPassword, newPassword } = {}, env, authStore) {
  assertAdminBaseConfigured(env)
  if (!authStore) throw Object.assign(new Error('Admin password storage is not configured.'), { statusCode: 503 })
  const current = String(currentPassword || '')
  const next = String(newPassword || '')
  if (!current || !next) throw Object.assign(new Error('Current password and new password are required.'), { statusCode: 400 })
  if (next.length < 12) throw Object.assign(new Error('New password must be at least 12 characters.'), { statusCode: 400 })
  if (current === next) throw Object.assign(new Error('New password must be different from the current password.'), { statusCode: 400 })
  const currentHash = await authStore.getPasswordHash()
  if (!(await verifyConfiguredPassword(current, env, currentHash))) {
    throw Object.assign(new Error('Current password is incorrect.'), { statusCode: 401 })
  }
  const newHash = await hashAdminPassword(next)
  const token = await createAdminToken(env.ADMIN_EMAIL, env, Date.now(), newHash)
  if (!(await authStore.setPasswordHash(newHash, currentHash))) {
    throw Object.assign(new Error('The password was updated in another request. Try again with the current password.'), { statusCode: 409 })
  }
  return token
}

async function readAdminSession(request, env, authStore, now = Date.now()) {
  const authorization = request.headers.get('authorization') || ''
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]
  if (env.ADMIN_API_TOKEN && bearer && timingSafeEqual(bearer, env.ADMIN_API_TOKEN)) {
    return { session: { email: env.ADMIN_EMAIL || 'api-token' } }
  }

  const token = readAdminCookie(request)
  if (!token) return { session: null }
  const passwordHash = authStore ? await authStore.getPasswordHash() : null
  const tokenData = await readAdminToken(token, env, now, passwordHash)
  if (!tokenData) return { session: null }
  return { session: { email: tokenData.email }, expiresAt: tokenData.exp, passwordHash }
}

export async function getAdminSession(request, env, authStore) {
  const { session } = await readAdminSession(request, env, authStore)
  return session
}

export async function refreshAdminSession(request, env, authStore, now = Date.now()) {
  const { session, expiresAt, passwordHash } = await readAdminSession(request, env, authStore, now)
  const renewBefore = now + (sessionMaxAgeSeconds - sessionRefreshAfterSeconds) * 1000
  const token = expiresAt && expiresAt <= renewBefore
    ? await createAdminToken(session.email, env, now, passwordHash)
    : null
  return { session, token }
}

export async function requireAdminSession(request, env, authStore) {
  const session = await getAdminSession(request, env, authStore)
  if (!session) throw Object.assign(new Error('Admin login required.'), { statusCode: 401 })
  return session
}

export function createAdminCookie(token, request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${adminCookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${sessionMaxAgeSeconds}${secure}`
}

export function clearAdminCookie(request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${adminCookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`
}
