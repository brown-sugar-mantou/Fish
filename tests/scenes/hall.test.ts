import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { ZONES } from '../../src/data/types'
import {
  CAM_DIR,
  CAM_LIMITS,
  HALL_BOUNDS,
  HOTSPOTS,
  INITIAL_TARGET,
  PLACEMENTS,
  SHOP,
  START,
  WORLD_FILES,
  clampDist,
  clampTarget,
  nearestHotspot,
  hotspotById,
  obstacleRects,
  panDelta,
  shadowRegion,
} from '../../src/scenes/shop3d/hall'
import { BACKYARD, GROUND_FILES, MARKET_AREA, MOUNTS, PLAZA_CELLS, SEA } from '../../src/scenes/shop3d/plaza'
import { SHOP_ROOM } from '../../src/scenes/shop3d/shopRoom'
import { findPath, isFree } from '../../src/scenes/shop3d/walk'

const dot = (a: { x: number; z: number }, b: { x: number; z: number }) => a.x * b.x + a.z * b.z

describe('placements', () => {
  it('have unique ids', () => {
    expect(new Set(PLACEMENTS.map((p) => p.id)).size).toBe(PLACEMENTS.length)
  })
  it('only use model files that exist in public/assets/models', () => {
    for (const f of WORLD_FILES) expect(existsSync(join(__dirname, '../../public/assets/models', f)), f).toBe(true)
  })
  it('lists every file once', () => {
    expect(new Set(WORLD_FILES).size).toBe(WORLD_FILES.length)
    for (const p of PLACEMENTS) expect(WORLD_FILES).toContain(p.file)
  })
  it('hide the rooms own floor so the lobby tiles show', () => {
    for (const id of ['hall_coral', 'hall_forest', 'hall_jellyfish']) {
      expect(PLACEMENTS.find((p) => p.id === id)?.hide, id).toContain('floor_slab')
    }
  })
  it('leave the ceiling lamp out', () => {
    expect(PLACEMENTS.some((p) => p.file === 'shop_lamp.glb')).toBe(false)
  })
})

describe('lobby front wall', () => {
  const low = PLACEMENTS.filter((p) => p.file === 'kit_wall_low_6m.glb')
  it('leaves one wing of low wall east of the gate on the lobby front (the tunnel closes the west side)', () => {
    expect(low.map((p) => p.x).sort((a, b) => a - b)).toEqual([6])
    for (const p of low) expect(p.z).toBe(3)
  })
  it('stands the west wall at x = -9 from the plaza up to the corner', () => {
    const walls = PLACEMENTS.filter((x) => x.file === 'kit_wall_straight.glb' && x.x === -9)
    expect(walls.map((w) => w.z).sort((a, b) => a - b)).toEqual([-6, 12, 18])
    for (const w of walls) expect(w.rotY).toBeCloseTo(Math.PI / 2, 9)
    expect(PLACEMENTS.some((x) => x.id === 'corner_sw2' && x.z === 21)).toBe(true)
  })
  it('stops the keeper at the low wall, and still lets the keeper reach the front of the lobby', () => {
    const rects = obstacleRects()
    expect(isFree({ x: 8, z: 2.95 }, rects, HALL_BOUNDS)).toBe(false)
    expect(isFree({ x: 8, z: 2.4 }, rects, HALL_BOUNDS)).toBe(true)
    // the plaza now lies beyond the wall, so the wall is something to walk around, not the edge of the world
    const path = findPath({ x: 8, z: 0 }, { x: 8, z: 2.4 }, rects, HALL_BOUNDS)
    expect(path.length).toBeGreaterThan(0)
    expect(path[path.length - 1].z).toBeCloseTo(2.4, 6)
  })
})

