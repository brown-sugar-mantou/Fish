import type * as THREE_NS from 'three'

/**
 * Static shadows: the sun's shadow map is drawn once and kept, not redrawn every frame.
 *
 * The hall itself does not move, so its shadows only need drawing again when something that casts one changes: the
 * shadow box follows the camera to a new region, furniture or ground tiles are placed, the market fences go up or
 * down, or the quality mode turns shadows back on. Characters walk about all the time, so they do not cast into the
 * map (they would leave stale shadows behind); each gets a soft round shadow at its feet instead, which costs no
 * shadow pass at all.
 */

type Three = typeof THREE_NS

/** Stop the renderer from redrawing the shadow map each frame; it is drawn once now and on {@link refreshShadows}. */
export function useStaticShadows(renderer: THREE_NS.WebGLRenderer): void {
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
}

/**
 * Draw the shadow map again on the next frame. Safe to call while shadows are off: the request waits until they are
 * turned back on.
 */
export function refreshShadows(renderer: THREE_NS.WebGLRenderer): void {
  renderer.shadowMap.needsUpdate = true
}

const CONTACT_NAME = '__contactShadow'
const CONTACT_RADIUS = 0.32
const TEX_SIZE = 32

interface ContactParts {
  geo: THREE_NS.CircleGeometry
  mat: THREE_NS.MeshBasicMaterial
}

/**
 * One geometry, texture and material shared by every character's foot shadow (per three.js module). A rig's own
 * dispose() may dispose the geometry and material along with its meshes; three.js simply uploads them again when
 * another character still uses them, so sharing stays safe.
 */
const shared = new WeakMap<Three, ContactParts>()

function contactParts(T: Three): ContactParts {
  let parts = shared.get(T)
  if (!parts) {
    // a soft round blot, darkest in the middle (made from bytes so it needs no canvas)
    const data = new Uint8Array(TEX_SIZE * TEX_SIZE * 4)
    const c = (TEX_SIZE - 1) / 2
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        const d = Math.min(1, Math.hypot(x - c, y - c) / c)
        const i = (y * TEX_SIZE + x) * 4
        data[i + 3] = Math.round(255 * 0.4 * (1 - d * d))
      }
    }
    const tex = new T.DataTexture(data, TEX_SIZE, TEX_SIZE, T.RGBAFormat)
    tex.magFilter = T.LinearFilter
    tex.minFilter = T.LinearFilter
    tex.needsUpdate = true
    const geo = new T.CircleGeometry(CONTACT_RADIUS, 20)
    geo.rotateX(-Math.PI / 2)
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0x000000 })
    parts = { geo, mat }
    shared.set(T, parts)
  }
  return parts
}

/**
 * Make a moving character fit static shadows: none of its meshes cast into the shadow map (they still receive the
 * hall's shadows), and a soft round shadow sits on the floor under it. Calling it again on the same root does nothing.
 */
export function groundCharacter(T: Three, root: THREE_NS.Object3D): void {
  root.traverse((o) => {
    o.castShadow = false
  })
  if (root.getObjectByName(CONTACT_NAME)) return
  const { geo, mat } = contactParts(T)
  const blot = new T.Mesh(geo, mat)
  blot.name = CONTACT_NAME
  blot.position.y = 0.012
  blot.renderOrder = 1
  blot.raycast = () => {}
  root.add(blot)
}
