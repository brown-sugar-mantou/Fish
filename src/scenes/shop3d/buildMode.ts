import type * as THREE_NS from 'three'
import { ZONES, type Zone } from '../../data/types'
import { furnitureById, type FurnitureDef, type PlacedFurniture } from '../../data/furniture'
import { EconomyError } from '../../game/economy'
import { moveFurniture, placeFurniture, stowFurniture, type FurnitureSpot } from '../../game/furniture'
import type { Game } from '../../game/game'
import { buildHint, describeEconomyError, newFishId } from '../../game/shopActions'
import { instantiate } from './hallLoader'
import { buildInteractiveMachine3D, isCustomMachineModel } from './interactiveMachines'
import type { Point2 } from './layout'
import { canPlace, furniturePlacement, nearestMount, snap, type Rot } from './placement'

type THREE = typeof THREE_NS

/** What the scene drives while the player is building: placing furniture, tidying it, or laying tiles. */
export interface Builder {
  start(): void
  stop(): void
  hover(ev: { clientX: number; clientY: number }): void
  click(ev: { clientX: number; clientY: number; button: number }): void
  /** Left pointer down: immediately grab a placed piece for direct dragging. */
  down?(ev: { clientX: number; clientY: number; button: number }): boolean
  /** Left pointer up after dragging: drop the dragged piece in place. */
  up?(ev: { clientX: number; clientY: number; button: number }): void
  /** Mouse wheel while holding/placing: rotate 360° smoothly. Returns true if consumed. */
  wheel?(deltaY: number): boolean
  /** Returns true when the key was used. */
  key(ev: { key: string }): boolean
  /** For display tanks: which fish room the next tank belongs to. */
  setZone?(zone: Zone): void
}

/** What build mode needs from the 3D hall around it. */
export interface BuildContext {
  T: THREE
  scene: THREE_NS.Scene
  world: Map<string, THREE_NS.Object3D>
  game: Game
  marketOpen(): boolean
  /** The floor point under a pointer position, or null. */
  groundAt(ev: { clientX: number; clientY: number }): Point2 | null
  /** The uid of the placed furniture under a pointer position, or null. */
  pieceAt(ev: { clientX: number; clientY: number }): string | null
  /** The model standing for a placed piece (hidden while it is held). */
  modelOf(uid: string): THREE_NS.Object3D | undefined
  /** The saved furniture changed: show it and tell the page. */
  changed(): void
  say(text: string): void
  /** The mode ended by itself (the stock ran out, or Esc). */
  ended(): void
}

const ZONE_NAMES: Record<Zone, string> = { freshwater: '淡水', coral: '珊瑚礁', deepsea: '深海' }
const GOOD = 0x4cd47a
const BAD = 0xe85a5a

/**
 * Placing furniture from the stock (itemId) or tidying what is already placed (itemId null: pick a piece up, drop it
 * somewhere else, or put it away). A see-through copy follows the pointer, green where the piece may go and red where not.
 */
export class BuildMode implements Builder {
  private rot: Rot = 0
  private zone: Zone = 'freshwater'
  private ghost: THREE_NS.Object3D | null = null
  private ghostMaterials: THREE_NS.Material[] = []
  private holding: string | null = null
  private spot: FurnitureSpot | null = null
  private verdict: 'ok' | 'blocked' | 'bad-mount' = 'blocked'
  private shown = ''

  constructor(
    private readonly ctx: BuildContext,
    readonly itemId: string | null,
  ) {}

  start(): void {
    if (this.itemId) this.makeGhost(this.itemId)
  }

  stop(): void {
    this.dropGhost()
    this.release()
  }

  /** The pointer moved (or is about to click): follow it. */
  hover(ev: { clientX: number; clientY: number }): void {
    const itemId = this.positioning()
    const def = itemId ? furnitureById(itemId) : undefined
    const ground = this.ctx.groundAt(ev)
    if (!def || !ground) {
      this.spot = null
      if (this.ghost) this.ghost.visible = false
      return
    }
    this.spot = this.spotAt(def, ground)
    if (!this.spot) {
      if (this.ghost) this.ghost.visible = false
      return
    }
    const spotKey = `${itemId}|${this.spot.x}|${this.spot.z}|${this.spot.rot}|${this.spot.mount ?? ''}|${this.holding ?? ''}`
    if (spotKey === this.shown && this.ghost?.visible) return
    const candidate = this.candidate(def, this.spot)
    this.verdict = canPlace(def, candidate, this.others(), this.ctx.marketOpen(), !!this.ctx.game.save.worldMigrated)
    if (!this.ghost) return
    this.shown = spotKey
    const at = furniturePlacement(candidate)
    this.ghost.visible = true
    this.ghost.position.set(at.x, at.y ?? 0, at.z)
    this.ghost.rotation.y = at.rotY ?? 0
    this.tint(this.verdict === 'ok' ? GOOD : BAD)
  }

