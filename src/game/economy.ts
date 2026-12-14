import { fishPrice, sellPrice } from '../data/economy'
import { PEARL, AUTO_COLLECTOR_ID, AUTO_FEEDER_ID, AUTO_FEED_BELOW, AUTO_SCRAPER_ID, AUTO_SCRAPE_CAP, FOODS, getItem, isDecor, isFood, isGadget, MAX_DECOR_PER_ZONE } from '../data/items'
import { SPECIES } from '../data/species'
import type { Zone } from '../data/types'
import { displayCap } from './tanks'
import { createFish, feed, growBy } from '../sim/fish'
import type { SaveData } from '../storage/types'

export type EconomyErrorCode = 'poor' | 'not-for-sale' | 'no-stock' | 'not-found' | 'full' | 'full-stomach' | 'few-pearls' | 'owned' | 'not-done' | 'claimed' | 'display-full' | 'too-young' | 'locked' | 'cooling' | 'market-open' | 'need-stars' | 'furniture-limit' | 'blocked' | 'bad-mount' | 'cap-in-use' | 'tank-limit' | 'bad-zone'

export class EconomyError extends Error {
  constructor(readonly code: EconomyErrorCode) {
    super(code)
    this.name = 'EconomyError'
  }
}

const UNKNOWN_SPECIES_SELL_PRICE = 20

function withCoins(save: SaveData, coins: number): SaveData {
  return { ...save, player: { ...save.player, coins } }
}

function withInventory(save: SaveData, id: string, delta: number): SaveData {
  const inventory = { ...save.inventory }
  const next = (inventory[id] ?? 0) + delta
  if (next > 0) inventory[id] = next
  else delete inventory[id]
  return { ...save, inventory }
}

function mapFish(save: SaveData, fishId: string, change: (f: SaveData['fish'][number]) => SaveData['fish'][number]) {
  if (!save.fish.some((f) => f.id === fishId)) throw new EconomyError('not-found')
  return { ...save, fish: save.fish.map((f) => (f.id === fishId ? change(f) : f)) }
}

/** Buy a ready-grown fish. */
export function buyFish(save: SaveData, speciesId: number, newFishId: string): SaveData {
  const species = SPECIES.find((s) => s.id === speciesId)
  if (!species) throw new EconomyError('not-found')
  const price = fishPrice(species)
  if (price === null) throw new EconomyError('not-for-sale')
  if (save.player.coins < price) throw new EconomyError('poor')
  const bought = withCoins(save, save.player.coins - price)
  const room = shownCount(save, species.zone) < displayCap(save, species.zone)
  return { ...bought, fish: [...bought.fish, { ...createFish(newFishId, speciesId, 'adult'), shown: room }] }
}

/** How many fish of this tank are on display in the hall. */
export function shownCount(save: SaveData, zone: Zone): number {
  return save.fish.filter((f) => f.shown && SPECIES.find((s) => s.id === f.speciesId)?.zone === zone).length
}

/** Net a fish onto display in the hall, or back to the tank. Each tank shows only so many. */
export function setDisplayed(save: SaveData, fishId: string, shown: boolean): SaveData {
  const fish = save.fish.find((f) => f.id === fishId)
  if (!fish) throw new EconomyError('not-found')
  if (fish.shown === shown) return save
  if (shown) {
    if (fish.stage === 'egg') throw new EconomyError('too-young')
    const zone = SPECIES.find((s) => s.id === fish.speciesId)?.zone
    if (zone && shownCount(save, zone) >= displayCap(save, zone)) throw new EconomyError('display-full')
  }
  return mapFish(save, fishId, (f) => ({ ...f, shown }))
}

export function sellFish(save: SaveData, fishId: string): SaveData {
  const fish = save.fish.find((f) => f.id === fishId)
  if (!fish) throw new EconomyError('not-found')
  const species = SPECIES.find((s) => s.id === fish.speciesId)
  const gain = species ? sellPrice(species) : UNKNOWN_SPECIES_SELL_PRICE
  return { ...withCoins(save, save.player.coins + gain), fish: save.fish.filter((f) => f.id !== fishId) }
}

export function buyItem(save: SaveData, itemId: string): SaveData {
  const item = getItem(itemId)
  if (!item) throw new EconomyError('not-found')
  if (isGadget(item) && (save.inventory[itemId] ?? 0) >= 1) throw new EconomyError('owned')
  if (isFood(item) && item.pearlPrice) {
    if ((save.inventory[PEARL.id] ?? 0) < item.pearlPrice) throw new EconomyError('few-pearls')
    return withInventory(withInventory(save, PEARL.id, -item.pearlPrice), itemId, 1)
  }
  if (save.player.coins < item.price) throw new EconomyError('poor')
  return withInventory(withCoins(save, save.player.coins - item.price), itemId, 1)
}

