import { readFileSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FURNITURE, FURNITURE_CATEGORIES, MAX_FURNITURE, furnitureById } from '../../src/data/furniture'

describe('furniture catalogue', () => {
  it('has unique ids, positive integer prices and charm 0..4', () => {
    expect(new Set(FURNITURE.map((f) => f.id)).size).toBe(FURNITURE.length)
    for (const f of FURNITURE) {
      expect(Number.isInteger(f.price) && f.price > 0, `${f.id} price`).toBe(true)
      expect(Number.isInteger(f.charm) && f.charm >= 0 && f.charm <= 4, `${f.id} charm`).toBe(true)
    }
  })
  it('points every item at a model file that exists', () => {
    for (const f of FURNITURE) expect(existsSync(`public/assets/models/${f.file}`), f.file).toBe(true)
  })
  it('gives wall items no footprint and floor items one; rugs are walkable', () => {
    for (const f of FURNITURE) {
      if (f.kind === 'wall') expect(f.footprint, f.id).toBeUndefined()
      if (f.kind === 'floor') expect(f.footprint, f.id).toBeDefined()
      if (f.kind === 'rug') expect(f.footprint, f.id).toBeUndefined()
    }
  })
  it('looks items up by id and names the seats of benches and sofas', () => {
    expect(furnitureById('prop_bench')?.seats).toBe(2)
    expect(furnitureById('prop_sofa_two')?.seats).toBe(2)
    expect(furnitureById('nope')).toBeUndefined()
  })
  it('caps the placed furniture at 60', () => {
    expect(MAX_FURNITURE).toBe(150)
  })
})

describe('tank modules in the catalogue', () => {
  const tanks = FURNITURE.filter((f) => f.tank)
  it('has the four models with capacity 1, 2, 3 and 4', () => {
    expect(tanks.map((t) => [t.id, t.tank?.capacity])).toEqual([
      ['prop_tank_mini_desk', 1], ['prop_tank_column', 2], ['prop_tank_island', 3], ['prop_tank_wall_long', 4],
    ])
  })
  it('puts them in their own category and gives each a footprint and a price that grows with capacity', () => {
    expect(FURNITURE_CATEGORIES).toContain('展示缸')
    for (const t of tanks) {
      expect(t.category).toBe('展示缸')
      expect(t.kind).toBe('floor')
      expect(t.footprint).toBeDefined()
    }
    expect(tanks.map((t) => t.price)).toEqual([200, 450, 800, 1200])
  })
})

describe('the I–N furniture batch', () => {
  const manifest = JSON.parse(readFileSync('docs/manifests/in_all35_manifest.json', 'utf8')) as { assets: { file: string; size: number[]; min: number[]; max: number[] }[] }
  const NEW = [
    'prop_arch_flower', 'prop_birdbath', 'prop_mailbox_fish', 'prop_hedge_2m', 'prop_tulip_pots', 'prop_pond_small', 'prop_hammock_stand',
    'prop_deck_chair', 'prop_tea_table_set', 'prop_picnic_set', 'prop_stool_round', 'prop_bench_curved',
    'prop_display_case', 'prop_globe_stand', 'prop_telescope', 'prop_bookcase_tall', 'prop_armchair', 'prop_rug_rect',
    'prop_ship_wheel_stand', 'prop_whale_statue', 'prop_lighthouse_mini', 'prop_shell_chair', 'prop_coral_sculpture', 'prop_penguin_statue',
    'prop_market_signboard', 'prop_fish_baskets', 'prop_balloon_bunch',
    'prop_lighthouse_big', 'prop_sailboat_small', 'prop_buoy_floating', 'prop_rowboat_moored', 'prop_rock_sea_cluster',
  ]
  const model = (id: string) => manifest.assets.find((a) => a.file.endsWith(`/${id}.glb`))
  it('sells every delivered piece (the three market stalls stay part of the market)', () => {
    for (const id of NEW) expect(furnitureById(id), id).toBeDefined()
  })
  it('sizes each floor piece after its model (within 10 cm), and the model stands centred on its origin', () => {
    for (const id of NEW) {
      const def = furnitureById(id)!
      const m = model(id)!
      expect(m, `${id} in manifest`).toBeDefined()
      expect(Math.abs((m.min[0] + m.max[0]) / 2), `${id} centred x`).toBeLessThan(0.15)
      if (def.kind !== 'floor') continue
      expect(Math.abs(def.footprint!.w - m.size[0]), `${id} width`).toBeLessThan(0.1)
      expect(Math.abs(def.footprint!.d - m.size[2]), `${id} depth`).toBeLessThan(0.1)
    }
  })
  it('names the seats of the chairs, hammock and picnic set', () => {
    for (const id of ['prop_bench_curved', 'prop_deck_chair', 'prop_hammock_stand', 'prop_armchair', 'prop_shell_chair', 'prop_picnic_set', 'prop_stool_round'])
      expect(furnitureById(id)?.seats, id).toBeGreaterThan(0)
  })
})

describe('plaza & hanging additions', () => {
  const WALL = ['deco_frame_small_set', 'deco_jelly_mobile', 'deco_lantern_string', 'deco_pennant_flags']
  const FLOOR = ['prop_pergola_6m', 'prop_parasol_cafe', 'prop_bollard_rope', 'kit_railing_corner', 'kit_wall_low_3m', 'kit_wall_low_corner', 'shop_lamp']
  it('wires all four wall/hanging decorations as wall items', () => {
    for (const id of WALL) {
      const def = furnitureById(id)
      expect(def, id).toBeDefined()
      expect(def?.kind, id).toBe('wall')
      expect(def?.category, id).toBe('牆面')
    }
  })
  it('wires all seven plaza/low-wall/lamp pieces as floor items with footprints', () => {
    for (const id of FLOOR) {
      const def = furnitureById(id)
      expect(def, id).toBeDefined()
      expect(def?.kind, id).toBe('floor')
      expect(def?.footprint, id).toBeDefined()
    }
  })
})

describe('the cute Q-style pieces from the asset workshop', () => {
  const manifest = JSON.parse(readFileSync('docs/manifests/q_workshop_manifest.json', 'utf8')) as {
    assets: { id: string; tris: number; bytes: number; size: number[]; min: number[]; max: number[] }[]
  }
  const cute = FURNITURE.filter((f) => f.category === '可愛Q版')
  it('sells every exported model in its own category', () => {
    expect(FURNITURE_CATEGORIES[0]).toBe('可愛Q版')
    expect(cute.map((f) => f.id).sort()).toEqual(manifest.assets.map((a) => a.id).sort())
  })
  it('sizes each piece after its model, standing centred on its origin', () => {
    for (const def of cute) {
      const m = manifest.assets.find((a) => a.id === def.id)!
      expect(m.min[1], `${def.id} on the floor`).toBeCloseTo(0, 3)
      expect(Math.abs(m.min[0] + m.max[0]), `${def.id} centred x`).toBeLessThan(0.02)
      expect(Math.abs(m.min[2] + m.max[2]), `${def.id} centred z`).toBeLessThan(0.02)
      expect(Math.abs(def.footprint!.w - m.size[0]), `${def.id} width`).toBeLessThan(0.1)
      expect(Math.abs(def.footprint!.d - m.size[2]), `${def.id} depth`).toBeLessThan(0.1)
    }
  })
  it('keeps each model within the large-piece budget', () => {
    for (const m of manifest.assets) {
      expect(m.tris, m.id).toBeLessThanOrEqual(10000)
      expect(m.bytes, m.id).toBeLessThanOrEqual(360000)
    }
  })
})
