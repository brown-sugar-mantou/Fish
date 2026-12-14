import { describe, expect, it } from 'vitest'
import { furnitureById, type FurnitureDef, type PlacedFurniture } from '../../src/data/furniture'
import { canPlace, footprintRect, furnitureObstacles, nearestMount, placementIssue, snap } from '../../src/scenes/shop3d/placement'
import { MOUNTS } from '../../src/scenes/shop3d/plaza'

const def = (id: string): FurnitureDef => furnitureById(id) as FurnitureDef
const at = (itemId: string, x: number, z: number, rot: 0 | 1 | 2 | 3 = 0, uid = `${itemId}@${x},${z}`): PlacedFurniture => ({ uid, itemId, x, z, rot })
const check = (p: PlacedFurniture, placed: PlacedFurniture[] = []) => canPlace(def(p.itemId), p, placed)
const issue = (p: PlacedFurniture, placed: PlacedFurniture[] = []) => placementIssue(def(p.itemId), p, placed)

describe('snap', () => {
  it('rounds to the nearest 0.5 m', () => {
    expect(snap({ x: 1.2, z: 3.3 })).toEqual({ x: 1, z: 3.5 })
    expect(snap({ x: -0.24, z: 0.26 })).toEqual({ x: 0, z: 0.5 })
    expect(Object.is(snap({ x: -0.1, z: 0 }).x, 0)).toBe(true)
  })
})

describe('footprintRect', () => {
  const bench = def('prop_bench')
  it('is centred on the spot with the catalogue size', () => {
    const r = footprintRect(bench, { x: 2, z: 3 }, 0)!
    expect(r.maxX - r.minX).toBeCloseTo(1.4, 9)
    expect(r.maxZ - r.minZ).toBeCloseTo(0.48, 9)
    expect((r.minX + r.maxX) / 2).toBeCloseTo(2, 9)
  })
  it('swaps width and depth in a quarter turn and keeps them in a half turn', () => {
    const q = footprintRect(bench, { x: 0, z: 0 }, 1)!
    expect(q.maxX - q.minX).toBeCloseTo(0.48, 9)
    expect(q.maxZ - q.minZ).toBeCloseTo(1.4, 9)
    expect(footprintRect(bench, { x: 0, z: 0 }, 2)).toEqual(footprintRect(bench, { x: 0, z: 0 }, 0))
    expect(footprintRect(bench, { x: 0, z: 0 }, 3)).toEqual(q)
  })
  it('is null for rugs and wall pieces', () => {
    expect(footprintRect(def('prop_rug_round'), { x: 0, z: 0 }, 0)).toBeNull()
    expect(footprintRect(def('deco_ring_buoy'), { x: 0, z: 0 }, 0)).toBeNull()
  })
})

describe('furnitureObstacles', () => {
  it('lists the solid pieces only, in a new array every time', () => {
    const placed = [at('prop_bench', 2, 3), at('prop_rug_round', 4, 3), at('deco_ring_buoy', 0, 0)]
    const a = furnitureObstacles(placed)
    expect(a).toHaveLength(1)
    expect(furnitureObstacles(placed)).not.toBe(a)
  })
})

describe('canPlace on the floor', () => {
  it('accepts a bench in the middle of the plaza', () => {
    expect(check(at('prop_bench', -1.5, 17))).toBe('ok')
  })
  it('refuses outside the build area', () => {
    expect(issue(at('prop_bench', 20, 10))).toBe('outside')
    expect(issue(at('prop_bench', 14, 10))).toBe('outside') // half of it would hang over the edge
    expect(check(at('prop_bench', -1.5, 33))).toBe('blocked') // past the south railing
  })
  it('refuses inside a no-build zone (the way to the gate)', () => {
    expect(issue(at('prop_bench', 1, 6))).toBe('no-build')
  })
  it('refuses overlapping a fixed prop and overlapping placed furniture', () => {
    expect(issue(at('prop_bench', 6, 7.6))).toBe('overlap') // the planter that is already there
    const first = at('prop_bench', -1.5, 17)
    expect(issue(at('prop_bench', -1, 17), [first])).toBe('overlap')
    expect(issue(at('prop_bench', -1.5, 17.5), [first])).toBe('ok')
  })
  it('refuses within 0.8 m of a visit spot', () => {
    expect(issue(at('prop_bench', 8.0, 9.2))).toBe('too-close') // the spot at (9.0, 9.2) is 0.3 m away
    expect(issue(at('prop_bench', 7.0, 9.2))).toBe('ok')
  })
  it('refuses a piece that would wall off a place visitors go to', () => {
    // fences around the visit spot (9.0, 9.2) against the turtle pond on its east; the last fence closes it
    const ring = [at('prop_fence_2m', 8.8, 8.0), at('prop_fence_2m', 7.7, 9.2, 1)]
    const last = at('prop_fence_2m', 8.8, 10.4)
    expect(issue(last, ring)).toBe('no-route')
    expect(check(last, ring)).toBe('blocked')
    expect(issue(last, ring.slice(0, 1))).toBe('ok') // with one side still open nobody is shut in
  })
})

describe('canPlace for walkable and wall pieces', () => {
  it('never blocks with a rug, stones or a bridge, and they may lie near a visit spot', () => {
    for (const id of ['prop_rug_round', 'prop_path_stones', 'prop_wood_bridge_small']) expect(check(at(id, 9.0, 9.2)), id).toBe('ok')
  })
  it('refuses a rug outside the build area, on a solid prop, or on another rug', () => {
    expect(check(at('prop_rug_round', 20, 10))).toBe('blocked')
    expect(check(at('prop_rug_round', 6, 7.6))).toBe('blocked')
    expect(check(at('prop_rug_round', 9.0, 9.2), [at('prop_rug_round', 9.1, 9.2)])).toBe('blocked')
  })
  it('accepts a wall piece only on a free, known mount', () => {
    const buoy = (mount: string | undefined, uid = 'b'): PlacedFurniture => ({ uid, itemId: 'deco_ring_buoy', x: 0, z: 0, rot: 0, ...(mount ? { mount } : {}) })
    const mount = MOUNTS[0].id
    expect(check(buoy(mount))).toBe('ok')
    expect(check(buoy('mount_nowhere'))).toBe('bad-mount')
    expect(check(buoy(undefined))).toBe('bad-mount')
    expect(check(buoy(mount, 'b2'), [buoy(mount)])).toBe('bad-mount')
    expect(check(buoy(MOUNTS[1].id, 'b2'), [buoy(mount)])).toBe('ok')
    expect(check(buoy(mount), [buoy(mount)])).toBe('ok') // moving it onto the mount it is already on
  })
})

describe('nearestMount', () => {
  it('finds the closest hanging spot to a point on the floor near the west wall', () => {
    expect(nearestMount({ x: -8, z: 10.3 })?.id).toBe('mount_w1')
    expect(nearestMount({ x: -8, z: 12.2 })?.id).toBe('mount_w2')
    expect(nearestMount({ x: -8.2, z: 19.9 })?.id).toBe('mount_w6')
  })
  it('finds none when the point is far from every mount', () => {
    expect(nearestMount({ x: 5, z: 12 })).toBeNull()
    expect(nearestMount({ x: -8, z: 3 })).toBeNull()
  })
})
