<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Game } from './game/game'
import { exportSaveCode, importSaveCode } from './game/saveTransfer'
import { describeImportError } from './game/startup'
import type { SaveStore } from './storage/types'
import { SceneManager } from './scenes/sceneManager'
import { Tank2DScene } from './scenes/tank2d/Tank2DScene'
import { LazyScene, loadingPlaceholder } from './scenes/lazyScene'
import type { HotspotAction } from './scenes/shop3d/hall'
import { ZONE_LABELS } from './scenes/tank2d/layout'
import type { Scene, SceneId } from './scenes/types'
import { ZONES, type Zone } from './data/types'
import { careCount } from './sim/fish'
import ShopSheet from './ui/ShopSheet.vue'
import { isMuted, playClick, playCoin, toggleMute } from './audio/sfx'
import { awardAchievements, canClaimDaily } from './game/extras'
const CharacterCreator3D = defineAsyncComponent(() => import('./ui/CharacterCreator3D.vue'))
const InteractiveMachineModal = defineAsyncComponent(() => import('./ui/InteractiveMachineModal.vue'))
import type { MachineKind } from './scenes/minigames/interactiveResults'
import { getAquariumClock, type TimeOverride } from './game/clock'
import { assetUrl } from './data/assets'
import ToolBar from './ui/ToolBar.vue'
import ShortcutsSheet from './ui/ShortcutsSheet.vue'
import { shortcutFor } from './ui/shortcuts'
import BuildBar from './ui/BuildBar.vue'
import type { Ground } from './scenes/shop3d/plaza'
import { charmOf, migrateWorldFurniture, sellFurniture } from './game/furniture'
import BookSheet from './ui/BookSheet.vue'
import { CHARM_CAP } from './data/furniture'
import GoalBar from './ui/GoalBar.vue'
import QuestBook, { type QuestTab } from './ui/QuestBook.vue'
import QHearts from './ui/q/QHearts.vue'
import { ORDERS, orderStatus, starsFor } from './game/orders'
import { claimGoal, currentGoal } from './game/goals'
import { describeEconomyError } from './game/shopActions'
import { SPECIES } from './data/species'
import { PEARL } from './data/items'
import type { ToolState } from './scenes/tank2d/interact'
import { downloadBlob } from './scenes/tank2d/photo'
import TutorialOverlay from './ui/TutorialOverlay.vue'
import CuteIcon from './ui/CuteIcon.vue'
import QBadge from './ui/q/QBadge.vue'
import { TUTORIAL_STEPS, activeTutorialStep, advanceTutorial, prepareTutorialStep } from './game/tutorial'

const props = defineProps<{ game: Game; store: SaveStore; saveStatus: { failed: boolean } }>()

if (!props.game.save.worldMigrated) {
  props.game.apply(migrateWorldFurniture)
}

const INTERACTIVE_PACK_IDS = [
  'interactive_claw_machine',
  'facility_feed_dispenser',
  'interactive_coin_press',
  'interactive_photo_booth',
] as const
try {
  if (!localStorage.getItem('fish_interactive_pack_v3')) {
    props.game.apply((save) => {
      const nextStock = { ...save.furnitureStock }
      for (const id of INTERACTIVE_PACK_IDS) {
        const hasPlaced = save.furniture.some((f) => f.itemId === id)
        if (!hasPlaced && (nextStock[id] ?? 0) < 1) nextStock[id] = 1
      }
      return { ...save, furnitureStock: nextStock }
    })
    localStorage.setItem('fish_interactive_pack_v3', '1')
  }
} catch {
  // ignore storage errors
}

const container = ref<HTMLElement | null>(null)
const active = ref<SceneId>('aquarium3d')
const name = ref(props.game.save.player.name)
const coins = ref(props.game.save.player.coins)
const showBackup = ref(false)
const photoMode = ref(false)
const dailyReady = ref(canClaimDaily(props.game.save))
const showStats = ref(false)
/** The 選單 popover (settings and the less-used panels) and the 地圖 popover (walk somewhere / look into a tank). */
const showMenu = ref(false)
const showMap = ref(false)
/** Bumped when coins go up, to replay the little hop on the coin pill. */
const coinHop = ref(0)
const ZONE_TANK_NAMES: Record<Zone, string> = { freshwater: '淡水缸', coral: '珊瑚礁缸', deepsea: '深海缸' }
/** Close the 選單 / 地圖 popovers on a tap anywhere else. */
function onOutsidePointer(ev: PointerEvent): void {
  const t = ev.target as HTMLElement | null
  if (showMenu.value && !t?.closest('.menu-wrap')) showMenu.value = false
  if (showMap.value && !t?.closest('.map-wrap')) showMap.value = false
}
window.addEventListener('pointerdown', onOutsidePointer, true)
function menuDo(fn: () => void): void {
  showMenu.value = false
  fn()
}
function mapGo(x: number, z: number): void {
  showMap.value = false
  manager?.scene()?.goTo?.(x, z)
}
function mapTank(z: Zone): void {
  showMap.value = false
  pickZone(z)
  show('tank2d')
  checkTutorialProgress()
}
const fishCount = ref(props.game.save.fish.length)
const qPortrait = ref<string | null>((props.game.save.player as { qPortrait?: string }).qPortrait ?? null)
const muted = ref(isMuted())
function onToggleMute(): void {
  muted.value = toggleMute()
}
function rotateBuildTouch(): void {
  playClick()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }))
}
function snap3DPostcard(): void {
  const canvas = container.value?.querySelector('canvas')
  if (!canvas) return say('找不到畫面可截圖')
  canvas.toBlob((blob) => {
    if (!blob) return say('截圖失敗，請再試一次')
    downloadBlob(blob, `${name.value || 'aquarium'}-postcard.png`)
    say('📸 已拍下水族館紀念明信片並下載！')
  }, 'image/png')
}
const hoverInfo = ref<{ name: string; sub: string; x: number; y: number } | null>(null)
/** Keep the mouse tooltip on screen: flip it to the left of / above the cursor near the right / bottom edge. */
const hoverTipStyle = computed(() => {
  const h = hoverInfo.value
  if (!h) return {}
  const flipX = h.x > window.innerWidth - 300
  const flipY = h.y > window.innerHeight - 90
  return {
    left: flipX ? 'auto' : `${h.x + 16}px`,
    right: flipX ? `${window.innerWidth - h.x + 12}px` : 'auto',
    top: flipY ? 'auto' : `${h.y + 16}px`,
    bottom: flipY ? `${window.innerHeight - h.y + 12}px` : 'auto',
  }
})
const exportCode = ref('')
const importText = ref('')
const message = ref('')
const zone = ref<Zone>('freshwater')
const showShop = ref(false)
const showMemorial = ref(false)
const showOrders = ref(false)
const questTab = ref<QuestTab | undefined>(undefined)
const showHelp = ref(false)
const stars = ref(starsFor(props.game.save.reputation))
const orderReady = ref(0)
let starsShown = stars.value
let pearlCount = props.game.save.memorial.length
const avatar = ref(props.game.save.player.avatar)
const firstRun = props.game.save.player.avatar === null
const showCharacter = ref(firstRun)
const care = ref(careCount(props.game.save.fish))
const goal = ref(currentGoal(props.game.save))
const tool = ref<ToolState>({ tool: 'care', foodId: null })
const inventory = ref<Record<string, number>>({ ...props.game.save.inventory })
const toast = ref('')
/** What E would use from where the keeper stands. */
const nearLabel = ref<string | null>(null)
/** Build mode: null when off; itemId null while tidying. */
const build = ref<{ itemId: string | null; tile: Ground | null } | null>(null)
const buildZone = ref<Zone>('freshwater')
const stock = ref<Record<string, number>>({ ...props.game.save.furnitureStock })
const placedCount = ref(props.game.save.furniture.length)
const stockTotal = computed(() => Object.values(stock.value).reduce((a, b) => a + b, 0))
const charm = ref(charmOf(props.game.save))
let toastTimer = 0
let tank: Tank2DScene | null = null
let manager: SceneManager | null = null
let timer = 0

