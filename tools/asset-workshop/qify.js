/*
 * Cute "Q" conversion for the V2.1 asset workshop (runs inside tools/asset-workshop/original/v2_1_3d_b62.html,
 * three.js r128, injected by export.mjs). It rebuilds a module with:
 *   - every box and bevelled box turned into a fat rounded box (no sharp corners),
 *   - candy pastel colours instead of the PBR textures (the game turns them into toon materials and outlines),
 *   - details under 3.5 cm, preview fish, swim-zone wires and built-in lights left out,
 *   - the height squashed to Q.squashY (footprint unchanged),
 *   - meshes merged per material so a module costs a handful of draw calls, origin moved to the bottom centre,
 * and exports it as a binary glTF with the origin at the bottom centre, units in metres.
 */
(function () {
  const Q = {
    squashY: 0.82,
    minDetail: 0.035, // drop parts whose longest side is shorter than this (m)
    minThin: 0.02, // ... or whose middle side is thinner than this (hairline trims)
    flatBelow: 0.04, // boxes thinner than this stay plain boxes
    roundSoft: 0.2, // corner radius cap for the workshop's bevelled boxes (m)
    roundBox: 0.12, // corner radius cap for plain boxes (m)
    roundSegments: 3,
    // smooth, puffy finish (batch 2D): rounded rims on cylinders, mochi-smooth rocks, no matchstick poles
    cylSegments: 28,
    sphereSegments: 16, // radial segments of a fat cylinder (thin ones get fewer)
    minPole: 0.04, // tall posts thinner than this radius get this radius
    smoothRocks: 3, // smoothing passes on lumpy rock / ice / blob shapes
    snapWithin: 0.06, // how close a colour must be to a palette colour to take it (weighted sRGB distance squared)
    cfg: { style: 'pastel', baseColor: '#5ec4ef', stoneColor: '#fff1d6', metalColor: '#ffc94d', accentColor: '#ff7f9e', ledColor: '#4fd8c4', ledPower: 0.8 },
  }
  window.__Q = Q

  // ---- geometry: rounded boxes everywhere while a Q build runs ----
  const OrigBox = THREE.BoxGeometry
  let qBuild = false
  function roundedBox(w, h, d, cap) {
    w = Math.max(w, 0.012); h = Math.max(h, 0.012); d = Math.max(d, 0.012)
    const m = Math.min(w, h, d)
    if (m < Q.flatBelow) return new OrigBox(w, h, d) // a thin panel: rounding would not show, keep it 12 triangles
    const r = Math.max(0.006, Math.min(m * 0.49, cap))
    return new THREE.RoundedBoxGeometry(w, h, d, m > 0.45 ? Q.roundSegments : m > 0.12 ? 2 : 1, r)
  }
  const bevelled = window.createBeveledBox
  const chamfered = window.createChamferOctBox
  window.createBeveledBox = (w, h, d, r, bev) => (qBuild ? roundedBox(w, h, d, Q.roundSoft) : bevelled(w, h, d, r, bev))
  window.createChamferOctBox = (w, h, d, c, bev) => (qBuild ? roundedBox(w, h, d, Q.roundSoft) : chamfered(w, h, d, c, bev))
  THREE.BoxGeometry = function (w = 1, h = 1, d = 1, a, b, c) {
    return qBuild ? roundedBox(w, h, d, Q.roundBox) : new OrigBox(w, h, d, a, b, c)
  }
  THREE.BoxGeometry.prototype = OrigBox.prototype

  // Fewer segments while a Q build runs: chunky shapes do not need the workshop's fine tessellation.
  const cap = (v, max, def) => Math.min(v === undefined ? def : v, max)
  const segmentCaps = {
    SphereGeometry: (a) => [a[0], cap(a[1], Q.sphereSegments, 32), cap(a[2], Math.round(Q.sphereSegments * 0.75), 16), a[3], a[4], a[5], a[6]],
    ConeGeometry: (a) => [a[0], a[1], cap(a[2], 16, 8), 1, a[4], a[5], a[6]],
    // blobs (rocks, foliage puffs) need enough facets to smooth into soft pebbles
    IcosahedronGeometry: (a) => [a[0], Math.max(cap(a[1], 3, 0), (a[0] || 1) > 0.12 ? 3 : 2)],
    DodecahedronGeometry: (a) => [a[0], cap(a[1], 1, 0)],
    TorusGeometry: (a) => [a[0], a[1], cap(a[2], 5, 8), cap(a[3], 12, 6), a[4]],
    TubeGeometry: (a) => [a[0], cap(a[1], 8, 64), a[2], cap(a[3], 5, 8), a[4]],
    ExtrudeGeometry: (a) => [a[0], { ...(a[1] || {}), curveSegments: cap(a[1] && a[1].curveSegments, 3, 12), bevelSegments: cap(a[1] && a[1].bevelSegments, 1, 3), steps: cap(a[1] && a[1].steps, 4, 1) }],
    PlaneGeometry: (a) => [a[0], a[1], 1, 1],
    CircleGeometry: (a) => [a[0], cap(a[1], 16, 8), a[2], a[3]],
    LatheGeometry: (a) => [a[0], cap(a[1], 32, 12), a[2], a[3]],
  }
  for (const [name, fix] of Object.entries(segmentCaps)) {
    const Orig = THREE[name]
    if (!Orig) continue
    const Wrapped = function (...args) { return new Orig(...(qBuild ? fix(args) : args)) }
    Wrapped.prototype = Orig.prototype
    THREE[name] = Wrapped
  }

  /**
   * A cylinder with soft rounded rims (a lathe of a rounded profile) instead of a sharp-edged tin can. Posts that are
   * matchstick-thin get fattened to Q.minPole. Open or partial cylinders keep the plain shape.
   */
  const OrigCyl = THREE.CylinderGeometry
  function roundedCylinder(rt = 1, rb = 1, h = 1, seg = 8, hs, open, t0, tl) {
    if (open || (tl !== undefined && tl < Math.PI * 2 - 1e-3)) return new OrigCyl(rt, rb, h, Math.min(seg, Q.cylSegments), 1, open, t0, tl)
    if (h > 0.25 && Math.max(rt, rb) < Q.minPole) { const k = Q.minPole / Math.max(rt, rb, 1e-3); rt *= k; rb *= k }
    const big = Math.max(rt, rb)
    if (big < 0.039) return new OrigCyl(rt, rb, h, 8, 1) // a rod: a rim would not show
    const segs = big < 0.07 ? 10 : big < 0.15 ? 12 : big < 0.35 ? 18 : Q.cylSegments
    const steps = big < 0.07 ? 1 : 3 // a thin post only needs its rim softened
    const r = Math.max(0.004, Math.min(Math.min(rt, rb) * 0.45, h * 0.3, 0.07))
    const pts = [new THREE.Vector2(0, -h / 2)]
    const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= steps; i++) { const a = a0 + ((a1 - a0) * i) / steps; pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r)) } }
    if (rb > r * 1.05) arc(rb - r, -h / 2 + r, -Math.PI / 2, 0); else pts.push(new THREE.Vector2(rb, -h / 2))
    if (rt > r * 1.05) arc(rt - r, h / 2 - r, 0, Math.PI / 2); else pts.push(new THREE.Vector2(rt, h / 2))
    pts.push(new THREE.Vector2(0, h / 2))
    const g = new THREE.LatheGeometry(pts, segs)
    g.type = 'CylinderGeometry'
    return g
  }
  THREE.CylinderGeometry = function (...a) { return qBuild ? roundedCylinder(...a) : new OrigCyl(...a) }
  THREE.CylinderGeometry.prototype = OrigCyl.prototype

  /** Smooth a lumpy rock / ice block into a soft pebble: average each vertex with its neighbours, keep the flat base and size. */
  function soften(g, passes) {
    g.deleteAttribute('normal') // flat-shaded normals would keep every triangle apart
    g = THREE.BufferGeometryUtils.mergeVertices(g, 1e-4)
    const pos = g.attributes.position, n = pos.count, idx = g.index.array
    const nb = Array.from({ length: n }, () => new Set())
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { nb[idx[i + k]].add(idx[i + (k + 1) % 3]); nb[idx[i + k]].add(idx[i + (k + 2) % 3]) }
    g.computeBoundingBox()
    const before = g.boundingBox.clone(), minY = before.min.y
    let p = Float32Array.from(pos.array)
    for (let it = 0; it < passes; it++) {
      const q = new Float32Array(p.length)
      for (let v = 0; v < n; v++) {
        let x = 0, y = 0, z = 0
        for (const u of nb[v]) { x += p[u * 3]; y += p[u * 3 + 1]; z += p[u * 3 + 2] }
        const c = nb[v].size || 1
        q[v * 3] = p[v * 3] * 0.4 + (x / c) * 0.6
        q[v * 3 + 1] = p[v * 3 + 1] - minY < 1e-3 ? p[v * 3 + 1] : p[v * 3 + 1] * 0.4 + (y / c) * 0.6
        q[v * 3 + 2] = p[v * 3 + 2] * 0.4 + (z / c) * 0.6
      }
      p = q
    }
    pos.array.set(p); pos.needsUpdate = true
    g.computeBoundingBox() // smoothing shrinks a shape: scale it back to its old box
    const a = before, b = g.boundingBox, s = new THREE.Vector3(), t = new THREE.Vector3()
    a.getSize(s); const sb = new THREE.Vector3(); b.getSize(sb)
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2)
    g.scale(s.x / Math.max(sb.x, 1e-4), s.y / Math.max(sb.y, 1e-4), s.z / Math.max(sb.z, 1e-4))
    a.getCenter(t); g.translate(t.x, a.min.y, t.z)
    g.deleteAttribute('normal'); g.computeVertexNormals()
    return g
  }

  /** A workshop extrusion whose outline nearly fills its bounding rectangle is really a box: make it a rounded one. */
  function boxyExtrusion(g) {
    if (g.type !== 'ExtrudeGeometry' || !g.parameters) return false
    const shapes = [].concat(g.parameters.shapes)
    if (shapes.length !== 1 || (shapes[0].holes && shapes[0].holes.length)) return false
    const pts = shapes[0].extractPoints(4).shape
    const bb = new THREE.Box2().setFromPoints(pts)
    const area = Math.abs(THREE.ShapeUtils.area(pts))
    const rect = (bb.max.x - bb.min.x) * (bb.max.y - bb.min.y)
    return rect > 0 && area / rect > 0.85
  }

  // ---- colours ----
  const avgCache = new Map()
  function averageOf(tex) {
    if (avgCache.has(tex)) return avgCache.get(tex)
    let c = new THREE.Color('#cccccc')
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 8
      const g = cv.getContext('2d'); g.drawImage(tex.image, 0, 0, 8, 8)
      const px = g.getImageData(0, 0, 8, 8).data
      let r = 0, gg = 0, b = 0
      for (let i = 0; i < px.length; i += 4) { r += px[i]; gg += px[i + 1]; b += px[i + 2] }
      const n = px.length / 4
      c = new THREE.Color(r / n / 255, gg / n / 255, b / n / 255).convertSRGBToLinear()
    } catch (e) { /* keep grey */ }
    avgCache.set(tex, c)
    return c
  }
  /** Keep the hue, pull saturation and lightness into the candy range (worked in sRGB). */
  function candy(linear) {
    const c = linear.clone().convertLinearToSRGB()
    const hsl = {}; c.getHSL(hsl)
    if (hsl.s < 0.1) hsl.l = Math.min(0.93, Math.max(hsl.l, 0.8))
    else { hsl.s = Math.min(0.88, Math.max(0.62, hsl.s * 1.1)); hsl.l = Math.min(0.74, Math.max(0.58, hsl.l * 0.35 + 0.45)) }
    // snap to a small candy palette so a module ends up with a handful of materials
    c.setHSL(Math.round(hsl.h * 12) / 12, Math.round(hsl.s * 5) / 5, Math.round(hsl.l * 10) / 10)
    return c.convertSRGBToLinear()
  }
  /** Per-module colour swaps from modules.json ("recolor": { "wood": "pale_pink" }), set for the build in progress. */
  let recolor = {}
  function named(name) {
    const to = recolor[name]
    if (!to) return null
    const p = PAL.find((q) => q.name === to)
    if (p) return p
    const lin = new THREE.Color(to).convertSRGBToLinear()
    return { name: `q_candy_${to.replace('#', '')}`, lin }
  }
  function materialKey(m) {
    let col = m.color ? m.color.clone() : new THREE.Color('#ffffff')
    if (m.map && m.map.image) col.multiply(averageOf(m.map))
    const see = !!(m.transparent && m.opacity < 0.9)
    const out = candy(col)
    const em = m.emissive && (m.emissiveIntensity || 0) > 0.05 && m.emissive.getHSL({}).l > 0.05 ? candy(m.emissive) : null
    if (see) return { key: 'btq_glass', color: GLASS, opacity: 0.38, emissive: null, see } // one shared glass and water tint
    if (em) { // a lit part is its glow colour
      const p = named(snap(em).name) || snap(em)
      return { key: `${p.name}#glow`, name: p.name, color: p.lin, opacity: 1, emissive: p.lin, see }
    }
    const p = named(snap(out).name) || snap(out)
    return { key: p.name, name: p.name, color: p.lin, opacity: 1, emissive: null, see }
  }

  const GLASS = new THREE.Color('#bfeefa').convertSRGBToLinear()

  // The hall's shared palette (src/data/palette.ts, with the colour each name has in the hall's models, linear RGB).
  // Every candy colour is snapped to the nearest of these and takes its name, so the pieces match the rest of the game
  // and pass `npm run audit:style`.
  const PALETTE = {
    wood: [0.687, 0.392, 0.168], wood_dark: [0.434, 0.205, 0.078], wood_light: [0.823, 0.584, 0.323],
    wall_white: [0.913, 0.939, 0.965], light_aqua: [0.521, 0.768, 0.888], navy: [0.014, 0.076, 0.262],
    coral_pink: [0.888, 0.386, 0.352], pale_pink: [0.939, 0.672, 0.687], tile_beige: [0.863, 0.761, 0.604],
    tile_beige_alt: [0.791, 0.672, 0.503], rock_warm: [0.479, 0.392, 0.323], butter_yellow: [0.93, 0.799, 0.397],
    rock_gray: [0.323, 0.376, 0.418], teal_trim: [0.078, 0.638, 0.558], leaf_green: [0.153, 0.521, 0.195],
    mid_blue: [0.044, 0.205, 0.521], leaf_dark: [0.05, 0.323, 0.122], peach: [0.947, 0.584, 0.468],
    sand: [0.88, 0.768, 0.521], mint: [0.521, 0.807, 0.644],
  }
  const PAL = Object.entries(PALETTE).map(([name, rgb]) => {
    const lin = new THREE.Color(rgb[0], rgb[1], rgb[2])
    return { name, lin, srgb: lin.clone().convertLinearToSRGB() }
  })
  /**
   * The nearest palette colour (compared in sRGB, green weighted as the eye does). A colour the palette has nothing
   * close to (lavender corals, an orange hull) keeps its own candy colour, so a piece does not go all one shade.
   */
  function snap(linear) {
    const c = linear.clone().convertLinearToSRGB()
    let best = PAL[0], bestD = Infinity
    for (const p of PAL) {
      const d = 2 * (c.r - p.srgb.r) ** 2 + 4 * (c.g - p.srgb.g) ** 2 + 3 * (c.b - p.srgb.b) ** 2
      if (d < bestD) { bestD = d; best = p }
    }
    if (bestD > Q.snapWithin) return { name: `q_candy_${c.getHexString()}`, lin: linear.clone() }
    return best
  }

  // ---- build, prune, merge ----
  function sizeOf(mesh) {
    mesh.geometry.computeBoundingBox()
    const s = new THREE.Vector3(); mesh.geometry.boundingBox.getSize(s)
    const ws = new THREE.Vector3(); mesh.getWorldScale(ws)
    return s.multiply(ws)
  }
  function buildQ(item, variant, opts = {}) {
    const savedQ = { ...Q }
    Object.assign(Q, opts.q || {}) // per-module tuning, e.g. { "cylSegments": 16 } to fit the budget
    try { return buildQInner(item, variant, opts) } finally { Object.assign(Q, savedQ) }
  }
  function buildQInner(item, variant, opts) {
    recolor = opts.recolor || {}
    const saved = animHooks; animHooks = []
    qBuild = true
    let root
    try {
      root = item.build({ ...state, ...Q.cfg, designVariant: variant, showSwimWire: false, showTestFish: false, showPlaque: false, showBubbles: false })
    } finally { qBuild = false }
    animHooks.forEach((fn) => fn(1.0, 0.016)) // settle any pose a hook sets, then forget the hooks
    animHooks = saved
    root.scale.y *= Q.squashY
    root.updateMatrixWorld(true)
    const groups = new Map()
    let flatCount = 0
    root.traverse((o) => {
      if (!o.isMesh || o.userData.isPreviewOnly || !o.visible) return
      let p = o.parent, hidden = false
      while (p) { if (!p.visible) hidden = true; p = p.parent }
      if (hidden) return
      const s = sizeOf(o)
      const sorted = [s.x, s.y, s.z].sort((a, b) => a - b)
      if (sorted[2] < Q.minDetail || sorted[1] < Q.minThin) return
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      let mk = materialKey(mats[0])
      // A leaf, blade or sign face with no thickness: drawn from both sides and left without an ink outline in the hall
      // (a back-face outline on a sheet shows as a dark navy shape whenever the back faces the camera).
      const flatType = /^(Plane|Shape|Circle|Ring)/.test(o.geometry.type)
      if (!mk.see && (sorted[0] < 0.012 || flatType || mats[0].side === THREE.DoubleSide)) mk = { ...mk, key: `${mk.key}#flat`, flat: true }
      // "thinFlat": N keeps one sheet in N on a module with dozens of leaves (a lush kelp bed is still lush at half)
      if (mk.flat && opts.thinFlat && flatCount++ % opts.thinFlat) return
      let g = o.geometry.clone()
      if (boxyExtrusion(g)) {
        g.computeBoundingBox()
        const sz = new THREE.Vector3(), c = new THREE.Vector3()
        g.boundingBox.getSize(sz); g.boundingBox.getCenter(c)
        g = roundedBox(sz.x, sz.y, sz.z, Q.roundSoft).translate(c.x, c.y, c.z)
      }
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
      if (Q.smoothRocks && /^(Icosahedron|Dodecahedron|Polyhedron|Octahedron)/.test(o.geometry.type)) g = soften(g, Q.smoothRocks)
      else if (/^(Sphere|Lathe|Cylinder|Torus|Tube|Capsule)/.test(o.geometry.type)) { // curved: shade smooth across the seams
        g.deleteAttribute('normal'); g = THREE.BufferGeometryUtils.mergeVertices(g, 1e-4); g.computeVertexNormals()
      }
      if (g.index) g = g.toNonIndexed()
      if (!g.attributes.normal) g.computeVertexNormals()
      if (Q.debug) Q.debug.push([o.geometry.type, g.attributes.position.count / 3, sorted.map((v) => v.toFixed(2)).join('x'), mk.key])
      g.clearGroups()
      g.applyMatrix4(o.matrixWorld)
      if (!groups.has(mk.key)) groups.set(mk.key, { mk, parts: [] })
      groups.get(mk.key).parts.push(g)
    })
    const out = new THREE.Group()
    out.name = item.code
    let i = 0
    for (const { mk, parts } of groups.values()) {
      let merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false)
      parts.forEach((p) => p.dispose())
      merged = THREE.BufferGeometryUtils.mergeVertices(merged, 1e-4)
      const mat = new THREE.MeshStandardMaterial({
        name: mk.name || mk.key, color: mk.color, roughness: 0.85, metalness: 0, side: mk.flat ? THREE.DoubleSide : THREE.FrontSide,
        transparent: mk.see, opacity: mk.opacity, depthWrite: !mk.see,
        emissive: mk.emissive || new THREE.Color(0), emissiveIntensity: mk.emissive ? 0.6 : 1,
      })
      const mesh = new THREE.Mesh(merged, mat)
      mesh.name = mk.flat ? `${item.code}_flat${i++}` : `${item.code}_part${i++}`
      out.add(mesh)
    }
    root.traverse((o) => { if (o.geometry) o.geometry.dispose() })
    // the game expects the origin at the bottom centre of the footprint
    const box = new THREE.Box3().setFromObject(out)
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2
    out.children.forEach((m) => m.geometry.translate(-cx, -box.min.y, -cz))
    if (opts.accents) {
      addAccents(out, opts.accents, item.code)
      const b2 = new THREE.Box3().setFromObject(out) // keep the footprint centred on the origin with the extras on
      out.children.forEach((m) => m.geometry.translate(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2))
    }
    recolor = {}
    return out
  }

  function stats(obj) {
    let tris = 0, meshes = 0; const mats = new Set()
    const box = new THREE.Box3().setFromObject(obj)
    obj.traverse((o) => { if (o.isMesh) { meshes++; mats.add(o.material.uuid); tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 } })
    const size = new THREE.Vector3(); box.getSize(size)
    return { tris: Math.round(tris), meshes, materials: mats.size, min: box.min.toArray().map((v) => +v.toFixed(3)), max: box.max.toArray().map((v) => +v.toFixed(3)), size: size.toArray().map((v) => +v.toFixed(3)) }
  }

  // ---- cute accents: 1-2 small puffy extras per piece (modules.json "accents") ----
  const INK = new THREE.Color('#263f5b').convertSRGBToLinear()
  function colourOf(c) {
    const p = PAL.find((q) => q.name === c)
    if (p) return { key: p.name, name: p.name, color: p.lin }
    const lin = new THREE.Color(c).convertSRGBToLinear()
    return { key: `q_candy_${c.replace('#', '')}`, name: `q_candy_${c.replace('#', '')}`, color: lin }
  }
  function puffy(shape, s, depth) {
    return new THREE.ExtrudeGeometry(shape, { depth: s * depth, bevelEnabled: true, bevelThickness: s * 0.14, bevelSize: s * 0.12, bevelSegments: 2, curveSegments: 5 })
      .translate(0, 0, -s * depth / 2)
  }
  const ACCENT = {
    /** a five-point star, standing up (lay: true for a starfish lying on its rock) */
    star(s) {
      const sh = new THREE.Shape()
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.24 : s * 0.5
        i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      return [[puffy(sh, s, 0.22), null]]
    },
    heart(s) {
      const sh = new THREE.Shape(), k = s / 2
      sh.moveTo(0, -0.9 * k)
      sh.bezierCurveTo(-0.3 * k, -0.6 * k, -1.0 * k, -0.2 * k, -1.0 * k, 0.3 * k)
      sh.bezierCurveTo(-1.0 * k, 0.85 * k, -0.35 * k, 1.0 * k, 0, 0.55 * k)
      sh.bezierCurveTo(0.35 * k, 1.0 * k, 1.0 * k, 0.85 * k, 1.0 * k, 0.3 * k)
      sh.bezierCurveTo(1.0 * k, -0.2 * k, 0.3 * k, -0.6 * k, 0, -0.9 * k)
      return [[puffy(sh, s, 0.3).translate(0, 0.1 * k, 0), null]]
    },
    /** a round little fish facing +x, with an eye on each side */
    fish(s) {
      const body = new THREE.SphereGeometry(s * 0.5, 12, 8).scale(1, 0.78, 0.62)
      const tail = new THREE.ConeGeometry(s * 0.3, s * 0.36, 8).rotateZ(Math.PI / 2).scale(1, 1, 0.45).translate(-s * 0.62, 0, 0)
      const eyes = [1, -1].map((z) => new THREE.SphereGeometry(s * 0.075, 8, 6).translate(s * 0.24, s * 0.08, z * s * 0.29))
      return [[body, null], [tail, null], ...eyes.map((e) => [e, 'ink'])]
    },
    /** a cluster of three glassy bubbles */
    bubbles(s) {
      return [[0, 0, 0, 0.5], [0.42, 0.55, 0.1, 0.32], [-0.2, 0.95, -0.05, 0.22]].map(([x, y, z, r]) => [new THREE.SphereGeometry(s * r, 12, 8).translate(x * s, y * s, z * s), 'glass'])
    },
    /** a scallop shell lying on its back edge */
    shell(s) {
      const fan = new THREE.SphereGeometry(s * 0.5, 12, 6, 0, Math.PI, 0, Math.PI / 2).scale(1, 0.85, 0.42).rotateX(-Math.PI / 2).rotateX(Math.PI / 2.6)
      const hinge = new THREE.SphereGeometry(s * 0.14, 8, 6).scale(1.3, 0.8, 0.8)
      return [[fan, null], [hinge, null]]
    },
  }
  function addAccents(out, list, code) {
    const ray = new THREE.Raycaster()
    out.updateMatrixWorld(true)
    const solid = out.children.filter((m) => !m.material.transparent)
    for (const a of list) {
      const make = ACCENT[a.kind]
      if (!make) throw new Error(`${code}: no accent "${a.kind}"`)
      const s = a.size || 0.16
      let y = a.y
      if (y === undefined) { // sit on whatever is under it
        ray.set(new THREE.Vector3(a.at[0], 50, a.at[1]), new THREE.Vector3(0, -1, 0))
        const hit = ray.intersectObjects(solid, false)[0]
        y = (hit ? hit.point.y : 0) + (a.lift || 0)
      }
      const fill = colourOf(a.color || 'coral_pink')
      for (const [geo, tone] of make(s)) {
        let g = geo
        if (a.lay) g.rotateX(-Math.PI / 2)
        g.rotateY(((a.turn || 0) * Math.PI) / 180)
        if (a.tilt) g.rotateZ((a.tilt * Math.PI) / 180)
        g.computeBoundingBox()
        g.translate(a.at[0], y - (a.y === undefined ? g.boundingBox.min.y : 0) - (a.y === undefined ? s * 0.06 : 0), a.at[1])
        if (g.index) g = g.toNonIndexed()
        for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n)
        g = THREE.BufferGeometryUtils.mergeVertices(g, 1e-4)
        const mk = tone === 'glass' ? { key: 'btq_glass', name: 'btq_glass', color: GLASS, see: true }
          : tone === 'ink' ? { key: 'navy', name: 'navy', color: INK }
          : fill
        let mesh = out.children.find((m) => m.userData.key === mk.key)
        if (!mesh) mesh = out.children.find((m) => m.material.name === mk.name && !m.material.side)
        if (mesh) {
          const merged = THREE.BufferGeometryUtils.mergeBufferGeometries([mesh.geometry, g], false)
          mesh.geometry.dispose(); g.dispose(); mesh.geometry = merged
        } else {
          const mat = new THREE.MeshStandardMaterial({ name: mk.name, color: mk.color, roughness: 0.85, metalness: 0, transparent: !!mk.see, opacity: mk.see ? 0.38 : 1, depthWrite: !mk.see })
          const m = new THREE.Mesh(g, mat)
          m.name = `${code}_accent${out.children.length}`
          m.userData.key = mk.key
          out.add(m)
        }
      }
    }
  }

  window.__qExport = async function (code, variant, opts) {
    const item = MODULE_REGISTRY.find((m) => m.code === code)
    if (!item) throw new Error(`no module ${code}`)
    const v = variant || (item.variants || [{ code: 'D1' }])[0].code
    const obj = buildQ(item, v, opts || {})
    const st = stats(obj)
    const glb = await new Promise((res) => new THREE.GLTFExporter().parse(obj, res, { binary: true }))
    const bytes = new Uint8Array(glb)
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    return { code, variant: v, name: item.name, ...st, bytes: bytes.length, b64: btoa(bin) }
  }
})()
