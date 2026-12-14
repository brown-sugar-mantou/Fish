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
import { canClaimDaily } from './game/extras'
const CharacterCreator3D = defineAsyncComponent(() => import('./ui/CharacterCreator3D.vue'))
const HubSheet = defineAsyncComponent(() => import('./ui/HubSheet.vue'))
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
import MemorialSheet from './ui/MemorialSheet.vue'
import GoalBar from './ui/GoalBar.vue'
import OrdersSheet from './ui/OrdersSheet.vue'
import { ORDERS, orderStatus, starsFor } from './game/orders'
import { claimGoal, currentGoal } from './game/goals'
import { describeEconomyError } from './game/shopActions'
import { SPECIES } from './data/species'
import { PEARLS } from './data/items'
import type { ToolState } from './scenes/tank2d/interact'
import { downloadBlob } from './scenes/tank2d/photo'
import TutorialOverlay from './ui/TutorialOverlay.vue'
import InventorySheet from './ui/InventorySheet.vue'
import CuteIcon from './ui/CuteIcon.vue'
import {
  HUD_WIDGET_META,
  defaultHudLayout,
  loadHudLayout,
  saveHudLayout,
  widgetTransformStyle,
  type HudWidgetId,
} from './ui/hudLayout'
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
const showInventory = ref(false)
const showHub = ref(false)
const photoMode = ref(false)
const dailyReady = ref(canClaimDaily(props.game.save))
const showStats = ref(false)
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
const tool = ref<ToolState>({ tool: 'pet' })
const inventory = ref<Record<string, number>>({ ...props.game.save.inventory })
const toast = ref('')
/** What E would use from where the keeper stands. */
const nearLabel = ref<string | null>(null)
/** Build mode: null when off; itemId null while tidying. */
const build = ref<{ itemId: string | null; tile: Ground | null } | null>(null)
const buildZone = ref<Zone>('freshwater')
const stock = ref<Record<string, number>>({ ...props.game.save.furnitureStock })
const placedCount = ref(props.game.save.furniture.length)
const charm = ref(charmOf(props.game.save))
let toastTimer = 0
let tank: Tank2DScene | null = null
let manager: SceneManager | null = null
let timer = 0

function closeAllModals(): void {
  showShop.value = false
  showInventory.value = false
  showOrders.value = false
  showMemorial.value = false
  showHub.value = false
  if (props.game.save.player.avatar !== null) showCharacter.value = false // the first-run pick cannot be skipped
  showBackup.value = false
  showHelp.value = false
  showStats.value = false
  activeMachine.value = null
  editHud.value = false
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
  showInventory.value = false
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
  const prevCoins = coins.value
  name.value = props.game.save.player.name
  coins.value = props.game.save.player.coins
  if (coins.value > prevCoins) playCoin()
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
  const overlay = showShop.value || showMemorial.value || showOrders.value || showBackup.value || showCharacter.value || showHelp.value
  const action = shortcutFor(ev.key, { typing, overlay, scene: active.value, building: build.value !== null })
  if (!action) return
  if (action === 'close') {
    if (showHelp.value) showHelp.value = false
    else if (showShop.value) showShop.value = false
    else if (showOrders.value) showOrders.value = false
    else if (showMemorial.value) showMemorial.value = false
    else if (showBackup.value) showBackup.value = false
    else if (showCharacter.value && props.game.save.player.avatar !== null) showCharacter.value = false // the first-run pick cannot be skipped
  } else if (action === 'tank2d' || action === 'aquarium3d') show(action)
  else if (action === 'build') startBuild(null)
  else if (action === 'orders') showOrders.value = true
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
    showInventory.value ||
    showHub.value ||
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

const hudLayout = ref(loadHudLayout())
const editHud = ref(false)
let dragInfo: { id: HudWidgetId; startX: number; startY: number; origDx: number; origDy: number } | null = null

const hiddenWidgets = computed(() => HUD_WIDGET_META.filter((m) => !hudLayout.value[m.id].visible))

function persistHud(): void {
  saveHudLayout(hudLayout.value)
}

function startWidgetDrag(id: HudWidgetId, ev: PointerEvent): void {
  if (!editHud.value) return
  if ((ev.target as HTMLElement | null)?.closest('.hud-ctrl-btn')) return
  ev.preventDefault()
  ev.stopPropagation()
  const cfg = hudLayout.value[id]
  dragInfo = { id, startX: ev.clientX, startY: ev.clientY, origDx: cfg.dx, origDy: cfg.dy }
  window.addEventListener('pointermove', onWidgetDragMove)
  window.addEventListener('pointerup', onWidgetDragEnd)
}

function onWidgetDragMove(ev: PointerEvent): void {
  if (!dragInfo) return
  const cfg = hudLayout.value[dragInfo.id]
  cfg.dx = Math.max(-window.innerWidth * 0.9, Math.min(window.innerWidth * 0.9, dragInfo.origDx + (ev.clientX - dragInfo.startX)))
  cfg.dy = Math.max(-window.innerHeight * 0.85, Math.min(window.innerHeight * 0.85, dragInfo.origDy + (ev.clientY - dragInfo.startY)))
}

function onWidgetDragEnd(): void {
  if (!dragInfo) return
  dragInfo = null
  window.removeEventListener('pointermove', onWidgetDragMove)
  window.removeEventListener('pointerup', onWidgetDragEnd)
  persistHud()
}

function scaleWidget(id: HudWidgetId, delta: number): void {
  const cfg = hudLayout.value[id]
  cfg.scale = Math.round(Math.min(1.5, Math.max(0.7, cfg.scale + delta)) * 100) / 100
  persistHud()
}

function setWidgetVisible(id: HudWidgetId, visible: boolean): void {
  hudLayout.value[id].visible = visible
  persistHud()
}

function resetHudLayout(): void {
  hudLayout.value = defaultHudLayout()
  persistHud()
  say('已還原預設介面排版')
}

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onShortcut)
  window.removeEventListener('pointermove', onWidgetDragMove)
  window.removeEventListener('pointerup', onWidgetDragEnd)
  window.clearInterval(timer)
  window.clearTimeout(toastTimer)
  manager?.dispose()
})
</script>

