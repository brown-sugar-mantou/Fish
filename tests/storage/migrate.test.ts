import { describe, it, expect } from 'vitest'
import { parseSave } from '../../src/storage/migrate'
import { SaveError } from '../../src/storage/types'
import { sampleSave } from '../helpers'

function codeOf(fn: () => unknown): string | undefined {
  try { fn() } catch (e) { return (e as SaveError).code }
  return undefined
}

describe('parseSave', () => {
  it('accepts a valid save and returns it unchanged', () => {
    const save = sampleSave()
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual(save)
  })

  it('rejects a save with no fish list as corrupt', () => {
    const { fish: _fish, ...rest } = sampleSave()
    expect(codeOf(() => parseSave(rest))).toBe('corrupt')
  })

  it('rejects non-objects as corrupt', () => {
    for (const v of [null, 'x', 42, [], undefined]) expect(codeOf(() => parseSave(v))).toBe('corrupt')
  })

  it('rejects a fish with an unknown stage or a NaN number as corrupt', () => {
    const badStage = sampleSave()
    ;(badStage.fish[0] as { stage: string }).stage = 'zombie'
    expect(codeOf(() => parseSave(badStage))).toBe('corrupt')
    const badNum = sampleSave()
    badNum.player.coins = Number.NaN
    expect(codeOf(() => parseSave(JSON.parse(JSON.stringify(badNum))))).toBe('corrupt')
  })

  it('rejects two fish sharing the same id as corrupt', () => {
    const dup = sampleSave()
    dup.fish[1] = { ...dup.fish[1], id: dup.fish[0].id }
    expect(codeOf(() => parseSave(dup))).toBe('corrupt')
  })

  it('reports a version 1 save (before one pearl and no potion) as old-version, so a new game starts', () => {
    expect(codeOf(() => parseSave({ ...sampleSave(), version: 1 }))).toBe('old-version')
  })

  it('reports a save from a newer version as newer-version, even if its shape differs', () => {
    expect(codeOf(() => parseSave({ version: 3, somethingNew: true }))).toBe('newer-version')
  })

  it('is a SaveError', () => {
    expect(() => parseSave(null)).toThrow(SaveError)
  })

  describe('fields added after the first release', () => {
    const oldSave = () => {
      const { inventory: _i, decor: _d, dirt: _t, ...rest } = sampleSave()
      return JSON.parse(JSON.stringify({ ...rest, fish: rest.fish.map(({ coinPool: _c, ...f }) => f) }))
    }

    it('fills defaults when an older save lacks them, keeping everything else', () => {
      const parsed = parseSave(oldSave())
      expect(parsed.inventory).toEqual({})
      expect(parsed.decor).toEqual([])
      expect(parsed.dirt).toEqual({ freshwater: 0, coral: 0, deepsea: 0 })
      expect(parsed.fish.map((f) => f.coinPool)).toEqual([0, 0])
      expect(parsed.player).toEqual(sampleSave().player)
      expect(parsed.fish.map((f) => f.id)).toEqual(['f1', 'f2'])
    })

    it('does not modify the object it was given', () => {
      const raw = oldSave()
      parseSave(raw)
      expect(raw.inventory).toBeUndefined()
    })

    it('rejects malformed new fields as corrupt', () => {
      const bad = (patch: Record<string, unknown>) => codeOf(() => parseSave({ ...oldSave(), ...patch }))
      expect(bad({ inventory: { food_basic: -1 } })).toBe('corrupt')
      expect(bad({ inventory: { food_basic: 'x' } })).toBe('corrupt')
      expect(bad({ inventory: [] })).toBe('corrupt')
      expect(bad({ decor: [{ itemId: 'decor_fw_marimo', zone: 'freshwater', x: 0.5, y: 0.5 }] })).toBe('corrupt')
      expect(bad({ decor: [{ uid: 'a', itemId: 'x', zone: 'moon', x: 0.5, y: 0.5 }] })).toBe('corrupt')
      expect(bad({ dirt: { freshwater: 'a', coral: 0, deepsea: 0 } })).toBe('corrupt')
      expect(bad({ dirt: { freshwater: 0, coral: 0 } })).toBe('corrupt')
    })

    it('rejects a fish whose coinPool is not a finite number', () => {
      const raw = oldSave()
      raw.fish[0].coinPool = 'x'
      expect(codeOf(() => parseSave(raw))).toBe('corrupt')
    })
  })

  describe('the avatar', () => {
    it('is null for a save from before characters existed', () => {
      const raw = JSON.parse(JSON.stringify(sampleSave()))
      delete raw.player.avatar
      expect(parseSave(raw).player.avatar).toBeNull()
    })

    it('keeps a valid avatar and rejects one that is not a string or null', () => {
      expect(parseSave(JSON.parse(JSON.stringify(sampleSave()))).player.avatar).toBe('keeper_01')
      const bad = JSON.parse(JSON.stringify(sampleSave()))
      bad.player.avatar = 5
      expect(codeOf(() => parseSave(bad))).toBe('corrupt')
    })
  })
})

