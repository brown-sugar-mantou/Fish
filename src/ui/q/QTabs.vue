<script setup lang="ts" generic="T extends string">
/** One row of capsule tabs (never a second row: keep it to one level). */
/** dots: tabs that have something waiting get a small pink dot (true) or a count (number). */
defineProps<{ tabs: ReadonlyArray<readonly [T, string]>; modelValue: T; label?: string; dots?: Partial<Record<T, boolean | number>> }>()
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
      <span v-if="dots?.[id]" class="q-tab-dot" aria-label="有可領的">{{ typeof dots[id] === 'number' ? dots[id] : '' }}</span>
    </button>
  </nav>
</template>

<style scoped>
.q-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.q-tab-dot {
  display: inline-grid;
  place-items: center;
  min-width: 0.6rem;
  height: 0.6rem;
  margin-left: 0.3rem;
  padding: 0;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: #ff6f8e;
  color: #fff;
  font-size: 0.66rem;
  line-height: 1;
  vertical-align: 0.1em;
}
.q-tab-dot:not(:empty) {
  height: 1.1rem;
  min-width: 1.1rem;
  padding: 0 0.2rem;
  vertical-align: 0;
}
.q-tab {
  position: relative;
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
