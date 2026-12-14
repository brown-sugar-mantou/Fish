import { PerfOverlay, perfOverlayWanted } from './perfOverlay'
import type * as THREE_NS from 'three'
import type { GLTFLoader as GLTFLoaderType } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { assetUrl } from '../../data/assets'
import { SPECIES } from '../../data/species'
import type { Zone } from '../../data/types'
import type { Game } from '../../game/game'
import type { Scene } from '../types'
import { createBillboard, type Billboard } from './billboard'
import { CharacterSprite } from './characterSprite'
import { RIPPLE_MS, cursorCss, rippleAt } from '../../ui/cursors'
import {
  CAM_DIR,
  CAM_FOV,
  CAM_LIMITS,
  HALL_BOUNDS,
  SKIRT_MARGIN,
  HOTSPOTS,
  type Hotspot,
  INITIAL_TARGET,
  editableWorldIds,
  PLACEMENTS,
  SHOP,
  START,
  WORLD_FILES,
  clampDist,
  clampTarget,
  followStep,
  keyPanDelta,
  keyWalkDelta,
  zoomStep,
  nearestHotspot,
  labelScale,
  hotspotById,
  obstacleRects,
  panDelta,
  shadowRegion,
  type HotspotAction,
  tunnelNote,
} from './hall'
import { disposeWorld, instantiate, loadMore, loadWorld, materialsByName, waterVolumes } from './hallLoader'
import { buildShopRoom } from './shopRoom'
import { applyAnimeToonStyle } from './toonStyle'
import { JELLY_DURATION, jellyPose, type JellyKind } from './jelly'
import { moveToward, type Point2, type Rect } from './layout'
import { BuildMode, type Builder } from './buildMode'
import { TileMode } from './tileMode'
import { furnitureObstacles, furniturePlacement } from './placement'
import { GROUND_FILES, PLAZA_TARGET, RETILE_CELLS, cellKey, groundHeight, type Ground } from './plaza'
import { groundAt } from '../../game/furniture'
import { Bubbles, FishSwarm, ZONE_WATER, buildTankWater, distributeFish } from './tankWater'
import { tankSlots } from '../../game/tanks'
import { BASE_DISPLAY_CAP } from '../../data/economy'
import { furnitureById, isCuteModel } from '../../data/furniture'
import { CHARM_CAP, TUNNEL } from '../../data/furniture'
import { charmOf } from '../../game/furniture'
import { readyCoinsByZone } from '../../game/hints'
import { outfitKey, outfitsFor } from '../../data/outfits'
import {
  EMOTES, ENTRANCE, RUSH_EXTRA, SHOP_SPOT_INDEX, TIP_SPOT_INDEXES, VISITOR_COUNT, VISITOR_FILES, VISIT_SPOTS, charmLevel, seatSpots, visitSpots, visitorCount,
  createVisitor, rushActive, saleAmount, saleDue, stepVisitor, tipDue, type Visitor, type VisitorControl,
} from './visitors'
import { facingAfter, findPath, isFree, settle, slideMove } from './walk'

type THREE = typeof THREE_NS

/** What the 3D hall needs from the page around it. */
import { createSpeechTexture, pickVisitorLine } from './visitorSpeech'
import { describePropInteraction, runPropInteraction } from './propInteract'
import { QCharEngine, type QCharAction, type QCharRig } from './qCharEngine'
import { groundCharacter, refreshShadows, useStaticShadows } from './staticShadows'
import { dayNightAt } from './dayNight'
import { NightLightController } from './nightLighting'
import { INTERACTIVE_MACHINE_MAP, buildInteractiveMachine3D, isCustomMachineModel } from './interactiveMachines'
import { effectiveHour, type TimeOverride } from '../../game/clock'
import { STAFF_CATALOG } from '../../game/extras'

export interface Shop3DHooks {
  /** The keeper reached a hotspot and its action should happen (open the shop, open a tank...). */
  act(action: HotspotAction): void
  /** Show a short message to the player. */
  say(message: string): void
  /** 3D cannot be shown on this device (no WebGL, nothing loaded); the page should fall back to 2D. */
  unavailable(): void
  /** Furniture was placed, moved or put away: refresh the page's numbers. */
  built(): void
  /** Build mode ended on its own (the stock ran out, or Esc). */
  buildEnded(): void
  /** Hover tooltip for furniture/buildings in 3D view. */
  onHoverInfo?(info: { name: string; sub: string; x: number; y: number } | null): void
  /** Open the first-person 3D interactive minigame modal for one of the 4 facilities. */
  openMachine?(kind: 'claw' | 'feed' | 'coin_press' | 'photo_booth'): void
  /** Nearest placed interactive facility within reach (renders the prominent bottom Interact button). */
  nearMachine?(info: { kind: 'claw' | 'feed' | 'coin_press' | 'photo_booth'; label: string; icon: string; cost: number } | null): void
  /** The thing E would use from where the keeper stands (its name), or null when nothing is within reach. */
  near?(label: string | null): void
}

const WALK_SPEED = 2.6 // metres per second
const RUN_SPEED = 4.2 // with Shift held
/** How near the keeper must stand to a hotspot for E to use it. */
const REACH = 2.2
const CURSOR_HAND = cursorCss('hand')
const CURSOR_GRABBING = cursorCss('grabbing')
const CURSOR_BUILD = cursorCss('build')
const KEEPER_HEIGHT = { full: 1.25, legacy: 0.95 }
const PENGUIN_HEIGHT = { full: 1.25, legacy: 0.85 }
const PENGUIN_AT: Point2 = { x: SHOP.x, z: SHOP.z - 0.55 }
const BIG_TANK_FISH = 6
const VISITOR_SPEED = 1.3
const DEFAULT_KEEPER = 'keeper_01'
const TAP_SLOP_PX = 8
const WARM = 0xfff1e2 // multiplied into the 2D characters so they sit in the room's light

interface Runtime {
  T: THREE
  renderer: THREE_NS.WebGLRenderer
  scene: THREE_NS.Scene
  camera: THREE_NS.PerspectiveCamera
  raycaster: THREE_NS.Raycaster
  keeper: Billboard
  keeper3d: QCharRig
  keeperSprite: CharacterSprite
  keeperSpeech: THREE_NS.Sprite
  penguinSprite: CharacterSprite
  billboards: Billboard[]
  hitBoxes: THREE_NS.Mesh[]
  /** The ring that shows where a tap sent the keeper. */
  ripple: THREE_NS.Mesh
  swarms: { zone: Zone; swarm: FishSwarm }[]
  bubbles: Bubbles[]
  labels: Map<string, { set(text: string): void; text: string }>
  visitors: { amp: number; state: Visitor; preset: Record<string, unknown>; rig3d: QCharRig | null; yaw: number; action: QCharAction; actionUntil: number; displayName: string; emote: THREE_NS.Sprite; emoteUntil: number; speech: THREE_NS.Sprite; speechUntil: number; nextSpeechAt: number; extra: boolean; charmRank: number; active: boolean; leaving: boolean }[]
  staff3d: Map<string, { id: string; name: string; role: string; rig: QCharRig; pos: Point2; target: Point2; yaw: number; waitUntil: number; action: QCharAction }>
  visitorControl: VisitorControl
  textures: Map<string, THREE_NS.Texture>
  texturesInFlight: Map<string, Array<{ ok: (t: THREE_NS.Texture) => void; err?: () => void }>>
  world: Map<string, THREE_NS.Object3D>
  /** Replaced (by a new array) whenever the market opens, so the path finder rebuilds its grid. */
  obstacles: Rect[]
  /** Where visitors may stop now (the market's spots only once it is open). */
  spots: readonly Point2[]
  /** The models that only show while the market is closed (fences) or open (stalls). */
  marketModels: { closed: THREE_NS.Object3D[]; open: THREE_NS.Object3D[] }
  marketOpen: boolean
  /** What the player placed, by uid: the model standing in the scene, cached world Box3 for fast picking, and the spot it was built for. */
  furniture: Map<string, { obj: THREE_NS.Object3D; key: string; box: THREE_NS.Box3 }>
  /** The placed furniture last built (and the market state), so nothing is rebuilt while it is unchanged. */
  furnitureSig: string
  /** Files being fetched for newly placed furniture, and files that failed (not tried again). */
  furnitureLoading: boolean
  furnitureFailed: Set<string>
  /** The ground tile standing on each re-tilable plaza cell (key "x,z"). */
  tiles: Map<string, { obj: THREE_NS.Object3D; ground: Ground }>
  /** The water, bubbles and fish of each placed display tank, by furniture uid. */
  /** The name tags floating over the hotspots (resized with the camera distance). */
  labelSprites: THREE_NS.Sprite[]
  tankRigs: Map<string, { zone: Zone; water: THREE_NS.Group; layer: THREE_NS.Group; bubbles: Bubbles; swarm: FishSwarm }>
  /** The ocean tunnel's water: where it is, and which zone's colour it wears now (null until first built). */
  tunnel: { volumes: THREE_NS.Box3[]; glowAt: THREE_NS.Vector3; glow: THREE_NS.PointLight | null; zone: Zone | null }
  Loader: typeof GLTFLoaderType
  sun: THREE_NS.DirectionalLight
  hemi: THREE_NS.HemisphereLight
  lastDayNightAt: number
  /** The shadow region last applied, so the shadow box is only rebuilt when it changes. */
  sunAt: { x: number; z: number; half: number }
  frustum: THREE_NS.Frustum
  projScreenMatrix: THREE_NS.Matrix4
  tmpSphere: THREE_NS.Sphere
  tmpCamDir: THREE_NS.Vector3
  tmpCamLook: THREE_NS.Vector3
}

export class Shop3DScene implements Scene {
  readonly id = 'aquarium3d' as const
  private host: HTMLElement | null = null
  /** Speed readout, only with ?perf=1 in the address. */
  private perf: PerfOverlay | null = null
  private rt: Runtime | null = null
  private observer: ResizeObserver | null = null
  private raf = 0
  private running = false
  private disposed = false
  private lastTime = 0
  private clock = 0
  private lastSync = 0
  private lastTipAt = 0
  private lastSaleAt = 0
  private rush = false
  private pos: Point2 = { ...START }
  private route: Point2[] = []
  private pending: HotspotAction | null = null
  private walked = 0
  /** How much of the walking motion the keeper shows now (eases in and out). */
  private keeperAmp = 0
  private facing: 1 | -1 = 1
  private avatarShown: string | null = null
  private camTarget: Point2 = { ...INITIAL_TARGET }
  private camDist: number = CAM_LIMITS.initialDist
  private camYaw = Math.atan2(CAM_DIR.x, CAM_DIR.z)
  private camPitch = Math.atan2(CAM_DIR.y, Math.hypot(CAM_DIR.x, CAM_DIR.z))
  /** The camera trails the keeper while this is on; dragging the map or the keys turn it off, a tap to walk (or F) turns it back on. */
  private follow = true
  private keysHeld = new Set<string>()
  private sprint = false
  private rippleAge = RIPPLE_MS
  private hoverAt = 0
  private cursor = ''
  private nearLabel: string | null = null
  private nearAt = 0
  private sized = false
  private pointers = new Map<number, Point2>()
  private downAt: Point2 | null = null
  private dragged = false
  private rightDown = false
  private pinchSpan = 0
  private build: Builder | null = null
  private buildZone: Zone = 'freshwater'
  /** A build mode asked for while the models were still loading. */
  private pendingBuild: { itemId: string | null } | null = null
  private lampStates = new Map<string, boolean>()
  private nightLights = new NightLightController()
  private timeOverride: TimeOverride = 'auto'
  private businessClosed = false
  private closedSign: THREE_NS.Sprite | null = null
  private propCooldowns = new Map<string, number>()
  /** Furniture in the middle of a jelly motion (dropped in or tapped): seconds in, and its resting height and scale. */
  private jellies = new Map<string, { kind: JellyKind; t: number; baseY: number; baseSX: number; baseSY: number; baseSZ: number }>()
  private sitting: { x: number; z: number; y: number } | null = null
  private keeperSpeechUntil = 0
  private visitorChatAt = 0
  private keeperYaw = 0
  private keeperAction: QCharAction = 'idle'
  private keeperActionUntil = 0
  private showUntil = 0
  private showCooldownAt = 0
  private lastStaffCleanAt = 0
  /** Waiting for the first drawn frame (or a failure); null once it has happened. */
  private readyWaiters: (() => void)[] | null = []

