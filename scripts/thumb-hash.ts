import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { furnitureById } from '../src/data/furniture'
import { isCustomMachineModel } from '../src/scenes/shop3d/interactiveMachines'

/** Bump to re-bake every thumbnail (for example after changing the lights in thumbRenderer.ts). */
export const THUMB_RENDER_VERSION = 'r1'

/** Short hash of what a furniture thumbnail is drawn from: its model file, or the code of a built machine. */
export function thumbSourceHash(root: string, id: string): string {
  const def = furnitureById(id)
  if (!def) throw new Error(`unknown furniture ${id}`)
  const h = createHash('sha1').update(THUMB_RENDER_VERSION).update(id)
  if (isCustomMachineModel(id)) h.update(readFileSync(join(root, 'src/scenes/shop3d/interactiveMachines.ts')))
  else h.update(readFileSync(join(root, 'public/assets/models', def.file)))
  return h.digest('hex').slice(0, 10)
}
