// 動畫風角色外觀：大眼臉部貼圖、貼臉眼皮、尖尾髮片、漸細肢段、賽璐璐著色、描邊與零件合併
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getToonGradient } from './toonStyle'

// Q版大眼：眼睛比原本大約 2 成，間距略寬
const ANIME_EYE = { dx: 86, cy: 286, hw: 43, hh: 53 }
// 描邊與 Q 版道具同色（toonStyle.ts 的深藍墨線），寬度配合大頭身加粗
const OUTLINE_WIDTH = 0.0115
const OUTLINE_COLOR = '#263f5b'
const HEAD_CENTER = new THREE.Vector3(0, 0.295, 0)

/** 動畫沒有驅動的零件才能合併；這些群組是關節邊界 */
const JOINTS = [
  'bodyGroup', 'headPivot',
  'leftArmPivot', 'leftElbowPivot', 'rightArmPivot', 'rightElbowPivot',
  'leftLegPivot', 'leftKneePivot', 'rightLegPivot', 'rightKneePivot',
]

/** 創角介面使用、但建構器以另一個名稱實作的選項 */
const HAT_ALIAS = { cap: 'baseball', sunhat: 'straw_hat' }
const PROP_ALIAS = { camera: 'mini_camera' }

export function normalizeConfig(cfg) {
  return {
    ...cfg,
    hatStyle: HAT_ALIAS[cfg.hatStyle] ?? cfg.hatStyle,
    prop: PROP_ALIAS[cfg.prop] ?? cfg.prop,
  }
}

// 貼臉座標（貼圖像素）→ 頭部表面位置（相對 headPivot）
function faceSurfacePoint(px, py, lift = 1.012) {
  const r = 0.325
  const az = ((px - 512) / 1024) * Math.PI * 2
  const polar = (py / 512) * Math.PI
  let y = r * Math.cos(polar)
  const fwd = r * Math.sin(polar) * Math.cos(az)
  const lat = r * Math.sin(polar) * Math.sin(az)
  const cheek = Math.exp(-Math.pow((y / r + 0.25) / 0.42, 2))
  if (y / r < -0.65) y *= 0.94
  return new THREE.Vector3(
    lat * (1.0 + 0.04 * cheek) * lift,
    0.295 + y * 0.95 * lift,
    fwd * (1.04 + 0.065 * cheek) * lift,
  )
}

// 方位角（0=正前方）、極角（0=頭頂）、離頭皮倍率 → headPivot 座標
function hairPoint(azDeg, polarDeg, lift) {
  return faceSurfacePoint(512 + (azDeg / 360) * 1024, (polarDeg / 180) * 512, lift)
}

// 所有髮片共用球面 UV，天使光環才會連成一圈
function setHairUV(geo) {
  const pos = geo.attributes.position
  const uv = []
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(HEAD_CENTER)
    const polar = (Math.acos(Math.max(-1, Math.min(1, v.y / v.length()))) * 180) / Math.PI
    uv.push(Math.atan2(v.x, v.z) / (Math.PI * 2) + 0.5, Math.max(0, Math.min(1, 1 - polar / 133)))
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
}