  constructor(
    private readonly game: Game,
    private readonly hooks: Shop3DHooks,
  ) {}

  mount(container: HTMLElement): void {
    const host = document.createElement('div')
    host.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:linear-gradient(180deg,#bfe3f2 0%,#dff1f2 55%,#f3ecd9 100%)'
    container.appendChild(host)
    this.host = host
    if (perfOverlayWanted(location.search)) this.perf = new PerfOverlay(host)
    if (import.meta.env.DEV) (window as unknown as { __hall?: Shop3DScene }).__hall = this // for screenshots while developing
    window.addEventListener('keydown', this.onCamKey)
    window.addEventListener('keyup', this.onCamKey)
    window.addEventListener('blur', this.onBlur)
    void this.init().catch((e) => this.fail(e))
  }

  onReady(done: () => void): void {
    if (this.readyWaiters) this.readyWaiters.push(done)
    else done()
  }

  private markReady(): void {
    const waiters = this.readyWaiters
    if (!waiters) return
    this.readyWaiters = null
    waiters.forEach((w) => w())
  }

  /** Look at a point of the hall from a distance (the camera direction stays fixed). */
  focus(target: Point2, dist: number = this.camDist): void {
    this.follow = false // the camera stays where it was told to look
    this.camTarget = clampTarget(target)
    this.camDist = clampDist(dist)
  }

  /** Rebuild the 3D keeper model in-place after customizing appearance in CharacterCreator3D. */
  reloadKeeper3D(): void {
    const rt = this.rt
    if (!rt) return
    rt.scene.remove(rt.keeper3d.root)
    rt.keeper3d.dispose()
    const cfg = (this.game.save.player as { qChar?: Record<string, unknown> }).qChar ?? QCharEngine.PRESETS[0]
    const next = QCharEngine.build(rt.T, cfg, 'game')
    next.root.position.set(this.pos.x, groundHeight(this.pos.x, this.pos.z), this.pos.z)
    next.root.rotation.y = this.keeperYaw
    groundCharacter(rt.T, next.root)
    rt.scene.add(next.root)
    rt.keeper3d = next
  }

  /** Trigger a 20-second Aquarium Show: visitors cheer & take photos, plus +35 box-office coins (60s cooldown). */
  startShow(): void {
    const rt = this.rt
    if (!rt) return
    const now = Date.now()
    if (now < this.showCooldownAt) {
      const left = Math.ceil((this.showCooldownAt - now) / 1000)
      this.hooks.say(`表演秀籌備中，請再等 ${left} 秒喔！`)
      return
    }
    this.showCooldownAt = now + 60_000
    this.showUntil = this.clock + 20
    this.keeperAction = 'cheer'
    this.keeperActionUntil = this.clock + 4
    this.sayAboveKeeper('🎪 水族館主題表演秀開始囉！大家一起歡呼吧！', 4.5)
    for (const v of rt.visitors) {
      if (!v.active) continue
      v.action = Math.random() < 0.65 ? 'cheer' : 'photo'
      v.actionUntil = this.clock + 18
    }
    this.game.apply((save) => ({ ...save, player: { ...save.player, coins: save.player.coins + 35 } }))
    this.hooks.built()
    this.hooks.say('🎪 水族館表演秀熱烈開演！全場遊客歡呼拍照，門票額外收入 +35 金幣！')
  }

  /** Where a floor point shows on the page (client pixels), for tests and screenshots; null before the hall is ready. */
  project(x: number, z: number, y: number = 0): Point2 | null {
    const rt = this.rt
    if (!rt) return null
    const rect = rt.renderer.domElement.getBoundingClientRect()
    const v = new rt.T.Vector3(x, y, z).project(rt.camera)
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, z: rect.top + ((1 - v.y) / 2) * rect.height }
  }

  start(): void {
    this.running = true
    this.kick()
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  unmount(): void {
    this.disposed = true
    window.removeEventListener('keydown', this.onCamKey)
    window.removeEventListener('keyup', this.onCamKey)
    window.removeEventListener('blur', this.onBlur)
    this.stopBuild()
    this.stop()
    this.observer?.disconnect()
    this.observer = null
    const rt = this.rt
    this.rt = null
    if (rt) {
      const c = rt.renderer.domElement
      c.removeEventListener('pointerdown', this.onDown)
      c.removeEventListener('pointermove', this.onMove)
      c.removeEventListener('pointerup', this.onUp)
      c.removeEventListener('pointercancel', this.onCancel)
      c.removeEventListener('wheel', this.onWheel)
      c.removeEventListener('contextmenu', this.onContext)
      rt.swarms.forEach((s) => s.swarm.dispose())
      rt.bubbles.forEach((b) => b.dispose())
      rt.tankRigs.forEach((r) => {
        r.swarm.dispose()
        r.bubbles.dispose()
      })
      rt.billboards.forEach((b) => b.dispose())
      rt.scene.traverse((o) => {
        const m = o as THREE_NS.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE_NS.Material | THREE_NS.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => { if (!x.userData?.__sharedMaterial) x.dispose() })
        else if (mat && !mat.userData?.__sharedMaterial) mat.dispose()
      })
      this.nightLights.dispose()
      disposeWorld(rt.world)
      rt.textures.forEach((t) => t.dispose())
      rt.renderer.forceContextLoss?.()
      rt.renderer.dispose()
      c.remove()
    }
    this.perf?.dispose()
    this.perf = null
    this.host?.remove()
    this.host = null
    this.pointers.clear()
  }

  /** Walk the keeper to a world coordinate and follow them with the camera. */
  goTo(x: number, z: number): void {
    const rt = this.rt
    if (!rt) return
    this.follow = true
    this.pending = null
    this.route = findPath(this.pos, { x, z }, rt.obstacles, HALL_BOUNDS)
  }

  /** Place furniture from the stock; null leaves build mode. */
  setBuildMode(itemId: string | null): void {
    this.stopBuild()
    if (itemId !== null) this.startBuild(itemId)
  }

  /** Tidy up the placed furniture. */
  setOrganizeMode(): void {
    this.stopBuild()
    this.startBuild(null)
  }

  /** Lay this tile on plaza cells the player clicks; null leaves the mode. */
  setTileMode(ground: Ground | null): void {
    this.stopBuild()
    if (ground === null) return
    const rt = this.rt
    if (!rt) return
    this.route = []
    this.pending = null
    this.focus(PLAZA_TARGET, 22)
    this.build = new TileMode(
      {
        T: rt.T,
        scene: rt.scene,
        game: this.game,
        groundAt: (ev) => this.floorPoint(rt, ev),
        changed: () => {
          this.syncGround()
          this.hooks.built()
        },
        say: (text) => this.hooks.say(text),
        ended: () => {
          this.stopBuild()
          this.hooks.buildEnded()
        },
      },
      ground,
    )
    this.build.start()
    window.addEventListener('keydown', this.onKey)
    rt.renderer.domElement.style.cursor = CURSOR_BUILD
  }

  /** The floor point under a pointer position, or null. */
  private floorPoint(rt: Runtime, ev: { clientX: number; clientY: number }): Point2 | null {
    const rect = rt.renderer.domElement.getBoundingClientRect()
    const ndc = new rt.T.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    rt.raycaster.setFromCamera(ndc, rt.camera)
    const at = new rt.T.Vector3()
    return rt.raycaster.ray.intersectPlane(new rt.T.Plane(new rt.T.Vector3(0, 1, 0), 0), at) ? { x: at.x, z: at.z } : null
  }

  /** Which fish room the next display tank belongs to. */
  setBuildZone(zone: Zone): void {
    this.buildZone = zone
    this.build?.setZone?.(zone)
  }

  private startBuild(itemId: string | null): void {
    const rt = this.rt
    if (!rt) {
      this.pendingBuild = { itemId }
      return
    }
    if (itemId !== null && !isCustomMachineModel(itemId)) {
      const def = furnitureById(itemId)
      if (def && !this.ensureLoaded(rt, [def.file], () => this.startBuild(itemId))) return
    }
    this.route = []
    this.pending = null
    this.focus(PLAZA_TARGET, 18)
    this.build = new BuildMode(
      {
        T: rt.T,
        scene: rt.scene,
        world: rt.world,
        game: this.game,
        marketOpen: () => rt.marketOpen,
        groundAt: (ev) => this.floorPoint(rt, ev),
        pieceAt: (ev) => this.furnitureAt(ev),
        modelOf: (uid) => rt.furniture.get(uid)?.obj,
        changed: () => {
          this.syncFurniture()
          this.hooks.built()
        },
        say: (text) => this.hooks.say(text),
        ended: () => {
          this.stopBuild()
          this.hooks.buildEnded()
        },
      },
      itemId,
    )
    this.build.setZone?.(this.buildZone)
    this.build.start()
    window.addEventListener('keydown', this.onKey)
    rt.renderer.domElement.style.cursor = CURSOR_BUILD
  }

  private stopBuild(): void {
    this.pendingBuild = null
    if (!this.build) return
    this.build.stop()
    this.build = null
    window.removeEventListener('keydown', this.onKey)
    if (this.rt) this.rt.renderer.domElement.style.cursor = ''
  }

  private onKey = (ev: KeyboardEvent): void => {
    const target = ev.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
    if (this.build?.key(ev)) ev.preventDefault()
  }

  /**
   * W A S D walk the keeper (Shift runs), the arrow keys pan the camera while held, F makes the camera follow the
   * keeper again, E or Space uses the nearest thing. Nothing happens while a dialog is open or something is being typed in.
   */
  private onCamKey = (ev: KeyboardEvent): void => {
    this.sprint = ev.shiftKey
    const target = ev.target as HTMLElement | null
    const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
    const key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key
    if (ev.type === 'keyup') {
      this.keysHeld.delete(key)
      return
    }
    if (typing || ev.ctrlKey || ev.metaKey || ev.altKey) return
    if (!this.running || document.querySelector('[role="dialog"]')) return
    if (key === 'f') {
      this.follow = true
      return
    }
    if (key === '+' || key === '=' || key === '-' || key === '_') {
      this.camDist = zoomStep(this.camDist, key === '+' || key === '=' ? 1 : -1)
      return
    }
    if (key === 'e' || (key === ' ' && target?.tagName !== 'BUTTON')) {
      if (key === ' ') ev.preventDefault()
      if (!ev.repeat) this.interact()
      return
    }
    if (['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      this.keysHeld.add(key)
      if (key.startsWith('Arrow')) ev.preventDefault()
    }
  }

  /** E: go to the nearest thing within reach and use it. */
  private interact(): void {
    let bestMachine: { kind: 'claw' | 'feed' | 'coin_press' | 'photo_booth' } | null = null
    let bestD = 2.8
    for (const p of this.game.save.furniture) {
      const m = INTERACTIVE_MACHINE_MAP[p.itemId]
      if (!m) continue
      const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z)
      if (d < bestD) {
        bestD = d
        bestMachine = m
      }
    }
    if (bestMachine && this.hooks.openMachine) {
      this.hooks.openMachine(bestMachine.kind)
      return
    }
    const spot = nearestHotspot(this.pos, REACH)
    if (!spot) {
      this.hooks.say('附近沒有可以互動的東西')
      return
    }
    this.walkTo(spot.stand, spot.action)
  }

  private onBlur = (): void => {
    this.keysHeld.clear()
    this.sprint = false
  }

  private onContext = (ev: Event): void => {
    ev.preventDefault() // right-click drag orbits the 3D camera (and stows furniture in build mode), never opens browser menu
  }