describe('obstacles', () => {
  it('stay inside the hall', () => {
    for (const r of obstacleRects()) {
      expect(r.minX).toBeGreaterThanOrEqual(HALL_BOUNDS.minX - 1)
      expect(r.maxX).toBeLessThanOrEqual(HALL_BOUNDS.maxX + 1)
      expect(r.minZ).toBeGreaterThanOrEqual(HALL_BOUNDS.minZ - 1)
      expect(r.maxZ).toBeLessThanOrEqual(HALL_BOUNDS.maxZ + 1)
    }
  })
  it('swap width and depth for a prop turned a quarter turn', () => {
    const shelf = PLACEMENTS.find((p) => p.id === 'plaza_bench_w')!
    const rects = obstacleRects()
    const r = rects.find((q) => Math.abs((q.minX + q.maxX) / 2 - shelf.x) < 1e-6 && Math.abs((q.minZ + q.maxZ) / 2 - shelf.z) < 1e-6)!
    expect(r.maxX - r.minX).toBeCloseTo(shelf.footprint!.d, 6)
    expect(r.maxZ - r.minZ).toBeCloseTo(shelf.footprint!.w, 6)
  })
})

describe('hotspots', () => {
  it('have one shop counter and one tank per zone, with unique ids', () => {
    expect(HOTSPOTS.filter((h) => h.action.kind === 'shop')).toHaveLength(1)
    const zones = HOTSPOTS.flatMap((h) => (h.action.kind === 'tank' ? [h.action.zone] : []))
    expect([...zones].sort()).toEqual([...ZONES].sort())
    expect(new Set(HOTSPOTS.map((h) => h.id)).size).toBe(HOTSPOTS.length)
  })
  it('map the jellyfish room to the deep sea tank', () => {
    expect(hotspotById('tank_deepsea')?.action).toEqual({ kind: 'tank', zone: 'deepsea' })
    expect(PLACEMENTS.find((p) => p.id === 'hall_jellyfish')?.zone).toBe('deepsea')
    expect(PLACEMENTS.find((p) => p.id === 'hall_forest')?.zone).toBe('freshwater')
    expect(PLACEMENTS.find((p) => p.id === 'hall_coral')?.zone).toBe('coral')
  })
  it('let the keeper stand in the open at every hotspot, and start in the open', () => {
    const rects = obstacleRects()
    for (const h of HOTSPOTS) expect(isFree(h.stand, rects, HALL_BOUNDS), h.id).toBe(true)
    expect(isFree(START, rects, HALL_BOUNDS)).toBe(true)
  })
  it('can be walked to from the start', () => {
    const rects = obstacleRects()
    for (const h of HOTSPOTS) {
      const path = findPath(START, h.stand, rects, HALL_BOUNDS)
      expect(path.length, h.id).toBeGreaterThan(0)
      expect(path[path.length - 1], h.id).toEqual(h.stand)
    }
  })
  it('can be walked between each other, in both directions', () => {
    const rects = obstacleRects()
    for (const a of HOTSPOTS) {
      for (const b of HOTSPOTS) {
        if (a === b) continue
        expect(findPath(a.stand, b.stand, rects, HALL_BOUNDS).length, `${a.id}->${b.id}`).toBeGreaterThan(0)
      }
    }
  })
  it('finds a path across the whole hall quickly', () => {
    const t = performance.now()
    findPath({ x: -8, z: 2.5 }, { x: 13.5, z: -4.8 }, obstacleRects(), HALL_BOUNDS)
    expect(performance.now() - t).toBeLessThan(300)
  })
  it('find a hotspot by id', () => {
    expect(hotspotById('counter')?.action.kind).toBe('shop')
    expect(hotspotById('nope')).toBeUndefined()
  })
})

