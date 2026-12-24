import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('the Send button sits in the popup footer, outside the part that scrolls', async () => {
  const main = await read('src/main.jsx')
  const popup = main.slice(main.indexOf('title="Review booking"'), main.indexOf('<div className="booking-review-modal'))
  assert.match(popup, /footer=\{[\s\S]*booking-review-complete[\s\S]*onClick=\{confirmBooking\}/)
  const modal = await read('src/Modal.jsx')
  assert.match(modal, /className="modal-body">\{children\}<\/div>\s*<div className="modal-footer">\{footer\}/)
})