function gridGeometry(pos, rows, cols) {
  const idx = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i
      const b = a + cols + 1
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/**
 * @param {{ seg: (high: number, game: number) => number, shadeHex: (hex: string, amount: number) => string }} kit
 */
export function createAnimeKit({ seg, shadeHex }) {
  function createFaceTexture(cfg) {
    const w = seg(1024, 512)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = w / 2
    const ctx = canvas.getContext('2d')
    ctx.scale(w / 1024, w / 1024)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.fillStyle = cfg.skinColor
    ctx.fillRect(0, 0, 1024, 512)

    const cx = 512
    const { dx: EX, cy: EY, hw: HW, hh: HH } = ANIME_EYE
    const ink = '#2a1a1e'
    const iris = shadeHex(cfg.hairColor, 38)
    const ell = (x, y, rx, ry, fill) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    const line = (width, color, draw) => {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.beginPath()
      draw()
      ctx.stroke()
    }

    if (cfg.blush) {
      for (const side of [-1, 1]) {
        const bx = cx + side * 122
        const by = EY + 54
        ell(bx, by, 34, 15, 'rgba(255, 118, 128, 0.34)')
        for (const o of [-14, 0, 14]) {
          line(3.5, 'rgba(226, 80, 100, 0.65)', () => {
            ctx.moveTo(bx + o + 5, by - 7)
            ctx.lineTo(bx + o - 5, by + 7)
          })
        }
      }
    }
    if (cfg.freckles) {
      ;[-132, -118, -106, 106, 118, 132].forEach((d, i) => ell(cx + d, EY + 50 + (i % 2) * 7, 2.8, 2.8, 'rgba(155, 92, 60, 0.6)'))
    }

    // 眉毛
    for (const side of [-1, 1]) {
      const bx = cx + side * EX
      line(6.5, shadeHex(cfg.hairColor, -8), () => {
        ctx.moveTo(bx - side * 22, EY - HH - 14)
        ctx.quadraticCurveTo(bx + side * 2, EY - HH - 25, bx + side * 28, EY - HH - 15)
      })
    }

    // 上睫毛：粗弧線＋外側翹尾
    const lash = (ex, y, side) => {
      ctx.fillStyle = ink
      ctx.beginPath()
      ctx.moveTo(ex - side * (HW + 1), y + 18)
      ctx.quadraticCurveTo(ex - side * 12, y - 12, ex + side * (HW - 6), y + 1)
      ctx.lineTo(ex + side * (HW + 13), y - 3)
      ctx.lineTo(ex + side * (HW + 3), y + 21)
      ctx.quadraticCurveTo(ex + side * 6, y + 3, ex - side * (HW + 1), y + 18)
      ctx.fill()
    }

    // 大眼：眼白 → 虹膜漸層 → 瞳孔 → 高光 → 睫毛
    const bigEye = (ex, side, opts = {}) => {
      const top = EY - HH + (opts.lidDrop || 0)
      ctx.save()
      ctx.beginPath()
      ctx.rect(ex - HW - 4, top + 4, (HW + 4) * 2, HH * 2)
      ctx.clip()
      ell(ex, EY, HW, HH, '#ffffff')
      const k = opts.small ? 0.62 : 1
      const rx = (HW - 6) * k
      const ry = (HH - 4) * k
      const g = ctx.createLinearGradient(ex, EY - ry, ex, EY + ry)
      g.addColorStop(0, '#170f16')
      g.addColorStop(0.45, iris)
      g.addColorStop(1, shadeHex(iris, 95))
      ell(ex, EY + 3, rx, ry, g)
      ctx.lineWidth = 3.5
      ctx.strokeStyle = ink
      ctx.stroke()
      ell(ex, EY + 2, rx * 0.42, ry * 0.46, '#150d13')
      if (opts.star) {
        ctx.fillStyle = '#ffe66b'
        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 17 : 7
          const a = (i * Math.PI) / 5 - Math.PI / 2
          ctx.lineTo(ex + Math.cos(a) * r, EY + 3 + Math.sin(a) * r)
        }
        ctx.fill()
      }
      ell(ex, top + 2, HW, 15, 'rgba(40, 20, 45, 0.28)') // 上眼瞼投影
      // 高光固定在同一側，兩眼視線才一致
      ell(ex - 11 * k, EY - 15 * k, 11 * k, 13 * k, '#ffffff')
      ell(ex + 12 * k, EY + 19 * k, 5.5 * k, 5.5 * k, '#ffffff')
      ctx.restore()
      lash(ex, top, side)
      line(3.5, ink, () => {
        ctx.moveTo(ex - 14, EY + HH - 1)
        ctx.quadraticCurveTo(ex, EY + HH + 4, ex + 15, EY + HH - 3)
      })
    }
    const happyEye = (ex) =>
      line(13, ink, () => {
        ctx.moveTo(ex - 32, EY + 12)
        ctx.quadraticCurveTo(ex, EY - 30, ex + 32, EY + 12)
      })

    for (const side of [-1, 1]) {
      const ex = cx + side * EX
      switch (cfg.eyeStyle) {
        case 'happy': happyEye(ex); break
        case 'wink': if (side === 1) happyEye(ex); else bigEye(ex, side); break
        case 'sleepy':
          line(12, ink, () => {
            ctx.moveTo(ex - 32, EY)
            ctx.quadraticCurveTo(ex, EY + 24, ex + 32, EY)
          })
          break
        case 'dot':
          ell(ex, EY + 4, 24, 34, ink)
          ell(ex - 8, EY - 9, 9, 11, '#ffffff')
          break
        case 'cool': bigEye(ex, side, { lidDrop: 32 }); break
        case 'star': bigEye(ex, side, { star: true }); break
        case 'surprised': bigEye(ex, side, { small: true }); break
        default: bigEye(ex, side)
      }
    }

    const my = EY + 76
    const mouthInk = '#8a3b3c'
    if (cfg.mouthStyle === 'open') {
      ctx.fillStyle = '#a8323f'
      ctx.beginPath()
      ctx.moveTo(cx - 20, my - 5)
      ctx.quadraticCurveTo(cx, my + 1, cx + 20, my - 5)
      ctx.quadraticCurveTo(cx, my + 38, cx - 20, my - 5)
      ctx.fill()
      ell(cx, my + 11, 9, 5, '#ff8f9e')
    } else if (cfg.mouthStyle === 'cat') {
      line(6.5, mouthInk, () => {
        ctx.moveTo(cx - 20, my)
        ctx.quadraticCurveTo(cx - 10, my + 13, cx, my)
        ctx.quadraticCurveTo(cx + 10, my + 13, cx + 20, my)
      })
    } else if (cfg.mouthStyle === 'o_mouth') {
      ell(cx, my + 6, 8, 11, '#a8323f')
    } else if (cfg.mouthStyle === 'smirk') {
      line(6.5, mouthInk, () => {
        ctx.moveTo(cx - 14, my + 4)
        ctx.quadraticCurveTo(cx + 6, my + 9, cx + 19, my - 6)
      })
    } else if (cfg.mouthStyle === 'calm') {
      line(6.5, mouthInk, () => { ctx.moveTo(cx - 10, my + 2); ctx.lineTo(cx + 10, my + 2) })
    } else if (cfg.mouthStyle === 'tiny') {
      line(6.5, mouthInk, () => {
        ctx.moveTo(cx - 7, my + 1)
        ctx.quadraticCurveTo(cx, my + 9, cx + 7, my + 1)
      })
    } else {
      line(6.5, mouthInk, () => {
        ctx.moveTo(cx - 15, my)
        ctx.quadraticCurveTo(cx, my + 12, cx + 15, my)
      })
    }

    if (cfg.mustache) {
      ctx.fillStyle = cfg.hairColor
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(cx, my - 24)
        ctx.quadraticCurveTo(cx + side * 24, my - 34, cx + side * 46, my - 12)
        ctx.quadraticCurveTo(cx + side * 22, my - 9, cx, my - 17)
        ctx.fill()
      }
    }

    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    tex.userData.rigOwned = true // 每個角色一張，隨角色一起釋放
    return tex
  }

  // 眼皮原點在眼睛上緣，scale.y 由 0.01 展開時會由上往下蓋住眼睛
  function createEyelid(side, material) {
    const { dx, cy, hw, hh } = ANIME_EYE
    const pxC = 512 + side * dx
    const top = cy - hh - 8
    const bottom = cy + hh + 6
    const origin = faceSurfacePoint(pxC, top)
    const cols = 10
    const rows = 10
    const pos = []
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      // 上半部維持全寬，才蓋得住翹起的睫毛尾
      const half = (hw + 18) * (t <= 0.5 ? 1 : Math.max(0.6, Math.sqrt(1 - Math.pow(2 * t - 1, 2))))
      for (let i = 0; i <= cols; i++) {
        const p = faceSurfacePoint(pxC + ((i / cols) * 2 - 1) * half, top + (bottom - top) * t).sub(origin)
        pos.push(p.x, p.y, p.z)
      }
    }
    const lid = new THREE.Mesh(gridGeometry(pos, rows, cols), material.clone())
    lid.position.copy(origin)
    lid.scale.set(1, 0.01, 1)
    lid.userData.noOutline = true
    lid.userData.isEyelid = true

    // 閉眼時的下彎弧線，略浮在眼皮上方
    const edge = []
    for (let i = 0; i <= 8; i++) {
      const u = (i / 8) * 2 - 1
      edge.push(faceSurfacePoint(pxC + u * (hw - 2), cy + 18 - 20 * u * u, 1.03).sub(origin))
    }
    const closedLine = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 16, 0.006, 5, false),
      new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR }),
    )
    closedLine.userData.noOutline = true
    lid.add(closedLine)

    // 張眼時整片隱藏，避免壓扁的眼皮在眼睛上緣露出細線
    lid.updateMatrixWorld = function (force) {
      this.visible = this.scale.y > 0.08
      THREE.Object3D.prototype.updateMatrixWorld.call(this, force)
    }
    return lid
  }

  // 頭皮：依髮際線高度生成，後腦可帶鋸齒髮尾
  function createHairCap(jag) {
    const line = [[0, 50], [42, 54], [66, 74], [80, 82], [100, 86], [114, 118], [142, 134], [180, 138]]
    const hairline = (az) => {
      const a = Math.abs(az)
      let i = 1
      while (i < line.length - 1 && a > line[i][0]) i++
      const [a0, p0] = line[i - 1]
      const [a1, p1] = line[i]
      let p = p0 + ((p1 - p0) * (a - a0)) / (a1 - a0)
      // 後腦的髮尾做成圓弧波浪，不要鋸齒尖角
      if (a > 105) p += (0.5 - 0.5 * Math.cos((az / 20) * Math.PI)) * jag
      return p
    }
    const cols = seg(72, 36)
    const rows = seg(16, 9)
    const pos = []
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      for (let i = 0; i <= cols; i++) {
        const az = -180 + (i / cols) * 360
        const p = hairPoint(az, t * hairline(az), 1.085 - 0.03 * Math.pow(t, 4))
        pos.push(p.x, p.y, p.z)
      }
    }
    const geo = gridGeometry(pos, rows, cols)
    setHairUV(geo)
    return geo
  }

  // 扁平、尾端收尖的髮束
  function createHairClump(points, width, thick) {
    const curve = new THREE.CatmullRomCurve3(points)
    const rows = Math.max(7, seg(14, 8))
    const cols = seg(10, 6)
    const pos = []
    for (let i = 0; i <= rows; i++) {
      const t = i / rows
      const p = curve.getPointAt(t)
      const tan = curve.getTangentAt(t)
      const out = p.clone().sub(HEAD_CENTER)
      out.addScaledVector(tan, -out.dot(tan)).normalize()
      const side = new THREE.Vector3().crossVectors(tan, out)
      const grow = t < 0.2 ? 0.75 + t * 1.25 : 1
      // Q版髮束：粗細一致到最後再收成圓頭，不收尖
      const tip = t < 0.7 ? 1 - t * 0.2 : 0.86 * (0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.7) / 0.3, 2))))
      const w = width * Math.max(0.06, tip) * grow * 1.08
      const h = thick * Math.max(0.12, tip) * 1.1
      for (let j = 0; j <= cols; j++) {
        const a = (j / cols) * Math.PI * 2
        const v = p.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(out, Math.sin(a) * h)
        pos.push(v.x, v.y, v.z)
      }
    }
    const geo = gridGeometry(pos, rows, cols)
    setHairUV(geo)
    return geo
  }

  function buildHair(cfg, group, hairMat, accentMat) {
    const hooded = /_hood$/.test(cfg.hatStyle || '')
    const add = (geo) => {
      const m = new THREE.Mesh(geo, hairMat)
      m.castShadow = true
      group.add(m)
      return m
    }
    const lift = (l) => (hooded ? 1.06 + (l - 1.06) * 0.3 : l) // 戴頭套時髮束貼緊，避免穿出
    const at = ([a, p, l]) => hairPoint(a, p, lift(l))
    const vec = (p) => new THREE.Vector3(...p)
    const lock = (spec, w, h = 0.024) => add(createHairClump(spec.map(at), w, h))
    const free = (pts, w, h) => add(createHairClump(pts.map(vec), w, h))
    // 瀏海束加寬互相重疊，圓頭連成波浪邊，不會一根根尖尖的
    const fringe = (list, w) => list.forEach(([az, tip]) => lock([[az * 0.45, 16, 1.06], [az * 0.82, 47, 1.15], [az * 1.02 + 3, tip, 1.115]], w * 1.4))
    const sideLocks = (low, w) => {
      for (const k of [-1, 1]) lock([[k * 52, 40, 1.07], [k * 68, 68, 1.14], [k * 69, low - 22, 1.13], [k * 62, low, 1.075]], w, 0.02)
    }
    const hairTie = (x, y, z, rx, ry, r = 0.072) => {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(r, 0.026, 8, seg(18, 12)), accentMat)
      tie.position.set(x, y, z)
      tie.rotation.set(rx, ry, 0)
      group.add(tie)
    }
    const style = cfg.hairStyle

    add(createHairCap(style === 'short' || style === 'parted' ? 9 : 4))

    if (style === 'parted') {
      lock([[28, 18, 1.06], [6, 44, 1.16], [-24, 62, 1.15], [-56, 78, 1.1]], 0.098, 0.03)
      lock([[28, 20, 1.06], [13, 48, 1.17], [-6, 64, 1.15], [-26, 73, 1.115]], 0.062)
      lock([[30, 18, 1.06], [42, 46, 1.16], [56, 64, 1.13], [64, 80, 1.1]], 0.072)
      sideLocks(104, 0.042)
    } else if (style === 'bob') {
      fringe([[-46, 74], [-28, 71], [-9, 73], [9, 70], [27, 73], [46, 75]], 0.064)
      for (let az = 82; az <= 278; az += 21.8) lock([[az, 52, 1.07], [az, 94, 1.19], [az, 124, 1.13]], 0.088, 0.034)
      for (const k of [-1, 1]) lock([[k * 54, 38, 1.07], [k * 68, 76, 1.17], [k * 66, 106, 1.17], [k * 52, 124, 1.1]], 0.074, 0.028)
    } else if (style === 'long') {
      fringe([[-44, 76], [-24, 69], [-4, 73], [17, 70], [40, 75]], 0.068)
      for (const k of [-1, 1]) lock([[k * 52, 40, 1.07], [k * 68, 76, 1.17], [k * 66, 108, 1.17], [k * 56, 134, 1.12]], 0.058, 0.024)
      // 後髮超出頭部以下，末段改用圓柱座標
      for (let az = 100; az <= 260; az += 20) {
        const rad = (az * Math.PI) / 180
        const down = (r, y) => new THREE.Vector3(Math.sin(rad) * r, y, Math.cos(rad) * r)
        add(createHairClump([at([az, 52, 1.07]), at([az, 96, 1.19]), down(0.37, 0.08), down(0.34, -0.12)], 0.092, 0.036))
      }
    } else if (style === 'bun') {
      fringe([[-42, 77], [-22, 70], [-2, 74], [19, 69], [41, 77]], 0.066)
      sideLocks(118, 0.04)
      for (const k of [-1, 1]) {
        const bun = add(new THREE.SphereGeometry(0.135, seg(20, 12), seg(16, 10)))
        bun.position.set(k * 0.29, 0.58, -0.04)
        hairTie(k * 0.245, 0.535, -0.03, 0.8, k * 0.6, 0.092)
      }
    } else if (style === 'ponytail') {
      fringe([[-48, 79], [-30, 69], [-11, 74], [12, 66], [40, 72]], 0.062)
      sideLocks(116, 0.04)
      hairTie(0, 0.46, -0.37, -0.5, 0)
      free([[0, 0.46, -0.36], [0, 0.47, -0.52], [0, 0.29, -0.57], [0, 0.06, -0.47]], 0.115, 0.07)
      for (const k of [-1, 1]) free([[k * 0.02, 0.46, -0.37], [k * 0.08, 0.4, -0.52], [k * 0.11, 0.24, -0.52], [k * 0.08, 0.13, -0.47]], 0.06, 0.036)
    } else if (style === 'twintails') {
      fringe([[-45, 78], [-25, 71], [-6, 75], [15, 68], [41, 77]], 0.065)
      sideLocks(106, 0.038)
      for (const k of [-1, 1]) {
        hairTie(k * 0.345, 0.42, -0.14, 0, k * 1.25)
        free([[k * 0.32, 0.43, -0.13], [k * 0.49, 0.4, -0.17], [k * 0.53, 0.2, -0.14], [k * 0.45, 0.0, -0.1]], 0.1, 0.062)
      }
    } else if (style === 'curly') {
      fringe([[-36, 68], [-12, 65], [13, 67], [37, 68]], 0.075)
      ;[
        [-0.22, 0.54, 0.15, 0.11], [0, 0.58, 0.18, 0.115], [0.22, 0.54, 0.15, 0.11],
        [-0.31, 0.39, 0.03, 0.13], [0.31, 0.39, 0.03, 0.13],
        [-0.26, 0.57, -0.1, 0.14], [0, 0.62, -0.05, 0.15], [0.26, 0.57, -0.1, 0.14],
        [-0.22, 0.3, -0.25, 0.14], [0, 0.32, -0.3, 0.15], [0.22, 0.3, -0.25, 0.14],
      ].forEach(([x, y, z, r]) => {
        const puff = add(new THREE.SphereGeometry(r, seg(16, 10), seg(14, 8)))
        puff.position.set(x, y, z)
      })
    } else {
      fringe([[-50, 79], [-31, 68], [-12, 75], [8, 67], [28, 74], [49, 78]], 0.064) // short
      sideLocks(108, 0.046)
      if (cfg.hatStyle === 'none') free([[0, 0.62, 0], [0.01, 0.71, 0.02], [0.07, 0.73, 0.05], [0.13, 0.69, 0.07]], 0.034, 0.012)
    }
  }

  // 上下端圓頭、粗細漸變的肢段；原點在上端關節，往下延伸 length
  function createLimbGeometry(rTop, rBottom, length) {
    const n = seg(7, 4)
    const pts = []
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * (Math.PI / 2)
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * rBottom), -length + Math.sin(a) * rBottom))
    }
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * (Math.PI / 2)
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * rTop), Math.sin(a) * rTop))
    }
    return new THREE.LatheGeometry(pts, seg(20, 11))
  }

  return { createFaceTexture, createEyelid, buildHair, createLimbGeometry }
}

