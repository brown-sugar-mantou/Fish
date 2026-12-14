import { describe, it, expect } from 'vitest'
import { buildHint, describeEconomyError, newFishId } from '../../src/game/shopActions'
import { EconomyError, type EconomyErrorCode } from '../../src/game/economy'

describe('describeEconomyError', () => {
  it('explains every economy error in plain Chinese', () => {
    const expected: Record<EconomyErrorCode, string> = {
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
    for (const [code, text] of Object.entries(expected)) {
      expect(describeEconomyError(new EconomyError(code as EconomyErrorCode))).toBe(text)
    }
  })

  it('does not leak other errors to the player', () => {
    expect(describeEconomyError(new Error('TypeError: x is undefined'))).toBe('發生錯誤，請再試一次')
    expect(describeEconomyError('weird')).toBe('發生錯誤，請再試一次')
  })
})

describe('newFishId', () => {
  it('starts with f and differs even when called twice in the same millisecond with the same random', () => {
    const a = newFishId(1_800_000_000_000, () => 0.5)
    const b = newFishId(1_800_000_000_000, () => 0.5)
    expect(a.startsWith('f')).toBe(true)
    expect(a).not.toBe(b)
  })
})

describe('buildHint', () => {
  it("maps 'blocked' to 「這裡擺不下，會擋住路」 and 'bad-mount' to 「這個掛點不能掛這件」", () => {
    expect(buildHint('blocked')).toBe('這裡擺不下，會擋住路')
    expect(buildHint('bad-mount')).toBe('這個掛點不能掛這件')
  })
  it('has nothing to say when the spot is fine', () => {
    expect(buildHint('ok')).toBe('')
  })
})
