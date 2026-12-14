/**
 * A small corner readout for checking speed on a real machine: open the game with ?perf=1.
 * Shows frames per second, the slowest frame of the last half second, draw calls and triangles of
 * the hall. The readout stops changing while a sheet is open, because the hall stops drawing then.
 */
export function perfOverlayWanted(search: string): boolean {
  return new URLSearchParams(search).has('perf')
}

export interface PerfSample {
  frames: number
  worstMs: number
  calls: number
  triangles: number
  dpr: number
}

export function perfText(s: PerfSample, spanMs: number): string {
  const fps = spanMs > 0 ? (s.frames * 1000) / spanMs : 0
  return `FPS ${fps.toFixed(0)}  最慢 ${s.worstMs.toFixed(0)} ms\n繪製 ${s.calls} 次  ${(s.triangles / 1000).toFixed(0)}k 三角形\nDPR ${s.dpr.toFixed(2)}`
}

export class PerfOverlay {
  private readonly el: HTMLDivElement
  private since = performance.now()
  private last = 0
  private sample: PerfSample = { frames: 0, worstMs: 0, calls: 0, triangles: 0, dpr: 1 }

  constructor(host: HTMLElement) {
    this.el = document.createElement('div')
    this.el.style.cssText =
      'position:absolute;left:8px;bottom:8px;z-index:5;padding:6px 9px;border-radius:10px;background:rgba(20,40,60,.72);color:#fff;font:12px/1.45 ui-monospace,monospace;white-space:pre;pointer-events:none'
    host.appendChild(this.el)
  }

  /** One drawn frame; info is renderer.info.render right after the draw. */
  frame(now: number, info: { calls: number; triangles: number }, dpr: number): void {
    if (this.last) this.sample.worstMs = Math.max(this.sample.worstMs, now - this.last)
    this.last = now
    this.sample.frames++
    this.sample.calls = info.calls
    this.sample.triangles = info.triangles
    this.sample.dpr = dpr
    this.flush(now)
  }

  private flush(now: number): void {
    const span = now - this.since
    if (span < 500) return
    this.el.textContent = perfText(this.sample, span)
    this.since = now
    this.sample = { ...this.sample, frames: 0, worstMs: 0 }
  }

  dispose(): void {
    this.el.remove()
  }
}
