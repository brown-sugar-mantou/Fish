import type { Point2, Rect } from './layout'

/** Kinds of ground tile a 6 m plaza cell can have. */
export type Ground = 'lobby' | 'compass' | 'wave' | 'waterfront' | 'grass' | 'wood' | 'plaza' | 'whale' | 'pool' | 'path'

/** The model file of each ground tile (all 6 x 6 m, centred, top at y = 0). */
export const GROUND_FILES: Record<Ground, string> = {
  lobby: 'kit_floor_lobby.glb',
  compass: 'plaza_tile_compass_6m.glb',
  wave: 'plaza_tile_wave_6m.glb',
  waterfront: 'plaza_tile_waterfront_6m.glb',
  grass: 'kit_floor_grass_6m.glb',
  wood: 'kit_floor_wood_6m.glb',
  plaza: 'kit_floor_plaza_6m.glb',
  whale: 'kit_floor_plaza_whale_6m.glb',
  pool: 'kit_floor_pool_6m.glb',
  path: 'kit_path_curve.glb',
}

/** The tiles the original plaza is laid with by default: one stone family, no lawn or deck (the player may still re-tile with those). The added land also has lawns. */
export const STONE_GROUNDS: readonly Ground[] = ['lobby', 'compass', 'wave', 'waterfront']

export interface PlazaCell {
  /** Centre of the 6 m cell, world metres. */
  x: number
  z: number
  ground: Ground
  /** Turn around the vertical axis (the waterfront tile has its sea on +z; turned a quarter it faces east). */
  rotY: number
}

const Q = Math.PI / 2

/** The cells south of the lobby (the plaza), and the east coast column that holds the market. */
export const PLAZA_CELLS: readonly PlazaCell[] = [
  // the plaza: three columns, three rows
  { x: -6, z: 6, ground: 'wave', rotY: 0 },
  { x: 0, z: 6, ground: 'lobby', rotY: 0 },
  { x: 6, z: 6, ground: 'wave', rotY: Math.PI },
  { x: -6, z: 12, ground: 'wave', rotY: Math.PI },
  { x: 0, z: 12, ground: 'compass', rotY: 0 },
  { x: 6, z: 12, ground: 'wave', rotY: 0 },
  { x: -6, z: 18, ground: 'wave', rotY: 0 },
  { x: 0, z: 18, ground: 'lobby', rotY: 0 },
  { x: 6, z: 18, ground: 'wave', rotY: Math.PI },
  // the café garden: on the same stone tiles as the plaza (the trees and flower beds stand on them), mirrored from the column at x=6
  { x: 12, z: 6, ground: 'wave', rotY: Math.PI },
  { x: 12, z: 12, ground: 'wave', rotY: 0 },
  { x: 12, z: 18, ground: 'wave', rotY: Math.PI },
  // the coast: the promenade is on the west half of each tile and the sea on the east
  { x: 18, z: 0, ground: 'waterfront', rotY: Q },
  { x: 18, z: 6, ground: 'waterfront', rotY: Q },
  { x: 18, z: 12, ground: 'waterfront', rotY: Q },
  { x: 18, z: 18, ground: 'waterfront', rotY: Q },
  // M: the land added west of the building (a stone walk beside the wall and a lawn garden beyond it)
  ...[-6, 0, 6, 12, 18].flatMap((z, i): PlazaCell[] => [
    { x: -12, z, ground: 'wave', rotY: i % 2 ? Math.PI : 0 },
    { x: -18, z, ground: 'grass', rotY: 0 },
  ]),
  // M: the land added south of the plaza (a second square round the street, lawns in the far corners)
  ...[24, 30].flatMap((z, j): PlazaCell[] =>
    [-18, -12, -6, 0, 6, 12].map((x, i): PlazaCell => {
      const lawn = x === -18 || (z === 30 && (x === -12 || x === 12))
      if (lawn) return { x, z, ground: 'grass', rotY: 0 }
      if (x === 0) return { x, z, ground: j === 0 ? 'compass' : 'lobby', rotY: 0 }
      return { x, z, ground: 'wave', rotY: (i + j) % 2 ? Math.PI : 0 }
    }),
  ),
  { x: 18, z: 24, ground: 'waterfront', rotY: Q },
  { x: 18, z: 30, ground: 'waterfront', rotY: Q },
]

/** The cells added when the map was enlarged (west of the building, south of the plaza). */
export const isAddedLand = (c: { x: number; z: number }): boolean => c.x < -9 || c.z > 21

/** The cells the player may re-tile: the plaza and the café garden (the coast column is the sea-side promenade). */
export const RETILE_CELLS: readonly PlazaCell[] = PLAZA_CELLS.filter((c) => c.x < 15)

