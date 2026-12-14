<script setup lang="ts">
/** A soft jelly button in the 可愛Q版 style (see src/ui/theme/q.css). */
export type QColor = 'cream' | 'pink' | 'aqua' | 'mint' | 'butter' | 'peach' | 'lilac'

withDefaults(defineProps<{ color?: QColor; round?: boolean; disabled?: boolean; title?: string; pressed?: boolean | null }>(), {
  color: 'cream',
  round: false,
  disabled: false,
  title: undefined,
  pressed: null,
})
defineEmits<{ click: [ev: MouseEvent] }>()
</script>

<template>
  <button
    type="button"
    class="q-btn"
    :class="[color !== 'cream' && `is-${color}`, { 'q-round': round }]"
    :title="title"
    :disabled="disabled"
    :aria-pressed="pressed ?? undefined"
    @click="$emit('click', $event)"
  >
    <slot />
  </button>
</template>