function closeAllModals(): void {
  showShop.value = false
  showOrders.value = false
  showMemorial.value = false
  if (props.game.save.player.avatar !== null) showCharacter.value = false // the first-run pick cannot be skipped
  showBackup.value = false
  showHelp.value = false
  showStats.value = false
  activeMachine.value = null
  showMenu.value = false
  showMap.value = false
  photoMode.value = false
}

function show(id: SceneId): void {
  closeAllModals()
  build.value = null
  hoverInfo.value = null
  try {
    manager?.switchTo(id)
    active.value = id
    if (id === 'aquarium3d') manager?.scene()?.setQuality?.(qualityMode.value)
  } catch (e) {
    if (id === 'tank2d') throw e
    console.warn('could not show', id, e)
    say('這個裝置無法顯示 3D 畫面，改用 2D 魚缸。')
    show('tank2d')
  }
}

/** The keeper did something in the 3D shop. */
function onShopAction(action: HotspotAction): void {
  if (action.kind === 'shop') showShop.value = true
  else if (action.kind === 'tank') {
    pickZone(action.zone)
    show('tank2d')
  }
}

/** Enter build mode with a piece from the stock (null: tidy what is placed), going to the 3D hall first. */
function startBuild(itemId: string | null): void {
  showShop.value = false
  if (active.value !== 'aquarium3d' || manager?.active() !== 'aquarium3d') show('aquarium3d')
  const scene = manager?.scene()
  if (itemId === null) scene?.setOrganizeMode?.()
  else {
    scene?.setBuildZone?.(buildZone.value)
    scene?.setBuildMode?.(itemId)
  }
  build.value = { itemId, tile: null }
}

/** Sell one piece from the furniture backpack for 50% coin refund. */
function sellStockItem(itemId: string): void {
  try {
    let refund = 0
    props.game.apply((save) => {
      const res = sellFurniture(save, itemId)
      refund = res.refund
      return res.save
    })
    refresh()
    say(`已出售家具，獲得 +${refund} 金幣`)
  } catch (e) {
    say(describeEconomyError(e))
  }
}

/** Lay a tile on plaza cells the player clicks. */
function startTile(ground: Ground): void {
  if (manager?.active() !== 'aquarium3d') show('aquarium3d')
  manager?.scene()?.setTileMode?.(ground)
  build.value = { itemId: null, tile: ground }
}

/** Which fish room the display tank being placed belongs to. */
function pickBuildZone(z: Zone): void {
  buildZone.value = z
  manager?.scene()?.setBuildZone?.(z)
}

/** Sell one piece from the 佈置 stock; if that was the last one in hand, go back to tidying. */
function sellFromBuild(itemId: string): void {
  sellStockItem(itemId)
  if ((props.game.save.furnitureStock[itemId] ?? 0) === 0 && build.value?.itemId === itemId) startBuild(null)
}

function openShopFromBuild(): void {
  endBuild()
  showShop.value = true
}

function openQuests(tab?: QuestTab): void {
  questTab.value = tab
  showOrders.value = true
}

function endBuild(): void {
  manager?.scene()?.setBuildMode?.(null)
  manager?.scene()?.setTileMode?.(null)
  build.value = null
}

function say(text: string): void {
  toast.value = text
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = ''), 2500)
}

let lastInvSig = ''
let lastStockSig = ''

