<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { bakedThumbUrl } from '../data/thumbs'

// the renderer pulls in three.js, so it is fetched only for a piece that has no baked picture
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

const el = ref<HTMLElement | null>(null)
/** A baked picture (public/assets/thumbs) while it loads fine; otherwise one rendered here. */
const src = ref<string>('')
const baked = ref(false)
let asked: string | null = null // the id this thumbnail asked the renderer for
let observer: IntersectionObserver | null = null

function release(): void {
  if (asked && renderer) renderer.releaseFurnitureThumb(asked)
  asked = null
  observer?.disconnect()
  observer = null
}

async function render(id: string): Promise<void> {
  const hit = peek(id)
  if (hit) {
    src.value = hit
    return
  }
  const r = renderer ?? (await thumbRenderer().catch(() => null))
  if (!r || props.itemId !== id) return // offline: the fallback icon stays
  asked = id
  const url = await r.getFurnitureThumb(id)
  if (props.itemId === id && url) src.value = url
}

/** Render only once the card is on screen, so a long list doesn't queue every piece at once. */
function renderWhenVisible(id: string): void {
  release()
  const hit = peek(id)
  if (hit || typeof IntersectionObserver === 'undefined' || !el.value) {
    void render(id)
    return
  }
  observer = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return
    observer?.disconnect()
    observer = null
    void render(id)
  }, { rootMargin: '120px' })
  observer.observe(el.value)
}

function load(id: string): void {
  release()
  const url = bakedThumbUrl(id)
  if (url) {
    baked.value = true
    src.value = url
  } else {
    baked.value = false
    src.value = ''
    renderWhenVisible(id)
  }
}

function onImgError(): void {
  if (!baked.value) return
  baked.value = false // the baked file is missing: draw it here instead
  src.value = ''
  renderWhenVisible(props.itemId)
}

onMounted(() => load(props.itemId))
watch(() => props.itemId, (id) => load(id))
onBeforeUnmount(release)
</script>

<template>
  <span ref="el" class="mthumb" :style="{ width: `${size ?? 72}px`, height: `${size ?? 72}px` }">
    <img v-if="src" :src="src" :alt="itemId" class="mthumb-img" draggable="false" loading="lazy" decoding="async" @error="onImgError" />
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