describe('camera', () => {
  it('keeps the target inside the hall', () => {
    const t = clampTarget({ x: 999, z: -999 })
    expect(t.x).toBe(HALL_BOUNDS.maxX)
    expect(t.z).toBe(HALL_BOUNDS.minZ)
    expect(clampTarget(INITIAL_TARGET)).toEqual(INITIAL_TARGET)
  })
  it('keeps the distance between the limits', () => {
    expect(clampDist(1)).toBe(CAM_LIMITS.minDist)
    expect(clampDist(1000)).toBe(CAM_LIMITS.maxDist)
    expect(clampDist(CAM_LIMITS.initialDist)).toBe(CAM_LIMITS.initialDist)
  })
  const n = Math.hypot(CAM_DIR.x, CAM_DIR.z)
  const viewGround = { x: -CAM_DIR.x / n, z: -CAM_DIR.z / n } // the way the camera looks, along the ground
  const right = { x: -viewGround.z, z: viewGround.x }
  it('moves the target left when the map is dragged right', () => {
    const d = panDelta(100, 0, 700, 15, 35)
    expect(dot(d, right)).toBeLessThan(0)
    expect(Math.abs(dot(d, viewGround))).toBeLessThan(1e-9)
  })
  it('moves the target away from the camera when the map is dragged down', () => {
    const d = panDelta(0, 100, 700, 15, 35)
    expect(dot(d, viewGround)).toBeGreaterThan(0)
    expect(Math.abs(dot(d, right))).toBeLessThan(1e-9)
  })
  it('does nothing for no drag and moves farther when zoomed out', () => {
    expect(panDelta(0, 0, 700, 15, 35)).toEqual({ x: 0, z: 0 })
    const near = Math.hypot(panDelta(50, 0, 700, 8, 35).x, panDelta(50, 0, 700, 8, 35).z)
    const far = Math.hypot(panDelta(50, 0, 700, 24, 35).x, panDelta(50, 0, 700, 24, 35).z)
    expect(far).toBeGreaterThan(near)
  })
})

describe('plaza ground and edges', () => {
  const groundFiles = new Set(Object.values(GROUND_FILES))
  const ground = PLACEMENTS.filter((p) => p.id.startsWith('plaza_') && groundFiles.has(p.file))
  it('lays exactly one ground tile on every plaza cell', () => {
    expect(ground).toHaveLength(PLAZA_CELLS.length)
    for (const c of PLAZA_CELLS) {
      const here = ground.filter((p) => p.x === c.x && p.z === c.z)
      expect(here, `${c.x},${c.z}`).toHaveLength(1)
      expect(here[0].rotY ?? 0).toBeCloseTo(c.rotY, 9)
    }
  })
  it('drops the old west porthole wall, the SW corner and the wall in front of the gate', () => {
    const ids = PLACEMENTS.map((p) => p.id)
    for (const gone of ['wall_w2', 'corner_sw', 'low_wall_0', 'low_corner_se']) expect(ids, gone).not.toContain(gone)
    expect(ids).not.toContain('low_wall_-6')
    expect(ids).toContain('low_wall_6')
  })
  it('puts a railing along the south edge with a 6 m gap in the middle', () => {
    const rails = PLACEMENTS.filter((p) => p.id.startsWith('rail_south_'))
    expect(rails.length).toBeGreaterThanOrEqual(10)
    for (const r of rails) {
      expect(r.file).toBe('kit_railing_straight.glb')
      expect(r.z).toBeGreaterThan(20)
      expect(Math.abs(r.x)).toBeGreaterThanOrEqual(3.9)
    }
  })
  it('keeps the keeper out of the sea but lets them walk the coast promenade once the market is open', () => {
    const rects = obstacleRects(true)
    expect(rects).toContainEqual(SEA)
    expect(isFree({ x: 20, z: 10 }, rects, HALL_BOUNDS)).toBe(false)
    expect(isFree({ x: 17, z: 10 }, rects, HALL_BOUNDS)).toBe(true)
  })
  it('lets the keeper walk from the start to the middle of the plaza, the coast and the south gap', () => {
    const rects = obstacleRects(true)
    for (const to of [{ x: 0, z: 17 }, { x: 17, z: 10 }, { x: 0, z: 20 }, { x: -6, z: 12 }]) {
      const path = findPath(START, to, rects, HALL_BOUNDS)
      expect(path.length, `${to.x},${to.z}`).toBeGreaterThan(0)
      expect(path[path.length - 1]).toEqual(to)
    }
  })
})

