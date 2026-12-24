import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

// A lost "}" makes browsers read every later rule as nested in the open one,
// so those styles silently stop working (happened to the backup crash screen).
test('site-custom.css closes every rule', async () => {
  const css = (await readFile(new URL('../public/assets/site-custom.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '')
  let depth = 0
  for (const [index, line] of css.split('\n').entries()) {
    if (/^\.[\w-]/.test(line)) assert.equal(depth, 0, `unclosed rule before "${line}" (line ${index + 1} without comments)`)
    depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length
  }
  assert.equal(depth, 0)
})
