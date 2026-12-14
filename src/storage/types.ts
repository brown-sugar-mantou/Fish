import type { PlacedFurniture } from '../data/furniture'
import type { Ground } from '../scenes/shop3d/plaza'
import type { Zone } from '../data/types'
import type { FishState } from '../sim/fish'

/** 2: one pearl, three foods, no potion, no hearts (2026-12 simplification). Older saves start a new game. */
export const SAVE_VERSION = 2

/** What is left of a fish that lived its whole life: kept in the memorial book. */
export interface MemorialPearl {
  fishId: string
  speciesId: number
  diedAt: number
  /** How long it lived, in milliseconds. */
  livedMs: number
}

/** A decoration standing in a tank. x and y are fractions (0-1) of the tank; y is the bottom edge. */
export interface PlacedDecor {
  uid: string
  itemId: string
  zone: Zone
  x: number
  y: number
}

export interface SaveData {
  version: number
  savedAt: number
  openedAt: number
  /** avatar is a keeper id, or null until the player has created a character. */
  player: { name: string; coins: number; avatar: string | null; outfit?: string | null }
  fish: FishState[]
  /** Items owned but not placed (foods and decorations): item id to count. */
  inventory: Record<string, number>
  decor: PlacedDecor[]
  /** How dirty each tank is, 0 (clean) to 100. */
  dirt: Record<Zone, number>
  /** Fish that have lived their whole life, oldest first. */
  memorial: MemorialPearl[]
  /** Ids of the goals whose reward has been taken. */
  claimed: string[]
  /** Good word of the hall, earned from orders and goals; it sets the star rating. */
  reputation: number
  /** When each order was last handed in, by order id. */
  orderDoneAt: Record<string, number>
  /** The east market has been bought and its fences are down. */
  market: boolean
  /** The ocean tunnel has been bought and shows fish of this zone (null: not bought). */
  tunnel: Zone | null
  /** Furniture standing in the plaza and the hall. */
  furniture: PlacedFurniture[]
  /** Furniture bought but not placed: item id to count. */
  furnitureStock: Record<string, number>
  /** Plaza cells the player re-tiled: "x,z" of the cell to its ground (cells not listed keep their original tile). */
  ground: Record<string, Ground>
  /** Current gated onboarding tutorial step (1..7) or 'done' once completed (old saves without it are treated as 'done'). */
  tutorialStep?: number | 'done'
  /** True once default editable hall props have been migrated into save.furniture so they can be moved, rotated, or stowed. */
  worldMigrated?: boolean
  /** Coin-unlocked 3D staff assistant IDs. */
  staffUnlocked?: string[]
  /** Daily check-in state. */
  dailyCheckIn?: { lastDate: string; streak: number }
  /** Claimed achievement IDs. */
  achievementsClaimed?: string[]
  /** Coin-unlocked 3D character creator cosmetics. */
  unlockedCosmetics?: string[]
  /** Persistent 3D interactive machine outcomes (plush shelf, medallions, polaroid photo wall, machine coins). */
  interactiveResults?: InteractiveResultsSave
}

export type MedallionKind = 'whale' | 'jelly' | 'penguin' | 'turtle'

export interface InteractiveResultsSave {
  plushShelf: Array<{ slot: number; toyId: string }>
  medallions: Record<MedallionKind, boolean>
  photoWall: Array<{ slot: number; dataUrl: string; theme: string }>
  machineCoins: Record<string, number>
}

export type SaveErrorCode = 'corrupt' | 'old-version' | 'newer-version' | 'storage-unavailable' | 'invalid-code'

export class SaveError extends Error {
  constructor(message: string, readonly code: SaveErrorCode) {
    super(message)
    this.name = 'SaveError'
  }
}

export interface SaveStore {
  load(): Promise<SaveData | null>
  save(data: SaveData): Promise<void>
  clear(): Promise<void>
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}
