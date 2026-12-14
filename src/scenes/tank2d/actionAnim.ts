export type ActionPropKind = 'feed_can' | 'pet_glove' | 'net_scoop' | 'decor_splash' | 'photo_flash'

interface ActivePropAnim {
  kind: ActionPropKind
  x: number
  y: number
  age: number
  life: number
  foodId?: string
}

interface SinkingPellet {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
  size: number
  color: string
  age: number
  life: number
}

const FEED_COLORS: Record<string, { body: string; cap: string; pellet: string }> = {
  food_basic: { body: '#ff8fab', cap: '#ffd166', pellet: '#d99a4e' },
  food_grow: { body: '#ff9f43', cap: '#fff3d6', pellet: '#ff7043' },
  food_special: { body: '#7cd8ff', cap: '#ff8fab', pellet: '#ff6bd6' },
}

/**
 * Rich Canvas 2D animated tool props & falling pellets for the 2D aquarium interactions:
 * tilting feed canister + sinking pellets, patting heart glove, scrubbing sponge,
 * scooping fish net, glowing star wand, decor splash, and camera flash.
 */
export class TankActionAnimator {
  private anims: ActivePropAnim[] = []
  private pellets: SinkingPellet[] = []
  private pointer: { x: number; y: number } | null = null
  private activeTool: string = 'care'
  private isScrubbing = false
  private clock = 0

  setTool(tool: string): void {
    this.activeTool = tool
  }

  setPointer(p: { x: number; y: number } | null, scrubbing = false): void {
    this.pointer = p
    this.isScrubbing = scrubbing
  }

  triggerFeed(x: number, y: number, foodId: string): void {
    this.anims.push({ kind: 'feed_can', x, y: Math.max(46, y - 34), age: 0, life: 920, foodId })
    const palette = FEED_COLORS[foodId] ?? FEED_COLORS.food_basic
    for (let i = 0; i < 11; i++) {
      this.pellets.push({
        x: x + (Math.random() - 0.5) * 18,
        y: Math.max(24, y - 16) + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 26,
        vy: 36 + Math.random() * 28,
        phase: Math.random() * Math.PI * 2,
        size: 3.2 + Math.random() * 2.2,
        color: palette.pellet,
        age: 0,
        life: 2400 + Math.random() * 900,
      })
    }
  }

  triggerPet(x: number, y: number): void {
    this.anims.push({ kind: 'pet_glove', x, y, age: 0, life: 680 })
  }

  triggerNet(x: number, y: number): void {
    this.anims.push({ kind: 'net_scoop', x, y, age: 0, life: 720 })
  }

  triggerDecorSplash(x: number, y: number): void {
    this.anims.push({ kind: 'decor_splash', x, y, age: 0, life: 650 })
  }

  triggerPhotoFlash(w: number, h: number): void {
    this.anims.push({ kind: 'photo_flash', x: w / 2, y: h / 2, age: 0, life: 520 })
  }

