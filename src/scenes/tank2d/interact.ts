/** What the player's finger does in the tank right now. */
export type ToolState =
  /** Tap a fish to collect its coins; holding a food (foodId) feeds it at the same time. */
  | { tool: 'care'; foodId: string | null }
  | { tool: 'scrape' }
  | { tool: 'tease' }
  | { tool: 'net' }
  | { tool: 'decor'; itemId: string | null }

export interface Hittable {
  id: string
  x: number
  y: number
  size: number
}

/** The fish under a point (a circle of half its drawn size). When fish overlap, the one drawn last wins. */
export function hitFish(items: readonly Hittable[], px: number, py: number): string | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const f = items[i]
    const r = f.size / 2
    if ((px - f.x) ** 2 + (py - f.y) ** 2 <= r * r) return f.id
  }
  return null
}

/** How much dirt a scrub of this many pixels removes: 3000 pixels clean a full tank. */
export function scrapeAmount(distancePx: number): number {
  return Math.max(0, distancePx) * (100 / 3000)
}

export interface DecorBox {
  uid: string
  /** Bottom centre of the decoration, in pixels. */
  x: number
  y: number
  size: number
}

/** The decoration under a point. Each stands on its bottom point; the one placed last wins. */
export function hitDecor(items: readonly DecorBox[], px: number, py: number): string | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const d = items[i]
    if (Math.abs(px - d.x) <= d.size / 2 && py <= d.y && py >= d.y - d.size) return d.uid
  }
  return null
}

/** How big a decoration is drawn in a tank of this size. */
export function decorSize(w: number, h: number): number {
  return Math.min(w, h) * 0.24
}