function refresh(): void {
  // Badges are given out by themselves as soon as the hall meets them (simplification #5: no claiming).
  // Not during the tutorial, so its coin steps stay clean; the first badges pop right after it.
  const badges = activeTutorialStep(props.game.save) ? null : awardAchievements(props.game.save)
  if (badges?.awarded.length) {
    props.game.apply(() => badges.save)
    for (const a of badges.awarded) say(`拿到徽章「${a.title}」！+${a.reward} 金幣（在圖鑑裡）`)
  }
  const prevCoins = coins.value
  name.value = props.game.save.player.name
  coins.value = props.game.save.player.coins
  if (coins.value > prevCoins) {
    playCoin()
    coinHop.value++
  }
  const invSig = Object.entries(props.game.save.inventory).map(([k, v]) => `${k}:${v}`).join('|')
  if (invSig !== lastInvSig) {
    lastInvSig = invSig
    inventory.value = { ...props.game.save.inventory }
  }
  const stockSig = Object.entries(props.game.save.furnitureStock).map(([k, v]) => `${k}:${v}`).join('|')
  if (stockSig !== lastStockSig) {
    lastStockSig = stockSig
    stock.value = { ...props.game.save.furnitureStock }
  }
  placedCount.value = props.game.save.furniture.length
  fishCount.value = props.game.save.fish.length
  qPortrait.value = (props.game.save.player as { qPortrait?: string }).qPortrait ?? null
  dailyReady.value = canClaimDaily(props.game.save)
  charm.value = charmOf(props.game.save)
  care.value = careCount(props.game.save.fish)
  goal.value = currentGoal(props.game.save)
  stars.value = starsFor(props.game.save.reputation)
  if (stars.value > starsShown) say(`口碑升到 ${stars.value} 星了！有新的委託可以接`)
  starsShown = stars.value
  const t = Date.now()
  orderReady.value = ORDERS.filter((o) => {
    const s = orderStatus(props.game.save, o, t)
    return s.done && !s.locked && !s.cooling
  }).length
  avatar.value = props.game.save.player.avatar
  const pearls = props.game.save.memorial
  if (pearls.length > pearlCount) {
    const last = pearls[pearls.length - 1]
    const zh = SPECIES.find((s) => s.id === last.speciesId)?.zh ?? '一條魚'
    say(`${zh} 安詳離世，化成了一顆紀念珍珠（在紀念冊裡）`)
  }
  pearlCount = pearls.length
  checkTutorialProgress()
}

const tutStep = ref(activeTutorialStep(props.game.save))
const tutPhase = ref<'intro' | 'active' | 'complete'>(tutStep.value ? (tutStep.value.step === 1 ? 'active' : 'intro') : 'active')
let initialFoodCount = props.game.save.inventory.food_basic ?? 0
let initialCoins = props.game.save.player.coins
let initialFurniture = props.game.save.furniture.length

function tutLocked(cap: 'character' | 'build' | 'tank2d' | 'shop' | 'other'): boolean {
  const s = tutStep.value
  if (!s) return false
  if (cap === 'other') return true
  return !s.allow.includes(cap)
}

function checkTutorialProgress(): void {
  const s = activeTutorialStep(props.game.save)
  tutStep.value = s
  if (!s || tutPhase.value === 'complete') return
  const save = props.game.save
  let done = false
  if (s.step === 1) done = save.player.avatar !== null
  else if (s.step === 2 || s.step === 3) done = save.furniture.length > initialFurniture
  else if (s.step === 4) done = active.value === 'tank2d'
  else if (s.step === 5) done = (save.inventory.food_basic ?? 0) < initialFoodCount
  else if (s.step === 6) done = save.player.coins > initialCoins && active.value === 'tank2d'
  else if (s.step === 7) done = showShop.value
  if (done) tutPhase.value = 'complete'
}

function snapshotTutorialBaseline(): void {
  initialFoodCount = props.game.save.inventory.food_basic ?? 0
  initialCoins = props.game.save.player.coins
  initialFurniture = props.game.save.furniture.length
}

function startTutorialStep(): void {
  tutPhase.value = 'active'
  const step = tutStep.value?.step
  if (step) props.game.apply((s) => prepareTutorialStep(s, step))
  snapshotTutorialBaseline()
}

function claimTutorialStep(): void {
  props.game.apply((s) => advanceTutorial(s))
  const next = activeTutorialStep(props.game.save)
  tutStep.value = next
  tutPhase.value = next ? 'intro' : 'active'
  snapshotTutorialBaseline()
  if (!next) say('🎉 恭喜完成全部新手任務，正式開館！所有功能已全面解鎖')
  refresh()
}

function claim(id: string): void {
  try {
    const before = props.game.save.player.coins
    props.game.apply((s) => claimGoal(s, id))
    say(`目標完成！領到 ${props.game.save.player.coins - before} 枚金幣 🪙`)
  } catch (e) {
    say(describeEconomyError(e))
  }
  refresh()
}

function pickTool(t: ToolState): void {
  tool.value = t
  tank?.setTool(t)
}

async function takePhoto(): Promise<void> {
  const blob = await tank?.takePhoto()
  if (!blob) {
    say('現在拍不了照，請再試一次')
    return
  }
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  downloadBlob(blob, `aquarium-${stamp}.png`)
  say('已存下照片')
}

function pickZone(z: Zone): void {
  zone.value = z
  tank?.setZone(z)
  if (tool.value.tool === 'decor') pickTool({ tool: 'decor', itemId: null }) // the chosen item belonged to the other tank
}

function openBackup(): void {
  exportCode.value = exportSaveCode(props.game, Date.now())
  message.value = ''
  showBackup.value = true
}

async function copyCode(): Promise<void> {
  try {
    await navigator.clipboard.writeText(exportCode.value)
    message.value = '已複製代碼。'
  } catch {
    message.value = '無法自動複製，請長按代碼文字，手動選取後複製。'
  }
}

async function doImport(): Promise<void> {
  const code = importText.value.trim()
  if (!code) {
    message.value = '請先貼上存檔代碼。'
    return
  }
  if (!window.confirm('匯入會覆蓋目前的進度，確定嗎？')) return
  try {
    await importSaveCode(code, props.game, props.store, Date.now())
    refresh()
    exportCode.value = exportSaveCode(props.game, Date.now())
    importText.value = ''
    message.value = '已匯入，進度已更新。'
  } catch (e) {
    message.value = describeImportError(e)
  }
}

