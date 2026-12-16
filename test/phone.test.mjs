import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCustomerPhone, phoneDraft } from '../src/lib/phone.js'

test('the selected country determines how a domestic prefix is handled', () => {
  for (const [country, input, expected] of [
    ['NL', '06 1234 5678', '+31612345678'],
    ['FR', '0612345678', '+33612345678'],
    ['GB', '07400 123456', '+447400123456'],
    ['IT', '02 3661 8300', '+390236618300'],
    ['AW', '560 0000', '+2975600000'],
  ]) {
    assert.equal(parseCustomerPhone(input, country)?.number, expected)
    assert.equal(parseCustomerPhone(expected)?.number, expected)
  }
})

test('explicit international entry replaces a previous selection without duplicating prefixes', () => {
  for (const value of ['+31 6 1234 5678', '0031612345678']) {
    assert.deepEqual(phoneDraft(value), { country: 'NL', value: '612345678' })
    assert.equal(parseCustomerPhone(value, 'FR').number, '+31612345678')
  }
})

test('rejects ambiguous local entry and leaves invalid input visible for correction', () => {
  for (const value of ['0612345678', '+310612345678', '+31 6 12345678 x2', '123', '+33', '']) {
    assert.equal(parseCustomerPhone(value), null)
    assert.deepEqual(phoneDraft(value), { value })
  }
})
