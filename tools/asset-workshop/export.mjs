// Export the cute "Q" versions of the V2.1 workshop modules as game GLBs.
//
//   npm run assets:q               every module in tools/asset-workshop/modules.json
//   npm run assets:q -- q_shipwreck only the listed ids
//
// Runs the original workshop page (three.js r128, from the three-r128 dev dependency) in headless Chromium, injects
// qify.js, writes public/assets/models/<id>.glb and docs/manifests/q_workshop_manifest.json, and fails when a model
// is over the budget in modules.json (landmarks and modules marked large get the larger budget). CHROMIUM_PATH picks another browser.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const require = createRequire(import.meta.url)
const r128 = dirname(require.resolve('three-r128/package.json'))
const cfg = JSON.parse(readFileSync(join(here, 'modules.json'), 'utf8'))
const only = process.argv.slice(2)
const todo = cfg.modules.filter((m) => !only.length || only.includes(m.id) || only.includes(m.code))
if (!todo.length) {
  console.error(`No module matches ${only.join(', ')}`)
  process.exit(1)
}

const vendored = {
  'three.min.js': join(r128, 'build/three.min.js'),
  'GLTFExporter.js': join(r128, 'examples/js/exporters/GLTFExporter.js'),
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage()
page.on('pageerror', (e) => console.error('page error:', e.message))
await page.route('**/*', (route) => {
  const url = route.request().url()
  if (url.startsWith('file:')) return route.continue()
  for (const [name, file] of Object.entries(vendored)) {
    if (url.endsWith(name)) return route.fulfill({ body: readFileSync(file), contentType: 'text/javascript' })
  }
  return route.fulfill({ body: '', contentType: 'text/javascript' }) // tailwind / jszip: not needed to export
})
await page.goto(pathToFileURL(join(here, 'original', 'v2_1_3d_b62.html')).href)
await page.waitForFunction(() => typeof MODULE_REGISTRY !== 'undefined' && typeof state !== 'undefined')
for (const f of ['examples/js/geometries/RoundedBoxGeometry.js', 'examples/js/utils/BufferGeometryUtils.js']) {
  await page.addScriptTag({ content: readFileSync(join(r128, f), 'utf8') })
}
await page.addScriptTag({ content: readFileSync(join(here, 'qify.js'), 'utf8') })

const manifestPath = join(root, 'docs/manifests/q_workshop_manifest.json')
let manifest = { pack: 'q_workshop', source: 'tools/asset-workshop/original/v2_1_3d_b62.html', assets: [] }
try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) } catch { /* first run */ }
const failures = []
/** A module's Q overrides: its named presets (modules.json "presets") first, then its own "q". */
const tweakOf = (m) => {
  if (!m.preset && !m.q) return null
  const out = {}
  for (const name of [].concat(m.preset || [])) {
    const p = cfg.presets?.[name]
    if (!p) throw new Error(`${m.id}: no preset ${name}`)
    Object.assign(out, p, { cfg: { ...out.cfg, ...p.cfg }, tone: { ...out.tone, ...p.tone } })
  }
  const q = m.q || {}
  return { ...out, ...q, cfg: { ...out.cfg, ...q.cfg }, tone: { ...out.tone, ...q.tone } }
}
for (const m of todo) {
  const r = await page.evaluate(([code, variant, tweak]) => window.__qExport(code, variant, tweak), [m.code, m.variant ?? null, tweakOf(m)])
  const file = `public/assets/models/${m.id}.glb`
  writeFileSync(join(root, file), Buffer.from(r.b64, 'base64'))
  const { b64, ...info } = r
  const entry = { id: m.id, file, ...info }
  manifest.assets = manifest.assets.filter((a) => a.id !== m.id).concat(entry).sort((a, b) => a.id.localeCompare(b.id))
  const big = m.large || m.code.includes('landmark')
  const triBudget = big ? cfg.budget.large.tris : cfg.budget.tris
  const byteBudget = big ? cfg.budget.large.bytes : cfg.budget.bytes
  const over = []
  if (r.tris > triBudget) over.push(`${r.tris} tris > ${triBudget}`)
  if (r.materials > cfg.budget.materials) over.push(`${r.materials} materials > ${cfg.budget.materials}`)
  if (r.bytes > byteBudget) over.push(`${r.bytes} bytes > ${byteBudget}`)
  console.log(`${over.length ? 'OVER' : 'ok  '} ${m.id.padEnd(22)} ${String(r.tris).padStart(6)} tris  ${r.meshes} meshes  ${(r.bytes / 1024).toFixed(0).padStart(4)} KB  size ${r.size.join(' x ')} m`)
  if (over.length) failures.push(`${m.id}: ${over.join(', ')}`)
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
await browser.close()
if (failures.length) {
  console.error(`\nOver budget:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
