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
        name: 'Next Gen Car Rental Aruba',
      })
    }
  }
})

test('localized vehicle landing pages use a Google-compatible Brand object', () => {
  for (const path of [
    '/cars/full-size-car-rental-aruba',
    '/es/cars/mini-van-rental-aruba',
    '/nl/cars/suv-rental-aruba',
  ]) {
    const schema = getSeoHead(path).jsonLd
    const product = schema['@graph'].find((item) => item['@type'] === 'Product')

    assert.ok(product)
    assert.deepEqual(product.brand, {
      '@type': 'Brand',
      name: 'Next Gen Car Rental Aruba',
    })
  }
})
