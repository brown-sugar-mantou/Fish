<script setup lang="ts">
import { computed, ref } from 'vue'
import { assetUrl } from '../data/assets'
import { MARKET_UNLOCK, fishPrice, sellPrice } from '../data/economy'
import { DECOR, FOODS, GADGETS, MEDICINES, PEARLS, RECIPES, foodAbout, getItem } from '../data/items'
import { SPECIES } from '../data/species'
import { TUNNEL, furnitureById } from '../data/furniture'
import { ZONES, type Species, type Zone } from '../data/types'
import type { Game } from '../game/game'
import { buyFish, buyItem, craft, sellFish, sellPearl } from '../game/economy'
import { buyFurniture, charmOf } from '../game/furniture'
import { buyTunnel, unlockMarket } from '../game/market'
import { starsFor } from '../game/orders'
import { describeEconomyError, newFishId } from '../game/shopActions'
import { ZONE_LABELS } from '../scenes/tank2d/layout'
import type { SaveData } from '../storage/types'
import FurnitureSheet from './FurnitureSheet.vue'

const props = defineProps<{ game: Game }>()
const emit = defineEmits<{ close: []; changed: []; build: [itemId: string]; visitTank: [zone: Zone] }>()

type Tab = 'fish' | 'food' | 'recipe' | 'decor' | 'furniture' | 'expand' | 'sell'
type Group = 'aquarium' | 'building' | 'trade'
const GROUPS: Array<{ id: Group; label: string; tabs: Array<[Tab, string]> }> = [
  { id: 'aquarium', label: '水族進貨', tabs: [['fish', '魚'], ['food', '補給'], ['decor', '裝飾']] },
  { id: 'building', label: '場館建設', tabs: [['furniture', '家具'], ['expand', '擴建']] },
  { id: 'trade', label: '加工收購', tabs: [['recipe', '秘方'], ['sell', '賣出']] },
]
const STAGE_LABELS = { egg: '魚卵', fry: '幼魚', juvenile: '成長期', adult: '成魚' } as const

const group = ref<Group>('aquarium')
const tab = ref<Tab>('fish')
const groupTabs = computed(() => GROUPS.find((g) => g.id === group.value)?.tabs ?? GROUPS[0].tabs)
function pickGroup(g: Group): void {
  group.value = g
  const first = GROUPS.find((x) => x.id === g)?.tabs[0]?.[0]
  if (first) tab.value = first
}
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

const bg = {
  '--shop-land': `url(${assetUrl('shop_bg_landscape.webp')})`,
  '--shop-port': `url(${assetUrl('shop_bg_portrait.webp')})`,
}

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
const sellable = FOODS.filter((f) => f.forSale !== false)
const nameOf = (id: string) => getItem(id)?.zh ?? PEARLS.find((p) => p.id === id)?.zh ?? id
const make = (id: string, zh: string) => run((save) => craft(save, id), `合成了 ${zh}`)
const sellOnePearl = (id: string, zh: string, price: number) => run((save) => sellPearl(save, id), `賣出 ${zh}，得到 ${price} 幣`)
const sell = (id: string, zh: string, price: number) => run((save) => sellFish(save, id), `賣出 ${zh}，得到 ${price} 幣`)
</script>

