import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { applyAnimeToonStyle } from '../../src/scenes/shop3d/toonStyle'
import { ensurePlanarXYUVs, computePerpendicularFrontShot } from '../../src/scenes/minigames/anchorUtils'

describe('toonStyle & anchorUtils fixes', () => {
  it('centers outline around minY=0 bounding box without lifting bottom', () => {
    const group = new THREE.Group()
    const geo = new THREE.BoxGeometry(0.4, 0.8, 0.4)
    geo.translate(0, 0.4, 0) // minY = 0, centerY = 0.4
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x55aaff }))
    group.add(mesh)

    applyAnimeToonStyle(THREE, group, { outline: true })
    expect(mesh.children.length).toBe(1)
    const outline = mesh.children[0] as THREE.Mesh
    const box = new THREE.Box3().setFromObject(outline)
    expect(box.min.y).toBeLessThan(0) // symmetrical expansion below y=0
    expect(box.max.y - 0.8).toBeCloseTo(-box.min.y, 3)
  })

  it('skips outline on flat PlaneGeometry meshes to prevent Z-fighting', () => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff }))
    applyAnimeToonStyle(THREE, plane, { outline: true })
    expect(plane.children.length).toBe(0)
  })

  it('skips outline on the sheet parts of Q workshop models (merged leaves read as a box but are drawn both sides)', () => {
    const leaves = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.5), new THREE.MeshStandardMaterial({ color: 0x55cc66, side: THREE.DoubleSide }))
    leaves.name = '14_scenery_kelp_forest_flat2'
    applyAnimeToonStyle(THREE, leaves, { outline: true })
    expect(leaves.children.length).toBe(0)
    expect((leaves.material as THREE.Material).side).toBe(THREE.DoubleSide)
  })

  it('generates planar XY UVs when missing and computes perpendicular front shots', () => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 2, 4, 0]), 3))
    const mesh = new THREE.Mesh(geo)
    ensurePlanarXYUVs(mesh)
    const uv = geo.getAttribute('uv')
    expect(uv).toBeDefined()
    expect(uv.getX(0)).toBeCloseTo(0)
    expect(uv.getX(1)).toBeCloseTo(1)
    expect(uv.getY(2)).toBeCloseTo(1)

    const grp = new THREE.Group()
    grp.rotation.y = Math.PI / 2 // local +Z points along +X
    const shot = computePerpendicularFrontShot(grp, new THREE.Vector3(1, 1, 0), 2)
    expect(shot.pos[0]).toBeCloseTo(3, 3)
    expect(shot.pos[2]).toBeCloseTo(0, 3)
  })

  it('shares cached toon materials and a single opaque outline material across meshes', () => {
    const sharedSrcMat = new THREE.MeshStandardMaterial({ color: 0x33aa88 })
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), sharedSrcMat)
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), sharedSrcMat)
    const root = new THREE.Group()
    root.add(m1, m2)

    applyAnimeToonStyle(THREE, root, { outline: true })
    expect(m1.material).toBe(m2.material)
    const o1 = m1.children[0] as THREE.Mesh
    const o2 = m2.children[0] as THREE.Mesh
    expect(o1.material).toBe(o2.material)
    expect((o1.material as THREE.MeshBasicMaterial).transparent).toBe(false)
  })

  it('caps real PointLights to <= 4 in NightLightController even with 16 lit lamps', async () => {
    const { NightLightController } = await import('../../src/scenes/shop3d/nightLighting')
    const scene = new THREE.Scene()
    const ctrl = new NightLightController()
    const placed: Array<{ uid: string; itemId: string }> = []
    const furnMap = new Map<string, { obj: THREE.Object3D }>()
    for (let i = 0; i < 16; i++) {
      const uid = `lamp_${i}`
      placed.push({ uid, itemId: 'prop_lamp_post' })
      const g = new THREE.Group()
      g.position.set(i * 2, 0, 0)
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 1.5, 0.2),
        new THREE.MeshToonMaterial({ name: 'butter_yellow', color: 0xffee99 }),
      )
      g.add(bulb)
      scene.add(g)
      furnMap.set(uid, { obj: g })
    }
    // Stub document.createElement('canvas') for radial glow textures in node/jsdom
    const origCreate = globalThis.document?.createElement?.bind(globalThis.document)
    const noop = () => {}
    const fakeCtx = {
      createRadialGradient: () => ({ addColorStop: noop }),
      fillRect: noop,
    }
    const fakeDoc = { createElement: () => ({ width: 128, height: 128, getContext: () => fakeCtx }) }
    if (!origCreate) (globalThis as unknown as { document: unknown }).document = fakeDoc
    try {
      ctrl.sync(THREE, scene, placed, furnMap, new Map(), 1.0, 0, 0)
      let pointLights = 0
      scene.traverse((o) => {
        if ((o as THREE.PointLight).isPointLight) pointLights++
      })
      expect(pointLights).toBeLessThanOrEqual(4)
      expect(pointLights).toBeGreaterThan(0)
    } finally {
      ctrl.dispose()
      if (!origCreate) delete (globalThis as unknown as { document?: unknown }).document
    }
  })
})
