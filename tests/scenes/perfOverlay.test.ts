import { describe, expect, it } from 'vitest'
import { perfOverlayWanted, perfText } from '../../src/scenes/shop3d/perfOverlay'

describe('?perf=1 readout', () => {
  it('only turns on with the perf parameter', () => {
    expect(perfOverlayWanted('?perf=1')).toBe(true)
    expect(perfOverlayWanted('?x=1')).toBe(false)
  })
  it('shows fps, the slowest frame and draw calls', () => {
    const s = { frames: 30, worstMs: 41.6, calls: 120, triangles: 250_000, dpr: 1.5 }
    expect(perfText(s, 500)).toContain('FPS 60')
    expect(perfText(s, 500)).toContain('最慢 42 ms')
    expect(perfText(s, 500)).toContain('繪製 120 次')
  })
})
