/** How many walking pictures a character may have (the second foot forward and back, drawn once, mirrored by facing). */
export const WALK_FRAMES = 2
/** Metres walked per frame change; with the walking bounce this reads as steps. */
export const STEP_METRES = 0.25

export interface CharFiles {
  /** Standing still. */
  idle: string
  /** Walking, in order. Every picture faces right; the engine mirrors it for the other way. */
  walk: string[]
}

/** A full-body picture is a square canvas; the figure fills 85% of it and its feet are at 95% of the height. */
export const FEET_INSET = 0.05

/**
 * Visitor keys whose `_walk_1`/`_walk_2` assets have a different art style/proportion from their `idle` portrait.
 * Locking them to `idle` (with `walkPose` bounce + turn) prevents them from morphing into another character mid-walk.
 */
export const SINGLE_FRAME_VISITORS: ReadonlySet<string> = new Set([
  'customer_collector',
  'customer_dessert',
  'customer_photographer',
  'customer_professor',
  'customer_scaper',
  'visitor_boy',
  'visitor_grandma',
  'visitor_schoolgirl',
  'visitor_tourist',
  'visitor_worker',
])

/** Characters that only have a standing picture (no `_walk_1`/`_walk_2` files): never ask the server for walk frames. */
export const NO_WALK_FRAMES: ReadonlySet<string> = new Set(['helper_penguin'])

/**
 * Where a character's full-body pictures live (under public/assets): `characters/<key>.webp` standing, and
 * optionally `characters/<key>_walk_1.webp`, `_walk_2.webp` for walking. Any may be missing; the hall then falls back.
 */
export function charFiles(key: string): CharFiles {
  return {
    idle: `characters/${key}.webp`,
    walk: SINGLE_FRAME_VISITORS.has(key) || NO_WALK_FRAMES.has(key)
      ? []
      : Array.from({ length: WALK_FRAMES }, (_, i) => `characters/${key}_walk_${i + 1}.webp`),
  }
}

/** The single portrait picture used before full-body ones exist. */
export function legacyFile(key: string): string {
  return `${key}.webp`
}

/** Which walking frame to show after walking this many metres. */
export function walkFrame(walkedMetres: number, frames: number): number {
  if (frames <= 1 || !(walkedMetres > 0)) return 0
  return Math.floor(walkedMetres / STEP_METRES) % frames
}
