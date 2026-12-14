<script setup lang="ts">
import { computed, ref } from 'vue'
import { GROUND_PRICE } from '../data/economy'
import { CHARM_CAP, MAX_FURNITURE, furnitureById, type FurnitureCategory } from '../data/furniture'
import { RETILE_GROUNDS, type Ground } from '../scenes/shop3d/plaza'
import { ZONES, type Zone } from '../data/types'
import { ZONE_LABELS } from '../scenes/tank2d/layout'
import ModelThumb from './ModelThumb.vue'
import QButton from './q/QButton.vue'
import QHearts from './q/QHearts.vue'
import QTabs from './q/QTabs.vue'

const props = defineProps<{ itemId: string | null; tile: Ground | null; zone: Zone; stock: Record<string, number>; charm: number; placed: number }>()
const emit = defineEmits<{ pick: [id: string]; organize: []; rotate: []; tile: [ground: Ground]; zone: [zone: Zone]; sell: [id: string]; shop: []; done: [] }>()

const TILE_NAMES: Record<Ground, string> = { lobby: '大廳磚', compass: '羅盤磚', wave: '波浪磚', plaza: '廣場石磚', whale: '鯨魚磚', pool: '淺水池磚', path: '花園步道', grass: '草地', wood: '木地板', waterfront: '海岸磚' }
const TILE_ICONS: Record<Ground, string> = { lobby: '🏛️', compass: '🧭', wave: '🌊', plaza: '🪨', whale: '🐳', pool: '💧', path: '🌿', grass: '🌱', wood: '🪵', waterfront: '🏖️' }
const CAT_ICONS: Record<FurnitureCategory, string> = { 可愛Q版: '🍮', 互動設施: '🕹️', 庭園: '🌳', 室內: '🛋️', 展示: '🏺', 地面: '🪑', 牆面: '🖼️', 展示缸: '🐠' }

/** 佈置 = the old 背包 + build mode in one (simplification #3): it opens on the stock, tap one to place it. */
const tab = ref<'stock' | 'tile'>(props.tile ? 'tile' : 'stock')
const TABS = [
  ['stock', '庫存'],
  ['tile', '地磚'],
] as const
const filter = ref<'全部' | FurnitureCategory>('全部')
const selectedId = ref<string | null>(props.itemId)