// 和 Q 版道具同一條 4 階 toon 漸層（toonStyle.ts），角色和道具的明暗才會是同一套
function getToonRamp() {
  return getToonGradient(THREE)
}

/**
 * 角色用的糖果色盤：取自 Q 版道具的主色（qify.js 的 base/accent/metal/led/stone），再補幾個深一點的顏色，
 * 讓制服、牛仔褲這類深色衣服仍然認得出來。
 */
const CANDY = [
  '#ff7f9e', '#ff9db5', '#f0606e', '#ff8a7a', '#ffa77a', '#ffc94d', '#ffe08a', '#fff1d6', '#fbf7f0',
  '#7ccf6e', '#4fae7a', '#4fd8c4', '#5ec4ef', '#8fd6f5', '#6f9cf0', '#5b86c9', '#3f5f9e', '#b59cf0',
  '#9a7bd8', '#d9a0e6', '#a8745a', '#c99a74', '#5a6478', '#9aa6b8',
].map((hex) => new THREE.Color(hex))

const CANDY_HSL = CANDY.map((c) => {
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl, THREE.SRGBColorSpace)
  return { c, ...hsl }
})

/**
 * 糖果色：把任何顏色換成色盤裡最接近的一色。有彩色先比色相、再比深淺（深綠帽子會變成森林綠而不是灰），
 * 無彩色（黑白灰）只在灰階色裡挑，角色和道具才會像同一盒糖果。
 * @param {string} hex
 */
