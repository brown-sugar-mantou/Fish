import { coinRateFor } from '../data/economy'
import { settleDirt } from '../sim/dirt'
import { createFish } from '../sim/fish'
import { settleOffline } from '../sim/offline'
import { graceAfterAbsence, retireOldFish } from './lifespan'
import { SAVE_VERSION, type SaveData, type SaveStore } from '../storage/types'

/** Two fish for each tank, so every room has something swimming from the first minute. */
const STARTER_SPECIES = [1, 2, 36, 41, 71, 72]

/** A new aquarium. The three starter fish are framework placeholders so the tank is not empty. */
export function createNewSave(now: number, playerName = '我的水族館'): SaveData {
  return {
    version: SAVE_VERSION,
    savedAt: now,
    openedAt: now,
    player: { name: playerName, coins: 100, avatar: null },
    inventory: { food_basic: 5 },
    decor: [],
    dirt: { freshwater: 0, coral: 0, deepsea: 0 },
    memorial: [],
    claimed: [],
    reputation: 0,
    orderDoneAt: {},
    market: false,
    tunnel: null,
    furniture: [],
    furnitureStock: { prop_tank_mini_desk: 1, boutique_planter: 2, deepsea_jelly_lamp: 1 },
    ground: {},
    tutorialStep: 1,
    fish: STARTER_SPECIES.map((speciesId, i) => ({ ...createFish(`f${i + 1}`, speciesId, 'adult'), shown: true })),
  }
}

/** Load the saved game and catch it up to now, or start a new one. A newer-version error is not swallowed. */
export async function loadOrCreate(store: SaveStore, now: number): Promise<SaveData> {
  const loaded = await store.load()
  if (!loaded) return createNewSave(now)
  const fish = graceAfterAbsence(loaded.fish, settleOffline(loaded.fish, loaded.savedAt, now, (f) => coinRateFor(f, loaded.dirt)))
  return retireOldFish({ ...loaded, savedAt: now, fish, dirt: settleDirt(loaded.dirt, now - loaded.savedAt) }, now)
}
