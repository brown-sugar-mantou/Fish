import type * as THREE_NS from 'three'
import { getSharedOutlineMaterial, getToonGradient } from './toonStyle'

type THREE = typeof THREE_NS

/** The penguin shopkeeper's colours: the candy set the Q props and characters use. */
const COLOR = {
  body: '#3f5f9e',
  belly: '#fbf7f0',
  beak: '#ffa77a',
  feet: '#ffa77a',
  cheek: '#ff9db5',
  bow: '#ff7f9e',
  cap: '#ffc94d',
  capBand: '#5ec4ef',
  eye: '#24445c',
  shine: '#ffffff',
}

/** Outline width (m): the same ink line the 3D characters get. */
const OUTLINE = 0.012

export interface QPenguin {
  root: THREE_NS.Group
  /** Advance the idle sway, blink and flipper wave (`time` in seconds). A wave plays for a short while after `wave()`. */
  update(time: number, dtSec: number): void
  /** Give a short jelly squeeze and wave a flipper (when tapped or a customer buys something). */
  wave(): void
  dispose(): void
}

/**
 * The penguin shopkeeper as a 3D Q-style model (it used to be a 2D picture): a round egg body, big head, white
 * belly, orange beak and feet, a pink bow tie and a little shop cap, in the same toon shading and ink outline as the
 * characters and the Q props. About 0.95 m tall, feet at y = 0, facing +Z. `stool` puts it on a little round step
 * that high (behind the shop counter it needs one to see over).
 */
