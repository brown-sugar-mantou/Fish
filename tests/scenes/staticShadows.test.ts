import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { groundCharacter, refreshShadows, useStaticShadows } from '../../src/scenes/shop3d/staticShadows'

/** Just the part of a renderer the helpers touch (a real WebGLRenderer needs a GL context). */
function fakeRenderer() {
  return { shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false } } as unknown as THREE.WebGLRenderer
}

describe('static shadows', () => {
  it('stops per-frame shadow redraws and asks for one first draw', () => {
    const r = fakeRenderer()
    useStaticShadows(r)
    expect(r.shadowMap.autoUpdate).toBe(false)
    expect(r.shadowMap.needsUpdate).toBe(true)
  })

  it('refreshShadows asks for exactly one more draw', () => {
    const r = fakeRenderer()
    useStaticShadows(r)
    r.shadowMap.needsUpdate = false // (what the renderer does after drawing)
    refreshShadows(r)
    expect(r.shadowMap.needsUpdate).toBe(true)
    expect(r.shadowMap.autoUpdate).toBe(false)
  })
})

describe('groundCharacter', () => {
  function character(): THREE.Group {
    const root = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    body.castShadow = true
    body.receiveShadow = true
    const head = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshBasicMaterial())
    head.castShadow = true
    body.add(head)
    root.add(body)
    return root
  }

  it('keeps moving characters out of the shadow map but lets them receive shadows', () => {
    const root = character()
    groundCharacter(THREE, root)
    root.traverse((o) => expect(o.castShadow).toBe(false))
    expect((root.children[0] as THREE.Mesh).receiveShadow).toBe(true)
  })

  it('puts one soft shadow on the floor, even when called twice, shared between characters', () => {
    const a = character()
    const b = character()
    groundCharacter(THREE, a)
    groundCharacter(THREE, a)
    groundCharacter(THREE, b)
    const blots = (root: THREE.Object3D) => root.children.filter((c) => c.name === '__contactShadow') as THREE.Mesh[]
    expect(blots(a)).toHaveLength(1)
    const [blot] = blots(a)
    expect(blot.position.y).toBeGreaterThan(0)
    expect(blot.position.y).toBeLessThan(0.05)
    expect(blot.castShadow).toBe(false)
    expect(blots(b)[0].geometry).toBe(blot.geometry)
    expect(blots(b)[0].material).toBe(blot.material)
    // it lies flat on the floor
    blot.geometry.computeBoundingBox()
    const bb = blot.geometry.boundingBox!
    expect(bb.max.y - bb.min.y).toBeLessThan(1e-6)
  })
})
