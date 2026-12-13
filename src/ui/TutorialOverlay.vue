<script setup lang="ts">
import type { TutorialStepDef } from '../game/tutorial'

defineProps<{
  step: TutorialStepDef
  phase: 'intro' | 'active' | 'complete'
  total: number
}>()

defineEmits<{
  start: []
  claim: []
}>()
</script>

<template>
  <!-- Center-screen modal for step briefing ('intro') or completion celebration ('complete') -->
  <div v-if="phase === 'intro' || phase === 'complete'" class="tut-backdrop" role="dialog" aria-modal="true" :aria-label="step.title">
    <div class="tut-card" :class="{ done: phase === 'complete' }">
      <div class="tut-badge">新手任務 {{ step.step }} / {{ total }}</div>
      <h2 v-if="phase === 'intro'">🎯 {{ step.title }}</h2>
      <h2 v-else>🎉 任務完成！</h2>
      <p v-if="phase === 'intro'" class="tut-desc">{{ step.desc }}</p>
      <p v-else class="tut-desc">你已完成「{{ step.title }}」，領取開館獎勵並繼續下一步吧！</p>
      <div class="tut-reward">獎勵：🪙 {{ step.reward }} 金幣</div>
      <button v-if="phase === 'intro'" type="button" class="tut-btn" @click="$emit('start')">開始執行</button>
      <button v-else type="button" class="tut-btn claim" @click="$emit('claim')">領取獎勵並進入下一步</button>
    </div>
  </div>

  <!-- Compact top-center guidance banner while player is performing the current step -->
  <div v-else class="tut-banner" role="status">
    <span class="tut-pill">STEP {{ step.step }}/{{ total }}</span>
    <strong>{{ step.title }}</strong>
    <span class="tut-hint">— {{ step.actionHint }}</span>
  </div>
</template>

<style scoped>
.tut-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(20, 42, 66, 0.52);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}
.tut-card {
  width: min(92vw, 420px);
  padding: 1.5rem 1.4rem;
  border-radius: 24px;
  background: rgba(250, 246, 236, 0.96);
  border: 2px solid #2e5484;
  box-shadow: 0 14px 40px rgba(18, 40, 64, 0.3);
  text-align: center;
  color: #20384c;
}
.tut-card.done {
  border-color: #4ea86a;
  background: linear-gradient(180deg, #f3fcf2 0%, #faf6ec 100%);
}
.tut-badge {
  display: inline-block;
  padding: 0.2rem 0.75rem;
  border-radius: 999px;
  background: #2e5484;
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
  margin-bottom: 0.65rem;
}
.tut-card.done .tut-badge {
  background: #4ea86a;
}
.tut-card h2 {
  margin: 0 0 0.6rem;
  font-size: 1.3rem;
}
.tut-desc {
  margin: 0 0 1rem;
  line-height: 1.55;
  font-size: 0.95rem;
  color: #36526b;
}
.tut-reward {
  display: inline-block;
  padding: 0.3rem 0.9rem;
  border-radius: 999px;
  background: #fff4d2;
  border: 1px solid #d9a673;
  color: #6b450b;
  font-weight: 700;
  font-size: 0.92rem;
  margin-bottom: 1.1rem;
}
.tut-btn {
  display: block;
  width: 100%;
  border: 0;
  border-radius: 999px;
  padding: 0.7rem 1.2rem;
  background: linear-gradient(135deg, #2e5484, #4c8ab8);
  color: #fff;
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(46, 84, 132, 0.28);
}
.tut-btn.claim {
  background: linear-gradient(135deg, #3c9b5b, #56b877);
}
.tut-banner {
  position: fixed;
  /* Below the top bar and the clock row so it never covers the opening hours. */
  top: 8.1rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 35;
  width: max-content;
  max-width: 92vw;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.4rem 0.95rem;
  border-radius: 999px;
  background: rgba(46, 84, 132, 0.92);
  color: #fff;
  font-size: 0.88rem;
  box-shadow: 0 6px 20px rgba(20, 42, 66, 0.25);
  pointer-events: none;
}
.tut-pill {
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: #ffe3a3;
  color: #4f3105;
  font-weight: 700;
  font-size: 0.76rem;
}
.tut-hint {
  opacity: 0.92;
}
</style>
