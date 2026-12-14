import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { furnitureById } from '../../data/furniture'
import { applyAnimeToonStyle } from './toonStyle'
import { buildInteractiveMachine3D, isCustomMachineModel } from './interactiveMachines'

const cache = new Map<string, string>()
const inflight = new Map<string, Promise<string>>()
/** How many mounted thumbnails still want each id; a queued job nobody wants any more is skipped. */
const wanted = new Map<string, number>()
let queue: Promise<void> = Promise.resolve()

/** A thumbnail stopped wanting its picture (it scrolled away or its tab was closed). */
export function releaseFurnitureThumb(id: string): void {
  const n = (wanted.get(id) ?? 0) - 1
  if (n > 0) wanted.set(id, n)
  else wanted.delete(id)
}

interface Rig {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  loader: GLTFLoader
  holder: THREE.Group
}

let rig: Rig | null = null

function getRig(): Rig {
  if (rig) return rig
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(160, 160, false)
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12

  const scene = new THREE.Scene()
  const hemi = new THREE.HemisphereLight(0xeef8ff, 0x6a8ba8, 1.35)
  scene.add(hemi)
  const key = new THREE.DirectionalLight(0xfff6e8, 1.45)
  key.position.set(4, 7, 5)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0x9edbff, 0.65)
  rim.position.set(-4, 3, -4)
  scene.add(rim)

  const holder = new THREE.Group()
  scene.add(holder)

  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100)
  const loader = new GLTFLoader()
  rig = { renderer, scene, camera, loader, holder }
  return rig
}

export function peekFurnitureThumb(id: string): string | undefined {
  return cache.get(id)
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.geometry?.dispose()
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
    for (const m of mats) {
      if (m.userData?.__sharedMaterial) continue
      const anyMat = m as THREE.MeshStandardMaterial
      anyMat.map?.dispose()
      anyMat.alphaMap?.dispose()
      anyMat.emissiveMap?.dispose()
      anyMat.normalMap?.dispose()
      anyMat.bumpMap?.dispose()
      m.dispose()
    }
  })
}

/**
 * Render a furniture piece to a picture. Each call counts as one viewer of the id until
 * releaseFurnitureThumb; when every viewer has gone before the job starts, the job is skipped ('').
 * format 'image/webp' is used to bake the static thumbnails (scripts/bake-thumbs.mjs).
 */
export function getFurnitureThumb(id: string, format: 'image/png' | 'image/webp' = 'image/png'): Promise<string> {
  const hit = cache.get(id)
  if (hit) return Promise.resolve(hit)
  wanted.set(id, (wanted.get(id) ?? 0) + 1)
  const pending = inflight.get(id)
  if (pending) return pending

  const def = furnitureById(id)
  if (!def) return Promise.resolve('')

  const url = `${import.meta.env.BASE_URL}assets/models/${def.file}`
  const job = new Promise<string>((resolve) => {
    queue = queue
      .then(async () => {
        if (cache.has(id)) {
          inflight.delete(id)
          resolve(cache.get(id)!)
          return
        }
        if (!wanted.has(id)) {
          inflight.delete(id)
          resolve('') // nobody is looking any more: leave it for the next time it is shown
          return
        }
        let model: THREE.Object3D | null = null
        try {
          const r = getRig()
          if (isCustomMachineModel(id)) {
            model = buildInteractiveMachine3D(THREE, id, false)
          } else {
            const gltf = await r.loader.loadAsync(url)
            model = gltf.scene
            applyAnimeToonStyle(THREE, model, { outline: false })
          }
          r.holder.clear()
          r.holder.add(model)

          const box = new THREE.Box3().setFromObject(model)
          const size = new THREE.Vector3()
          const center = new THREE.Vector3()
          box.getSize(size)
          box.getCenter(center)
          model.position.sub(center)

          const maxDim = Math.max(size.x, size.y, size.z, 0.25)
          const fovRad = (r.camera.fov * Math.PI) / 180
          const dist = (maxDim / 2 / Math.tan(fovRad / 2)) * 1.48

          r.camera.position.set(dist * 0.68, dist * 0.56, dist * 0.78)
          r.camera.lookAt(0, 0, 0)
          r.camera.updateProjectionMatrix()

          r.renderer.setClearColor(0x000000, 0)
          r.renderer.render(r.scene, r.camera)
          const dataUrl = r.renderer.domElement.toDataURL(format)
          r.holder.clear()
          disposeObject(model)
          model = null

          cache.set(id, dataUrl)
          resolve(dataUrl)
          // Yield a frame so bulk shop thumbnails don't freeze UI interactions
          await new Promise<void>((res) => setTimeout(res, 0))
        } catch {
          if (model) disposeObject(model)
          resolve('')
        } finally {
          inflight.delete(id)
          wanted.delete(id)
        }
      })
      .catch(() => {
        inflight.delete(id)
        resolve('')
      })
  })

  inflight.set(id, job)
  return job
}
