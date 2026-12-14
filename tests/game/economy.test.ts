import { describe, it, expect } from 'vitest'
import {
  EconomyError, buyFish, buyItem, collectCoins, feedFish, placeDecor, removeDecor, scrapeTank, sellFish,
} from '../../src/game/economy'
import { SPECIES } from '../../src/data/species'
import { MAX_DECOR_PER_ZONE } from '../../src/data/items'
import { createFish } from '../../src/sim/fish'
import type { SaveData } from '../../src/storage/types'
import { sampleSave } from '../helpers'

const original = SPECIES.find((s) => s.kind === 'original')!
const bred = SPECIES.find((s) => s.kind === 'bred')!
const couple = SPECIES.find((s) => s.kind === 'couple')!

function codeOf(fn: () => unknown): string | undefined {
  try { fn() } catch (e) { return e instanceof EconomyError ? e.code : `other:${String(e)}` }
  return undefined
}
const withCoins = (coins: number): SaveData => {
  const s = sampleSave()
  return { ...s, player: { ...s.player, coins } }
}
const frozen = (s: SaveData) => JSON.parse(JSON.stringify(s)) as SaveData

describe('buyFish', () => {
  it('adds a full adult fish and charges the price', () => {
    const out = buyFish(withCoins(100), original.id, 'new1')
    expect(out.player.coins).toBe(60)
    const fish = out.fish.find((f) => f.id === 'new1')!
    expect(fish).toMatchObject({ speciesId: original.id, stage: 'adult', satiety: 100, coinPool: 0 })
  })

  it('works with exactly enough coins and refuses one short, leaving the save alone', () => {
    expect(buyFish(withCoins(40), original.id, 'n').player.coins).toBe(0)
    const poor = withCoins(39)
    const before = frozen(poor)
    expect(codeOf(() => buyFish(poor, original.id, 'n'))).toBe('poor')
    expect(poor).toEqual(before)
    expect(codeOf(() => buyFish(withCoins(119), bred.id, 'n'))).toBe('poor')
    expect(buyFish(withCoins(120), bred.id, 'n').player.coins).toBe(0)
  })

  it('refuses couple fish and unknown species', () => {
    expect(codeOf(() => buyFish(withCoins(9999), couple.id, 'n'))).toBe('not-for-sale')
    expect(codeOf(() => buyFish(withCoins(9999), 424242, 'n'))).toBe('not-found')
  })
})

describe('sellFish', () => {
  it('removes the fish and pays the sell price', () => {
    const s = { ...sampleSave(), fish: [createFish('a', original.id, 'adult'), createFish('b', bred.id, 'egg')] }
    const out = sellFish(s, 'a')
    expect(out.fish.map((f) => f.id)).toEqual(['b'])
    expect(out.player.coins).toBe(140)
    expect(sellFish(s, 'b').player.coins).toBe(180)
  })

  it('refuses a fish that is not there, and still sells one of an unknown species', () => {
    expect(codeOf(() => sellFish(sampleSave(), 'ghost'))).toBe('not-found')
    const s = { ...sampleSave(), fish: [createFish('x', 999999, 'adult')] }
    expect(sellFish(s, 'x').player.coins).toBe(140)
  })
})

describe('buyItem', () => {
  it('puts the item in the inventory and charges the price', () => {
    const out = buyItem(withCoins(100), 'food_basic')
    expect(out.player.coins).toBe(95)
    expect(out.inventory.food_basic).toBe(3)
    expect(buyItem(withCoins(30), 'decor_fw_marimo').inventory.decor_fw_marimo).toBe(1)
  })

  it('refuses when short of coins or for an unknown item', () => {
    expect(codeOf(() => buyItem(withCoins(4), 'food_basic'))).toBe('poor')
    expect(codeOf(() => buyItem(withCoins(29), 'decor_fw_marimo'))).toBe('poor')
    expect(codeOf(() => buyItem(withCoins(100), 'nope'))).toBe('not-found')
  })
})

describe('feedFish', () => {
  const hungry = (): SaveData => ({
    ...sampleSave(),
    fish: [{ ...createFish('a', 1, 'adult'), satiety: 30, intimacy: 2, sickUntil: 123 }],
  })

  it('uses one food and raises satiety and intimacy, leaving a listless fish listless until its hour is up', () => {
    const out = feedFish(hungry(), 'a', 'food_basic')
    expect(out.inventory.food_basic).toBe(1)
    expect(out.fish[0]).toMatchObject({ satiety: 70, intimacy: 3 })
    expect(out.fish[0].sickUntil).toBe(123)
  })

  it('caps satiety at 100', () => {
    const s = { ...hungry(), inventory: { food_grow: 1 } }
    expect(feedFish(s, 'a', 'food_grow').fish[0].satiety).toBe(100)
  })

  it('refuses without stock, for a full fish (keeping the food) and for bad ids', () => {
    expect(codeOf(() => feedFish(hungry(), 'a', 'food_grow'))).toBe('no-stock')
    const full = { ...hungry(), fish: [createFish('a', 1, 'adult')] }
    expect(codeOf(() => feedFish(full, 'a', 'food_basic'))).toBe('full-stomach')
    expect(full.inventory.food_basic).toBe(2)
    expect(codeOf(() => feedFish(hungry(), 'ghost', 'food_basic'))).toBe('not-found')
    expect(codeOf(() => feedFish(hungry(), 'a', 'decor_fw_marimo'))).toBe('not-found')
  })
})

