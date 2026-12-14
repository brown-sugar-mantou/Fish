import { PEARL } from '../data/items'
import { SPECIES } from '../data/species'
import type { Zone } from '../data/types'
import { careCount } from '../sim/fish'
import type { SaveData } from '../storage/types'
import { EconomyError } from './economy'

const HOUR = 3_600_000

/** Reputation needed for 1, 2, 3, 4 and 5 stars. */
export const STAR_AT = [0, 20, 60, 130, 250] as const

export function starsFor(reputation: number): number {
  return STAR_AT.filter((at) => reputation >= at).length
}

/** How far along the current star is. At five stars there is nothing left to climb (need 0). */
export function starProgress(reputation: number): { stars: number; have: number; need: number } {
  const stars = starsFor(reputation)
  if (stars >= STAR_AT.length) return { stars, have: 0, need: 0 }
  return { stars, have: reputation - STAR_AT[stars - 1], need: STAR_AT[stars] - STAR_AT[stars - 1] }
}

/** A request from the outside: do something in the hall, get coins and good word. It can be asked again after a while. */
export interface Order {
  id: string
  zh: string
  /** What the customer wants, in a sentence. */
  story: string
  minStars: number
  need: number
  coins: number
  rep: number
  cooldownMs: number
  measure(save: SaveData): number
  /** What the shop takes when the order is handed over (the restock order takes pearls). */
  take?(save: SaveData): SaveData
}

const zoneOf = new Map(SPECIES.map((s) => [s.id, s.zone]))
const onDisplay = (save: SaveData, zone: Zone) => save.fish.filter((f) => f.shown && zoneOf.get(f.speciesId) === zone)
const kinds = (fish: SaveData['fish']) => new Set(fish.map((f) => f.speciesId)).size
const pearlCount = (save: SaveData) => save.inventory[PEARL.id] ?? 0

function takePearls(save: SaveData, n: number): SaveData {
  const inventory = { ...save.inventory }
  const left = (inventory[PEARL.id] ?? 0) - n
  if (left > 0) inventory[PEARL.id] = left
  else delete inventory[PEARL.id]
  return { ...save, inventory }
}

export const ORDERS: readonly Order[] = [
  { id: 'school_trip', zh: '國小海洋校外教學', story: '珊瑚展廳展出 3 種不同的魚，讓小朋友認識珊瑚礁', minStars: 1, need: 3, coins: 120, rep: 10, cooldownMs: 2 * HOUR, measure: (s) => kinds(onDisplay(s, 'coral')) },
  { id: 'pearl_restock', zh: '商店補貨：珍珠周邊', story: '商店想做珍珠小物，需要 3 顆珍珠', minStars: 1, need: 3, coins: 120, rep: 8, cooldownMs: 3 * HOUR, measure: pearlCount, take: (s) => takePearls(s, 3) },
  { id: 'care_check', zh: '衛生局巡檢', story: '館裡至少 8 條魚，而且每一條都吃得飽、有精神', minStars: 1, need: 8, coins: 100, rep: 8, cooldownMs: 2 * HOUR, measure: (s) => (careCount(s.fish) === 0 ? s.fish.length : 0) },
  { id: 'forest_class', zh: '森林生態班', story: '淡水展廳展出 5 種不同的魚', minStars: 2, need: 5, coins: 150, rep: 12, cooldownMs: 2 * HOUR, measure: (s) => kinds(onDisplay(s, 'freshwater')) },
  { id: 'blue_jelly', zh: '夜間水母藍光秀', story: '深海展廳的三個水母管都要有魚', minStars: 2, need: 3, coins: 160, rep: 15, cooldownMs: 2 * HOUR, measure: (s) => onDisplay(s, 'deepsea').length },
  { id: 'grand_tour', zh: '貴賓全館導覽', story: '全館一共展出 12 條魚，讓貴賓逛得過癮', minStars: 3, need: 12, coins: 300, rep: 25, cooldownMs: 3 * HOUR, measure: (s) => s.fish.filter((f) => f.shown).length },
]

export interface OrderStatus {
  have: number
  need: number
  /** The work asked for is in place (it may still be locked or cooling). */
  done: boolean
  /** The star rating is not high enough yet. */
  locked: boolean
  cooling: boolean
  /** When it can be taken again (only while cooling). */
  readyAt: number
}

export function orderStatus(save: SaveData, order: Order, now: number): OrderStatus {
  const have = Math.min(order.need, Math.max(0, Math.floor(order.measure(save))))
  const last = save.orderDoneAt[order.id]
  const readyAt = last === undefined ? 0 : last + order.cooldownMs
  return {
    have,
    need: order.need,
    done: have >= order.need,
    locked: starsFor(save.reputation) < order.minStars,
    cooling: now < readyAt,
    readyAt,
  }
}

/** Hand in an order: coins and reputation, and it cools down before it comes again. */
export function claimOrder(save: SaveData, orderId: string, now: number): SaveData {
  const order = ORDERS.find((o) => o.id === orderId)
  if (!order) throw new EconomyError('not-found')
  const status = orderStatus(save, order, now)
  if (status.locked) throw new EconomyError('locked')
  if (status.cooling) throw new EconomyError('cooling')
  if (!status.done) throw new EconomyError('not-done')
  const taken = order.take ? order.take(save) : save
  return {
    ...taken,
    player: { ...taken.player, coins: taken.player.coins + order.coins },
    reputation: taken.reputation + order.rep,
    orderDoneAt: { ...taken.orderDoneAt, [order.id]: now },
  }
}
