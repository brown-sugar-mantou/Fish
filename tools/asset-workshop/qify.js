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
    fine: 1, // detail level: segment caps are multiplied by it, and parts as small as minDetail / fine are kept
    decals: false, // keep the workshop's screens and signs as pictures (see isDecal)
    decalSize: 256,
    roundSmall: 0.25, // boxes thinner than this get one rounding segment
    sphereSegments: [12, 8], // around, up
    maxMaterials: 12, // colours closest to each other are folded together until a piece is within this
    blueTo: null, // '#hex': the workshop is mostly navy, so a module can turn its blues into this hue instead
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
    return new THREE.RoundedBoxGeometry(w, h, d, m > Q.roundSmall ? Q.roundSegments : 1, r)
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
  // Q.fine scales every cap (1 = the chunky batch-1 look; export.mjs raises it as far as the triangle budget allows).
  const cap = (v, max, def) => Math.min(v === undefined ? def : v, Math.max(1, Math.round(max * Q.fine)))
  const segmentCaps = {
    CylinderGeometry: (a) => [a[0], a[1], a[2], cap(a[3], 12, 8), 1, a[5], a[6], a[7]],
    ConeGeometry: (a) => [a[0], a[1], cap(a[2], 12, 8), 1, a[4], a[5], a[6]],
    SphereGeometry: (a) => [a[0], cap(a[1], Q.sphereSegments[0], 32), cap(a[2], Q.sphereSegments[1], 16), a[3], a[4], a[5], a[6]],
    IcosahedronGeometry: (a) => [a[0], Math.min(a[1] || 0, 2)],
    DodecahedronGeometry: (a) => [a[0], Math.min(a[1] || 0, 1)],
    TorusGeometry: (a) => [a[0], a[1], cap(a[2], 5, 8), cap(a[3], 12, 6), a[4]],
    TubeGeometry: (a) => [a[0], cap(a[1], 8, 64), a[2], cap(a[3], 5, 8), a[4]],
    ExtrudeGeometry: (a) => [a[0], { ...(a[1] || {}), curveSegments: cap(a[1] && a[1].curveSegments, 3, 12), bevelSegments: cap(a[1] && a[1].bevelSegments, 1, 3), steps: cap(a[1] && a[1].steps, 4, 1) }],
    PlaneGeometry: (a) => [a[0], a[1], 1, 1],
    CircleGeometry: (a) => [a[0], cap(a[1], 16, 8), a[2], a[3]],
    LatheGeometry: (a) => [a[0], cap(a[1], 12, 12), a[2], a[3]],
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
    if (Q.blueTo && hsl.s >= 0.1 && hsl.h > 0.5 && hsl.h < 0.7) {
      const t = {}; new THREE.Color(Q.blueTo).getHSL(t)
      hsl.h = t.h
    }
    if (hsl.s < 0.1) hsl.l = Math.min(0.93, Math.max(hsl.l, 0.8))
    else { hsl.s = Math.min(0.88, Math.max(0.62, hsl.s * 1.1)); hsl.l = Math.min(0.74, Math.max(0.58, hsl.l * 0.35 + 0.45)) }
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
    if (see) return { key: 'btq_glass', color: GLASS, opacity: 0.38, emissive: null, see } // one shared glass and water tint
    if (em) { // a lit part is its glow colour
      const p = snap(em)
      return { key: `${p.name}#glow`, name: p.name, color: p.lin, opacity: 1, emissive: p.lin, see }
    }
    const p = snap(out)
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
  Q.palette = PAL // accents.js colours its trims from the same palette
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
  // ---- decals: the workshop's own screens, signs and menus (flat clamped canvas pictures) kept as candy pictures ----
  function isDecal(mesh, mat) {
    const t = mat && mat.map
    return !!(t && t.image && t.image.width >= 128 && t.wrapS !== THREE.RepeatWrapping && mesh.geometry.type === 'PlaneGeometry' && !(mat.transparent && mat.opacity < 0.9))
  }
  const decalCache = new Map()
  /**
   * Redraw a picture in candy colours: a dark screen turns pale with its text in a deeper shade of the same hue, a
   * light one just gets softer; blues follow Q.blueTo. At most Q.decalSize px wide, exported as a small JPEG.
   */
  function decalKey(tex) {
    const key = `decal_${tex.uuid.slice(0, 8)}${Q.blueTo || ''}`
    if (decalCache.has(key)) return decalCache.get(key)
    const img = tex.image
    const scale = Math.min(1, Q.decalSize / img.width)
    const cv = document.createElement('canvas')
    cv.width = Math.max(8, Math.round(img.width * scale)); cv.height = Math.max(8, Math.round(img.height * scale))
    const g = cv.getContext('2d')
    g.drawImage(img, 0, 0, cv.width, cv.height)
    const data = g.getImageData(0, 0, cv.width, cv.height)
    const px = data.data
    let sum = 0
    for (let i = 0; i < px.length; i += 4) sum += (Math.max(px[i], px[i + 1], px[i + 2]) + Math.min(px[i], px[i + 1], px[i + 2])) / 510
    const dark = sum / (px.length / 4) < 0.45
    const c = new THREE.Color(), hsl = {}, to = {}
    if (Q.blueTo) new THREE.Color(Q.blueTo).getHSL(to)
    for (let i = 0; i < px.length; i += 4) {
      c.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255).getHSL(hsl)
      if (Q.blueTo && hsl.s >= 0.1 && hsl.h > 0.5 && hsl.h < 0.7) hsl.h = to.h
      const l = dark ? 0.95 - hsl.l * 0.6 : 0.5 + hsl.l * 0.46
      const sat = hsl.s < 0.1 ? hsl.s : Math.min(0.8, Math.max(0.45, hsl.s))
      c.setHSL(hsl.h, sat, l)
      px[i] = c.r * 255; px[i + 1] = c.g * 255; px[i + 2] = c.b * 255; px[i + 3] = 255
    }
    g.putImageData(data, 0, 0)
    const map = new THREE.CanvasTexture(cv)
    map.format = THREE.RGBFormat // the exporter writes RGB pictures as JPEG
    map.encoding = THREE.sRGBEncoding
    map.flipY = tex.flipY
    const mk = { key, name: key, color: new THREE.Color(1, 1, 1), opacity: 1, emissive: null, see: false, map }
    decalCache.set(key, mk)
    return mk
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
      const keep = Math.min(Q.fine, 1.75) // never keep crumbs under about 2 cm
      if (sorted[2] < Q.minDetail / keep || sorted[1] < Q.minThin / keep) return
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      const decal = Q.decals && isDecal(o, mats[0])
      const mk = decal ? decalKey(mats[0].map) : materialKey(mats[0])
      let g = o.geometry.clone()
      if (boxyExtrusion(g)) {
        g.computeBoundingBox()
        const sz = new THREE.Vector3(), c = new THREE.Vector3()
        g.boundingBox.getSize(sz); g.boundingBox.getCenter(c)
        g = roundedBox(sz.x, sz.y, sz.z, Q.roundSoft).translate(c.x, c.y, c.z)
      }
      if (g.index) g = g.toNonIndexed()
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && !(decal && name === 'uv')) g.deleteAttribute(name)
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
        name: mk.name || mk.key, color: mk.color, map: mk.map || null, roughness: 0.85, metalness: 0,
        transparent: mk.see, opacity: mk.opacity, depthWrite: !mk.see,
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

  /**
   * While a piece has more materials than max (keeping room for the accent colours it does not have yet), fold the
   * material with the fewest triangles into the opaque one of the nearest colour. Glass stays glass.
   */
  function foldMaterials(obj, max, accents) {
    const names = new Set(obj.children.map((m) => m.material.name))
    const need = new Set()
    for (const a of accents) for (const c of window.__qAccentColours(a)) if (!names.has(c)) need.add(c)
    const tris = (m) => (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3
    const dist = (a, b) => {
      const x = a.color.clone().convertLinearToSRGB(), y = b.color.clone().convertLinearToSRGB()
      return 2 * (x.r - y.r) ** 2 + 4 * (x.g - y.g) ** 2 + 3 * (x.b - y.b) ** 2
    }
    for (;;) {
      const byMat = new Map()
      for (const m of obj.children) {
        const k = m.material.uuid
        if (!byMat.has(k)) byMat.set(k, [])
        byMat.get(k).push(m)
      }
      if (byMat.size + need.size <= max) break
      const opaque = [...byMat.values()].filter((ms) => !ms[0].material.transparent && !ms[0].material.map)
      opaque.sort((a, b) => a.reduce((s, m) => s + tris(m), 0) - b.reduce((s, m) => s + tris(m), 0))
      const victim = opaque[0]
      let best = null, bestD = Infinity
      for (const other of opaque.slice(1)) {
        const d = dist(victim[0].material, other[0].material)
        if (d < bestD) { bestD = d; best = other }
      }
      if (!best) break
      for (const m of victim) m.material = best[0].material
    }
  }

  function stats(obj) {
    let tris = 0, meshes = 0; const mats = new Set()
    const box = new THREE.Box3().setFromObject(obj)
    obj.traverse((o) => { if (o.isMesh) { meshes++; mats.add(o.material.uuid); tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 } })
    const size = new THREE.Vector3(); box.getSize(size)
    return { tris: Math.round(tris), meshes, materials: mats.size, min: box.min.toArray().map((v) => +v.toFixed(3)), max: box.max.toArray().map((v) => +v.toFixed(3)), size: size.toArray().map((v) => +v.toFixed(3)) }
  }

  /**
   * opts.q: per-module overrides of Q (from modules.json "q"), e.g. a larger minDetail for a busy module.
   * opts.accents: cute trims added by accents.js (modules.json "accents").
   */
  window.__qExport = async function (code, variant, opts = {}) {
    const item = MODULE_REGISTRY.find((m) => m.code === code)
    if (!item) throw new Error(`no module ${code}`)
    const v = variant || (item.variants || [{ code: 'D1' }])[0].code
    const saved = { ...Q }
    Object.assign(Q, opts.q || {}, { cfg: { ...Q.cfg, ...((opts.q && opts.q.cfg) || {}) } })
    let obj
    try { obj = buildQ(item, v) } finally { Object.assign(Q, saved) }
    foldMaterials(obj, (opts.q && opts.q.maxMaterials) || Q.maxMaterials, opts.accents || [])
    if (opts.accents && opts.accents.length) window.__qAccents(obj, opts.accents)
    const st = stats(obj)
    const glb = await new Promise((res) => new THREE.GLTFExporter().parse(obj, res, { binary: true }))
    const bytes = new Uint8Array(glb)
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    return { code, variant: v, name: item.name, ...st, bytes: bytes.length, b64: btoa(bin) }
  }
})()