export function candyHex(hex) {
  const hsl = { h: 0, s: 0, l: 0 }
  new THREE.Color(hex).getHSL(hsl, THREE.SRGBColorSpace)
  const grey = hsl.s < 0.14 || hsl.l < 0.08 || hsl.l > 0.96
  let best = CANDY_HSL[0], bestD = Infinity
  for (const p of CANDY_HSL) {
    const pGrey = p.s < 0.2
    if (grey !== pGrey) continue
    const dh = Math.min(Math.abs(p.h - hsl.h), 1 - Math.abs(p.h - hsl.h))
    const d = grey ? Math.abs(p.l - hsl.l) : 5 * dh + 1.2 * Math.abs(p.l - hsl.l) + 0.4 * Math.abs(p.s - hsl.s)
    if (d < bestD) { bestD = d; best = p }
  }
  return '#' + best.c.getHexString()
}

/**
 * 髮色：保留色相與深淺順序，但不要黑到吃掉描邊、也不要螢光。
 * @param {string} hex
 */
export function candyHairHex(hex) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl, THREE.SRGBColorSpace)
  hsl.l = Math.min(0.72, Math.max(0.3, hsl.l * 0.75 + 0.15))
  hsl.s = hsl.s < 0.08 ? hsl.s : Math.min(0.8, Math.max(0.42, hsl.s))
  c.setHSL(hsl.h, hsl.s, hsl.l, THREE.SRGBColorSpace)
  return '#' + c.getHexString(THREE.SRGBColorSpace)
}

