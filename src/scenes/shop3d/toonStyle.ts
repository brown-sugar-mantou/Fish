import type * as THREE_NS from 'three'

type THREE = typeof THREE_NS

const gradientCache = new WeakMap<THREE, THREE_NS.DataTexture>()
const toonMatCache = new WeakMap<THREE, WeakMap<THREE_NS.Material, THREE_NS.Material>>()
const outlineMatCache = new WeakMap<THREE, THREE_NS.MeshBasicMaterial>()

/** Shared opaque anime ink outline material (avoids per-mesh material creation & transparent-queue sorting). */
export function getSharedOutlineMaterial(T: THREE): THREE_NS.MeshBasicMaterial {
  const hit = outlineMatCache.get(T)
  if (hit) return hit
  const mat = new T.MeshBasicMaterial({
    color: 0x263f5b,
    side: T.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  })
  mat.userData.__sharedMaterial = true
  outlineMatCache.set(T, mat)
  return mat
}

/** 4-band cel-shading gradient map (soft anime palette: bright highlight, clean base, pastel shadow). */
export function getToonGradient(T: THREE): THREE_NS.DataTexture {
  const hit = gradientCache.get(T)
  if (hit) return hit
  // 4x1 RGBA luminance bands
  const data = new Uint8Array([
    152, 152, 168, 255, // cool anime shadow
    202, 204, 214, 255, // mid-shadow
    242, 242, 245, 255, // main lit surface
    255, 255, 255, 255, // crisp highlight
  ])
  const tex = new T.DataTexture(data, 4, 1, T.RGBAFormat)
  tex.minFilter = T.NearestFilter
  tex.magFilter = T.NearestFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  gradientCache.set(T, tex)
  return tex
}

function boostAnimeColor(color: THREE_NS.Color): THREE_NS.Color {
  const c = color.clone()
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  // Gently lift saturation & lightness for a vibrant Ghibli/ACNH anime feel
  hsl.s = Math.min(1, hsl.s * 1.12 + (hsl.s > 0.05 ? 0.03 : 0))
  hsl.l = Math.min(0.95, hsl.l * 1.04 + 0.015)
  c.setHSL(hsl.h, hsl.s, hsl.l)
  return c
}

function toToonMaterial(T: THREE, mat: THREE_NS.Material, gradientMap: THREE_NS.DataTexture): THREE_NS.Material {
  if ((mat as { isMeshToonMaterial?: boolean }).isMeshToonMaterial) return mat
  // Keep transparent glass, water, and sprite/shader materials intact so aquariums stay crystal clear
  if (mat.transparent && mat.opacity < 0.88) return mat
  let perT = toonMatCache.get(T)
  if (!perT) {
    perT = new WeakMap<THREE_NS.Material, THREE_NS.Material>()
    toonMatCache.set(T, perT)
  }
  const cached = perT.get(mat)
  if (cached) return cached
  const anyMat = mat as unknown as {
    isMeshStandardMaterial?: boolean
    isMeshPhysicalMaterial?: boolean
    isMeshLambertMaterial?: boolean
    isMeshPhongMaterial?: boolean
    color?: THREE_NS.Color
    map?: THREE_NS.Texture | null
    alphaMap?: THREE_NS.Texture | null
    emissive?: THREE_NS.Color
    emissiveMap?: THREE_NS.Texture | null
    emissiveIntensity?: number
    normalMap?: THREE_NS.Texture | null
    bumpMap?: THREE_NS.Texture | null
    bumpScale?: number
    vertexColors?: boolean
  }
  if (
    !anyMat.isMeshStandardMaterial &&
    !anyMat.isMeshPhysicalMaterial &&
    !anyMat.isMeshLambertMaterial &&
    !anyMat.isMeshPhongMaterial
  ) {
    return mat
  }

  const toon = new T.MeshToonMaterial({
    name: mat.name,
    color: anyMat.color ? boostAnimeColor(anyMat.color) : new T.Color(0xffffff),
    map: anyMat.map ?? null,
    alphaMap: anyMat.alphaMap ?? null,
    emissive: anyMat.emissive ? anyMat.emissive.clone() : new T.Color(0x000000),
    emissiveMap: anyMat.emissiveMap ?? null,
    emissiveIntensity: anyMat.emissiveIntensity ?? 1,
    normalMap: anyMat.normalMap ?? null,
    bumpMap: anyMat.bumpMap ?? null,
    bumpScale: anyMat.bumpScale ?? 1,
    gradientMap,
    transparent: mat.transparent,
    opacity: mat.opacity,
    alphaTest: mat.alphaTest,
    side: mat.side,
    vertexColors: !!anyMat.vertexColors,
    depthWrite: mat.depthWrite,
    depthTest: mat.depthTest,
  })
  perT.set(mat, toon)
  return toon
}

