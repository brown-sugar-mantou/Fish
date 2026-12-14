#!/usr/bin/env node
/**
 * Post-deploy smoke check.
 *
 * Opens the deployed game in headless Chromium as a brand-new player, then:
 *   1. checks the page loads with no console errors, uncaught exceptions or failed requests,
 *   2. creates the curator in the first-run creator,
 *   3. plays through all seven tutorial steps,
 *   4. confirms the saved game reports tutorialStep === 'done'.
 *
 * Usage: node scripts/smoke.mjs <url>          (e.g. https://user.github.io/Fish/)
 * Env:   SMOKE_SCREENSHOT_DIR  where to write screenshots (default: smoke-artifacts)
 *        SMOKE_CHROMIUM_PATH   use this Chromium binary instead of Playwright's own
 *        SMOKE_HEADED=1        show the browser
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const url = process.argv[2] ?? process.env.SMOKE_URL
if (!url) {
  console.error('Usage: node scripts/smoke.mjs <url>')
  process.exit(2)
}
const shotDir = process.env.SMOKE_SCREENSHOT_DIR ?? 'smoke-artifacts'
mkdirSync(shotDir, { recursive: true })

const SAVE_KEY = 'fish-save-v1'
/** Console noise from the software GL driver in headless Chromium, not from the game. */
const IGNORED_CONSOLE = [/GL Driver Message/i, /GPU stall due to ReadPixels/i, /WebGL.*performance/i]

const problems = []
const log = (msg) => console.log(`[smoke] ${msg}`)

const browser = await chromium.launch({
  headless: process.env.SMOKE_HEADED !== '1',
  executablePath: process.env.SMOKE_CHROMIUM_PATH || undefined,
  // software WebGL so the 3D hall renders on a GPU-less CI runner
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'zh-TW' })
const page = await context.newPage()

