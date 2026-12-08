import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import test from 'node:test'
import { heroPreloadHtml, heroJpgSrcSet, heroLandscapeSrcSet, heroPortraitSrcSet } from '../src/heroImage.js'

test('index.html preloads the hero exactly as src/heroImage.js describes it', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.ok(html.includes(heroPreloadHtml), 'generate-static-seo.mjs swaps this preload per route, so it must match')
})

test('every hero image file referenced by the srcsets exists', async () => {
  const files = [heroJpgSrcSet, heroLandscapeSrcSet, heroPortraitSrcSet]
    .flatMap((set) => set.split(',').map((entry) => entry.trim().split(' ')[0]))
  for (const file of files) {
    const info = await stat(new URL(`../public${file}`, import.meta.url))
    assert.ok(info.size > 0, file)
  }
})