  /** A click: left places, drops or picks up; right puts a piece away (or lets go of the one in hand). */
  click(ev: { clientX: number; clientY: number; button: number }): void {
    if (ev.button === 2) return this.rightClick(ev)
    this.hover(ev) // a touch has no hover: use where it landed
    if (this.itemId === null && this.holding === null) {
      const uid = this.ctx.pieceAt(ev)
      if (uid) this.pickUp(uid)
      return
    }
    // One-click swap/replace: holding a new item from inventory and clicking an existing placed piece
    if (this.itemId !== null && this.holding === null) {
      const targetUid = this.ctx.pieceAt(ev)
      const target = targetUid ? this.ctx.game.save.furniture.find((p) => p.uid === targetUid) : undefined
      const newDef = furnitureById(this.itemId)
      if (target && newDef && newDef.kind !== 'wall') {
        const swapSpot: FurnitureSpot = {
          x: target.x,
          z: target.z,
          rot: target.rot,
          ...(newDef.tank ? { zone: this.zone } : {}),
        }
        const swapCheck = (save: Parameters<Parameters<Game['apply']>[0]>[0], c: PlacedFurniture) =>
          canPlace(newDef, c, save.furniture, this.ctx.marketOpen(), !!save.worldMigrated)
        try {
          const itemId = this.itemId
          const oldName = furnitureById(target.itemId)?.name ?? '原物件'
          this.ctx.game.apply((save) => {
            const stowed = stowFurniture(save, target.uid)
            return placeFurniture(stowed, itemId, swapSpot, newFishId(Date.now()), swapCheck)
          })
          this.ctx.say(`已將「${oldName}」收回庫存，並原位替換為「${newDef.name}」`)
          this.shown = ''
          this.ctx.changed()
          if ((this.ctx.game.save.furnitureStock[itemId] ?? 0) < 1) this.ctx.ended()
          return
        } catch {
          // fall through to normal placement if swap doesn't fit
        }
      }
    }
    const def = this.positioning() ? furnitureById(this.positioning() as string) : undefined
    if (!def) return
    if (!this.spot) return this.ctx.say(def.kind === 'wall' ? '靠近西邊牆上的掛點再點一下' : '這裡不能擺')
    if (this.verdict !== 'ok') return this.ctx.say(buildHint(this.verdict))
    const spot = this.spot
    const check = (save: Parameters<Parameters<Game['apply']>[0]>[0], c: PlacedFurniture) =>
      canPlace(def, c, save.furniture, this.ctx.marketOpen(), !!save.worldMigrated)
    try {
      if (this.holding) {
        const uid = this.holding
        this.ctx.game.apply((save) => moveFurniture(save, uid, spot, check))
        this.release()
        this.dropGhost()
      } else {
        const itemId = def.id
        this.ctx.game.apply((save) => placeFurniture(save, itemId, spot, newFishId(Date.now()), check))
        if ((this.ctx.game.save.furnitureStock[itemId] ?? 0) < 1) {
          this.ctx.changed()
          return this.ctx.ended()
        }
      }
    } catch (e) {
      return this.ctx.say(e instanceof EconomyError ? describeEconomyError(e) : '發生錯誤，請再試一次')
    }
    this.shown = ''
    this.ctx.changed()
  }

  /** Dynamic cursor & hover tooltip for build mode (grab / grabbing / place / swap / blocked). */
  inspect(ev: { clientX: number; clientY: number }): { cursor: string; tooltip: { name: string; sub: string } | null } {
    if (this.holding) {
      const p = this.ctx.game.save.furniture.find((x) => x.uid === this.holding)
      const def = p ? furnitureById(p.itemId) : undefined
      const ok = this.verdict === 'ok'
      return {
        cursor: ok ? 'grabbing' : 'not-allowed',
        tooltip: def
          ? { name: def.name, sub: ok ? '放開左鍵放置・滾輪／Q／E／R 360° 轉向' : '此處無法放置' }
          : null,
      }
    }
    const hoveredUid = this.ctx.pieceAt(ev)
    const hoveredPiece = hoveredUid ? this.ctx.game.save.furniture.find((p) => p.uid === hoveredUid) : undefined
    const hoveredDef = hoveredPiece ? furnitureById(hoveredPiece.itemId) : undefined
    if (this.itemId) {
      const def = furnitureById(this.itemId)
      if (hoveredDef && def && def.kind !== 'wall') {
        return {
          cursor: 'alias',
          tooltip: { name: hoveredDef.name, sub: `左鍵原位替換為「${def.name}」・右鍵取消` },
        }
      }
      const ok = this.verdict === 'ok'
      return {
        cursor: ok ? 'copy' : 'not-allowed',
        tooltip: def
          ? { name: def.name, sub: ok ? '左鍵放置・右鍵取消・滾輪／Q／E／R 360° 轉向' : '此處無法放置（右鍵取消）' }
          : null,
      }
    }
    if (hoveredDef) {
      return {
        cursor: 'grab',
        tooltip: { name: hoveredDef.name, sub: '按住左鍵拖拉移動・滾輪／R 360° 轉向・右鍵收回庫存' },
      }
    }
    return { cursor: 'default', tooltip: null }
  }

