import { describe, expect, it } from 'vitest'
import { CAM_LIMITS, HALL_BOUNDS } from '../../src/scenes/shop3d/hall'
import type { Rect } from '../../src/scenes/shop3d/layout'
import {
  BUILD_AREA, FULL_BUILD_AREA, GROUND_FILES, MARKET_AREA, MOUNTS, NO_BUILD, PLAZA_AREA, PLAZA_CELLS, PLAZA_TARGET, RETILE_CELLS, RETILE_GROUNDS, SEA, STEPS, STONE_GROUNDS, cellAt, groundHeight, isAddedLand,
} from '../../src/scenes/shop3d/plaza'

const inside = (inner: Rect, outer: Rect) =>
  inner.minX >= outer.minX && inner.maxX <= outer.maxX && inner.minZ >= outer.minZ && inner.maxZ <= outer.maxZ

describe('plaza cells', () => {
  it('are unique and sit on the 6 m grid', () => {
    const keys = PLAZA_CELLS.map((c) => `${c.x},${c.z}`)
    expect(new Set(keys).size).toBe(keys.length)
    for (const c of PLAZA_CELLS) {
      expect(((c.x % 6) + 6) % 6, `x ${c.x}`).toBe(0)
      expect(((c.z % 6) + 6) % 6, `z ${c.z}`).toBe(0)
    }
  })
  it('cover the plaza plus the x=18 coast column (16 cells), and the added land (24 cells)', () => {
    const original = PLAZA_CELLS.filter((c) => !isAddedLand(c))
    expect(original).toHaveLength(16)
    for (const c of original) {
      const area = c.x === 18 ? { minX: 15, maxX: 21, minZ: -3, maxZ: 21 } : PLAZA_AREA
      expect(inside({ minX: c.x - 3, maxX: c.x + 3, minZ: c.z - 3, maxZ: c.z + 3 }, area), `${c.x},${c.z}`).toBe(true)
    }
    const coast = PLAZA_CELLS.filter((c) => c.x === 18).map((c) => c.z).sort((a, b) => a - b)
    expect(coast).toEqual([0, 6, 12, 18, 24, 30])
    const added = PLAZA_CELLS.filter(isAddedLand)
    expect(added).toHaveLength(24)
    for (const c of added) {
      expect(inside({ minX: c.x - 3, maxX: c.x + 3, minZ: c.z - 3, maxZ: c.z + 3 }, { minX: -21, maxX: 21, minZ: -9, maxZ: 33 }), `${c.x},${c.z}`).toBe(true)
    }
  })
  it('make the map about twice as big as before (about 1,700 square metres)', () => {
    const area = (HALL_BOUNDS.maxX - HALL_BOUNDS.minX) * (HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ)
    expect(area).toBeGreaterThan(1650)
    expect(area).toBeLessThan(1800)
  })
  it('put the compass at the centre and the sea on the east side of the coast tiles', () => {
    expect(PLAZA_CELLS.find((c) => c.x === 0 && c.z === 12)?.ground).toBe('compass')
    for (const c of PLAZA_CELLS.filter((q) => q.x === 18)) {
      expect(c.ground).toBe('waterfront')
      expect(c.rotY).toBeCloseTo(Math.PI / 2, 9)
    }
  })
  it('use a ground type that has a model file', () => {
    for (const c of PLAZA_CELLS) expect(GROUND_FILES[c.ground], c.ground).toMatch(/\.glb$/)
  })
})

describe('areas', () => {
  it('lie inside the hall bounds', () => {
    expect(inside(BUILD_AREA, HALL_BOUNDS)).toBe(true)
    expect(SEA.minX).toBeGreaterThanOrEqual(MARKET_AREA.minX)
    expect(SEA.maxX).toBeLessThanOrEqual(MARKET_AREA.maxX)
    expect(inside(FULL_BUILD_AREA, HALL_BOUNDS)).toBe(true)
    expect(MARKET_AREA.maxX).toBeGreaterThan(HALL_BOUNDS.maxX)
    expect(HALL_BOUNDS.maxX).toBeGreaterThan(SEA.minX)
  })
  it('keep every no-build zone inside the build area', () => {
    for (const r of NO_BUILD) expect(inside(r, BUILD_AREA)).toBe(true)
  })
  it('keep the keeper out of the sea but inside the bounds elsewhere', () => {
    expect(SEA.minX).toBeGreaterThanOrEqual(19)
  })
})

