import baked from './thumbs.json'

/**
 * Shop thumbnails are baked ahead of time (npm run thumbs → public/assets/thumbs/<id>.webp), so the
 * shop shows small pictures instead of downloading and drawing every 3D model. thumbs.json maps each
 * baked id to a short hash of what it was drawn from; a piece missing from it is drawn in the browser.
 */
export const BAKED_THUMBS: Readonly<Record<string, string>> = baked

export function bakedThumbUrl(id: string): string | null {
  const v = BAKED_THUMBS[id]
  return v ? `${import.meta.env.BASE_URL}assets/thumbs/${id}.webp?v=${v}` : null
}
