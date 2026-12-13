import { describe, it, expect, vi } from 'vitest'
import { LazyScene } from '../../src/scenes/lazyScene'
import type { Scene } from '../../src/scenes/types'

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function fakeScene(log: string[]): Scene {
  return {
    id: 'aquarium3d',
    mount: () => log.push('mount'),
    start: () => log.push('start'),
    stop: () => log.push('stop'),
    unmount: () => log.push('unmount'),
    setQuality: (m) => log.push(`quality:${m}`),
    setBusinessClosed: (c) => log.push(`closed:${c}`),
    goTo: (x, z) => log.push(`goTo:${x},${z}`),
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0))
const container = {} as HTMLElement

describe('LazyScene', () => {
  it('shows the placeholder until the scene arrives, then mounts and starts it', async () => {
    const log: string[] = []
    const d = deferred<Scene>()
    const lazy = new LazyScene('aquarium3d', () => d.promise, {
      placeholder: () => {
        log.push('placeholder')
        return () => log.push('placeholder gone')
      },
    })
    lazy.mount(container)
    lazy.start()
    expect(log).toEqual(['placeholder'])
    expect(lazy.loaded()).toBe(false)
    d.resolve(fakeScene(log))
    await flush()
    expect(log).toEqual(['placeholder', 'mount', 'placeholder gone', 'start'])
    expect(lazy.loaded()).toBe(true)
  })

  it('keeps the placeholder until a scene with onReady has drawn its first frame', async () => {
    const log: string[] = []
    const d = deferred<Scene>()
    let ready: (() => void) | null = null
    const lazy = new LazyScene('aquarium3d', () => d.promise, { placeholder: () => () => log.push('placeholder gone') })
    lazy.mount(container)
    d.resolve({ ...fakeScene(log), onReady: (done) => { ready = done } })
    await flush()
    expect(log).toEqual(['mount'])
    ready!()
    expect(log).toEqual(['mount', 'placeholder gone'])
  })

  it('does not start a scene that was stopped while it loaded', async () => {
    const log: string[] = []
    const d = deferred<Scene>()
    const lazy = new LazyScene('aquarium3d', () => d.promise)
    lazy.mount(container)
    lazy.start()
    lazy.stop()
    d.resolve(fakeScene(log))
    await flush()
    expect(log).toEqual(['mount'])
    lazy.start()
    expect(log).toEqual(['mount', 'start'])
  })

  it('replays the latest of each call made while loading, in order', async () => {
    const log: string[] = []
    const d = deferred<Scene>()
    const lazy = new LazyScene('aquarium3d', () => d.promise)
    lazy.mount(container)
    lazy.setQuality('high')
    lazy.setBusinessClosed(true)
    lazy.setQuality('smooth')
    lazy.startShow() // the fake has no startShow: skipped quietly
    d.resolve(fakeScene(log))
    await flush()
    expect(log).toEqual(['mount', 'closed:true', 'quality:smooth'])
    lazy.goTo(1, 2)
    expect(log.at(-1)).toBe('goTo:1,2')
  })

  it('never mounts a scene that arrives after unmount', async () => {
    const log: string[] = []
    const d = deferred<Scene>()
    const lazy = new LazyScene('aquarium3d', () => d.promise, { placeholder: () => () => log.push('placeholder gone') })
    lazy.mount(container)
    lazy.start()
    lazy.unmount()
    d.resolve(fakeScene(log))
    await flush()
    expect(log).toEqual(['placeholder gone'])
  })

  it('reports a failed load once, and not after unmount', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const failed = vi.fn()
    const a = deferred<Scene>()
    new LazyScene('aquarium3d', () => a.promise, { failed }).mount(container)
    a.reject(new Error('offline'))
    await flush()
    expect(failed).toHaveBeenCalledTimes(1)

    const b = deferred<Scene>()
    const gone = new LazyScene('aquarium3d', () => b.promise, { failed })
    gone.mount(container)
    gone.unmount()
    b.reject(new Error('offline'))
    await flush()
    expect(failed).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})