export interface ToonOptions {
  /** Add subtle dark-navy anime ink outline on opaque meshes (best for close-up stages/props, skip for distant hall furniture & floors). */
  outline?: boolean
}

/**
 * Converts all standard/lambert/phong meshes in `root` (buildings, walls, floor tiles, furniture, props)
 * into vibrant cel-shaded anime toon materials. Safe to call multiple times (idempotent).
 */
export function applyAnimeToonStyle(T: THREE, root: THREE_NS.Object3D, opts: ToonOptions = {}): void {
  const gradient = getToonGradient(T)
  const sharedOutline = opts.outline ? getSharedOutlineMaterial(T) : null
  const meshes: THREE_NS.Mesh[] = []
  root.traverse((obj) => {
    const m = obj as THREE_NS.Mesh
    if (m.isMesh && !m.userData.__toonOutline && !m.userData.__toonApplied) {
      meshes.push(m)
    }
  })

  for (const mesh of meshes) {
    mesh.userData.__toonApplied = true
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((mat) => toToonMaterial(T, mat, gradient))
    } else if (mesh.material) {
      mesh.material = toToonMaterial(T, mesh.material, gradient)
    }

    if (sharedOutline && mesh.geometry) {
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
      const lname = (mesh.name || '').toLowerCase()
      const matName = ((mat as { name?: string })?.name || '').toLowerCase()
      const skipName =
        lname.includes('shadow') ||
        lname.includes('glass') ||
        lname.includes('water') ||
        lname.includes('photo_canvas') ||
        lname.includes('_flat') || // sheet parts of the Q workshop models (leaves, blades) are drawn from both sides
        matName.includes('glass') ||
        matName.includes('shadow')
      if (mat && (!mat.transparent || mat.opacity >= 0.92) && !skipName) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
        const bb = mesh.geometry.boundingBox
        if (bb) {
          const sxSize = bb.max.x - bb.min.x
          const sySize = bb.max.y - bb.min.y
          const szSize = bb.max.z - bb.min.z
          const minAxis = Math.min(sxSize, sySize, szSize)
          // Skip flat 2D planes & wafer-thin plates (< 1.2cm) where backface outlines cause Z-fighting
          if (minAxis >= 0.012) {
            const hx = sxSize * 0.5
            const hy = sySize * 0.5
            const hz = szSize * 0.5
            const thickness = 0.0045
            const sx = 1 + Math.min(0.045, thickness / Math.max(0.02, hx))
            const sy = 1 + Math.min(0.045, thickness / Math.max(0.02, hy))
            const sz = 1 + Math.min(0.045, thickness / Math.max(0.02, hz))
            const cx = (bb.min.x + bb.max.x) * 0.5
            const cy = (bb.min.y + bb.max.y) * 0.5
            const cz = (bb.min.z + bb.max.z) * 0.5

            const outline = new T.Mesh(mesh.geometry, sharedOutline)
            outline.userData.__toonOutline = true
            outline.scale.set(sx, sy, sz)
            // Keep outline centered on geometry's own bounding box even when pivot is at minY = 0
            outline.position.set(cx * (1 - sx), cy * (1 - sy), cz * (1 - sz))
            outline.raycast = () => {}
            mesh.add(outline)
          }
        }
      }
    }
  }
}
