<script setup lang="ts">
import { computed, ref } from 'vue'
import { CHARM_CAP, FURNITURE, FURNITURE_CATEGORIES, MAX_FURNITURE, type FurnitureCategory, type FurnitureDef } from '../data/furniture'
import ModelThumb from './ModelThumb.vue'

const props = defineProps<{ stock: Record<string, number>; charm: number; placed: number }>()
const emit = defineEmits<{ buy: [id: string]; build: [id: string] }>()

const ICONS: Record<FurnitureCategory, string> = { 可愛Q版: '🍮', 互動設施: '🕹️', 庭園: '🌳', 室內: '🛋️', 展示: '🏺', 地面: '🪑', 牆面: '🖼️', 展示缸: '🐠' }
const category = ref<FurnitureCategory>('互動設施')
const items = computed(() => FURNITURE.filter((f) => f.category === category.value))
const charmShown = computed(() => Math.min(CHARM_CAP, props.charm))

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
      魅力 {{ charmShown }}/{{ CHARM_CAP }}　家具 {{ placed }}/{{ MAX_FURNITURE }}
      <small>（魅力越高，訪客越多、小費越快、商店賣得越多）</small>
    </p>
    <nav class="cats">
      <button v-for="c in FURNITURE_CATEGORIES" :key="c" type="button" :class="{ on: category === c }" :aria-pressed="category === c" @click="category = c">
        {{ ICONS[c] }} {{ c }}
      </button>
    </nav>
    <div class="cards">
      <article v-for="f in items" :key="f.id" class="card">
        <ModelThumb :item-id="f.id" :fallback="ICONS[f.category]" :size="74" />
        <strong>{{ f.name }}</strong>
        <small v-if="f.charm > 0">{{ '✨'.repeat(f.charm) }}</small>
        <small v-else>裝飾</small>
        <small class="feat">{{ featureTag(f) }}</small>
        <small>持有 {{ stock[f.id] ?? 0 }}</small>
        <button type="button" @click="emit('buy', f.id)">{{ f.price }} 幣</button>
        <button v-if="(stock[f.id] ?? 0) > 0" type="button" class="go" @click="emit('build', f.id)">立即擺放</button>
      </article>
    </div>
  </div>
</template>

<style scoped>
.furniture {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.sum {
  margin: 0;
  font-size: 0.95rem;
}
.sum small {
  opacity: 0.65;
}
.cats {
  display: flex;
  gap: 0.4rem;
}
.cats button {
  flex: 1;
}
button {
  border: 1px solid var(--water-deep);
  background: var(--paper);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.3rem 0.8rem;
  font: inherit;
  cursor: pointer;
}
.cats button.on {
  background: var(--water-deep);
  border-color: var(--water-deep);
  color: #fff;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
  gap: 0.5rem;
}
.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.4rem;
  background: var(--paper);
  border: 1px solid var(--water-deep);
  border-radius: 12px;
  font-size: 0.85rem;
  text-align: center;
}
.icon {
  font-size: 2.2rem;
  line-height: 3rem;
}
.card small {
  opacity: 0.7;
}
.go {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
</style>