describe('collectCoins', () => {
  const pooled = (pool: number): SaveData => ({
    ...sampleSave(),
    fish: [{ ...createFish('a', 1, 'adult'), coinPool: pool }],
  })

  it('pays the whole coins and keeps the fraction', () => {
    const out = collectCoins(pooled(1.5), 'a')
    expect(out.player.coins).toBe(121)
    expect(out.fish[0].coinPool).toBeCloseTo(0.5, 6)
    expect(out.fish[0].intimacy).toBe(1)
  })

  it('pays nothing but keeps the pool when it is under one coin', () => {
    const out = collectCoins(pooled(0.4), 'a')
    expect(out.player.coins).toBe(120)
    expect(out.fish[0].coinPool).toBeCloseTo(0.4, 6)
    expect(out.fish[0].intimacy).toBe(1)
  })

  it('tapping twice quickly cannot pay the same coin twice', () => {
    const twice = collectCoins(collectCoins(pooled(1.5), 'a'), 'a')
    expect(twice.player.coins).toBe(121)
    expect(Number.isFinite(twice.player.coins)).toBe(true)
  })

  it('lets a sick fish hand over coins it had already earned', () => {
    const s = { ...pooled(2), fish: [{ ...pooled(2).fish[0], sickUntil: 99 }] }
    expect(collectCoins(s, 'a').player.coins).toBe(122)
  })

  it('refuses an unknown fish', () => {
    expect(codeOf(() => collectCoins(pooled(1), 'ghost'))).toBe('not-found')
  })
})

describe('decorations', () => {
  const owning = (n: number): SaveData => ({ ...sampleSave(), inventory: { decor_fw_marimo: n, decor_cr_anemone: 1 } })

  it('places a decoration, using up one from the inventory', () => {
    const out = placeDecor(owning(2), 'decor_fw_marimo', 'freshwater', 0.4, 0.9, 'd1')
    expect(out.inventory.decor_fw_marimo).toBe(1)
    expect(out.decor).toEqual([{ uid: 'd1', itemId: 'decor_fw_marimo', zone: 'freshwater', x: 0.4, y: 0.9 }])
  })

  it('removes the inventory entry at zero and gives the item back when picked up', () => {
    const start = owning(1)
    const placed = placeDecor(start, 'decor_fw_marimo', 'freshwater', 0.4, 0.9, 'd1')
    expect(placed.inventory.decor_fw_marimo).toBeUndefined()
    const back = removeDecor(placed, 'd1')
    expect(back.inventory).toEqual(start.inventory)
    expect(back.decor).toEqual([])
  })

  it('clamps coordinates into the tank', () => {
    const out = placeDecor(owning(1), 'decor_fw_marimo', 'freshwater', -0.2, 1.7, 'd1')
    expect(out.decor[0]).toMatchObject({ x: 0, y: 1 })
  })

  it('refuses without stock, in the wrong zone, for non-decor and unknown ids', () => {
    expect(codeOf(() => placeDecor(owning(0), 'decor_fw_marimo', 'freshwater', 0.5, 0.5, 'd'))).toBe('no-stock')
    expect(codeOf(() => placeDecor(owning(1), 'decor_fw_marimo', 'coral', 0.5, 0.5, 'd'))).toBe('not-found')
    expect(codeOf(() => placeDecor(owning(1), 'food_basic', 'freshwater', 0.5, 0.5, 'd'))).toBe('not-found')
    expect(codeOf(() => placeDecor(owning(1), 'nope', 'freshwater', 0.5, 0.5, 'd'))).toBe('not-found')
    expect(codeOf(() => removeDecor(owning(1), 'ghost'))).toBe('not-found')
  })

  it('refuses the 13th decoration in one tank but still allows another tank', () => {
    let s = owning(20)
    for (let i = 0; i < MAX_DECOR_PER_ZONE; i++) s = placeDecor(s, 'decor_fw_marimo', 'freshwater', 0.5, 0.5, `d${i}`)
    expect(codeOf(() => placeDecor(s, 'decor_fw_marimo', 'freshwater', 0.5, 0.5, 'extra'))).toBe('full')
    expect(placeDecor(s, 'decor_cr_anemone', 'coral', 0.5, 0.5, 'c1').decor).toHaveLength(MAX_DECOR_PER_ZONE + 1)
  })
})

describe('scrapeTank', () => {
  it('lowers that tank\'s dirt but not below zero, and leaves the others alone', () => {
    const s = { ...sampleSave(), dirt: { freshwater: 30, coral: 50, deepsea: 10 } }
    expect(scrapeTank(s, 'freshwater', 12).dirt).toEqual({ freshwater: 18, coral: 50, deepsea: 10 })
    expect(scrapeTank(s, 'freshwater', 500).dirt.freshwater).toBe(0)
  })
})

describe('purity', () => {
  it('never modifies the save it was given', () => {
    const s: SaveData = { ...sampleSave(), inventory: { food_basic: 2, decor_fw_marimo: 1 } }
    const before = frozen(s)
    buyFish(s, original.id, 'n')
    sellFish(s, 'f1')
    buyItem(s, 'food_basic')
    feedFish({ ...s, fish: [{ ...s.fish[0], satiety: 10 }] }, 'f1', 'food_basic')
    collectCoins(s, 'f1')
    const placed = placeDecor(s, 'decor_fw_marimo', 'freshwater', 0.5, 0.5, 'd')
    removeDecor(placed, 'd')
    scrapeTank(s, 'coral', 5)
    expect(s).toEqual(before)
  })
})
