import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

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
    await writeFile(resolved, `${JSON.stringify(state, null, 2)}\n`)
  }

  return {
    async getPasswordHash() {
      const state = await readState()
      return state.passwordHash || null
    },
    async setPasswordHash(passwordHash) {
      await writeState({ ...(await readState()), passwordHash, updatedAt: new Date().toISOString() })
    },
  }
}
