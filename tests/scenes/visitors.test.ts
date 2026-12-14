import { describe, it, expect } from 'vitest'
import { createVisitor, stepVisitor, VISIT_SPOTS, VISITOR_FILES } from '../../src/scenes/shop3d/visitors'
import { HALL_BOUNDS, obstacleRects } from '../../src/scenes/shop3d/hall'
import { isFree } from '../../src/scenes/shop3d/walk'

const ctl = (route: { x: number; z: number }[], idle = 2000) => ({ choose: () => route, idle: () => idle })

describe('visitor', () => {
  it('waits first, then sets off along the chosen route', () => {
    let v = createVisitor('a', 'customer_dessert.webp', { x: 0, z: 0 }, 1000)
    v = stepVisitor(v, 400, 1.5, ctl([{ x: 3, z: 0 }]))
    expect(v.route).toEqual([])
    expect(v.moving).toBe(false)
    v = stepVisitor(v, 700, 1.5, ctl([{ x: 3, z: 0 }])) // wait over: picks a route
    expect(v.route.length).toBe(1)
    v = stepVisitor(v, 1000, 1.5, ctl([]))
    expect(v.pos.x).toBeCloseTo(1.5)
    expect(v.moving).toBe(true)
    expect(v.walked).toBeCloseTo(1.5)
    expect(v.facing).toBe(1)
  })
  it('stops at the end of the route and idles before choosing again', () => {
    let v = createVisitor('a', 'f', { x: 0, z: 0 }, 0)
    v = stepVisitor(v, 10, 1, ctl([{ x: -1, z: 0 }], 3000))
    v = stepVisitor(v, 5000, 1, ctl([], 3000)) // far more than needed
    expect(v.pos).toEqual({ x: -1, z: 0 })
    expect(v.route).toEqual([])
    expect(v.moving).toBe(false)
    expect(v.waitMs).toBe(3000)
    expect(v.facing).toBe(-1)
  })
  it('tries again soon when no route could be found', () => {
    let v = createVisitor('a', 'f', { x: 0, z: 0 }, 0)
    v = stepVisitor(v, 10, 1, ctl([]))
    expect(v.route).toEqual([])
    expect(v.waitMs).toBeGreaterThan(0)
    expect(v.waitMs).toBeLessThanOrEqual(1000)
  })
  it('never moves backwards in time or loses its place on a zero or negative step', () => {
    const v = createVisitor('a', 'f', { x: 1, z: 2 }, 500)
    expect(stepVisitor(v, 0, 1, ctl([])).pos).toEqual({ x: 1, z: 2 })
    expect(stepVisitor(v, -50, 1, ctl([])).waitMs).toBe(500)
  })
})

describe('visit spots', () => {
  it('are all in the open and there are enough of them', () => {
    expect(VISIT_SPOTS.length).toBeGreaterThanOrEqual(5)
    for (const s of VISIT_SPOTS) expect(isFree(s, obstacleRects(), HALL_BOUNDS), `${s.x},${s.z}`).toBe(true)
  })
  it('has a picture for each kind of visitor', () => {
    expect(VISITOR_FILES.length).toBeGreaterThanOrEqual(3)
    expect(new Set(VISITOR_FILES).size).toBe(VISITOR_FILES.length)
  })
})

import { TIP_COOLDOWN_MS, TIP_SPOT_INDEXES, tipDue, EMOTES } from '../../src/scenes/shop3d/visitors'

describe('tips', () => {
  it('are only due after the cooldown has passed', () => {
    expect(tipDue(10_000, 10_000 - TIP_COOLDOWN_MS + 1)).toBe(false)
    expect(tipDue(10_000, 10_000 - TIP_COOLDOWN_MS)).toBe(true)
    expect(tipDue(5, 0)).toBe(false)
  })
  it('are given only at spots in front of a tank', () => {
    expect(TIP_SPOT_INDEXES.length).toBeGreaterThan(0)
    for (const i of TIP_SPOT_INDEXES) expect(i).toBeLessThan(VISIT_SPOTS.length)
  })
  it('keeps the tips small: at most about 60 coins an hour', () => {
    expect((3_600_000 / TIP_COOLDOWN_MS) * 2).toBeLessThanOrEqual(60)
  })
  it('has a few different expressions', () => {
    expect(new Set(EMOTES).size).toBeGreaterThanOrEqual(3)
  })
})

import { ENTRANCE, RUSH_EXTRA, RUSH_MS, SHOP_SPOT_INDEX, VISITOR_FILES as FILES, rushActive, saleAmount, saleDue, SALE_COOLDOWN_MS, SALE_COOLDOWN_RUSH_MS } from '../../src/scenes/shop3d/visitors'

