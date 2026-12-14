<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import * as THREE from 'three'
import type { Game } from '../game/game'
import { QCharEngine, type QCharAction, type QCharConfig, type QCharRig } from '../scenes/shop3d/qCharEngine'
import QPanel from './q/QPanel.vue'
import QButton from './q/QButton.vue'
import QTabs from './q/QTabs.vue'

const props = defineProps<{ game: Game }>()
const emit = defineEmits<{ done: []; close: [] }>()

const existing = (props.game.save.player as { qChar?: QCharConfig }).qChar
const baseCfg: QCharConfig = { ...QCharEngine.PRESETS[0], ...(existing ?? {}) }
const cfg = reactive<QCharConfig>({ ...baseCfg })
const aquariumName = ref(props.game.save.player.name)
const previewAction = ref<QCharAction>('idle')
const viewport = ref<HTMLElement | null>(null)

const ACTIONS: { id: QCharAction; label: string }[] = [
  { id: 'idle', label: '待機' },
  { id: 'walk', label: '走路' },
  { id: 'wave', label: '揮手' },
  { id: 'cheer', label: '歡呼' },
]

/**
 * 精簡創角：5 類（臉、髮型、髮色、服裝、配件），每類 6–8 個選項。每個選項直接寫好要套用的設定，
 * 顏色都挑和 Q 版道具同一盒的糖果色（引擎還會再對齊一次）。
 */
