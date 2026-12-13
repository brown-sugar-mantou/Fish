import type { Scene, SceneId } from './types'

type OptionalMethod = Exclude<keyof Scene, 'id' | 'mount' | 'start' | 'stop' | 'unmount' | 'onReady'>

export interface LazySceneOptions {
  /** Show something in `container` while the scene's code downloads; returns how to take it away again. */
  placeholder?: (container: HTMLElement) => () => void
  /** The scene's code could not be loaded (offline, a stale deploy...). Called at most once, never after unmount. */
  failed?: (error: unknown) => void
}

/**
 * A scene whose code is fetched only when it is first mounted, so a heavy scene (three.js and the 3D hall) stays out
 * of the first download and the page shows before it arrives. Calls made while it loads are kept (the latest of each
 * kind, in order) and handed to the real scene once it is up.
 */
export class LazyScene implements Scene {
  private inner: Scene | null = null
  private container: HTMLElement | null = null
  private removePlaceholder: (() => void) | null = null
  private running = false
  private disposed = false
  private readonly queued = new Map<OptionalMethod, unknown[]>()

  constructor(
    readonly id: SceneId,
    private readonly load: () => Promise<Scene>,
    private readonly opts: LazySceneOptions = {},
  ) {}

  mount(container: HTMLElement): void {
    this.container = container
    this.removePlaceholder = this.opts.placeholder?.(container) ?? null
    this.load().then(
      (scene) => this.ready(scene),
      (e) => {
        if (this.disposed) return
        console.warn(`scene ${this.id} failed to load`, e)
        this.opts.failed?.(e)
      },
    )
  }

  private ready(scene: Scene): void {
    if (this.disposed || !this.container) return
    scene.mount(this.container)
    this.inner = scene
    // keep the loading card up until the scene has something to show (the 3D hall still fetches its models)
    if (scene.onReady) scene.onReady(() => { if (this.inner === scene) this.clearPlaceholder() })
    else this.clearPlaceholder()
    for (const [name, args] of this.queued) (scene[name] as ((...a: unknown[]) => void) | undefined)?.(...args)
    this.queued.clear()
    if (this.running) scene.start()
  }

  start(): void {
    this.running = true
    this.inner?.start()
  }

  stop(): void {
    this.running = false
    this.inner?.stop()
  }

  unmount(): void {
    this.disposed = true
    this.running = false
    this.clearPlaceholder()
    this.inner?.unmount()
    this.inner = null
    this.container = null
    this.queued.clear()
  }

  /** Whether the real scene is up (its code arrived and it was mounted). */
  loaded(): boolean {
    return this.inner !== null
  }

  private clearPlaceholder(): void {
    this.removePlaceholder?.()
    this.removePlaceholder = null
  }

  private call(name: OptionalMethod, args: unknown[]): void {
    if (this.inner) {
      ;(this.inner[name] as ((...a: unknown[]) => void) | undefined)?.(...args)
      return
    }
    if (this.disposed) return
    this.queued.delete(name) // re-inserting moves it to the end, so replay keeps the order of the latest calls
    this.queued.set(name, args)
  }

  setBuildMode(...args: Parameters<NonNullable<Scene['setBuildMode']>>): void { this.call('setBuildMode', args) }
  setOrganizeMode(): void { this.call('setOrganizeMode', []) }
  setTileMode(...args: Parameters<NonNullable<Scene['setTileMode']>>): void { this.call('setTileMode', args) }
  setBuildZone(...args: Parameters<NonNullable<Scene['setBuildZone']>>): void { this.call('setBuildZone', args) }
  goTo(...args: Parameters<NonNullable<Scene['goTo']>>): void { this.call('goTo', args) }
  reloadKeeper3D(): void { this.call('reloadKeeper3D', []) }
  startShow(): void { this.call('startShow', []) }
  setTimeOverride(...args: Parameters<NonNullable<Scene['setTimeOverride']>>): void { this.call('setTimeOverride', args) }
  setBusinessClosed(...args: Parameters<NonNullable<Scene['setBusinessClosed']>>): void { this.call('setBusinessClosed', args) }
  setQuality(...args: Parameters<NonNullable<Scene['setQuality']>>): void { this.call('setQuality', args) }
}

/** A plain "loading" card in the hall's colours, laid over the scene until it has drawn its first frame. */
export function loadingPlaceholder(text: string): (container: HTMLElement) => () => void {
  return (container) => {
    const el = document.createElement('div')
    el.setAttribute('role', 'status')
    el.style.cssText =
      'position:absolute;inset:0;z-index:1;pointer-events:none;display:flex;align-items:center;justify-content:center;color:var(--ink);font:600 15px system-ui;' +
      'background:linear-gradient(180deg,#bfe3f2 0%,#dff1f2 55%,#f3ecd9 100%)'
    el.textContent = text
    container.appendChild(el)
    return () => el.remove()
  }
}