export function feedFish(save: SaveData, fishId: string, foodId: string, now: number = Date.now()): SaveData {
  const food = getItem(foodId)
  if (!food || !isFood(food)) throw new EconomyError('not-found')
  const target = save.fish.find((f) => f.id === fishId)
  if (!target) throw new EconomyError('not-found')
  if ((save.inventory[foodId] ?? 0) < 1) throw new EconomyError('no-stock')
  const effect = food.effect
  if (target.satiety >= 95) throw new EconomyError('full-stomach')
  const fed = mapFish(save, fishId, (f) => {
    let out = { ...feed(f, food.satiety), intimacy: f.intimacy + 1 }
    if (effect?.kind === 'grow') out = growBy(out, effect.ms)
    else if (effect?.kind === 'shine') out = { ...out, shine: { mult: Math.max(effect.mult, f.shine && now < f.shine.until ? f.shine.mult : 0), until: now + effect.ms } }
    return out
  })
  return withInventory(fed, foodId, -1)
}

/**
 * What the auto feeder does: every hatched fish that is getting hungry eats one serving of the cheapest food in stock.
 * Returns the very same save when the player has no feeder or nothing needed feeding.
 */
export function autoFeed(save: SaveData): SaveData {
  if ((save.inventory[AUTO_FEEDER_ID] ?? 0) < 1) return save
  const foods = FOODS.filter((f) => f.auto).sort((a, b) => a.price - b.price)
  let out = save
  for (const fish of save.fish) {
    if (fish.stage === 'egg' || fish.satiety >= AUTO_FEED_BELOW) continue
    const food = foods.find((f) => (out.inventory[f.id] ?? 0) > 0)
    if (!food) break
    out = feedFish(out, fish.id, food.id)
  }
  return out
}

/** Take the whole pearls out of these fish and into the inventory. */
function gatherPearls(save: SaveData, only?: string): SaveData {
  let out = save
  const fish = save.fish.map((f) => {
    if (only !== undefined && f.id !== only) return f
    const whole = Math.floor(f.pearlPool)
    if (whole < 1) return f
    out = withInventory(out, PEARL.id, whole)
    return { ...f, pearlPool: Math.round((f.pearlPool - whole) * 1e6) / 1e6 }
  })
  return out === save && fish.every((f, i) => f === save.fish[i]) ? save : { ...out, fish }
}

/** Sell one pearl from the inventory. */
export function sellPearl(save: SaveData): SaveData {
  if ((save.inventory[PEARL.id] ?? 0) < 1) throw new EconomyError('no-stock')
  return withInventory(withCoins(save, save.player.coins + PEARL.price), PEARL.id, -1)
}

/** What the auto collector does: all whole coins the fish have earned go into the purse. */
export function autoCollect(save: SaveData): SaveData {
  if ((save.inventory[AUTO_COLLECTOR_ID] ?? 0) < 1) return save
  const pearled = gatherPearls(save)
  const gained = pearled.fish.reduce((sum, f) => sum + Math.floor(f.coinPool), 0)
  if (gained === 0) return pearled
  const fish = pearled.fish.map((f) => ({ ...f, coinPool: Math.round((f.coinPool - Math.floor(f.coinPool)) * 1e6) / 1e6 }))
  return withCoins({ ...pearled, fish }, pearled.player.coins + gained)
}

/** What the auto scraper does: no tank gets dirtier than the cap. */
export function autoScrape(save: SaveData): SaveData {
  if ((save.inventory[AUTO_SCRAPER_ID] ?? 0) < 1) return save
  if (Object.values(save.dirt).every((d) => d <= AUTO_SCRAPE_CAP)) return save
  const dirt = Object.fromEntries(Object.entries(save.dirt).map(([z, d]) => [z, Math.min(d, AUTO_SCRAPE_CAP)])) as SaveData['dirt']
  return { ...save, dirt }
}

/** Move the whole coins a fish has earned into the purse; the fraction stays in its pool. */
export function collectCoins(save: SaveData, fishId: string): SaveData {
  const fish = save.fish.find((f) => f.id === fishId)
  if (!fish) throw new EconomyError('not-found')
  const gained = Math.floor(fish.coinPool)
  const out = mapFish(save, fishId, (f) => ({
    ...f,
    coinPool: Math.round((f.coinPool - gained) * 1e6) / 1e6,
    intimacy: f.intimacy + 1,
  }))
  return gatherPearls(withCoins(out, save.player.coins + gained), fishId)
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export function placeDecor(save: SaveData, itemId: string, zone: Zone, x: number, y: number, uid: string): SaveData {
  const item = getItem(itemId)
  if (!item || !isDecor(item) || item.zone !== zone) throw new EconomyError('not-found')
  if ((save.inventory[itemId] ?? 0) < 1) throw new EconomyError('no-stock')
  if (save.decor.filter((d) => d.zone === zone).length >= MAX_DECOR_PER_ZONE) throw new EconomyError('full')
  const placed = { uid, itemId, zone, x: clamp01(x), y: clamp01(y) }
  return withInventory({ ...save, decor: [...save.decor, placed] }, itemId, -1)
}

export function removeDecor(save: SaveData, uid: string): SaveData {
  const target = save.decor.find((d) => d.uid === uid)
  if (!target) throw new EconomyError('not-found')
  return withInventory({ ...save, decor: save.decor.filter((d) => d.uid !== uid) }, target.itemId, 1)
}

export function scrapeTank(save: SaveData, zone: Zone, amount: number): SaveData {
  const next = Math.max(0, Math.round((save.dirt[zone] - Math.max(0, amount)) * 1e6) / 1e6)
  return { ...save, dirt: { ...save.dirt, [zone]: next } }
}
