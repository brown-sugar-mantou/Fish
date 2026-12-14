/**
 * Dev-only check page for the 3D Q characters: the keeper, a few visitors and the penguin shopkeeper stand next to
 * the Q-style props under the hall's own lights, so they can be compared as one set.
 * Open /Fish/tools/qchar-lab/ on `npm run dev`. Query: ?view=close|wide&pose=idle|walk&t=<seconds>
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { QCharEngine } from '../../src/scenes/shop3d/qCharEngine'
import { applyAnimeToonStyle } from '../../src/scenes/shop3d/toonStyle'
import { buildQPenguin } from '../../src/scenes/shop3d/qPenguin'

const q = new URLSearchParams(location.search)
const view = q.get('view') ?? 'close'
const pose = q.get('pose') ?? 'idle'
const t0 = Number(q.get('t') ?? 0.4)

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(window.devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0xcfe9f3)
scene.add(new THREE.HemisphereLight(0xf0f7ff, 0xe3d2b8, 1.6))
const sun = new THREE.DirectionalLight(0xfff0d6, 2.3)
sun.position.set(6, 12, 8)
scene.add(sun)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0xf2e3c8, roughness: 1 }))
floor.rotation.x = -Math.PI / 2
scene.add(floor)
applyAnimeToonStyle(THREE, floor)

const camera = new THREE.PerspectiveCamera(view === 'wide' ? 38 : 30, innerWidth / innerHeight, 0.1, 100)
if (view === 'wide') {
  camera.position.set(0.5, 6.5, 11)
  camera.lookAt(0.5, 0.6, 0)
} else if (view === 'zoom') {
  camera.position.set(0.2, 1.6, 4.6)
  camera.lookAt(0.2, 0.85, 0.6)
} else {
  camera.position.set(0.2, 3.4, 9.6)
  camera.lookAt(0.2, 0.8, -0.6)
}

const loader = new GLTFLoader()
const base = '/Fish/assets/models/'
const props: [string, number, number, number][] = [
  ['q_reef_tank.glb', -3.1, -1.0, 0.25],
  ['q_vending_machine.glb', 3.3, -0.8, -0.35],
  ['q_shipwreck.glb', 0.4, -2.6, 0],
]
await Promise.all(props.map(([f, x, z, r]) => new Promise<void>((ok) => loader.load(base + f, (g) => {
  g.scene.position.set(x, 0, z)
  g.scene.rotation.y = r
  applyAnimeToonStyle(THREE, g.scene, { outline: true })
  scene.add(g.scene)
  ok()
}, undefined, () => ok()))))

const P = QCharEngine.PRESETS
const pick = (id: string) => P.find((p) => p.id === id) ?? P[1]
const cast: [Record<string, unknown>, number, number, number][] = [
  [pick('curator'), -1.15, 0.6, 0.15],
  [pick('visitor_03'), 0.05, 0.9, -0.1],
  [pick('visitor_04'), 1.15, 0.7, -0.3],
  [pick('visitor_11'), -2.1, 1.3, 0.35],
]
const rigs = cast.map(([cfg, x, z, r]) => {
  const rig = QCharEngine.build(THREE, cfg, 'game')
  rig.root.position.set(x, 0, z)
  rig.root.rotation.y = r
  scene.add(rig.root)
  return rig
})
const penguin = buildQPenguin(THREE)
penguin.root.position.set(2.15, 0, 0.9)
penguin.root.rotation.y = -0.35
scene.add(penguin.root)

// advance the animation to t0 in fixed steps so the frame is repeatable
for (let t = 0; t <= t0; t += 1 / 60) {
  for (const r of rigs) QCharEngine.animate(r, pose, t, 1 / 60)
  penguin.update(t, 1 / 60)
}
renderer.render(scene, camera)
const tris = (o: THREE.Object3D) => { let n = 0; let calls = 0; o.traverse((m) => { const g = (m as THREE.Mesh).geometry; if ((m as THREE.Mesh).isMesh && g) { calls++; n += (g.index ? g.index.count : g.attributes.position.count) / 3 } }); return `${n} tris / ${calls} meshes` }
console.log('STATS', rigs.map((r) => tris(r.root)).join(' | '), '| penguin', tris(penguin.root))
;(window as unknown as { __ready: boolean }).__ready = true