function toToon(m) {
  if (!m.isMeshStandardMaterial) return m
  // 單色布料貼圖改用材質顏色，之後才能合併
  const flat = m.map?.userData.flatColor
  let color = flat ? new THREE.Color(flat) : m.color.clone()
  // 皮膚、臉、頭髮已有自己的配色；其他小零件（相機、鞋帶、徽章…）一律換成糖果色
  if (!m.userData.keepColor && !(m.map && !flat)) color = new THREE.Color(candyHex('#' + color.getHexString()))
  return new THREE.MeshToonMaterial({
    color,
    map: flat ? null : m.map,
    gradientMap: getToonRamp(),
    transparent: m.transparent,
    opacity: m.opacity,
    side: m.side,
  })
}

let sharedOutline = null
/** 所有角色共用一個描邊材質（角色釋放時不能把它釋放掉） */
function getOutlineMaterial() {
  if (!sharedOutline) {
    sharedOutline = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide })
    sharedOutline.userData.shared = true
  }
  return sharedOutline
}

// 背面外擴描邊：依平均法線把複製的網格推大一圈
function createOutline(mesh, material) {
  const geo = mesh.geometry.clone()
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const keys = []
  const sum = new Map()
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
    keys.push(k)
    if (!sum.has(k)) sum.set(k, new THREE.Vector3())
    sum.get(k).add(new THREE.Vector3().fromBufferAttribute(nor, i))
  }
  const s = mesh.scale
  const n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    n.copy(sum.get(keys[i]))
    n.set(n.x / s.x, n.y / s.y, n.z / s.z).normalize()
    pos.setXYZ(
      i,
      pos.getX(i) + (n.x * OUTLINE_WIDTH) / s.x,
      pos.getY(i) + (n.y * OUTLINE_WIDTH) / s.y,
      pos.getZ(i) + (n.z * OUTLINE_WIDTH) / s.z,
    )
  }
  const outline = new THREE.Mesh(geo, material)
  outline.userData.isOutline = true
  return outline
}

