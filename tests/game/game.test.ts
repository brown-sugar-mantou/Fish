import { describe, it, expect } from 'vitest'
import { Game } from '../../src/game/game'
import { loadOrCreate } from '../../src/game/newSave'
import { SaveError, type SaveData, type SaveStore } from '../../src/storage/types'
import { createFish } from '../../src/sim/fish'
import { NOW, sampleSave } from '../helpers'

const MIN = 60_000
const HOUR = 3_600_000

function fakeStore(initial: SaveData | null | Error): SaveStore {
  return {
    async load() {
      if (initial instanceof Error) throw initial
      return initial
    },
    async save() {},
    async clear() {},
  }
}

describe('loadOrCreate', () => {
  it('creates a new save when the store is empty', async () => {
    const s = await loadOrCreate(fakeStore(null), NOW)
    expect(s.openedAt).toBe(NOW)
    expect(s.fish).toHaveLength(6)
  })

  it('settles fish for the time the player was away', async () => {
    const saved: SaveData = {
      ...sampleSave(),
      savedAt: NOW - 10 * HOUR,
      fish: [{ ...createFish('f1', 1, 'adult'), satiety: 40 }],
    }
    const s = await loadOrCreate(fakeStore(saved), NOW)
    expect(s.player.coins).toBe(120)
    expect(s.fish[0].satiety).toBe(0)
    expect(s.fish[0].sickUntil).toBe(NOW + HOUR)
    expect(s.savedAt).toBe(NOW)
  })

  it('after a very long absence the coin pool and dirt are capped, not huge', async () => {
    const saved: SaveData = {
      ...sampleSave(),
      savedAt: NOW - 100 * 24 * HOUR,
      fish: [createFish('f1', 1, 'adult')],
    }
    const s = await loadOrCreate(fakeStore(saved), NOW)
    expect(s.fish[0].coinPool).toBeCloseTo(64, 5)
    expect(s.dirt).toEqual({ freshwater: 100, coral: 100, deepsea: 100 })
  })

  it('passes a newer-version error through instead of overwriting the save', async () => {
    const err = new SaveError('too new', 'newer-version')
    await expect(loadOrCreate(fakeStore(err), NOW)).rejects.toBe(err)
  })
})

describe('Game', () => {
  const eggSave = (): SaveData => ({ ...sampleSave(), fish: [createFish('e', 1)] })

  it('advances fish growth on tick', () => {
    const game = new Game(eggSave(), NOW)
    game.tick(NOW + 5 * MIN)
    expect(game.save.fish[0].stage).toBe('fry')
  })

  it('ignores a tick whose time is earlier than the last one', () => {
    const game = new Game(eggSave(), NOW)
    game.tick(NOW + 2 * MIN)
    const before = game.save.fish[0]
    game.tick(NOW)
    expect(game.save.fish[0]).toEqual(before)
  })

  it('tick pays adult fish and dirties every tank', () => {
    const game = new Game({ ...sampleSave(), fish: [createFish('a', 1, 'adult')] }, NOW)
    game.tick(NOW + HOUR)
    expect(game.save.fish[0].coinPool).toBeCloseTo(8, 5)
    expect(game.save.dirt.freshwater).toBeCloseTo(100 / 12, 4)
    expect(game.save.dirt.coral).toBeCloseTo(100 / 12, 4)
  })

  it('apply swaps in the update result, and keeps the save when the update throws', () => {
    const game = new Game(sampleSave(), NOW)
    game.apply((s) => ({ ...s, player: { ...s.player, coins: 5 } }))
    expect(game.save.player.coins).toBe(5)
    expect(() => game.apply(() => { throw new Error('boom') })).toThrow('boom')
    expect(game.save.player.coins).toBe(5)
  })

  it('snapshot copies inventory, decor and dirt too', () => {
    const base = sampleSave()
    const placed = { uid: 'd1', itemId: 'decor_fw_marimo', zone: 'freshwater' as const, x: 0.5, y: 0.9 }
    const game = new Game({ ...base, decor: [placed] }, NOW)
    const snap = game.snapshot(NOW)
    expect(snap.inventory).toEqual({ food_basic: 2 })
    expect(snap.decor).toEqual([placed])
    expect(snap.dirt).toEqual({ freshwater: 0, coral: 0, deepsea: 0 })
    snap.inventory.food_basic = 99
    snap.decor[0].x = 0
    snap.dirt.coral = 50
    expect(game.save.inventory.food_basic).toBe(2)
    expect(game.save.decor[0].x).toBe(0.5)
    expect(game.save.dirt.coral).toBe(0)
  })

  it('snapshot stamps savedAt and is a copy that cannot change the live game', () => {
    const game = new Game(eggSave(), NOW)
    const snap = game.snapshot(NOW + 1)
    expect(snap.savedAt).toBe(NOW + 1)
    snap.player.coins = 9999
    snap.fish[0].satiety = 0
    expect(game.save.player.coins).toBe(120)
    expect(game.save.fish[0].satiety).toBe(100)
  })

  it('snapshot first catches the simulation up to now (a throttled tab may not have ticked)', () => {
    const game = new Game(eggSave(), NOW)
    const snap = game.snapshot(NOW + 5 * MIN)
    expect(snap.fish[0].stage).toBe('fry')
    expect(game.save.fish[0].stage).toBe('fry')
  })

  it('snapshot never stamps a savedAt earlier than the last tick (clock went backwards)', () => {
    const game = new Game(eggSave(), NOW)
    game.tick(NOW + 10 * MIN)
    expect(game.snapshot(NOW).savedAt).toBe(NOW + 10 * MIN)
  })

  it('replace swaps in another save and restarts the clock from now', () => {
    const game = new Game(eggSave(), NOW)
    const other: SaveData = { ...sampleSave(), player: { name: '別館', coins: 7, avatar: null }, fish: [createFish('z', 5)] }
    game.replace(other, NOW + HOUR)
    expect(game.save.player.name).toBe('別館')
    game.tick(NOW + HOUR + 5 * MIN)
    expect(game.save.fish[0].stage).toBe('fry')
  })
})