  draw(ctx: CanvasRenderingContext2D, dtMs: number, w: number, h: number): void {
    this.clock += dtMs / 1000
    const dtSec = dtMs / 1000

    // 1. Draw gently sinking food pellets
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i]
      p.age += dtMs
      if (p.age >= p.life || p.y > h - 10) {
        this.pellets.splice(i, 1)
        continue
      }
      p.vx *= 0.96
      p.x += (p.vx + Math.sin(this.clock * 4.2 + p.phase) * 14) * dtSec
      p.y += p.vy * dtSec
      const alpha = Math.min(1, (p.life - p.age) / 450)
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.fillStyle = p.color
      ctx.strokeStyle = '#5a2e0e'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.72, Math.sin(p.phase + this.clock * 2) * 0.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }

    // 2. Draw one-shot interactive tool animations
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i]
      a.age += dtMs
      if (a.age >= a.life) {
        this.anims.splice(i, 1)
        continue
      }
      const t = a.age / a.life
      if (a.kind === 'feed_can') this.drawFeedCan(ctx, a.x, a.y, t, a.foodId ?? 'food_basic')
      else if (a.kind === 'pet_glove') this.drawPetGlove(ctx, a.x, a.y, t)
      else if (a.kind === 'net_scoop') this.drawNetScoop(ctx, a.x, a.y, t)
      else if (a.kind === 'decor_splash') this.drawDecorSplash(ctx, a.x, a.y, t)
      else if (a.kind === 'photo_flash') this.drawPhotoFlash(ctx, w, h, t)
    }

    // 3. Draw live cursor-following props for sponge (scrape) & star wand (tease)
    if (this.pointer) {
      if (this.activeTool === 'scrape' && this.isScrubbing) {
        this.drawSponge(ctx, this.pointer.x, this.pointer.y)
      } else if (this.activeTool === 'tease') {
        this.drawStarWand(ctx, this.pointer.x, this.pointer.y)
      }
    }
  }

  private drawFeedCan(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, foodId: string): void {
    const pal = FEED_COLORS[foodId] ?? FEED_COLORS.food_basic
    const alpha = t < 0.15 ? t / 0.15 : t > 0.78 ? (1 - t) / 0.22 : 1
    // Tilt forward to ~135° and shake 3 times to pour pellets
    const tilt = -2.15 + Math.sin(t * Math.PI * 6) * 0.22
    ctx.save()
    ctx.globalAlpha = Math.max(0, alpha)
    ctx.translate(x + 22, y)
    ctx.rotate(tilt)
    // Canister body
    ctx.fillStyle = pal.body
    ctx.strokeStyle = '#4a2335'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.roundRect(-14, -20, 28, 36, 7)
    ctx.fill()
    ctx.stroke()
    // Label stripe + fish dot
    ctx.fillStyle = '#fff9ee'
    ctx.fillRect(-13, -7, 26, 13)
    ctx.fillStyle = pal.pellet
    ctx.beginPath()
    ctx.arc(0, -0.5, 4.5, 0, Math.PI * 2)
    ctx.fill()
    // Cap
    ctx.fillStyle = pal.cap
    ctx.beginPath()
    ctx.roundRect(-16, -26, 32, 9, 4)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  private drawPetGlove(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    const alpha = t > 0.75 ? (1 - t) / 0.25 : 1
    const pat = Math.sin(t * Math.PI * 4) * 7
    ctx.save()
    ctx.globalAlpha = Math.max(0, alpha)
    ctx.translate(x + 14, y - 16 + pat)
    ctx.rotate(-0.25 + Math.sin(t * Math.PI * 4) * 0.18)
    ctx.fillStyle = '#ffd6e5'
    ctx.strokeStyle = '#7a2844'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // Little heart on palm
    ctx.fillStyle = '#ff4d79'
    ctx.font = 'bold 14px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('❤', 0, 1)
    ctx.restore()
  }

  private drawNetScoop(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    const alpha = t > 0.78 ? (1 - t) / 0.22 : 1
    const sweep = -0.9 + t * 1.65
    ctx.save()
    ctx.globalAlpha = Math.max(0, alpha)
    ctx.translate(x, y)
    ctx.rotate(sweep)
    // Handle
    ctx.strokeStyle = '#2d8a68'
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(14, 14)
    ctx.lineTo(44, 44)
    ctx.stroke()
    // Net hoop
    ctx.fillStyle = 'rgba(170, 245, 235, 0.48)'
    ctx.strokeStyle = '#247558'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(0, 0, 22, 16, -0.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  private drawDecorSplash(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    const alpha = 1 - t
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = '#a8f0ff'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(x, y, 12 + t * 44, 6 + t * 18, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  private drawPhotoFlash(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
    const flash = Math.max(0, 1 - t * 2.4)
    if (flash > 0) {
      ctx.save()
      ctx.fillStyle = `rgba(255, 252, 240, ${flash * 0.75})`
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
    }
    // Viewfinder frame shrink animation
    const pad = 26 + t * 18
    ctx.save()
    ctx.globalAlpha = Math.max(0, 1 - t)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2)
    ctx.restore()
  }

  private drawSponge(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const wobble = Math.sin(this.clock * 22) * 0.22
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(wobble)
    ctx.fillStyle = '#ffe066'
    ctx.strokeStyle = '#8a5a10'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.roundRect(-20, -13, 40, 26, 8)
    ctx.fill()
    ctx.stroke()
    // Sponge pores
    ctx.fillStyle = '#f2b82e'
    for (const [px, py] of [[-9, -4], [6, -5], [-3, 5], [10, 4]]) {
      ctx.beginPath()
      ctx.arc(px, py, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawStarWand(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const pulse = 1 + Math.sin(this.clock * 9) * 0.14
    ctx.save()
    ctx.translate(x, y)
    // Stick
    ctx.strokeStyle = '#ff8fab'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(4, 4)
    ctx.lineTo(30, 32)
    ctx.stroke()
    // Glowing star tip
    ctx.scale(pulse, pulse)
    ctx.fillStyle = '#ffe66d'
    ctx.strokeStyle = '#b8760b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 12 : 5.5
      const a = (i * Math.PI) / 5 - Math.PI / 2
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}
