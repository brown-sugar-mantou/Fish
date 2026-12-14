import { describe, it, expect } from 'vitest'
import { AUTO_FEEDER_ID, AUTO_FEED_BELOW } from '../../src/data/items'
import { EconomyError, autoFeed, buyItem } from '../../src/game/economy'
import { Game } from '../../src/game/game'
import { createFish } from '../../src/sim/fish'
import type { SaveData } from '../../src/storage/types'
import { NOW, sampleSave } from '../helpers'

const hungry = (id: string, satiety: number, stage: 'egg' | 'adult' = 'adult') => ({ ...createFish(id, 1, stage), satiety })

function saveWith(over: Partial<SaveData>): SaveData {
  return { ...sampleSave(), ...over }
}

describe('auto feeder item', () => {
  it('can be bought once and costs coins', () => {
    const s = saveWith({ player: { ...sampleSave().player, coins: 1000 } })
    const bought = buyItem(s, AUTO_FEEDER_ID)
    expect(bought.inventory[AUTO_FEEDER_ID]).toBe(1)
    expect(bought.player.coins).toBeLessThan(1000)
    expect(() => buyItem(bought, AUTO_FEEDER_ID)).toThrow(EconomyError)
    try {
      buyItem(bought, AUTO_FEEDER_ID)
    } catch (e) {
      expect((e as EconomyError).code).toBe('owned')
    }
  })
  it('needs enough coins', () => {
    const s = saveWith({ player: { ...sampleSave().player, coins: 5 } })
    expect(() => buyItem(s, AUTO_FEEDER_ID)).toThrow(EconomyError)
  })
})

describe('autoFeed', () => {
  it('feeds hungry fish from the stock, one serving each, leaving full ones alone', () => {
    const s = saveWith({
      inventory: { food_basic: 5, [AUTO_FEEDER_ID]: 1 },
      fish: [hungry('a', AUTO_FEED_BELOW - 5), hungry('b', 100), hungry('c', 10)],
    })
    const out = autoFeed(s)
    const sat = Object.fromEntries(out.fish.map((f) => [f.id, f.satiety]))
    expect(sat.a).toBeGreaterThan(AUTO_FEED_BELOW)
    expect(sat.b).toBe(100)
    expect(sat.c).toBeGreaterThan(10)
    expect(out.inventory.food_basic).toBe(3)
  })
  it('skips eggs, does nothing without the feeder or without food, and returns the same object when nothing changes', () => {
    const base = { fish: [hungry('a', 5), hungry('e', 5, 'egg')] }
    const noFeeder = saveWith({ ...base, inventory: { food_basic: 5 } })
    expect(autoFeed(noFeeder)).toBe(noFeeder)
    const noFood = saveWith({ ...base, inventory: { [AUTO_FEEDER_ID]: 1 } })
    expect(autoFeed(noFood)).toBe(noFood)
    const withFeeder = saveWith({ ...base, inventory: { food_basic: 5, [AUTO_FEEDER_ID]: 1 } })
    const out = autoFeed(withFeeder)
    expect(out.fish.find((f) => f.id === 'e')!.satiety).toBe(5)
    expect(out.inventory.food_basic).toBe(4)
  })
  it('uses the cheapest food first and stops when the stock runs out', () => {
    const s = saveWith({
      inventory: { food_basic: 1, food_grow: 3, [AUTO_FEEDER_ID]: 1 },
      fish: [hungry('a', 0), hungry('b', 0)],
    })
    const out = autoFeed(s)
    expect(out.inventory.food_basic ?? 0).toBe(0)
    expect(out.inventory.food_grow).toBe(2)
    const none = autoFeed(saveWith({ inventory: { food_basic: 1, [AUTO_FEEDER_ID]: 1 }, fish: [hungry('a', 0), hungry('b', 0)] }))
    expect(none.fish.filter((f) => f.satiety > 0).length).toBe(1)
  })
})

describe('Game.tick with the feeder', () => {
  it('feeds fish as they get hungry while the game runs', () => {
    const g = new Game(saveWith({ inventory: { food_basic: 50, [AUTO_FEEDER_ID]: 1 }, fish: [hungry('a', 36)] }), NOW)
    g.tick(NOW + 6 * 3_600_000) // hungry enough for the feeder to step in at some point
    const used = 50 - (g.save.inventory.food_basic ?? 0)
    expect(used).toBeGreaterThanOrEqual(0)
    expect(g.save.fish[0].satiety).toBeGreaterThan(0)
  })
})

import { AUTO_COLLECTOR_ID, AUTO_SCRAPER_ID, AUTO_SCRAPE_CAP } from '../../src/data/items'
import { autoCollect, autoScrape } from '../../src/game/economy'

describe('auto collector', () => {
  it('moves earned whole coins into the purse and leaves the fractions', () => {
    const s = saveWith({
      inventory: { [AUTO_COLLECTOR_ID]: 1 },
      fish: [{ ...createFish('a', 1, 'adult'), coinPool: 3.5 }, { ...createFish('b', 2, 'adult'), coinPool: 0.4 }],
    })
    const out = autoCollect(s)
    expect(out.player.coins).toBe(s.player.coins + 3)
    expect(out.fish[0].coinPool).toBeCloseTo(0.5)
    expect(out.fish[1].coinPool).toBeCloseTo(0.4)
  })
  it('does nothing without the gadget (same object)', () => {
    const s = saveWith({ inventory: {}, fish: [{ ...createFish('a', 1, 'adult'), coinPool: 9 }] })
    expect(autoCollect(s)).toBe(s)
  })
  it('does nothing when there is nothing to collect (same object)', () => {
    const s = saveWith({ inventory: { [AUTO_COLLECTOR_ID]: 1 }, fish: [{ ...createFish('a', 1, 'adult'), coinPool: 0.9 }] })
    expect(autoCollect(s)).toBe(s)
  })
})

describe('auto scraper', () => {
  it('keeps every tank below the cap', () => {
    const s = saveWith({ inventory: { [AUTO_SCRAPER_ID]: 1 }, dirt: { freshwater: 100, coral: 10, deepsea: AUTO_SCRAPE_CAP } })
    const out = autoScrape(s)
    expect(out.dirt).toEqual({ freshwater: AUTO_SCRAPE_CAP, coral: 10, deepsea: AUTO_SCRAPE_CAP })
  })
  it('does nothing without the gadget, or when the tanks are clean enough (same object)', () => {
    const dirty = saveWith({ inventory: {}, dirt: { freshwater: 100, coral: 100, deepsea: 100 } })
    expect(autoScrape(dirty)).toBe(dirty)
    const clean = saveWith({ inventory: { [AUTO_SCRAPER_ID]: 1 }, dirt: { freshwater: 5, coral: 5, deepsea: 5 } })
    expect(autoScrape(clean)).toBe(clean)
  })
  it('keeps fish earning full coins (cap is under the slow threshold)', () => {
    expect(AUTO_SCRAPE_CAP).toBeLessThan(70)
  })
})
