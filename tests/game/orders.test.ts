import { describe, it, expect } from 'vitest'
import { ORDERS, STAR_AT, claimOrder, orderStatus, starsFor, starProgress } from '../../src/game/orders'
import { EconomyError } from '../../src/game/economy'
import { claimGoal } from '../../src/game/goals'
import { SPECIES } from '../../src/data/species'
import { createFish } from '../../src/sim/fish'
import { parseSave } from '../../src/storage/migrate'
import { Game } from '../../src/game/game'
import { NOW, sampleSave } from '../helpers'

const HOUR = 3_600_000
const zoneFish = (zone: string, n: number, shown = true) =>
  SPECIES.filter((s) => s.zone === zone && s.kind === 'original').slice(0, n).map((s, i) => ({ ...createFish(`${zone}${i}`, s.id, 'adult'), shown }))
const order = (id: string) => ORDERS.find((o) => o.id === id)!
const code = (fn: () => unknown) => {
  try { fn() } catch (e) { return (e as EconomyError).code }
  return null
}

describe('stars', () => {
  it('start at one and rise with reputation', () => {
    expect(starsFor(0)).toBe(1)
    expect(starsFor(STAR_AT[1] - 1)).toBe(1)
    expect(starsFor(STAR_AT[1])).toBe(2)
    expect(starsFor(STAR_AT[4])).toBe(5)
    expect(starsFor(99999)).toBe(5)
  })
  it('shows how far to the next star, and nothing at the top', () => {
    expect(starProgress(0)).toEqual({ stars: 1, have: 0, need: STAR_AT[1] })
    expect(starProgress(STAR_AT[1] + 3)).toMatchObject({ stars: 2, have: 3, need: STAR_AT[2] - STAR_AT[1] })
    expect(starProgress(STAR_AT[4])).toMatchObject({ stars: 5, have: 0, need: 0 })
  })
})

describe('order list', () => {
  it('has unique ids and sane rewards', () => {
    expect(new Set(ORDERS.map((o) => o.id)).size).toBe(ORDERS.length)
    for (const o of ORDERS) {
      expect(o.coins).toBeGreaterThan(0)
      expect(o.rep).toBeGreaterThan(0)
      expect(o.minStars).toBeGreaterThanOrEqual(1)
      expect(o.minStars).toBeLessThanOrEqual(5)
    }
  })
  it('is not already done on a save with nothing on display', () => {
    const s = { ...sampleSave(), fish: [] }
    for (const o of ORDERS) expect(orderStatus(s, o, NOW).done, o.id).toBe(false)
  })
})

describe('order progress', () => {
  it('the coral class counts different species on display in the coral tank only', () => {
    const o = order('school_trip')
    const s = { ...sampleSave(), fish: [...zoneFish('coral', 2), ...zoneFish('freshwater', 5)] }
    expect(orderStatus(s, o, NOW)).toMatchObject({ have: 2, done: false })
    const s3 = { ...sampleSave(), fish: zoneFish('coral', 3) }
    expect(orderStatus(s3, o, NOW).done).toBe(true)
  })
  it('fish that are not on display do not count', () => {
    const s = { ...sampleSave(), fish: zoneFish('coral', 4, false) }
    expect(orderStatus(s, order('school_trip'), NOW).have).toBe(0)
  })
  it('the restock order counts pearls', () => {
    const s = { ...sampleSave(), inventory: { pearl: 3 } }
    expect(orderStatus(s, order('pearl_restock'), NOW)).toMatchObject({ have: 3, done: true })
  })
})

describe('locks and cooldown', () => {
  it('is locked until the stars are there', () => {
    const o = order('blue_jelly')
    const s = { ...sampleSave(), fish: zoneFish('deepsea', 3), reputation: 0 }
    expect(orderStatus(s, o, NOW)).toMatchObject({ locked: true, done: true })
    expect(orderStatus({ ...s, reputation: STAR_AT[o.minStars - 1] }, o, NOW).locked).toBe(false)
  })
  it('cools down after being claimed', () => {
    const o = order('school_trip')
    const s = { ...sampleSave(), fish: zoneFish('coral', 3), orderDoneAt: { school_trip: NOW } }
    expect(orderStatus(s, o, NOW + HOUR)).toMatchObject({ cooling: true, readyAt: NOW + o.cooldownMs })
    expect(orderStatus(s, o, NOW + o.cooldownMs).cooling).toBe(false)
  })
})

describe('claimOrder', () => {
  const ready = () => ({ ...sampleSave(), fish: zoneFish('coral', 3) })
  it('pays coins and reputation and starts the cooldown', () => {
    const o = order('school_trip')
    const s = ready()
    const out = claimOrder(s, 'school_trip', NOW)
    expect(out.player.coins).toBe(s.player.coins + o.coins)
    expect(out.reputation).toBe(s.reputation + o.rep)
    expect(out.orderDoneAt.school_trip).toBe(NOW)
    expect(s.reputation).toBe(0)
  })
  it('cannot be claimed twice in a row', () => {
    const once = claimOrder(ready(), 'school_trip', NOW)
    expect(code(() => claimOrder(once, 'school_trip', NOW + 1))).toBe('cooling')
    expect(() => claimOrder(once, 'school_trip', NOW + order('school_trip').cooldownMs)).not.toThrow()
  })
  it('refuses when the work is not done, when locked, and an unknown id', () => {
    expect(code(() => claimOrder({ ...sampleSave(), fish: [] }, 'school_trip', NOW))).toBe('not-done')
    expect(code(() => claimOrder({ ...sampleSave(), fish: zoneFish('deepsea', 3) }, 'blue_jelly', NOW))).toBe('locked')
    expect(code(() => claimOrder(sampleSave(), 'nope', NOW))).toBe('not-found')
  })
  it('the restock order takes the pearls it asked for', () => {
    const o = order('pearl_restock')
    const s = { ...sampleSave(), inventory: { pearl: 4 } }
    const out = claimOrder(s, 'pearl_restock', NOW)
    const left = Object.values(out.inventory).reduce((a, b) => a + b, 0)
    expect(left).toBe(4 - o.need)
    expect(out.player.coins).toBe(s.player.coins + o.coins)
  })
})

describe('goals add to the reputation', () => {
  it('claiming a goal gives a little reputation', () => {
    const s = { ...sampleSave(), decor: [{ uid: 'd', itemId: 'decor_fw_marimo', zone: 'freshwater' as const, x: 0.5, y: 0.9 }] }
    expect(claimGoal(s, 'decor_1').reputation).toBeGreaterThan(0)
  })
})

describe('saving', () => {
  it('gives an old save no reputation and no finished orders, and rejects junk', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    delete raw.reputation
    delete raw.orderDoneAt
    const out = parseSave(raw)
    expect(out.reputation).toBe(0)
    expect(out.orderDoneAt).toEqual({})
    raw.reputation = 12
    raw.orderDoneAt = { school_trip: 5 }
    expect(parseSave(raw)).toMatchObject({ reputation: 12, orderDoneAt: { school_trip: 5 } })
    raw.orderDoneAt = { school_trip: 'x' }
    expect(() => parseSave(raw)).toThrow()
  })
  it('snapshot copies the order times', () => {
    const g = new Game({ ...sampleSave(), orderDoneAt: { school_trip: 5 } }, NOW)
    const snap = g.snapshot(NOW)
    expect(snap.orderDoneAt).toEqual({ school_trip: 5 })
    expect(snap.orderDoneAt).not.toBe(g.save.orderDoneAt)
  })
})
