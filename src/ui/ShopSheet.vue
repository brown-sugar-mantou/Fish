<script setup lang="ts">
import { computed, ref } from 'vue'
import { assetUrl } from '../data/assets'
import { MARKET_UNLOCK, fishPrice, sellPrice } from '../data/economy'
import { DECOR, FOODS, GADGETS, PEARL, foodAbout, priceLabel } from '../data/items'
import { SPECIES } from '../data/species'
import { TUNNEL, furnitureById } from '../data/furniture'
import { ZONES, type Species, type Zone } from '../data/types'
import type { Game } from '../game/game'
import { buyFish, buyItem, sellFish, sellPearl } from '../game/economy'
import { buyFurniture, charmOf } from '../game/furniture'
import { buyTunnel, unlockMarket } from '../game/market'
import { starsFor } from '../game/orders'
import { describeEconomyError, newFishId } from '../game/shopActions'
import { ZONE_LABELS } from '../scenes/tank2d/layout'
import type { SaveData } from '../storage/types'
import { STAFF_CATALOG, unlockStaff } from '../game/extras'
import FurnitureSheet from './FurnitureSheet.vue'
import QButton from './q/QButton.vue'
import QPanel from './q/QPanel.vue'
import QTabs from './q/QTabs.vue'

const props = defineProps<{ game: Game; initialTab?: 'fish' | 'supplies' | 'furniture' | 'expand' | 'sell' }>()
const emit = defineEmits<{ close: []; changed: []; build: [itemId: string]; visitTank: [zone: Zone] }>()

/** One row of tabs (simplification #4). Zones and furniture kinds are filter chips inside a tab, never a second tab row. */
type Tab = 'fish' | 'supplies' | 'furniture' | 'expand' | 'sell'
const TABS: ReadonlyArray<readonly [Tab, string]> = [
  ['fish', '魚'],
  ['supplies', '魚缸用品'],
  ['furniture', '家具'],
  ['expand', '擴建'],
  ['sell', '賣出'],
]
const STAGE_LABELS = { egg: '魚卵', fry: '幼魚', juvenile: '成長期', adult: '成魚' } as const

const tab = ref<Tab>(props.initialTab ?? 'fish')
const zone = ref<Zone>('freshwater')
const message = ref('')
const version = ref(0) // the game's save is not reactive, so bump this after every change

const coins = computed(() => (version.value, props.game.save.player.coins))
const forSale = computed(() => SPECIES.filter((s) => s.zone === zone.value && fishPrice(s) !== null))
const decorHere = computed(() => DECOR.filter((d) => d.zone === zone.value))
const myFish = computed(() => {
  void version.value
  return props.game.save.fish.map((f) => {
    const species = SPECIES.find((s) => s.id === f.speciesId)
    return { fish: f, species, label: species?.zh ?? '不明的魚', price: species ? sellPrice(species) : 20 }
  })
})
const stars = computed(() => (version.value, starsFor(props.game.save.reputation)))
const stock = computed(() => (version.value, { ...props.game.save.furnitureStock }))
const charm = computed(() => (version.value, charmOf(props.game.save)))
const placedCount = computed(() => (version.value, props.game.save.furniture.length))
const marketOpen = computed(() => (version.value, props.game.save.market))
const tunnel = computed(() => (version.value, props.game.save.tunnel))
const owned = (id: string) => (version.value, props.game.save.inventory[id] ?? 0)

const staffOwned = computed(() => (version.value, new Set(props.game.save.staffUnlocked ?? [])))
const showZones = computed(() => tab.value === 'fish' || tab.value === 'supplies' || (tab.value === 'expand' && !tunnel.value))

function run(action: (save: SaveData) => SaveData, ok: string): void {
  try {
    props.game.apply(action)
    message.value = ok
  } catch (e) {
    message.value = describeEconomyError(e)
  }
  version.value++
  emit('changed')
}

