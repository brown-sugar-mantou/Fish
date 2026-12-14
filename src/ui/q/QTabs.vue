<script setup lang="ts" generic="T extends string">
/** One row of capsule tabs (never a second row: keep it to one level). */
defineProps<{ tabs: ReadonlyArray<readonly [T, string]>; modelValue: T; label?: string }>()
defineEmits<{ 'update:modelValue': [id: T] }>()
</script>

<template>
  <nav class="q-tabs" :aria-label="label">
    <button
      v-for="[id, text] in tabs"
      :key="id"
      type="button"
      class="q-tab"
      :class="{ on: modelValue === id }"
      :aria-pressed="modelValue === id"
      @click="$emit('update:modelValue', id)"
    >
      {{ text }}
    </button>
  </nav>
</template>

<style scoped>
.q-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.q-tab {
  padding: 0.35rem 0.95rem;
  border: var(--q-stroke) solid var(--q-line);
  border-radius: 999px;
  background: var(--q-cream);
  color: var(--q-ink);
  font: inherit;
  font-weight: 700;
  transition: transform 0.35s var(--q-bounce), background 0.15s ease;
}
.q-tab:hover {
  transform: translateY(-1px) scale(1.04);
}
.q-tab:active {
  transform: scale(1.06, 0.9);
  transition-duration: 0.06s;
}
.q-tab.on {
  background: var(--q-pink);
  box-shadow: 0 3px 0 var(--q-pink-deep);
}
@media (prefers-reduced-motion: reduce) {
  .q-tab,
  .q-tab:hover,
  .q-tab:active {
    transition: none;
    transform: none;
  }
}
</style>
