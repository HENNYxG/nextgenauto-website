import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// A missing "}" silently switches off every style after it.
test('site-custom.css has balanced braces', () => {
  const css = readFileSync(new URL('../public/assets/site-custom.css', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''))
  let depth = 0
  css.split('\n').forEach((line, index) => {
    for (const char of line) {
      if (char === '{') depth += 1
      if (char === '}') depth -= 1
      assert.ok(depth >= 0, `extra } on line ${index + 1}`)
    }
  })
  assert.equal(depth, 0, 'a { is never closed')
})