const activeDef = computed(() => furnitureById(props.itemId ?? selectedId.value ?? ''))
const isTank = computed(() => !props.tile && !!props.itemId && !!furnitureById(props.itemId)?.tank)
const slots = computed(() =>
  Object.entries(props.stock)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ id, n, def: furnitureById(id) }))
    .filter((s): s is { id: string; n: number; def: NonNullable<ReturnType<typeof furnitureById>> } => !!s.def),
)
const total = computed(() => slots.value.reduce((a, b) => a + b.n, 0))
/** Only the kinds the player actually has in stock get a chip. */
const cats = computed(() => [...new Set(slots.value.map((s) => s.def.category))])
const visibleSlots = computed(() => (filter.value === '全部' ? slots.value : slots.value.filter((s) => s.def.category === filter.value)))
const sellable = computed(() => {
  const id = props.itemId ?? selectedId.value
  const def = id && (props.stock[id] ?? 0) > 0 ? furnitureById(id) : undefined
  return !props.tile && def ? { id: def.id, refund: Math.max(1, Math.floor(def.price * 0.5)) } : null
})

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
  <aside class="hotbar q-card" aria-label="佈置">
    <div v-if="activeDef && !tile" class="info-strip">
      <strong>{{ activeDef.name }}</strong>
      <span class="tag">{{ activeDef.category }}</span>
      <span v-if="activeDef.footprint" class="dim">{{ activeDef.footprint.w }}×{{ activeDef.footprint.d }}m</span>
      <span v-if="activeDef.tank" class="dim">展出 +{{ activeDef.tank.capacity }} 條</span>
      <span v-else-if="activeDef.seats" class="dim">可坐下休息</span>
      <span v-else-if="activeDef.category === '互動設施'" class="dim">擺好後點它就能玩</span>
      <span class="hint">左鍵擺放・右鍵放下・滾輪／R 轉向</span>
    </div>
    <div v-else class="info-strip">
      <strong>{{ tile ? `鋪地磚：${TILE_NAMES[tile]}` : '整理模式' }}</strong>
      <span class="hint">{{ tile ? `點廣場地格替換（每格 ${GROUND_PRICE} 幣）` : '點下面的庫存拿起來擺，或直接拖場上的東西・右鍵收回庫存' }}</span>
    </div>

    <div v-if="isTank" class="q-chips zones" role="group" aria-label="這個缸放哪一區的魚">
      <span>魚區（Z）：</span>
      <button v-for="z in ZONES" :key="z" type="button" class="q-chip" :class="{ on: z === zone }" @click="emit('zone', z)">{{ ZONE_LABELS[z] }}</button>
    </div>

    <div class="bar-top">
      <QTabs v-model="tab" :tabs="TABS" label="佈置分類" />
      <span class="stats">
        <QHearts :value="charm" :max="CHARM_CAP" :size="16" />
        <span>家具 {{ placed }}/{{ MAX_FURNITURE }}</span>
      </span>
      <div class="bar-ctrl">
        <QButton v-if="sellable" color="mint" :title="`賣掉 1 件，拿回 ${sellable.refund} 幣`" @click="emit('sell', sellable.id)">賣 +{{ sellable.refund }}</QButton>
        <QButton v-if="!tile" title="旋轉 15° (R)" @click="emit('rotate')">↺ 旋轉</QButton>
        <QButton v-if="itemId || tile" @click="emit('organize')">✋ 整理</QButton>
        <QButton color="butter" class="done" @click="emit('done')">完成</QButton>
      </div>
    </div>

    <template v-if="tab === 'stock'">
      <nav v-if="cats.length > 1" class="q-chips" aria-label="庫存種類">
        <button type="button" class="q-chip" :class="{ on: filter === '全部' }" @click="filter = '全部'">全部 {{ total }}</button>
        <button v-for="c in cats" :key="c" type="button" class="q-chip" :class="{ on: filter === c }" @click="filter = c">{{ CAT_ICONS[c] }} {{ c }}</button>
      </nav>
      <div class="slot-row">
        <div v-if="visibleSlots.length === 0" class="empty">
          <span>庫存是空的。對場上的東西按右鍵可以收回來，或到商店買新家具。</span>
          <QButton color="butter" @click="emit('shop')">去商店</QButton>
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
    </template>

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
  width: min(54rem, 95vw);
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.55rem 0.75rem 0.6rem;
  font-size: 0.84rem;
}
.info-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.7rem;
  border-radius: 999px;
  background: var(--q-cream-2);
  font-size: 0.8rem;
}
.tag {
  padding: 0.04rem 0.5rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-aqua);
  font-size: 0.72rem;
  font-weight: 700;
}
.dim {
  color: var(--q-ink-soft);
  font-size: 0.76rem;
}
.hint {
  margin-left: auto;
  color: var(--q-ink-soft);
  font-size: 0.74rem;
}
.zones {
  align-items: center;
  font-size: 0.8rem;
}
.bar-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 0.8rem;
}
.bar-ctrl {
  display: flex;
  gap: 0.35rem;
}
.bar-ctrl .q-btn {
  min-height: 2.1rem;
  padding: 0.15rem 0.85rem;
  font-size: 0.84rem;
}
.stats {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.78rem;
  font-weight: 700;
}
.slot-row {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  padding: 0.25rem 0.1rem 0.35rem;
}
.slot {
  position: relative;
  flex: 0 0 6.2rem;
  height: 6.6rem;
  border-radius: var(--q-radius-sm);
  padding: 0.32rem 0.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.16rem;
  background: #fff;
  border: 2px solid var(--q-line);
  box-shadow: 0 3px 0 rgba(38, 63, 91, 0.16);
  color: var(--q-ink);
  font: inherit;
  cursor: grab;
  transition: transform 0.32s var(--q-bounce), background 0.12s;
}
.slot-tile {
  flex: 0 0 5rem;
  height: 5rem;
}
.slot:hover {
  transform: translateY(-3px) scale(1.04);
}
.slot:active {
  cursor: grabbing;
  transform: scale(1.06, 0.92);
}
.slot.on {
  background: var(--q-pink);
  box-shadow: 0 3px 0 var(--q-pink-deep);
}
.badge {
  position: absolute;
  top: 0.2rem;
  right: 0.25rem;
  padding: 0 0.35rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-butter);
  font-size: 0.66rem;
  font-weight: 700;
}
.ico {
  font-size: 1.45rem;
  line-height: 1.5rem;
}
.nm {
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.1;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.empty {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.6rem;
  color: var(--q-ink-soft);
  font-size: 0.82rem;
}
@media (prefers-reduced-motion: reduce) {
  .slot,
  .slot:hover,
  .slot:active {
    transition: none;
    transform: none;
  }
}
</style>
