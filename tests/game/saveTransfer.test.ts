import { describe, it, expect } from 'vitest'
import { exportSaveCode, importSaveCode } from '../../src/game/saveTransfer'
import { Game } from '../../src/game/game'
import { SaveError, type SaveData, type SaveStore } from '../../src/storage/types'
import { encodeSaveCode } from '../../src/storage/saveCode'
import { createFish } from '../../src/sim/fish'
import { NOW, sampleSave } from '../helpers'

const HOUR = 3_600_000

function memoryStore(failing = false) {
  const saved: SaveData[] = []
  const store: SaveStore = {
    async load() { return null },
    async save(d) {
      if (failing) throw new SaveError('full', 'storage-unavailable')
      saved.push(d)
    },
    async clear() {},
  }
  return { saved, store }
}

const other = (): SaveData => ({ ...sampleSave(), player: { name: '別館', coins: 7, avatar: null }, fish: [createFish('z', 9, 'adult')] })

describe('save transfer', () => {
  it('exports the live game and imports it into another game', async () => {
    const code = exportSaveCode(new Game(other(), NOW), NOW)
    const target = new Game(sampleSave(), NOW)
    const { saved, store } = memoryStore()
    await importSaveCode(code, target, store, NOW)
    expect(target.save.player.name).toBe('別館')
    expect(target.save.fish.map((f) => f.id)).toEqual(['z'])
    expect(saved).toHaveLength(1)
    expect(saved[0].player.name).toBe('別館')
  })

  it('catches imported fish up for the time since that code was exported', async () => {
    const hungryAdult = { ...createFish('z', 9, 'adult'), satiety: 40 }
    const code = encodeSaveCode({ ...other(), savedAt: NOW - 10 * HOUR, fish: [hungryAdult] })
    const target = new Game(sampleSave(), NOW)
    await importSaveCode(code, target, memoryStore().store, NOW)
    expect(target.save.fish[0].satiety).toBe(0)
    expect(target.save.savedAt).toBe(NOW)
  })

  it('rejects garbage and leaves both the game and the store untouched', async () => {
    const target = new Game(sampleSave(), NOW)
    const { saved, store } = memoryStore()
    await expect(importSaveCode('hello', target, store, NOW)).rejects.toMatchObject({ code: 'invalid-code' })
    expect(target.save.player.name).toBe('小魚館')
    expect(saved).toHaveLength(0)
  })

  it('rejects a code from a newer version the same way', async () => {
    const target = new Game(sampleSave(), NOW)
    const { saved, store } = memoryStore()
    const code = encodeSaveCode({ ...other(), version: 3 })
    await expect(importSaveCode(code, target, store, NOW)).rejects.toMatchObject({ code: 'newer-version' })
    expect(target.save.player.name).toBe('小魚館')
    expect(saved).toHaveLength(0)
  })

  it('does not replace the running game when the new save cannot be stored', async () => {
    const target = new Game(sampleSave(), NOW)
    const code = encodeSaveCode(other())
    await expect(importSaveCode(code, target, memoryStore(true).store, NOW)).rejects.toMatchObject({ code: 'storage-unavailable' })
    expect(target.save.player.name).toBe('小魚館')
  })
})
