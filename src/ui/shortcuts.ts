import type { SceneId } from '../scenes/types'

export type ShortcutAction = 'tank2d' | 'aquarium3d' | 'build' | 'orders' | 'memorial' | 'backup' | 'help' | 'close'

export interface ShortcutContext {
  /** A text field has the keyboard. */
  typing: boolean
  /** A sheet or dialog is open. */
  overlay: boolean
  scene: SceneId
  /** The 3D hall is in build mode. */
  building: boolean
}

/**
 * What a key press does at page level. The keys of the 3D hall itself (W A S D E F, arrows, + -, and R Z Delete while
 * building) are handled by the scene and never appear here.
 */
export function shortcutFor(key: string, ctx: ShortcutContext): ShortcutAction | null {
  if (ctx.typing) return null
  const k = key.length === 1 ? key.toLowerCase() : key
  if (k === 'Escape') return ctx.overlay ? 'close' : null
  if (k === '?') return 'help'
  if (ctx.overlay) return null
  switch (k) {
    case '1': return 'tank2d'
    case '2': return 'aquarium3d'
    case 'b': return ctx.scene === 'aquarium3d' && !ctx.building ? 'build' : null
    case 'o': return 'orders'
    case 'm': return 'memorial'
    case 'k': return 'backup'
    default: return null
  }
}

/** The keys the help sheet lists: [keys, what they do]. */
export const KEY_HELP: readonly { group: string; rows: readonly (readonly [string, string])[] }[] = [
  {
    group: '3D 水族館',
    rows: [
      ['W A S D', '館長走路（方向跟著鏡頭）'],
      ['Shift', '按住跑步'],
      ['E ／ 空白鍵', '與附近的東西互動'],
      ['方向鍵', '平移鏡頭'],
      ['F', '鏡頭回到館長身上'],
      ['＋ ／ －　滑鼠滾輪', '拉近 ／ 拉遠'],
      ['點地面', '走到那裡（也可以點東西）'],
    ],
  },
  {
    group: '佈置模式',
    rows: [
      ['R', '轉向'],
      ['Z', '切換魚缸放哪一區的魚'],
      ['Delete', '把拿著的家具收起來'],
      ['Esc', '放開 ／ 離開佈置'],
    ],
  },
  {
    group: '任何時候',
    rows: [
      ['1 ／ 2', '2D 魚缸 ／ 3D 水族館'],
      ['B', '佈置（在 3D 水族館）'],
      ['O', '任務（委託）'],
      ['M', '圖鑑'],
      ['K', '存檔'],
      ['?', '這份說明'],
      ['Esc', '關閉視窗'],
    ],
  },
]
