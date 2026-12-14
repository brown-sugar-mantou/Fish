import { SIM_CONFIG } from './config'

export const STAGES = ['egg', 'fry', 'juvenile', 'adult'] as const
export type Stage = (typeof STAGES)[number]

export interface FishState {
  id: string
  speciesId: number
  stage: Stage
  stageElapsedMs: number
  ageMs: number
  satiety: number
  intimacy: number
  /** Listless (沒精神) until this time, or null: set while the fish is starving, it earns nothing until then. */
  sickUntil: number | null
  /** Coins this fish has earned that the player has not collected yet (fractions kept). */
  coinPool: number
  /** Pearls this fish has made that the player has not collected yet (fractions kept). */
  pearlPool: number
  /** A temporary coin boost from special food, or null. */
  shine: { mult: number; until: number } | null
  /** On display in the 3D hall: earns a bonus. The rest of the fish live in the back tanks. */
  shown: boolean
}

const NEXT: Record<Exclude<Stage, 'adult'>, Stage> = { egg: 'fry', fry: 'juvenile', juvenile: 'adult' }

export function createFish(id: string, speciesId: number, stage: Stage = 'egg'): FishState {
  return { id, speciesId, stage, stageElapsedMs: 0, ageMs: 0, satiety: 100, intimacy: 0, sickUntil: null, coinPool: 0, pearlPool: 0, shine: null, shown: false }
}

/** Advance one fish. coinPerMs is how many coins an adult earns per millisecond (0 means none). */
export function tickFish(fish: FishState, elapsedMs: number, now: number, baseCoinPerMs = 0): FishState {
  const elapsed = Math.max(0, elapsedMs)
  if (elapsed === 0) return { ...fish }
  const coinPerMs = fish.shine && now < fish.shine.until ? baseCoinPerMs * fish.shine.mult : baseCoinPerMs

  let stage = fish.stage
  let stageElapsed = fish.stageElapsedMs
  let left = elapsed
  let eggMs = 0
  while (stage !== 'adult') {
    const need = SIM_CONFIG.stageMs[stage] - stageElapsed
    if (left < need) {
      stageElapsed += left
      if (stage === 'egg') eggMs += left
      break
    }
    left -= need
    if (stage === 'egg') eggMs += need
    stage = NEXT[stage]
    stageElapsed = 0
  }
  if (stage === 'adult') stageElapsed = 0

  const hungerMs = elapsed - eggMs
  const drained = fish.satiety - SIM_CONFIG.satietyDecayPerMs * hungerMs
  const satiety = Math.max(0, Math.round(drained * 1e6) / 1e6)
  // Coins: only adult time counts, and only while the fish still had food.
  const fedEnd = eggMs + (fish.satiety > 0 ? fish.satiety / SIM_CONFIG.satietyDecayPerMs : 0)
  const paidMs = stage === 'adult' ? Math.max(0, Math.min(elapsed, fedEnd) - (elapsed - left)) : 0
  const cap = coinPerMs * SIM_CONFIG.coinPoolCapMs
  const grown = Math.min(cap, fish.coinPool + paidMs * coinPerMs)
  const coinPool = Math.round(Math.max(fish.coinPool, grown) * 1e6) / 1e6
  const pearlPool =
    baseCoinPerMs > 0
      ? Math.round(Math.max(fish.pearlPool, Math.min(SIM_CONFIG.pearlPoolCap, fish.pearlPool + paidMs / SIM_CONFIG.pearlEveryMs)) * 1e6) / 1e6
      : fish.pearlPool
  // A starving fish is listless and its timer restarts; a fed one perks up once the timer runs out.
  let sickUntil = fish.sickUntil
  if (satiety === 0) sickUntil = now + SIM_CONFIG.sickRecoverMs
  else if (sickUntil !== null && now >= sickUntil) sickUntil = null

  return { ...fish, stage, stageElapsedMs: stageElapsed, ageMs: fish.ageMs + elapsed, satiety, sickUntil, coinPool, pearlPool }
}

/** Push a young fish forward by this much growth time, without touching hunger or age. */
export function growBy(fish: FishState, ms: number): FishState {
  let stage = fish.stage
  let elapsed = fish.stageElapsedMs + Math.max(0, ms)
  while (stage !== 'adult') {
    const need = SIM_CONFIG.stageMs[stage]
    if (elapsed < need) break
    elapsed -= need
    stage = NEXT[stage]
  }
  return stage === fish.stage && elapsed === fish.stageElapsedMs ? fish : { ...fish, stage, stageElapsedMs: stage === 'adult' ? 0 : elapsed }
}

export function feed(fish: FishState, amount = 40): FishState {
  return { ...fish, satiety: Math.min(100, fish.satiety + amount) }
}

export function stageProgress(fish: FishState): number {
  if (fish.stage === 'adult') return 1
  return fish.stageElapsedMs / SIM_CONFIG.stageMs[fish.stage]
}

export type FishStatus = 'ok' | 'warning' | 'sick'

/** How the fish is doing: sick = listless (no coins, slow), warning (getting hungry) or ok. */
export function fishStatus(fish: FishState): FishStatus {
  if (fish.sickUntil !== null) return 'sick'
  return fish.satiety < SIM_CONFIG.warnSatiety ? 'warning' : 'ok'
}

/** How many fish need the player's attention (hungry or listless). */
export function careCount(fish: readonly FishState[]): number {
  return fish.filter((f) => fishStatus(f) !== 'ok').length
}
