import test from 'node:test'
import assert from 'node:assert/strict'
import { createECDH, randomBytes } from 'node:crypto'
import { bookingAlert, deliverAlert, deviceAction, sampleBooking } from '../server/bookingAlerts.mjs'

test('booking alerts put the saved total underneath and omit customer details', () => {
  const payload = bookingAlert({ ...sampleBooking, id: 'abc123', totalPrice: 1012.21, customerEmail: 'private@example.com' })
  assert.equal(payload.body.split('\n')[1], 'Total US$1,012.21')
  assert.match(payload.body, /^Compact car · Nov/)
  assert.equal(payload.booking, 'abc123')
  assert.equal(payload.title, 'New booking request')
  assert.ok(!JSON.stringify(payload).includes('private@example'))
  assert.equal(bookingAlert(sampleBooking, true).title, 'Test booking request')
})

test('device requests reject unrelated push destinations', async () => {
  await assert.rejects(deviceAction({PUSH_PRIVATE_KEY:'test', PUSH_PUBLIC_KEY:'test'}, 'owner', 'enable', {endpoint:'https://example.com'}), /Invalid device/)
})

test('send encrypts the alert and removes expired subscriptions', async t => {
  const vapid = createECDH('prime256v1')
  const device = createECDH('prime256v1')
  vapid.generateKeys()
  device.generateKeys()
  const sub = { endpoint:'https://web.push.apple.com/example', keys:{p256dh:device.getPublicKey().toString('base64url'), auth:randomBytes(16).toString('base64url')} }
  let removed = false
  const env = {PUSH_PUBLIC_KEY:vapid.getPublicKey().toString('base64url'), PUSH_PRIVATE_KEY:vapid.getPrivateKey().toString('base64url'), DB:{prepare(){return {bind(){return {run(){removed=true}}}}}}}
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.redirect, 'manual')
    assert.equal(url, sub.endpoint)
    assert.equal(init.headers['content-encoding'], 'aes128gcm')
    assert.match(init.headers.authorization, /^vapid /)
    assert.ok(!Buffer.from(init.body).includes(Buffer.from('Compact')))
    return new Response(null,{status:410})
  })
  await assert.rejects(deliverAlert(env, sub, bookingAlert(sampleBooking)), /declined/)
  assert.equal(removed,true)
})
