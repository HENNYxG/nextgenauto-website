import assert from 'node:assert/strict'
import test from 'node:test'
import { translatePublicMutations } from '../src/lib/i18n.js'

function text(nodeValue) {
  return { nodeType: 3, nodeValue, contains(node) { return node === this } }
}
function element(...childNodes) {
  return {
    nodeType: 1, childNodes, scans: 0,
    hasAttribute: () => false,
    contains(node) { return this === node || this.childNodes.some((child) => child.contains(node)) },
    querySelectorAll() {
      this.scans++
      return this.childNodes.filter((child) => child.nodeType === 1)
        .flatMap((child) => [child, ...child.querySelectorAll('*')])
    },
  }
}

test('translation processes overlapping added subtrees once and skips detached nodes', () => {
  const label = text('Continue')
  const button = element(label)
  const form = element(button)
  const root = element(form)
  const detached = element(text('Search cars'))
  translatePublicMutations(root, [
    { type: 'childList', target: root, addedNodes: [form, detached] },
    { type: 'childList', target: form, addedNodes: [button] },
    { type: 'characterData', target: label },
    { type: 'characterData', target: label },
  ], 'es')
  assert.equal(label.nodeValue, 'Continuar')
  assert.equal(root.scans, 0)
  assert.equal(form.scans, 1)
  assert.equal(button.scans, 1)
  assert.equal(detached.scans, 0)
})

test('changing a text node does not rescan its parent or siblings', () => {
  const changed = text('Continue')
  const untouched = text('Search cars')
  const root = element(element(changed), element(untouched))
  translatePublicMutations(root, [{ type: 'characterData', target: changed }], 'nl')
  assert.equal(changed.nodeValue, 'Doorgaan')
  assert.equal(untouched.nodeValue, 'Search cars')
  assert.equal(root.scans, 0)
  assert.ok(root.childNodes.every((child) => child.scans === 0))
})

test('removal-only commits do not scan a remaining page or translate it again', () => {
  const root = element(text('Continue'))
  translatePublicMutations(root, [{ type: 'childList', target: root, addedNodes: [] }], 'es')
  assert.equal(root.scans, 0)
  assert.equal(root.childNodes[0].nodeValue, 'Continue')
})
