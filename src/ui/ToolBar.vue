<script setup lang="ts">
import { computed } from 'vue'
import { assetUrl } from '../data/assets'
import { DECOR, FOODS as ALL_FOODS, foodAbout } from '../data/items'
import type { Zone } from '../data/types'
import type { ToolState } from '../scenes/tank2d/interact'

const props = defineProps<{ tool: ToolState; inventory: Record<string, number>; zone: Zone }>()
const emit = defineEmits<{ pick: [ToolState]; photo: []; shop: [] }>()

const stock = (id: string) => props.inventory[id] ?? 0
/** Everything for sale, and a secret mix once the player has made one. */
const FOODS = computed(() => ALL_FOODS.filter((f) => f.forSale !== false || stock(f.id) > 0))
const firstFood = computed(() => FOODS.value.find((f) => stock(f.id) > 0)?.id ?? FOODS.value[0].id)
const ownedDecor = computed(() => DECOR.filter((d) => d.zone === props.zone && stock(d.id) > 0))
const decorId = computed(() => (props.tool.tool === 'decor' ? props.tool.itemId : null))
const feedId = computed(() => (props.tool.tool === 'feed' ? props.tool.foodId : firstFood.value))
</script>

<template>
  <footer class="toolbar">
    <div v-if="tool.tool === 'feed'" class="foods" role="group" aria-label="飼料">
      <button v-for="f in FOODS" :key="f.id" type="button" :title="foodAbout(f)" :class="{ on: feedId === f.id, empty: stock(f.id) === 0 }" :aria-pressed="feedId === f.id" @click="emit('pick', { tool: 'feed', foodId: f.id })">
        <img :src="assetUrl(f.icon)" alt="" />{{ f.zh }} ×{{ stock(f.id) }}
      </button>
      <button v-if="FOODS.every((f) => stock(f.id) === 0)" type="button" class="shop-link" @click="emit('shop')">沒有飼料了，點此去商店買</button>
    </div>
    <div v-if="tool.tool === 'net'" class="foods">
      <span class="hint">點魚搬進展廳（頭上有王冠＝展出中，產幣多 25%），再點一次撈回缸裡。每區展廳放得下的魚有限（深海 3 條，其他 6 條；到商店買「展示缸」擺出來可以增加）。</span>
    </div>
    <div v-if="tool.tool === 'decor'" class="foods" role="group" aria-label="裝飾">
      <button v-for="d in ownedDecor" :key="d.id" type="button" :class="{ on: decorId === d.id }" :aria-pressed="decorId === d.id" @click="emit('pick', { tool: 'decor', itemId: d.id })">
        <img :src="assetUrl(d.file)" alt="" />{{ d.zh }} ×{{ stock(d.id) }}
      </button>
      <button v-if="!ownedDecor.length" type="button" class="shop-link" @click="emit('shop')">這個缸沒有可擺的裝飾，點此去商店買</button>
      <span v-else class="hint">點魚缸擺放，點已擺好的裝飾收回</span>
    </div>
    <div class="tools">
      <button type="button" :class="{ on: tool.tool === 'pet' }" :aria-pressed="tool.tool === 'pet'" @click="emit('pick', { tool: 'pet' })">
        <img :src="assetUrl('emote_heart.webp')" alt="" /><span>摸摸收幣</span>
      </button>
      <button type="button" :class="{ on: tool.tool === 'feed' }" :aria-pressed="tool.tool === 'feed'" @click="emit('pick', { tool: 'feed', foodId: firstFood })">
        <img :src="assetUrl('icon_food_basic.webp')" alt="" /><span>餵食</span>
      </button>
      <button type="button" :class="{ on: tool.tool === 'scrape' }" :aria-pressed="tool.tool === 'scrape'" @click="emit('pick', { tool: 'scrape' })">
        <img :src="assetUrl('icon_tool_scraper.webp')" alt="" /><span>擦缸</span>
      </button>
      <button type="button" :class="{ on: tool.tool === 'heal', empty: stock('potion') === 0 }" :aria-pressed="tool.tool === 'heal'" @click="emit('pick', { tool: 'heal' })">
        <img :src="assetUrl('icon_tool_potion.webp')" alt="" /><span>治療 ×{{ stock('potion') }}</span>
      </button>
      <button type="button" :class="{ on: tool.tool === 'net' }" :aria-pressed="tool.tool === 'net'" @click="emit('pick', { tool: 'net' })">
        <img :src="assetUrl('icon_tool_net.webp')" alt="" /><span>撈魚網</span>
      </button>
      <button type="button" :class="{ on: tool.tool === 'tease' }" :aria-pressed="tool.tool === 'tease'" @click="emit('pick', { tool: 'tease' })">
        <img :src="assetUrl('emote_sparkle.webp')" alt="" /><span>逗魚</span>
      </button>
      <button type="button" :class="{ on: tool.tool === 'decor' }" :aria-pressed="tool.tool === 'decor'" @click="emit('pick', { tool: 'decor', itemId: ownedDecor[0]?.id ?? null })">
        <img :src="assetUrl('decor_fw_marimo.webp')" alt="" /><span>裝飾</span>
      </button>
      <button type="button" @click="emit('photo')">
        <img :src="assetUrl('icon_tool_camera.webp')" alt="" /><span>拍照</span>
      </button>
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
  padding: 0.45rem 0.75rem;
  background: rgba(250, 246, 236, 0.95);
  border: 1.5px solid rgba(46, 84, 132, 0.22);
  border-radius: 24px;
  box-shadow: 0 8px 28px rgba(24, 52, 78, 0.2);
}
.foods {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  transform: translateX(-50%);
  width: max-content;
  max-width: 92vw;
  padding: 0.4rem 0.75rem;
  background: rgba(250, 246, 236, 0.96);
  border: 1.5px solid rgba(46, 84, 132, 0.2);
  border-radius: 18px;
  box-shadow: 0 6px 20px rgba(24, 52, 78, 0.16);
}
.tools,
.foods {
  display: flex;
  gap: 0.4rem;
  justify-content: center;
  flex-wrap: wrap;
}
button {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  border: 1px solid rgba(46, 84, 132, 0.2);
  background: rgba(255, 255, 255, 0.88);
  color: var(--ink);
  border-radius: 16px;
  padding: 0.3rem 0.65rem;
  font: inherit;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;
}
button:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(46, 84, 132, 0.18);
}
.tools button {
  flex-direction: column;
  gap: 0.1rem;
  min-width: 3.8rem;
}
button img {
  width: 2rem;
  height: 2rem;
  object-fit: contain;
}
.foods button img {
  width: 1.5rem;
  height: 1.5rem;
}
button.on {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
button.empty {
  opacity: 0.5;
}
.hint {
  align-self: center;
  font-size: 0.8rem;
  opacity: 0.8;
}
</style>
