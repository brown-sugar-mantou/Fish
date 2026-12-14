<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Game } from '../game/game'
import { DAILY_REWARDS, canClaimDaily, claimDailyCheckIn } from '../game/extras'
import { GOALS, claimGoal, goalProgress } from '../game/goals'
import { ORDERS, STAR_AT, claimOrder, orderStatus, starProgress } from '../game/orders'
import { describeEconomyError } from '../game/shopActions'
import QButton from './q/QButton.vue'
import QPanel from './q/QPanel.vue'
import QTabs from './q/QTabs.vue'

/** 任務本: the one place for quests. 今日 = daily check-in, 主線 = the goals in order, 委託 = repeatable orders. */
export type QuestTab = 'today' | 'main' | 'orders'

const props = withDefaults(defineProps<{ game: Game; initialTab?: QuestTab }>(), { initialTab: undefined })
const emit = defineEmits<{ close: []; changed: [] }>()

const version = ref(0) // the save is not reactive: bump after each change
const message = ref('')
const now = ref(Date.now())
const save = computed(() => (version.value, props.game.save))

const dailyReady = computed(() => canClaimDaily(save.value))
const streak = computed(() => save.value.dailyCheckIn?.streak ?? 0)
const goals = computed(() => {
  const claimed = new Set(save.value.claimed)
  const firstOpen = GOALS.findIndex((g) => !claimed.has(g.id))
  return GOALS.map((g, i) => ({
    g,
    p: goalProgress(save.value, g),
    claimed: claimed.has(g.id),
    /** Only the next few goals are shown in full; later ones stay a surprise. */
    hidden: firstOpen >= 0 && i > firstOpen + 2 && !goalProgress(save.value, g).done,
  }))
})
const orders = computed(() => {
  const t = now.value
  return ORDERS.map((o) => ({ o, s: orderStatus(save.value, o, t) }))
})
const stars = computed(() => starProgress(save.value.reputation))
const ordersReady = computed(() => orders.value.filter(({ s }) => s.done && !s.locked && !s.cooling).length)
const goalReady = computed(() => goals.value.some((x) => !x.claimed && x.p.done))

function firstTab(): QuestTab {
  if (props.initialTab) return props.initialTab
  if (dailyReady.value) return 'today'
  if (goalReady.value) return 'main'
  if (ordersReady.value) return 'orders'
  return 'main'
}
const tab = ref<QuestTab>(firstTab())
const TABS: ReadonlyArray<readonly [QuestTab, string]> = [
  ['today', '今日'],
  ['main', '主線'],
  ['orders', '委託'],
]
const dots = computed(() => ({ today: dailyReady.value, main: goalReady.value, orders: ordersReady.value }))

function run(update: () => string): void {
  try {
    now.value = Date.now()
    message.value = update()
  } catch (e) {
    message.value = describeEconomyError(e)
  }
  version.value++
  emit('changed')
}

function checkIn(): void {
  run(() => {
    let reward = 0
    props.game.apply((s) => {
      const res = claimDailyCheckIn(s)
      reward = res.reward
      return res.save
    })
    return `簽到成功！拿到 ${reward} 金幣`
  })
}

function claimMain(id: string, reward: number): void {
  run(() => {
    props.game.apply((s) => claimGoal(s, id))
    return `目標完成！拿到 ${reward} 金幣`
  })
}

function claimOne(id: string, zh: string): void {
  run(() => {
    props.game.apply((s) => claimOrder(s, id, now.value))
    return `「${zh}」完成！`
  })
}