describe('rush', () => {
  it('starts when an order is handed in and lasts a few minutes', () => {
    expect(rushActive({}, 1_000_000)).toBe(false)
    expect(rushActive({ a: 1_000_000 }, 1_000_000)).toBe(true)
    expect(rushActive({ a: 1_000_000 }, 1_000_000 + RUSH_MS - 1)).toBe(true)
    expect(rushActive({ a: 1_000_000 }, 1_000_000 + RUSH_MS)).toBe(false)
  })
  it('goes by the latest order, not the first', () => {
    expect(rushActive({ a: 0, b: 5_000_000 }, 5_000_000 + 1000)).toBe(true)
  })
  it('brings four to six extra visitors, and there are enough pictures for them', () => {
    expect(RUSH_EXTRA).toBeGreaterThanOrEqual(4)
    expect(RUSH_EXTRA).toBeLessThanOrEqual(6)
    expect(FILES.length).toBeGreaterThanOrEqual(5 + RUSH_EXTRA - 1)
  })
  it('lets the visitors in at a spot that is in the open and can be walked from', () => {
    expect(isFree(ENTRANCE, obstacleRects(), HALL_BOUNDS)).toBe(true)
  })
})

describe('shop sales', () => {
  it('has a spot at the counter that is in the open', () => {
    const s = VISIT_SPOTS[SHOP_SPOT_INDEX]
    expect(s).toBeDefined()
    expect(isFree(s, obstacleRects(), HALL_BOUNDS)).toBe(true)
  })
  it('pays more often and more during a rush', () => {
    expect(saleDue(1000, 1000 - SALE_COOLDOWN_MS + 1, false)).toBe(false)
    expect(saleDue(1000, 1000 - SALE_COOLDOWN_MS, false)).toBe(true)
    expect(saleDue(1000, 1000 - SALE_COOLDOWN_RUSH_MS, true)).toBe(true)
    expect(saleDue(1000, 1000 - SALE_COOLDOWN_RUSH_MS + 1, true)).toBe(false)
    expect(SALE_COOLDOWN_RUSH_MS).toBeLessThan(SALE_COOLDOWN_MS)
    expect(saleAmount(true)).toBeGreaterThan(saleAmount(false))
  })
})

import { START } from '../../src/scenes/shop3d/hall'
import { findPath as findRoute } from '../../src/scenes/shop3d/walk'

describe('spots over the whole plaza', () => {
  const area = (q: { x: number; z: number }) =>
    q.z < -1.5 ? 'rooms' : q.z < 3 ? (q.x >= 9 ? 'annex' : 'lobby') : q.x < -3 ? 'west' : q.x <= 3 ? 'centre' : q.x < 9 ? 'east' : 'garden'
  it('are between 20 and 40, with at least eight on the plaza and five different areas', () => {
    expect(VISIT_SPOTS.length).toBeGreaterThanOrEqual(20)
    expect(VISIT_SPOTS.length).toBeLessThanOrEqual(40)
    expect(VISIT_SPOTS.filter((q) => q.z >= 3).length).toBeGreaterThanOrEqual(8)
    expect(new Set(VISIT_SPOTS.map(area)).size).toBeGreaterThanOrEqual(5)
  })
  it('can all be walked to from the start, and from the entrance', () => {
    const rects = obstacleRects()
    for (const q of VISIT_SPOTS) {
      expect(findRoute(START, q, rects, HALL_BOUNDS).length, `start -> ${q.x},${q.z}`).toBeGreaterThan(0)
      expect(findRoute(ENTRANCE, q, rects, HALL_BOUNDS).length, `entrance -> ${q.x},${q.z}`).toBeGreaterThan(0)
    }
  })
  it('keep the counter last and put the entrance at the street gap in the south edge', () => {
    expect(SHOP_SPOT_INDEX).toBe(VISIT_SPOTS.length - 1)
    expect(ENTRANCE.z).toBeGreaterThan(31) // the street gap in the (enlarged) map's south edge
    expect(Math.abs(ENTRANCE.x)).toBeLessThan(3)
  })
  it('give tips also in front of the tunnel and by the fountain', () => {
    const tipAreas = TIP_SPOT_INDEXES.map((i) => VISIT_SPOTS[i])
    expect(tipAreas.some((q) => q.x < -3 && q.z > -1 && q.z < 10)).toBe(true) // tunnel front
    expect(tipAreas.some((q) => Math.abs(q.x) <= 3.5 && q.z > 8 && q.z < 16)).toBe(true) // fountain
  })
})

import { MARKET_SPOTS, visitSpots } from '../../src/scenes/shop3d/visitors'

