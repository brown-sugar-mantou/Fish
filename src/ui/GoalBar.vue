<script setup lang="ts">
import type { Goal, GoalProgress } from '../game/goals'
import QButton from './q/QButton.vue'

/** The current main-line goal, as a small candy strip above the bottom of the screen. Tap the text to open the 任務本. */
defineProps<{ goal: Goal; progress: GoalProgress }>()
defineEmits<{ claim: []; open: [] }>()
</script>

<template>
  <section class="goal q-card" :class="{ done: progress.done }" aria-label="目前目標">
    <button type="button" class="text" title="打開任務本" @click="$emit('open')">
      <span class="flag" aria-hidden="true">★</span>
      <span class="main">
        <strong>{{ goal.text }}</strong>
        <small v-if="!progress.done">{{ goal.hint }}</small>
      </span>
      <span class="count">{{ progress.have }}/{{ progress.need }}</span>
    </button>
    <QButton v-if="progress.done" color="mint" class="claim" @click="$emit('claim')">領 🪙{{ goal.reward }}</QButton>
    <span v-else class="q-coin">🪙 {{ goal.reward }}</span>
  </section>
</template>

<style scoped>
.goal {
  pointer-events: auto;
  align-self: center;
  max-width: min(94vw, 560px);
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.3rem 0.45rem 0.3rem 0.35rem;
  border-radius: 999px;
  font-size: 0.86rem;
}
.goal.done {
  background: #effbf3;
}
.text {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.flag {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  border: 2px solid var(--q-line);
  border-radius: 50%;
  background: var(--q-butter);
  color: #c9790b;
  font-size: 1rem;
}
.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.main small {
  color: var(--q-ink-soft);
  font-size: 0.76rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.count {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #8a5a00;
}
.claim {
  min-height: 2.1rem;
  padding: 0.15rem 0.85rem;
}
</style>
