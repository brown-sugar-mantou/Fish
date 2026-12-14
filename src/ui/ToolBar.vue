<script setup lang="ts">
import { computed, ref } from 'vue'
import { assetUrl } from '../data/assets'
import { DECOR, FOODS, foodAbout } from '../data/items'
import type { Zone } from '../data/types'
import type { ToolState } from '../scenes/tank2d/interact'

const props = defineProps<{ tool: ToolState; inventory: Record<string, number>; zone: Zone }>()
const emit = defineEmits<{ pick: [ToolState]; photo: []; shop: [] }>()

const stock = (id: string) => props.inventory[id] ?? 0
const ownedDecor = computed(() => DECOR.filter((d) => d.zone === props.zone && stock(d.id) > 0))
const decorId = computed(() => (props.tool.tool === 'decor' ? props.tool.itemId : null))
const foodId = computed(() => (props.tool.tool === 'care' ? props.tool.foodId : null))
/** The less used tools (knock on the glass, decorate, photo) live behind 更多. */
const moreOpen = ref(false)
const inMore = computed(() => props.tool.tool === 'tease' || props.tool.tool === 'decor')

function pick(t: ToolState): void {
  moreOpen.value = false
  emit('pick', t)
}
function photo(): void {
  moreOpen.value = false
  emit('photo')
}
</script>

