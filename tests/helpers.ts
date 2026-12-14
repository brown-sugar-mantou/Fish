import { createFish } from '../src/sim/fish'
import { SAVE_VERSION, type SaveData, type StorageLike } from '../src/storage/types'

export const NOW = 1_800_000_000_000

export function sampleSave(): SaveData {
  return {
    version: SAVE_VERSION,
    savedAt: NOW,
    openedAt: NOW - 1_000_000,
    player: { name: '小魚館', coins: 120, avatar: 'keeper_01' },
    inventory: { food_basic: 2 },
    decor: [],
    dirt: { freshwater: 0, coral: 0, deepsea: 0 },
    fish: [createFish('f1', 1, 'adult'), createFish('f2', 2)],
    memorial: [],
    claimed: [],
    reputation: 0,
    orderDoneAt: {},
    market: false,
    tunnel: null,
    furniture: [],
    furnitureStock: {},
    ground: {},
  }
}

export class MemStorage implements StorageLike {
  data = new Map<string, string>()
  getItem(k: string) { return this.data.get(k) ?? null }
  setItem(k: string, v: string) { this.data.set(k, v) }
  removeItem(k: string) { this.data.delete(k) }
}