  /** Left pointer down: grab a placed piece immediately for direct dragging. */
  down(ev: { clientX: number; clientY: number; button: number }): boolean {
    if (ev.button !== 0 || this.itemId !== null || this.holding !== null) return false
    const uid = this.ctx.pieceAt(ev)
    if (!uid) return false
    this.pickUp(uid)
    this.hover(ev)
    return true
  }

  /** Left pointer up after dragging: drop the dragged piece where it landed. */
  up(ev: { clientX: number; clientY: number; button: number }): void {
    if (ev.button !== 0 || !this.holding) return
    this.click(ev)
  }

  /** Mouse wheel while holding/placing: rotate 360° in smooth 15° steps. */
  wheel(deltaY: number): boolean {
    if (!this.positioning()) return false
    const step = 1 / 6 // 15 degrees (1/6 of a 90° quarter turn)
    this.rotateBy(deltaY > 0 ? step : -step)
    return true
  }

  private rotateBy(delta: number): void {
    this.rot = (((this.rot + delta) % 4) + 4) % 4
    this.shown = ''
    if (this.spot) this.spot = { ...this.spot, rot: this.rot }
    this.refreshGhost()
  }

  /** R / E turns clockwise 15°, Q turns counter-clockwise 15° (full 360°), Esc leaves, Delete stows. */
  key(ev: { key: string }): boolean {
    const k = ev.key.toLowerCase()
    if (k === 'r' || k === 'e') {
      this.rotateBy(1 / 6)
      return true
    }
    if (k === 'q') {
      this.rotateBy(-1 / 6)
      return true
    }
    if (k === 'z' && this.positioning() && furnitureById(this.positioning() as string)?.tank) {
      this.setZone(ZONES[(ZONES.indexOf(this.zone) + 1) % ZONES.length])
      this.ctx.say(`這個缸放${ZONE_NAMES[this.zone]}的魚`)
      return true
    }
    if (k === 'escape') {
      if (this.holding) {
        this.release()
        this.dropGhost()
      } else this.ctx.ended()
      return true
    }
    if ((k === 'delete' || k === 'backspace') && this.holding) {
      this.stow(this.holding)
      return true
    }
    return false
  }

  /** Which fish room the next display tank belongs to (a tank already placed keeps its own). */
  setZone(zone: Zone): void {
    this.zone = zone
    if (this.spot && this.positioning() && furnitureById(this.positioning() as string)?.tank) this.spot = { ...this.spot, zone }
  }

  /** The item being positioned now: the stock item, or the piece in hand. */
  private positioning(): string | null {
    if (this.itemId) return this.itemId
    const held = this.holding ? this.ctx.game.save.furniture.find((p) => p.uid === this.holding) : undefined
    return held?.itemId ?? null
  }

  private others(): PlacedFurniture[] {
    return this.ctx.game.save.furniture.filter((p) => p.uid !== this.holding)
  }

  private spotAt(def: FurnitureDef, ground: Point2): FurnitureSpot | null {
    if (def.kind === 'wall') {
      const mount = nearestMount(ground)
      return mount ? { x: mount.x, z: mount.z, rot: 0, mount: mount.id } : null
    }
    const s = snap(ground)
    return { x: s.x, z: s.z, rot: this.rot, ...(def.tank ? { zone: this.zone } : {}) }
  }

  private candidate(def: FurnitureDef, spot: FurnitureSpot): PlacedFurniture {
    return { uid: this.holding ?? 'ghost', itemId: def.id, ...spot }
  }

  private pickUp(uid: string): void {
    const piece = this.ctx.game.save.furniture.find((p) => p.uid === uid)
    if (!piece) return
    this.holding = uid
    this.rot = piece.rot
    const model = this.ctx.modelOf(uid)
    if (model) model.visible = false
    this.makeGhost(piece.itemId)
    this.shown = ''
  }

  /** Put a held piece's own model back in view (it was hidden while the see-through copy stood in for it). */
  private release(): void {
    if (this.holding) {
      const model = this.ctx.modelOf(this.holding)
      if (model) model.visible = true
    }
    this.holding = null
  }