/** The land tiles a cell can be laid with. */
export const RETILE_GROUNDS: readonly Ground[] = ['lobby', 'compass', 'wave', 'plaza', 'whale', 'pool', 'path', 'grass', 'wood']

/** The key of a cell in the save's ground overrides. */
export const cellKey = (c: { x: number; z: number }): string => `${c.x},${c.z}`

/** The re-tilable cell under a floor point, or null when the point is elsewhere. */
export function cellAt(p: Point2): PlazaCell | null {
  return RETILE_CELLS.find((c) => Math.abs(p.x - c.x) < 3 && Math.abs(p.z - c.z) < 3) ?? null
}

/** The open plaza south of the lobby. */
export const PLAZA_AREA: Rect = { minX: -9, maxX: 15, minZ: 3, maxZ: 21 }

/** The building's west wall (outer face at x = -9, from the north corner to the south corner): solid since the land west of it opened. */
export const WEST_WALL: Rect = { minX: -9.2, maxX: -8.8, minZ: -9.2, maxZ: 21.2 }

/** The east strip that is fenced off until the market is bought. */
export const MARKET_AREA: Rect = { minX: 15, maxX: 21, minZ: -9, maxZ: 21 }

/** Behind the shop, east of it: stays closed even when the market is open. */
export const BACKYARD: Rect = { minX: 15, maxX: 21, minZ: -9, maxZ: -3 }

/** The sea along the east edge: never walkable. */
export const SEA: Rect = { minX: 19, maxX: 21, minZ: -3, maxZ: 33 }

/** Where the player may place furniture. */
export const BUILD_AREA: Rect = { minX: -5.5, maxX: 14, minZ: 3.5, maxZ: 32 }

/** Parts of the build area that stay clear: the way to the tunnel, the gate, the street gap and the fountain. */
export const NO_BUILD: readonly Rect[] = [
  { minX: -5.5, maxX: -4.5, minZ: 3.5, maxZ: 9 },
  { minX: -3.5, maxX: 3.5, minZ: 3.5, maxZ: 6.5 },
  { minX: -3.5, maxX: 3.5, minZ: 18.5, maxZ: 20 },
  { minX: -2.6, maxX: 2.6, minZ: 9.4, maxZ: 14.6 },
]

/** Full-hall editable build area used once default world props are migrated (lobby, plaza, the west garden and the south square; the building's west wall stays solid). */
export const FULL_BUILD_AREA: Rect = { minX: -20.4, maxX: 14.6, minZ: -8.5, maxZ: 32.2 }

/** Minimal no-build zone in full-hall mode: only keep the main gate doorway itself clear so visitors can pass. */
export const FULL_NO_BUILD: readonly Rect[] = [
  { minX: -1.4, maxX: 1.4, minZ: 2.6, maxZ: 3.6 },
  // the street gap in the new south edge, where visitors walk in
  { minX: -1.6, maxX: 1.6, minZ: 31, maxZ: 32.2 },
]

/** Where the camera looks to see the plaza as a whole. */
export const PLAZA_TARGET: Point2 = { x: 3, z: 12 }

export interface Mount {
  id: string
  x: number
  y: number
  z: number
  /** Turn around the vertical axis, so the piece's +z points out of the wall. */
  rotY: number
}

/** Fixed spots on the west wall (south of the tunnel) where wall pieces can hang; the wall's inner face is at x = -8.85. */
export const MOUNTS: readonly Mount[] = [10, 12, 14, 16, 18, 20].map((z, i) => ({ id: `mount_w${i + 1}`, x: -8.85, y: 1.7, z, rotY: Q }))

/** The welcome steps in front of the gate (they rise towards the north, 0.15 m at their south edge, 0.45 m at the north). */
export const STEPS: Rect = { minX: -2.02, maxX: 2.02, minZ: 3.59, maxZ: 5.41 }
const STEP_LOW = 0.15
const STEP_HIGH = 0.45
/** Past the top step the ground falls away again over this distance, through the gate. */
const STEP_DROP = 0.59

/** How high the ground is at a point: 0 everywhere except on the steps (people standing there are lifted). */
export function groundHeight(x: number, z: number): number {
  if (x < STEPS.minX || x > STEPS.maxX) return 0
  if (z > STEPS.maxZ) return 0
  if (z >= STEPS.minZ) return STEP_LOW + ((STEPS.maxZ - z) / (STEPS.maxZ - STEPS.minZ)) * (STEP_HIGH - STEP_LOW)
  if (z <= STEPS.minZ - STEP_DROP) return 0
  return STEP_HIGH * ((z - (STEPS.minZ - STEP_DROP)) / STEP_DROP)
}
