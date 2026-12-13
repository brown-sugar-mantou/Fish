<script setup lang="ts">
import { computed, ref } from 'vue'
import { GROUND_PRICE } from '../data/economy'
import { CHARM_CAP, MAX_FURNITURE, furnitureById, type FurnitureCategory } from '../data/furniture'
import { RETILE_GROUNDS, type Ground } from '../scenes/shop3d/plaza'
import { ZONES, type Zone } from '../data/types'
import { ZONE_LABELS } from '../scenes/tank2d/layout'
import ModelThumb from './ModelThumb.vue'

const props = defineProps<{ itemId: string | null; tile: Ground | null; zone: Zone; stock: Record<string, number>; charm: number; placed: number }>()
const emit = defineEmits<{ pick: [id: string]; organize: []; rotate: []; tile: [ground: Ground]; zone: [zone: Zone]; done: [] }>()

const TILE_NAMES: Record<Ground, string> = { lobby: '大廳磚', compass: '羅盤磚', wave: '波浪磚', plaza: '廣場石磚', whale: '鯨魚磚', pool: '淺水池磚', path: '花園步道', grass: '草地', wood: '木地板', waterfront: '海岸磚' }
const TILE_ICONS: Record<Ground, string> = { lobby: '🏛️', compass: '🧭', wave: '🌊', plaza: '🪨', whale: '🐳', pool: '💧', path: '🌿', grass: '🌱', wood: '🪵', waterfront: '🏖️' }
const CAT_ICONS: Record<FurnitureCategory, string> = { 可愛Q版: '🍮', 互動設施: '🕹️', 庭園: '🌳', 室內: '🛋️', 展示: '🏺', 地面: '🪑', 牆面: '🖼️', 展示缸: '🐠' }

const tab = ref<'interactive' | 'stock' | 'tile'>(props.tile ? 'tile' : 'stock')
const selectedId = ref<string | null>(props.itemId)

const activeDef = computed(() => furnitureById(props.itemId ?? selectedId.value ?? ''))
const isTank = computed(() => !props.tile && !!props.itemId && !!furnitureById(props.itemId)?.tank)
const slots = computed(() =>
  Object.entries(props.stock)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ id, n, def: furnitureById(id) }))
    .filter((s): s is { id: string; n: number; def: NonNullable<ReturnType<typeof furnitureById>> } => !!s.def),
)
const interactiveSlots = computed(() => slots.value.filter((s) => s.def.category === '互動設施'))
const visibleSlots = computed(() => (tab.value === 'interactive' ? interactiveSlots.value : slots.value))

function selectSlot(id: string): void {
  selectedId.value = id
  emit('pick', id)
}

function dragOutSlot(id: string): void {
  selectedId.value = id
  emit('pick', id)
}
</script>