describe('furniture in a save', () => {
  const spot = { uid: 'u1', itemId: 'prop_bench', x: 1, z: 2, rot: 1 }
  const withFurniture = (list: unknown) => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    raw.furniture = list
    return raw
  }

  it('gives furniture [] and furnitureStock {} for an old save', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    delete raw.furniture
    delete raw.furnitureStock
    const save = parseSave(raw)
    expect(save.furniture).toEqual([])
    expect(save.furnitureStock).toEqual({})
  })

  it('keeps good placed furniture and drops an unknown item, a non-finite position or a bad rotation', () => {
    const list = [
      spot,
      { ...spot, uid: 'u2', itemId: 'ghost' },
      { ...spot, uid: 'u3', x: Number.NaN },
      { ...spot, uid: 'u4', x: null },
      { ...spot, uid: 'u5', rot: 4 },
      { ...spot, uid: 'u6', rot: 0.5 },
      { ...spot, uid: 'u1' },
      'junk',
    ]
    expect(parseSave(withFurniture(list)).furniture).toEqual([spot])
  })

  it('keeps a mount and a zone only when they are the right kind of value', () => {
    const ok = { ...spot, uid: 'w', itemId: 'deco_ring_buoy', mount: 'mount_w1', zone: 'coral' }
    const bad = { ...spot, uid: 'x', mount: 7, zone: 'moon' }
    expect(parseSave(withFurniture([ok, bad])).furniture).toEqual([ok, { uid: 'x', itemId: 'prop_bench', x: 1, z: 2, rot: 1 }])
  })

  it('keeps at most MAX_FURNITURE placed items', () => {
    const many = Array.from({ length: 160 }, (_, i) => ({ ...spot, uid: `u${i}` }))
    const out = parseSave(withFurniture(many)).furniture
    expect(out).toHaveLength(150)
    expect(out[0].uid).toBe('u0')
  })

  it('keeps only stock of known items with a positive whole count', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    raw.furnitureStock = { prop_bench: 2, ghost: 1, prop_lamp_post: 0, prop_trash_bin: -1, prop_fence_2m: 1.5 }
    expect(parseSave(raw).furnitureStock).toEqual({ prop_bench: 2 })
  })
})

describe('ground in a save', () => {
  it('is {} for an old save', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    delete raw.ground
    expect(parseSave(raw).ground).toEqual({})
  })
  it('keeps known cells with a land ground and drops unknown cells and grounds', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    raw.ground = { '0,12': 'grass', '12,6': 'wood', '99,99': 'grass', '0,6': 'lava', '18,6': 'grass', '-6,6': 7, '0,18': 'waterfront' }
    expect(parseSave(raw).ground).toEqual({ '0,12': 'grass', '12,6': 'wood' })
  })
  it('is {} when the field is not an object', () => {
    const raw = JSON.parse(JSON.stringify(sampleSave()))
    raw.ground = 'grass'
    expect(parseSave(raw).ground).toEqual({})
  })
})
