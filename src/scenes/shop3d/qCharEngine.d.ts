import type * as THREE from 'three'

export type QCharAction =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'wave'
  | 'talk'
  | 'photo'
  | 'admire'
  | 'guide'
  | 'cheer'
  | 'doze'
  | 'feed'
  | 'pet'
  | 'drink'
  | 'look_up'

export interface QCharConfig {
  id?: string
  name?: string
  role?: string
  bodyType?: string
  skinColor?: string
  eyeStyle?: string
  mouthStyle?: string
  blush?: boolean
  freckles?: boolean
  hairStyle?: string
  hairColor?: string
  hatStyle?: string
  hatColor?: string
  glasses?: string
  mustache?: boolean
  outfitStyle?: string
  shirtColor?: string
  pantsColor?: string
  accentColor?: string
  shoeColor?: string
  accessory?: string
  prop?: string
  mood?: string
  [key: string]: unknown
}

export interface QCharRig {
  root: THREE.Group
  joints: Record<string, THREE.Object3D | null>
  mixer: THREE.AnimationMixer
  actions: Record<string, THREE.AnimationAction>
  _currentAction: string | null
  _blinkTimer: number
  /** Give a short jelly squeeze (when tapped). */
  poke(): void
  dispose(): void
}

export interface QCharCatalogItem {
  id: string
  label: string
  unlock: 'free' | 'shop'
}

export const QCharEngine: {
  PRESETS: QCharConfig[]
  CATALOG: Record<string, QCharCatalogItem[]>
  build(THREE_REF: typeof THREE | undefined, config: QCharConfig, lod?: 'high' | 'game'): QCharRig
  animate(rig: QCharRig, actionName?: QCharAction | string, time?: number, dt?: number): void
}