describe('wall mounts', () => {
  it('are on the west wall, 1.2–2.0 m up, with unique ids', () => {
    expect(MOUNTS.length).toBe(6)
    expect(new Set(MOUNTS.map((m) => m.id)).size).toBe(MOUNTS.length)
    for (const m of MOUNTS) {
      expect(m.x).toBeCloseTo(-8.85, 9)
      expect(m.y).toBeGreaterThanOrEqual(1.2)
      expect(m.y).toBeLessThanOrEqual(2.0)
      expect(m.z).toBeGreaterThan(9)
      expect(m.z).toBeLessThan(21)
    }
  })
})

describe('groundHeight', () => {
  const mid = (STEPS.minX + STEPS.maxX) / 2
  it('is 0 away from the steps', () => {
    expect(groundHeight(0, 12)).toBe(0)
    expect(groundHeight(STEPS.maxX + 0.5, (STEPS.minZ + STEPS.maxZ) / 2)).toBe(0)
    expect(groundHeight(mid, STEPS.maxZ + 0.5)).toBe(0)
  })
  it('is 0.15 at the south edge of the steps and 0.45 at the north edge', () => {
    expect(groundHeight(mid, STEPS.maxZ)).toBeCloseTo(0.15, 6)
    expect(groundHeight(mid, STEPS.minZ)).toBeCloseTo(0.45, 6)
  })
  it('rises steadily towards the north, then drops to 0 through the gate', () => {
    const zs = [STEPS.maxZ, 5, 4.5, 4, STEPS.minZ]
    for (let i = 1; i < zs.length; i++) expect(groundHeight(mid, zs[i])).toBeGreaterThan(groundHeight(mid, zs[i - 1]))
    expect(groundHeight(mid, STEPS.minZ - 0.3)).toBeLessThan(0.45)
    expect(groundHeight(mid, STEPS.minZ - 0.3)).toBeGreaterThan(0)
    expect(groundHeight(mid, 2.9)).toBe(0)
  })
  it('is never negative', () => {
    for (let x = -6; x <= 6; x += 0.5) for (let z = 0; z <= 8; z += 0.25) expect(groundHeight(x, z)).toBeGreaterThanOrEqual(0)
  })
})

describe('camera', () => {
  it('can zoom out far enough to see the whole plaza (the plaza view uses 18 m), and the plaza target is inside the bounds', () => {
    expect(CAM_LIMITS.maxDist).toBeGreaterThanOrEqual(18)
    expect(PLAZA_TARGET.x).toBeGreaterThan(HALL_BOUNDS.minX)
    expect(PLAZA_TARGET.z).toBeLessThan(HALL_BOUNDS.maxZ)
  })
})

describe('default ground', () => {
  it('lays every original plaza cell with a stone tile, no lawn or deck; the added land has stone and lawn', () => {
    for (const c of PLAZA_CELLS.filter((q) => !isAddedLand(q))) expect(STONE_GROUNDS, `${c.x},${c.z}`).toContain(c.ground)
    for (const c of PLAZA_CELLS.filter(isAddedLand)) expect([...STONE_GROUNDS, 'grass'], `${c.x},${c.z}`).toContain(c.ground)
  })
})

describe('re-tiling', () => {
  it('lets the plaza and the garden be re-tiled, but not the sea-side coast column', () => {
    expect(RETILE_CELLS).toHaveLength(12 + 22)
    expect(RETILE_CELLS.every((c) => c.x < 15)).toBe(true)
  })
  it('offers the nine land tiles, each with a model file', () => {
    expect([...RETILE_GROUNDS].sort()).toEqual(['compass', 'grass', 'lobby', 'path', 'plaza', 'pool', 'wave', 'whale', 'wood'])
    for (const g of RETILE_GROUNDS) expect(GROUND_FILES[g]).toMatch(/\.glb$/)
  })
  it('finds the cell under a point, and none outside the plaza', () => {
    expect(cellAt({ x: 0.5, z: 12.2 })).toMatchObject({ x: 0, z: 12 })
    expect(cellAt({ x: 11, z: 7 })).toMatchObject({ x: 12, z: 6 })
    expect(cellAt({ x: -8.9, z: 20.9 })).toMatchObject({ x: -6, z: 18 })
    expect(cellAt({ x: 18, z: 6 })).toBeNull() // the coast
    expect(cellAt({ x: 0, z: 0 })).toBeNull() // the lobby
  })
})