const openMarket = () => run((save) => unlockMarket(save), '市集開張了！東邊海岸步道可以逛了')
const openTunnel = () => run((save) => buyTunnel(save, zone.value), `海底隧道開張了！裡面會展出${ZONE_LABELS[zone.value]}的魚`)
const buyFurn = (id: string) => run((save) => buyFurniture(save, id), `買了 ${furnitureById(id)?.name ?? ''}，可以去擺放`)
const buySpecies = (s: Species) => run((save) => buyFish(save, s.id, newFishId(Date.now())), `買了 ${s.zh}！`)
const buyThing = (id: string, zh: string) => run((save) => buyItem(save, id), `買了 ${zh}`)
const sellOnePearl = () => run((save) => sellPearl(save), `賣出${PEARL.zh}，得到 ${PEARL.price} 幣`)
const hireStaff = (id: string, name: string) => run((save) => unlockStaff(save, id), `${name} 加入了！會在館裡巡視幫忙`)
const sell = (id: string, zh: string, price: number) => run((save) => sellFish(save, id), `賣出 ${zh}，得到 ${price} 幣`)
</script>

<template>
  <QPanel title="商店" width="48rem" @close="emit('close')">
    <div class="shop" aria-label="進貨商店">
      <div class="shop-top">
        <QTabs v-model="tab" :tabs="TABS" label="商店分類" />
        <span class="purse" aria-label="金幣"><img :src="assetUrl('icon_coin.webp')" alt="" /> {{ coins }}</span>
      </div>
      <nav v-if="showZones" class="q-chips" aria-label="缸區">
        <button v-for="z in ZONES" :key="z" type="button" class="q-chip" :class="{ on: zone === z }" :aria-pressed="zone === z" @click="zone = z">{{ ZONE_LABELS[z] }}</button>
      </nav>
      <p class="q-note msg" role="status">
        <span>{{ message }}</span>
        <QButton v-if="message && (tab === 'fish' || tab === 'supplies')" color="aqua" class="go-tank" @click="emit('visitTank', zone)">前往{{ ZONE_LABELS[zone] }}使用</QButton>
      </p>

      <div class="q-grid grid">
        <template v-if="tab === 'fish'">
          <article v-for="s in forSale" :key="s.id" class="q-item">
            <img :src="assetUrl(`fish/${s.file}`)" :alt="s.zh" loading="lazy" />
            <strong>{{ s.zh }}</strong>
            <QButton color="butter" @click="buySpecies(s)">🪙 {{ fishPrice(s) }}</QButton>
          </article>
        </template>

        <template v-else-if="tab === 'supplies'">
          <h3 class="sec">自動道具</h3>
          <article v-for="g in GADGETS" :key="g.id" class="q-item">
            <img :src="assetUrl(g.icon)" :alt="g.zh" />
            <strong>{{ g.zh }}</strong>
            <small>{{ g.about }}</small>
            <QButton color="butter" :disabled="owned(g.id) > 0" @click="buyThing(g.id, g.zh)">{{ owned(g.id) > 0 ? '已擁有' : `🪙 ${g.price}` }}</QButton>
          </article>
          <h3 class="sec">飼料</h3>
          <article v-for="f in FOODS" :key="f.id" class="q-item">
            <img :src="assetUrl(f.icon)" :alt="f.zh" />
            <strong>{{ f.zh }}</strong>
            <small>{{ foodAbout(f) }}（持有 {{ owned(f.id) }}）</small>
            <small v-if="f.pearlPrice">你有 {{ owned(PEARL.id) }} 顆珍珠</small>
            <QButton color="butter" @click="buyThing(f.id, f.zh)">{{ priceLabel(f) }}</QButton>
          </article>
          <h3 class="sec">{{ ZONE_LABELS[zone] }}的裝飾</h3>
          <article v-for="d in decorHere" :key="d.id" class="q-item">
            <img :src="assetUrl(d.file)" :alt="d.zh" loading="lazy" />
            <strong>{{ d.zh }}</strong>
            <small>持有 {{ owned(d.id) }}</small>
            <QButton color="butter" @click="buyThing(d.id, d.zh)">🪙 {{ d.price }}</QButton>
          </article>
        </template>

        <FurnitureSheet v-else-if="tab === 'furniture'" :stock="stock" :charm="charm" :placed="placedCount" @buy="buyFurn" @build="emit('build', $event)" />

        <template v-else-if="tab === 'expand'">
          <h3 class="sec">場地</h3>
          <article class="q-item wide">
            <strong>海洋市集</strong>
            <small>拆掉東邊的施工圍欄，開放海岸步道，擺上攤位和長椅，客人會更愛逛。</small>
            <small>需要口碑 ★{{ MARKET_UNLOCK.stars }}（現在 ★{{ stars }}）</small>
            <QButton color="butter" :disabled="marketOpen" @click="openMarket">{{ marketOpen ? '已開張' : `🪙 ${MARKET_UNLOCK.price}` }}</QButton>
          </article>
          <article class="q-item wide">
            <strong>海底隧道</strong>
            <small>西邊的海底隧道開張後，可以多展出 {{ TUNNEL.capacity }} 條魚。先用上面的小籤選好展出哪一區的魚，只能買一次。</small>
            <small v-if="tunnel">已開張，展出{{ ZONE_LABELS[tunnel] }}的魚</small>
            <small v-else>需要口碑 ★{{ TUNNEL.stars }}（現在 ★{{ stars }}），展出{{ ZONE_LABELS[zone] }}的魚</small>
            <QButton color="butter" :disabled="!!tunnel" @click="openTunnel">{{ tunnel ? '已開張' : `🪙 ${TUNNEL.price}` }}</QButton>
          </article>
          <h3 class="sec">館員</h3>
          <article v-for="st in STAFF_CATALOG" :key="st.id" class="q-item wide">
            <strong>{{ st.name }}<span class="tag">{{ st.role }}</span></strong>
            <small>{{ st.desc }}</small>
            <QButton color="peach" :disabled="staffOwned.has(st.id)" @click="hireStaff(st.id, st.name)">{{ staffOwned.has(st.id) ? '已加入' : `🪙 ${st.price} 聘請` }}</QButton>
          </article>
        </template>

        <template v-else>
          <h3 class="sec">珍珠</h3>
          <article class="q-item">
            <img :src="assetUrl(PEARL.icon)" :alt="PEARL.zh" loading="lazy" />
            <strong>{{ PEARL.zh }}</strong>
            <small>持有 {{ owned(PEARL.id) }}</small>
            <QButton color="mint" :disabled="owned(PEARL.id) < 1" @click="sellOnePearl">賣 🪙{{ PEARL.price }}</QButton>
          </article>
          <h3 class="sec">我的魚</h3>
          <p v-if="!myFish.length" class="q-sub empty">魚缸裡沒有魚。</p>
          <article v-for="m in myFish" :key="m.fish.id" class="q-item">
            <img v-if="m.species" :src="assetUrl(`fish/${m.species.file}`)" :alt="m.label" loading="lazy" />
            <strong>{{ m.label }}</strong>
            <small>{{ STAGE_LABELS[m.fish.stage] }}</small>
            <QButton color="mint" @click="sell(m.fish.id, m.label, m.price)">賣 🪙{{ m.price }}</QButton>
          </article>
          <p class="q-sub empty">不要的家具：在「佈置」的庫存裡點一件，就可以賣掉。</p>
        </template>
      </div>
    </div>
  </QPanel>
