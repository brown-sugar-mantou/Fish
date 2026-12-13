<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

// the renderer pulls in three.js, so it is fetched on the first thumbnail and not with the page
type ThumbRenderer = typeof import('../scenes/shop3d/thumbRenderer')
let renderer: ThumbRenderer | null = null
let rendererLoad: Promise<ThumbRenderer> | null = null
function thumbRenderer(): Promise<ThumbRenderer> {
  rendererLoad ??= import('../scenes/shop3d/thumbRenderer').then((m) => (renderer = m))
  return rendererLoad
}
const peek = (id: string): string | undefined => renderer?.peekFurnitureThumb(id)

const props = defineProps<{
  itemId: string
  fallback?: string
  size?: number
}>()

const src = ref<string>(peek(props.itemId) ?? '')

async function load(id: string): Promise<void> {
  const hit = peek(id)
  if (hit) {
    src.value = hit
    return
  }
  src.value = ''
  const r = renderer ?? (await thumbRenderer().catch(() => null))
  if (!r) return // offline: the fallback icon stays
  const url = await r.getFurnitureThumb(id)
  if (props.itemId === id && url) src.value = url
}

onMounted(() => void load(props.itemId))
watch(() => props.itemId, (id) => void load(id))
</script>

<template>
  <span class="mthumb" :style="{ width: `${size ?? 72}px`, height: `${size ?? 72}px` }">
    <img v-if="src" :src="src" :alt="itemId" class="mthumb-img" draggable="false" />
    <span v-else class="mthumb-fb" aria-hidden="true">{{ fallback ?? '📦' }}</span>
  </span>
</template>

<style scoped>
.mthumb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  user-select: none;
  pointer-events: none;
}
.mthumb-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 3px 5px rgba(0, 12, 28, 0.45));
}
.mthumb-fb {
  font-size: 1.8rem;
  opacity: 0.72;
}
</style>