describe('main gate, steps and ocean tunnel', () => {
  const rects = obstacleRects()
  const at = (id: string) => PLACEMENTS.find((p) => p.id === id)!
  it('stands the gate on the lobby front, facing south, between the two wings of low wall', () => {
    expect(at('gate_main')).toMatchObject({ file: 'gate_aquarium_main.glb', x: 0, z: 3 })
    expect(at('gate_main').rotY ?? 0).toBe(0)
    expect(at('gate_booth').file).toBe('gate_ticket_booth.glb')
    expect(at('steps_welcome').file).toBe('plaza_steps_wide_6m.glb')
  })
  it('blocks the two gate pillars but leaves the 3.1 m opening walkable', () => {
    expect(isFree({ x: 2.3, z: 3 }, rects, HALL_BOUNDS)).toBe(false)
    expect(isFree({ x: -2.3, z: 3 }, rects, HALL_BOUNDS)).toBe(false)
    expect(isFree({ x: 0, z: 3 }, rects, HALL_BOUNDS)).toBe(true)
    expect(isFree({ x: 1.2, z: 3 }, rects, HALL_BOUNDS)).toBe(true)
  })
  it('lets the keeper walk straight through the gate, and up the steps, but not through the steps planters', () => {
    const path = findPath({ x: 0, z: 0 }, { x: 0, z: 7 }, rects, HALL_BOUNDS)
    expect(path.length).toBeGreaterThan(0)
    expect(path).toEqual([{ x: 0, z: 7 }]) // a straight line: nothing in the way, the gate is open
    expect(isFree({ x: 0, z: 4.5 }, rects, HALL_BOUNDS)).toBe(true)
    expect(isFree({ x: 2.5, z: 4.5 }, rects, HALL_BOUNDS)).toBe(false)
    expect(isFree({ x: -2.5, z: 4.5 }, rects, HALL_BOUNDS)).toBe(false)
  })
  it('blocks the ticket booth', () => {
    const b = at('gate_booth')
    expect(isFree({ x: b.x, z: b.z }, rects, HALL_BOUNDS)).toBe(false)
  })
  it('puts the tunnel against the west edge facing east, with its back wall face at x = -9', () => {
    const t = at('hall_tunnel')
    expect(t.file).toBe('hall_ocean_tunnel.glb')
    expect(t.rotY).toBeCloseTo(Math.PI / 2, 9)
    expect(t.z).toBe(3)
    expect(t.x - 3.17).toBeCloseTo(-9, 1)
    expect(t.waterZone).toBe('coral')
    expect(t.zone).toBeUndefined() // no fish yet
  })
  it('blocks the tunnel tank and basin but lets the keeper reach the tunnel front', () => {
    expect(isFree({ x: -7, z: 3 }, rects, HALL_BOUNDS)).toBe(false)
    expect(isFree({ x: -7, z: 7.5 }, rects, HALL_BOUNDS)).toBe(false)
    const spot = hotspotById('tunnel')!
    expect(spot.action.kind).toBe('tunnel')
    expect(isFree(spot.stand, rects, HALL_BOUNDS)).toBe(true)
    const path = findPath(START, spot.stand, rects, HALL_BOUNDS)
    expect(path[path.length - 1]).toEqual(spot.stand)
  })
  it('keeps the lobby props out of the tunnel', () => {
    for (const id of ['sofa_lounge', 'side_table_lounge', 'floor_lamp_lounge', 'fern_w1', 'fern_w2', 'planter_a', 'bench_a']) {
      const p = at(id)
      const inTunnel = p.x < -5.0 && p.z > -3 && p.z < 9
      expect(inTunnel, id).toBe(false)
    }
    for (const gone of ['frame_fish', 'frame_set', 'wall_lamp_a', 'wall_lamp_b']) expect(PLACEMENTS.some((p) => p.id === gone), gone).toBe(false)
  })
})