<template>
  <footer class="toolbar">
    <div v-if="tool.tool === 'care' && !moreOpen" class="foods" role="group" aria-label="手上拿的飼料">
      <button type="button" :class="{ on: foodId === null }" :aria-pressed="foodId === null" title="點魚收金幣" @click="pick({ tool: 'care', foodId: null })">
        <img :src="assetUrl('emote_heart.webp')" alt="" />空手
      </button>
      <button v-for="f in FOODS" :key="f.id" type="button" :title="foodAbout(f)" :class="{ on: foodId === f.id, empty: stock(f.id) === 0 }" :aria-pressed="foodId === f.id" @click="pick({ tool: 'care', foodId: f.id })">
        <img :src="assetUrl(f.icon)" alt="" />{{ f.zh }} ×{{ stock(f.id) }}
      </button>
      <button v-if="FOODS.every((f) => stock(f.id) === 0)" type="button" class="shop-link" @click="emit('shop')">沒有飼料了，去商店買</button>
      <span v-else class="hint">{{ foodId ? '點魚餵食，同時收金幣' : '點魚收金幣；選一種飼料就能順便餵' }}</span>
    </div>
    <div v-if="tool.tool === 'net' && !moreOpen" class="foods">
      <span class="hint">點魚搬進展廳（頭上有王冠＝展出中，產幣多 25%），再點一次撈回缸裡。每區展廳放得下的魚有限（深海 3 條，其他 6 條；到商店買「展示缸」擺出來可以增加）。</span>
    </div>
    <div v-if="tool.tool === 'decor' && !moreOpen" class="foods" role="group" aria-label="裝飾">
      <button v-for="d in ownedDecor" :key="d.id" type="button" :class="{ on: decorId === d.id }" :aria-pressed="decorId === d.id" @click="pick({ tool: 'decor', itemId: d.id })">
        <img :src="assetUrl(d.file)" alt="" />{{ d.zh }} ×{{ stock(d.id) }}
      </button>
      <button v-if="!ownedDecor.length" type="button" class="shop-link" @click="emit('shop')">這個缸沒有可擺的裝飾，去商店買</button>
      <span v-else class="hint">點魚缸擺放，點已擺好的裝飾收回</span>
    </div>
    <div class="tools">
      <button type="button" class="is-pink" :class="{ on: tool.tool === 'care' }" :aria-pressed="tool.tool === 'care'" @click="pick({ tool: 'care', foodId: foodId })">
        <img :src="assetUrl('icon_food_basic.webp')" alt="" /><span>照顧</span>
      </button>
      <button type="button" class="is-aqua" :class="{ on: tool.tool === 'scrape' }" :aria-pressed="tool.tool === 'scrape'" @click="pick({ tool: 'scrape' })">
        <img :src="assetUrl('icon_tool_scraper.webp')" alt="" /><span>擦缸</span>
      </button>
      <button type="button" class="is-mint" :class="{ on: tool.tool === 'net' }" :aria-pressed="tool.tool === 'net'" @click="pick({ tool: 'net' })">
        <img :src="assetUrl('icon_tool_net.webp')" alt="" /><span>撈魚網</span>
      </button>
      <div class="more-wrap">
        <button type="button" class="is-butter" :class="{ on: inMore }" :aria-expanded="moreOpen" aria-haspopup="menu" @click="moreOpen = !moreOpen">
          <span class="dots" aria-hidden="true">•••</span><span>更多</span>
        </button>
        <div v-if="moreOpen" class="more q-pop-in" role="menu" aria-label="更多工具">
          <button type="button" role="menuitem" :class="{ on: tool.tool === 'tease' }" @click="pick({ tool: 'tease' })">
            <img :src="assetUrl('emote_sparkle.webp')" alt="" />逗魚
          </button>
          <button type="button" role="menuitem" :class="{ on: tool.tool === 'decor' }" @click="pick({ tool: 'decor', itemId: ownedDecor[0]?.id ?? null })">
            <img :src="assetUrl('decor_fw_marimo.webp')" alt="" />裝飾
          </button>
          <button type="button" role="menuitem" @click="photo">
            <img :src="assetUrl('icon_tool_camera.webp')" alt="" />拍照
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.toolbar {
  position: fixed;
  left: 50%;
  bottom: calc(14px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 20;
  /* left: 50% alone caps shrink-to-fit width at half the window and wraps the tools. */
  width: max-content;
  max-width: 96vw;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.8rem 0.7rem;
  background: var(--q-panel);
  border: var(--q-stroke) solid var(--q-line);
  border-radius: var(--q-radius);
  box-shadow: var(--q-shadow);
  font-family: var(--q-font);
  color: var(--q-ink);
}
.foods {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  transform: translateX(-50%);
  width: max-content;
  max-width: 92vw;
  padding: 0.45rem 0.75rem;
  background: var(--q-panel);
  border: var(--q-stroke) solid var(--q-line);
  border-radius: var(--q-radius-sm);
  box-shadow: var(--q-shadow);
}
.tools,
.foods {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
}
button {
  --fill: var(--q-cream);
  --fill-deep: #e6d8bd;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  border: 2px solid var(--q-line);
  background: var(--fill);
  color: var(--q-ink);
  border-radius: 999px;
  padding: 0.3rem 0.7rem;
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 3px 0 var(--fill-deep), 0 4px 0 var(--q-line);
  transform-origin: 50% 100%;
  transition: transform 0.38s var(--q-bounce), box-shadow 0.18s ease;
  -webkit-tap-highlight-color: transparent;
}
button:hover {
  transform: translateY(-2px) scale(1.04);
}
button:active {
  transform: translateY(3px) scale(0.92);
  box-shadow: 0 0 0 var(--fill-deep), 0 1px 0 var(--q-line);
  transition-duration: 0.08s;
}
.is-pink { --fill: var(--q-pink); --fill-deep: var(--q-pink-deep); }
.is-aqua { --fill: var(--q-aqua); --fill-deep: var(--q-aqua-deep); }
.is-mint { --fill: var(--q-mint); --fill-deep: var(--q-mint-deep); }
.is-butter { --fill: var(--q-butter); --fill-deep: var(--q-butter-deep); }
.tools > button,
.more-wrap > button {
  flex-direction: column;
  gap: 0.05rem;
  min-width: 4.3rem;
  border-radius: 20px;
  border-width: var(--q-stroke);
  padding: 0.3rem 0.6rem 0.25rem;
  font-size: 0.86rem;
}
.tools button:not(.on) {
  filter: saturate(0.55) brightness(1.08);
}
.tools button.on {
  filter: none;
  transform: translateY(-3px);
  outline: 3px solid #fff;
  outline-offset: -6px;
}
button img {
  width: 2rem;
  height: 2rem;
  object-fit: contain;
}
.foods button img,
.more button img {
  width: 1.5rem;
  height: 1.5rem;
}
.foods button.on,
.more button.on {
  --fill: var(--q-butter);
  --fill-deep: var(--q-butter-deep);
}
.dots {
  display: grid;
  place-items: center;
  height: 2rem;
  font-size: 1.1rem;
  letter-spacing: 0.08em;
}
.more-wrap {
  position: relative;
}
.more {
  position: absolute;
  right: 0;
  bottom: calc(100% + 12px);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.55rem;
  background: var(--q-panel);
  border: var(--q-stroke) solid var(--q-line);
  border-radius: var(--q-radius-sm);
  box-shadow: var(--q-shadow);
  z-index: 2;
}
.more button {
  white-space: nowrap;
}
button.empty {
  opacity: 0.5;
}
.hint {
  align-self: center;
  font-size: 0.8rem;
  color: var(--q-ink-soft);
}
@media (prefers-reduced-motion: reduce) {
  button,
  button:hover,
  button:active {
    transition: none;
    transform: none;
  }
}
</style>