<template>
  <aside class="hotbar" aria-label="佈置快捷列">
    <div v-if="activeDef && !tile" class="info-strip">
      <strong>{{ activeDef.name }}</strong>
      <span class="tag">{{ activeDef.category }}</span>
      <span v-if="activeDef.charm > 0" class="charm">{{ '✨'.repeat(activeDef.charm) }}</span>
      <span v-if="activeDef.footprint" class="dim">{{ activeDef.footprint.w }}×{{ activeDef.footprint.d }}m</span>
      <span v-if="activeDef.tank" class="dim">展出 +{{ activeDef.tank.capacity }} 條</span>
      <span v-else-if="activeDef.seats" class="dim">可坐下休息</span>
      <span v-else-if="activeDef.category === '互動設施'" class="dim">擺放後點擊進入第一人稱 3D 互動</span>
      <span class="hint">左鍵擺放・右鍵取消擺放・滾輪／R 360° 轉向</span>
    </div>
    <div v-else class="info-strip">
      <strong>{{ tile ? `🧱 鋪地磚：${TILE_NAMES[tile]}` : '🛠 整理模式' }}</strong>
      <span class="hint">{{ tile ? `點廣場地格替換（每格 ${GROUND_PRICE} 幣）` : '點選下方 3D 縮圖或直接拖拉場上物件・右鍵收回背包' }}</span>
    </div>

    <div v-if="isTank" class="zones" role="group" aria-label="這個缸放哪一區的魚">
      <span>魚區（Z）：</span>
      <button v-for="z in ZONES" :key="z" type="button" :class="{ on: z === zone }" @click="emit('zone', z)">{{ ZONE_LABELS[z] }}</button>
    </div>

    <div class="bar-top">
      <div class="tabs">
        <button type="button" :class="{ on: tab === 'interactive' }" @click="tab = 'interactive'">🕹️ 互動設施 ({{ interactiveSlots.reduce((a, b) => a + b.n, 0) }})</button>
        <button type="button" :class="{ on: tab === 'stock' }" @click="tab = 'stock'">📦 全部庫存 ({{ slots.reduce((a, b) => a + b.n, 0) }})</button>
        <button type="button" :class="{ on: tab === 'tile' }" @click="tab = 'tile'">🧱 地磚</button>
      </div>
      <span class="stats">魅力 {{ Math.min(charm, CHARM_CAP) }}/{{ CHARM_CAP }} · 家具 {{ placed }}/{{ MAX_FURNITURE }}</span>
      <div class="bar-ctrl">
        <button v-if="!tile" type="button" title="旋轉 15° (R)" @click="emit('rotate')">↺ 旋轉</button>
        <button v-if="itemId || tile" type="button" @click="emit('organize')">✋ 整理</button>
        <button type="button" class="done" @click="emit('done')">完成</button>
      </div>
    </div>

    <div v-if="tab !== 'tile'" class="slot-row">
      <div v-if="visibleSlots.length === 0" class="empty">
        {{ tab === 'interactive' ? '互動設施都已擺放在場上，或可前往商店「場館建設 → 互動設施」加購！' : '背包目前沒有庫存，對場上物件按右鍵可收回背包！' }}
      </div>
      <button
        v-for="s in visibleSlots"
        :key="s.id"
        type="button"
        class="slot"
        :class="{ on: s.id === itemId && !tile }"
        :title="`${s.def.name}（點選檢視／按住拖曳擺放）`"
        @click="selectSlot(s.id)"
        @pointerdown="dragOutSlot(s.id)"
      >
        <span class="badge">×{{ s.n }}</span>
        <ModelThumb :item-id="s.id" :fallback="CAT_ICONS[s.def.category]" :size="74" />
        <span class="nm">{{ s.def.name }}</span>
      </button>
    </div>

    <div v-else class="slot-row">
      <button
        v-for="g in RETILE_GROUNDS"
        :key="g"
        type="button"
        class="slot slot-tile"
        :class="{ on: g === tile }"
        :title="`每格 ${GROUND_PRICE} 幣`"
        @click="emit('tile', g)"
      >
        <span class="ico">{{ TILE_ICONS[g] }}</span>
        <span class="nm">{{ TILE_NAMES[g] }}</span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.hotbar {
  position: absolute;
  left: 50%;
  bottom: 0.75rem;
  transform: translateX(-50%);
  z-index: 15;
  width: min(52rem, 95vw);
  display: flex;
  flex-direction: column;
  gap: 0.38rem;
  padding: 0.55rem 0.75rem;
  border-radius: 18px;
  background: linear-gradient(155deg, rgba(10, 36, 60, 0.95), rgba(6, 22, 40, 0.97));
  border: 1px solid rgba(118, 214, 255, 0.42);
  box-shadow: 0 12px 34px rgba(0, 12, 26, 0.55);
  color: #eaf7ff;
  font-size: 0.84rem;
}
.info-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.5rem;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.8rem;
}
.tag {
  padding: 0.06rem 0.42rem;
  border-radius: 999px;
  background: rgba(118, 214, 255, 0.2);
  color: #9ee0ff;
  font-size: 0.72rem;
}
.charm {
  color: #ffd77a;
}
.dim {
  color: #bce6fa;
  font-size: 0.75rem;
}
.hint {
  margin-left: auto;
  color: #93cde8;
  font-size: 0.74rem;
}
.zones {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
}
.bar-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}
.tabs,
.bar-ctrl {
  display: flex;
  gap: 0.3rem;
}
.stats {
  font-size: 0.76rem;
  color: #a6d8f0;
}
button {
  border: 1px solid rgba(130, 214, 255, 0.32);
  background: rgba(255, 255, 255, 0.08);
  color: #e8f7ff;
  border-radius: 999px;
  padding: 0.24rem 0.65rem;
  font: inherit;
  cursor: pointer;
}
button.on {
  background: linear-gradient(135deg, #27a8f0, #1675c4);
  border-color: #82dcff;
  color: #fff;
  font-weight: 700;
}
.done {
  background: linear-gradient(135deg, #f6b93b, #e58e26);
  border-color: #ffd573;
  color: #241300;
  font-weight: 700;
}
.slot-row {
  display: flex;
  gap: 0.45rem;
  overflow-x: auto;
  padding: 0.2rem 0.1rem 0.25rem;
}
.slot {
  position: relative;
  flex: 0 0 6.2rem;
  height: 6.6rem;
  border-radius: 14px;
  padding: 0.32rem 0.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.16rem;
  background: rgba(255, 255, 255, 0.09);
  border: 1.5px solid rgba(130, 214, 255, 0.3);
  cursor: grab;
  transition: transform 0.12s, border-color 0.12s;
}
.slot-tile {
  flex: 0 0 5rem;
  height: 5rem;
}
.slot:hover {
  transform: translateY(-2px);
  border-color: #7cd8ff;
}
.slot:active {
  cursor: grabbing;
}
.slot.on {
  background: linear-gradient(145deg, rgba(39, 168, 240, 0.45), rgba(22, 117, 196, 0.55));
  border-color: #ffd573;
  box-shadow: 0 0 0 2px rgba(255, 213, 115, 0.3);
}
.badge {
  position: absolute;
  top: 0.2rem;
  right: 0.25rem;
  padding: 0.02rem 0.32rem;
  border-radius: 999px;
  background: rgba(8, 30, 52, 0.85);
  border: 1px solid rgba(130, 214, 255, 0.5);
  font-size: 0.65rem;
  font-weight: 700;
  color: #fff;
}
.ico {
  font-size: 1.45rem;
  line-height: 1.5rem;
}
.nm {
  font-size: 0.68rem;
  line-height: 1.1;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.empty {
  padding: 0.8rem;
  color: #9ecce3;
  font-size: 0.8rem;
}
</style>