describe('plaza props', () => {
  const at = (id: string) => PLACEMENTS.find((p) => p.id === id)
  it('stands the whale fountain on the compass in the middle of the plaza, and a small fountain in the lobby', () => {
    expect(at('fountain_whale')).toMatchObject({ x: 0, z: 12 })
    expect(at('fountain_lobby')?.file).toBe('prop_fountain_small.glb')
  })
  it('sets four benches facing the fountain and four lamps around it', () => {
    const benches = PLACEMENTS.filter((p) => p.id.startsWith('plaza_bench_'))
    expect(benches).toHaveLength(4)
    for (const b of benches) {
      const toward = { x: -b.x, z: 12 - b.z } // from the bench to the fountain
      const facing = { x: Math.sin(b.rotY ?? 0), z: Math.cos(b.rotY ?? 0) }
      expect(facing.x * toward.x + facing.z * toward.z, b.id).toBeGreaterThan(0)
    }
    expect(PLACEMENTS.filter((p) => p.id.startsWith('plaza_lamp_'))).toHaveLength(4)
  })
  it('fills the café garden with tables, trees and flowers', () => {
    const garden = PLACEMENTS.filter((p) => p.x >= 9 && p.z >= 5 && p.z <= 20 && !p.id.startsWith('plaza_') && !p.id.startsWith('rail_'))
    expect(garden.length).toBeGreaterThanOrEqual(10)
    for (const file of ['prop_cafe_table.glb', 'prop_tree_round.glb', 'prop_flower_bed.glb', 'prop_picnic_table.glb']) {
      expect(garden.some((p) => p.file === file), file).toBe(true)
    }
  })
  it('hangs pictures and lamps on the west wall without covering the wall mounts', () => {
    const wall = PLACEMENTS.filter((p) => p.x === -8.85)
    expect(wall.length).toBeGreaterThanOrEqual(4)
    for (const w of wall) for (const m of MOUNTS) expect(Math.abs(w.z - m.z), `${w.id} vs ${m.id}`).toBeGreaterThanOrEqual(0.9)
  })
  it('does not stack solid props on top of each other', () => {
    const solid = PLACEMENTS.filter((p) => p.footprint).map((p) => {
      const f = p.footprint!
      const rot = p.rotY ?? 0
      const turned = Math.abs(Math.sin(rot)) > 0.5
      const cx = p.x + (f.cx ?? 0) * Math.cos(rot) + (f.cz ?? 0) * Math.sin(rot)
      const cz = p.z - (f.cx ?? 0) * Math.sin(rot) + (f.cz ?? 0) * Math.cos(rot)
      const hw = (turned ? f.d : f.w) / 2
      const hd = (turned ? f.w : f.d) / 2
      return { id: p.id, minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd }
    })
    const overlaps: string[] = []
    for (let i = 0; i < solid.length; i++) {
      for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i]
        const b = solid[j]
        if (a.minX < b.maxX - 0.05 && a.maxX > b.minX + 0.05 && a.minZ < b.maxZ - 0.05 && a.maxZ > b.minZ + 0.05) overlaps.push(`${a.id}+${b.id}`)
      }
    }
    expect(overlaps).toEqual([])
  })
})

