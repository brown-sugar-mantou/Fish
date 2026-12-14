<script setup lang="ts">
import { computed, ref } from 'vue'
import { CHARM_CAP, FURNITURE, FURNITURE_CATEGORIES, MAX_FURNITURE, type FurnitureCategory, type FurnitureDef } from '../data/furniture'
import ModelThumb from './ModelThumb.vue'
import QButton from './q/QButton.vue'
import QHearts from './q/QHearts.vue'

const props = defineProps<{ stock: Record<string, number>; charm: number; placed: number }>()
const emit = defineEmits<{ buy: [id: string]; build: [id: string] }>()

const ICONS: Record<FurnitureCategory, string> = { 可愛Q版: '🍮', 互動設施: '🕹️', 庭園: '🌳', 室內: '🛋️', 展示: '🏺', 地面: '🪑', 牆面: '🖼️', 展示缸: '🐠' }
const category = ref<FurnitureCategory>('可愛Q版')
const items = computed(() => FURNITURE.filter((f) => f.category === category.value))

function featureTag(f: FurnitureDef): string {
  if (f.id === 'interactive_claw_machine') return '🕹️ 點擊遊玩 3D 夾娃娃機'
  if (f.id === 'facility_feed_dispenser') return '🐟 點擊轉扭蛋餵 3D 魚'
  if (f.id === 'interactive_coin_press') return '🪙 點擊手搖壓製紀念幣'
  if (f.id === 'interactive_photo_booth') return '📸 點擊拍 3D 真實拍立得'
  if (f.tank) return `🐠 展出上限 +${f.tank.capacity}`
  if (/lamp|lantern|crystal|lighthouse|jelly_arch|seahorse_tank/.test(f.id)) return '💡 夜間自動發光照明'
  if (f.seats) return `🪑 可坐下休息 (${f.seats}座)`
  if (f.kind === 'wall') return '🖼️ 掛在西牆裝飾'
  if (f.kind === 'rug') return '🌿 可走過地墊造景'
  return '✨ 點擊互動＋魅力加成'
}
</script>

<template>
  <div class="furniture">
    <p class="sum" role="status">
      <span>魅力 <QHearts :value="charm" :max="CHARM_CAP" /></span>
      <span>家具 {{ placed }}/{{ MAX_FURNITURE }}</span>
      <small>擺越多可愛家具，愛心越滿，訪客越多</small>
    </p>
    <nav class="q-chips" aria-label="家具種類">
      <button v-for="c in FURNITURE_CATEGORIES" :key="c" type="button" class="q-chip" :class="{ on: category === c }" :aria-pressed="category === c" @click="category = c">
        {{ ICONS[c] }} {{ c }}
      </button>
    </nav>
    <div class="q-grid">
      <article v-for="f in items" :key="f.id" class="q-item">
        <span v-if="(stock[f.id] ?? 0) > 0" class="have">×{{ stock[f.id] }}</span>
        <ModelThumb :item-id="f.id" :fallback="ICONS[f.category]" :size="74" />
        <strong>{{ f.name }}</strong>
        <small class="feat">{{ featureTag(f) }}</small>
        <div class="acts">
          <QButton color="butter" @click="emit('buy', f.id)">🪙 {{ f.price }}</QButton>
          <QButton v-if="(stock[f.id] ?? 0) > 0" color="pink" @click="emit('build', f.id)">擺放</QButton>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.furniture {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.sum {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem 1rem;
  font-weight: 700;
}
.sum small {
  color: var(--q-ink-soft);
  font-weight: 400;
}
.have {
  position: absolute;
  top: 0.3rem;
  right: 0.35rem;
  padding: 0 0.4rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-pink);
  font-size: 0.72rem;
  font-weight: 700;
}
.acts {
  display: flex;
  gap: 0.3rem;
  margin-top: auto;
}
</style>