</template>

<style scoped>
.shop {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  height: min(68vh, 40rem);
}
.shop-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.purse {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.75rem 0.2rem 0.35rem;
  border: 2px solid var(--q-line);
  border-radius: 999px;
  background: var(--q-butter);
  font-weight: 700;
  font-size: 1.05rem;
}
.purse img {
  width: 1.5rem;
  height: 1.5rem;
}
.msg {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.go-tank {
  min-height: 2rem;
  padding: 0.15rem 0.8rem;
  font-size: 0.82rem;
}
.grid {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.15rem 0.2rem 0.4rem;
}
.grid img {
  width: 4.5rem;
  height: 4.5rem;
  object-fit: contain;
}
.sec {
  grid-column: 1 / -1;
  margin: 0.35rem 0 0;
  font-size: 0.92rem;
  color: var(--q-ink-soft);
}
.sec:first-child {
  margin-top: 0;
}
.q-item.wide {
  grid-column: 1 / -1;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: space-between;
  text-align: left;
  gap: 0.25rem 0.8rem;
  padding: 0.7rem 0.9rem;
}
.q-item.wide strong {
  flex-basis: 100%;
  font-size: 1rem;
}
.q-item.wide small {
  flex: 1 1 14rem;
}
.q-item.wide .q-btn {
  margin-top: 0;
}
.tag {
  margin-left: 0.4rem;
  padding: 0.05rem 0.5rem;
  border-radius: 999px;
  background: var(--q-peach);
  font-size: 0.72rem;
}
.empty {
  grid-column: 1 / -1;
  text-align: center;
}
</style>
