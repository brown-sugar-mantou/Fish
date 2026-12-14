import { EconomyError } from './economy'

const MESSAGES: Record<EconomyError['code'], string> = {
  poor: '金幣不夠',
  'not-for-sale': '這種魚不能購買',
  'no-stock': '庫存不足',
  full: '這個魚缸放不下了',
  'full-stomach': '已經吃飽了',
  'not-found': '找不到這個項目',
  'few-pearls': '珍珠不夠',
  owned: '已經有了',
  'not-done': '目標還沒完成',
  claimed: '已經領過了',
  'display-full': '這區展廳已經滿了，先把一條魚撈回缸裡',
  'too-young': '還是魚卵，孵出來再展出',
  locked: '口碑星等還不夠',
  cooling: '這個委託要過一陣子才會再來',
  'market-open': '市集已經開張了',
  'need-stars': '口碑星等還不夠，要 ★3 才能開市集',
  'furniture-limit': '家具已滿 60 件',
  blocked: '這裡擺不下，會擋住路',
  'bad-mount': '這個掛點不能掛這件',
  'cap-in-use': '這個缸還有魚在展出，先收回魚',
  'tank-limit': '展示缸最多 8 個',
  'bad-zone': '要先選這個缸放哪一區的魚',
}

/** A message a player can read for anything an action threw. */
export function describeEconomyError(e: unknown): string {
  return e instanceof EconomyError ? MESSAGES[e.code] : '發生錯誤，請再試一次'
}

/** What to tell the player about a spot the placement rules judged: nothing when it is fine. */
export function buildHint(result: 'ok' | 'blocked' | 'bad-mount'): string {
  if (result === 'ok') return ''
  return MESSAGES[result]
}

let sequence = 0

/** A new id for a fish or a placed decoration. The counter keeps two calls in one millisecond apart. */
export function newFishId(now: number, random: () => number = Math.random): string {
  sequence = (sequence + 1) % 1_679_616 // 36^4
  const noise = Math.floor(random() * 1_679_616)
  return `f${now.toString(36)}${sequence.toString(36).padStart(4, '0')}${noise.toString(36).padStart(4, '0')}`
}