describe('the east market', () => {
  const closed = PLACEMENTS.filter((p) => p.market === 'closed')
  const open = PLACEMENTS.filter((p) => p.market === 'open')
  it('is fenced off while closed: nobody can walk into it, and the sea is never walkable', () => {
    const rects = obstacleRects(false)
    for (const q of [{ x: 17, z: 10 }, { x: 16, z: 1 }, { x: 18, z: 19 }]) expect(isFree(q, rects, HALL_BOUNDS), `${q.x},${q.z}`).toBe(false)
    expect(isFree({ x: 14.4, z: 10 }, rects, HALL_BOUNDS)).toBe(true) // the garden up to the fence
  })
  it('opens the promenade when open, but never the backyard behind the shop or the sea', () => {
    const rects = obstacleRects(true)
    expect(rects).toContainEqual(BACKYARD)
    expect(isFree({ x: 17, z: 10 }, rects, HALL_BOUNDS)).toBe(true)
    expect(isFree({ x: 17, z: -6 }, rects, HALL_BOUNDS)).toBe(false)
    expect(isFree({ x: 20.2, z: 10 }, rects, HALL_BOUNDS)).toBe(false)
  })
  it('returns a new array each time, so the path finder never reuses a stale grid', () => {
    expect(obstacleRects(true)).not.toBe(obstacleRects(true))
    expect(obstacleRects(false)).not.toBe(obstacleRects(false))
  })
  it('puts a fence along x = 14.9 from z = -3 to 21 and a few crates behind it while closed', () => {
    const fence = closed.filter((p) => p.id.startsWith('fence_market_') && !p.id.startsWith('fence_market_s'))
    expect(fence).toHaveLength(12)
    // and its south side, now that the land south of it is open
    const south = closed.filter((p) => p.id.startsWith('fence_market_s'))
    expect(south.map((f) => f.x).sort()).toEqual([16, 18])
    for (const f of south) expect(f.z).toBeCloseTo(21.1, 9)
    for (const f of fence) {
      expect(f.file).toBe('prop_fence_2m.glb')
      expect(f.x).toBeCloseTo(14.9, 9)
      expect(f.rotY).toBeCloseTo(Math.PI / 2, 9)
    }
    expect(Math.min(...fence.map((f) => f.z))).toBe(-2)
    expect(Math.max(...fence.map((f) => f.z))).toBe(20)
    expect(closed.filter((p) => p.file === 'shop_crates.glb').length).toBeGreaterThanOrEqual(3)
    for (const p of closed) expect(p.footprint, p.id).toBeUndefined() // the closed area is blocked as a whole
  })
  it('shows stalls and benches inside the market once open', () => {
    expect(open.length).toBeGreaterThanOrEqual(8)
    for (const stall of ['stall_fish_market.glb', 'stall_souvenir.glb', 'stall_drinks.glb']) expect(open.some((p) => p.file === stall), stall).toBe(true)
    expect(open.some((p) => p.file === 'prop_bench.glb')).toBe(true)
    for (const p of open) {
      expect(p.x, p.id).toBeGreaterThan(MARKET_AREA.minX)
      expect(p.x, p.id).toBeLessThan(SEA.minX)
    }
  })
  it('only blocks the stalls\' floor when they are shown', () => {
    const solidStalls = open.filter((p) => p.footprint).length
    expect(solidStalls).toBeGreaterThanOrEqual(6)
    expect(obstacleRects(true).length - obstacleRects(false).length).toBe(solidStalls)
  })
})

describe('shadowRegion', () => {
  it('is centred on the camera target, snapped to whole metres', () => {
    expect(shadowRegion({ x: 3.4, z: -2.6 }, 15)).toMatchObject({ x: 3, z: -3 })
  })
  it('does not move for small camera moves, so the shadows do not shimmer', () => {
    const a = shadowRegion({ x: 3.1, z: 4.1 }, 15)
    const b = shadowRegion({ x: 3.4, z: 4.4 }, 15.4)
    expect(b).toEqual(a)
  })
  it('grows with the zoom, in steps of 2 m, between 12 and 30 m', () => {
    expect(shadowRegion({ x: 0, z: 0 }, 7).half).toBe(12)
    expect(shadowRegion({ x: 0, z: 0 }, 40).half).toBe(30)
    expect(shadowRegion({ x: 0, z: 0 }, 1000).half).toBe(30)
    const h = [8, 12, 16, 20, 24, 28, 32, 36].map((d) => shadowRegion({ x: 0, z: 0 }, d).half)
    for (let i = 1; i < h.length; i++) expect(h[i]).toBeGreaterThanOrEqual(h[i - 1])
    for (const x of h) expect(x % 2).toBe(0)
  })
})


