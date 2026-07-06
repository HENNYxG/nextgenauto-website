const encoder = new TextEncoder()
const adminCookieName = 'nga_admin'
const sessionMaxAgeSeconds = 60 * 60 * 12
const passwordHashKey = 'admin_password_hash'
const passwordHashIterations = 210000
const passwordHashAlgorithm = 'PBKDF2-SHA256'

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

function parseCookies(header = '') {
  return Object.fromEntries(
    header
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf('=')
        if (index === -1) return [part, '']
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))]
      }),
  )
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
  if (!db) {
    throw Object.assign(new Error('D1 binding DB is not configured.'), { statusCode: 503 })
  }

  async function ensureTable() {
    await db.prepare('CREATE TABLE IF NOT EXISTS admin_auth (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)').run()
  }

  return {
    async getPasswordHash() {
      await ensureTable()
      const row = await db.prepare('SELECT value FROM admin_auth WHERE key = ? LIMIT 1').bind(passwordHashKey).first()
      return row?.value || null
    },
    async setPasswordHash(hash) {
      await ensureTable()
      const updatedAt = new Date().toISOString()
      await db.prepare('INSERT INTO admin_auth (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
        .bind(passwordHashKey, hash, updatedAt)
        .run()
    },
  }
}

function randomBytes(length) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

async function derivePasswordHash(password, salt, iterations = passwordHashIterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  )
  return new Uint8Array(bits)
}

export async function hashAdminPassword(password) {
  const salt = randomBytes(16)
  const hash = await derivePasswordHash(password, salt)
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
  if (algorithm !== passwordHashAlgorithm || !Number.isInteger(iterations) || iterations < 100000 || !saltText || !hashText) return false
  const expected = base64UrlDecodeBytes(hashText)
  const actual = await derivePasswordHash(password, base64UrlDecodeBytes(saltText), iterations)
  return timingSafeEqual(base64UrlEncodeBytes(actual), base64UrlEncodeBytes(expected))
}

async function verifyConfiguredPassword(password, env, authStore) {
  const storedHash = authStore ? await authStore.getPasswordHash() : null
  if (storedHash) return verifyPasswordHash(password, storedHash)
  if (!env.ADMIN_PASSWORD) return false
  return timingSafeEqual(password, env.ADMIN_PASSWORD)
}

export async function createAdminToken(email, env, now = Date.now()) {
  const secret = getSessionSecret(env)
  if (!secret) throw Object.assign(new Error('Admin session secret is not configured.'), { statusCode: 503 })
  const payload = base64UrlEncodeText(JSON.stringify({
    email,
    exp: now + sessionMaxAgeSeconds * 1000,
  }))
  return `${payload}.${await sign(payload, secret)}`
}

export async function verifyAdminToken(token, env, now = Date.now()) {
  const secret = getSessionSecret(env)
  if (!token || !secret || !token.includes('.')) return null
  const [payload, signature] = token.split('.', 2)
  if (!timingSafeEqual(signature, await sign(payload, secret))) return null
  try {
    const session = JSON.parse(base64UrlDecodeText(payload))
    if (!session?.email || !session?.exp || session.exp < now) return null
    return { email: session.email }
  } catch {
    return null
  }
}

export async function authenticateAdminCredentials(credentials, env, authStore) {
  assertAdminBaseConfigured(env)
  const email = String(credentials?.email || '').trim().toLowerCase()
  const expectedEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase()
  const password = String(credentials?.password || '')
  if (!timingSafeEqual(email, expectedEmail) || !(await verifyConfiguredPassword(password, env, authStore))) {
    throw Object.assign(new Error('Invalid credentials.'), { statusCode: 401 })
  }
  return { email: env.ADMIN_EMAIL }
}

export async function changeAdminPassword({ currentPassword, newPassword } = {}, env, authStore) {
  assertAdminBaseConfigured(env)
  if (!authStore) throw Object.assign(new Error('Admin password storage is not configured.'), { statusCode: 503 })
  const current = String(currentPassword || '')
  const next = String(newPassword || '')
  if (!current || !next) throw Object.assign(new Error('Current password and new password are required.'), { statusCode: 400 })
  if (next.length < 12) throw Object.assign(new Error('New password must be at least 12 characters.'), { statusCode: 400 })
  if (current === next) throw Object.assign(new Error('New password must be different from the current password.'), { statusCode: 400 })
  if (!(await verifyConfiguredPassword(current, env, authStore))) {
    throw Object.assign(new Error('Current password is incorrect.'), { statusCode: 401 })
  }
  await authStore.setPasswordHash(await hashAdminPassword(next))
  return { email: env.ADMIN_EMAIL }
}

export async function getAdminSession(request, env) {
  const authorization = request.headers.get('authorization') || ''
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]
  if (env.ADMIN_API_TOKEN && bearer && timingSafeEqual(bearer, env.ADMIN_API_TOKEN)) {
    return { email: env.ADMIN_EMAIL || 'api-token' }
  }

  const cookies = parseCookies(request.headers.get('cookie') || '')
  return verifyAdminToken(cookies[adminCookieName], env)
}

export async function requireAdminSession(request, env) {
  const session = await getAdminSession(request, env)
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
