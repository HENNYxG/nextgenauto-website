import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const pendingWrites = new Map()

export function createFileAdminAuthStore(filePath = process.env.ADMIN_AUTH_STORAGE_FILE || 'data/admin-auth.json') {
  const resolved = resolve(process.cwd(), filePath)

  async function readState() {
    try {
      return JSON.parse(await readFile(resolved, 'utf8'))
    } catch (error) {
      if (error.code === 'ENOENT') return {}
      throw error
    }
  }

  async function writeState(state) {
    await mkdir(dirname(resolved), { recursive: true })
    const temporaryPath = `${resolved}.${randomUUID()}.tmp`
    try {
      await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
      await rename(temporaryPath, resolved)
    } catch (error) {
      await unlink(temporaryPath).catch(() => {})
      throw error
    }
  }

  return {
    async getPasswordHash() {
      const state = await readState()
      return state.passwordHash || null
    },
    async setPasswordHash(passwordHash, previousHash) {
      const precedingWrite = pendingWrites.get(resolved) || Promise.resolve()
      const write = precedingWrite.catch(() => {}).then(async () => {
        const state = await readState()
        if ((state.passwordHash || null) !== previousHash) return false
        await writeState({ ...state, passwordHash, updatedAt: new Date().toISOString() })
        return true
      })
      pendingWrites.set(resolved, write)
      try {
        return await write
      } finally {
        if (pendingWrites.get(resolved) === write) pendingWrites.delete(resolved)
      }
    },
  }
}