<template>
  <section class="shop" role="dialog" aria-label="進貨商店" :style="bg">
    <div class="panel">
      <header class="top">
        <div class="sign" :style="{ backgroundImage: `url(${assetUrl('shop_sign.webp')})` }"><span>進貨商店</span></div>
        <span class="purse" aria-label="金幣"><img :src="assetUrl('icon_coin.webp')" alt="" /> {{ coins }}</span>
        <button type="button" class="close" @click="emit('close')">關閉</button>
      </header>
      <nav class="tabs" aria-label="商店分類">
        <button v-for="g in GROUPS" :key="g.id" type="button" :class="{ on: group === g.id }" :aria-pressed="group === g.id" @click="pickGroup(g.id)">{{ g.label }}</button>
      </nav>
      <nav class="tabs sub" aria-label="細項分類">
        <button v-for="[id, label] in groupTabs" :key="id" type="button" :class="{ on: tab === id }" :aria-pressed="tab === id" @click="tab = id">{{ label }}</button>
      </nav>
      <nav v-if="tab === 'fish' || tab === 'decor' || (tab === 'expand' && !tunnel)" class="tabs sub">
        <button v-for="z in ZONES" :key="z" type="button" :class="{ on: zone === z }" :aria-pressed="zone === z" @click="zone = z">{{ ZONE_LABELS[z] }}</button>
      </nav>
      <p class="msg" role="status">
        <span>{{ message }}</span>
        <button v-if="message && (tab === 'fish' || tab === 'food' || tab === 'decor')" type="button" class="go-tank" @click="emit('visitTank', zone)">
          🐠 前往{{ ZONE_LABELS[zone] }}使用
        </button>
      </p>
      <div class="grid">
        <template v-if="tab === 'fish'">
          <article v-for="s in forSale" :key="s.id" class="card">
            <img :src="assetUrl(`fish/${s.file}`)" :alt="s.zh" loading="lazy" />
            <strong>{{ s.zh }}</strong>
            <button type="button" @click="buySpecies(s)">{{ fishPrice(s) }} 幣</button>
          </article>
        </template>
        <template v-else-if="tab === 'food'">
          <article v-for="g in GADGETS" :key="g.id" class="card">
            <img :src="assetUrl(g.icon)" :alt="g.zh" />
            <strong>{{ g.zh }}</strong>
            <small>{{ g.about }}</small>
            <button type="button" :disabled="owned(g.id) > 0" @click="buyThing(g.id, g.zh)">{{ owned(g.id) > 0 ? '已擁有' : `${g.price} 幣` }}</button>
          </article>
          <article v-for="m in MEDICINES" :key="m.id" class="card">
            <img :src="assetUrl(m.icon)" :alt="m.zh" />
            <strong>{{ m.zh }}</strong>
            <small>持有 {{ owned(m.id) }}</small>
            <button type="button" @click="buyThing(m.id, m.zh)">{{ m.price }} 幣</button>
          </article>
          <article v-for="f in sellable" :key="f.id" class="card">
            <img :src="assetUrl(f.icon)" :alt="f.zh" />
            <strong>{{ f.zh }}</strong>
            <small>{{ foodAbout(f) }}（持有 {{ owned(f.id) }}）</small>
            <button type="button" @click="buyThing(f.id, f.zh)">{{ f.price }} 幣</button>
          </article>
        </template>
        <template v-else-if="tab === 'recipe'">
          <article v-for="r in RECIPES" :key="r.id" class="card">
            <img :src="assetUrl(FOODS.find((f) => f.id === r.makes)?.icon ?? 'icon_food_star.webp')" :alt="r.zh" />
            <strong>{{ r.zh }}</strong>
            <small>{{ r.about }}</small>
            <small>
              材料：<template v-for="(n, id) in r.needs" :key="id">{{ nameOf(String(id)) }} {{ owned(String(id)) }}/{{ n }}　</template>
              成品持有 {{ owned(r.makes) }}
            </small>
            <button type="button" :disabled="Object.entries(r.needs).some(([id, n]) => owned(id) < n)" @click="make(r.id, r.zh)">合成</button>
          </article>
          <p class="empty">材料：亮鱗粉、果凍球在「補給」買，珍珠由成魚產出（點魚收幣時一起收）。</p>
        </template>
        <template v-else-if="tab === 'decor'">
          <article v-for="d in decorHere" :key="d.id" class="card">
            <img :src="assetUrl(d.file)" :alt="d.zh" loading="lazy" />
            <strong>{{ d.zh }}</strong>
            <small>持有 {{ owned(d.id) }}</small>
            <button type="button" @click="buyThing(d.id, d.zh)">{{ d.price }} 幣</button>
          </article>
        </template>
        <FurnitureSheet v-else-if="tab === 'furniture'" :stock="stock" :charm="charm" :placed="placedCount" @buy="buyFurn" @build="emit('build', $event)" />
        <template v-else-if="tab === 'expand'">
          <article class="card wide">
            <strong>🏖️ 海洋市集</strong>
            <small>拆掉東邊的施工圍欄，開放海岸步道，擺上攤位和長椅，客人會更愛逛。</small>
            <small>需要口碑 ★{{ MARKET_UNLOCK.stars }}（現在 ★{{ stars }}）</small>
            <button type="button" :disabled="marketOpen" @click="openMarket">{{ marketOpen ? '已開張' : `${MARKET_UNLOCK.price} 幣` }}</button>
          </article>
          <article class="card wide">
            <strong>🐠 海底隧道</strong>
            <small>西邊的海底隧道開張後，可以多展出 {{ TUNNEL.capacity }} 條魚。上面先選好要展出哪一區的魚，只能買一次。</small>
            <small v-if="tunnel">已開張，展出{{ ZONE_LABELS[tunnel] }}的魚</small>
            <small v-else>需要口碑 ★{{ TUNNEL.stars }}（現在 ★{{ stars }}），展出{{ ZONE_LABELS[zone] }}的魚</small>
            <button type="button" :disabled="!!tunnel" @click="openTunnel">{{ tunnel ? '已開張' : `${TUNNEL.price} 幣` }}</button>
          </article>
        </template>
        <template v-else>
          <article v-for="p in PEARLS" :key="p.id" class="card">
            <img :src="assetUrl(p.icon)" :alt="p.zh" loading="lazy" />
            <strong>{{ p.zh }}</strong>
            <small>持有 {{ owned(p.id) }}</small>
            <button type="button" :disabled="owned(p.id) < 1" @click="sellOnePearl(p.id, p.zh, p.price)">賣 {{ p.price }} 幣</button>
          </article>
          <p v-if="!myFish.length" class="empty">魚缸裡沒有魚。</p>
          <article v-for="m in myFish" :key="m.fish.id" class="card">
            <img v-if="m.species" :src="assetUrl(`fish/${m.species.file}`)" :alt="m.label" loading="lazy" />
            <strong>{{ m.label }}</strong>
            <small>{{ STAGE_LABELS[m.fish.stage] }}</small>
            <button type="button" @click="sell(m.fish.id, m.label, m.price)">賣 {{ m.price }} 幣</button>
          </article>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.shop {
  position: fixed;
  inset: 0;
  /* Above the HUD (20) and bottom dock (12), below the tutorial banner (35). */
  z-index: 32;
  display: flex;
  align-items: stretch;
  justify-content: center;
  background: var(--shop-land) center / cover, var(--water);
}
@media (orientation: portrait) {
  .shop {
    background: var(--shop-port) center / cover, var(--water);
  }
}
.panel {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  width: min(100%, 44rem);
  padding: 0.6rem;
  box-sizing: border-box;
  background: rgba(246, 251, 253, 0.88);
  backdrop-filter: blur(2px);
}
.top {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.sign {
  width: 7rem;
  height: 4.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: center / contain no-repeat;
  color: #5a3a1a;
  font-weight: bold;
  font-size: 0.85rem;
}
.purse {
  margin-right: auto;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 1.1rem;
}
.purse img {
  width: 1.6rem;
  height: 1.6rem;
}
button {
  border: 1px solid var(--water-deep);
  background: var(--paper);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.3rem 0.8rem;
  font: inherit;
  cursor: pointer;
}
.tabs {
  display: flex;
  gap: 0.4rem;
}
.tabs button {
  flex: 1;
}
.tabs button.on {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.tabs.sub button.on {
  background: var(--water-deep);
  border-color: var(--water-deep);
}
.msg {
  margin: 0;
  min-height: 1.3em;
  font-size: 0.9rem;
}
.grid {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
  gap: 0.5rem;
  align-content: start;
}
.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.4rem;
  background: var(--paper);
  border: 1px solid var(--water-deep);
  border-radius: 12px;
  font-size: 0.85rem;
  text-align: center;
}
.card.wide {
  grid-column: 1 / -1;
  padding: 0.7rem;
}
.card.wide strong {
  font-size: 1.05rem;
}
.card img {
  width: 4.5rem;
  height: 4.5rem;
  object-fit: contain;
}
.card small {
  opacity: 0.7;
}
.empty {
  grid-column: 1 / -1;
  text-align: center;
}
</style>
