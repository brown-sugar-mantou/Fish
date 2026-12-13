import type { Zone } from '../data/types'
import type { Ground } from './shop3d/plaza'

export type SceneId = 'tank2d' | 'aquarium3d'

export interface Scene {
  readonly id: SceneId
  mount(container: HTMLElement): void
  start(): void
  stop(): void
  unmount(): void
  /** Call `done` once the scene has drawn its first frame (or given up), so a loading cover can go. Scenes that draw at once need not have it. */
  onReady?(done: () => void): void
  /** Place furniture from the stock (an item id), or leave build mode (null). Scenes without a hall ignore it. */
  setBuildMode?(itemId: string | null): void
  /** Tidy up what is already placed: pick pieces up, move them, put them away. */
  setOrganizeMode?(): void
  /** Lay this tile on plaza cells the player clicks (null leaves the mode). */
  setTileMode?(ground: Ground | null): void
  /** Which fish room the next display tank belongs to. */
  setBuildZone?(zone: Zone): void
  /** Walk the keeper to a world coordinate and follow them with the camera. */
  goTo?(x: number, z: number): void
  /** Rebuild the 3D keeper model after customizing appearance in CharacterCreator3D. */
  reloadKeeper3D?(): void
  /** Trigger a 20-second Aquarium Show (visitors cheer/photo + box-office coin bonus). */
  startShow?(): void
  /** Override 3D day/night clock preview (auto, dawn, day, sunset, night). */
  setTimeOverride?(mode: 'auto' | 'dawn' | 'day' | 'sunset' | 'night'): void
  /** Toggle closing hours in 3D hall (visitors smoothly exit via entrance & CLOSED sign appears). */
  setBusinessClosed?(closed: boolean): void
  /** Switch 3D rendering quality preset ('smooth' disables shadows & lowers DPR; 'high' enables static 1536 shadows). */
  setQuality?(mode: 'smooth' | 'high'): void
}