type Pick = { id: string; label: string; set: Partial<QCharConfig> }
type Category = 'face' | 'hair' | 'hairColor' | 'outfit' | 'extra'
const CATEGORIES: ReadonlyArray<readonly [Category, string]> = [
  ['face', '臉'],
  ['hair', '髮型'],
  ['hairColor', '髮色'],
  ['outfit', '服裝'],
  ['extra', '配件'],
]
const SKIN_COLORS = ['#ffe0c4', '#f7cba4', '#e8b082', '#c88c5c', '#8d5b3c']
const FACES: Pick[] = [
  { id: 'sparkle', label: '亮晶晶', set: { eyeStyle: 'sparkle', mouthStyle: 'smile', freckles: false, mustache: false } },
  { id: 'happy', label: '瞇瞇笑', set: { eyeStyle: 'happy', mouthStyle: 'open', freckles: false, mustache: false } },
  { id: 'dot', label: '豆豆眼', set: { eyeStyle: 'dot', mouthStyle: 'smile', freckles: false, mustache: false } },
  { id: 'cat', label: '貓咪嘴', set: { eyeStyle: 'sparkle', mouthStyle: 'cat', freckles: false, mustache: false } },
  { id: 'wink', label: '俏皮眨眼', set: { eyeStyle: 'wink', mouthStyle: 'tiny', freckles: false, mustache: false } },
  { id: 'star', label: '星星眼', set: { eyeStyle: 'star', mouthStyle: 'open', freckles: false, mustache: false } },
  { id: 'freckles', label: '小雀斑', set: { eyeStyle: 'dot', mouthStyle: 'tiny', freckles: true, mustache: false } },
  { id: 'calm', label: '沉穩鬍子', set: { eyeStyle: 'cool', mouthStyle: 'smile', freckles: false, mustache: true } },
]
const HAIRS: Pick[] = [
  { id: 'bob', label: '鮑伯頭', set: { hairStyle: 'bob' } },
  { id: 'short', label: '短髮', set: { hairStyle: 'short' } },
  { id: 'parted', label: '旁分', set: { hairStyle: 'parted' } },
  { id: 'ponytail', label: '高馬尾', set: { hairStyle: 'ponytail' } },
  { id: 'twintails', label: '雙馬尾', set: { hairStyle: 'twintails' } },
  { id: 'bun', label: '丸子頭', set: { hairStyle: 'bun' } },
  { id: 'long', label: '長直髮', set: { hairStyle: 'long' } },
  { id: 'curly', label: '捲捲頭', set: { hairStyle: 'curly' } },
]
const HAIR_COLORS = ['#3b2a22', '#6b4430', '#a8745a', '#e0b46a', '#5b6b8f', '#9a7bd8', '#ff9db5', '#5ec4ef']
const OUTFITS: Pick[] = [
  { id: 'aquarium_curator', label: '館長制服', set: { outfitStyle: 'aquarium_curator', shirtColor: '#3f5f9e', pantsColor: '#3f5f9e', accentColor: '#ffc94d', accessory: 'lanyard' } },
  { id: 'keeper_apron', label: '飼育員圍裙', set: { outfitStyle: 'keeper_apron', shirtColor: '#5ec4ef', pantsColor: '#5b86c9', accentColor: '#ffc94d', accessory: 'none' } },
  { id: 'diver_suit', label: '潛水衣', set: { outfitStyle: 'diver_suit', shirtColor: '#4fd8c4', pantsColor: '#3f5f9e', accentColor: '#ffa77a', accessory: 'none' } },
  { id: 'hoodie', label: '連帽衫', set: { outfitStyle: 'hoodie', shirtColor: '#ff9db5', pantsColor: '#5b86c9', accentColor: '#fbf7f0', accessory: 'none' } },
  { id: 'dress', label: '百褶洋裝', set: { outfitStyle: 'dress', shirtColor: '#b59cf0', pantsColor: '#b59cf0', accentColor: '#fbf7f0', accessory: 'none' } },
  { id: 'overalls', label: '吊帶褲', set: { outfitStyle: 'overalls', shirtColor: '#ffe08a', pantsColor: '#5b86c9', accentColor: '#ff7f9e', accessory: 'none' } },
  { id: 'sweater', label: '學院毛衣', set: { outfitStyle: 'sweater', shirtColor: '#7ccf6e', pantsColor: '#a8745a', accentColor: '#fbf7f0', accessory: 'none' } },
  { id: 'beach_dress', label: '海濱洋裝', set: { outfitStyle: 'beach_dress', shirtColor: '#ffa77a', pantsColor: '#ffa77a', accentColor: '#fbf7f0', accessory: 'none' } },
]
const EXTRAS: Pick[] = [
  { id: 'none', label: '不戴', set: { hatStyle: 'none', glasses: 'none', prop: 'none' } },
  { id: 'curator_cap', label: '館長帽', set: { hatStyle: 'curator_cap', hatColor: '#3f5f9e', glasses: 'none', prop: 'clipboard' } },
  { id: 'sailor_hat', label: '水手帽', set: { hatStyle: 'sailor_hat', hatColor: '#fbf7f0', glasses: 'none', prop: 'none' } },
  { id: 'whale_hood', label: '藍鯨頭套', set: { hatStyle: 'whale_hood', hatColor: '#5ec4ef', glasses: 'none', prop: 'none' } },
  { id: 'beret', label: '貝雷帽', set: { hatStyle: 'beret', hatColor: '#ff7f9e', glasses: 'none', prop: 'none' } },
  { id: 'round', label: '圓框眼鏡', set: { hatStyle: 'none', glasses: 'round', prop: 'none' } },
  { id: 'whale_plush', label: '鯨魚玩偶', set: { hatStyle: 'none', glasses: 'none', prop: 'whale_plush' } },
  { id: 'feed_box', label: '飼料盒', set: { hatStyle: 'none', glasses: 'none', prop: 'feed_box' } },
]
const tab = ref<Category>('face')

/** Which option of a category the current look matches (for the highlighted chip). */
function isOn(p: Pick): boolean {
  return Object.entries(p.set).every(([k, v]) => (cfg as Record<string, unknown>)[k] === v)
}
function choose(p: Pick): void {
  Object.assign(cfg, p.set)
}

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let rig: QCharRig | null = null
let raf = 0
let yaw = 0.25
let dragging: boolean = false
let lastX = 0
let lastTime = 0

function onStageDown(e: PointerEvent): void {
  dragging = true
  lastX = e.clientX
}
function onStageMove(e: PointerEvent): void {
  if (!dragging) return
  yaw += (e.clientX - lastX) * 0.012
  lastX = e.clientX
}
function onStageUp(): void {
  dragging = false
}

function rebuildPreview(): void {
  if (!scene) return
  if (rig) {
    scene.remove(rig.root)
    rig.dispose()
    rig = null
  }
  rig = QCharEngine.build(THREE, { ...cfg }, 'game')
  rig.root.rotation.y = yaw
  scene.add(rig.root)
}

