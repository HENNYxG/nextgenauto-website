import assert from 'node:assert/strict'
import test from 'node:test'

import { getSeoHead } from '../src/seo.js'

test('localized fleet products identify the rental brand truthfully', () => {
  for (const path of ['/cars', '/es/cars', '/nl/cars']) {
    const schema = getSeoHead(path).jsonLd
    const fleet = schema['@graph'].find((item) => item['@type'] === 'ItemList')

    assert.ok(fleet)
    for (const listItem of fleet.itemListElement) {
      assert.deepEqual(listItem.item.brand, {
        '@type': 'Brand',
        name: 'Next Gen Auto',
      })
    }
  }
})
