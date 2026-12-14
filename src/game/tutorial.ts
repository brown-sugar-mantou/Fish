import type { SaveData } from '../storage/types'

export interface TutorialStepDef {
  step: number
  title: string
  desc: string
  actionHint: string
  reward: number
  /** Which top-bar / UI capabilities are unlocked during this step. */
  allow: readonly ('character' | 'build' | 'tank2d' | 'shop')[]
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    step: 1,
    title: '歡迎成為水族館館長！',
    desc: '先為你的水族館取個響亮的名字，並挑選一位館長頭像吧！大門拱門招牌也會自動換上你的館名。',
    actionHint: '完成創角視窗並點擊「開始」',
    reward: 100,
    allow: ['character'],
  },
  {
    step: 2,
    title: '親手擺放第一座展示缸',
    desc: '我們送了你新手建館禮包！請點上方「佈置」按鈕，從下方選取「迷你桌缸」拖拉擺放到廣場上（滾輪或 Q/E/R 可 360° 旋轉）。',
    actionHint: '點「佈置」→ 擺放 1 座展示缸',
    reward: 80,
    allow: ['build'],
  },
  {
    step: 3,
    title: '妝點水族館門面',
    desc: '再從新手包裡選一件「海濱繡球棕櫚盆栽」或「水母發光地燈」擺在園區裡，試試用滾輪 360° 調整最漂亮的角度！',
    actionHint: '在「佈置」模式再擺放 1 件設施或造景',
    reward: 80,
    allow: ['build'],
  },
  {
    step: 4,
    title: '進入 2D 魚缸認識魚群',
    desc: '館內已經有幾條可愛的小魚在等你囉！點左下角的「地圖」，再點「淡水缸」進去看看牠們（之後也可以直接走到展間）。',
    actionHint: '點左下角「地圖」→「淡水缸」',
    reward: 50,
    allow: ['tank2d'],
  },
  {
    step: 5,
    title: '第一次餵食魚群',
    desc: '魚缸底部的「照顧」上方有一排飼料，選「普通飼料」拿在手上，再點魚缸就能灑下飼料，吸引魚群游過來吃！',
    actionHint: '「照顧」→ 選「普通飼料」→ 點魚 1 次',
    reward: 60,
    allow: ['tank2d'],
  },
  {
    step: 6,
    title: '點魚收金幣',
    desc: '成魚會持續產出金幣！在「照顧」選「空手」，點一下游動的魚，收取你的第一筆營運收入。（拿著飼料點魚也會順便收）',
    actionHint: '「照顧」→「空手」→ 點魚 1 次',
    reward: 80,
    allow: ['tank2d'],
  },
  {
    step: 7,
    title: '前往商店擴充你的海生館',
    desc: '最後一步！打開「🛍 商店」逛逛全新的水族館設施、場景模組與魚種。完成後就正式開館，解除所有新手限制！',
    actionHint: '點擊頂部「🛍 商店」打開商店',
    reward: 150,
    allow: ['shop'],
  },
]

export function activeTutorialStep(save: SaveData): TutorialStepDef | null {
  const s = save.tutorialStep
  if (!s || s === 'done') return null
  return TUTORIAL_STEPS.find((t) => t.step === s) ?? null
}

export function advanceTutorial(save: SaveData): SaveData {
  const cur = activeTutorialStep(save)
  if (!cur) return save
  const next = cur.step >= TUTORIAL_STEPS.length ? 'done' : cur.step + 1
  return {
    ...save,
    player: { ...save.player, coins: save.player.coins + cur.reward },
    tutorialStep: next,
  }
}

/** Satiety the starter fish are brought down to so the feeding step can actually be done (feeding is refused at 95+). */
export const TUTORIAL_HUNGRY_SATIETY = 60
/** Coins waiting in each adult fish's pool for the collecting step (only whole coins can be collected). */
export const TUTORIAL_COIN_POOL = 3

/**
 * Get the save ready for a step that depends on the fish's state: hungry fish for the feeding
 * step, a coin waiting for the collecting step. Never makes anything worse than it already is.
 */
export function prepareTutorialStep(save: SaveData, step: number): SaveData {
  if (step === 5) {
    return { ...save, fish: save.fish.map((f) => ({ ...f, satiety: Math.min(f.satiety, TUTORIAL_HUNGRY_SATIETY) })) }
  }
  if (step === 6) {
    return { ...save, fish: save.fish.map((f) => (f.stage === 'adult' ? { ...f, coinPool: Math.max(f.coinPool, TUTORIAL_COIN_POOL) } : f)) }
  }
  return save
}