export function buildQPenguin(T: THREE, opts: { stool?: number } = {}): QPenguin {
  const gradientMap = getToonGradient(T)
  const outlineMat = getSharedOutlineMaterial(T)
  const mats = new Map<string, THREE_NS.MeshToonMaterial>()
  const mat = (hex: string) => {
    let m = mats.get(hex)
    if (!m) {
      m = new T.MeshToonMaterial({ color: new T.Color(hex), gradientMap })
      mats.set(hex, m)
    }
    return m
  }
  const geos: THREE_NS.BufferGeometry[] = []
  const mesh = (geo: THREE_NS.BufferGeometry, hex: string, outline = true) => {
    geos.push(geo)
    const m = new T.Mesh(geo, mat(hex))
    if (outline) {
      geo.computeBoundingSphere()
      const r = Math.max(0.03, geo.boundingSphere?.radius ?? 0.1)
      const hull = new T.Mesh(geo, outlineMat)
      hull.scale.setScalar(1 + OUTLINE / r)
      hull.raycast = () => {}
      hull.userData.__toonOutline = true
      m.add(hull)
    }
    return m
  }
  const sphere = (r: number, w = 16, h = 12) => new T.SphereGeometry(r, w, h)

  const root = new T.Group()
  root.name = 'q_penguin'
  /** Everything above the feet: it squashes and sways. */
  const body = new T.Group()
  root.add(body)

  // egg-shaped body, wider at the bottom
  const torso = mesh(sphere(0.3), COLOR.body)
  torso.scale.set(1, 1.08, 0.92)
  torso.position.y = 0.33
  body.add(torso)
  const belly = mesh(sphere(0.25), COLOR.belly, false)
  belly.scale.set(0.92, 1.0, 0.6)
  belly.position.set(0, 0.3, 0.13)
  body.add(belly)

  // big round head
  const head = new T.Group()
  head.position.y = 0.66
  body.add(head)
  const skull = mesh(sphere(0.25, 22, 16), COLOR.body)
  skull.scale.set(1.08, 0.98, 1)
  head.add(skull)
  const face = mesh(sphere(0.2, 18, 12), COLOR.belly, false)
  face.scale.set(1.12, 0.92, 0.62)
  face.position.set(0, -0.03, 0.12)
  head.add(face)
  const eyes: THREE_NS.Object3D[] = []
  for (const side of [-1, 1]) {
    const eye = mesh(sphere(0.042, 16, 12), COLOR.eye, false)
    eye.scale.set(0.86, 1.15, 0.6)
    eye.position.set(side * 0.085, 0.0, 0.225)
    head.add(eye)
    eyes.push(eye)
    const shine = mesh(sphere(0.014, 10, 8), COLOR.shine, false)
    shine.position.set(-0.012, 0.02, 0.025)
    eye.add(shine)
    const cheek = mesh(sphere(0.035, 12, 8), COLOR.cheek, false)
    cheek.scale.set(1.2, 0.6, 0.35)
    cheek.position.set(side * 0.15, -0.065, 0.19)
    head.add(cheek)
  }
  const beak = mesh(new T.ConeGeometry(0.055, 0.1, 16), COLOR.beak)
  beak.rotation.x = Math.PI / 2
  beak.scale.set(1.2, 1, 0.75)
  beak.position.set(0, -0.06, 0.25)
  head.add(beak)

  // little shop cap with a band and a pompom
  const cap = mesh(new T.CylinderGeometry(0.13, 0.15, 0.09, 24), COLOR.cap)
  cap.position.set(0.02, 0.23, -0.01)
  cap.rotation.z = -0.12
  head.add(cap)
  const band = mesh(new T.CylinderGeometry(0.152, 0.152, 0.03, 24), COLOR.capBand, false)
  band.position.y = -0.03
  cap.add(band)
  const pom = mesh(sphere(0.04, 12, 10), COLOR.belly)
  pom.position.y = 0.065
  cap.add(pom)

  // bow tie
  for (const side of [-1, 1]) {
    const wing = mesh(new T.ConeGeometry(0.05, 0.08, 12), COLOR.bow)
    wing.rotation.z = (side * Math.PI) / 2
    wing.position.set(side * 0.045, 0.5, 0.245)
    body.add(wing)
  }
  const knot = mesh(sphere(0.026, 12, 10), COLOR.bow, false)
  knot.position.set(0, 0.5, 0.26)
  body.add(knot)

  // flippers (pivot at the shoulder)
  const flippers: THREE_NS.Group[] = []
  for (const side of [-1, 1]) {
    const pivot = new T.Group()
    pivot.position.set(side * 0.28, 0.46, 0)
    pivot.rotation.z = side * 0.25
    body.add(pivot)
    const flipper = mesh(sphere(0.12, 16, 12), COLOR.body)
    flipper.scale.set(0.32, 1, 0.62)
    flipper.position.set(side * 0.02, -0.11, 0)
    pivot.add(flipper)
    flippers.push(pivot)
  }

  // feet stay on the ground (or the stool)
  const stand = new T.Group()
  root.add(stand)
  for (const side of [-1, 1]) {
    const foot = mesh(sphere(0.07, 14, 10), COLOR.feet)
    foot.scale.set(1.1, 0.42, 1.5)
    foot.position.set(side * 0.11, 0.03, 0.08)
    stand.add(foot)
  }
  const stoolH = opts.stool ?? 0
  if (stoolH > 0) {
    const stool = mesh(new T.CylinderGeometry(0.26, 0.28, stoolH, 24), COLOR.cheek)
    stool.position.y = stoolH / 2
    root.add(stool)
    const top = mesh(new T.CylinderGeometry(0.27, 0.27, 0.04, 24), COLOR.belly, false)
    top.position.y = stoolH / 2 - 0.005
    stool.add(top)
    stand.position.y = stoolH
    body.position.y = stoolH
  }

  let waveT = -1
  let pokeT = -1
  let blinkIn = 2.5
  return {
    root,
    update(time, dtSec) {
      // gentle Q sway and breathing
      const breathe = 1 + 0.02 * Math.sin(time * 2.4)
      let sy = breathe
      if (pokeT >= 0) {
        pokeT += dtSec
        if (pokeT > 0.45) pokeT = -1
        else sy *= 1 - 0.12 * Math.exp(-7 * pokeT) * Math.cos(22 * pokeT)
      }
      body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy))
      body.rotation.z = 0.05 * Math.sin(time * 1.3)
      head.rotation.y = 0.18 * Math.sin(time * 0.7)
      // flippers flap a little; one waves after wave()
      flippers[0].rotation.z = -0.25 - 0.08 * Math.sin(time * 2.4)
      let right = 0.25 + 0.08 * Math.sin(time * 2.4 + 1)
      if (waveT >= 0) {
        waveT += dtSec
        if (waveT > 1.4) waveT = -1
        else right = 1.9 + 0.45 * Math.sin(waveT * 14)
      }
      flippers[1].rotation.z = right
      // blink every few seconds
      blinkIn -= dtSec
      const closed = blinkIn < 0 && blinkIn > -0.12
      if (blinkIn <= -0.12) blinkIn = 2.5 + Math.random() * 2.5
      for (const e of eyes) e.scale.y = closed ? 0.15 : 1.15
    },
    wave() {
      waveT = 0
      pokeT = 0
    },
    dispose() {
      for (const g of geos) g.dispose()
      for (const m of mats.values()) m.dispose()
    },
  }
}
