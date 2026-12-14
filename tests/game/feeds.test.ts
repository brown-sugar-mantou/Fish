import { describe, it, expect } from 'vitest'
import { FOODS, PEARL, getItem } from '../../src/data/items'
import { SIM_CONFIG } from '../../src/sim/config'
import { createFish, growBy, tickFish } from '../../src/sim/fish'
import { autoFeed, buyItem, feedFish, EconomyError } from '../../src/game/economy'
import { AUTO_FEEDER_ID } from '../../src/data/items'
import { parseSave } from '../../src/storage/migrate'
import { NOW, sampleSave } from '../helpers'

const MIN = 60_000
const hungry = (id: string, speciesId = 1, extra = {}) => ({ ...createFish(id, speciesId, 'adult'), satiety: 10, ...extra })
const code = (fn: () => unknown) => {
  try { fn() } catch (e) { return (e as EconomyError).code }
  return null
}

describe('food list', () => {
  it('has three foods: basic, grow and the special mix', () => {
    expect(FOODS.map((f) => f.id)).toEqual(['food_basic', 'food_grow', 'food_special'])
    for (const old of ['food_shrimp', 'food_sparkle', 'food_jelly', 'feed_spotlight', 'feed_vitality']) expect(getItem(old), old).toBeUndefined()
  })
  it('only the special mix costs pearls', () => {
    expect(FOODS.filter((f) => f.pearlPrice).map((f) => f.id)).toEqual(['food_special'])
  })
})

describe('buying the special mix with pearls', () => {
  it('takes the pearls and leaves the coins alone', () => {
    const s = { ...sampleSave(), inventory: { [PEARL.id]: 3 } }
    const out = buyItem(s, 'food_special')
    expect(out.inventory).toEqual({ [PEARL.id]: 1, food_special: 1 })
    expect(out.player.coins).toBe(s.player.coins)
  })
  it('refuses without enough pearls, even with plenty of coins', () => {
    const s = { ...sampleSave(), player: { ...sampleSave().player, coins: 9999 }, inventory: { [PEARL.id]: 1 } }
    expect(code(() => buyItem(s, 'food_special'))).toBe('few-pearls')
  })
  it('everyday foods still cost coins', () => {
    const out = buyItem(sampleSave(), 'food_grow')
    expect(out.player.coins).toBe(sampleSave().player.coins - 15)
    expect(out.inventory.food_grow).toBe(1)
  })
})

describe('growBy', () => {
  it('moves a young fish forward and rolls over into the next stage', () => {
    const f = createFish('a', 1, 'fry')
    const out = growBy(f, SIM_CONFIG.stageMs.fry + 1000)
    expect(out.stage).toBe('juvenile')
    expect(out.stageElapsedMs).toBe(1000)
  })
  it('does nothing to an adult and never changes satiety or age', () => {
    const adult = createFish('a', 1, 'adult')
    expect(growBy(adult, 10 * MIN)).toEqual(adult)
    const fry = createFish('b', 1, 'fry')
    const out = growBy(fry, 3 * MIN)
    expect(out.satiety).toBe(fry.satiety)
    expect(out.ageMs).toBe(fry.ageMs)
  })
})

describe('feeding with effects', () => {
  it('grow food speeds up growth', () => {
    const s = { ...sampleSave(), fish: [{ ...createFish('a', 1, 'fry'), satiety: 10 }], inventory: { food_grow: 1 } }
    const out = feedFish(s, 'a', 'food_grow', NOW)
    expect(out.fish[0].stageElapsedMs).toBeGreaterThan(0)
  })
  it('the special mix makes the fish earn more for a while, and the boost wears off', () => {
    const s = { ...sampleSave(), fish: [hungry('a')], inventory: { food_special: 1 } }
    const out = feedFish(s, 'a', 'food_special', NOW)
    expect(out.fish[0].shine).toEqual({ mult: 1.5, until: NOW + 30 * MIN })
    expect(out.inventory.food_special).toBeUndefined()
    const boosted = tickFish({ ...out.fish[0], satiety: 100 }, MIN, NOW + MIN, 1e-4)
    const plain = tickFish({ ...createFish('a', 1, 'adult'), satiety: 100 }, MIN, NOW + MIN, 1e-4)
    expect(boosted.coinPool).toBeCloseTo(plain.coinPool * 1.5, 6)
    const later = tickFish({ ...out.fish[0], satiety: 100 }, MIN, NOW + 31 * MIN, 1e-4)
    expect(later.coinPool).toBeCloseTo(plain.coinPool, 6)
  })
})

describe('auto feeder', () => {
  it('only uses the everyday foods and never spends the special mix', () => {
    const s = { ...sampleSave(), fish: [hungry('a')], inventory: { [AUTO_FEEDER_ID]: 1, food_special: 2 } }
    expect(autoFeed(s)).toBe(s)
  })
  it('uses the cheapest everyday food first', () => {
    const s = { ...sampleSave(), fish: [hungry('a')], inventory: { [AUTO_FEEDER_ID]: 1, food_basic: 1, food_grow: 1 } }
    expect(autoFeed(s).inventory).toEqual({ [AUTO_FEEDER_ID]: 1, food_grow: 1 })
  })
})

describe('saving', () => {
  it('fish get no boost by default, and junk is rejected', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    expect(parseSave(raw).fish[0].shine).toBeNull()
    raw.fish[0].shine = { mult: 1.5, until: 5 }
    expect(parseSave(raw).fish[0].shine).toEqual({ mult: 1.5, until: 5 })
    raw.fish[0].shine = { mult: 'x' }
    expect(() => parseSave(raw)).toThrow()
  })
})
