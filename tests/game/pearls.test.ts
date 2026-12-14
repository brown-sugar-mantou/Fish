import { describe, it, expect } from 'vitest'
import { PEARL } from '../../src/data/items'
import { SIM_CONFIG } from '../../src/sim/config'
import { createFish, tickFish } from '../../src/sim/fish'
import { autoCollect, collectCoins, sellPearl, EconomyError } from '../../src/game/economy'
import { AUTO_COLLECTOR_ID } from '../../src/data/items'
import { parseSave } from '../../src/storage/migrate'
import { NOW, sampleSave } from '../helpers'

const adult = (id: string, speciesId: number, pearlPool = 0) => ({ ...createFish(id, speciesId, 'adult'), pearlPool })
const HOUR = 3_600_000

describe('pearl production', () => {
  it('a fed adult earns one pearl every pearlEveryMs while it earns coins', () => {
    const out = tickFish(adult('a', 1), SIM_CONFIG.pearlEveryMs / 2, NOW, 1e-6)
    expect(out.pearlPool).toBeCloseTo(0.5, 5)
  })
  it('stops at the cap', () => {
    let f = adult('a', 1)
    for (let i = 0; i < 20; i++) f = tickFish({ ...f, satiety: 100 }, 10 * HOUR, NOW, 1e-6) // fed again before it gets hungry
    expect(f.pearlPool).toBe(SIM_CONFIG.pearlPoolCap)
  })
  it('eggs, fry and fish that earn nothing (sick or no rate) make none', () => {
    expect(tickFish(createFish('e', 1), 30 * 60_000, NOW, 1e-6).pearlPool).toBe(0)
    expect(tickFish(adult('a', 1), HOUR, NOW, 0).pearlPool).toBe(0)
  })
  it('a starving fish only makes pearls for the time it was fed', () => {
    const hungry = { ...adult('a', 1), satiety: 1 }
    const out = tickFish(hungry, 100 * HOUR, NOW, 1e-6)
    expect(out.pearlPool).toBeLessThan(0.1)
  })
})

describe('pearl items', () => {
  it('has a single kind of pearl, with a price', () => {
    expect(PEARL.id).toBe('pearl')
    expect(PEARL.price).toBeGreaterThan(0)
  })
})

describe('collecting pearls', () => {
  it('collectCoins also moves whole pearls into the inventory, the same pearl for every tank', () => {
    const s = { ...sampleSave(), fish: [adult('a', 36, 1.6)], inventory: {} }
    const out = collectCoins(s, 'a')
    expect(out.inventory.pearl).toBe(1)
    expect(out.fish[0].pearlPool).toBeCloseTo(0.6, 5)
  })
  it('leaves fractions alone and adds nothing for fish with no whole pearl', () => {
    const s = { ...sampleSave(), fish: [adult('a', 1, 0.9)], inventory: {} }
    const out = collectCoins(s, 'a')
    expect(out.inventory.pearl).toBeUndefined()
    expect(out.fish[0].pearlPool).toBeCloseTo(0.9, 5)
  })
  it('the auto collector collects pearls too', () => {
    const s = { ...sampleSave(), fish: [adult('a', 71, 2), adult('b', 1, 1)], inventory: { [AUTO_COLLECTOR_ID]: 1 } }
    const out = autoCollect(s)
    expect(out.inventory.pearl).toBe(3)
  })
  it('the auto collector does nothing when only fractions are waiting', () => {
    const s = { ...sampleSave(), fish: [adult('a', 1, 0.5)], inventory: { [AUTO_COLLECTOR_ID]: 1 } }
    expect(autoCollect(s)).toBe(s)
  })
})

describe('selling pearls', () => {
  it('turns one pearl into its price', () => {
    const s = { ...sampleSave(), inventory: { pearl: 2 } }
    const out = sellPearl(s)
    expect(out.inventory.pearl).toBe(1)
    expect(out.player.coins).toBe(s.player.coins + PEARL.price)
  })
  it('refuses when there is no pearl', () => {
    expect(() => sellPearl(sampleSave())).toThrowError(expect.objectContaining({ code: 'no-stock' }))
    expect(() => sellPearl(sampleSave())).toThrow(EconomyError)
  })
})

describe('saving', () => {
  it('gives an old fish an empty pearl pool and rejects junk', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    expect(parseSave(raw).fish[0].pearlPool).toBe(0)
    raw.fish[0].pearlPool = 1.5
    expect(parseSave(raw).fish[0].pearlPool).toBe(1.5)
    raw.fish[0].pearlPool = 'x'
    expect(() => parseSave(raw)).toThrow()
  })
})
