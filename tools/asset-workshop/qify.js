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
    roundSegments: 2,
    maxMaterials: 12, // fold the closest colours together above this many
    segMax: 12, // most radial segments kept for cylinders, cones and spheres
    sphereRings: 8,
    tone: { satMin: 0.62, satMax: 0.88, lightMin: 0.58, lightMax: 0.74, lightBase: 0.45 }, // candy colour range (HSL, sRGB)
    icoDetail: 2, // most subdivisions kept for icosahedron blobs (rocks, ice, leaf clumps)
    tubeSegments: 8, // most lengthwise segments kept for tubes (roots, pipes)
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
    return new THREE.RoundedBoxGeometry(w, h, d, m > 0.25 ? Q.roundSegments : 1, r)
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
    CylinderGeometry: (a) => [a[0], a[1], a[2], cap(a[3], Q.segMax, 8), 1, a[5], a[6], a[7]],
    ConeGeometry: (a) => [a[0], a[1], cap(a[2], Q.segMax, 8), 1, a[4], a[5], a[6]],
    SphereGeometry: (a) => [a[0], cap(a[1], Q.segMax, 32), cap(a[2], Q.sphereRings, 16), a[3], a[4], a[5], a[6]],
    IcosahedronGeometry: (a) => [a[0], cap(a[1], Q.icoDetail, 0)],
    DodecahedronGeometry: (a) => [a[0], cap(a[1], 1, 0)],
    TorusGeometry: (a) => [a[0], a[1], cap(a[2], 5, 8), cap(a[3], 12, 6), a[4]],
    TubeGeometry: (a) => [a[0], cap(a[1], Q.tubeSegments, 64), a[2], cap(a[3], 5, 8), a[4]],
    ExtrudeGeometry: (a) => [a[0], { ...(a[1] || {}), curveSegments: cap(a[1] && a[1].curveSegments, 3, 12), bevelSegments: cap(a[1] && a[1].bevelSegments, 1, 3), steps: cap(a[1] && a[1].steps, 4, 1) }],
    PlaneGeometry: (a) => [a[0], a[1], 1, 1],
    CircleGeometry: (a) => [a[0], cap(a[1], 16, 8), a[2], a[3]],
    LatheGeometry: (a) => [a[0], cap(a[1], Q.segMax, 12), a[2], a[3]],
  }
  for (const [name, fix] of Object.entries(segmentCaps)) {
    const Orig = THREE[name]
    if (!Orig) continue
    const Wrapped = function (...args) { return new Orig(...(qBuild ? fix(args) : args)) }
    Wrapped.prototype = Orig.prototype
    THREE[name] = Wrapped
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
    else { const t = Q.tone; hsl.s = Math.min(t.satMax, Math.max(t.satMin, hsl.s * 1.1)); hsl.l = Math.min(t.lightMax, Math.max(t.lightMin, hsl.l * 0.35 + t.lightBase)) }
    // snap to a small candy palette so a module ends up with a handful of materials
    c.setHSL(Math.round(hsl.h * 12) / 12, Math.round(hsl.s * 5) / 5, Math.round(hsl.l * 10) / 10)
    return c.convertSRGBToLinear()
  }
  function materialKey(m) {
    let col = m.color ? m.color.clone() : new THREE.Color('#ffffff')
    if (m.map && m.map.image) col.multiply(averageOf(m.map))
    const see = !!(m.transparent && m.opacity < 0.9)
    const out = candy(col)
    const em = m.emissive && (m.emissiveIntensity || 0) > 0.05 && m.emissive.getHSL({}).l > 0.05 ? candy(m.emissive) : null
    if (see) return glassKey() // one shared glass and water tint
    if (em) { // a lit part is its glow colour
      const p = snap(em)
      return { key: `${p.name}#glow`, name: p.name, color: p.lin, opacity: 1, emissive: p.lin, see }
    }
    const p = snap(out)
    return { key: p.name, name: p.name, color: p.lin, opacity: 1, emissive: null, see }
  }

  const GLASS = new THREE.Color('#bfeefa').convertSRGBToLinear()
  /** The glass and water: one shared tint, or Q.glassColor / Q.glassOpacity for a module whose glass needs to read better. */
  const glassKey = () => ({
    key: 'btq_glass', color: Q.glassColor ? new THREE.Color(Q.glassColor).convertSRGBToLinear() : GLASS,
    opacity: Q.glassOpacity || 0.38, emissive: null, see: true,
  })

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

  // ---- cute accents: a few chunky toys added on top of a module (modules.json "q": { "accents": [...] }) ----
  // Each accent is { type, at: [x, y, z] as 0..1 of the module's box, scale?, color?, turn? (degrees around y) }.
  const palKey = (name) => {
    const p = PAL.find((c) => c.name === name)
    if (p) return { key: p.name, name: p.name, color: p.lin, opacity: 1, emissive: null, see: false }
    const lin = new THREE.Color(name).convertSRGBToLinear()
    const n = `q_candy_${new THREE.Color(name).getHexString()}`
    return { key: n, name: n, color: lin, opacity: 1, emissive: null, see: false }
  }
    const ball = (r, sx = 1, sy = 1, sz = 1) => (r < 0.04 ? new THREE.SphereGeometry(r, 6, 4) : new THREE.SphereGeometry(r, 10, 7)).scale(sx, sy, sz)
  const ACCENTS = {
    /** A round smiling fish: fat body, fan tail, two dot eyes. Faces +x before `turn`. */
    fish: (c) => [
      [ball(0.12, 1.25, 1, 0.8), c.color || 'peach'],
      [new THREE.ConeGeometry(0.09, 0.13, 8).rotateZ(Math.PI / 2).scale(1, 1, 0.45).translate(-0.19, 0, 0), c.color || 'peach'],
      [ball(0.022).translate(0.1, 0.035, 0.065), 'navy'],
      [ball(0.022).translate(0.1, 0.035, -0.065), 'navy'],
      [ball(0.03, 1, 0.6, 1).translate(0.04, -0.03, 0.08), 'pale_pink'],
      [ball(0.03, 1, 0.6, 1).translate(0.04, -0.03, -0.08), 'pale_pink'],
    ],
    /** Three bubbles rising, big to small. */
    bubbles: () => [
      [ball(0.07), 'glass'], [ball(0.05).translate(0.05, 0.13, 0.02), 'glass'], [ball(0.035).translate(-0.01, 0.23, -0.02), 'glass'],
    ],
    /** A puffy five-armed starfish lying flat. */
    star: (c) => {
      const sh = new THREE.Shape()
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.07 : 0.17, a = (i / 10) * Math.PI * 2 + Math.PI / 2
        i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1 })
      return [[g.rotateX(-Math.PI / 2).translate(0, 0.03, 0), c.color || 'coral_pink']]
    },
    /** A little standing penguin: navy egg body, white belly, orange beak and feet. Faces +z before `turn`. */
    penguin: () => [
      [ball(0.15, 1, 1.25, 0.95).translate(0, 0.19, 0), 'navy'],
      [ball(0.12, 0.95, 1.1, 0.6).translate(0, 0.17, 0.07), 'wall_white'],
      [new THREE.ConeGeometry(0.035, 0.08, 6).rotateX(Math.PI / 2).translate(0, 0.27, 0.16), 'butter_yellow'],
      [ball(0.022).translate(0.05, 0.3, 0.12), 'wall_white'],
      [ball(0.022).translate(-0.05, 0.3, 0.12), 'wall_white'],
      [ball(0.045, 1, 0.4, 1.4).translate(0.06, 0.012, 0.04), 'butter_yellow'],
      [ball(0.045, 1, 0.4, 1.4).translate(-0.06, 0.012, 0.04), 'butter_yellow'],
      [ball(0.05, 0.5, 1.3, 0.8).rotateZ(0.35).translate(0.15, 0.18, 0), 'navy'],
      [ball(0.05, 0.5, 1.3, 0.8).rotateZ(-0.35).translate(-0.15, 0.18, 0), 'navy'],
    ],
    /** A bobbing jellyfish: dome bell and four short curly legs. */
    jelly: (c) => [
      [new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1), c.color || 'pale_pink'],
      [new THREE.CylinderGeometry(0.13, 0.13, 0.02, 10).translate(0, -0.01, 0), c.color || 'pale_pink'],
      ...[0, 1, 2, 3].map((i) => [new THREE.CylinderGeometry(0.018, 0.012, 0.16, 5).translate(Math.cos(i * 1.57 + 0.78) * 0.06, -0.09, Math.sin(i * 1.57 + 0.78) * 0.06), c.color || 'pale_pink']),
      [ball(0.018).translate(0.045, 0.05, 0.11), 'navy'],
      [ball(0.018).translate(-0.045, 0.05, 0.11), 'navy'],
    ],
  }
  function addAccents(groups) {
    const list = Q.accents || []
    if (!list.length) return
    const box = new THREE.Box3()
    for (const { parts } of groups.values()) for (const g of parts) { g.computeBoundingBox(); box.union(g.boundingBox) }
    for (const a of list) {
      const make = ACCENTS[a.type]
      if (!make) throw new Error(`no accent ${a.type}`)
      const at = new THREE.Vector3(
        box.min.x + (box.max.x - box.min.x) * a.at[0], box.min.y + (box.max.y - box.min.y) * a.at[1], box.min.z + (box.max.z - box.min.z) * a.at[2])
      const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ((a.turn || 0) * Math.PI) / 180), new THREE.Vector3().setScalar(a.scale || 1))
      for (const [geo, colour] of make(a)) {
        let g = geo.index ? geo.toNonIndexed() : geo
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
        g.clearGroups()
        g.applyMatrix4(m)
        const mk = colour === 'glass' ? glassKey() : palKey(colour)
        if (!groups.has(mk.key)) groups.set(mk.key, { mk, parts: [] })
        groups.get(mk.key).parts.push(g)
      }
    }
  }

  /** Over Q.maxMaterials: fold the two closest plain colours together (glass and glowing parts stay) until it fits. */
  function foldMaterials(groups) {
    const plain = () => [...groups.entries()].filter(([, g]) => !g.mk.see && !g.mk.emissive)
    while (groups.size > Q.maxMaterials) {
      const list = plain()
      if (list.length < 2) return
      let best = null
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i][1].mk.color.clone().convertLinearToSRGB(), b = list[j][1].mk.color.clone().convertLinearToSRGB()
        const d = 2 * (a.r - b.r) ** 2 + 4 * (a.g - b.g) ** 2 + 3 * (a.b - b.b) ** 2
        if (!best || d < best.d) best = { d, keep: list[i], drop: list[j] }
      }
      // the colour with more geometry wins
      let [keep, drop] = [best.keep, best.drop]
      const size = (g) => g.parts.reduce((n, p) => n + p.attributes.position.count, 0)
      if (size(drop[1]) > size(keep[1])) [keep, drop] = [drop, keep]
      keep[1].parts.push(...drop[1].parts)
      groups.delete(drop[0])
    }
  }

  // ---- build, prune, merge ----
  function sizeOf(mesh) {
    mesh.geometry.computeBoundingBox()
    const s = new THREE.Vector3(); mesh.geometry.boundingBox.getSize(s)
    const ws = new THREE.Vector3(); mesh.getWorldScale(ws)
    return s.multiply(ws)
  }
  function buildQ(item, variant) {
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
    root.traverse((o) => {
      if (!o.isMesh || o.userData.isPreviewOnly || !o.visible) return
      let p = o.parent, hidden = false
      while (p) { if (!p.visible) hidden = true; p = p.parent }
      if (hidden) return
      const s = sizeOf(o)
      const sorted = [s.x, s.y, s.z].sort((a, b) => a - b)
      if (sorted[2] < Q.minDetail || sorted[1] < Q.minThin) return
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      const mk = materialKey(mats[0])
      let g = o.geometry.clone()
      if (boxyExtrusion(g)) {
        g.computeBoundingBox()
        const sz = new THREE.Vector3(), c = new THREE.Vector3()
        g.boundingBox.getSize(sz); g.boundingBox.getCenter(c)
        g = roundedBox(sz.x, sz.y, sz.z, Q.roundSoft).translate(c.x, c.y, c.z)
      }
      if (g.index) g = g.toNonIndexed()
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
      if (!g.attributes.normal) g.computeVertexNormals()
      if (Q.debug) Q.debug.push([o.geometry.type, g.attributes.position.count / 3, sorted.map((v) => v.toFixed(2)).join('x'), mk.key])
      g.clearGroups()
      g.applyMatrix4(o.matrixWorld)
      if (Q.flipSunkGlass && mk.see) { // the workshop's straight tunnel builds its glass arch upside down, under the floor
        g.computeBoundingBox()
        const top = g.boundingBox.max.y
        if (g.boundingBox.min.y < -0.01) g.translate(0, -top, 0).scale(1, -1, 1).translate(0, top, 0)
      }
      if (!groups.has(mk.key)) groups.set(mk.key, { mk, parts: [] })
      groups.get(mk.key).parts.push(g)
    })
    addAccents(groups)
    foldMaterials(groups)
    const out = new THREE.Group()
    out.name = item.code
    let i = 0
    for (const { mk, parts } of groups.values()) {
      let merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false)
      parts.forEach((p) => p.dispose())
      merged = THREE.BufferGeometryUtils.mergeVertices(merged, 1e-4)
      const mat = new THREE.MeshStandardMaterial({
        name: mk.name || mk.key, color: mk.color, roughness: 0.85, metalness: 0,
        transparent: mk.see, opacity: mk.opacity, depthWrite: !mk.see, side: mk.see && Q.glassDoubleSide ? THREE.DoubleSide : THREE.FrontSide, // open curved glass (tunnels) seen from both sides
        emissive: mk.emissive || new THREE.Color(0), emissiveIntensity: mk.emissive ? 0.6 : 1,
      })
      const mesh = new THREE.Mesh(merged, mat)
      mesh.name = `${item.code}_part${i++}`
      out.add(mesh)
    }
    root.traverse((o) => { if (o.geometry) o.geometry.dispose() })
    // the game expects the origin at the bottom centre of the footprint
    const box = new THREE.Box3().setFromObject(out)
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2
    out.children.forEach((m) => m.geometry.translate(-cx, -box.min.y, -cz))
    return out
  }

  function stats(obj) {
    let tris = 0, meshes = 0; const mats = new Set()
    const box = new THREE.Box3().setFromObject(obj)
    obj.traverse((o) => { if (o.isMesh) { meshes++; mats.add(o.material.uuid); tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 } })
    const size = new THREE.Vector3(); box.getSize(size)
    return { tris: Math.round(tris), meshes, materials: mats.size, min: box.min.toArray().map((v) => +v.toFixed(3)), max: box.max.toArray().map((v) => +v.toFixed(3)), size: size.toArray().map((v) => +v.toFixed(3)) }
  }

  /** `tweak` overrides Q for this one module (modules.json "q", e.g. a larger minDetail to fit the triangle budget). */
  window.__qExport = async function (code, variant, tweak) {
    const item = MODULE_REGISTRY.find((m) => m.code === code)
    if (!item) throw new Error(`no module ${code}`)
    const v = variant || (item.variants || [{ code: 'D1' }])[0].code
    const keep = { ...Q }
    Object.assign(Q, tweak || {}, tweak && tweak.cfg ? { cfg: { ...Q.cfg, ...tweak.cfg } } : {}, tweak && tweak.tone ? { tone: { ...Q.tone, ...tweak.tone } } : {})
    let obj
    try { obj = buildQ(item, v) } finally { Object.assign(Q, keep) }
    const st = stats(obj)
    const glb = await new Promise((res) => new THREE.GLTFExporter().parse(obj, res, { binary: true }))
    const bytes = new Uint8Array(glb)
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    return { code, variant: v, name: item.name, ...st, bytes: bytes.length, b64: btoa(bin) }
  }
})()
