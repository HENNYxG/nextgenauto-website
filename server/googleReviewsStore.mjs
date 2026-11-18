import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

export function createFileGoogleReviewsStore(file = process.env.GOOGLE_REVIEWS_STORAGE_FILE || 'data/google-reviews.json') {
  const path = resolve(file)
  return {
    async get() {
      try { return JSON.parse(await readFile(path, 'utf8')) }
      catch (error) { if (error.code === 'ENOENT' || error instanceof SyntaxError) return null; throw error }
    },
    async put(summary) {
      await mkdir(dirname(path), { recursive: true })
      const temporary = `${path}.${crypto.randomUUID()}.tmp`
      await writeFile(temporary, JSON.stringify(summary) + '\n')
      await rename(temporary, path)
    },
  }
}
