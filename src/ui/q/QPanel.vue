<script setup lang="ts">
/** A modal sheet in the 可愛Q版 style: sticker title, round close button top-right, pops in like jelly. */
withDefaults(defineProps<{ title: string; width?: string }>(), { width: '32rem' })
defineEmits<{ close: [] }>()
</script>

<template>
  <section class="q-sheet" role="dialog" :aria-label="title" @click.self="$emit('close')">
    <div class="q-card q-panel q-pop-in" :style="{ width: `min(100%, ${width})` }">
      <header class="q-panel-head">
        <h2 class="q-sticker">{{ title }}</h2>
        <button type="button" class="q-btn q-round q-close" title="關閉" aria-label="關閉" @click="$emit('close')">✕</button>
      </header>
      <div class="q-panel-body"><slot /></div>
    </div>
  </section>
</template>

<style scoped>
.q-sheet {
  position: fixed;
  inset: 0;
  z-index: 32;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(38, 63, 91, 0.35);
}
.q-panel {
  display: flex;
  flex-direction: column;
  max-height: 100%;
  overflow: hidden;
}
.q-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.8rem 0.8rem 0.4rem 1rem;
}
.q-sticker {
  margin: 0;
  padding: 0.25rem 1rem 0.35rem;
  border: var(--q-stroke) solid var(--q-line);
  border-radius: 999px;
  background: var(--q-butter);
  box-shadow: 0 3px 0 var(--q-butter-deep);
  font-size: 1.1rem;
  transform: rotate(-2deg);
}
.q-close {
  width: 2.4rem;
  height: 2.4rem;
  font-size: 1rem;
}
.q-panel-body {
  overflow: auto;
  padding: 0.4rem 1rem 1rem;
}
</style>