describe('market visit spots', () => {
  it('are left out while the market is closed', () => {
    expect(visitSpots(false)).toEqual(VISIT_SPOTS)
    expect(visitSpots()).toEqual(VISIT_SPOTS)
  })
  it('add at least four spots inside the market once open, after the base spots', () => {
    const all = visitSpots(true)
    expect(all.slice(0, VISIT_SPOTS.length)).toEqual(VISIT_SPOTS)
    expect(MARKET_SPOTS.length).toBeGreaterThanOrEqual(4)
    expect(all).toHaveLength(VISIT_SPOTS.length + MARKET_SPOTS.length)
    for (const q of MARKET_SPOTS) expect(q.x).toBeGreaterThan(15)
  })
  it('are in the open and reachable from the start and the entrance when the market is open', () => {
    const rects = obstacleRects(true)
    for (const q of MARKET_SPOTS) {
      expect(isFree(q, rects, HALL_BOUNDS), `${q.x},${q.z}`).toBe(true)
      expect(findRoute(START, q, rects, HALL_BOUNDS).length, `start -> ${q.x},${q.z}`).toBeGreaterThan(0)
      expect(findRoute(ENTRANCE, q, rects, HALL_BOUNDS).length, `entrance -> ${q.x},${q.z}`).toBeGreaterThan(0)
    }
  })
  it('are not in the open while the market is closed (so the scene must switch spots and obstacles together)', () => {
    const rects = obstacleRects(false)
    for (const q of MARKET_SPOTS) expect(isFree(q, rects, HALL_BOUNDS)).toBe(false)
  })
  it('keep every base spot outside the market area', () => {
    for (const q of VISIT_SPOTS) expect(q.x < 15 || q.z > 21.5, `${q.x},${q.z}`).toBe(true)
  })
})

import { CHARM_CAP, type PlacedFurniture } from '../../src/data/furniture'
import { VISITOR_COUNT, charmLevel, seatSpots, tipCooldownMs, visitorCount } from '../../src/scenes/shop3d/visitors'

describe('charm effects', () => {
  it('charmLevel caps at CHARM_CAP and never goes below 0', () => {
    expect(CHARM_CAP).toBe(60)
    expect(charmLevel(25)).toBe(25)
    expect(charmLevel(500)).toBe(CHARM_CAP)
    expect(charmLevel(-3)).toBe(0)
  })
  it('visitorCount is 5 at charm 0 and 9 at the cap', () => {
    expect(VISITOR_COUNT).toBe(5)
    expect(visitorCount(0)).toBe(5)
    expect(visitorCount(14)).toBe(5)
    expect(visitorCount(15)).toBe(6)
    expect(visitorCount(CHARM_CAP)).toBe(9)
    expect(visitorCount(10_000)).toBe(9)
  })
  it('tipCooldownMs is 180000 at charm 0 and 108000 at the cap and never lower', () => {
    expect(tipCooldownMs(0)).toBe(TIP_COOLDOWN_MS)
    expect(tipCooldownMs(CHARM_CAP)).toBe(108_000)
    expect(tipCooldownMs(9999)).toBe(108_000)
    expect(tipCooldownMs(30)).toBe(144_000)
  })
  it('tipDue follows the charm-shortened cooldown', () => {
    expect(tipDue(120_000, 0)).toBe(false)
    expect(tipDue(120_000, 0, CHARM_CAP)).toBe(true)
  })
  it('saleAmount adds at most 2 and keeps the old values at charm 0', () => {
    expect(saleAmount(false)).toBe(2)
    expect(saleAmount(true)).toBe(4)
    expect(saleAmount(false, 29)).toBe(2)
    expect(saleAmount(false, 30)).toBe(3)
    expect(saleAmount(true, CHARM_CAP)).toBe(6)
    expect(saleAmount(false, 10_000)).toBe(4)
  })
})

describe('seatSpots', () => {
  const at = (itemId: string, x: number, z: number, rot: 0 | 1 | 2 | 3): PlacedFurniture => ({ uid: `${itemId}${rot}`, itemId, x, z, rot })
  it('puts one spot in front of each seat of a bench, facing its rotation', () => {
    const spots = seatSpots([at('prop_bench', 0, 10, 0)])
    expect(spots).toHaveLength(2)
    for (const s of spots) expect(s.z).toBeGreaterThan(10.24) // in front (+z), clear of the 0.48 m deep seat
    expect(spots.map((s) => s.x).sort((a, b) => a - b)).toEqual([-0.35, 0.35])
    const east = seatSpots([at('prop_bench', 0, 10, 1)])
    for (const s of east) expect(s.x).toBeGreaterThan(0.24) // a quarter turn faces +x
    const north = seatSpots([at('prop_bench', 0, 10, 2)])
    for (const s of north) expect(s.z).toBeLessThan(9.76)
  })
  it('gives pieces without seats nothing, and a spot for every seat of a bigger table', () => {
    expect(seatSpots([at('prop_fountain_small', 0, 10, 0)])).toEqual([])
    expect(seatSpots([at('prop_picnic_table', 0, 10, 0)])).toHaveLength(4)
    expect(seatSpots([at('prop_cafe_chair', 0, 10, 0)])).toHaveLength(1)
    expect(seatSpots([])).toEqual([])
  })
})