export function applyAnimeStyle(root, withOutline = true) {
  const converted = new Map()
  const meshes = []
  root.traverse((o) => { if (o.isMesh) meshes.push(o) })
  const outlineMat = withOutline ? getOutlineMaterial() : null
  for (const mesh of meshes) {
    const m = mesh.material
    if (!converted.has(m)) converted.set(m, toToon(m))
    mesh.material = converted.get(m)
    if (!withOutline || mesh.userData.noOutline || m.transparent) continue
    mesh.geometry.computeBoundingSphere()
    const size = mesh.geometry.boundingSphere.radius * Math.max(mesh.scale.x, mesh.scale.y, mesh.scale.z)
    if (size < 0.045) continue // 小零件不描邊，避免糊成黑點
    mesh.add(createOutline(mesh, outlineMat))
  }
}

function prepareForMerge(mesh, matrix, withColor) {
  const geo = mesh.geometry.clone()
  const count = geo.attributes.position.count
  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name)
  }
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2))
  if (!geo.index) geo.setIndex([...Array(count).keys()])
  geo.clearGroups()
  geo.applyMatrix4(matrix)
  if (withColor) {
    const { r, g, b } = mesh.material.color
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3)
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  }
  return geo
}

/**
 * 把同一關節下不會單獨活動的零件併成少數幾個網格，降低繪製次數。
 * 單色零件共用一個頂點色材質；有貼圖的依貼圖分組；描邊併成一個。
 * 眼皮與半透明零件保持獨立。
 */