/** Page-level keys: switch view, open a sheet, close one. The 3D hall handles its own keys (W A S D E F, arrows). */
function onShortcut(ev: KeyboardEvent): void {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return
  const el = ev.target as HTMLElement | null
  const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')
  const overlay = showMenu.value || showMap.value || showShop.value || showMemorial.value || showOrders.value || showBackup.value || showCharacter.value || showHelp.value
  const action = shortcutFor(ev.key, { typing, overlay, scene: active.value, building: build.value !== null })
  if (!action) return
  if (action === 'close') {
    if (showMenu.value || showMap.value) {
      showMenu.value = false
      showMap.value = false
    } else if (showHelp.value) showHelp.value = false
    else if (showShop.value) showShop.value = false
    else if (showOrders.value) showOrders.value = false
    else if (showMemorial.value) showMemorial.value = false
    else if (showBackup.value) showBackup.value = false
    else if (showCharacter.value && props.game.save.player.avatar !== null) showCharacter.value = false // the first-run pick cannot be skipped
  } else if (action === 'tank2d' || action === 'aquarium3d') show(action)
  else if (action === 'build') startBuild(null)
  else if (action === 'orders') openQuests()
  else if (action === 'memorial') showMemorial.value = true
  else if (action === 'backup') openBackup()
  else showHelp.value = !showHelp.value
  ev.preventDefault()
}

async function loadShop3D(): Promise<Scene> {
  const { Shop3DScene } = await import('./scenes/shop3d/Shop3DScene')
  return new Shop3DScene(props.game, {
    act: onShopAction,
    say,
    unavailable: () => show('tank2d'),
    built: refresh,
    buildEnded: () => {
      build.value = null
      hoverInfo.value = null
    },
    near: (label) => (nearLabel.value = label),
    onHoverInfo: (info) => (hoverInfo.value = info),
    openMachine: (kind) => (activeMachine.value = kind),
    nearMachine: (info) => (nearMachine.value = info),
  })
}

onMounted(() => {
  window.addEventListener('keydown', onShortcut)
  if (!container.value) return
  manager = new SceneManager(container.value, {
    tank2d: () => {
      tank = new Tank2DScene(props.game, { changed: refresh, say })
      tank.setZone(zone.value)
      tank.setTool(tool.value)
      return tank
    },
    // three.js and the 3D hall are fetched only now, so the page and its HUD show before the 3D code arrives
    aquarium3d: () =>
      new LazyScene('aquarium3d', loadShop3D, {
        placeholder: loadingPlaceholder('🐠 水族館載入中…'),
        failed: () => {
          say('3D 水族館載入失敗，先用 2D 魚缸吧。')
          show('tank2d')
        },
      }),
  })
  show('aquarium3d')
  manager?.scene()?.setQuality?.(qualityMode.value)
  if (anyFullscreenModal.value) manager?.scene()?.stop()
  timer = window.setInterval(() => {
    nowTick.value = Date.now()
    props.game.tick(nowTick.value)
    manager?.scene()?.setBusinessClosed?.(clockInfo.value.businessState === 'CLOSED')
    refresh()
  }, 1000)
})

const qualityMode = ref<'smooth' | 'high'>((() => {
  try {
    return localStorage.getItem('fish_quality_mode') === 'smooth' ? 'smooth' : 'high'
  } catch {
    return 'high'
  }
})())

function toggleQuality(): void {
  qualityMode.value = qualityMode.value === 'high' ? 'smooth' : 'high'
  try {
    localStorage.setItem('fish_quality_mode', qualityMode.value)
  } catch {
    // ignore storage errors
  }
  manager?.scene()?.setQuality?.(qualityMode.value)
  say(qualityMode.value === 'smooth' ? '⚡ 已切換「極速流暢」模式（關閉即時陰影＋降解析度）' : '🎨 已切換「高畫質」模式（開啟 1536 柔和陰影）')
}

const activeMachine = ref<MachineKind | null>(null)
const anyFullscreenModal = computed(
  () =>
    !!activeMachine.value ||
    showCharacter.value ||
    showShop.value ||
    showOrders.value ||
    showMemorial.value ||
    showBackup.value,
)
watch(anyFullscreenModal, (paused) => {
  if (active.value !== 'aquarium3d') return
  const s = manager?.scene()
  if (!s) return
  if (paused) s.stop()
  else s.start()
})
const nearMachine = ref<{ kind: MachineKind; label: string; icon: string; cost: number } | null>(null)
const nowTick = ref(Date.now())
const timeOverride = ref<TimeOverride>('auto')
const nightEventOpen = ref(false)
const clockInfo = computed(() => getAquariumClock(new Date(nowTick.value), timeOverride.value, nightEventOpen.value))

const TIME_MODES: readonly TimeOverride[] = ['auto', 'dawn', 'day', 'sunset', 'night']
const TIME_MODE_NAMES: Record<TimeOverride, string> = {
  auto: '現實時間',
  dawn: '清晨預覽',
  day: '白天預覽',
  sunset: '夕陽預覽',
  night: '夜晚預覽',
}

function cycleTimeOverride(): void {
  const next = TIME_MODES[(TIME_MODES.indexOf(timeOverride.value) + 1) % TIME_MODES.length]
  timeOverride.value = next
  manager?.scene()?.setTimeOverride?.(next)
  manager?.scene()?.setBusinessClosed?.(clockInfo.value.businessState === 'CLOSED')
  say(`🕒 光影時段切換為：${TIME_MODE_NAMES[next]}`)
}

function toggleNightEvent(): void {
  nightEventOpen.value = !nightEventOpen.value
  manager?.scene()?.setBusinessClosed?.(clockInfo.value.businessState === 'CLOSED')
  say(nightEventOpen.value ? '✨ 已加開夜間星光夜場營業！遊客重新入場賞夜燈' : '🔒 已切回歇業休息模式，遊客陸續離場')
}

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onOutsidePointer, true)
  window.removeEventListener('keydown', onShortcut)
  window.clearInterval(timer)
  window.clearTimeout(toastTimer)
  manager?.dispose()
})
</script>

