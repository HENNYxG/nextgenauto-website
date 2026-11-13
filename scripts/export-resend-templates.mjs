import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { listHostedTemplateDefinitions } from '../server/emailTemplates.mjs'

// Offline export only. This script never sends email or calls Resend.
const directory = resolve(process.argv[2] || 'work/resend-migration/templates')
await mkdir(directory, { recursive: true })
const definitions = listHostedTemplateDefinitions()
for (const definition of definitions) {
  await writeFile(resolve(directory, `${definition.alias}.html`), definition.html)
  await writeFile(resolve(directory, `${definition.alias}.json`), `${JSON.stringify(definition, null, 2)}\n`)
}
console.log(`Exported ${definitions.length} template definitions to ${directory}; no email sent.`)
