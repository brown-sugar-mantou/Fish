import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { furnitureById } from '../../src/data/furniture'
import { BAKED_THUMBS, bakedThumbUrl } from '../../src/data/thumbs'
import { thumbSourceHash } from '../../scripts/thumb-hash'

const root = resolve(__dirname, '../..')

describe('baked shop thumbnails', () => {
  it('only lists real furniture, each with its picture on disk', () => {
    for (const id of Object.keys(BAKED_THUMBS)) {
      expect(furnitureById(id), id).toBeTruthy()
      expect(existsSync(join(root, 'public/assets/thumbs', `${id}.webp`)), id).toBe(true)
    }
  })

  it('is not stale: a changed model needs `npm run thumbs` (or its entry removed so the browser draws it)', () => {
    const stale = Object.entries(BAKED_THUMBS).filter(([id, h]) => thumbSourceHash(root, id) !== h).map(([id]) => id)
    expect(stale).toEqual([])
  })

  it('points at the baked file with a cache-busting version, and nothing for unbaked pieces', () => {
    const [id, h] = Object.entries(BAKED_THUMBS)[0]
    expect(bakedThumbUrl(id)).toBe(`${import.meta.env.BASE_URL}assets/thumbs/${id}.webp?v=${h}`)
    expect(bakedThumbUrl('no_such_piece')).toBeNull()
  })
})