<template>
  <div class="shell">
    <main ref="container" class="stage"></main>

    <div v-show="!photoMode" class="hud-top">
      <header class="hud-corners">
        <div class="hud-left">
          <div class="hud-char q-card">
            <button type="button" class="avatar-frame" title="3D 館長創角與換裝" aria-label="修改館長" @click="showCharacter = true">
              <img v-if="qPortrait" :src="qPortrait" alt="" />
              <img v-else-if="avatar" :src="assetUrl(`${avatar}.webp`)" alt="" />
              <span v-else class="avatar-fallback">🧑‍✈️</span>
              <span class="lv-badge" :aria-label="`口碑 ${stars} 星`">★{{ stars }}</span>
            </button>
            <div class="char-meta">
              <div class="char-top">
                <strong class="char-name">{{ name }}</strong>
                <button type="button" class="info-btn" title="館長與水族館資訊" :aria-pressed="showStats" @click="showStats = !showStats">i</button>
              </div>
              <div class="char-res">
                <span :key="coinHop" class="res-pill coin" :class="{ 'q-hop': coinHop > 0 }" aria-label="金幣">🪙 {{ coins }}</span>
                <span v-show="(inventory[PEARL.id] ?? 0) > 0" class="res-pill pearl-pill" :aria-label="PEARL.zh">
                  <img :src="assetUrl(PEARL.icon)" alt="" />{{ inventory[PEARL.id] ?? 0 }}
                </span>
                <button v-if="care > 0" type="button" class="res-pill care-pill" title="前往照顧需要關心的魚" @click="show('tank2d')">❤️ {{ care }}</button>
              </div>
            </div>
            <div v-if="showStats" class="char-popover q-card q-pop-in" role="region" aria-label="館長資訊">
              <div>魅力：<QHearts :value="charm" :max="CHARM_CAP" :size="16" /></div>
              <div>🐠 魚隻數：<strong>{{ fishCount }}</strong> 條</div>
              <div>🏛 場上模組：<strong>{{ placedCount }}</strong> 件</div>
              <div>🎒 佈置庫存：<strong>{{ stockTotal }}</strong> 件</div>
            </div>
          </div>
          <div class="clock-pill q-card" :title="`${clockInfo.dateText} · ${clockInfo.countdownText}`">
            <span class="clk-time">{{ clockInfo.periodIcon }} {{ clockInfo.timeText }}</span>
            <span class="clk-status" :class="{ open: clockInfo.acceptsVisitors, closed: clockInfo.businessState === 'CLOSED' }">{{ clockInfo.statusLabel }}</span>
          </div>
          <button v-if="active === 'tank2d'" type="button" class="q-btn is-aqua back-hall" title="回 3D 展館 (快捷鍵 2)" :disabled="tutLocked('other')" @click="show('aquarium3d')">
            <CuteIcon name="home" :size="24" />回展館
          </button>
        </div>

        <nav class="hud-actions" aria-label="主功能列">
          <button type="button" class="q-btn is-butter hud-btn" title="商店" :disabled="tutLocked('shop')" @click="(showShop = true), checkTutorialProgress()">
            <CuteIcon name="shop" :size="30" /><span class="h-txt">商店</span>
          </button>
          <button type="button" class="q-btn is-pink hud-btn" title="佈置模式 (快捷鍵 B)" :disabled="tutLocked('build')" @click="startBuild(null)">
            <CuteIcon name="build" :size="30" /><span class="h-txt">佈置</span>
            <QBadge :value="stockTotal" />
          </button>
          <button type="button" class="q-btn is-mint hud-btn" title="任務 (快捷鍵 O)" :disabled="tutLocked('other')" @click="openQuests()">
            <CuteIcon name="orders" :size="30" /><span class="h-txt">任務</span>
            <QBadge :value="orderReady + (dailyReady ? 1 : 0) + (goal?.progress.done ? 1 : 0)" />
          </button>
          <button type="button" class="q-btn is-aqua hud-btn" title="圖鑑 (快捷鍵 M)" :disabled="tutLocked('other')" @click="showMemorial = true">
            <CuteIcon name="book" :size="30" /><span class="h-txt">圖鑑</span>
          </button>
          <div class="menu-wrap">
            <button type="button" class="q-btn is-lilac hud-btn" title="選單" :aria-expanded="showMenu" :disabled="tutLocked('other')" @click="showMenu = !showMenu">
              <CuteIcon name="menu" :size="30" /><span class="h-txt">選單</span>
            </button>
            <div v-if="showMenu" class="hud-menu q-card q-pop-in" role="menu" aria-label="選單">
              <button v-if="active === 'aquarium3d'" type="button" class="menu-item" role="menuitem" @click="menuDo(() => (photoMode = true))"><CuteIcon name="photo" :size="26" />拍照</button>
              <button type="button" class="menu-item" role="menuitem" @click="menuDo(openBackup)"><CuteIcon name="save" :size="26" />存檔</button>
              <button type="button" class="menu-item" role="menuitem" @click="onToggleMute"><CuteIcon :name="muted ? 'soundOff' : 'soundOn'" :size="26" />{{ muted ? '音效：關' : '音效：開' }}</button>
              <button v-if="active === 'aquarium3d'" type="button" class="menu-item" role="menuitem" @click="toggleQuality"><CuteIcon name="sparkle" :size="26" />{{ qualityMode === 'smooth' ? '畫質：流暢' : '畫質：高' }}</button>
              <button type="button" class="menu-item" role="menuitem" @click="cycleTimeOverride"><span class="menu-emoji">{{ clockInfo.periodIcon }}</span>{{ TIME_MODE_NAMES[timeOverride] }}</button>
              <button type="button" class="menu-item" role="menuitem" @click="toggleNightEvent"><span class="menu-emoji">✨</span>{{ nightEventOpen ? '關閉星光夜場' : '加開星光夜場' }}</button>
              <button type="button" class="menu-item" role="menuitem" @click="menuDo(() => (showHelp = true))"><CuteIcon name="help" :size="26" />說明</button>
            </div>
          </div>
        </nav>
      </header>
      <div v-if="saveStatus.failed" class="warn" role="alert">
        ⚠ 目前無法儲存進度（瀏覽器的儲存空間被封鎖或已滿）。關閉頁面後進度可能會消失，請到「選單 → 存檔」複製備份代碼。
      </div>
    </div>

    <div v-show="!photoMode" class="hud-bottom-dock" :class="{ 'tank-mode': active === 'tank2d' }">
      <button
        v-if="active === 'aquarium3d' && !build && nearMachine"
        type="button"
        class="q-btn is-butter machine-interact-btn"
        @click="activeMachine = nearMachine.kind"
      >
        {{ nearMachine.icon }} 開始玩「{{ nearMachine.label }}」（投幣 {{ nearMachine.cost }} 幣 · 點擊或按 E）
      </button>
      <div v-if="goal && !tutStep" class="goal-wrap">
        <GoalBar :goal="goal.goal" :progress="goal.progress" @claim="claim(goal.goal.id)" @open="openQuests('main')" />
      </div>

      <nav v-if="active === 'tank2d'" class="zones" aria-label="魚缸">
        <button v-for="z in ZONES" :key="z" type="button" :class="{ on: zone === z }" :aria-pressed="zone === z" @click="pickZone(z)">
          {{ ZONE_LABELS[z] }}
        </button>
      </nav>
    </div>

    <div v-if="active === 'aquarium3d' && !build && !photoMode" class="map-wrap">
      <div v-if="showMap" class="map-pop q-card q-pop-in" role="menu" aria-label="地圖">
        <p class="map-head">走過去</p>
        <div class="map-grid">
          <button type="button" class="map-item" :disabled="tutLocked('other')" @click="mapGo(6.0, -3.5)">商店</button>
          <button type="button" class="map-item" :disabled="tutLocked('other')" @click="mapGo(-6, -2.5)">珊瑚館</button>
          <button type="button" class="map-item" :disabled="tutLocked('other')" @click="mapGo(0, -2.5)">森林館</button>
          <button type="button" class="map-item" :disabled="tutLocked('other')" @click="mapGo(11.6, -1.5)">水母館</button>
          <button type="button" class="map-item" :disabled="tutLocked('other')" @click="mapGo(0, 10.5)">大廣場</button>
        </div>
        <p class="map-head">看魚缸</p>
        <div class="map-grid">
          <button v-for="z in ZONES" :key="z" type="button" class="map-item tank" :disabled="tutLocked('tank2d')" @click="mapTank(z)">{{ ZONE_TANK_NAMES[z] }}</button>
        </div>
        <button type="button" class="map-item show" :disabled="tutLocked('other')" @click="(showMap = false), manager?.scene()?.startShow?.()">🎪 舉辦表演秀</button>
      </div>
      <button type="button" class="q-btn is-mint q-round map-btn" title="地圖：快速前往與看魚缸" :aria-expanded="showMap" :disabled="tutLocked('tank2d') && tutLocked('other')" @click="showMap = !showMap">
        <CuteIcon name="map" :size="30" /><span class="map-txt">地圖</span>
      </button>
    </div>
    <TutorialOverlay v-if="tutStep && !showCharacter" :step="tutStep" :phase="tutPhase" :total="TUTORIAL_STEPS.length" @start="startTutorialStep" @claim="claimTutorialStep" />
    <InteractiveMachineModal v-if="activeMachine" :game="game" :initial-kind="activeMachine" @updated="refresh" @say="say" @close="activeMachine = null" />
    <div v-if="photoMode" class="photo-bar">
      <button type="button" class="q-btn is-aqua photo-snap" @click="snap3DPostcard">📸 拍下明信片 PNG</button>
      <button type="button" class="q-btn photo-exit" @click="photoMode = false">✕ 離開拍照</button>
    </div>
    <ToolBar v-if="active === 'tank2d'" :tool="tool" :inventory="inventory" :zone="zone" @pick="pickTool" @photo="takePhoto" @shop="showShop = true" />
    <p v-if="toast" class="toast" role="status">{{ toast }}</p>
    <p v-if="nearLabel && active === 'aquarium3d' && !build" class="near" aria-live="polite"><kbd>E</kbd> 互動：{{ nearLabel }}</p>
    <div
      v-if="hoverInfo && active === 'aquarium3d'"
      class="hover-tip"
      :style="hoverTipStyle"
    >
      <strong>{{ hoverInfo.name }}</strong>
      <span>{{ hoverInfo.sub }}</span>
    </div>
    <CharacterCreator3D v-if="showCharacter" :game="game" @done="showCharacter = false; refresh(); manager?.scene()?.reloadKeeper3D?.()" @close="showCharacter = false" />
    <QuestBook v-if="showOrders" :game="game" :initial-tab="questTab" @close="showOrders = false" @changed="refresh" />
    <ShortcutsSheet v-if="showHelp" @close="showHelp = false" />
    <BookSheet v-if="showMemorial" :game="game" @close="showMemorial = false" />
    <ShopSheet v-if="showShop" :game="game" @close="showShop = false" @changed="refresh" @build="startBuild" @visit-tank="(z) => { pickZone(z); show('tank2d') }" />
    <BuildBar v-if="build" :item-id="build.itemId" :tile="build.tile" :zone="buildZone" :stock="stock" :charm="charm" :placed="placedCount" @pick="startBuild" @organize="startBuild(null)" @rotate="rotateBuildTouch" @tile="startTile" @zone="pickBuildZone" @sell="sellFromBuild" @shop="openShopFromBuild" @done="endBuild" />
    <section v-if="showBackup" class="sheet" role="dialog" aria-label="存檔備份">
      <div class="sheet-body">
        <h2>存檔備份</h2>
        <label>
          匯出代碼（存好這串文字，換手機或清除資料後可匯入）
          <textarea readonly rows="4" :value="exportCode" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
        </label>
        <button type="button" @click="copyCode">複製代碼</button>
        <label>
          匯入代碼
          <textarea v-model="importText" rows="4" placeholder="貼上以 FISH1. 開頭的代碼"></textarea>
        </label>
        <button type="button" @click="doImport">匯入</button>
        <p class="msg" role="status">{{ message }}</p>
        <button type="button" class="close" @click="showBackup = false">關閉</button>
      </div>
    </section>
  </div>