  private fail(e: unknown): void {
    if (this.disposed) return
    console.warn('3D hall unavailable', e)
    if (this.host) {
      this.host.textContent = '這個裝置無法顯示 3D 畫面，先用 2D 魚缸吧。'
      this.host.style.cssText += ';display:flex;align-items:center;justify-content:center;color:var(--ink);text-align:center;padding:24px'
    }
    this.markReady()
    this.hooks.say('這個裝置無法顯示 3D 畫面')
    this.hooks.unavailable()
  }

  private async init(): Promise<void> {
    const [T, { GLTFLoader }] = await Promise.all([
      import('three'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
    ])
    if (this.disposed || !this.host) return
    const world = await loadWorld(T, GLTFLoader, WORLD_FILES, (f) => assetUrl(`models/${f}`))
    if (this.disposed || !this.host) {
      disposeWorld(world) // unmounted while the models loaded: nothing else was allocated yet
      return
    }

    const smooth = this.qualityMode === 'smooth'
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, smooth ? 1.2 : 1.5))
    renderer.shadowMap.enabled = !smooth
    renderer.shadowMap.type = T.PCFShadowMap
    useStaticShadows(renderer) // drawn once, then only when the shadow region or the hall changes (refreshShadows)
    const canvas = renderer.domElement
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
    this.host.appendChild(canvas)

    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(CAM_FOV, 1, 0.5, 140)
    const hemi = new T.HemisphereLight(0xf0f7ff, 0xe3d2b8, 1.6)
    scene.add(hemi)
    const sun = new T.DirectionalLight(0xfff0d6, 2.3)
    sun.castShadow = !smooth
    sun.shadow.mapSize.set(1536, 1536)
    sun.shadow.bias = -0.0005
    sun.shadow.normalBias = 0.03
    Object.assign(sun.shadow.camera, { near: 2, far: 90 }) // the box itself follows the camera (see updateSun)
    scene.add(sun, sun.target)

