import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'
import { consentDefaults } from '../src/lib/consent.js'
import worker from '../worker/index.mjs'

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
const bootstrap = html.match(/<script data-nga-gtm="true">([\s\S]*?)<\/script>/)[1]

test('GTM receives the existing regional and saved consent settings before loading once', () => {
  for (const country of ['', 'AW', 'CA', 'US', 'ES', 'NL', 'DE', 'GB', 'CH']) {
    for (const choice of ['', 'accepted', 'rejected', 'analytics_only', 'marketing_only', 'invalid']) {
      const inserted = []
      const context = {
        location: { pathname: '/es/cars', hostname: 'carsnextgen.com' },
        localStorage: { getItem() { return choice } },
        document: {
          querySelector() { return { content: country } },
          createElement() { return {} },
          getElementsByTagName() { return [{ parentNode: { insertBefore(script) { inserted.push(script) } } }] },
        },
      }
      context.window = context
      vm.runInNewContext(bootstrap, context)
      assert.equal(inserted.length, 1)
      assert.equal(inserted[0].src, 'https://www.googletagmanager.com/gtm.js?id=GTM-MF748QNR')
      assert.equal(inserted[0].async, true)
      assert.equal(context.dataLayer[0][0], 'consent')
      assert.equal(context.dataLayer[0][1], 'default')
      assert.deepEqual(JSON.parse(JSON.stringify(context.dataLayer[0][2])), {
        ...consentDefaults({ country, choice }), wait_for_update: 500,
      })
      assert.equal(context.dataLayer[1].event, 'gtm.js')
    }
  }
})

test('GTM bootstrap never initializes on admin surfaces', () => {
  for (const location of [
    { pathname: '/admin/bookings', hostname: 'localhost' },
    { pathname: '/', hostname: 'admin.carsnextgen.com' },
  ]) {
    const context = { location }
    context.window = context
    vm.runInNewContext(bootstrap, context)
    assert.equal(context.dataLayer, undefined)
  }
})

test('worker retains GTM and geo consent on public pages, including confirmation, and strips it from admin HTML', async () => {
  const env = {
    ASSETS: { async fetch() { return new Response(html, { headers: { 'Content-Type': 'text/html' } }) } },
  }
  for (const path of ['/', '/es/cars', '/booking/confirmed', '/nl/booking/confirmed']) {
    const response = await worker.fetch(new Request(`https://carsnextgen.com${path}`, {
      headers: { 'CF-IPCountry': 'NL', accept: 'text/html' },
    }), env)
    const body = await response.text()
    assert.equal(response.status, 200)
    assert.equal((body.match(/<script data-nga-gtm="true">/g) || []).length, 1)
    assert.match(body, /<body[^>]*>\s*<!-- Google Tag Manager \(noscript\) -->\s*<noscript data-nga-gtm="true"><iframe src="https:\/\/www.googletagmanager.com\/ns.html\?id=GTM-MF748QNR"/)
    assert.ok(body.indexOf('name="nga-country" content="NL"') < body.indexOf('<script data-nga-gtm'))
  }
  const admin = await worker.fetch(new Request('https://admin.carsnextgen.com/admin/bookings'), env)
  assert.equal(admin.status, 200)
  assert.doesNotMatch(await admin.text(), /GTM-MF748QNR|data-nga-gtm/)
  assert.equal(admin.headers.get('x-robots-tag'), 'noindex, nofollow')
})

test('GTM bootstrap skips staff devices marked with ?staff=on until ?staff=off', () => {
  const store = new Map()
  const run = (search) => {
    const inserted = []
    const context = {
      URLSearchParams,
      location: { pathname: '/', hostname: 'carsnextgen.com', search },
      localStorage: {
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, value) => store.set(key, String(value)),
        removeItem: (key) => store.delete(key),
      },
      document: {
        addEventListener() {},
        querySelector() { return { content: 'US' } },
        createElement() { return {} },
        getElementsByTagName() { return [{ parentNode: { insertBefore(script) { inserted.push(script) } } }] },
      },
    }
    context.window = context
    vm.runInNewContext(bootstrap, context)
    return inserted.length
  }
  assert.equal(run('?staff=on'), 0)
  assert.equal(run(''), 0)
  assert.equal(run('?staff=off'), 1)
  assert.equal(run(''), 1)
})