</template>

<style>
html,
body,
#app {
  height: 100%;
  margin: 0;
}
/* Desktop: grow the whole rem-based UI on big monitors so the HUD and windows
   don't shrink to a corner on 1440p / 4K-at-100% / ultrawide screens. Both the
   width and the height must be large, so a 2560x1080 ultrawide stays at 16px. */
html {
  font-size: 16px;
}
@media (min-width: 1800px) and (min-height: 1000px) {
  html {
    font-size: 17px;
  }
}
@media (min-width: 2300px) and (min-height: 1300px) {
  html {
    font-size: 19px;
  }
}
@media (min-width: 3000px) and (min-height: 1700px) {
  html {
    font-size: 23px;
  }
}
body {
  cursor: var(--cursor-arrow, default);
  background: var(--paper);
  color: var(--ink);
  font-family: var(--q-font);
  /* Huninn has one weight: draw it as it is rather than smearing a fake bold. */
  font-synthesis: none;
}
button,
[role='button'],
label,
select,
summary,
a[href],
input[type='range'],
input[type='checkbox'] {
  cursor: var(--cursor-hand, pointer) !important;
}
button:disabled {
  cursor: var(--cursor-arrow, default) !important;
}
input[type='text'],
textarea {
  cursor: text;
}
</style>