function minutesLeft(readyAt: number): string {
  const m = Math.max(1, Math.ceil((readyAt - now.value) / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分`
}
</script>

<template>
  <QPanel title="任務本" width="36rem" @close="emit('close')">
    <div class="book">
      <QTabs v-model="tab" :tabs="TABS" :dots="dots" label="任務分類" />
      <p class="q-note" role="status">{{ message }}</p>

      <div v-if="tab === 'today'" class="pane">
        <p class="q-sub">每天來簽到，連續 7 天獎勵越來越多（已連續 {{ streak }} 天）</p>
        <ol class="days">
          <li v-for="(amt, i) in DAILY_REWARDS" :key="i" class="day" :class="{ done: i < streak, next: dailyReady && i === streak % DAILY_REWARDS.length }">
            <small>第 {{ i + 1 }} 天</small>
            <span class="q-coin">🪙 {{ amt }}</span>
          </li>
        </ol>
        <QButton :color="dailyReady ? 'pink' : 'cream'" :disabled="!dailyReady" class="wide" @click="checkIn">
          {{ dailyReady ? '簽到領獎勵' : '今天簽過了，明天見' }}
        </QButton>
      </div>

      <ul v-else-if="tab === 'main'" class="pane list">
        <template v-for="{ g, p, claimed, hidden } in goals" :key="g.id">
          <li v-if="hidden" class="row q-item is-dim"><strong>？？？</strong><small>先完成前面的目標</small></li>
          <li v-else class="row q-item" :class="{ 'is-ready': p.done && !claimed, 'is-dim': claimed }">
            <div class="row-text">
              <strong>{{ g.text }}</strong>
              <small>{{ claimed ? '已完成' : g.hint }}</small>
              <div v-if="!claimed" class="q-bar" :aria-label="`${p.have} / ${p.need}`"><i :style="{ width: `${(p.have / p.need) * 100}%` }"></i></div>
            </div>
            <div class="row-act">
              <span v-if="!claimed" class="count">{{ p.have }}/{{ p.need }}</span>
              <QButton v-if="!claimed" color="mint" :disabled="!p.done" @click="claimMain(g.id, g.reward)">領 🪙{{ g.reward }}</QButton>
              <span v-else class="stamp">✓</span>
            </div>
          </li>
        </template>
      </ul>

      <div v-else class="pane">
        <p class="q-sub stars" role="status">
          口碑 <span class="star-row">{{ '★'.repeat(stars.stars) }}<span class="off">{{ '★'.repeat(STAR_AT.length - stars.stars) }}</span></span>
          <template v-if="stars.need > 0">再 {{ stars.need - stars.have }} 點升星</template>
          <template v-else>已經最高星</template>
        </p>
        <ul class="list">
          <li v-for="{ o, s } in orders" :key="o.id" class="row q-item" :class="{ 'is-dim': s.locked, 'is-ready': s.done && !s.locked && !s.cooling }">
            <div class="row-text">
              <strong>{{ o.zh }}</strong>
              <small>{{ o.story }}</small>
              <span class="rewards"><span class="q-coin">🪙 {{ o.coins }}</span><span class="q-coin rep">口碑 +{{ o.rep }}</span></span>
            </div>
            <div class="row-act">
              <span class="count">{{ s.have }}/{{ s.need }}</span>
              <small v-if="s.locked">需要 {{ o.minStars }} 星</small>
              <small v-else-if="s.cooling">{{ minutesLeft(s.readyAt) }}後再來</small>
              <QButton v-else color="mint" :disabled="!s.done" @click="claimOne(o.id, o.zh)">交付</QButton>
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
  gap: 0.5rem;
}
.pane {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.45rem 0.1rem;
  border: 2px solid var(--q-line);
  border-radius: var(--q-radius-sm);
  background: #fff;
  font-size: 0.78rem;
}
.day .q-coin {
  padding: 0.05rem 0.3rem;
  font-size: 0.74rem;
}
.day.done {
  background: var(--q-mint);
}
.day.next {
  background: var(--q-butter);
  animation: q-hop 1.4s var(--q-bounce) infinite;
}
.wide {
  align-self: center;
  min-width: 12rem;
}
.list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  text-align: left;
}
.row-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.row-act {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.25rem;
}
.count {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}
.rewards {
  display: flex;
  gap: 0.3rem;
}
.rep {
  background: #ffe8ef;
  color: #b2425f;
}
.stamp {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border: 2px solid var(--q-line);
  border-radius: 50%;
  background: var(--q-mint);
  font-weight: 700;
}
.stars {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.star-row {
  color: #f5b000;
  font-size: 1.1rem;
  letter-spacing: 1px;
}
.star-row .off {
  color: #d9d2c2;
}
@media (prefers-reduced-motion: reduce) {
  .day.next {
    animation: none;
  }
}
</style>