<template>
  <div class="shell" :class="{ 'hud-editing': editHud }">
    <main ref="container" class="stage"></main>
    <div v-if="editHud" class="hud-edit-bar" role="region" aria-label="介面排版編輯列">
      <strong>🎨 介面編輯模式</strong>
      <span class="edit-tip">拖曳元件改位置・＋／－縮放・✕ 移除</span>
      <div v-if="hiddenWidgets.length > 0" class="edit-add-list">
        <button v-for="w in hiddenWidgets" :key="w.id" type="button" class="edit-add-btn" @click="setWidgetVisible(w.id, true)">
          ➕ {{ w.label }}
        </button>
      </div>
      <div class="edit-actions">
        <button type="button" @click="resetHudLayout">↺ 還原預設</button>
        <button type="button" class="edit-done" @click="editHud = false">✓ 完成</button>
      </div>
    </div>

    <div v-show="!photoMode" class="hud-top">
      <header class="hud-corners">
        <div
          v-show="hudLayout.profile.visible"
          class="hud-char hud-widget"
          :class="{ editing: editHud }"
          :style="widgetTransformStyle(hudLayout.profile)"
          @pointerdown="startWidgetDrag('profile', $event)"
        >
          <div v-if="editHud" class="widget-ctrls">
            <button type="button" class="hud-ctrl-btn" title="縮小" @click.stop="scaleWidget('profile', -0.1)">−</button>
            <button type="button" class="hud-ctrl-btn" title="放大" @click.stop="scaleWidget('profile', 0.1)">＋</button>
            <button type="button" class="hud-ctrl-btn del" title="移除此元件" @click.stop="setWidgetVisible('profile', false)">✕</button>
          </div>
          <button type="button" class="avatar-frame" title="3D 館長創角與換裝" aria-label="修改館長" @click="!editHud && (showCharacter = true)">
            <img v-if="qPortrait" :src="qPortrait" alt="" />
            <img v-else-if="avatar" :src="assetUrl(`${avatar}.webp`)" alt="" />
            <span v-else class="avatar-fallback">🧑‍✈️</span>
            <span class="lv-badge" :aria-label="`口碑 ${stars} 星`">★{{ stars }}</span>
          </button>
          <div class="char-meta">
            <div class="char-top">
              <strong class="char-name">{{ name }}</strong>
              <button type="button" class="info-btn" title="館長與水族館資訊" :aria-pressed="showStats" @click="!editHud && (showStats = !showStats)">ℹ</button>
            </div>
            <div class="char-res">
              <span class="res-pill coin" aria-label="金幣">🪙 {{ coins }}</span>
              <span v-for="p in PEARLS" v-show="(inventory[p.id] ?? 0) > 0" :key="p.id" class="res-pill pearl-pill" :aria-label="p.zh">
                <img :src="assetUrl(p.icon)" alt="" />{{ inventory[p.id] ?? 0 }}
              </span>
              <button v-if="care > 0" type="button" class="res-pill care-pill" title="前往照顧需要關心的魚" @click="!editHud && show('tank2d')">❤️ {{ care }}</button>
            </div>
          </div>
          <div v-if="showStats && !editHud" class="char-popover" role="region" aria-label="館長資訊">
            <div>✨ 魅力值：<strong>{{ charm }}</strong></div>
            <div>🐠 魚隻數：<strong>{{ fishCount }}</strong> 條</div>
            <div>🏛 場上模組：<strong>{{ placedCount }}</strong> 件</div>
            <div>🎒 背包庫存：<strong>{{ Object.values(stock).reduce((a, b) => a + b, 0) }}</strong> 件</div>
          </div>
        </div>

        <nav class="hud-actions" aria-label="主功能列">
          <div
            v-show="hudLayout.nav.visible"
            class="pill-group hud-widget"
            :class="{ editing: editHud }"
            :style="widgetTransformStyle(hudLayout.nav)"
            @pointerdown="startWidgetDrag('nav', $event)"
          >
            <div v-if="editHud" class="widget-ctrls">
              <button type="button" class="hud-ctrl-btn" title="縮小" @click.stop="scaleWidget('nav', -0.1)">−</button>
              <button type="button" class="hud-ctrl-btn" title="放大" @click.stop="scaleWidget('nav', 0.1)">＋</button>
              <button type="button" class="hud-ctrl-btn del" title="移除此元件" @click.stop="setWidgetVisible('nav', false)">✕</button>
            </div>
            <button type="button" title="2D 魚缸 (快捷鍵 1)" :disabled="tutLocked('tank2d')" :class="{ on: active === 'tank2d' }" :aria-pressed="active === 'tank2d'" @click="!editHud && (show('tank2d'), checkTutorialProgress())">
              <CuteIcon name="tank" :size="30" /><span class="h-txt">魚缸</span>
            </button>
            <button type="button" title="3D 水族館 (快捷鍵 2)" :disabled="tutLocked('other')" :class="{ on: active === 'aquarium3d' }" :aria-pressed="active === 'aquarium3d'" @click="!editHud && show('aquarium3d')">
              <CuteIcon name="hall" :size="30" /><span class="h-txt">展館</span>
            </button>
          </div>

          <div
            v-show="hudLayout.actions.visible"
            class="pill-group hud-widget"
            :class="{ editing: editHud }"
            :style="widgetTransformStyle(hudLayout.actions)"
            @pointerdown="startWidgetDrag('actions', $event)"
          >
            <div v-if="editHud" class="widget-ctrls">
              <button type="button" class="hud-ctrl-btn" title="縮小" @click.stop="scaleWidget('actions', -0.1)">−</button>
              <button type="button" class="hud-ctrl-btn" title="放大" @click.stop="scaleWidget('actions', 0.1)">＋</button>
              <button type="button" class="hud-ctrl-btn del" title="移除此元件" @click.stop="setWidgetVisible('actions', false)">✕</button>
            </div>
            <button type="button" class="shop-btn" title="商店" :disabled="tutLocked('shop')" @click="!editHud && ((showShop = true), checkTutorialProgress())">
              <CuteIcon name="shop" :size="30" /><span class="h-txt">商店</span>
            </button>
            <button type="button" title="家具背包" :disabled="tutLocked('build')" @click="!editHud && (showInventory = true)">
              <CuteIcon name="bag" :size="30" /><span class="h-txt">背包</span>
              <span v-if="Object.values(stock).reduce((a, b) => a + b, 0) > 0" class="h-dot">{{ Object.values(stock).reduce((a, b) => a + b, 0) }}</span>
            </button>
            <button v-if="active === 'aquarium3d' && !build" type="button" title="佈置模式 (快捷鍵 B)" :disabled="tutLocked('build')" @click="!editHud && startBuild(null)">
              <span class="h-ico">🛠</span><span class="h-txt">佈置</span>
            </button>
            <button type="button" title="委託任務 (快捷鍵 O)" :disabled="tutLocked('other')" @click="!editHud && (showOrders = true)">
              <CuteIcon name="orders" :size="30" /><span class="h-txt">委託</span>
              <span v-if="orderReady > 0" class="h-dot">{{ orderReady }}</span>
            </button>
            <button type="button" title="魚種紀念冊 (快捷鍵 M)" :disabled="tutLocked('other')" @click="!editHud && (showMemorial = true)">
              <CuteIcon name="book" :size="30" /><span class="h-txt">圖鑑</span>
            </button>
            <button type="button" title="館務中心（簽到／3D館員／成就／好評）" :disabled="tutLocked('other')" @click="!editHud && (showHub = true)">
              <CuteIcon name="hub" :size="30" /><span class="h-txt">館務</span>
              <span v-if="dailyReady" class="h-dot">!</span>
            </button>
            <button v-if="active === 'aquarium3d'" type="button" title="隱藏介面拍照模式" @click="!editHud && (photoMode = true)">
              <CuteIcon name="photo" :size="30" /><span class="h-txt">拍照</span>
            </button>
            <button type="button" title="存檔備份 (快捷鍵 K)" :disabled="tutLocked('other')" @click="!editHud && openBackup()">
              <CuteIcon name="save" :size="30" /><span class="h-txt">存檔</span>
            </button>
            <button type="button" :title="muted ? '開啟音效' : '靜音'" :aria-label="muted ? '開啟音效' : '靜音'" @click="!editHud && onToggleMute()">
              <CuteIcon :name="muted ? 'soundOff' : 'soundOn'" :size="30" /><span class="h-txt">音效</span>
            </button>
            <button v-if="active === 'aquarium3d'" type="button" :class="{ on: qualityMode === 'smooth' }" :title="qualityMode === 'smooth' ? '目前：極速流暢（點擊切換高畫質）' : '目前：高畫質（點擊切換極速流暢）'" @click="!editHud && toggleQuality()">
              <span class="h-ico">{{ qualityMode === 'smooth' ? '⚡' : '🎨' }}</span><span class="h-txt">{{ qualityMode === 'smooth' ? '流暢' : '高畫質' }}</span>
            </button>
            <button type="button" title="快捷鍵說明 (快捷鍵 ?)" aria-label="快捷鍵說明" @click="!editHud && (showHelp = true)">
              <CuteIcon name="help" :size="30" /><span class="h-txt">說明</span>
            </button>
            <button type="button" :class="{ on: editHud }" title="自訂介面位置／大小／顯示" @click="editHud = !editHud">
              <CuteIcon name="layout" :size="30" /><span class="h-txt">介面</span>
            </button>
          </div>
        </nav>
      </header>
      <div v-if="saveStatus.failed" class="warn" role="alert">
        ⚠ 目前無法儲存進度（瀏覽器的儲存空間被封鎖或已滿）。關閉頁面後進度可能會消失，請到「存檔」複製備份代碼。
      </div>
      <div
        v-show="hudLayout.clock.visible"
        class="clock-pill hud-widget"
        :class="{ editing: editHud }"
        :style="widgetTransformStyle(hudLayout.clock)"
        @pointerdown="startWidgetDrag('clock', $event)"
      >
        <div v-if="editHud" class="widget-ctrls">
          <button type="button" class="hud-ctrl-btn" title="縮小" @click.stop="scaleWidget('clock', -0.1)">−</button>
          <button type="button" class="hud-ctrl-btn" title="放大" @click.stop="scaleWidget('clock', 0.1)">＋</button>
          <button type="button" class="hud-ctrl-btn del" title="移除此元件" @click.stop="setWidgetVisible('clock', false)">✕</button>
        </div>
        <span class="clk-date">{{ clockInfo.dateText }}</span>
        <strong class="clk-time">{{ clockInfo.timeText }}</strong>
        <button type="button" class="clk-btn" title="點擊切換時段預覽（自動／清晨／白天／夕陽／夜晚）" @click="!editHud && cycleTimeOverride()">
          {{ clockInfo.periodIcon }} {{ TIME_MODE_NAMES[timeOverride] }}
        </button>
        <button
          type="button"
          class="clk-status"
          :class="{ open: clockInfo.acceptsVisitors, closed: clockInfo.businessState === 'CLOSED' }"
          title="點擊切換夜間歇業休息／加開星光夜場"
          @click="!editHud && toggleNightEvent()"
        >
          {{ clockInfo.statusLabel }} · {{ clockInfo.countdownText }}
        </button>
      </div>
    </div>

    <div v-show="!photoMode" class="hud-bottom-dock" :class="{ 'tank-mode': active === 'tank2d' }">
      <button
        v-if="active === 'aquarium3d' && !build && nearMachine"
        type="button"
        class="machine-interact-btn"
        @click="activeMachine = nearMachine.kind"
      >
        {{ nearMachine.icon }} 開始玩「{{ nearMachine.label }}」（投幣 {{ nearMachine.cost }} 幣 · 點擊或按 E）
      </button>
      <div
        v-if="goal && !tutStep && hudLayout.goal.visible"
        class="goal-wrap hud-widget"
        :class="{ editing: editHud }"
        :style="widgetTransformStyle(hudLayout.goal)"
        @pointerdown="startWidgetDrag('goal', $event)"
      >
        <div v-if="editHud" class="widget-ctrls">
          <button type="button" class="hud-ctrl-btn" title="縮小" @click.stop="scaleWidget('goal', -0.1)">−</button>
          <button type="button" class="hud-ctrl-btn" title="放大" @click.stop="scaleWidget('goal', 0.1)">＋</button>
          <button type="button" class="hud-ctrl-btn del" title="移除此元件" @click.stop="setWidgetVisible('goal', false)">✕</button>
        </div>
        <GoalBar :goal="goal.goal" :progress="goal.progress" @claim="claim(goal.goal.id)" />
      </div>

      <nav
        v-if="active === 'tank2d' && hudLayout.status.visible"
        class="zones hud-widget"
        :class="{ editing: editHud }"
        :style="widgetTransformStyle(hudLayout.status)"
        aria-label="魚缸"
        @pointerdown="startWidgetDrag('status', $event)"
      >
        <div v-if="editHud" class="widget-ctrls">
          <button type="button" class="hud-ctrl-btn" title="縮小" @click.stop="scaleWidget('status', -0.1)">−</button>
          <button type="button" class="hud-ctrl-btn" title="放大" @click.stop="scaleWidget('status', 0.1)">＋</button>
          <button type="button" class="hud-ctrl-btn del" title="移除此元件" @click.stop="setWidgetVisible('status', false)">✕</button>
        </div>
        <button v-for="z in ZONES" :key="z" type="button" :class="{ on: zone === z }" :aria-pressed="zone === z" @click="!editHud && pickZone(z)">
          {{ ZONE_LABELS[z] }}
        </button>
      </nav>

      <nav
        v-if="active === 'aquarium3d' && !build && hudLayout.status.visible"
        class="zones quicknav hud-widget"
        :class="{ editing: editHud }"
        :style="widgetTransformStyle(hudLayout.status)"
        aria-label="快速前往"
        @pointerdown="startWidgetDrag('status', $event)"
      >
        <div v-if="editHud" class="widget-ctrls">
          <button type="button" class="hud-ctrl-btn" title="縮小" @click.stop="scaleWidget('status', -0.1)">−</button>
          <button type="button" class="hud-ctrl-btn" title="放大" @click.stop="scaleWidget('status', 0.1)">＋</button>
          <button type="button" class="hud-ctrl-btn del" title="移除此元件" @click.stop="setWidgetVisible('status', false)">✕</button>
        </div>
        <button type="button" @click="!editHud && manager?.scene()?.goTo?.(6.0, -3.5)">前往商店</button>
        <button type="button" @click="!editHud && manager?.scene()?.goTo?.(-6, -2.5)">珊瑚館</button>
        <button type="button" @click="!editHud && manager?.scene()?.goTo?.(0, -2.5)">森林館</button>
        <button type="button" @click="!editHud && manager?.scene()?.goTo?.(11.6, -1.5)">水母館</button>
        <button type="button" @click="!editHud && manager?.scene()?.goTo?.(0, 10.5)">大廣場</button>
        <button type="button" @click="!editHud && manager?.scene()?.goTo?.(-12, 8)">西花園</button>
        <button type="button" @click="!editHud && manager?.scene()?.goTo?.(0, 26)">南廣場</button>
        <button type="button" @click="!editHud && manager?.scene()?.startShow?.()">🎪 舉辦表演秀</button>
      </nav>
    </div>
    <TutorialOverlay v-if="tutStep && !showCharacter" :step="tutStep" :phase="tutPhase" :total="TUTORIAL_STEPS.length" @start="startTutorialStep" @claim="claimTutorialStep" />
    <InventorySheet v-if="showInventory" :stock="stock" :charm="charm" :placed="placedCount" @build="startBuild" @sell="sellStockItem" @close="showInventory = false" />
    <HubSheet v-if="showHub" :game="game" @changed="refresh" @say="say" @close="showHub = false" />
    <InteractiveMachineModal v-if="activeMachine" :game="game" :initial-kind="activeMachine" @updated="refresh" @say="say" @close="activeMachine = null" />
    <div v-if="photoMode" class="photo-bar">
      <button type="button" class="photo-snap" @click="snap3DPostcard">📸 拍下明信片 PNG</button>
      <button type="button" class="photo-exit" @click="photoMode = false">✕ 離開拍照</button>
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
    <OrdersSheet v-if="showOrders" :game="game" @close="showOrders = false" @changed="refresh" />
    <ShortcutsSheet v-if="showHelp" @close="showHelp = false" />
    <MemorialSheet v-if="showMemorial" :game="game" @close="showMemorial = false" />
    <ShopSheet v-if="showShop" :game="game" @close="showShop = false" @changed="refresh" @build="startBuild" @visit-tank="(z) => { pickZone(z); show('tank2d') }" />
    <BuildBar v-if="build" :item-id="build.itemId" :tile="build.tile" :zone="buildZone" :stock="stock" :charm="charm" :placed="placedCount" @pick="startBuild" @organize="startBuild(null)" @rotate="rotateBuildTouch" @tile="startTile" @zone="pickBuildZone" @done="endBuild" />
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
  font-family: system-ui, -apple-system, 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif;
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
.near {
  position: fixed;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  width: max-content;
  max-width: 90vw;
  margin: 0;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--ink);
  font-size: 0.95rem;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
  pointer-events: none;
}
.near kbd {
  display: inline-block;
  min-width: 1.4em;
  padding: 0 6px;
  margin-right: 4px;
  border-radius: 6px;
  border: 1px solid var(--ink);
  text-align: center;
  font: inherit;
  font-weight: 700;
}
.shell {
  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
}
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
.bar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem 0.85rem;
  padding: 0.45rem 0.85rem;
  background: rgba(250, 246, 236, 0.94);
  border: 1.5px solid rgba(46, 84, 132, 0.22);
  border-radius: 20px;
  box-shadow: 0 6px 22px rgba(24, 52, 78, 0.14);
}
.title {
  font-size: 1.05rem;
  font-weight: 700;
}
.me {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  padding: 0;
  cursor: pointer;
}
.me img {
  width: 2.15rem;
  height: 2.15rem;
  border-radius: 50%;
  object-fit: cover;
  background: #fff;
  border: 2px solid #2e5484;
}
.coins {
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: rgba(255, 244, 210, 0.9);
  border: 1px solid rgba(217, 166, 115, 0.5);
  font-weight: 700;
}
.starbadge {
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: rgba(255, 248, 225, 0.9);
  color: #b87a00;
  font-weight: 700;
  font-size: 0.88rem;
}
.tabs .dot {
  display: inline-block;
  min-width: 1.1rem;
  margin-left: 0.3rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-size: 0.75rem;
  line-height: 1.1rem;
  text-align: center;
}
.pearl {
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  font-size: 0.9rem;
}
.pearl img {
  width: 1.1rem;
  height: 1.1rem;
}
.care {
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: #ffe3e8;
  color: #a0344a;
  font-size: 0.85rem;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.35rem;
  margin-left: auto;
}
.tabs button {
  white-space: nowrap;
  border: 1px solid rgba(46, 84, 132, 0.25);
  background: rgba(255, 255, 255, 0.85);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.32rem 0.7rem;
  font-size: 0.9rem;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.12s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.tabs button:hover {
  transform: translateY(-1px);
  box-shadow: 0 3px 10px rgba(46, 84, 132, 0.16);
}
.tabs button.shop-btn {
  background: linear-gradient(135deg, #fff4d2, #ffe3a3);
  border-color: #d9a673;
  color: #5c3b09;
}
.tabs button.on {
  background: linear-gradient(135deg, #2e5484, #4078a8);
  border-color: #2e5484;
  color: #fff;
}
.zones {
  pointer-events: auto;
  align-self: center;
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.3rem 0.45rem;
  background: rgba(250, 246, 236, 0.94);
  border: 1.5px solid rgba(46, 84, 132, 0.18);
  border-radius: 999px;
  box-shadow: 0 4px 16px rgba(24, 52, 78, 0.12);
}
.zones button {
  border: 0;
  background: transparent;
  color: var(--ink);
  border-radius: 999px;
  padding: 0.28rem 0.8rem;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.zones button:hover {
  background: rgba(86, 184, 184, 0.18);
}
.zones button.on {
  background: linear-gradient(135deg, #2e5484, #4c8ab8);
  color: #fff;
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
  padding: 0.5rem 1.1rem;
  border-radius: 999px;
  background: rgba(32, 56, 76, 0.92);
  color: #fff;
  font-size: 0.9rem;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}
.stage {
  position: absolute;
  inset: 0;
}
.warn {
  pointer-events: auto;
  align-self: center;
  padding: 0.4rem 0.9rem;
  border-radius: 999px;
  background: rgba(255, 243, 205, 0.95);
  color: #5c4400;
  font-size: 0.86rem;
}
.sheet {
  position: fixed;
  inset: 0;
  /* Above the HUD (20) and bottom dock (12), below the tutorial banner (35). */
  z-index: 32;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(36, 68, 92, 0.45);
}
.sheet-body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: min(100%, 28rem);
  max-height: 100%;
  overflow: auto;
  padding: 1rem;
  background: var(--paper);
  border-radius: 12px;
}
.sheet-body h2 {
  margin: 0;
  font-size: 1.1rem;
}
.sheet-body label {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.9rem;
}
.sheet-body textarea {
  font: 0.8rem ui-monospace, monospace;
  word-break: break-all;
}
.sheet-body button {
  align-self: flex-start;
  border: 1px solid var(--water-deep);
  background: var(--paper);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.35rem 0.9rem;
  font: inherit;
  cursor: pointer;
}
.msg {
  margin: 0;
  min-height: 1.2em;
  font-size: 0.9rem;
}
.hover-tip {
  position: fixed;
  z-index: 60;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  max-width: 18rem;
  padding: 0.42rem 0.72rem;
  border-radius: 12px;
  background: rgba(10, 34, 56, 0.94);
  border: 1px solid rgba(112, 214, 255, 0.45);
  box-shadow: 0 8px 24px rgba(0, 14, 28, 0.42);
  color: #eef9ff;
}
.hover-tip strong {
  font-size: 0.88rem;
  color: #ffffff;
}
.hover-tip span {
  font-size: 0.74rem;
  color: #9ed8f2;
}
.hud-corners {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  pointer-events: none;
}
.hud-char {
  position: relative;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.36rem 0.72rem 0.36rem 0.38rem;
  border-radius: 22px;
  background: linear-gradient(145deg, rgba(10, 38, 64, 0.94), rgba(7, 25, 44, 0.96));
  border: 1px solid rgba(118, 214, 255, 0.42);
  box-shadow: 0 8px 24px rgba(0, 14, 30, 0.4);
  color: #effaff;
}
.avatar-frame {
  position: relative;
  width: 3rem;
  height: 3rem;
  padding: 0;
  border-radius: 50%;
  border: 2.5px solid #ffd573;
  background: radial-gradient(circle at 30% 30%, #2a78a8, #0f3554);
  box-shadow: 0 0 0 3px rgba(255, 213, 115, 0.22);
  cursor: pointer;
  overflow: visible;
  display: grid;
  place-items: center;
}
.avatar-frame img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.avatar-fallback {
  font-size: 1.5rem;
}
.lv-badge {
  position: absolute;
  right: -0.25rem;
  bottom: -0.2rem;
  padding: 0.06rem 0.34rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #ffca4b, #f0951f);
  color: #2b1600;
  font-size: 0.68rem;
  font-weight: 800;
  border: 1.5px solid #fff3cf;
}
.char-meta {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.char-top {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.char-name {
  font-size: 0.92rem;
  letter-spacing: 0.02em;
  color: #ffffff;
}
.info-btn {
  width: 1.25rem;
  height: 1.25rem;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(130, 214, 255, 0.45);
  background: rgba(255, 255, 255, 0.12);
  color: #bcecff;
  font-size: 0.72rem;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.char-res {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.res-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.12rem 0.48rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(140, 220, 255, 0.25);
  color: #eaf8ff;
}
.res-pill.coin {
  background: rgba(255, 206, 86, 0.2);
  border-color: rgba(255, 214, 102, 0.48);
  color: #ffe79e;
}
.res-pill.pearl-pill img {
  width: 0.95rem;
  height: 0.95rem;
}
.res-pill.care-pill {
  background: rgba(255, 96, 130, 0.28);
  border-color: rgba(255, 138, 165, 0.65);
  color: #ffdce5;
  cursor: pointer;
}
.char-popover {
  position: absolute;
  top: calc(100% + 0.45rem);
  left: 0;
  z-index: 25;
  min-width: 11.5rem;
  padding: 0.6rem 0.8rem;
  border-radius: 14px;
  background: rgba(9, 32, 54, 0.94);
  border: 1px solid rgba(118, 214, 255, 0.42);
  box-shadow: 0 12px 28px rgba(0, 12, 26, 0.5);
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
  font-size: 0.82rem;
  color: #cdeeff;
}
.char-popover strong {
  color: #fff;
}
.hud-actions {
  pointer-events: auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.4rem;
}
.pill-group {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.34rem;
  padding: 0.34rem 0.44rem;
  border-radius: 22px;
  background: linear-gradient(145deg, rgba(10, 38, 64, 0.94), rgba(7, 25, 44, 0.96));
  border: 1px solid rgba(118, 214, 255, 0.42);
  box-shadow: 0 8px 24px rgba(0, 14, 30, 0.42);
}
.pill-group button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.16rem;
  min-width: 3.55rem;
  min-height: 3.5rem;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.08);
  color: #eaf8ff;
  border-radius: 16px;
  padding: 0.34rem 0.46rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s, transform 0.12s;
}
.pill-group .cute-svg {
  width: 1.875rem;
  height: 1.875rem;
}
.h-ico {
  font-size: 1.45rem;
  line-height: 1.85rem;
}
.h-txt {
  font-size: 0.74rem;
  line-height: 1;
  letter-spacing: 0.03em;
}
.h-dot {
  position: absolute;
  top: -0.22rem;
  right: -0.22rem;
  min-width: 1.18rem;
  height: 1.18rem;
  padding: 0 0.24rem;
  border-radius: 999px;
  background: #ff4d6d;
  color: #fff;
  font-size: 0.68rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  border: 1.5px solid #092036;
}
.pill-group button:hover:not(:disabled) {
  background: rgba(96, 200, 255, 0.28);
  transform: translateY(-2px);
}
/* Narrow desktop windows (1024–1279px): tighten the top bar so the profile
   card, the scene switch and all action buttons stay on one row instead of
   wrapping and pushing the clock down over the scene. */
@media (max-width: 1279px) {
  .hud-corners {
    gap: 0.4rem;
  }
  .hud-actions {
    gap: 0.3rem;
  }
  .pill-group {
    gap: 0.2rem;
    padding: 0.28rem 0.3rem;
  }
  .pill-group button {
    min-width: 2.9rem;
    min-height: 3.1rem;
    padding: 0.28rem 0.3rem;
    border-radius: 13px;
  }
  .pill-group .cute-svg {
    width: 1.6rem;
    height: 1.6rem;
  }
  .h-ico {
    font-size: 1.25rem;
    line-height: 1.6rem;
  }
  .h-txt {
    font-size: 0.68rem;
    letter-spacing: 0;
  }
}
@media (max-width: 1099px) {
  .pill-group button {
    min-width: 2.55rem;
    min-height: 2.55rem;
  }
  .pill-group button .h-txt {
    display: none;
  }
  .hud-char {
    gap: 0.4rem;
    padding-right: 0.5rem;
  }
}
.hud-edit-bar {
  position: fixed;
  top: 8.2rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  padding: 0.5rem 0.9rem;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(12, 44, 74, 0.96), rgba(8, 28, 50, 0.96));
  border: 1.5px solid #ffd573;
  box-shadow: 0 10px 30px rgba(0, 12, 26, 0.6);
  color: #fff;
  font-size: 0.82rem;
}
.edit-tip {
  color: #a9ddf5;
  font-size: 0.76rem;
}
.edit-add-list,
.edit-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.hud-edit-bar button {
  border: 1px solid rgba(130, 214, 255, 0.45);
  background: rgba(255, 255, 255, 0.12);
  color: #eaf8ff;
  border-radius: 999px;
  padding: 0.24rem 0.65rem;
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
}
.hud-edit-bar .edit-add-btn {
  background: rgba(47, 184, 255, 0.28);
  border-color: #7cd8ff;
}
.hud-edit-bar .edit-done {
  background: linear-gradient(135deg, #f6b93b, #e58e26);
  border-color: #ffd573;
  color: #241300;
  font-weight: 700;
}
.hud-widget {
  position: relative;
}
.hud-widget.editing {
  outline: 2px dashed #ffd573;
  outline-offset: 4px;
  cursor: grab;
  user-select: none;
}
.hud-widget.editing:active {
  cursor: grabbing;
}
.widget-ctrls {
  position: absolute;
  top: -0.55rem;
  right: -0.5rem;
  z-index: 30;
  display: flex;
  gap: 0.22rem;
}
.widget-ctrls .hud-ctrl-btn {
  min-width: 1.5rem;
  min-height: 1.5rem;
  padding: 0 0.35rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 213, 115, 0.8);
  background: rgba(9, 32, 54, 0.95);
  color: #fff;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
}
.widget-ctrls .hud-ctrl-btn.del {
  background: #e84c68;
  border-color: #ff9eb0;
}
.pill-group button.on {
  background: linear-gradient(135deg, #27a8f0, #1675c4);
  border-color: rgba(154, 228, 255, 0.7);
  color: #fff;
}
.pill-group button.shop-btn {
  background: linear-gradient(135deg, #f6b93b, #e58e26);
  color: #241300;
  font-weight: 700;
}
.pill-group button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.photo-bar {
  position: fixed;
  right: 1.1rem;
  bottom: 1.1rem;
  z-index: 45;
  display: flex;
  gap: 0.5rem;
}
.photo-snap {
  border: 0;
  border-radius: 999px;
  padding: 0.55rem 1.1rem;
  background: linear-gradient(135deg, #27c6e0, #1482c8);
  color: #fff;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(0, 14, 30, 0.45);
}
.photo-exit {
  border: 1px solid rgba(130, 214, 255, 0.45);
  border-radius: 999px;
  padding: 0.55rem 0.95rem;
  background: rgba(9, 32, 54, 0.88);
  color: #eaf7ff;
  font-weight: 600;
  cursor: pointer;
}
.clock-pill {
  pointer-events: auto;
  align-self: flex-start;
  margin-left: 0.2rem;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  padding: 0.34rem 0.72rem;
  border-radius: 999px;
  background: linear-gradient(145deg, rgba(10, 38, 64, 0.94), rgba(7, 25, 44, 0.96));
  border: 1px solid rgba(118, 214, 255, 0.4);
  box-shadow: 0 8px 22px rgba(0, 14, 30, 0.36);
  color: #e8f7ff;
  font-size: 0.78rem;
}
.clk-date {
  color: #a6daf4;
}
.clk-time {
  font-size: 0.88rem;
  letter-spacing: 0.04em;
  color: #fff;
}
.clk-btn,
.clk-status {
  border: 1px solid rgba(130, 214, 255, 0.35);
  background: rgba(255, 255, 255, 0.1);
  color: #eaf8ff;
  border-radius: 999px;
  padding: 0.14rem 0.55rem;
  font: inherit;
  font-size: 0.74rem;
  cursor: pointer;
}
.clk-status.open {
  background: rgba(52, 211, 153, 0.24);
  border-color: rgba(110, 231, 183, 0.65);
  color: #d1fae5;
  font-weight: 700;
}
.clk-status.closed {
  background: rgba(244, 63, 94, 0.25);
  border-color: rgba(251, 113, 133, 0.7);
  color: #ffe4e6;
  font-weight: 700;
}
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
  /* left: 50% would otherwise cap the shrink-to-fit width at half the window and wrap the quick-nav. */
  width: max-content;
  max-width: 95vw;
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
  border: 2px solid #ffe48a;
  background: linear-gradient(135deg, #ff9f43, #ff6b81);
  color: #fff;
  border-radius: 999px;
  padding: 0.58rem 1.3rem;
  font: inherit;
  font-size: 0.94rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  cursor: pointer;
  box-shadow: 0 10px 28px rgba(255, 107, 129, 0.48), 0 0 0 4px rgba(255, 228, 138, 0.25);
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}
.machine-interact-btn:hover {
  transform: translateY(-2px) scale(1.03);
  box-shadow: 0 14px 34px rgba(255, 107, 129, 0.62), 0 0 0 5px rgba(255, 228, 138, 0.38);
}
</style>