<style scoped>
.shell {
  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
}
.stage {
  position: absolute;
  inset: 0;
}

/* ---------- top HUD ---------- */
.hud-top {
  position: fixed;
  top: 10px;
  left: 12px;
  right: 12px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 6px;
  pointer-events: none;
}
.hud-corners {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  pointer-events: none;
}
.hud-left {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
}
.hud-left > * {
  pointer-events: auto;
}
.hud-char {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.35rem 0.8rem 0.35rem 0.35rem;
  border-radius: 999px;
}
.avatar-frame {
  position: relative;
  width: 3.1rem;
  height: 3.1rem;
  flex-shrink: 0;
  padding: 0;
  border: var(--q-stroke) solid var(--q-line);
  border-radius: 50%;
  background: var(--q-aqua);
  overflow: visible;
  transition: transform 0.38s var(--q-bounce);
}
.avatar-frame:hover {
  transform: scale(1.06) rotate(-3deg);
}
.avatar-frame:active {
  transform: scale(1.08, 0.9);
  transition-duration: 0.06s;
}
.avatar-frame img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.avatar-fallback {
  font-size: 1.6rem;
  line-height: 2.9rem;
}
.lv-badge {
  position: absolute;
  right: -0.45rem;
  bottom: -0.3rem;
  padding: 0 0.35rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-butter);
  color: var(--q-ink);
  font-size: 0.72rem;
  line-height: 1.05rem;
}
.char-meta {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}
.char-top {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.char-name {
  max-width: 9rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1rem;
  font-weight: 400;
}
.info-btn {
  width: 1.3rem;
  height: 1.3rem;
  padding: 0;
  border: 2px solid var(--q-line);
  border-radius: 50%;
  background: var(--q-cream-2);
  color: var(--q-ink);
  font: inherit;
  font-size: 0.75rem;
  line-height: 1;
}
.char-res {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
}
.res-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.05rem 0.55rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-cream-2);
  color: var(--q-ink);
  font: inherit;
  font-size: 0.85rem;
}
.res-pill.coin {
  background: var(--q-butter);
}
.res-pill.pearl-pill img {
  width: 1rem;
  height: 1rem;
}
.res-pill.care-pill {
  background: var(--q-pink);
}
.char-popover {
  position: absolute;
  top: calc(100% + 0.45rem);
  left: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 11rem;
  padding: 0.65rem 0.85rem;
  font-size: 0.88rem;
  transform-origin: 20% 0;
}
.clock-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.2rem 0.3rem 0.2rem 0.75rem;
  border-radius: 999px;
  font-size: 0.85rem;
}
.clk-status {
  padding: 0.05rem 0.55rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-cream-2);
  font-size: 0.76rem;
}
.clk-status.open {
  background: var(--q-mint);
}
.clk-status.closed {
  background: var(--q-pink);
}
.back-hall {
  min-height: 2.4rem;
  padding: 0.2rem 0.9rem 0.2rem 0.45rem;
}

/* the five main buttons */
.hud-actions {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding-bottom: 0.3rem;
  pointer-events: auto;
}
.hud-btn {
  flex-direction: column;
  gap: 0.1rem;
  min-width: 4rem;
  min-height: 4rem;
  padding: 0.35rem 0.5rem 0.3rem;
  border-radius: 22px;
}
.h-txt {
  font-size: 0.8rem;
  font-weight: 400;
  letter-spacing: 0.05em;
}
.menu-wrap {
  position: relative;
}
.hud-menu {
  position: absolute;
  top: calc(100% + 0.5rem);
  right: 0;
  z-index: 5;
  display: grid;
  grid-template-columns: repeat(2, minmax(8.2rem, 1fr));
  gap: 0.35rem;
  padding: 0.6rem;
  transform-origin: 90% 0;
}
.menu-item,
.map-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.7rem 0.35rem 0.4rem;
  border: 2px solid transparent;
  border-radius: var(--q-radius-sm);
  background: transparent;
  color: var(--q-ink);
  font: inherit;
  font-size: 0.9rem;
  text-align: left;
  white-space: nowrap;
  transition: transform 0.35s var(--q-bounce), background 0.15s ease;
}
.menu-item:hover:not(:disabled),
.map-item:hover:not(:disabled) {
  border-color: var(--q-line);
  background: var(--q-cream-2);
  transform: scale(1.03);
}
.menu-item:active:not(:disabled),
.map-item:active:not(:disabled) {
  transform: scale(1.05, 0.92);
  transition-duration: 0.06s;
}
.map-item:disabled {
  opacity: 0.4;
}
.menu-emoji {
  width: 26px;
  text-align: center;
  font-size: 1.2rem;
}
.warn {
  pointer-events: auto;
  align-self: center;
  padding: 0.4rem 0.9rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-butter);
  color: var(--q-ink);
  font-size: 0.86rem;
}