describe('the strip east of the lobby', () => {
  it('is paved with the lobby tile, not a lawn path', () => {
    const files = PLACEMENTS.map((p) => p.file)
    expect(files).not.toContain('kit_path_curve.glb')
    for (const id of ['lobby_12_0', 'lobby_12_-6']) {
      const t = PLACEMENTS.find((p) => p.id === id)
      expect(t, id).toBeDefined()
      expect(t?.file).toBe('kit_floor_lobby.glb')
    }
  })
})


describe('the shop room', () => {
  it('is no longer the wooden diorama, and the shop props stand inside the new room', () => {
    expect(PLACEMENTS.some((p) => p.file === 'shop_room_diorama.glb')).toBe(false)
    expect(WORLD_FILES).not.toContain('shop_room_diorama.glb')
    const x0 = SHOP.x - SHOP_ROOM.w / 2
    const x1 = SHOP.x + SHOP_ROOM.w / 2
    const z0 = SHOP.z - SHOP_ROOM.d / 2
    const z1 = SHOP.z + SHOP_ROOM.d / 2
    for (const p of PLACEMENTS.filter((q) => q.id.startsWith('shop_') && q.footprint)) {
      expect(p.x, p.id).toBeGreaterThan(x0)
      expect(p.x, p.id).toBeLessThan(x1)
      expect(p.z, p.id).toBeGreaterThan(z0)
      expect(p.z, p.id).toBeLessThan(z1)
    }
  })
  it('still blocks its west wall', () => {
    expect(obstacleRects(false).some((r) => Math.abs(r.minX - (SHOP.x - 2.7)) < 0.01 && Math.abs(r.maxX - (SHOP.x - 2.4)) < 0.01)).toBe(true)
  })
  it('still lets the keeper walk from the start to the counter', () => {
    const stand = hotspotById('counter')!.stand
    const path = findPath(START, stand, obstacleRects(false), HALL_BOUNDS)
    expect(path.length).toBeGreaterThan(0)
    expect(isFree(stand, obstacleRects(false), HALL_BOUNDS)).toBe(true)
  })
})

describe('nearestHotspot', () => {
  const counter = hotspotById('counter')!
  it('finds the closest thing to interact with within reach', () => {
    expect(nearestHotspot(counter.stand, 2.2)?.id).toBe('counter')
    expect(nearestHotspot({ x: counter.stand.x + 1, z: counter.stand.z }, 2.2)?.id).toBe('counter')
  })
  it('finds nothing when everything is out of reach', () => {
    expect(nearestHotspot({ x: 500, z: 500 }, 2.2)).toBeNull()
  })
  it('picks the nearer of two', () => {
    const other = HOTSPOTS.find((h) => h.id !== 'counter')!
    expect(nearestHotspot(other.stand, 2.2)?.id).toBe(other.id)
  })
})

import { findPath as routeFor } from '../../src/scenes/shop3d/walk'

describe('the enlarged map (batch M)', () => {
  it('keeps the building west wall solid: from the west gallery to the garden behind it the way goes round by the south', () => {
    const rects = obstacleRects(false, true)
    const route = routeFor({ x: -7.5, z: 12 }, { x: -10.5, z: 12 }, rects, HALL_BOUNDS)
    expect(route.length).toBeGreaterThan(0)
    let walked = 0
    let prev = { x: -7.5, z: 12 }
    for (const p of route) {
      walked += Math.hypot(p.x - prev.x, p.z - prev.z)
      prev = p
    }
    expect(walked).toBeGreaterThan(18) // round the wall's south end at z = 21, not 3 m straight through
  })
  it('lets the keeper reach the far corners of the new land from the start', () => {
    const rects = obstacleRects(false, true)
    for (const q of [{ x: -19.5, z: -7.5 }, { x: -19.5, z: 31.5 }, { x: 13.5, z: 31.5 }, { x: 17, z: 31.5 }]) {
      expect(routeFor(START, q, rects, HALL_BOUNDS).length, `${q.x},${q.z}`).toBeGreaterThan(0)
    }
  })
})
