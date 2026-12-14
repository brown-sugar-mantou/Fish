import type { Game } from '../../game/game'
import { SPECIES } from '../../data/species'
import type { Species, Zone } from '../../data/types'
import { getItem, isDecor } from '../../data/items'
import { AUTO_COLLECTOR_ID, AUTO_FEEDER_ID, AUTO_SCRAPER_ID, PEARL } from '../../data/items'
import { EconomyError, collectCoins, feedFish, placeDecor, removeDecor, scrapeTank, setDisplayed } from '../../game/economy'
import { describeEconomyError, newFishId } from '../../game/shopActions'
import { fishStatus } from '../../sim/fish'
import { getTheme } from '../../theme/themeConfig'
import type { Scene } from '../types'
import { createImageCache } from './assets'
import { decorSize, hitDecor, hitFish, scrapeAmount, type DecorBox, type Hittable, type ToolState } from './interact'
import { backgroundFile, coverRect } from './layout'
import { TEASE_RADIUS_PX, bobOffset, growthScale, initialSwimmer, swimStep, tailAmp, teaseAt, wanderBand, type Bounds, type Swimmer } from './motion'
import { sliceOffsets, stepTurn, tailPhaseStep } from '../swim'
import { composePolaroid } from './photo'
import { drawPlaceholderFish } from './placeholderFish'
import { TankActionAnimator } from './actionAnim'

/** What the tank needs from the page around it. */
export interface TankHooks {
  /** The save changed (coins, inventory...), so the page should refresh what it shows. */
  changed(): void
  /** Show a short message to the player. */
  say(message: string): void
}

/** A short-lived picture or text that floats up from where the player touched. */
interface Effect {
  x: number
  y: number
  age: number
  text?: string
  icon?: string
}

const EFFECT_MS = 1000

export class Tank2DScene implements Scene {
  readonly id = 'tank2d' as const
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null
  private observer: ResizeObserver | null = null
  private raf = 0
  private lastTime = 0
  private bounds: Bounds = { w: 300, h: 300 }
  private swimmers = new Map<string, Swimmer>()
  /** How each fish looks while swimming: tail phase, how far round it has turned, and its smoothed up-down speed. */
  private looks = new Map<string, { phase: number; face: number; py: number; vy: number }>()
  private images = createImageCache()
  private zone: Zone = 'freshwater'
  private tool: ToolState = { tool: 'care', foodId: null }
  private speciesById = new Map<number, Species>(SPECIES.map((sp) => [sp.id, sp]))
  private drawn: Hittable[] = []
  private decorBoxes: DecorBox[] = []
  private effects: Effect[] = []
  private fx: { kind: 'ring' | 'bubble' | 'spark'; x: number; y: number; vx: number; vy: number; color: string; age: number; life: number; r: number }[] = []
  private clockMs = 0
  private scrub: { x: number; y: number } | null = null
  private actionAnim = new TankActionAnimator()

  constructor(
    private readonly game: Game,
    readonly hooks: TankHooks,
  ) {}

  setZone(zone: Zone): void {
    this.zone = zone
  }

  setTool(tool: ToolState): void {
    this.tool = tool
    this.scrub = null
    this.actionAnim.setTool(tool.tool)
  }

  /** The tank as a polaroid picture. */
  takePhoto(): Promise<Blob | null> {
    if (!this.canvas) return Promise.resolve(null)
    this.actionAnim.triggerPhotoFlash(this.canvas.clientWidth || this.canvas.width, this.canvas.clientHeight || this.canvas.height)
    const frame = this.images.get('polaroid_frame.webp')
    const mask = this.images.get('polaroid_hole.png')
    return composePolaroid(
      this.canvas,
      frame instanceof HTMLImageElement ? frame : null,
      mask instanceof HTMLImageElement ? mask : null,
    )
  }