/* ---------- map (quick travel) ---------- */
.map-wrap {
  position: fixed;
  left: 0.9rem;
  bottom: 0.9rem;
  z-index: 13;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}
.map-btn {
  flex-direction: column;
  gap: 0;
  width: 4rem;
  height: 4rem;
}
.map-txt {
  font-size: 0.72rem;
  font-weight: 400;
}
.map-pop {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.6rem;
  transform-origin: 10% 100%;
}
.map-head {
  margin: 0.15rem 0.3rem 0;
  color: var(--q-ink-soft);
  font-size: 0.75rem;
}
.map-grid {
  display: grid;
  grid-template-columns: repeat(3, auto);
  gap: 0.2rem;
}
.map-item {
  justify-content: center;
  padding: 0.35rem 0.7rem;
}
.map-item.tank {
  background: rgba(154, 219, 242, 0.35);
}
.map-item.show {
  margin-top: 0.25rem;
  justify-content: center;
  background: rgba(255, 226, 143, 0.45);
}

/* ---------- bottom ---------- */
.hud-bottom-dock {
  position: fixed;
  left: 50%;
  bottom: 0.85rem;
  transform: translateX(-50%);
  z-index: 12;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  width: max-content;
  max-width: calc(100vw - 11rem);
  transition: bottom 0.18s ease;
}
.hud-bottom-dock.tank-mode {
  bottom: 6.6rem;
}
.hud-bottom-dock > * {
  pointer-events: auto;
}
.goal-wrap {
  display: inline-flex;
}
.machine-interact-btn {
  font-size: 0.95rem;
}
.zones {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.3rem;
  padding: 0.3rem;
  border: var(--q-stroke) solid var(--q-line);
  border-radius: 999px;
  background: var(--q-panel);
  box-shadow: 0 4px 0 rgba(38, 63, 91, 0.18);
}
.zones button {
  padding: 0.3rem 0.9rem;
  border: 2px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--q-ink);
  font: inherit;
  font-size: 0.9rem;
  transition: transform 0.35s var(--q-bounce), background 0.15s ease;
}
.zones button:hover {
  transform: scale(1.05);
}
.zones button.on {
  border-color: var(--q-line);
  background: var(--q-aqua);
}
.toast {
  position: fixed;
  left: 50%;
  bottom: 6.2rem;
  transform: translateX(-50%);
  z-index: 30;
  margin: 0;
  width: max-content;
  max-width: 90vw;
  padding: 0.45rem 1.1rem;
  border: var(--q-stroke) solid var(--q-line);
  border-radius: 999px;
  background: var(--q-cream);
  color: var(--q-ink);
  font-size: 0.92rem;
  box-shadow: 0 4px 0 rgba(38, 63, 91, 0.2);
  pointer-events: none;
  animation: q-pop-in 0.4s var(--q-pop) both;
}
.near {
  position: fixed;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  width: max-content;
  max-width: 90vw;
  margin: 0;
  padding: 5px 14px;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-cream);
  color: var(--q-ink);
  font-size: 0.92rem;
  pointer-events: none;
}
.near kbd {
  display: inline-block;
  min-width: 1.4em;
  padding: 0 6px;
  margin-right: 4px;
  border: 2px solid var(--q-line);
  border-radius: 8px;
  background: var(--q-butter);
  text-align: center;
  font: inherit;
}
.hover-tip {
  position: fixed;
  z-index: 60;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  max-width: 18rem;
  padding: 0.4rem 0.75rem;
  border: 2px solid var(--q-line);
  border-radius: var(--q-radius-sm);
  background: var(--q-cream);
  color: var(--q-ink);
  box-shadow: 0 3px 0 rgba(38, 63, 91, 0.2);
}
.hover-tip strong {
  font-size: 0.9rem;
  font-weight: 400;
}
.hover-tip span {
  color: var(--q-ink-soft);
  font-size: 0.76rem;
}

/* ---------- photo mode ---------- */
.photo-bar {
  position: fixed;
  right: 1.1rem;
  bottom: 1.1rem;
  z-index: 45;
  display: flex;
  gap: 0.5rem;
}

/* ---------- save backup sheet ---------- */
.sheet {
  position: fixed;
  inset: 0;
  /* Above the HUD (20) and bottom dock (12), below the tutorial banner (35). */
  z-index: 32;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(38, 63, 91, 0.35);
}
.sheet-body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: min(100%, 28rem);
  max-height: 100%;
  overflow: auto;
  padding: 1rem;
  border: var(--q-stroke) solid var(--q-line);
  border-radius: var(--q-radius);
  background: var(--q-cream);
  animation: q-pop-in 0.42s var(--q-pop) both;
}
.sheet-body h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 400;
}
.sheet-body label {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.9rem;
}
.sheet-body textarea {
  border: 2px solid var(--q-line);
  border-radius: 12px;
  font: 0.8rem ui-monospace, monospace;
  word-break: break-all;
}
.sheet-body button {
  align-self: flex-start;
  padding: 0.35rem 1rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-aqua);
  color: var(--q-ink);
  font: inherit;
}
.msg {
  margin: 0;
  min-height: 1.2em;
  font-size: 0.9rem;
}

/* ---------- narrow windows ---------- */
@media (max-width: 1099px) {
  .hud-btn {
    min-width: 3.3rem;
    min-height: 3.3rem;
  }
}
@media (max-width: 719px) {
  .hud-corners {
    flex-direction: column;
    gap: 0.45rem;
  }
  .hud-actions {
    align-self: flex-end;
    gap: 0.4rem;
  }
  .hud-btn {
    min-width: 3rem;
    min-height: 3rem;
    padding: 0.25rem;
    border-radius: 18px;
  }
  .hud-btn .h-txt {
    display: none;
  }
  .hud-left {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
  }
  .hud-bottom-dock {
    max-width: 95vw;
  }
  /* sit above the goal bar instead of beside it */
  .map-wrap {
    left: 0.6rem;
    bottom: 5.4rem;
  }
}
</style>
