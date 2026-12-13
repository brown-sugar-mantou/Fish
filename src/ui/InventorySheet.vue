<script setup lang="ts">
import { computed, ref } from 'vue'
import { CHARM_CAP, FURNITURE_CATEGORIES, MAX_FURNITURE, furnitureById, type FurnitureCategory } from '../data/furniture'
import ModelThumb from './ModelThumb.vue'

const props = defineProps<{
  stock: Record<string, number>
  charm: number
  placed: number
}>()

const emit = defineEmits<{
  build: [id: string]
  sell: [id: string]
  close: []
}>()

const ICONS: Record<FurnitureCategory, string> = { 可愛Q版: '🍮', 互動設施: '🕹️', 庭園: '🌳', 室內: '🛋️', 展示: '🏺', 地面: '🪑', 牆面: '🖼️', 展示缸: '🐠' }
const filter = ref<'全部' | FurnitureCategory>('全部')

const entries = computed(() =>
  Object.entries(props.stock)
    .filter(([, count]) => count > 0)
    .map(([id, count]) => ({ id, count, def: furnitureById(id) }))
    .filter((e): e is { id: string; count: number; def: NonNullable<ReturnType<typeof furnitureById>> } => !!e.def),
)

const filtered = computed(() => (filter.value === '全部' ? entries.value : entries.value.filter((e) => e.def.category === filter.value)))
const totalCount = computed(() => entries.value.reduce((s, e) => s + e.count, 0))
</script>

<template>
  <div class="inv-backdrop" role="dialog" aria-modal="true" aria-label="家具背包" @click.self="emit('close')">
    <section class="inv-panel">
      <header class="inv-head">
        <div>
          <h2>🎒 家具背包（{{ totalCount }} 件庫存）</h2>
          <p class="inv-sub">
            存放已購買與從場上收回的模組・場上已擺放 {{ placed }}/{{ MAX_FURNITURE }}・魅力 {{ Math.min(charm, CHARM_CAP) }}/{{ CHARM_CAP }}
          </p>
        </div>
        <button type="button" class="inv-close" aria-label="關閉背包" @click="emit('close')">✕</button>
      </header>

      <nav class="inv-tabs" aria-label="家具分類">
        <button type="button" :class="{ on: filter === '全部' }" @click="filter = '全部'">全部 ({{ totalCount }})</button>
        <button v-for="c in FURNITURE_CATEGORIES" :key="c" type="button" :class="{ on: filter === c }" @click="filter = c">
          {{ ICONS[c] }} {{ c }}
        </button>
      </nav>

      <div v-if="filtered.length === 0" class="inv-empty">
        <p>目前這個分類沒有庫存模組。</p>
        <small>在「佈置」模式對場上任何物件按右鍵即可收回背包，或前往商店購買新模組！</small>
      </div>

      <div v-else class="inv-grid">
        <article v-for="item in filtered" :key="item.id" class="inv-card">
          <div class="inv-badge">×{{ item.count }}</div>
          <ModelThumb :item-id="item.id" :fallback="ICONS[item.def.category]" :size="84" />
          <strong class="inv-name">{{ item.def.name }}</strong>
          <small class="inv-meta">{{ item.def.charm > 0 ? '✨'.repeat(item.def.charm) : '裝飾' }}</small>
          <div class="inv-actions">
            <button type="button" class="btn-place" @click="emit('build', item.id)">去擺放</button>
            <button type="button" class="btn-sell" :title="`出售 1 件可獲得 ${Math.max(1, Math.floor(item.def.price * 0.5))} 幣`" @click="emit('sell', item.id)">
              賣 +{{ Math.max(1, Math.floor(item.def.price * 0.5)) }}
            </button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.inv-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  background: rgba(5, 22, 36, 0.55);
  backdrop-filter: blur(6px);
  padding: 1rem;
}
.inv-panel {
  width: min(44rem, 94vw);
  max-height: 82vh;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.1rem 1.25rem;
  border-radius: 20px;
  background: linear-gradient(160deg, rgba(12, 42, 68, 0.95), rgba(7, 25, 44, 0.96));
  border: 1px solid rgba(112, 214, 255, 0.38);
  box-shadow: 0 20px 56px rgba(0, 10, 22, 0.65);
  color: #eaf7ff;
}
.inv-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}
.inv-head h2 {
  margin: 0;
  font-size: 1.2rem;
}
.inv-sub {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
  color: #9ed4ee;
}
.inv-close {
  border: 1px solid rgba(130, 214, 255, 0.35);
  background: rgba(255, 255, 255, 0.08);
  color: #eaf7ff;
  border-radius: 999px;
  width: 2rem;
  height: 2rem;
  cursor: pointer;
  font-size: 1rem;
}
.inv-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.inv-tabs button {
  border: 1px solid rgba(130, 214, 255, 0.32);
  background: rgba(255, 255, 255, 0.06);
  color: #d4f0ff;
  border-radius: 999px;
  padding: 0.3rem 0.75rem;
  font-size: 0.84rem;
  cursor: pointer;
}
.inv-tabs button.on {
  background: linear-gradient(135deg, #2fb8ff, #1b86d6);
  border-color: #6bd4ff;
  color: #fff;
  font-weight: 700;
}
.inv-empty {
  padding: 2.2rem 1rem;
  text-align: center;
  color: #9ecce3;
}
.inv-empty p {
  margin: 0 0 0.4rem;
  font-size: 1rem;
  color: #d9f3ff;
}
.inv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.6rem;
  overflow-y: auto;
  padding-right: 0.2rem;
}
.inv-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.65rem 0.5rem;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(130, 214, 255, 0.25);
  text-align: center;
}
.inv-badge {
  position: absolute;
  top: 0.4rem;
  right: 0.45rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: rgba(47, 184, 255, 0.25);
  border: 1px solid rgba(107, 212, 255, 0.5);
  font-size: 0.74rem;
  font-weight: 700;
  color: #fff;
}
.inv-icon {
  font-size: 2rem;
  line-height: 2.4rem;
}
.inv-name {
  font-size: 0.88rem;
  color: #f0faff;
}
.inv-meta {
  font-size: 0.76rem;
  color: #ffd77a;
}
.inv-actions {
  display: flex;
  gap: 0.3rem;
  width: 100%;
  margin-top: 0.25rem;
}
.btn-place {
  flex: 1.3;
  border: 0;
  border-radius: 999px;
  padding: 0.32rem 0.45rem;
  background: linear-gradient(135deg, #26c6da, #0097a7);
  color: #fff;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}
.btn-sell {
  flex: 1;
  border: 1px solid rgba(255, 200, 110, 0.45);
  border-radius: 999px;
  padding: 0.32rem 0.35rem;
  background: rgba(255, 196, 86, 0.14);
  color: #ffe09e;
  font-size: 0.74rem;
  cursor: pointer;
}
</style>