page.on('console', (m) => {
  if (m.type() !== 'error') return
  const text = m.text()
  if (IGNORED_CONSOLE.some((re) => re.test(text))) return
  const loc = m.location()?.url
  if (loc && /\/favicon\.ico$/.test(loc)) return // the browser's own guess, the game ships no favicon
  problems.push(`console error: ${text}${loc ? ` (${loc})` : ""}`)
})
page.on('pageerror', (e) => problems.push(`uncaught exception: ${e.stack ?? e.message}`))
page.on('requestfailed', (r) => {
  const err = r.failure()?.errorText ?? ''
  if (err.includes('ERR_ABORTED')) return // navigations/media the page cancelled itself
  problems.push(`request failed: ${r.url()} (${err})`)
})
page.on('response', (r) => {
  if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`)
})

let stepName = 'start'
async function step(name, fn) {
  stepName = name
  log(name)
  await fn()
  if (problems.length) throw new Error(`errors during "${name}"`)
}

const banner = page.locator('.tut-banner')
const tutDialog = page.locator('.tut-backdrop')

/** The tutorial modal shows "任務完成" and we claim the reward. */
async function claimStep(n) {
  await tutDialog.getByRole('heading', { name: /任務完成/ }).waitFor({ timeout: 20_000 })
  await expectBadge(n)
  await tutDialog.getByRole('button', { name: '領取獎勵並進入下一步' }).click()
}

/** The next step's briefing appears and we start it. */
async function startStep(n) {
  await tutDialog.getByRole('button', { name: '開始執行' }).waitFor({ timeout: 10_000 })
  await expectBadge(n)
  await tutDialog.getByRole('button', { name: '開始執行' }).click()
  await banner.getByText(`STEP ${n}/7`).waitFor({ timeout: 10_000 })
}

async function expectBadge(n) {
  await tutDialog.getByText(`新手任務 ${n} / 7`).waitFor({ timeout: 5_000 })
}

/**
 * Sweep the mouse over the plaza until the build ghost says the spot is free (the canvas cursor
 * turns to "copy"; "alias" would swap out a piece already there), then click to place it.
 */
async function placeOnPlaza() {
  const done = tutDialog.getByRole('heading', { name: /任務完成/ })
  const canvas = page.locator('canvas').first()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('no 3D canvas')
  for (let fy = 0.2; fy <= 0.66; fy += 0.06) {
    for (let fx = 0.1; fx <= 0.9; fx += 0.05) {
      const x = box.x + box.width * fx
      const y = box.y + box.height * fy
      await page.mouse.move(x - 3, y)
      await page.waitForTimeout(60) // the scene throttles cursor updates to one per 40 ms
      await page.mouse.move(x, y)
      await page.waitForTimeout(60)
      if ((await canvas.evaluate((c) => c.style.cursor)) !== 'copy') continue
      await page.mouse.click(x, y)
      await done.waitFor({ timeout: 3_000 }).catch(() => {})
      if (await done.isVisible()) return
    }
  }
  throw new Error('could not find a free spot to place the piece')
}

/** Ensure the build hotbar is open and the given stock piece is in hand. */
async function pickFromHotbar(name) {
  const hotbar = page.locator('.hotbar')
  if (!(await hotbar.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: /佈置/ }).click()
    await hotbar.waitFor({ timeout: 10_000 })
  }
  await hotbar.locator('.slot', { hasText: name }).first().click()
  await page.waitForTimeout(500)
  if (process.env.SMOKE_DEBUG) await page.screenshot({ path: join(shotDir, `picked-${name}.png`) })
}

/** Click spots across the 2D tank until the tutorial step reports done. */
async function clickTankUntilDone() {
  const done = tutDialog.getByRole('heading', { name: /任務完成/ })
  const box = await page.locator('canvas').first().boundingBox()
  if (!box) throw new Error('no 2D tank canvas')
  for (let round = 0; round < 6; round++) {
    for (const fy of [0.35, 0.45, 0.55, 0.65]) {
      for (const fx of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
        await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
        await page.waitForTimeout(60)
        if (await done.isVisible().catch(() => false)) return
      }
    }
    await page.waitForTimeout(500)
  }
  throw new Error('tank clicks never completed the step')
}

let exitCode = 0
try {
  await step('open deployed page as a new player', async () => {
    const res = await page.goto(url, { waitUntil: 'load', timeout: 60_000 })
    if (!res || !res.ok()) throw new Error(`page responded ${res?.status()}`)
    await page.evaluate((k) => localStorage.removeItem(k), SAVE_KEY)
    await page.reload({ waitUntil: 'load' })
    await page.locator('canvas').first().waitFor({ timeout: 30_000 })
    await page.waitForTimeout(3_000) // let the 3D hall finish its first frames
  })

  await step('step 1: create the curator', async () => {
    const creator = page.getByRole('dialog', { name: '3D 館長創角與換裝' })
    await creator.waitFor({ timeout: 30_000 })
    await creator.getByPlaceholder('輸入水族館名稱').fill('冒煙測試水族館')
    await creator.getByRole('button', { name: /儲存並套用/ }).click()
    await creator.waitFor({ state: 'detached', timeout: 15_000 })
    await claimStep(1)
  })

  await step('step 2: place the first display tank', async () => {
    await startStep(2)
    await pickFromHotbar('迷你桌缸')
    await placeOnPlaza()
    await claimStep(2)
  })

  await step('step 3: place a decoration', async () => {
    await startStep(3)
    await pickFromHotbar('海濱繡球棕櫚盆栽')
    await placeOnPlaza()
    await claimStep(3)
  })

  await step('step 4: open the 2D tank', async () => {
    await startStep(4)
    const hotbar = page.locator('.hotbar')
    if (await hotbar.isVisible().catch(() => false)) await hotbar.getByRole('button', { name: '完成' }).click()
    await page.getByRole('button', { name: /地圖/ }).click()
    await page.getByRole('menu', { name: '地圖' }).getByRole('button', { name: '淡水缸' }).click()
    await claimStep(4)
  })

  await step('step 5: feed the fish', async () => {
    await startStep(5)
    await page.locator('.toolbar').getByRole('button', { name: '照顧' }).click()
    await page.locator('.toolbar').getByRole('button', { name: /普通飼料/ }).click()
    await clickTankUntilDone()
    await claimStep(5)
  })

  await step('step 6: pet a fish for coins', async () => {
    await startStep(6)
    await page.locator('.toolbar').getByRole('button', { name: '照顧' }).click()
    await page.locator('.toolbar').getByRole('button', { name: '空手' }).click()
    await clickTankUntilDone()
    await claimStep(6)
  })

  await step('step 7: open the shop', async () => {
    await startStep(7)
    await page.locator('.hud-actions').getByRole('button', { name: /商店/ }).click()
    await claimStep(7)
  })

  await step('tutorial saved as done', async () => {
    await tutDialog.waitFor({ state: 'detached', timeout: 10_000 })
    // ask the autosave to flush now instead of waiting for its 30 s timer
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    const status = await page
      .waitForFunction((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.tutorialStep === 'done' || null, SAVE_KEY, { timeout: 15_000 })
      .then(() => 'done')
      .catch(async () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.tutorialStep, SAVE_KEY))
    if (status !== 'done') throw new Error(`saved tutorialStep is ${JSON.stringify(status)}, expected "done"`)
    await page.waitForTimeout(1_000) // catch errors fired right after the tutorial ends
  })

  log('PASS: page loaded cleanly and the tutorial was completed (tutorialStep = done)')
} catch (e) {
  exitCode = 1
  console.error(`[smoke] FAIL at "${stepName}": ${e instanceof Error ? e.message : e}`)
} finally {
  if (problems.length) {
    exitCode = 1
    console.error(`[smoke] ${problems.length} page problem(s):`)
    for (const p of problems) console.error(`  - ${p}`)
  }
  await page.screenshot({ path: join(shotDir, exitCode ? 'failure.png' : 'final.png') }).catch(() => {})
  await browser.close()
}
process.exit(exitCode)
