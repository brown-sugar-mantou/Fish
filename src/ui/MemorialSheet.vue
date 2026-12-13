<script setup lang="ts">
import { computed } from 'vue'
import { assetUrl } from '../data/assets'
import { SPECIES } from '../data/species'
import type { Game } from '../game/game'
import { livedDays } from '../game/lifespan'

const props = defineProps<{ game: Game }>()
const emit = defineEmits<{ close: [] }>()

const pearls = computed(() =>
  [...props.game.save.memorial].reverse().map((m) => {
    const species = SPECIES.find((s) => s.id === m.speciesId)
    return {
      key: m.fishId,
      file: species ? `fish/${species.file}` : null,
      name: species?.zh ?? '不明的魚',
      days: livedDays(m.livedMs),
      date: new Date(m.diedAt).toLocaleDateString('zh-TW'),
    }
  }),
)
</script>

<template>
  <section class="memorial" role="dialog" aria-label="紀念冊">
    <div class="body">
      <header>
        <h2>紀念冊</h2>
        <button type="button" @click="emit('close')">關閉</button>
      </header>
      <p v-if="!pearls.length" class="empty">還沒有魚離世。魚能活很久，離開時會化成一顆紀念珍珠留在這裡。</p>
      <ul v-else>
        <li v-for="p in pearls" :key="p.key">
          <span class="pearl" aria-hidden="true"></span>
          <img v-if="p.file" :src="assetUrl(p.file)" :alt="p.name" loading="lazy" />
          <div>
            <strong>{{ p.name }}</strong>
            <small>陪了你 {{ p.days }} 天，{{ p.date }} 安詳離世</small>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.memorial {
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
  gap: 0.6rem;
  width: min(100%, 28rem);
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
button {
  border: 1px solid var(--water-deep);
  background: var(--paper);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.35rem 0.9rem;
  font: inherit;
  cursor: pointer;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
li img {
  width: 48px;
  height: 48px;
  object-fit: contain;
}
li div {
  display: flex;
  flex-direction: column;
}
small,
.empty {
  color: var(--ink);
  opacity: 0.7;
}
.pearl {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff, #e8e0f0 55%, #bfb2d8);
  flex: none;
}
</style>
