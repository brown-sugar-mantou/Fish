import { describe, expect, it } from 'vitest'
import { JELLY_DURATION, jellyPose } from '../../src/scenes/shop3d/jelly'

describe('jelly motion', () => {
  it('drops a piece in from above and squashes it as it lands', () => {
    expect(jellyPose('drop', 0).lift).toBeGreaterThan(0.3)
    const landed = jellyPose('drop', 0.15)
    expect(landed.lift).toBe(0)
    expect(landed.sy).toBeLessThan(0.85)
    expect(landed.sxz).toBeGreaterThan(1)
  })
  it('bounces back taller than at rest before settling', () => {
    const ys = Array.from({ length: 60 }, (_, i) => jellyPose('drop', 0.15 + (i / 60) * 0.5).sy)
    expect(Math.max(...ys)).toBeGreaterThan(1.05)
  })
  it('keeps the volume while it squashes and stretches', () => {
    for (const t of [0.05, 0.2, 0.3, 0.5]) {
      const p = jellyPose('drop', t)
      expect(p.sy * p.sxz * p.sxz).toBeCloseTo(1, 5)
    }
  })
  it('ends exactly at rest for both motions', () => {
    for (const kind of ['drop', 'poke'] as const) {
      expect(jellyPose(kind, JELLY_DURATION[kind])).toEqual({ lift: 0, sxz: 1, sy: 1 })
      const near = jellyPose(kind, JELLY_DURATION[kind] - 0.01)
      expect(Math.abs(near.sy - 1)).toBeLessThan(0.02)
      expect(near.lift).toBe(0)
    }
  })
  it('gives a tap a short squeeze that stays on the floor', () => {
    const p = jellyPose('poke', 0.02)
    expect(p.sy).toBeLessThan(1)
    expect(p.lift).toBe(0)
  })
})