  mount(container: HTMLElement): void {
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
    container.appendChild(canvas)
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.resize()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(container)
    canvas.addEventListener('pointerdown', this.onDown)
    canvas.addEventListener('pointermove', this.onMove)
    canvas.addEventListener('pointerup', this.onUp)
    canvas.addEventListener('pointercancel', this.onUp)
    this.images.get('polaroid_frame.webp') // start loading so a photo does not have to wait
    this.images.get('polaroid_hole.png')
  }

  start(): void {
    this.lastTime = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(100, Math.max(0, t - this.lastTime))
      this.lastTime = t
      this.frame(dt)
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop(): void {
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  unmount(): void {
    this.stop()
    this.observer?.disconnect()
    this.observer = null
    this.canvas?.removeEventListener('pointerdown', this.onDown)
    this.canvas?.removeEventListener('pointermove', this.onMove)
    this.canvas?.removeEventListener('pointerup', this.onUp)
    this.canvas?.removeEventListener('pointercancel', this.onUp)
    this.canvas?.remove()
    this.canvas = null
    this.ctx = null
  }

  private resize(): void {
    const canvas = this.canvas
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = canvas.clientWidth || 300
    const h = canvas.clientHeight || 300
    canvas.width = Math.max(1, Math.round(w * dpr))
    canvas.height = Math.max(1, Math.round(h * dpr))
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.bounds = { w, h }
  }

  // ---- input ----

  private point(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas!.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  private onDown = (e: PointerEvent): void => {
    if (!this.canvas) return
    const p = this.point(e)
    switch (this.tool.tool) {
      case 'care': {
        const foodId = this.tool.foodId
        let id = hitFish(this.drawn, p.x, p.y)
        if (!foodId) {
          this.actionAnim.triggerPet(p.x, p.y)
          if (id) this.careFor(id, null, p)
          break
        }
        // with food in hand a tap near the fish still feeds the closest one
        if (!id && this.drawn.length > 0) {
          let best = this.drawn[0]
          let bestDist = Math.hypot(best.x - p.x, best.y - p.y)
          for (const d of this.drawn) {
            const dist = Math.hypot(d.x - p.x, d.y - p.y)
            if (dist < bestDist) {
              best = d
              bestDist = dist
            }
          }
          id = best.id
        }
        this.actionAnim.triggerFeed(p.x, p.y, foodId)
        for (const [swId, sw] of this.swimmers) this.swimmers.set(swId, teaseAt(sw, p.x, p.y, TEASE_RADIUS_PX * 1.4))
        this.spawnRing(p.x, p.y, '#7ce8ff', 28)
        for (let i = 0; i < 5; i++) this.spawnParticle('bubble', p.x + (Math.random() - 0.5) * 18, p.y, (Math.random() - 0.5) * 20, 35 + Math.random() * 25, '#ffd580', 3, 750)
        if (id) this.careFor(id, foodId, p)
        else this.hooks.say('這個魚缸還沒有魚，可以到商店買魚喔！')
        break
      }
      case 'net': {
        const id = hitFish(this.drawn, p.x, p.y)
        this.actionAnim.triggerNet(p.x, p.y)
        if (id) {
          this.spawnRing(p.x, p.y, '#52d6ff', 34)
          for (let i = 0; i < 6; i++) this.spawnParticle('bubble', p.x, p.y, (Math.random() - 0.5) * 55, -25 - Math.random() * 40, '#ccf5ff', 3.5, 550)
          this.netFish(id, p)
        }
        break
      }
      case 'tease':
        // a knock on the glass: nearby fish turn towards it and dash
        for (const [id, sw] of this.swimmers) this.swimmers.set(id, teaseAt(sw, p.x, p.y, TEASE_RADIUS_PX))
        this.spawnRing(p.x, p.y, '#ffe47a', 38)
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2
          this.spawnParticle('spark', p.x, p.y, Math.cos(a) * 65, Math.sin(a) * 65, '#ffe885', 3.2, 520)
        }
        this.effects.push({ ...p, age: 0, text: '✨', icon: 'emote_sparkle.webp' })
        break
      case 'decor':
        this.actionAnim.triggerDecorSplash(p.x, p.y)
        this.decorAt(p, this.tool.itemId)
        break
      case 'scrape':
        this.canvas.setPointerCapture?.(e.pointerId)
        this.scrub = p
        this.actionAnim.setPointer(p, true)
        this.spawnParticle('bubble', p.x, p.y, (Math.random() - 0.5) * 20, -30, '#ffffff', 5, 650)
        this.effects.push({ ...p, age: 0, text: '🫧' })
        break
    }
  }

  private onMove = (e: PointerEvent): void => {
    const p = this.point(e)
    this.actionAnim.setPointer(p, !!this.scrub)
    if (this.tool.tool === 'tease') {
      if (this.fx.length < 60 && Math.random() < 0.45) {
        this.spawnParticle('spark', p.x, p.y, (Math.random() - 0.5) * 18, -12 - Math.random() * 14, '#ffe885', 2.4, 420)
      }
      return
    }
    if (this.tool.tool !== 'scrape' || !this.scrub) return
    const distance = Math.hypot(p.x - this.scrub.x, p.y - this.scrub.y)
    this.scrub = p
    if (distance > 0) {
      this.game.apply((s) => scrapeTank(s, this.zone, scrapeAmount(distance)))
      if (distance > 6 && this.fx.length < 80) {
        this.spawnParticle('bubble', p.x + (Math.random() - 0.5) * 14, p.y + (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 16, -24 - Math.random() * 20, 'rgba(235,252,255,0.9)', 3 + Math.random() * 3.5, 600)
      }
      if (distance > 12 && this.effects.length < 18) this.effects.push({ ...p, age: 0, text: '✨' })
    }
  }

  private onUp = (): void => {
    this.scrub = null
    this.actionAnim.setPointer(null, false)
  }

  /** In decorating mode a tap picks up the decoration under it, or else puts down the chosen one. */
  private decorAt(p: { x: number; y: number }, itemId: string | null): void {
    const { w, h } = this.bounds
    const hit = hitDecor(this.decorBoxes, p.x, p.y)
    try {
      if (hit) this.game.apply((s) => removeDecor(s, hit))
      else if (itemId) this.game.apply((s) => placeDecor(s, itemId, this.zone, p.x / w, p.y / h, newFishId(Date.now())))
      else return
    } catch (e) {
      this.hooks.say(describeEconomyError(e))
      return
    }
    this.spawnRing(p.x, p.y, '#9be8ff', 28)
    for (let i = 0; i < 6; i++) this.spawnParticle('bubble', p.x + (Math.random() - 0.5) * 26, p.y, (Math.random() - 0.5) * 20, -30 - Math.random() * 25, '#d8f6ff', 3, 600)
    this.hooks.changed()
  }

  /** The care tool: feed the fish if food is in hand, and collect whatever it has earned. */
  private careFor(id: string, foodId: string | null, at: { x: number; y: number }): void {
    let fed = false
    if (foodId) {
      try {
        this.game.apply((s) => feedFish(s, id, foodId, Date.now()))
        fed = true
      } catch (e) {
        // a full fish still gives its coins; anything else (no food left) is worth saying
        if (!(e instanceof EconomyError && e.code === 'full-stomach')) {
          this.hooks.say(describeEconomyError(e))
          return
        }
      }
    }
    const before = this.game.save.player.coins
    const pearlsBefore = this.game.save.inventory[PEARL.id] ?? 0
    try {
      this.game.apply((s) => collectCoins(s, id))
    } catch (e) {
      this.hooks.say(describeEconomyError(e))
      return
    }
    const gained = this.game.save.player.coins - before
    if ((this.game.save.inventory[PEARL.id] ?? 0) > pearlsBefore) this.hooks.say('得到一顆珍珠 ✨（可在商店賣掉，或換「閃亮特調」）')
    if (fed) this.fedEffect(foodId as string, at)
    else if (foodId && gained === 0) this.hooks.say('已經吃飽了')
    if (gained > 0) this.effects.push({ ...at, y: at.y - (fed ? 22 : 0), age: 0, text: `+${gained}`, icon: 'icon_coin.webp' })
    else if (!fed) this.effects.push({ ...at, age: 0, icon: 'emote_heart.webp' })
    this.hooks.changed()
  }

  /** The net takes a fish to the hall, or back from it. */
  private netFish(id: string, at: { x: number; y: number }): void {
    const fish = this.game.save.fish.find((f) => f.id === id)
    if (!fish) return
    const next = !fish.shown
    try {
      this.game.apply((s) => setDisplayed(s, id, next))
    } catch (e) {
      this.hooks.say(describeEconomyError(e))
      return
    }
    const zh = this.speciesById.get(fish.speciesId)?.zh ?? '這條魚'
    this.hooks.say(next ? `${zh} 搬到展廳了，產幣多 25%` : `${zh} 回到後台魚缸休息`)
    this.effects.push({ ...at, age: 0, icon: next ? 'icon_crown.webp' : 'emote_sleepy.webp' })
    this.hooks.changed()
  }

  private fedEffect(foodId: string, at: { x: number; y: number }): void {
    if (foodId === 'food_grow') {
      this.spawnRing(at.x, at.y, '#ffb347', 42)
      this.effects.push({ ...at, age: 0, text: '⬆️ 成長加速！' })
    } else if (foodId === 'food_special') {
      this.spawnRing(at.x, at.y, '#ffe066', 46)
      this.effects.push({ ...at, age: 0, text: '✨ 產幣加成！' })
    } else {
      this.effects.push({ ...at, age: 0, icon: 'emote_sparkle.webp' })
    }
  }

  // ---- drawing ----

  private frame(dtMs: number): void {
    const ctx = this.ctx
    if (!ctx) return
    const { w, h } = this.bounds
    this.clockMs += dtMs
    const now = Date.now()
    this.drawBackground(ctx, w, h)
    this.drawUnderwaterRays(ctx, w, h)

    this.drawDecor(ctx, w, h)

    const base = Math.min(w, h) * 0.088
    this.drawn = []
    for (const fish of this.game.save.fish) {
      const species = this.speciesById.get(fish.speciesId)
      if (!species || species.zone !== this.zone) continue // unknown species or another tank
      let s = this.swimmers.get(fish.id) ?? initialSwimmer(fish.id, this.bounds, species.anim)
      if (fish.stage === 'egg') {
        this.swimmers.set(fish.id, s)
        this.drawEgg(ctx, s.x, h - 14, base * growthScale(fish))
        continue
      }
      const status = fishStatus(fish)
      const sickMul = status === 'sick' ? 0.5 : 1 // a listless fish swims at half speed
      s = swimStep(s, dtMs * sickMul, this.bounds, wanderBand(species.anim, h))
      this.swimmers.set(fish.id, s)
      const look = this.lookOf(fish.id, s, dtMs * sickMul, species.anim)
      // 3-tier depth scale so fish feel naturally layered in a grand aquarium
      const depthTier = (fish.id.charCodeAt(fish.id.length - 1) || 0) % 3
      const depthScale = depthTier === 0 ? 0.82 : depthTier === 1 ? 0.94 : 1.06
      const size = base * growthScale(fish) * depthScale
      const shown = { ...s, y: s.y + bobOffset(species.anim, this.clockMs, fish.id) }
      // Draw active special-food buff auras behind the fish
      if (fish.shine && now < fish.shine.until) {
        ctx.save()
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.78)'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(shown.x, shown.y, size * 0.58 + Math.sin(this.clockMs / 240) * 3, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      this.drawFish(ctx, species, shown, size, look)
      this.drawn.push({ id: fish.id, x: shown.x, y: shown.y, size })
      const mood = status === 'sick' ? 'emote_sick.webp' : status === 'warning' ? 'emote_hungry.webp' : null
      if (fish.shown) this.drawIcon(ctx, 'icon_crown.webp', shown.x + size * 0.32, shown.y - size * 0.4, Math.max(14, size * 0.24))
      if (mood) this.drawIcon(ctx, mood, shown.x, shown.y - size * 0.55, Math.max(18, size * 0.32))
    }
    this.drawFx(ctx, dtMs)

    this.drawWaterOverlay(ctx, w, h)
    this.drawDirt(ctx, w, h)
    this.drawAutoGadgets(ctx, w)
    this.drawEffects(ctx, dtMs)
    this.actionAnim.draw(ctx, dtMs, w, h)
  }

  /** Draw owned automated shop gadgets visibly working inside the 2D tank. */
  private drawAutoGadgets(ctx: CanvasRenderingContext2D, w: number): void {
    const inv = this.game.save.inventory
    const active: Array<{ label: string; emoji: string; color: string }> = []
    if ((inv[AUTO_FEEDER_ID] ?? 0) > 0) active.push({ label: '自動餵食中', emoji: '🍤', color: '#ff9f43' })
    if ((inv[AUTO_COLLECTOR_ID] ?? 0) > 0) active.push({ label: '自動收幣中', emoji: '🪙', color: '#ffd166' })
    if ((inv[AUTO_SCRAPER_ID] ?? 0) > 0) active.push({ label: '自動擦缸中', emoji: '🧽', color: '#52e0a8' })
    if (active.length === 0) return

    const bob = Math.sin(this.clockMs / 450) * 2.5
    let x = w - 18
    const y = 112
    for (let i = active.length - 1; i >= 0; i--) {
      const g = active[i]
      const bw = 104
      x -= bw
      ctx.save()
      ctx.translate(x, y + bob * (i % 2 === 0 ? 1 : -1))
      ctx.fillStyle = 'rgba(10, 38, 64, 0.82)'
      ctx.strokeStyle = g.color
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.roundRect(0, 0, bw, 30, 15)
      ctx.fill()
      ctx.stroke()
      // Blinking working LED
      ctx.fillStyle = Math.sin(this.clockMs / 300 + i) > 0 ? '#5ef2b6' : '#2a7d5c'
      ctx.beginPath()
      ctx.arc(13, 15, 3.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#eef8ff'
      ctx.font = 'bold 12px sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillText(`${g.emoji} ${g.label}`, 22, 15.5)
      ctx.restore()
      x -= 8
    }
  }

  /** Soft swaying caustic light rays from the water surface. */
  private drawUnderwaterRays(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save()
    const t = this.clockMs * 0.0005
    const alpha = this.zone === 'deepsea' ? 0.05 : 0.1
    for (let i = 0; i < 4; i++) {
      const rx = w * (0.15 + i * 0.24) + Math.sin(t + i * 1.7) * 28
      const grad = ctx.createLinearGradient(rx, 0, rx + 70, h * 0.78)
      grad.addColorStop(0, `rgba(220, 248, 255, ${alpha})`)
      grad.addColorStop(1, 'rgba(220, 248, 255, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.moveTo(rx - 26, 0)
      ctx.lineTo(rx + 26, 0)
      ctx.lineTo(rx + 120, h * 0.8)
      ctx.lineTo(rx - 10, h * 0.8)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  /** Subtle zone-tinted water glaze + ambient rising bubbles so fish blend into the tank instead of looking pasted on. */
  private drawWaterOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save()
    const tint: Record<Zone, string> = {
      freshwater: 'rgba(110, 195, 185, 0.11)',
      coral: 'rgba(90, 190, 220, 0.11)',
      deepsea: 'rgba(18, 42, 78, 0.22)',
    }
    ctx.fillStyle = tint[this.zone]
    ctx.fillRect(0, 0, w, h)

    const t = this.clockMs * 0.001
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.42)'
    ctx.fillStyle = 'rgba(235, 252, 255, 0.16)'
    ctx.lineWidth = 1.2
    for (let i = 0; i < 14; i++) {
      const seed = i * 97.3
      const bx = ((seed * 13.7) % w) + Math.sin(t * 1.2 + i) * 8
      const speed = 18 + (i % 5) * 7
      const by = h - (((t * speed + seed * 11) % (h + 30)) - 15)
      const r = 2 + (i % 4) * 1.4
      ctx.beginPath()
      ctx.arc(bx, by, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = this.images.get(backgroundFile(this.zone, w, h))
    if (bg instanceof HTMLImageElement) {
      const r = coverRect(bg.naturalWidth, bg.naturalHeight, w, h)
      ctx.drawImage(bg, r.x, r.y, r.w, r.h)
      return
    }
    const palette = getTheme('ocean-blue').palette
    const colors: Record<Zone, [string, string]> = {
      freshwater: ['#bfe8df', '#5fa89d'],
      coral: [palette.water, palette.waterDeep],
      deepsea: ['#1b3556', '#091526'],
    }
    const [top, bottom] = colors[this.zone]
    const water = ctx.createLinearGradient(0, 0, 0, h)
    water.addColorStop(0, top)
    water.addColorStop(1, bottom)
    ctx.fillStyle = water
    ctx.fillRect(0, 0, w, h)
  }

  private drawDecor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const size = decorSize(w, h)
    this.decorBoxes = []
    for (const d of this.game.save.decor) {
      if (d.zone !== this.zone) continue
      const item = getItem(d.itemId)
      if (!item || !isDecor(item)) continue // an item this version does not know stays in the save, just not drawn
      const box = { uid: d.uid, x: d.x * w, y: d.y * h, size }
      this.decorBoxes.push(box)
      const img = this.images.get(item.file)
      if (img instanceof HTMLImageElement) ctx.drawImage(img, box.x - size / 2, box.y - size, size, size)
    }
  }

  /** Algae on the glass: more green the dirtier the tank. */
  private drawDirt(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const dirt = this.game.save.dirt[this.zone]
    if (dirt <= 0) return
    ctx.fillStyle = `rgba(96, 150, 70, ${(dirt / 100) * 0.45})`
    ctx.fillRect(0, 0, w, h)
  }

  private drawEffects(ctx: CanvasRenderingContext2D, dtMs: number): void {
    this.effects = this.effects.filter((e) => (e.age += dtMs) < EFFECT_MS)
    for (const e of this.effects) {
      const t = e.age / EFFECT_MS
      const y = e.y - 40 * t
      ctx.globalAlpha = 1 - t
      if (e.icon) this.drawIcon(ctx, e.icon, e.x - (e.text ? 18 : 0), y, 32)
      if (e.text) {
        ctx.font = 'bold 22px system-ui, sans-serif'
        ctx.lineWidth = 4
        ctx.strokeStyle = '#ffffff'
        ctx.fillStyle = '#b8860b'
        ctx.strokeText(e.text, e.x, y + 8)
        ctx.fillText(e.text, e.x, y + 8)
      }
      ctx.globalAlpha = 1
    }
  }

  private drawIcon(ctx: CanvasRenderingContext2D, file: string, cx: number, cy: number, size: number): void {
    const img = this.images.get(file)
    if (img instanceof HTMLImageElement) ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size)
  }

  private drawEgg(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    const egg = this.images.get(`egg_${this.zone}.webp`)
    if (egg instanceof HTMLImageElement) {
      const d = Math.max(16, size)
      ctx.drawImage(egg, x - d / 2, y - d, d, d)
      return
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.beginPath()
    ctx.arc(x, y, Math.max(4, size * 0.4), 0, Math.PI * 2)
    ctx.fill()
  }

  /** Advance a fish's tail beat, turn and up-down tilt. */
  private lookOf(id: string, s: Swimmer, dtMs: number, anim: Species['anim']): { phase: number; face: number; pitch: number; amp: number } {
    const prev = this.looks.get(id) ?? { phase: 0, face: s.vx < 0 ? -1 : 1, py: s.y, vy: 0 }
    const fast = Math.max(1, Math.abs(s.vx))
    const vy = dtMs > 0 ? prev.vy + (((s.y - prev.py) / dtMs) * 1000 - prev.vy) * 0.15 : prev.vy
    const next = {
      phase: tailPhaseStep(prev.phase, Math.abs(s.vx) / 60, dtMs),
      face: stepTurn(prev.face, s.vx < 0 ? -1 : 1, dtMs),
      py: s.y,
      vy,
    }
    this.looks.set(id, next)
    const pitch = Math.max(-0.35, Math.min(0.35, Math.atan2(vy, Math.max(fast, 15)) * 0.8)) * (s.vx < 0 ? -1 : 1)
    return { phase: next.phase, face: next.face, pitch, amp: tailAmp(anim) }
  }

  private drawFish(ctx: CanvasRenderingContext2D, species: Species, s: Swimmer, size: number, look: { phase: number; face: number; pitch: number; amp: number }): void {
    const sprite = this.images.get(`fish/${species.file}`)
    if (sprite instanceof HTMLImageElement) {
      if (Math.abs(look.face) < 0.03) return // edge-on in the middle of turning round
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.rotate(look.pitch)
      ctx.scale(look.face, 1)
      if (look.amp > 0) {
        // the picture in slices, the tail end swinging more: one picture, but it swims
        const n = 12
        const offsets = sliceOffsets(n, look.phase, look.amp)
        const iw = sprite.naturalWidth
        const ih = sprite.naturalHeight
        for (let i = 0; i < n; i++) {
          ctx.drawImage(sprite, (i * iw) / n, 0, iw / n, ih, -size / 2 + (i * size) / n, -size / 2 + offsets[i] * size, size / n + 0.7, size)
        }
      } else ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      ctx.restore()
    } else if (sprite === 'failed') {
      drawPlaceholderFish(ctx, species, s.x, s.y, size / 110, s.vx < 0 ? -1 : 1)
    }
  }

  private spawnRing(x: number, y: number, color: string, r: number): void {
    this.fx.push({ kind: 'ring', x, y, vx: 0, vy: 0, color, age: 0, life: 480, r })
  }

  private spawnParticle(kind: 'bubble' | 'spark', x: number, y: number, vx: number, vy: number, color: string, r: number, life: number): void {
    this.fx.push({ kind, x, y, vx, vy, color, age: 0, life, r })
  }

  private drawFx(ctx: CanvasRenderingContext2D, dtMs: number): void {
    if (this.fx.length === 0) return
    const dt = dtMs / 1000
    const next: typeof this.fx = []
    ctx.save()
    for (const p of this.fx) {
      p.age += dtMs
      if (p.age >= p.life) continue
      const t = p.age / p.life
      const alpha = Math.max(0, 1 - t)
      p.x += p.vx * dt
      p.y += p.vy * dt
      ctx.globalAlpha = alpha
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color
        ctx.lineWidth = 2.5 * (1 - t * 0.5)
        ctx.beginPath()
        ctx.arc(p.x, p.y, 8 + p.r * t, 0, Math.PI * 2)
        ctx.stroke()
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = p.color
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      } else {
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * (1 - t * 0.4), 0, Math.PI * 2)
        ctx.fill()
      }
      next.push(p)
    }
    ctx.restore()
    this.fx = next
  }
}