export function mergeRigMeshes(root) {
  const joints = []
  root.traverse((o) => { if (JOINTS.includes(o.name)) joints.push(o) })
  const removed = []
  const additions = []
  const shared = new Map()

  for (const joint of joints) {
    const buckets = new Map()
    const visit = (node, parentMatrix) => {
      for (const child of node.children) {
        if (JOINTS.includes(child.name) || child.userData.isEyelid) continue
        child.updateMatrix()
        const matrix = parentMatrix.clone().multiply(child.matrix)
        const m = child.material
        if (child.isMesh && !m.transparent) {
          const solid = m.isMeshToonMaterial && !m.map
          const key = child.userData.isOutline ? 'outline' : solid ? `solid_${m.side}` : m.uuid
          if (!buckets.has(key)) buckets.set(key, { solid, source: m, parts: [] })
          buckets.get(key).parts.push({ mesh: child, matrix })
        }
        visit(child, matrix)
      }
    }
    visit(joint, new THREE.Matrix4())

    for (const [key, { solid, source, parts }] of buckets) {
      const geos = parts.map((p) => prepareForMerge(p.mesh, p.matrix, solid))
      const merged = mergeGeometries(geos, false)
      geos.forEach((g) => g.dispose())
      if (!merged) continue // 屬性不相容時保留原零件
      let material = source
      if (solid) {
        if (!shared.has(key)) {
          shared.set(key, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: getToonRamp(), side: source.side }))
        }
        material = shared.get(key)
      }
      const mesh = new THREE.Mesh(merged, material)
      if (key === 'outline') {
        mesh.userData.isOutline = true
        mesh.raycast = () => {}
      } else {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
      additions.push([joint, mesh])
      removed.push(...parts.map((p) => p.mesh))
    }
  }

  // 全部算完才移除，因為描邊是原零件的子節點
  for (const mesh of removed) {
    mesh.removeFromParent()
    mesh.geometry.dispose()
  }
  for (const [joint, mesh] of additions) joint.add(mesh)
}
