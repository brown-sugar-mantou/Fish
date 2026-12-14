import { describe, expect, it } from 'vitest'
import { CAM_DIR, CAM_LIMITS, HALL_BOUNDS, INITIAL_TARGET, SKIRT_MARGIN, START, clampDist, clampTarget, followStep, keyPanDelta, keyWalkDelta, labelScale, viewFootprint, zoomStep } from '../../src/scenes/shop3d/hall'

const len = (p: { x: number; z: number }) => Math.hypot(p.x, p.z)
const dot = (a: { x: number; z: number }, b: { x: number; z: number }) => (a.x * b.x + a.z * b.z) / (len(a) * len(b))
const n = Math.hypot(CAM_DIR.x, CAM_DIR.z)
const LOOK = { x: -CAM_DIR.x / n, z: -CAM_DIR.z / n } // the way the camera looks, along the ground
const RIGHT = { x: -LOOK.z, z: LOOK.x }

describe('camera limits', () => {
  it('cannot zoom out further than the ground around the hall covers', () => {
    expect(CAM_LIMITS.maxDist).toBe(22) // M: the doubled map needs a little more pull-back
    expect(CAM_LIMITS.minDist).toBe(6)
    expect(clampDist(100)).toBe(22)
    expect(clampDist(1)).toBe(6)
    expect(CAM_LIMITS.initialDist).toBeLessThan(CAM_LIMITS.maxDist * 0.6) // opens close on the keeper
  })
  it('starts on the keeper', () => {
    expect(INITIAL_TARGET).toEqual(START)
  })
})

describe('followStep', () => {
  it('eases the camera towards the keeper and arrives', () => {
    const one = followStep({ x: 0, z: 0 }, { x: 10, z: 0 }, 16)
    expect(one.x).toBeGreaterThan(0)
    expect(one.x).toBeLessThan(10)
    let p = { x: 0, z: 0 }
    for (let t = 0; t < 2000; t += 16) p = followStep(p, { x: 10, z: 4 }, 16)
    expect(Math.hypot(p.x - 10, p.z - 4)).toBeLessThan(0.05)
  })
  it('does not move without time passing or when already there', () => {
    expect(followStep({ x: 1, z: 2 }, { x: 9, z: 9 }, 0)).toEqual({ x: 1, z: 2 })
    expect(followStep({ x: 3, z: 3 }, { x: 3, z: 3 }, 16)).toEqual({ x: 3, z: 3 })
  })
})

describe('keyPanDelta', () => {
  it('moves forward along the camera view for up, and right for right, 0.9 of the distance per second', () => {
    const up = keyPanDelta({ x: 0, y: -1 }, 10, 1000)
    expect(len(up)).toBeCloseTo(9, 6)
    expect(dot(up, LOOK)).toBeGreaterThan(0.99)
    const right = keyPanDelta({ x: 1, y: 0 }, 10, 1000)
    expect(len(right)).toBeCloseTo(9, 6)
    expect(dot(right, RIGHT)).toBeGreaterThan(0.99)
  })
  it('is no faster along a diagonal, and still when no key is held', () => {
    expect(len(keyPanDelta({ x: 1, y: -1 }, 10, 1000))).toBeCloseTo(9, 6)
    expect(keyPanDelta({ x: 0, y: 0 }, 10, 1000)).toEqual({ x: 0, z: 0 })
  })
})

describe('labelScale', () => {
  it('keeps the name tags readable when zoomed out, without growing when zoomed in', () => {
    expect(labelScale(11.5)).toBe(1)
    expect(labelScale(6)).toBe(1)
    expect(labelScale(24)).toBe(1.6)
    expect(labelScale(18)).toBeGreaterThan(1)
    expect(labelScale(18)).toBeLessThan(1.6)
  })
})

