<script setup lang="ts">
import { computed, ref } from 'vue'
import { assetUrl } from '../data/assets'
import { SPECIES } from '../data/species'
import { ZONES } from '../data/types'
import { ACHIEVEMENTS, guestReviewsFor } from '../game/extras'
import type { Game } from '../game/game'
import { seenSpecies } from '../game/goals'
import { livedDays } from '../game/lifespan'
import { ZONE_LABELS } from '../scenes/tank2d/layout'
import QPanel from './q/QPanel.vue'
import QTabs from './q/QTabs.vue'

/** 圖鑑: the fish you have kept, the badges the hall has earned, what guests say, and the memorial pearls. */
type Tab = 'fish' | 'badges' | 'reviews' | 'memorial'

const props = defineProps<{ game: Game }>()
const emit = defineEmits<{ close: [] }>()

const save = computed(() => props.game.save)
const seen = computed(() => seenSpecies(save.value))
const byZone = computed(() => ZONES.map((z) => ({ zone: z, list: SPECIES.filter((s) => s.zone === z) })))
const badgesHave = computed(() => new Set(save.value.achievementsClaimed ?? []))
const reviews = computed(() => guestReviewsFor(save.value))
const pearls = computed(() =>
  [...save.value.memorial].reverse().map((m) => {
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

const tab = ref<Tab>('fish')
const tabs = computed<ReadonlyArray<readonly [Tab, string]>>(() => [
  ['fish', `魚 ${seen.value.size}/${SPECIES.length}`],
  ['badges', `徽章 ${badgesHave.value.size}/${ACHIEVEMENTS.length}`],
  ['reviews', '好評'],
  ['memorial', '紀念'],
])
</script>

<template>
  <QPanel title="圖鑑" width="40rem" @close="emit('close')">
    <div class="book">
      <QTabs v-model="tab" :tabs="tabs" label="圖鑑分類" />

      <div v-if="tab === 'fish'" class="pane">
        <section v-for="{ zone, list } in byZone" :key="zone">
          <h3 class="sec">{{ ZONE_LABELS[zone] }}</h3>
          <div class="q-grid fish-grid">
            <article v-for="s in list" :key="s.id" class="q-item" :class="{ unseen: !seen.has(s.id) }">
              <img :src="assetUrl(`fish/${s.file}`)" :alt="seen.has(s.id) ? s.zh : '還沒養過的魚'" loading="lazy" />
              <strong>{{ seen.has(s.id) ? s.zh : '？？？' }}</strong>
            </article>
          </div>
        </section>
      </div>

      <div v-else-if="tab === 'badges'" class="pane">
        <p class="q-sub">做到就會自動拿到徽章和金幣，不用領。</p>
        <div class="q-grid badge-grid">
          <article v-for="a in ACHIEVEMENTS" :key="a.id" class="q-item" :class="{ unseen: !badgesHave.has(a.id) }">
            <span class="badge" :class="`is-${a.color}`" aria-hidden="true">{{ a.glyph }}</span>
            <strong>{{ a.title }}</strong>
            <small>{{ a.desc }}</small>
            <span class="q-coin">{{ badgesHave.has(a.id) ? '已獲得' : `🪙 ${a.reward}` }}</span>
          </article>
        </div>
      </div>

      <ul v-else-if="tab === 'reviews'" class="pane list">
        <li v-for="(r, i) in reviews" :key="i" class="bubble">
          <div class="rev-top">
            <strong>{{ r.author }}</strong>
            <span class="stars">{{ '★'.repeat(r.stars) }}</span>
          </div>
          <p>{{ r.text }}</p>
        </li>
      </ul>

      <div v-else class="pane">
        <p v-if="!pearls.length" class="q-sub">還沒有魚離世。魚能活很久，離開時會化成一顆紀念珍珠留在這裡。</p>
        <ul v-else class="list">
          <li v-for="p in pearls" :key="p.key" class="q-item mem">
            <span class="pearl" aria-hidden="true"></span>
            <img v-if="p.file" :src="assetUrl(p.file)" :alt="p.name" loading="lazy" />
            <div>
              <strong>{{ p.name }}</strong>
              <small>陪了你 {{ p.days }} 天，{{ p.date }} 安詳離世</small>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </QPanel>
</template>

<style scoped>
.book {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.pane {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.sec {
  margin: 0.2rem 0 0.4rem;
  font-size: 0.92rem;
  color: var(--q-ink-soft);
}
.fish-grid {
  grid-template-columns: repeat(auto-fill, minmax(5.6rem, 1fr));
}
.fish-grid img {
  width: 3.8rem;
  height: 3.8rem;
  object-fit: contain;
}
.unseen img {
  filter: brightness(0) opacity(0.22);
}
.unseen {
  background: var(--q-cream-2);
}
.badge {
  display: grid;
  place-items: center;
  width: 3.4rem;
  height: 3.4rem;
  border: var(--q-stroke) solid var(--q-line);
  border-radius: 50%;
  font-size: 1.35rem;
  font-weight: 700;
  box-shadow: inset 0 -5px 0 rgba(38, 63, 91, 0.14), 0 3px 0 rgba(38, 63, 91, 0.2);
}
.unseen .badge {
  background: #eee6d6;
  color: #bdb4a3;
}
.badge.is-pink { background: var(--q-pink); }
.badge.is-aqua { background: var(--q-aqua); }
.badge.is-mint { background: var(--q-mint); }
.badge.is-butter { background: var(--q-butter); }
.badge.is-peach { background: var(--q-peach); }
.badge.is-lilac { background: var(--q-lilac); }
.unseen .badge[class*='is-'] {
  background: #eee6d6;
}
.list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.bubble {
  position: relative;
  padding: 0.6rem 0.9rem;
  border: 2px solid var(--q-line);
  border-radius: 20px 20px 20px 6px;
  background: #fff;
  box-shadow: 0 3px 0 rgba(38, 63, 91, 0.14);
}
.bubble p {
  margin: 0.2rem 0 0;
  font-size: 0.88rem;
}
.rev-top {
  display: flex;
  justify-content: space-between;
}
.stars {
  color: #f5b000;
}
.mem {
  flex-direction: row;
  justify-content: flex-start;
  gap: 0.6rem;
  text-align: left;
}
.mem img {
  width: 48px;
  height: 48px;
  object-fit: contain;
}
.mem div {
  display: flex;
  flex-direction: column;
}
.pearl {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid var(--q-line);
  background: radial-gradient(circle at 35% 30%, #fff, #e8e0f0 55%, #bfb2d8);
  flex: none;
}
</style>