    // sea and a rim of sand all round the hall, so a camera at the edge sees scenery and not the page behind the canvas
    const cx = (HALL_BOUNDS.minX + HALL_BOUNDS.maxX) / 2
    const cz = (HALL_BOUNDS.minZ + HALL_BOUNDS.maxZ) / 2
    const flat = (w: number, d: number, color: number, y: number) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ color, roughness: 1 }))
      m.rotation.x = -Math.PI / 2
      m.position.set(cx, y, cz)
      m.raycast = () => {}
      scene.add(m)
    }
    const hallW = HALL_BOUNDS.maxX - HALL_BOUNDS.minX
    const hallD = HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ
    flat(hallW + 2 * SKIRT_MARGIN, hallD + 2 * SKIRT_MARGIN, 0x73b4cf, -0.12)
    flat(hallW + 3, hallD + 3, 0xefe3c6, -0.06)

    const ripple = new T.Mesh(
      new T.RingGeometry(0.34, 0.5, 40),
      new T.MeshBasicMaterial({ color: 0x4cc3c9, transparent: true, depthWrite: false, side: T.DoubleSide }),
    )
    ripple.rotation.x = -Math.PI / 2
    ripple.renderOrder = 5
    ripple.visible = false
    ripple.raycast = () => {}
    scene.add(ripple)

    // Dynamic Aquarium Name Signboard mounted on the main plaza archway (gate_main at x: 0, z: 3)
    const signCanvas = document.createElement('canvas')
    signCanvas.width = 1024
    signCanvas.height = 256
    const signCtx = signCanvas.getContext('2d')
    const signTex = new T.CanvasTexture(signCanvas)
    signTex.colorSpace = T.SRGBColorSpace
    const drawGateSign = (owner: string) => {
      if (!signCtx) return
      const clean = (owner || '').trim()
      const label = !clean ? '療癒水族館' : clean.includes('水族館') ? clean : `${clean}的水族館`
      signCtx.clearRect(0, 0, 1024, 256)
      // Ocean navy rounded frame + cream inner plate
      signCtx.fillStyle = '#2e5484'
      signCtx.beginPath()
      signCtx.roundRect(10, 10, 1004, 236, 44)
      signCtx.fill()
      signCtx.fillStyle = '#faf6ec'
      signCtx.beginPath()
      signCtx.roundRect(28, 28, 968, 200, 32)
      signCtx.fill()
      // Mint wave underline
      signCtx.strokeStyle = '#56b8b8'
      signCtx.lineWidth = 8
      signCtx.beginPath()
      signCtx.moveTo(120, 190)
      signCtx.quadraticCurveTo(316, 172, 512, 190)
      signCtx.quadraticCurveTo(708, 208, 904, 190)
      signCtx.stroke()
      // Aquarium title text
      signCtx.fillStyle = '#20384c'
      signCtx.font = 'bold 84px system-ui, -apple-system, "Noto Sans TC", sans-serif'
      signCtx.textAlign = 'center'
      signCtx.textBaseline = 'middle'
      signCtx.fillText(`🐟 ${label} 🐟`, 512, 118)
      signTex.needsUpdate = true
    }
    drawGateSign(this.game.save.player.name)
    const gateSign = new T.Mesh(
      new T.BoxGeometry(4.4, 1.15, 0.16),
      [
        new T.MeshStandardMaterial({ color: 0x2e5484, roughness: 0.6 }),
        new T.MeshStandardMaterial({ color: 0x2e5484, roughness: 0.6 }),
        new T.MeshStandardMaterial({ color: 0x2e5484, roughness: 0.6 }),
        new T.MeshStandardMaterial({ color: 0x2e5484, roughness: 0.6 }),
        new T.MeshBasicMaterial({ map: signTex }),
        new T.MeshStandardMaterial({ color: 0x2e5484, roughness: 0.6 }),
      ],
    )
    gateSign.position.set(0, 3.95, 3.28)
    gateSign.raycast = () => {}
    scene.add(gateSign)

    const textures = new Map<string, THREE_NS.Texture>()
    const keeper = createBillboard(T, { tint: WARM, shadow: 0.28 })
    const penguin = createBillboard(T, { tint: WARM, shadow: 0.25 })
    const load = (f: string, ok: (t: THREE_NS.Texture) => void, err?: () => void) => this.texture(rt, f, ok, err)
    const marketOpen = this.game.save.market
    const keeperSpeech = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false }))
    keeperSpeech.visible = false
    keeperSpeech.renderOrder = 13
    scene.add(keeperSpeech)
    const keeperCfg = (this.game.save.player as { qChar?: Record<string, unknown> }).qChar ?? QCharEngine.PRESETS[0]
    const keeper3d = QCharEngine.build(T, keeperCfg, 'game')
    keeper3d.root.position.set(this.pos.x, groundHeight(this.pos.x, this.pos.z), this.pos.z)
    groundCharacter(T, keeper3d.root)
    scene.add(keeper3d.root)
    keeper.root.visible = false
    const rt: Runtime = {
      T, renderer, scene, camera,
      raycaster: new T.Raycaster(),
      keeper,
      keeper3d,
      keeperSprite: new CharacterSprite(keeper, KEEPER_HEIGHT, load),
      keeperSpeech,
      penguinSprite: new CharacterSprite(penguin, PENGUIN_HEIGHT, load),
      billboards: [],
      hitBoxes: [],
      ripple,
      swarms: [],
      bubbles: [],
      labels: new Map(),
      visitors: [],
      staff3d: new Map(),
      visitorControl: {
        choose: (from) => {
          // in a rush many head for the counter to buy something
          const toShop = Math.random() < (this.rush ? 0.4 : 0.1)
          const spots = rt.spots
          const spot = toShop ? VISIT_SPOTS[SHOP_SPOT_INDEX] : spots[Math.floor(Math.random() * spots.length)]
          return findPath(from, spot, rt.obstacles, HALL_BOUNDS)
        },
        idle: () => 3000 + Math.random() * 5000,
      },
      textures,
      texturesInFlight: new Map(),
      world,
      obstacles: obstacleRects(marketOpen, !!this.game.save.worldMigrated),
      spots: visitSpots(marketOpen),
      marketModels: { closed: [], open: [] },
      marketOpen,
      furniture: new Map(),
      furnitureSig: '',
      furnitureLoading: false,
      furnitureFailed: new Set(),
      tiles: new Map(),
      tankRigs: new Map(),
      labelSprites: [],
      tunnel: { volumes: [], glowAt: new T.Vector3(), glow: null, zone: null },
      Loader: GLTFLoader,
      sun,
      hemi,
      lastDayNightAt: 0,
      sunAt: { x: NaN, z: NaN, half: 0 },
      frustum: new T.Frustum(),
      projScreenMatrix: new T.Matrix4(),
      tmpSphere: new T.Sphere(new T.Vector3(), 1.4),
      tmpCamDir: new T.Vector3(CAM_DIR.x, CAM_DIR.y, CAM_DIR.z).normalize(),
      tmpCamLook: new T.Vector3(),
    }
    rt.billboards.push(rt.keeper)

    // the shop: walls and porthole made of the hall's own wall materials (floor: the lobby tile under it)
    scene.add(buildShopRoom(T, materialsByName(world.values())))

    // the building
    const skipEditable = this.game.save.worldMigrated ? editableWorldIds() : null
    for (const p of PLACEMENTS) {
      if (skipEditable && skipEditable.has(p.id)) continue
      const src = world.get(p.file)
      if (!src) continue // this file failed to load: the hall shows without it
      const obj = instantiate(src, p)
      applyAnimeToonStyle(T, obj, { outline: false })
      scene.add(obj)
      const tile = RETILE_CELLS.find((c) => p.id === `plaza_${c.ground}_${c.x}_${c.z}`)
      if (tile) rt.tiles.set(cellKey(tile), { obj, ground: tile.ground })
      if (p.market) {
        obj.visible = (p.market === 'open') === marketOpen
        rt.marketModels[p.market].push(obj)
      }
      const waterZone = p.zone ?? p.waterZone
      if (!waterZone) continue
      const volumes = waterVolumes(T, obj).map((v) => v.box)
      const kind = waterZone === 'deepsea' ? 'cylinder' : 'box'
      if (p.id === 'hall_tunnel') {
        // the tunnel's water follows the save (bought or not), so it is built by syncTunnel
        const facing = p.rotY ?? 0
        const mid = volumes.reduce((c, v) => c.add(v.getCenter(new T.Vector3())), new T.Vector3()).divideScalar(Math.max(1, volumes.length))
        rt.tunnel.volumes = volumes
        rt.tunnel.glowAt.set(mid.x + Math.sin(facing) * 0.8, mid.y + 0.4, mid.z + Math.cos(facing) * 0.8)
        continue
      }
      const water = buildTankWater(T, volumes, waterZone, kind)
      scene.add(water)
      // the water throws a soft glow of its own colour into the room
      const glow = new T.PointLight(ZONE_WATER[waterZone], 2.2, 4.5, 2)
      const mid = volumes.reduce((c, v) => c.add(v.getCenter(new T.Vector3())), new T.Vector3()).divideScalar(Math.max(1, volumes.length))
      const facing = p.rotY ?? 0 // the glow sits 0.8 m in front of the tank
      glow.position.set(mid.x + Math.sin(facing) * 0.8, mid.y + 0.4, mid.z + Math.cos(facing) * 0.8)
      scene.add(glow)
      rt.bubbles.push(new Bubbles(T, water, volumes))
      if (!p.zone) continue // water only: no fish live here yet
      const layer = new T.Group()
      scene.add(layer)
      const capacity = kind === 'cylinder' ? volumes.length : BIG_TANK_FISH
      rt.swarms.push({
        zone: p.zone,
        swarm: new FishSwarm(T, layer, volumes, capacity, (file, ready) => this.texture(rt, `fish/${file}`, ready)),
      })
    }

    // things to tap
    for (const h of HOTSPOTS) {
      const hit = new T.Mesh(new T.BoxGeometry(h.hit.w, h.hit.h, h.hit.d), new T.MeshBasicMaterial({ visible: false }))
      hit.position.set(h.hit.x, h.hit.y, h.hit.z)
      hit.userData.hotspotId = h.id
      scene.add(hit)
      rt.hitBoxes.push(hit)
      scene.add(this.buildLabel(rt, h.id, h.label, h.labelAt))
    }

    // people
    penguin.root.position.set(PENGUIN_AT.x, 0, PENGUIN_AT.z)
    penguin.root.visible = false
    rt.billboards.push(penguin)
    scene.add(penguin.root, rt.keeper.root)

    // visitors strolling about
    // (the extra ones only come in during a rush)
    const shuffled = [...VISITOR_FILES].sort(() => Math.random() - 0.5)
    // (base visitors always walk; a charming hall draws up to 4 more; an order's rush brings the last 5)
    const charmMax = visitorCount(CHARM_CAP) - VISITOR_COUNT
    const files = Array.from({ length: VISITOR_COUNT + charmMax + RUSH_EXTRA }, (_, i) => shuffled[i % shuffled.length])
    const visitorPresets = QCharEngine.PRESETS.filter((p) => p.role !== '館長').sort(() => Math.random() - 0.5)
    files.forEach((file, i) => {
      const extra = i >= VISITOR_COUNT + charmMax
      const charmRank = i >= VISITOR_COUNT && !extra ? i - VISITOR_COUNT + 1 : 0
      const wait = extra || charmRank > 0
      const start = wait ? ENTRANCE : VISIT_SPOTS[Math.floor(Math.random() * VISIT_SPOTS.length)] // (base spots only: the market may be closed)
      const preset = (visitorPresets[i % visitorPresets.length] ?? QCharEngine.PRESETS[1]) as Record<string, unknown>
      let rig3d: QCharRig | null = null
      if (!wait) {
        rig3d = QCharEngine.build(T, preset, 'game')
        rig3d.root.position.set(start.x, groundHeight(start.x, start.z), start.z)
        rig3d.root.visible = true
        groundCharacter(T, rig3d.root)
        scene.add(rig3d.root)
      }
      const emote = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false }))
      emote.visible = false
      emote.scale.set(0.34, 0.34, 1)
      emote.renderOrder = 11
      scene.add(emote)
      const speech = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false }))
      speech.visible = false
      speech.renderOrder = 12
      scene.add(speech)
      rt.visitors.push({
        amp: 0,
        state: createVisitor(`v${i}`, file, start, wait ? 0 : Math.random() * 3000),
        preset,
        rig3d,
        yaw: 0,
        action: 'idle',
        actionUntil: 0,
        displayName: String(preset.name || '水族館遊客'),
        emote,
        emoteUntil: 0,
        speech,
        speechUntil: 0,
        nextSpeechAt: 2 + Math.random() * 14,
        extra,
        charmRank,
        active: !wait,
        leaving: false,
      })
    })
    rt.penguinSprite.setKey('helper_penguin')

    this.rt = rt
    this.syncKeeperAvatar()
    this.syncFish()
    this.syncTunnel()
    this.syncFurniture()
    applyAnimeToonStyle(T, scene, { outline: false })
    this.syncLabels()
    if (this.pendingBuild) {
      const { itemId } = this.pendingBuild
      this.pendingBuild = null
      this.startBuild(itemId)
    }

    canvas.addEventListener('pointerdown', this.onDown)
    canvas.addEventListener('pointermove', this.onMove)
    canvas.addEventListener('pointerup', this.onUp)
    canvas.addEventListener('pointercancel', this.onCancel)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    canvas.addEventListener('contextmenu', this.onContext)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(this.host)
    this.resize()
    this.kick()
  }

  private buildLabel(rt: Runtime, id: string, text: string, at: { x: number; y: number; z: number }): THREE_NS.Sprite {
    const { T } = rt
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 72
    const ctx = c.getContext('2d')!
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    rt.textures.set(`label:${id}`, tex)
    const handle = {
      text: '',
      set(next: string) {
        if (next === handle.text) return
        handle.text = next
        ctx.clearRect(0, 0, 320, 72)
        ctx.fillStyle = 'rgba(255,255,255,0.92)'
        ctx.beginPath()
        ctx.roundRect(4, 4, 312, 64, 32)
        ctx.fill()
        ctx.fillStyle = '#2f4a57'
        ctx.font = 'bold 34px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(next, 160, 38)
        tex.needsUpdate = true
      },
    }
    handle.set(text)
    rt.labels.set(id, handle)
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }))
    s.scale.set(1.8, 1.8 * (72 / 320), 1)
    s.position.set(at.x, at.y, at.z)
    s.renderOrder = 10
    rt.labelSprites.push(s)
    return s
  }

  /** Lazily build a visitor's 3D Q-character rig the first time they actually walk into the hall. */
  private ensureVisitorRig(rt: Runtime, v: Runtime['visitors'][number]): QCharRig {
    if (!v.rig3d) {
      const rig = QCharEngine.build(rt.T, v.preset, 'game')
      rig.root.position.set(v.state.pos.x, groundHeight(v.state.pos.x, v.state.pos.z), v.state.pos.z)
      groundCharacter(rt.T, rig.root)
      rt.scene.add(rig.root)
      v.rig3d = rig
    }
    return v.rig3d
  }

  /** An order was handed in: extra visitors walk in at the entrance; when it is over they walk out again. */
  private syncRush(rt: Runtime): void {
    const rush = rushActive(this.game.save.orderDoneAt, Date.now())
    if (rush === this.rush) return
    this.rush = rush
    let k = 0
    for (const v of rt.visitors) {
      if (!v.extra) continue
      if (rush && !v.active) {
        v.active = true
        v.leaving = false
        v.state = createVisitor(v.state.id, v.state.file, ENTRANCE, 400 * k++)
      } else if (!rush && v.active && !v.leaving) {
        v.leaving = true
        v.state = { ...v.state, route: findPath(v.state.pos, ENTRANCE, rt.obstacles, HALL_BOUNDS), waitMs: 0 }
      }
    }
    if (rush) this.hooks.say('委託完成，遊客結隊入館參觀 🎉')
  }

  /** The more charming the hall, the more visitors stroll in; they walk in at the entrance, and walk out again when the charm drops. */
  private syncCharm(rt: Runtime): void {
    if (this.businessClosed) return
    const want = visitorCount(this.charm()) - VISITOR_COUNT
    let k = 0
    for (const v of rt.visitors) {
      if (v.charmRank === 0) continue
      if (v.charmRank <= want && v.active && v.leaving) {
        v.leaving = false // the charm came back while it was on its way out
      } else if (v.charmRank <= want && !v.active) {
        v.active = true
        v.leaving = false
        v.state = createVisitor(v.state.id, v.state.file, ENTRANCE, 400 * k++)
      } else if (v.charmRank > want && v.active && !v.leaving) {
        v.leaving = true
        v.state = { ...v.state, route: findPath(v.state.pos, ENTRANCE, rt.obstacles, HALL_BOUNDS), waitMs: 0 }
      }
    }
  }

  /** The hall's charm, from its furniture, capped. */
  private charm(): number {
    return charmLevel(charmOf(this.game.save))
  }

  /** A visitor stopped somewhere: show how they feel, and in front of a tank they sometimes leave a tip. */
  private visitorArrived(rt: Runtime, v: Runtime['visitors'][number]): void {
    const emoji = EMOTES[Math.floor(Math.random() * EMOTES.length)]
    v.emoteUntil = this.clock + 2.5
    v.emote.material.map = this.emoteTexture(rt, emoji)
    v.emote.material.needsUpdate = true
    const here = VISIT_SPOTS.findIndex((p) => Math.hypot(p.x - v.state.pos.x, p.z - v.state.pos.z) < 0.4)
    if (here === SHOP_SPOT_INDEX) {
      v.emote.material.map = this.emoteTexture(rt, '🛍')
      v.emote.material.needsUpdate = true
      const at = Date.now()
      if (saleDue(at, this.lastSaleAt, this.rush)) {
        this.lastSaleAt = at
        const pay = saleAmount(this.rush, this.charm())
        this.game.apply((save) => ({ ...save, player: { ...save.player, coins: save.player.coins + pay } }))
        this.hooks.say(`有遊客在商店買了紀念品，付了 ${pay} 枚金幣 🪙`)
      }
      return
    }
    if (here < 0 || !TIP_SPOT_INDEXES.includes(here) || this.game.save.fish.length === 0) return
    const now = Date.now()
    if (!tipDue(now, this.lastTipAt, this.charm())) return
    this.lastTipAt = now
    this.game.apply((save) => ({ ...save, player: { ...save.player, coins: save.player.coins + 2 } }))
    this.hooks.say('有訪客看魚看得很開心，留下 2 枚金幣 🪙')
  }

  private emoteTexture(rt: Runtime, emoji: string): THREE_NS.Texture {
    const key = `emote:${emoji}`
    const known = rt.textures.get(key)
    if (known) return known
    const c = document.createElement('canvas')
    c.width = c.height = 96
    const ctx = c.getContext('2d')!
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.beginPath()
    ctx.arc(48, 48, 44, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = '52px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(emoji, 48, 52)
    const tex = new rt.T.CanvasTexture(c)
    tex.colorSpace = rt.T.SRGBColorSpace
    rt.textures.set(key, tex)
    return tex
  }

  /** Show how many coins are waiting in each tank on its name tag. */
  private syncLabels(): void {
    const rt = this.rt
    if (!rt) return
    const ready = readyCoinsByZone(this.game.save)
    for (const h of HOTSPOTS) {
      if (h.action.kind !== 'tank') continue
      const n = ready[h.action.zone]
      rt.labels.get(h.id)?.set(n > 0 ? `${h.label}  🪙${n}` : h.label)
    }
  }

  /** Load a picture from public/assets as a texture; `onReady` runs once it is usable. A failed load just leaves it out. */
  private texture(rt: Runtime, file: string, onReady: (t: THREE_NS.Texture) => void, onError?: () => void): void {
    const known = rt.textures.get(file)
    if (known?.image) return onReady(known)
    const pending = rt.texturesInFlight.get(file)
    if (pending) {
      pending.push({ ok: onReady, err: onError })
      return
    }
    const queue: Array<{ ok: (t: THREE_NS.Texture) => void; err?: () => void }> = [{ ok: onReady, err: onError }]
    rt.texturesInFlight.set(file, queue)
    new rt.T.TextureLoader().load(
      assetUrl(file),
      (t) => {
        rt.texturesInFlight.delete(file)
        if (this.disposed || this.rt !== rt) return t.dispose()
        t.colorSpace = rt.T.SRGBColorSpace
        rt.textures.set(file, t)
        for (const cb of queue) cb.ok(t)
      },
      undefined,
      () => {
        rt.texturesInFlight.delete(file)
        for (const cb of queue) cb.err?.()
      },
    )
  }

  /** Keep the keeper's picture in step with the save (the player may pick one while the hall is showing). */
  private syncKeeperAvatar(): void {
    const rt = this.rt
    if (!rt) return
    const { avatar, outfit } = this.game.save.player
    const base = avatar ?? DEFAULT_KEEPER
    const wanted = outfit && outfitsFor(base).some((o) => o.id === outfit) ? outfitKey(base, outfit) : base
    if (wanted === this.avatarShown) return
    this.avatarShown = wanted
    // an outfit picture that fails to load falls back to the plain keeper
    const fallbacks = [base, DEFAULT_KEEPER].filter((k, i, all) => k !== wanted && all.indexOf(k) === i)
    rt.keeperSprite.setKey(wanted, fallbacks)
  }

  /** Take the fences down (or put them up) when the saved state of the market changes, and say so. */
  private syncMarket(): void {
    const rt = this.rt
    if (!rt) return
    const open = this.game.save.market
    if (open === rt.marketOpen) return
    rt.marketOpen = open
    for (const o of rt.marketModels.closed) o.visible = !open
    for (const o of rt.marketModels.open) o.visible = open
    refreshShadows(rt.renderer)
    this.rebuildNavigation(rt)
    if (open) this.hooks.say('市集開張了！東邊的海岸步道可以逛了')
  }

  /**
   * Rebuild what people walk around and where visitors stop (new arrays: the path finder caches by identity), and send
   * everyone who is walking on a new way if their old one may now cross furniture.
   */
  private rebuildNavigation(rt: Runtime): void {
    const placed = this.game.save.furniture
    rt.obstacles = [...obstacleRects(rt.marketOpen, !!this.game.save.worldMigrated), ...furnitureObstacles(placed)]
    rt.spots = [...visitSpots(rt.marketOpen), ...seatSpots(placed).filter((p) => isFree(p, rt.obstacles, HALL_BOUNDS))]
    const last = this.route[this.route.length - 1]
    if (last) this.route = findPath(this.pos, last, rt.obstacles, HALL_BOUNDS)
    for (const v of rt.visitors) {
      const goal = v.state.route[v.state.route.length - 1]
      if (goal && v.active) v.state = { ...v.state, route: findPath(v.state.pos, goal, rt.obstacles, HALL_BOUNDS) }
    }
  }

  /** Are these model files loaded? If not, fetch them (one fetch at a time; files that fail are not tried again) and call `retry` afterwards. */
  private ensureLoaded(rt: Runtime, files: readonly string[], retry: () => void): boolean {
    const missing = [...new Set(files)].filter((f) => !rt.world.has(f) && !rt.furnitureFailed.has(f))
    if (missing.length === 0) return true
    if (!rt.furnitureLoading) {
      rt.furnitureLoading = true
      void loadMore(rt.T, rt.Loader, missing, (f) => assetUrl(`models/${f}`), rt.world).then(() => {
        rt.furnitureLoading = false
        for (const f of missing) if (!rt.world.has(f)) rt.furnitureFailed.add(f)
        if (!this.disposed) retry()
      })
    }
    return false
  }

  /** Fill a placed display tank with water, bubbles and a swarm of fish, taken from the model's `water_volume*` nodes. */
  private addTankRig(rt: Runtime, uid: string, zone: Zone, obj: THREE_NS.Object3D): void {
    const found = waterVolumes(rt.T, obj)
    if (found.length === 0) return // a tank model without water volumes shows no fish
    const volumes = found.map((v) => v.box)
    const round = found.every((v) => v.name.startsWith('water_volume_round'))
    const water = buildTankWater(rt.T, volumes, zone, round ? 'cylinder' : 'box')
    rt.scene.add(water)
    const layer = new rt.T.Group()
    rt.scene.add(layer)
    const capacity = furnitureById(this.game.save.furniture.find((p) => p.uid === uid)?.itemId ?? '')?.tank?.capacity ?? 1
    rt.tankRigs.set(uid, {
      zone,
      water,
      layer,
      bubbles: new Bubbles(rt.T, water, volumes, 8),
      swarm: new FishSwarm(rt.T, layer, volumes, capacity, (file, ready) => this.texture(rt, `fish/${file}`, ready)),
    })
  }

  /** Dress the ocean tunnel in the water of the zone it was bought for (coral blue until then, with no fish). */
  private syncTunnel(): void {
    const rt = this.rt
    if (!rt || rt.tunnel.volumes.length === 0) return
    const bought = this.game.save.tunnel
    const zone = bought ?? 'coral'
    if (rt.tunnel.zone === zone) return
    rt.tunnel.zone = zone
    this.removeTankRig(rt, 'tunnel')
    rt.tunnel.glow?.removeFromParent()
    const water = buildTankWater(rt.T, rt.tunnel.volumes, zone, 'box')
    rt.scene.add(water)
    const glow = new rt.T.PointLight(ZONE_WATER[zone], 2.2, 4.5, 2)
    glow.position.copy(rt.tunnel.glowAt)
    rt.scene.add(glow)
    rt.tunnel.glow = glow
    const layer = new rt.T.Group()
    rt.scene.add(layer)
    rt.tankRigs.set('tunnel', {
      zone,
      water,
      layer,
      bubbles: new Bubbles(rt.T, water, rt.tunnel.volumes),
      swarm: new FishSwarm(rt.T, layer, rt.tunnel.volumes, TUNNEL.capacity, (file, ready) => this.texture(rt, `fish/${file}`, ready)),
    })
    this.syncFish()
  }

  private removeTankRig(rt: Runtime, uid: string): void {
    const rig = rt.tankRigs.get(uid)
    if (!rig) return
    rig.swarm.dispose()
    rig.bubbles.dispose()
    rig.layer.removeFromParent()
    rig.water.removeFromParent()
    rig.water.traverse((o) => {
      const m = o as THREE_NS.Mesh
      m.geometry?.dispose()
      ;(m.material as THREE_NS.Material | undefined)?.dispose()
    })
    rt.tankRigs.delete(uid)
  }

  /** Lay the tiles the player chose on the plaza cells (swapping the model on a cell only when its ground changed). */
  private syncGround(): void {
    const rt = this.rt
    if (!rt) return
    for (const cell of RETILE_CELLS) {
      const want = groundAt(this.game.save, cell)
      const cur = rt.tiles.get(cellKey(cell))
      if (!cur || cur.ground === want) continue
      if (!this.ensureLoaded(rt, [GROUND_FILES[want]], () => this.syncGround())) continue
      const src = rt.world.get(GROUND_FILES[want])
      if (!src) continue
      cur.obj.removeFromParent() // (the old tile's geometry is shared with its source: nothing to free)
      const obj = instantiate(src, { id: `ground_${cellKey(cell)}`, file: GROUND_FILES[want], x: cell.x, z: cell.z, rotY: cell.rotY || undefined })
      applyAnimeToonStyle(rt.T, obj, { outline: false })
      rt.scene.add(obj)
      rt.tiles.set(cellKey(cell), { obj, ground: want })
      refreshShadows(rt.renderer)
    }
  }

  /** Start (or restart) a jelly motion on a placed piece; a drop never cuts into a tap that is already playing. */
  private startJelly(uid: string, kind: JellyKind): void {
    const obj = this.rt?.furniture.get(uid)?.obj
    if (!obj) return
    const cur = this.jellies.get(uid)
    const base = cur ?? { baseY: obj.position.y, baseSX: obj.scale.x, baseSY: obj.scale.y, baseSZ: obj.scale.z }
    this.jellies.set(uid, { kind, t: 0, baseY: base.baseY, baseSX: base.baseSX, baseSY: base.baseSY, baseSZ: base.baseSZ })
  }

  /** Advance the jelly motions; the shadow map is drawn again once a motion ends (shadows are static). */
  private tickJellies(rt: Runtime, dtSec: number): void {
    let ended = false
    for (const [uid, j] of this.jellies) {
      const obj = rt.furniture.get(uid)?.obj
      j.t += dtSec
      const done = j.t >= JELLY_DURATION[j.kind]
      const pose = jellyPose(j.kind, done ? JELLY_DURATION[j.kind] : j.t)
      if (obj) {
        obj.position.y = j.baseY + pose.lift
        obj.scale.set(j.baseSX * pose.sxz, j.baseSY * pose.sy, j.baseSZ * pose.sxz)
      }
      if (done || !obj) {
        this.jellies.delete(uid)
        ended = true
      }
    }
    if (ended) refreshShadows(rt.renderer)
  }

  /**
   * Make the hall show the furniture the player placed: add, move and remove only what changed, then rebuild the
   * obstacles. Models that have not been fetched yet are loaded first (once); a file that fails is left out.
   */
  syncFurniture(): void {
    const rt = this.rt
    if (!rt) return
    const placed = this.game.save.furniture
    const sig = `${rt.marketOpen}|${placed.map((p) => `${p.uid}:${p.itemId}:${p.x}:${p.z}:${p.rot}:${p.mount ?? ''}`).join(';')}`
    if (sig === rt.furnitureSig) return
    if (!this.ensureLoaded(rt, placed.map((p) => furniturePlacement(p).file), () => this.syncFurniture())) return
    const firstSync = rt.furnitureSig === ''
    rt.furnitureSig = sig
    const keep = new Set(placed.map((p) => p.uid))
    for (const [uid, entry] of rt.furniture) {
      const now = placed.find((p) => p.uid === uid)
      if (keep.has(uid) && now && entry.key === JSON.stringify(now)) continue
      entry.obj.removeFromParent()
      rt.furniture.delete(uid)
      this.removeTankRig(rt, uid)
    }
    for (const p of placed) {
      if (rt.furniture.has(p.uid)) continue
      const placement = furniturePlacement(p)
      let obj: THREE_NS.Object3D
      if (isCustomMachineModel(p.itemId)) {
        obj = buildInteractiveMachine3D(rt.T, p.itemId, false)
        obj.position.set(placement.x, placement.y ?? 0, placement.z)
        obj.rotation.y = placement.rotY ?? 0
      } else {
        const src = rt.world.get(placement.file)
        if (!src) continue
        obj = instantiate(src, placement)
        // the cute Q-style pieces keep the ink outline they were designed with
        applyAnimeToonStyle(rt.T, obj, { outline: isCuteModel(placement.file) })
      }
      obj.updateMatrixWorld(true)
      const box = new rt.T.Box3().setFromObject(obj)
      if (box.isEmpty()) {
        box.setFromCenterAndSize(
          new rt.T.Vector3(placement.x, (placement.y ?? 0) + 0.5, placement.z),
          new rt.T.Vector3(0.8, 1.0, 0.8),
        )
      } else {
        box.expandByScalar(0.04)
        if (box.max.y - box.min.y < 0.25) box.max.y = box.min.y + 0.25
      }
      const mInfo = INTERACTIVE_MACHINE_MAP[p.itemId]
      if (mInfo) {
        const { texture } = createSpeechTexture(rt.T, `${mInfo.icon} ${mInfo.label}`)
        const badge = new rt.T.Sprite(new rt.T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }))
        badge.position.set(0, 2.32, 0)
        badge.scale.set(1.65, 0.48, 1)
        badge.raycast = () => {}
        obj.add(badge)
      }
      rt.scene.add(obj)
      rt.furniture.set(p.uid, { obj, key: JSON.stringify(p), box })
      if (firstSync) continue
      this.jellies.delete(p.uid)
      this.startJelly(p.uid, 'drop') // a piece the player just set down drops in with a squishy bounce
      if (p.zone && furnitureById(p.itemId)?.tank) this.addTankRig(rt, p.uid, p.zone, obj)
    }
    refreshShadows(rt.renderer)
    this.rebuildNavigation(rt)
    this.syncFish()
    this.syncDayNight(rt)
  }

  /** Put the fish on display into the room of their tank; the swarms rebuild only when the set of fish changes. */
  private syncFish(): void {
    const rt = this.rt
    if (!rt) return
    const speciesById = new Map(SPECIES.map((s) => [s.id, s]))
    const byZone: Record<Zone, string[]> = { freshwater: [], coral: [], deepsea: [] }
    for (const f of this.game.save.fish) {
      const sp = speciesById.get(f.speciesId)
      if (!sp || f.stage === 'egg' || !f.shown) continue
      byZone[sp.zone].push(sp.file)
    }
    for (const zone of ['freshwater', 'coral', 'deepsea'] as const) {
      // the room's own tank takes its usual share, every placed tank of that room takes its share by capacity
      const slots = [{ id: `room:${zone}`, capacity: BASE_DISPLAY_CAP[zone] }, ...tankSlots(this.game.save).filter((t) => t.zone === zone).map((t) => ({ id: t.uid, capacity: t.capacity }))]
      const given = distributeFish(byZone[zone], slots)
      for (const sw of rt.swarms) if (sw.zone === zone) sw.swarm.setFish(given.get(`room:${zone}`) ?? [])
      for (const [uid, rig] of rt.tankRigs) if (rig.zone === zone) rig.swarm.setFish(given.get(uid) ?? [])
    }
  }

  /** Keep the sun's shadow box over what the camera sees (rebuilt only when the snapped region changes). */
  private updateSun(): void {
    const rt = this.rt
    if (!rt) return
    const r = shadowRegion(this.camTarget, this.camDist)
    if (r.x === rt.sunAt.x && r.z === rt.sunAt.z && r.half === rt.sunAt.half) return
    rt.sunAt = r
    this.nightLights.updateLightPool(r.x, r.z)
    rt.sun.position.set(r.x + 9, 18, r.z + 11)
    rt.sun.target.position.set(r.x, 0, r.z)
    const cam = rt.sun.shadow.camera
    Object.assign(cam, { left: -r.half, right: r.half, top: r.half, bottom: -r.half })
    cam.updateProjectionMatrix()
    refreshShadows(rt.renderer) // the box moved: draw the (static) shadows once for the new region
  }

  private updateCamera(): void {
    const rt = this.rt
    if (!rt) return
    rt.tmpCamLook.set(this.camTarget.x, 0, this.camTarget.z)
    rt.camera.position.copy(rt.tmpCamLook).addScaledVector(rt.tmpCamDir, this.camDist)
    rt.camera.lookAt(rt.tmpCamLook)
    rt.camera.updateMatrixWorld()
    rt.projScreenMatrix.multiplyMatrices(rt.camera.projectionMatrix, rt.camera.matrixWorldInverse)
    rt.frustum.setFromProjectionMatrix(rt.projScreenMatrix)
  }

  private resize(): void {
    const rt = this.rt
    if (!rt || !this.host) return
    const w = Math.max(1, this.host.clientWidth)
    const h = Math.max(1, this.host.clientHeight)
    rt.renderer.setSize(w, h, false)
    rt.camera.aspect = w / h
    rt.camera.updateProjectionMatrix()
    if (!this.sized) {
      this.sized = true
      // a tall phone screen sees less across, so start further back
      this.camDist = clampDist(CAM_LIMITS.initialDist * Math.min(1.8, Math.max(1, 1.1 / (w / h))))
      if (w / h < 0.8) this.camTarget = clampTarget({ x: INITIAL_TARGET.x + 1.5, z: INITIAL_TARGET.z })
    }
    this.updateCamera()
    this.updateSun()
    rt.renderer.render(rt.scene, rt.camera)
    this.markReady()
  }

  private onDown = (ev: PointerEvent): void => {
    const rt = this.rt
    if (!rt) return
    if (ev.button === 2) ev.preventDefault()
    rt.renderer.domElement.setPointerCapture?.(ev.pointerId)
    this.pointers.set(ev.pointerId, { x: ev.clientX, z: ev.clientY })
    if (this.pointers.size === 1) {
      this.downAt = { x: ev.clientX, z: ev.clientY }
      this.dragged = false
      this.rightDown = ev.button === 2
      if (this.build && ev.pointerType !== 'touch' && ev.button === 0) this.build.down?.(ev)
    } else {
      this.dragged = true // a second finger: this is a pinch, not a tap
      this.rightDown = false
      this.pinchSpan = this.span()
    }
  }

  private span(): number {
    const [a, b] = [...this.pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 0
  }

  private onMove = (ev: PointerEvent): void => {
    const rt = this.rt
    const prev = this.pointers.get(ev.pointerId)
    if (this.build && this.pointers.size === 0 && ev.pointerType !== 'touch') this.build.hover(ev) // a mouse moving with no button down
    this.updateCursor(ev)
    if (!rt || !prev) return
    const next = { x: ev.clientX, z: ev.clientY }
    this.pointers.set(ev.pointerId, next)
    if (this.build && this.pointers.size === 1 && ev.pointerType !== 'touch' && (ev.buttons & 1) === 1 && !this.rightDown) this.build.hover(ev)
    if (this.pointers.size >= 2) {
      const span = this.span()
      if (this.pinchSpan > 0 && span > 0) this.camDist = clampDist((this.camDist * this.pinchSpan) / span)
      this.pinchSpan = span
      return
    }
    if (!this.dragged && this.downAt && Math.hypot(next.x - this.downAt.x, next.z - this.downAt.z) > TAP_SLOP_PX) this.dragged = true
    if (!this.dragged) return
    // Right mouse button drag rotates the 3D scene 360° around the target
    if (ev.pointerType !== 'touch' && (this.rightDown || (ev.buttons & 2) !== 0)) {
      this.camYaw -= (next.x - prev.x) * 0.0065
      this.camPitch = Math.max(0.36, Math.min(1.22, this.camPitch + (next.z - prev.z) * 0.005))
      this.setCursor('grabbing')
      return
    }
    // while building, left-drag belongs to placing: the camera pans with the middle button (or a finger)
    if (this.build && ev.pointerType !== 'touch' && (ev.buttons & 4) === 0) return
    const rect = rt.renderer.domElement.getBoundingClientRect()
    this.follow = false
    const d = panDelta(next.x - prev.x, next.z - prev.z, rect.height, this.camDist, CAM_FOV)
    this.camTarget = clampTarget({ x: this.camTarget.x + d.x, z: this.camTarget.z + d.z })
  }

  private onUp = (ev: PointerEvent): void => {
    const had = this.pointers.delete(ev.pointerId)
    if (this.pointers.size === 0 && !this.build) this.setCursor('')
    if (this.pointers.size < 2) this.pinchSpan = 0
    if (had && this.pointers.size === 0) {
      if (this.dragged) {
        if (this.build && ev.pointerType !== 'touch' && !this.rightDown) this.build.up?.(ev)
      } else {
        if (this.build) this.build.click(ev)
        else if (ev.button === 0) this.pick(ev)
      }
    }
    if (this.pointers.size === 0) {
      this.dragged = false
      this.rightDown = false
    }
  }

  private onCancel = (ev: PointerEvent): void => {
    this.pointers.delete(ev.pointerId)
    if (this.pointers.size < 2) this.pinchSpan = 0
    if (this.pointers.size === 0) {
      this.dragged = false
      this.rightDown = false
    }
  }

  private onWheel = (ev: WheelEvent): void => {
    ev.preventDefault()
    if (this.build?.wheel?.(ev.deltaY)) return
    this.camDist = Math.max(4.5, Math.min(26, this.camDist * Math.exp(ev.deltaY * 0.0012)))
  }

  /** The hotspot under a pointer position, if any. */
  private hotspotAt(ev: PointerEvent): Hotspot | undefined {
    const rt = this.rt
    if (!rt) return undefined
    const rect = rt.renderer.domElement.getBoundingClientRect()
    const ndc = new rt.T.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    rt.raycaster.setFromCamera(ndc, rt.camera)
    const hit = rt.raycaster.intersectObjects(rt.hitBoxes, false)[0] // nearest first
    return hit ? hotspotById(hit.object.userData.hotspotId) : undefined
  }

  /** The placed furniture uid under a pointer position, if any (O(1) per-piece cached Box3 test). */
  private furnitureAt(ev: { clientX: number; clientY: number }): string | null {
    const rt = this.rt
    if (!rt || rt.furniture.size === 0) return null
    const rect = rt.renderer.domElement.getBoundingClientRect()
    const ndc = new rt.T.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    rt.raycaster.setFromCamera(ndc, rt.camera)
    const ray = rt.raycaster.ray
    const hitPt = new rt.T.Vector3()
    let bestUid: string | null = null
    let bestDistSq = Infinity
    for (const [uid, entry] of rt.furniture) {
      if (!entry.obj.visible) continue
      if (ray.intersectBox(entry.box, hitPt)) {
        const dSq = ray.origin.distanceToSquared(hitPt)
        if (dSq < bestDistSq) {
          bestDistSq = dSq
          bestUid = uid
        }
      }
    }
    return bestUid
  }

  /** Show a crisp frosted-white speech bubble above the keeper's head. */
  private sayAboveKeeper(text: string, durationSec: number = 3.8): void {
    const rt = this.rt
    if (!rt) return
    const { texture, aspect } = createSpeechTexture(rt.T, text)
    const old = rt.keeperSpeech.material.map
    rt.keeperSpeech.material.map = texture
    rt.keeperSpeech.material.needsUpdate = true
    old?.dispose()
    const h = 0.56
    rt.keeperSpeech.scale.set(h * aspect, h, 1)
    rt.keeperSpeech.visible = true
    this.keeperSpeechUntil = this.clock + durationSec
  }

  /** Find an active visitor under the pointer, if any (lightweight AABB check instead of 17k-tri raycast). */
  private visitorAt(ev: { clientX: number; clientY: number }): Runtime['visitors'][number] | null {
    const rt = this.rt
    if (!rt) return null
    const rect = rt.renderer.domElement.getBoundingClientRect()
    const ndc = new rt.T.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    rt.raycaster.setFromCamera(ndc, rt.camera)
    const ray = rt.raycaster.ray
    const hitPt = new rt.T.Vector3()
    const vBox = new rt.T.Box3()
    let best: Runtime['visitors'][number] | null = null
    let bestDistSq = Infinity
    for (const v of rt.visitors) {
      if (!v.active || !v.rig3d) continue
      const p = v.rig3d.root.position
      vBox.min.set(p.x - 0.36, p.y, p.z - 0.36)
      vBox.max.set(p.x + 0.36, p.y + 1.58, p.z + 0.36)
      if (ray.intersectBox(vBox, hitPt)) {
        const dSq = ray.origin.distanceToSquared(hitPt)
        if (dSq < bestDistSq) {
          bestDistSq = dSq
          best = v
        }
      }
    }
    return best
  }

  /** Greet and chat with a visitor: two-way speech bubbles + occasional happy tip. */
  private chatWithVisitor(v: Runtime['visitors'][number]): void {
    const rt = this.rt
    if (!rt) return
    const line = pickVisitorLine(v.state.pos, false)
    const { texture, aspect } = createSpeechTexture(rt.T, line)
    const oldMap = v.speech.material.map
    v.speech.material.map = texture
    v.speech.material.needsUpdate = true
    oldMap?.dispose()
    const h = 0.56
    v.speech.scale.set(h * aspect, h, 1)
    v.speechUntil = this.clock + 4.4
    v.nextSpeechAt = this.clock + 14 + Math.random() * 10
    v.action = Math.random() < 0.5 ? 'talk' : 'wave'
    v.actionUntil = this.clock + 3.5
    const replies = [
      '歡迎光臨！慢慢欣賞喔～ 😊',
      '謝謝喜歡我們的水族館！',
      '今天魚兒們都很有精神呢！',
      '有任何問題都可以問我喔～ 🐠',
      '祝你今天在水族館玩得開心！',
    ]
    this.sayAboveKeeper(replies[Math.floor(Math.random() * replies.length)], 3.8)
    this.keeperAction = Math.random() < 0.5 ? 'talk' : 'wave'
    this.keeperActionUntil = this.clock + 3.2
    const now = Date.now()
    if (now - this.visitorChatAt > 20_000) {
      this.visitorChatAt = now
      this.game.apply((save) => ({ ...save, player: { ...save.player, coins: save.player.coins + 2 } }))
      this.hooks.built()
      this.hooks.say('跟遊客聊得很開心！獲得讚美小費 +2 金幣 💬')
    }
  }

  /** Trigger a logical, contextual interaction on any placed furniture/facility module. */
  private interactWithFurniture(uid: string): void {
    const rt = this.rt
    if (!rt) return
    const piece = this.game.save.furniture.find((p) => p.uid === uid)
    const def = piece ? furnitureById(piece.itemId) : undefined
    if (!piece || !def) return
    const interaction = describePropInteraction(def, piece)
    if (interaction.kind === 'tank') {
      this.sitting = null
      this.hooks.act({ kind: 'tank', zone: interaction.zone ?? 'coral' })
      return
    }
    if (this.hooks.openMachine) {
      if (interaction.kind === 'plush_arcade') {
        this.hooks.openMachine('claw')
        return
      }
      if (def.id === 'facility_feed_dispenser') {
        this.hooks.openMachine('feed')
        return
      }
      if (interaction.kind === 'medallion') {
        this.hooks.openMachine('coin_press')
        return
      }
      if (interaction.kind === 'photobooth' || interaction.kind === 'corkboard') {
        this.hooks.openMachine('photo_booth')
        return
      }
    }
    // Squishy feedback on the tapped 3D model
    this.startJelly(uid, 'poke')
    let lampOn = true
    if (interaction.kind === 'lamp') {
      lampOn = !(this.lampStates.get(uid) ?? true)
      this.lampStates.set(uid, lampOn)
      this.syncDayNight(rt)
    }
    const res = runPropInteraction(def, interaction, lampOn)
    if (interaction.kind === 'seat') {
      this.route = []
      this.pending = null
      this.pos = { x: piece.x, z: piece.z }
      this.sitting = { x: piece.x, z: piece.z, y: groundHeight(piece.x, piece.z) + 0.22 }
      this.sayAboveKeeper(res.message, 4.5)
      this.hooks.say(`已坐在「${def.name}」上休息（點擊地面或移動鍵即可起身）`)
      return
    }
    this.sayAboveKeeper(res.message, 3.6)
    this.keeperAction =
      interaction.kind === 'photo' || interaction.kind === 'photobooth' || interaction.kind === 'corkboard' ? 'photo'
        : interaction.kind === 'plush' || interaction.kind === 'plush_arcade' || interaction.kind === 'pond' || interaction.kind === 'plant' ? 'pet'
          : interaction.kind === 'service' && def.id.includes('snack') ? 'drink'
            : interaction.kind === 'telescope' || interaction.kind === 'knowledge' ? 'look_up'
              : 'wave'
    this.keeperActionUntil = this.clock + 2.8
    const now = Date.now()
    const readyAt = this.propCooldowns.get(uid) ?? 0
    if ((res.coins || res.grantItemId) && now >= readyAt) {
      this.propCooldowns.set(uid, now + 30_000)
      this.game.apply((save) => {
        const nextStock = res.grantItemId
          ? { ...save.furnitureStock, [res.grantItemId]: (save.furnitureStock[res.grantItemId] ?? 0) + 1 }
          : save.furnitureStock
        return {
          ...save,
          player: { ...save.player, coins: save.player.coins + (res.coins ?? 0) },
          furnitureStock: nextStock,
        }
      })
      this.hooks.built()
      this.hooks.say(res.coins ? `${res.message} (+${res.coins} 金幣)` : res.message)
    } else {
      this.hooks.say(res.message)
    }
    if (res.openShop) this.hooks.act({ kind: 'shop' })
  }

  /** A tap: a hotspot sends the keeper there to act; a visitor chats; a placed furniture piece triggers its interaction; bare ground walks there. */
  private pick(ev: PointerEvent): void {
    const rt = this.rt
    if (!rt) return
    const v = this.visitorAt(ev)
    if (v) return this.chatWithVisitor(v)
    const spot = this.hotspotAt(ev)
    if (spot) {
      this.sitting = null
      return this.walkTo(spot.stand, spot.action)
    }
    const uid = this.furnitureAt(ev)
    if (uid) return this.interactWithFurniture(uid)
    const ground = new rt.T.Vector3()
    if (rt.raycaster.ray.intersectPlane(new rt.T.Plane(new rt.T.Vector3(0, 1, 0), 0), ground)) {
      this.sitting = null
      this.walkTo({ x: ground.x, z: ground.z }, null)
    }
  }

  private setCursor(c: string): void {
    if (c === this.cursor || !this.rt) return
    this.cursor = c
    this.rt.renderer.domElement.style.cursor = c
  }

  private lastHoverSig = ''

  private emitHover(info: { name: string; sub: string; x: number; y: number } | null): void {
    const sig = info ? `${info.name}|${info.sub}|${Math.round(info.x / 4)}|${Math.round(info.y / 4)}` : ''
    if (sig === this.lastHoverSig) return
    this.lastHoverSig = sig
    this.hooks.onHoverInfo?.(info)
  }

  /** A mouse: dynamic build cursors (grab/grabbing/place/swap/blocked) + hover tooltips for furniture, visitors & buildings. */
  private updateCursor(ev: PointerEvent): void {
    if (ev.pointerType === 'touch') return
    if (!this.build && this.pointers.size > 0) {
      this.setCursor(this.dragged ? CURSOR_GRABBING : '')
      this.emitHover(null)
      return
    }
    const now = performance.now()
    if (now - this.hoverAt < 40) return
    this.hoverAt = now
    if (this.build) {
      const inspectable = this.build as { inspect?: (e: PointerEvent) => { cursor: string; tooltip: { name: string; sub: string } | null } }
      if (inspectable.inspect) {
        const res = inspectable.inspect(ev)
        this.setCursor(res.cursor)
        if (res.tooltip) {
          this.emitHover({ ...res.tooltip, x: ev.clientX, y: ev.clientY })
        } else {
          const spot = this.hotspotAt(ev)
          this.emitHover(spot ? { name: spot.label, sub: '館內建築／展區', x: ev.clientX, y: ev.clientY } : null)
        }
      }
      return
    }
    const v = this.visitorAt(ev)
    if (v) {
      this.setCursor(CURSOR_HAND)
      this.emitHover({ name: v.displayName, sub: '點擊打招呼聊天 💬', x: ev.clientX, y: ev.clientY })
      return
    }
    const spot = this.hotspotAt(ev)
    if (spot) {
      this.setCursor(CURSOR_HAND)
      this.emitHover({ name: spot.label, sub: '點擊前往互動', x: ev.clientX, y: ev.clientY })
      return
    }
    const uid = this.furnitureAt(ev)
    const piece = uid ? this.game.save.furniture.find((p) => p.uid === uid) : undefined
    const def = piece ? furnitureById(piece.itemId) : undefined
    if (piece && def) {
      const inter = describePropInteraction(def, piece)
      this.setCursor(CURSOR_HAND)
      this.emitHover({ name: def.name, sub: inter.hint, x: ev.clientX, y: ev.clientY })
      return
    }
    this.setCursor('')
    this.emitHover(null)
  }

  /** Walk around the furniture to a spot; a new target replaces the old one together with its pending action. */
  private walkTo(p: Point2, action: HotspotAction | null): void {
    const rt = this.rt
    if (!rt) return
    const route = findPath(this.pos, p, rt.obstacles, HALL_BOUNDS)
    this.follow = true
    this.pending = null
    this.route = route
    if (route.length === 0) {
      if (action) this.hooks.say('走不過去')
      return
    }
    this.pending = action
    rt.ripple.position.set(p.x, groundHeight(p.x, p.z) + 0.03, p.z)
    this.rippleAge = 0
  }

  /** Keys pan the camera; otherwise it trails the walking keeper (not while building). Name tags grow as it pulls back. */
  private driveCamera(rt: Runtime, dt: number, keeperMoving: boolean): void {
    const k = this.keysHeld
    const dir = {
      x: ((k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0)) as -1 | 0 | 1,
      y: ((k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0)) as -1 | 0 | 1,
    }
    if (dir.x !== 0 || dir.y !== 0) {
      this.follow = false
      const d = keyPanDelta(dir, this.camDist, dt)
      this.camTarget = clampTarget({ x: this.camTarget.x + d.x, z: this.camTarget.z + d.z })
    } else if (this.follow && keeperMoving && (!this.build || this.walkKeys().y !== 0 || this.walkKeys().x !== 0)) {
      this.camTarget = clampTarget(followStep(this.camTarget, this.pos, dt))
    }
    const scale = labelScale(this.camDist)
    for (const s of rt.labelSprites) s.scale.set(1.8 * scale, 1.8 * scale * (72 / 320), 1)
  }

  /** The ring where a tap sent the keeper: grows and fades, then hides. */
  private driveRipple(rt: Runtime, dt: number): void {
    if (this.rippleAge >= RIPPLE_MS) {
      rt.ripple.visible = false
      return
    }
    this.rippleAge += dt
    const r = rippleAt(this.rippleAge)
    rt.ripple.visible = r.opacity > 0
    rt.ripple.scale.setScalar(r.scale * 2)
    ;(rt.ripple.material as THREE_NS.MeshBasicMaterial).opacity = r.opacity * 0.85
  }

  /** The W A S D keys held, as a screen direction. */
  private walkKeys(): { x: -1 | 0 | 1; y: -1 | 0 | 1 } {
    const k = this.keysHeld
    return {
      x: ((k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0)) as -1 | 0 | 1,
      y: ((k.has('s') ? 1 : 0) - (k.has('w') ? 1 : 0)) as -1 | 0 | 1,
    }
  }

  private lastNearMachineKey = ''

  /** Tell the page what E would use from here, when that changes (checked a few times a second). */
  private reportNear(now: number): void {
    if (now - this.nearAt < 150) return
    this.nearAt = now
    const label = nearestHotspot(this.pos, REACH)?.label ?? null
    if (label !== this.nearLabel) {
      this.nearLabel = label
      this.hooks.near?.(label)
    }
    let best: { kind: 'claw' | 'feed' | 'coin_press' | 'photo_booth'; label: string; icon: string; cost: number } | null = null
    let bestD = 2.8
    for (const p of this.game.save.furniture) {
      const m = INTERACTIVE_MACHINE_MAP[p.itemId]
      if (!m) continue
      const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z)
      if (d < bestD) {
        bestD = d
        best = m
      }
    }
    const key = best ? best.kind : ''
    if (key !== this.lastNearMachineKey) {
      this.lastNearMachineKey = key
      this.hooks.nearMachine?.(best)
    }
  }

  private kick(): void {
    if (this.raf || !this.running || !this.rt) return
    this.lastTime = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number): void => {
    this.raf = 0
    const rt = this.rt
    if (!rt || !this.running) return
    const dt = Math.min(100, now - this.lastTime)
    this.lastTime = now
    this.clock += dt / 1000

    let moving = false
    const wk = this.walkKeys()
    if (wk.x !== 0 || wk.y !== 0) {
      this.route = [] // a key press takes over from a click's route
      this.pending = null
      const d = keyWalkDelta(wk, this.sprint ? RUN_SPEED : WALK_SPEED, dt)
      const next = slideMove(this.pos, d, rt.obstacles, HALL_BOUNDS)
      const dx = next.x - this.pos.x
      this.walked += Math.hypot(dx, next.z - this.pos.z)
      this.facing = facingAfter(this.facing, dx)
      moving = next.x !== this.pos.x || next.z !== this.pos.z
      this.pos = next
      this.follow = true
    } else if (this.route.length > 0) {
      const next = this.route[0]
      const step = moveToward(this.pos, next, WALK_SPEED, dt)
      const dx = step.pos.x - this.pos.x
      this.walked += Math.hypot(dx, step.pos.z - this.pos.z)
      this.facing = facingAfter(this.facing, dx)
      this.pos = step.pos
      moving = true
      if (step.arrived) {
        this.route.shift()
        if (this.route.length === 0) {
          moving = false
          const action = this.pending
          this.pending = null
          if (action?.kind === 'say') this.hooks.say(action.text)
          else if (action?.kind === 'tunnel') this.hooks.say(tunnelNote(this.game.save.tunnel))
          else if (action) {
            this.hooks.act(action)
            if (this.rt !== rt) return // the action switched scenes and this one was torn down
          }
        }
      }
    }
    this.driveCamera(rt, dt, moving)
    this.driveRipple(rt, dt)
    this.reportNear(now)
    const dtSec = dt / 1000
    if (moving) {
      this.sitting = null
      const dx = this.pos.x - rt.keeper3d.root.position.x
      const dz = this.pos.z - rt.keeper3d.root.position.z
      if (Math.hypot(dx, dz) > 0.001) this.keeperYaw = Math.atan2(dx, dz)
    }
    this.keeperAmp = settle(this.keeperAmp, moving, dt)
    const ky = this.sitting ? this.sitting.y : groundHeight(this.pos.x, this.pos.z)
    rt.keeper.root.position.set(this.pos.x, ky, this.pos.z)
    rt.keeper3d.root.position.set(this.pos.x, this.sitting ? ky - 0.12 : ky, this.pos.z)
    const kDiff = ((this.keeperYaw - rt.keeper3d.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    rt.keeper3d.root.rotation.y += kDiff * Math.min(1, dtSec * 14)
    const activeAction: QCharAction = this.sitting
      ? 'sit'
      : moving
        ? 'walk'
        : this.clock < this.keeperActionUntil
          ? this.keeperAction
          : 'idle'
    QCharEngine.animate(rt.keeper3d, activeAction, this.clock, dtSec)
    const keeperSpeaking = this.clock < this.keeperSpeechUntil && rt.keeperSpeech.material.map !== null
    rt.keeperSpeech.visible = keeperSpeaking
    if (keeperSpeaking) rt.keeperSpeech.position.set(this.pos.x, ky + 2.05, this.pos.z)
    rt.penguinSprite.update(false, 0)

    this.syncRush(rt)
    this.syncCharm(rt)
    let activeBubbles = 0
    for (const v of rt.visitors) {
      if (v.active && this.clock < v.speechUntil && v.speech.material.map !== null) activeBubbles++
    }
    for (const v of rt.visitors) {
      if (!v.active) continue
      const wasMoving = v.state.moving
      v.state = stepVisitor(v.state, dt, VISITOR_SPEED, v.leaving ? { choose: () => [], idle: () => 1000 } : rt.visitorControl)
      if (v.leaving && v.state.route.length === 0) {
        // at the way out: gone
        v.active = false
        v.leaving = false
        if (v.rig3d) v.rig3d.root.visible = false
        v.emote.visible = false
        v.speech.visible = false
        continue
      }
      if (wasMoving && !v.state.moving && v.state.route.length === 0 && !v.leaving) {
        this.visitorArrived(rt, v)
        const arriveAnims: QCharAction[] = ['admire', 'photo', 'look_up', 'idle']
        v.action = arriveAnims[Math.floor(Math.random() * arriveAnims.length)]
        v.actionUntil = this.clock + 3.5 + Math.random() * 2.5
      }
      const showing = this.clock < v.emoteUntil
      v.emote.visible = showing && v.emote.material.map !== null
      if (showing) v.emote.position.set(v.state.pos.x, 1.7 + (1 - (v.emoteUntil - this.clock) / 2.5) * 0.25, v.state.pos.z)
      // Random sightseeing / daily-life speech bubbles above visitors' heads (max 3 at once)
      if (!v.leaving && this.clock >= v.nextSpeechAt && this.clock >= v.speechUntil && activeBubbles < 3) {
        const atShop = Math.hypot(v.state.pos.x - SHOP.x, v.state.pos.z - SHOP.z) < 2.4
        const line = pickVisitorLine(v.state.pos, atShop)
        const { texture, aspect } = createSpeechTexture(rt.T, line)
        const oldMap = v.speech.material.map
        v.speech.material.map = texture
        v.speech.material.needsUpdate = true
        oldMap?.dispose()
        const h = 0.56
        v.speech.scale.set(h * aspect, h, 1)
        v.speechUntil = this.clock + 4.2
        v.nextSpeechAt = this.clock + 12 + Math.random() * 14
        activeBubbles++
      }
      const speaking = this.clock < v.speechUntil && v.speech.material.map !== null
      v.speech.visible = speaking
      if (speaking) {
        const yBase = groundHeight(v.state.pos.x, v.state.pos.z)
        v.speech.position.set(v.state.pos.x, yBase + 2.05, v.state.pos.z)
      }
      v.amp = settle(v.amp, v.state.moving, dt)
      const rig3d = this.ensureVisitorRig(rt, v)
      const vy = groundHeight(v.state.pos.x, v.state.pos.z)
      const dx = v.state.pos.x - rig3d.root.position.x
      const dz = v.state.pos.z - rig3d.root.position.z
      if (v.state.moving && Math.hypot(dx, dz) > 0.001) v.yaw = Math.atan2(dx, dz)
      rig3d.root.visible = v.active
      rig3d.root.position.set(v.state.pos.x, vy, v.state.pos.z)
      const vDiff = ((v.yaw - rig3d.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      rig3d.root.rotation.y += vDiff * Math.min(1, dtSec * 12)
      rt.tmpSphere.center.set(v.state.pos.x, vy + 0.8, v.state.pos.z)
      rt.tmpSphere.radius = 1.4
      if (rt.frustum.intersectsSphere(rt.tmpSphere)) {
        const vAction: QCharAction = v.state.moving ? 'walk' : this.clock < v.actionUntil ? v.action : 'idle'
        QCharEngine.animate(rig3d, vAction, this.clock, dtSec)
      }
    }
    this.tickJellies(rt, dtSec)
    for (const s of rt.swarms) {
      if (rt.frustum.intersectsSphere(s.swarm.boundsSphere)) s.swarm.update(this.clock)
    }
    for (const b of rt.bubbles) {
      if (rt.frustum.intersectsSphere(b.boundsSphere)) b.update(this.clock)
    }
    for (const rig of rt.tankRigs.values()) {
      if (rt.frustum.intersectsSphere(rig.swarm.boundsSphere)) rig.swarm.update(this.clock)
      if (rt.frustum.intersectsSphere(rig.bubbles.boundsSphere)) rig.bubbles.update(this.clock)
    }
    for (const st of rt.staff3d.values()) {
      const dx = st.target.x - st.pos.x
      const dz = st.target.z - st.pos.z
      const dist = Math.hypot(dx, dz)
      let stAction: QCharAction = 'walk'
      if (dist > 0.25) {
        const step = Math.min(dist, 1.35 * dtSec)
        st.pos = { x: st.pos.x + (dx / dist) * step, z: st.pos.z + (dz / dist) * step }
        st.yaw = Math.atan2(dx, dz)
        const sDiff = ((st.yaw - st.rig.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI
        st.rig.root.rotation.y += sDiff * Math.min(1, dtSec * 10)
        st.rig.root.position.set(st.pos.x, groundHeight(st.pos.x, st.pos.z), st.pos.z)
      } else {
        if (this.clock >= st.waitUntil) {
          st.target = VISIT_SPOTS[Math.floor(Math.random() * VISIT_SPOTS.length)]
          st.waitUntil = this.clock + 4 + Math.random() * 5
          st.action = st.id === 'staff_guide' ? 'guide' : 'wave'
        }
        stAction = this.clock < this.showUntil ? 'cheer' : st.action
      }
      rt.tmpSphere.center.set(st.pos.x, st.rig.root.position.y + 0.8, st.pos.z)
      rt.tmpSphere.radius = 1.4
      if (rt.frustum.intersectsSphere(rt.tmpSphere)) {
        QCharEngine.animate(st.rig, stAction, this.clock, dtSec)
      }
    }
    if (rt.staff3d.has('staff_keeper') && now - this.lastStaffCleanAt > 15_000) {
      this.lastStaffCleanAt = now
      this.game.apply((save) => ({
        ...save,
        dirt: {
          coral: Math.max(0, (save.dirt.coral ?? 0) - 4),
          freshwater: Math.max(0, (save.dirt.freshwater ?? 0) - 4),
          deepsea: Math.max(0, (save.dirt.deepsea ?? 0) - 4),
        },
      }))
    }
    if (now - this.lastSync > 700) {
      this.lastSync = now
      this.syncKeeperAvatar()
      this.syncFish()
      this.syncLabels()
      this.syncMarket()
      this.syncFurniture()
      this.syncGround()
      this.syncTunnel()
      this.syncStaff(rt)
      if (now - rt.lastDayNightAt > 10_000 || rt.lastDayNightAt === 0) {
        rt.lastDayNightAt = now
        this.syncDayNight(rt)
      }
    }
    this.updateCamera()
    this.nightLights.tick(dt / 1000)
    this.updateSun()
    rt.renderer.render(rt.scene, rt.camera)
    this.perf?.frame(now, rt.renderer.info.render, rt.renderer.getPixelRatio())
    this.markReady()
    this.raf = requestAnimationFrame(this.frame)
  }

  private qualityMode: 'smooth' | 'high' = 'high'

  /** Switch between ultra-smooth mode (no shadow pass, DPR <= 1.2) and high quality (static 1536 shadows, DPR <= 1.5). */
  setQuality(mode: 'smooth' | 'high'): void {
    this.qualityMode = mode
    const rt = this.rt
    if (!rt) return
    const smooth = mode === 'smooth'
    rt.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, smooth ? 1.2 : 1.5))
    rt.renderer.shadowMap.enabled = !smooth
    rt.sun.castShadow = !smooth
    if (!smooth) refreshShadows(rt.renderer)
    this.resize()
  }

  /** Allow the HUD clock widget to preview dawn/day/sunset/night or follow real-world time. */
  setTimeOverride(mode: TimeOverride): void {
    this.timeOverride = mode
    if (this.rt) this.syncDayNight(this.rt)
  }

  /** Enter or leave closing hours: during CLOSED, all visitors smoothly walk out the entrance and a CLOSED sign appears. */
  setBusinessClosed(closed: boolean): void {
    if (this.businessClosed === closed) return
    this.businessClosed = closed
    const rt = this.rt
    if (!rt) return
    if (closed) {
      for (const v of rt.visitors) {
        if (v.active && !v.leaving) {
          v.leaving = true
          v.state = { ...v.state, route: findPath(v.state.pos, ENTRANCE, rt.obstacles, HALL_BOUNDS), waitMs: 0 }
        }
      }
      if (!this.closedSign) {
        const { texture } = createSpeechTexture(rt.T, '🔒 歇業休息中 · CLOSED')
        const mat = new rt.T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
        const sp = new rt.T.Sprite(mat)
        sp.position.set(ENTRANCE.x, 2.35, ENTRANCE.z - 0.5)
        sp.scale.set(2.4, 0.72, 1)
        rt.scene.add(sp)
        this.closedSign = sp
      }
      this.closedSign.visible = true
    } else {
      if (this.closedSign) this.closedSign.visible = false
      let k = 0
      const want = visitorCount(this.charm())
      for (const v of rt.visitors) {
        if (v.extra) continue
        if (v.charmRank === 0 || v.charmRank <= want - VISITOR_COUNT) {
          v.active = true
          v.leaving = false
          v.state = createVisitor(v.state.id, v.state.file, ENTRANCE, 420 * k++)
        }
      }
    }
  }

  /** Sync 3D sky, sun, hemisphere light, and 3-layer bulb-only night lighting with the local clock. */
  private syncDayNight(rt: Runtime): void {
    const hr = this.timeOverride === 'auto' ? undefined : effectiveHour(new Date(), this.timeOverride)
    const dn = dayNightAt(new Date(), hr)
    if (rt.scene.background instanceof rt.T.Color) rt.scene.background.setHex(dn.skyHex)
    else rt.scene.background = new rt.T.Color(dn.skyHex)
    if (rt.scene.fog && 'color' in rt.scene.fog) (rt.scene.fog as THREE_NS.Fog).color.setHex(dn.skyHex)
    rt.sun.color.setHex(dn.sunHex)
    rt.sun.intensity = dn.sunIntensity * 1.65
    rt.hemi.color.setHex(dn.hemiSkyHex)
    rt.hemi.groundColor.setHex(dn.hemiGroundHex)
    rt.hemi.intensity = dn.hemiIntensity * 1.45

    this.nightLights.sync(
      rt.T,
      rt.scene,
      this.game.save.furniture,
      rt.furniture,
      this.lampStates,
      dn.nightFactor,
      this.camTarget.x,
      this.camTarget.z,
    )
  }

  /** Spawn any coin-unlocked 3D staff assistants into the hall. */
  private syncStaff(rt: Runtime): void {
    const unlocked = this.game.save.staffUnlocked ?? []
    for (const id of unlocked) {
      if (rt.staff3d.has(id)) continue
      const def = STAFF_CATALOG.find((s) => s.id === id)
      if (!def) continue
      const preset = QCharEngine.PRESETS[def.presetIndex] ?? QCharEngine.PRESETS[1]
      const rig = QCharEngine.build(rt.T, preset, 'game')
      const start = VISIT_SPOTS[def.presetIndex % VISIT_SPOTS.length]
      rig.root.position.set(start.x, groundHeight(start.x, start.z), start.z)
      groundCharacter(rt.T, rig.root)
      rt.scene.add(rig.root)
      rt.staff3d.set(id, {
        id,
        name: def.name,
        role: def.role,
        rig,
        pos: { ...start },
        target: VISIT_SPOTS[(def.presetIndex + 3) % VISIT_SPOTS.length],
        yaw: 0,
        waitUntil: this.clock + 3,
        action: id === 'staff_guide' ? 'guide' : 'wave',
      })
    }
  }
}