describe('the view never leaves the ground', () => {
  it('sees about 14 m ahead and 5 m behind the target from 10 m away (16:9)', () => {
    const f = viewFootprint(10, 16 / 9)
    expect(f.minX).toBeCloseTo(-13.7, 0)
    expect(f.minZ).toBeCloseTo(-13.7, 0)
    expect(f.maxX).toBeCloseTo(5.2, 0)
    expect(f.maxZ).toBeCloseTo(5.2, 0)
  })
  it('keeps the camera target inside the hall', () => {
    expect(clampTarget({ x: 999, z: -999 })).toEqual({ x: HALL_BOUNDS.maxX, z: HALL_BOUNDS.minZ })
    expect(clampTarget({ x: -999, z: 999 })).toEqual({ x: HALL_BOUNDS.minX, z: HALL_BOUNDS.maxZ })
  })
  it('stays inside the ground around the hall from every corner, zoom and screen shape', () => {
    const corners = [HALL_BOUNDS.minX, HALL_BOUNDS.maxX].flatMap((x) => [HALL_BOUNDS.minZ, HALL_BOUNDS.maxZ].map((z) => ({ x, z })))
    for (const c of corners) {
      const t = clampTarget(c)
      for (const dist of [CAM_LIMITS.minDist, CAM_LIMITS.initialDist, CAM_LIMITS.maxDist]) {
        for (const aspect of [1, 16 / 9, 21 / 9]) {
          const f = viewFootprint(dist, aspect)
          expect(t.x + f.minX).toBeGreaterThanOrEqual(HALL_BOUNDS.minX - SKIRT_MARGIN)
          expect(t.x + f.maxX).toBeLessThanOrEqual(HALL_BOUNDS.maxX + SKIRT_MARGIN)
          expect(t.z + f.minZ).toBeGreaterThanOrEqual(HALL_BOUNDS.minZ - SKIRT_MARGIN)
          expect(t.z + f.maxZ).toBeLessThanOrEqual(HALL_BOUNDS.maxZ + SKIRT_MARGIN)
        }
      }
    }
  })
})

describe('keyWalkDelta', () => {
  it('W walks the way the camera looks, D to the right, at the given speed', () => {
    const w = keyWalkDelta({ x: 0, y: -1 }, 2.6, 1000)
    expect(len(w)).toBeCloseTo(2.6, 9)
    expect(dot(w, LOOK)).toBeCloseTo(1, 9)
    expect(dot(keyWalkDelta({ x: 1, y: 0 }, 2.6, 1000), RIGHT)).toBeCloseTo(1, 9)
    expect(dot(keyWalkDelta({ x: 0, y: 1 }, 2.6, 1000), LOOK)).toBeCloseTo(-1, 9)
  })
  it('is no faster on a diagonal, and does not move with no key', () => {
    expect(len(keyWalkDelta({ x: 1, y: -1 }, 2.6, 500))).toBeCloseTo(1.3, 9)
    expect(keyWalkDelta({ x: 0, y: 0 }, 2.6, 500)).toEqual({ x: 0, z: 0 })
  })
  it('goes the same way as the camera pan for the same keys', () => {
    const a = keyWalkDelta({ x: -1, y: -1 }, 1, 1000)
    const b = keyPanDelta({ x: -1, y: -1 }, 10, 1000)
    expect(dot(a, b)).toBeCloseTo(1, 9)
  })
})

describe('zoomStep', () => {
  it('+ moves in and - moves out by the same factor', () => {
    expect(zoomStep(10, 1)).toBeCloseTo(8.5, 9)
    expect(zoomStep(10, -1)).toBeCloseTo(10 / 0.85, 9)
    expect(zoomStep(zoomStep(10, 1), -1)).toBeCloseTo(10, 9)
  })
  it('never goes past the zoom limits', () => {
    expect(zoomStep(CAM_LIMITS.minDist, 1)).toBe(CAM_LIMITS.minDist)
    expect(zoomStep(CAM_LIMITS.maxDist, -1)).toBe(CAM_LIMITS.maxDist)
  })
})
