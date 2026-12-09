import assert from 'node:assert/strict'
import test from 'node:test'
import worker from '../worker/index.mjs'

const spaHtml = '<!doctype html><html><head></head><body>App shell</body></html>'
const fallbackEnv = {
  ASSETS: { async fetch() { return new Response(spaHtml, { headers: { 'Content-Type': 'text/html' } }) } },
}

test('missing manifests and static resources return 404 instead of the HTML SPA fallback', async () => {
  for (const host of ['carsnextgen.com', 'admin.carsnextgen.com']) {
    for (const path of ['/.well-known/ai-catalog.json', '/.well-known/ard.json', '/ai-catalog.json', '/assets/missing.js', '/assets/missing.css', '/missing.xml']) {
      for (const method of ['GET', 'HEAD']) {
        const response = await worker.fetch(new Request(`https://${host}${path}`, {
          method, headers: { accept: 'application/json, */*' },
        }), fallbackEnv)
        assert.equal(response.status, 404, `${method} ${host}${path}`)
        assert.match(response.headers.get('content-type'), /^text\/plain/)
        assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow')
        assert.equal(await response.text(), method === 'HEAD' ? '' : 'Not found')
      }
    }
  }
})

test('valid JSON and other resource responses remain intact', async () => {
  for (const [path, contentType, body] of [
    ['/.well-known/ai-catalog.json', 'application/json', '{"specVersion":"1.0","entries":[]}'],
    ['/assets/app.js', 'text/javascript', 'console.log("ok")'],
    ['/assets/app.css', 'text/css', 'body{margin:0}'],
    ['/sitemap.xml', 'application/xml', '<urlset/>'],
    ['/llms.txt', 'text/plain', 'Business documentation'],
  ]) {
    const response = await worker.fetch(new Request(`https://carsnextgen.com${path}`), {
      ASSETS: { async fetch() { return new Response(body, { headers: { 'Content-Type': contentType } }) } },
    })
    assert.equal(response.status, 200)
    assert.equal(await response.text(), body)
    assert.match(response.headers.get('content-type'), new RegExp(`^${contentType}`))
  }
})

test('public HTML and admin SPA navigation still work, and upstream errors are preserved', async () => {
  for (const url of ['https://carsnextgen.com/', 'https://carsnextgen.com/es/cars', 'https://admin.carsnextgen.com/admin/bookings']) {
    const response = await worker.fetch(new Request(url), fallbackEnv)
    assert.equal(response.status, 200)
    assert.match(await response.text(), /App shell/)
    if (url.includes('admin.carsnextgen')) assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow')
  }
  const failed = await worker.fetch(new Request('https://carsnextgen.com/assets/app.js'), {
    ASSETS: { async fetch() { return new Response('Upstream unavailable', { status: 503, headers: { 'Content-Type': 'text/html' } }) } },
  })
  assert.equal(failed.status, 503)
})

test('every page in the sitemap is served by the Worker, not answered with 404', async () => {
  const { indexedSeoPaths } = await import('../src/seo.js')
  for (const { path } of indexedSeoPaths) {
    const response = await worker.fetch(new Request(`https://carsnextgen.com${path}`, { headers: { accept: 'text/html' } }), fallbackEnv)
    assert.equal(response.status, 200, `${path} is in the sitemap, so the Worker must serve it (add it to basePublicPaths)`)
  }
})
