<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Game } from '../game/game'
import { ORDERS, STAR_AT, claimOrder, orderStatus, starProgress } from '../game/orders'
import { describeEconomyError } from '../game/shopActions'

const props = defineProps<{ game: Game }>()
const emit = defineEmits<{ close: []; changed: [] }>()

const version = ref(0) // the save is not reactive: bump after each change
const message = ref('')
const now = ref(Date.now())

const stars = computed(() => (version.value, starProgress(props.game.save.reputation)))
const rows = computed(() => {
  void version.value
  const t = now.value
  return ORDERS.map((o) => ({ o, s: orderStatus(props.game.save, o, t) }))
})

function minutesLeft(readyAt: number): string {
  const m = Math.max(1, Math.ceil((readyAt - now.value) / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分`
}

function claim(id: string, zh: string): void {
  try {
    now.value = Date.now()
    props.game.apply((s) => claimOrder(s, id, now.value))
    message.value = `「${zh}」完成！`
  } catch (e) {
    message.value = describeEconomyError(e)
  }
  version.value++
  emit('changed')
}
</script>

<template>
  <section class="sheet" role="dialog" aria-label="委託">
    <div class="body">
      <header>
        <h2>委託</h2>
        <button type="button" class="close" @click="emit('close')">關閉</button>
      </header>
      <p class="stars" role="status">
        口碑 {{ '★'.repeat(stars.stars) }}{{ '☆'.repeat(STAR_AT.length - stars.stars) }}
        <small v-if="stars.need > 0">（再 {{ stars.need - stars.have }} 點升星）</small>
        <small v-else>（已經最高星）</small>
      </p>
      <p class="msg" role="status">{{ message }}</p>
      <ul>
        <li v-for="{ o, s } in rows" :key="o.id" :class="{ locked: s.locked, ready: s.done && !s.locked && !s.cooling }">
          <div class="title">
            <strong>{{ o.zh }}</strong>
            <span class="reward">🪙{{ o.coins }}　口碑 +{{ o.rep }}</span>
          </div>
          <p>{{ o.story }}</p>
          <div class="foot">
            <span class="count">{{ s.have }} / {{ s.need }}</span>
            <span v-if="s.locked" class="note">需要 {{ o.minStars }} 星</span>
            <span v-else-if="s.cooling" class="note">{{ minutesLeft(s.readyAt) }} 後再來</span>
            <button v-else type="button" :disabled="!s.done" @click="claim(o.id, o.zh)">交付</button>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.sheet {
  position: fixed;
  inset: 0;
  /* Above the HUD (20) and bottom dock (12), below the tutorial banner (35). */
  z-index: 32;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(36, 68, 92, 0.45);
}
.body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: min(100%, 30rem);
  max-height: 100%;
  overflow: auto;
  padding: 1rem;
  background: var(--paper);
  border-radius: 12px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  margin: 0;
  font-size: 1.1rem;
}
.stars,
.msg {
  margin: 0;
  font-size: 0.95rem;
}
.stars small {
  color: var(--ink);
  opacity: 0.7;
}
.msg {
  min-height: 1.2em;
  color: #2d7a4a;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
li {
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--water-deep);
  border-radius: 10px;
  background: #fff;
}
li.ready {
  border-color: #6bbf86;
  background: #effaf1;
}
li.locked {
  opacity: 0.55;
}
.title {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.reward {
  font-size: 0.85rem;
  color: #8a6d00;
}
li p {
  margin: 0.25rem 0 0.4rem;
  font-size: 0.88rem;
}
.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.count {
  font-variant-numeric: tabular-nums;
}
.note {
  font-size: 0.85rem;
  opacity: 0.75;
}
button {
  border: 1px solid var(--water-deep);
  background: var(--paper);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.3rem 0.9rem;
  font: inherit;
  cursor: pointer;
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
li.ready button {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
</style>
