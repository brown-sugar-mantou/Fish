import { AUTO_COLLECTOR_ID, AUTO_FEEDER_ID, AUTO_SCRAPER_ID } from '../data/items'
import { ZONES } from '../data/types'
import type { SaveData } from '../storage/types'
import { EconomyError } from './economy'

/** Good word each finished goal adds to the hall. */
export const GOAL_REP = 5

/** One thing to aim for. The state of the save says how far along it is, so nothing extra is stored but the claim. */
export interface Goal {
  id: string
  /** What to do, as a short sentence. */
  text: string
  /** Where to go to do it. */
  hint: string
  reward: number
  need: number
  /** How far along the save is, any number (it is capped at need when shown). */
  measure(save: SaveData): number
}

const owns = (id: string) => (s: SaveData) => (s.inventory[id] ?? 0) >= 1 ? 1 : 0

/** Every species the player has kept, now or before (what the 圖鑑 shows as found). */
export const seenSpecies = (s: SaveData): Set<number> =>
  new Set([...s.fish.map((f) => f.speciesId), ...s.memorial.map((m) => m.speciesId)])

const speciesSeen = (s: SaveData) => seenSpecies(s).size

/** In the order a new player should meet them: cheap and near first, long-term last. */
export const GOALS: readonly Goal[] = [
  { id: 'decor_1', text: '替魚缸擺一件裝飾', hint: '商店「魚缸用品」買裝飾，再用 2D 魚缸的「更多 → 裝飾」放進去', reward: 20, need: 1, measure: (s) => s.decor.length },
  { id: 'fish_8', text: '館裡養到 8 條魚', hint: '商店可以買成魚，金幣從魚身上收', reward: 30, need: 8, measure: (s) => s.fish.length },
  { id: 'decor_each', text: '三個展間都擺上裝飾', hint: '淡水、珊瑚、深海各放一件', reward: 50, need: ZONES.length, measure: (s) => new Set(s.decor.map((d) => d.zone)).size },
  { id: 'scraper', text: '買下自動擦缸機', hint: '商店的「魚缸用品」分頁，300 幣', reward: 40, need: 1, measure: owns(AUTO_SCRAPER_ID) },
  { id: 'species_8', text: '收集 8 種不同的魚', hint: '每個展間都有不同的魚可以買', reward: 60, need: 8, measure: speciesSeen },
  { id: 'feeder', text: '買下自動餵食器', hint: '商店的「魚缸用品」分頁，記得庫存留飼料', reward: 40, need: 1, measure: owns(AUTO_FEEDER_ID) },
  { id: 'collector', text: '買下自動收幣機', hint: '商店的「魚缸用品」分頁，400 幣', reward: 60, need: 1, measure: owns(AUTO_COLLECTOR_ID) },
  { id: 'fish_15', text: '館裡養到 15 條魚', hint: '深海缸的魚最賺錢', reward: 100, need: 15, measure: (s) => s.fish.length },
  { id: 'species_12', text: '收集 12 種不同的魚', hint: '看看圖鑑，還有沒養過的', reward: 120, need: 12, measure: speciesSeen },
  { id: 'pearl_1', text: '陪一條魚走完一生', hint: '魚活滿 45 天會變成紀念珍珠，放進紀念冊', reward: 80, need: 1, measure: (s) => s.memorial.length },
]

export interface GoalProgress {
  have: number
  need: number
  done: boolean
}

export function goalProgress(save: SaveData, goal: Goal): GoalProgress {
  const have = Math.min(goal.need, Math.max(0, Math.floor(goal.measure(save))))
  return { have, need: goal.need, done: have >= goal.need }
}

/** The goal to show now: the first one not yet claimed, with how far along it is. Null when everything is claimed. */
export function currentGoal(save: SaveData): { goal: Goal; progress: GoalProgress } | null {
  const goal = GOALS.find((g) => !save.claimed.includes(g.id))
  return goal ? { goal, progress: goalProgress(save, goal) } : null
}

/** Take the reward of a finished goal. Each goal pays once, even if it stops being true later. */
export function claimGoal(save: SaveData, goalId: string): SaveData {
  const goal = GOALS.find((g) => g.id === goalId)
  if (!goal) throw new EconomyError('not-found')
  if (save.claimed.includes(goalId)) throw new EconomyError('claimed')
  if (!goalProgress(save, goal).done) throw new EconomyError('not-done')
  return {
    ...save,
    player: { ...save.player, coins: save.player.coins + goal.reward },
    claimed: [...save.claimed, goalId],
    reputation: save.reputation + GOAL_REP,
  }
}
