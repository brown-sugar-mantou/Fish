/*
 * Cute trims for the Q pieces (runs in the workshop page after qify.js, three.js r128). A module lists them in
 * tools/asset-workshop/modules.json:
 *
 *   "accents": [{ "shape": "star", "on": "top", "x": 0.6, "size": 0.26, "color": "butter_yellow" }]
 *
 *   shape  star | heart | bubble | shell | fish
 *   on     top   stands on the surface found straight below (x, z); turned a little towards the game camera
 *          front sticks flat on the front (+z) face found straight behind (x, y)
 *   x      -1..1 across the width (0 = centre), z -1..1 front to back for "top", y 0..1 up the height for "front"
 *   size   height in metres (default 0.22); color a name from src/data/palette.ts (default per shape)
 *
 * A trim reuses the piece's material of the same palette colour, so it rarely adds a material.
 */
(function () {
  const DEFAULT_COLOR = { star: 'butter_yellow', heart: 'coral_pink', bubble: 'light_aqua', shell: 'pale_pink', fish: 'peach' }
  const FACE_CAMERA = 0.45 // radians: the hall camera looks from the front right

  function extrude(shape, s, depth) {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelThickness: s * 0.07, bevelSize: s * 0.06, bevelSegments: 2, curveSegments: 5,
    })
    g.computeBoundingBox()
    const c = new THREE.Vector3(); g.boundingBox.getCenter(c)
    g.translate(-c.x, -g.boundingBox.min.y, -c.z) // bottom centre at the origin
    return g
  }
  function star(s) {
    const sh = new THREE.Shape()
    const R = s * 0.5, r = R * 0.5
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r : R
      i ? sh.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : sh.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
    }
    return [{ g: extrude(sh, s, s * 0.16) }]
  }
  function heart(s) {
    const k = s / 1.0
    const sh = new THREE.Shape()
    sh.moveTo(0, -0.42 * k)
    sh.bezierCurveTo(-0.15 * k, -0.25 * k, -0.5 * k, -0.08 * k, -0.5 * k, 0.17 * k)
    sh.bezierCurveTo(-0.5 * k, 0.42 * k, -0.18 * k, 0.5 * k, 0, 0.28 * k)
    sh.bezierCurveTo(0.18 * k, 0.5 * k, 0.5 * k, 0.42 * k, 0.5 * k, 0.17 * k)
    sh.bezierCurveTo(0.5 * k, -0.08 * k, 0.15 * k, -0.25 * k, 0, -0.42 * k)
    return [{ g: extrude(sh, s, s * 0.18) }]
  }
  function shell(s) {
    const sh = new THREE.Shape()
    const R = s * 0.55, n = 5
    sh.moveTo(0, 0)
    for (let i = 0; i <= n * 4; i++) {
      const a = Math.PI * 0.12 + (Math.PI * 0.76 * i) / (n * 4)
      const bump = 1 + 0.08 * Math.abs(Math.sin((i / 4) * Math.PI))
      sh.lineTo(Math.cos(a) * R * bump, Math.sin(a) * R * bump)
    }
    sh.lineTo(0, 0)
    const g = extrude(sh, s, s * 0.14)
    const hinge = new THREE.SphereGeometry(s * 0.12, 10, 6).scale(1.4, 1, 0.8).translate(0, s * 0.05, 0)
    return [{ g }, { g: hinge }]
  }
  function bubble(s) {
    const big = new THREE.SphereGeometry(s * 0.3, 12, 8).translate(0, s * 0.3, 0)
    const mid = new THREE.SphereGeometry(s * 0.18, 10, 6).translate(s * 0.34, s * 0.66, 0)
    const tiny = new THREE.SphereGeometry(s * 0.11, 8, 6).translate(s * 0.12, s * 0.9, 0)
    const shine = new THREE.SphereGeometry(s * 0.07, 8, 6).translate(-s * 0.1, s * 0.42, s * 0.22)
    return [{ g: big }, { g: mid }, { g: tiny }, { g: shine, color: 'wall_white' }]
  }
  function fish(s) {
    const body = new THREE.SphereGeometry(s * 0.5, 12, 8).scale(1, 0.72, 0.45).translate(0, s * 0.5, 0)
    const ts = new THREE.Shape()
    ts.moveTo(0, 0); ts.lineTo(s * 0.32, s * 0.24); ts.quadraticCurveTo(s * 0.24, 0, s * 0.32, -s * 0.24); ts.lineTo(0, 0)
    const tail = new THREE.ExtrudeGeometry(ts, { depth: s * 0.08, bevelEnabled: true, bevelThickness: s * 0.04, bevelSize: s * 0.03, bevelSegments: 1, curveSegments: 4 })
      .translate(s * 0.4, s * 0.5, -s * 0.04)
    const eye = new THREE.SphereGeometry(s * 0.07, 8, 6).translate(-s * 0.24, s * 0.58, s * 0.2)
    const cheek = new THREE.SphereGeometry(s * 0.06, 8, 6).scale(1.3, 0.8, 0.5).translate(-s * 0.12, s * 0.44, s * 0.21)
    return [{ g: body }, { g: tail }, { g: eye, color: 'navy' }, { g: cheek, color: 'coral_pink' }]
  }
  const SHAPES = { star, heart, shell, bubble, fish }

  function material(root, name) {
    let found = null
    root.traverse((o) => { if (!found && o.isMesh && o.material.name === name) found = o.material })
    if (found) return found
    const p = window.__Q.palette.find((c) => c.name === name)
    if (!p) throw new Error(`accent colour ${name} is not in the palette`)
    return new THREE.MeshStandardMaterial({ name, color: p.lin.clone(), roughness: 0.85, metalness: 0 })
  }

  const EXTRA = { bubble: ['wall_white'], fish: ['navy', 'coral_pink'], star: [], heart: [], shell: [] }
  /** The palette colours an accent paints with (qify keeps room for them under the material budget). */
  window.__qAccentColours = (a) => [a.color || DEFAULT_COLOR[a.shape], ...(EXTRA[a.shape] || [])]

  window.__qAccents = function (root, accents) {
    root.updateMatrixWorld(true)
    const solids = []
    root.traverse((o) => { if (o.isMesh && !o.material.transparent) solids.push(o) })
    const box = new THREE.Box3().setFromObject(root)
    const size = new THREE.Vector3(); box.getSize(size)
    const ray = new THREE.Raycaster()
    for (const a of accents) {
      const make = SHAPES[a.shape]
      if (!make) throw new Error(`unknown accent shape ${a.shape}`)
      const s = a.size || 0.22
      const x = (box.min.x + box.max.x) / 2 + (a.x || 0) * size.x / 2
      const pos = new THREE.Vector3()
      let turn = 0
      if (a.on === 'front') {
        const y = box.min.y + (a.y ?? 0.6) * size.y
        ray.set(new THREE.Vector3(x, y, box.max.z + 1), new THREE.Vector3(0, 0, -1))
        const hit = ray.intersectObjects(solids, false)[0]
        if (!hit) throw new Error(`${a.shape}: nothing on the front at x ${x.toFixed(2)}, y ${y.toFixed(2)}`)
        pos.set(x, y - s / 2, hit.point.z + s * 0.02)
      } else {
        const z = (box.min.z + box.max.z) / 2 + (a.z || 0) * size.z / 2
        ray.set(new THREE.Vector3(x, box.max.y + 1, z), new THREE.Vector3(0, -1, 0))
        const hit = ray.intersectObjects(solids, false)[0]
        if (!hit) throw new Error(`${a.shape}: nothing to stand on at x ${x.toFixed(2)}, z ${z.toFixed(2)}`)
        pos.set(x, hit.point.y - s * 0.06, z)
        turn = FACE_CAMERA
      }
      for (const part of make(s)) {
        const m = new THREE.Mesh(part.g, material(root, part.color || a.color || DEFAULT_COLOR[a.shape]))
        m.name = `accent_${a.shape}`
        m.position.copy(pos)
        m.rotation.y = turn + (a.turn || 0)
        root.add(m)
      }
    }
  }
})()