function randomize(): void {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]
  cfg.skinColor = pick(SKIN_COLORS)
  choose(pick(FACES))
  choose(pick(HAIRS))
  cfg.hairColor = pick(HAIR_COLORS)
  choose(pick(OUTFITS))
  choose(pick(EXTRAS))
  cfg.blush = true
}

function snapPortraitDataUrl(): string | undefined {
  if (!renderer || !scene || !camera || !rig) return undefined
  const prevW = renderer.domElement.width
  const prevH = renderer.domElement.height
  const prevRot = rig.root.rotation.y
  rig.root.rotation.y = 0
  QCharEngine.animate(rig, 'idle', 0, 0.016)
  // 依實際頭部位置與大小取景，各種體型的臉和帽子才都拍得進去
  rig.root.updateMatrixWorld(true)
  const head = rig.joints.headPivot
  const center = head ? head.localToWorld(new THREE.Vector3(0, 0.295, 0)) : new THREE.Vector3(0, 1.2, 0)
  const size = head ? head.getWorldScale(new THREE.Vector3()).y : 1
  camera.aspect = 1
  camera.position.set(center.x, center.y + 0.07 * size, center.z + 1.7 * size)
  camera.lookAt(center.x, center.y + 0.04 * size, center.z)
  camera.updateProjectionMatrix()
  renderer.setSize(256, 256, false)
  renderer.setClearColor(0x000000, 0)
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL('image/png')
  // restore preview camera
  rig.root.rotation.y = prevRot
  renderer.setSize(prevW, prevH, false)
  camera.aspect = prevW / Math.max(1, prevH)
  camera.position.set(0, 0.95, 4.0)
  camera.lookAt(0, 0.82, 0)
  camera.updateProjectionMatrix()
  return url
}

function saveAndApply(): void {
  const portrait = snapPortraitDataUrl()
  const cleanName = aquariumName.value.trim() || '我的水族館'
  const cleanCfg: Record<string, unknown> = JSON.parse(JSON.stringify(cfg))
  props.game.apply((save) => ({
    ...save,
    player: {
      ...save.player,
      name: cleanName,
      avatar: save.player.avatar ?? 'keeper_01',
      qChar: cleanCfg,
      ...(portrait ? { qPortrait: portrait } : {}),
    },
  }))
  emit('done')
}

onMounted(() => {
  const host = viewport.value
  if (!host) return
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(host.clientWidth || 300, host.clientHeight || 360)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  host.appendChild(renderer.domElement)

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(34, (host.clientWidth || 300) / (host.clientHeight || 360), 0.1, 30)
  camera.position.set(0, 0.95, 4.0)
  camera.lookAt(0, 0.82, 0)

  // the hall's own lights, so the preview looks like the character will in the hall
  scene.add(new THREE.HemisphereLight(0xf0f7ff, 0xe3d2b8, 1.6))
  const key = new THREE.DirectionalLight(0xfff0d6, 2.3)
  key.position.set(2.5, 4.5, 3.5)
  scene.add(key)

  rebuildPreview()

  const tick = (t: number) => {
    raf = requestAnimationFrame(tick)
    const dt = lastTime ? Math.min(0.05, (t - lastTime) / 1000) : 0.016
    lastTime = t
    if (rig) {
      if (!dragging) yaw += dt * 0.35
      rig.root.rotation.y = yaw
      QCharEngine.animate(rig, previewAction.value, t / 1000, dt)
    }
    if (renderer && scene && camera) renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(tick)
})

watch(cfg, () => rebuildPreview(), { deep: true })

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  rig?.dispose()
  renderer?.dispose()
})
</script>

