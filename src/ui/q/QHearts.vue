<script setup lang="ts">
import { computed } from 'vue'

/**
 * The hall's charm as a row of 5 candy hearts (each heart is a fifth of the cap; a heart can be half full).
 * The number itself lives in the tooltip and the help text, not on screen.
 */
const props = withDefaults(defineProps<{ value: number; max: number; size?: number }>(), { size: 18 })

const HEARTS = 5
/** How full each heart is: 0, 0.5 or 1. */
const fills = computed(() => {
  const ratio = props.max > 0 ? Math.min(1, Math.max(0, props.value / props.max)) : 0
  const halves = Math.floor(ratio * HEARTS * 2 + 1e-9)
  return Array.from({ length: HEARTS }, (_, i) => Math.min(1, Math.max(0, (halves - i * 2) / 2)))
})
const label = computed(() => `魅力 ${Math.min(props.value, props.max)}/${props.max}（越高訪客越多、小費越快）`)
const uid = `qh${Math.random().toString(36).slice(2, 8)}`
</script>

<template>
  <span class="q-hearts" role="img" :aria-label="label" :title="label">
    <svg v-for="(f, i) in fills" :key="i" :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <clipPath :id="`${uid}-${i}`"><rect x="0" y="0" :width="24 * f" height="24" /></clipPath>
      </defs>
      <path class="bg" d="M12 21s-7.5-4.6-9.3-9.2C1.4 8.4 3.4 4.5 7.1 4.5c2.1 0 3.7 1.2 4.9 2.9 1.2-1.7 2.8-2.9 4.9-2.9 3.7 0 5.7 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" />
      <path class="fg" :clip-path="`url(#${uid}-${i})`" d="M12 21s-7.5-4.6-9.3-9.2C1.4 8.4 3.4 4.5 7.1 4.5c2.1 0 3.7 1.2 4.9 2.9 1.2-1.7 2.8-2.9 4.9-2.9 3.7 0 5.7 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" />
      <path class="ln" d="M12 21s-7.5-4.6-9.3-9.2C1.4 8.4 3.4 4.5 7.1 4.5c2.1 0 3.7 1.2 4.9 2.9 1.2-1.7 2.8-2.9 4.9-2.9 3.7 0 5.7 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" />
    </svg>
  </span>
</template>

<style scoped>
.q-hearts {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  vertical-align: middle;
}
.bg {
  fill: #fff;
}
.fg {
  fill: #ff7e9c;
}
.ln {
  fill: none;
  stroke: var(--q-line);
  stroke-width: 2;
  stroke-linejoin: round;
}
</style>