  private rightClick(ev: { clientX: number; clientY: number }): void {
    if (this.itemId !== null) {
      this.dropGhost()
      this.ctx.say('已取消擺放')
      this.ctx.ended()
      return
    }
    const uid = this.ctx.pieceAt(ev)
    if (uid) return this.stow(uid)
    if (this.holding) {
      this.release()
      this.dropGhost()
    }
  }

  private stow(uid: string): void {
    try {
      this.ctx.game.apply((save) => stowFurniture(save, uid))
    } catch (e) {
      return this.ctx.say(describeEconomyError(e))
    }
    if (this.holding === uid) {
      this.holding = null
      this.dropGhost()
    }
    this.ctx.changed()
    this.ctx.say('收回庫存了')
  }

  private ghostPadMat: THREE_NS.MeshBasicMaterial | null = null
  private ghostBorderMat: THREE_NS.LineBasicMaterial | null = null

  private makeGhost(itemId: string): void {
    this.dropGhost()
    const def = furnitureById(itemId)
    if (!def) return
    const T = this.ctx.T
    let model: THREE_NS.Object3D
    if (isCustomMachineModel(itemId)) {
      model = buildInteractiveMachine3D(T, itemId)
    } else {
      const src = this.ctx.world.get(def.file)
      if (!src) return
      model = instantiate(src, { id: 'ghost', file: def.file, x: 0, z: 0 })
    }

    const ghost = new T.Group()
    ghost.visible = false

    const toRemove: THREE_NS.Object3D[] = []
    model.traverse((o) => {
      if (o.userData.__toonOutline) toRemove.push(o)
    })
    for (const r of toRemove) r.removeFromParent()

    model.traverse((o) => {
      const m = o as THREE_NS.Mesh
      if (!m.isMesh || !m.material) return
      m.castShadow = false
      const own = (Array.isArray(m.material) ? m.material : [m.material]).map((mat) => {
        const c = mat.clone()
        c.transparent = true
        c.opacity = 0.65
        c.depthWrite = false
        this.ghostMaterials.push(c)
        return c
      })
      m.material = Array.isArray(m.material) ? own : own[0]
    })
    ghost.add(model)

    const fw = def.footprint?.w ?? 1.0
    const fd = def.footprint?.d ?? 1.0
    if (def.kind !== 'wall') {
      const padGeo = new T.PlaneGeometry(fw + 0.12, fd + 0.12)
      const padMat = new T.MeshBasicMaterial({
        color: GOOD,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        side: T.DoubleSide,
      })
      const pad = new T.Mesh(padGeo, padMat)
      pad.rotation.x = -Math.PI / 2
      pad.position.y = 0.03
      ghost.add(pad)
      this.ghostPadMat = padMat

      const borderGeo = new T.EdgesGeometry(new T.BoxGeometry(fw + 0.12, 0.04, fd + 0.12))
      const borderMat = new T.LineBasicMaterial({ color: GOOD, transparent: true, opacity: 0.95 })
      const border = new T.LineSegments(borderGeo, borderMat)
      border.position.y = 0.04
      ghost.add(border)
      this.ghostBorderMat = borderMat
    }

    this.ghost = ghost
    this.ctx.scene.add(ghost)
  }

  private refreshGhost(): void {
    if (!this.ghost || !this.spot) return
    const itemId = this.positioning()
    const def = itemId ? furnitureById(itemId) : undefined
    if (!def) return
    const candidate = this.candidate(def, this.spot)
    this.verdict = canPlace(def, candidate, this.others(), this.ctx.marketOpen(), !!this.ctx.game.save.worldMigrated)
    const at = furniturePlacement(candidate)
    this.ghost.position.set(at.x, at.y ?? 0, at.z)
    this.ghost.rotation.y = at.rotY ?? 0
    this.tint(this.verdict === 'ok' ? GOOD : BAD)
  }

  private tint(color: number): void {
    for (const m of this.ghostMaterials) {
      const std = m as THREE_NS.MeshStandardMaterial
      if (std.emissive) {
        std.emissive.setHex(color)
        std.emissiveIntensity = 0.55
      }
    }
    if (this.ghostPadMat) this.ghostPadMat.color.setHex(color)
    if (this.ghostBorderMat) this.ghostBorderMat.color.setHex(color)
  }

  private dropGhost(): void {
    this.ghost?.removeFromParent()
    this.ghost = null
    for (const m of this.ghostMaterials) m.dispose()
    this.ghostMaterials = []
    this.ghostPadMat?.dispose()
    this.ghostPadMat = null
    this.ghostBorderMat?.dispose()
    this.ghostBorderMat = null
    this.shown = ''
  }
}