<template>
  <QPanel title="我的館長" width="50rem" @close="emit('close')">
    <div class="cc-body">
      <div class="cc-stage-wrap">
        <div
          ref="viewport"
          class="cc-viewport"
          @pointerdown="onStageDown"
          @pointermove="onStageMove"
          @pointerup="onStageUp"
          @pointerleave="onStageUp"
        ></div>
        <div class="cc-anims">
          <QButton v-for="a in ACTIONS" :key="a.id" :color="previewAction === a.id ? 'aqua' : 'cream'" :pressed="previewAction === a.id" @click="previewAction = a.id">
            {{ a.label }}
          </QButton>
        </div>
      </div>

      <div class="cc-form">
        <label class="cc-name">
          <span>水族館名稱</span>
          <input v-model="aquariumName" type="text" maxlength="16" placeholder="輸入水族館名稱" />
        </label>

        <QTabs v-model="tab" :tabs="CATEGORIES" label="外觀分類" />

        <div class="cc-options">
          <template v-if="tab === 'face'">
            <div class="cc-swatches" aria-label="膚色">
              <button v-for="c in SKIN_COLORS" :key="c" type="button" class="swatch" :style="{ background: c }" :class="{ on: cfg.skinColor === c }" :aria-pressed="cfg.skinColor === c" :aria-label="`膚色 ${c}`" @click="cfg.skinColor = c"></button>
            </div>
            <div class="cc-chips">
              <QButton v-for="p in FACES" :key="p.id" :color="isOn(p) ? 'pink' : 'cream'" :pressed="isOn(p)" @click="choose(p)">{{ p.label }}</QButton>
            </div>
          </template>
          <div v-else-if="tab === 'hair'" class="cc-chips">
            <QButton v-for="p in HAIRS" :key="p.id" :color="isOn(p) ? 'pink' : 'cream'" :pressed="isOn(p)" @click="choose(p)">{{ p.label }}</QButton>
          </div>
          <div v-else-if="tab === 'hairColor'" class="cc-swatches big">
            <button v-for="c in HAIR_COLORS" :key="c" type="button" class="swatch" :style="{ background: c }" :class="{ on: cfg.hairColor === c }" :aria-pressed="cfg.hairColor === c" :aria-label="`髮色 ${c}`" @click="cfg.hairColor = c"></button>
          </div>
          <div v-else-if="tab === 'outfit'" class="cc-chips">
            <QButton v-for="p in OUTFITS" :key="p.id" :color="isOn(p) ? 'pink' : 'cream'" :pressed="isOn(p)" @click="choose(p)">{{ p.label }}</QButton>
          </div>
          <div v-else class="cc-chips">
            <QButton v-for="p in EXTRAS" :key="p.id" :color="isOn(p) ? 'pink' : 'cream'" :pressed="isOn(p)" @click="choose(p)">{{ p.label }}</QButton>
          </div>
        </div>

        <div class="cc-footer">
          <QButton color="butter" @click="randomize">隨機外觀</QButton>
          <QButton color="mint" class="cc-save" @click="saveAndApply">儲存並套用</QButton>
        </div>
      </div>
    </div>
  </QPanel>
</template>

<style scoped>
.cc-body {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 1rem;
  min-height: 0;
}
@media (max-width: 720px) {
  .cc-body {
    grid-template-columns: 1fr;
  }
}
.cc-stage-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.cc-viewport {
  height: 21rem;
  border-radius: var(--q-radius-sm);
  border: var(--q-stroke) solid var(--q-line);
  background: radial-gradient(circle at 50% 38%, #ffffff, var(--q-aqua) 120%);
  cursor: grab;
  overflow: hidden;
}
.cc-viewport:active {
  cursor: grabbing;
}
.cc-anims,
.cc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.cc-anims :deep(.q-btn),
.cc-chips :deep(.q-btn) {
  min-height: 2.2rem;
  padding: 0.25rem 0.8rem;
  font-size: 0.86rem;
}
.cc-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  color: var(--q-ink);
}
.cc-name {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-weight: 700;
  font-size: 0.85rem;
}
.cc-name input {
  padding: 0.45rem 0.8rem;
  border-radius: 999px;
  border: var(--q-stroke) solid var(--q-line);
  background: #fff;
  color: var(--q-ink);
  font: inherit;
}
.cc-options {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  min-height: 9rem;
}
.cc-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}
.swatch {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: var(--q-stroke) solid var(--q-line);
  cursor: pointer;
  transition: transform 0.3s var(--q-bounce);
}
.cc-swatches.big .swatch {
  width: 2.6rem;
  height: 2.6rem;
}
.swatch:active {
  transform: scale(0.9);
}
.swatch.on {
  box-shadow: 0 0 0 3px #fff, 0 0 0 5.5px var(--q-pink-deep);
  transform: scale(1.08);
}
.cc-footer {
  margin-top: auto;
  display: flex;
  gap: 0.6rem;
}
.cc-footer :deep(.q-btn) {
  flex: 1;
}
.cc-footer :deep(.cc-save) {
  flex: 1.6;
}
</style>
