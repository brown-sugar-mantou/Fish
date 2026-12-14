/**
 * Bake the shop's furniture thumbnails: npm run thumbs [-- --all]
 *
 * Draws each piece with the game's own thumbRenderer in headless Chromium (vite dev server, no game
 * boot) and writes public/assets/thumbs/<id>.webp plus src/data/thumbs.json (id → source hash).
 * Only pieces whose model changed are drawn again unless --all is given.
 * CHROMIUM_PATH picks the browser binary (in the cloud sandbox: /opt/pw-browsers/chromium).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { FURNITURE } from '../src/data/furniture'
import { thumbSourceHash } from './thumb-hash'

const root = resolve(import.meta.dirname, '..')
const outDir = join(root, 'public/assets/thumbs')
const mapFile = join(root, 'src/data/thumbs.json')
const all = process.argv.includes('--all')

mkdirSync(outDir, { recursive: true })
const old: Record<string, string> = existsSync(mapFile) ? JSON.parse(readFileSync(mapFile, 'utf8')) : {}
const next: Record<string, string> = {}
const todo: string[] = []
for (const f of FURNITURE) {
  const h = thumbSourceHash(root, f.id)
  if (!all && old[f.id] === h && existsSync(join(outDir, `${f.id}.webp`))) next[f.id] = h
  else todo.push(f.id)
}
console.log(`${FURNITURE.length} pieces, ${todo.length} to draw`)

if (todo.length > 0) {
  const server = await createServer({ root, logLevel: 'error', server: { port: 0 } })
  await server.listen()
  const port = (server.httpServer!.address() as { port: number }).port
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })
  try {
    const page = await browser.newPage()
    page.on('pageerror', (e) => console.error('page error:', e.message))
    // an empty page on the dev server, so the renderer module loads without starting the game
    await page.route(`http://localhost:${port}/Fish/`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>bake</title>' }))
    await page.goto(`http://localhost:${port}/Fish/`)
    for (const id of todo) {
      const url = await page.evaluate(async ([pid, mod]) => {
        const m = (await import(mod)) as typeof import('../src/scenes/shop3d/thumbRenderer')
        return m.getFurnitureThumb(pid, 'image/webp')
      }, [id, '/Fish/src/scenes/shop3d/thumbRenderer.ts'] as const)
      if (!url.startsWith('data:image/webp;base64,')) {
        console.warn(`  ${id}: no picture (left for the browser to draw)`)
        continue
      }
      writeFileSync(join(outDir, `${id}.webp`), Buffer.from(url.split(',')[1], 'base64'))
      next[id] = thumbSourceHash(root, id)
      process.stdout.write('.')
    }
    process.stdout.write('\n')
  } finally {
    await browser.close()
    await server.close()
  }
}

const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(mapFile, JSON.stringify(sorted, null, 1) + '\n')
console.log(`baked ${Object.keys(sorted).length}/${FURNITURE.length} → public/assets/thumbs, src/data/thumbs.json`)
