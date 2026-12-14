import type * as THREE_NS from 'three'
import type { Point2 } from './layout'

export type SpeechCategory = 'coral' | 'freshwater' | 'deepsea' | 'tunnel' | 'exhibit' | 'shop' | 'plaza' | 'daily'

/** Over 110 Traditional Chinese visitor speech lines about visiting the aquarium, sightseeing, and daily life. */
export const VISITOR_LINES: Record<SpeechCategory, readonly string[]> = {
  coral: [
    '哇！珊瑚礁的顏色也太鮮豔了吧！',
    '快看！那隻小丑魚在躲海葵欸～',
    '這缸的熱帶魚游得好優雅喔！',
    '好想把整片珊瑚海搬回家喔～',
    '熱帶魚的配色簡直像畫出來的一樣！',
    '剛剛有隻魚游過來盯著我看耶！',
    '陽光灑在珊瑚上的感覺超夢幻～',
    '每次看熱帶魚都覺得煩惱不見了。',
    '這區的水質好清澈，拍照超清楚！',
    '好想再去海島浮潛一次喔～',
    '你看那隻藍倒吊，游得超快的！',
    '珊瑚館的氛圍真的好療癒啊～',
  ],
  freshwater: [
    '水草造景好有森林的感覺喔！',
    '這區的燈光好柔和，看了好放鬆。',
    '淡水水草缸的氣泡一直在冒，好舒壓！',
    '感覺像走進秘密熱帶雨林一樣～',
    '這缸的沉木擺得真有藝術感！',
    '小小的燈魚群游起來超整齊的！',
    '家裡也想擺一個迷你水草缸試試看。',
    '靜靜看著魚在水草間穿梭，時間過好快。',
    '這裡好涼爽，夏天來避暑最棒了！',
    '水草隨水流擺動的樣子好迷人～',
    '這區的魚看起來都好有精神喔！',
  ],
  deepsea: [
    '水母發光漂浮的樣子好夢幻喔～',
    '深海區好像宇宙星空一樣美！',
    '看著水母一收一放，整個人都平靜了。',
    '這裡的藍紫燈光拍照超有氛圍！',
    '水母的觸手像絲帶一樣飄來飄去～',
    '好喜歡水母館，可以盯著看半小時！',
    '深海生物真的好神秘又迷人耶。',
    '這張水母照一定可以當手機桌布！',
    '哇，那個發光水母燈也太配這裡了吧！',
    '好像真的潛進深海裡探險一樣～',
    '這裡安靜又夢幻，好適合發呆喔。',
  ],
  tunnel: [
    '海底隧道太震撼了吧！魚從頭上游過去耶！',
    '抬頭就是一整片海洋，好幸福喔～',
    '快幫我跟海底隧道拍一張背影照！',
    '這條隧道根本是全台最美打卡點吧！',
    '光影透過水面照在地板上好漂亮！',
    '好像真的走在海底世界裡面一樣～',
    '魚群從頭頂游過的瞬間起雞皮疙瘩了！',
    '來水族館最期待的就是走海底隧道！',
    '這段隧道走幾次都看不膩耶～',
    '哇～水波紋在頭頂閃閃發亮！',
  ],
  exhibit: [
    '海龜游得慢悠悠的，好可愛喔！',
    '企鵝走路搖搖擺擺的，融化了～',
    '企鵝跳進水裡那瞬間超帥的！',
    '哇！鯨魚骨架標本近看超巨大的！',
    '星沙觸摸池好有趣，海星觸感好特別！',
    '海馬柱缸裡的小海馬好迷你喔～',
    '科普牆寫得好詳細，學到好多海洋知識！',
    '小朋友看到企鵝一定會尖叫吧！',
    '海龜剛剛抬頭換氣了，好幸運看到！',
    '這個展區規劃得很有國際水準耶！',
    '真沒想到館內還有戶外海龜池跟企鵝池！',
    '鯨魚原來這麼大隻，大自然的奇蹟啊～',
  ],
  shop: [
    '這個鯨魚玩偶也太軟萌了吧，買了！',
    '玻璃花房風格的紀念品店也太美了！',
    '挑個小吊飾回去當伴手禮好了～',
    '每隻玩偶都好可愛，選擇障礙發作！',
    '買隻水母娃娃放在床頭一定很療癒。',
    '這家精品店好逛到不想出去耶～',
    '帶個海洋明信片寄給朋友好了！',
    '天啊，那個巨型皇冠鯨魚玩偶好想要！',
    '紀念品包裝得好精緻喔！',
    '逛完水族館一定要來商店血拼一下！',
  ],
  plaza: [
    '廣場的噴泉配海風，太愜意了吧！',
    '這裡拍照光線超棒，隨便拍都像明信片！',
    '待會拍完照發限動，朋友一定問在哪！',
    '廣場佈置得好有度假氛圍喔～',
    '走累了在長椅坐一下，吹吹海風真舒服。',
    '這個水族館的建築風格好歐風好浪漫！',
    '聽著噴泉的水聲，整個人都放鬆下來了。',
    '海邊的風景配水族館，一日遊超完美！',
    '這裡每個角落都好適合拍照打卡！',
    '廣場的動線好寬敞，逛起來完全不擠～',
    '好喜歡這裡的地磚花紋，很有海洋感！',
    '夕陽西下的時候這裡一定更美吧！',
  ],
  daily: [
    '難得放假出來走走，心情真的變好好！',
    '今天天氣超適合海邊一日遊～',
    '昨晚加班累死了，今天來水族館充電！',
    '早知道就早點出門了，這裡超好逛！',
    '待會逛完要去附近吃海鮮大餐嗎？',
    '好久沒這麼放鬆地散步了耶～',
    '剛買的飲料好好喝，配海風剛剛好！',
    '手機相簿快被魚的照片塞爆了哈哈！',
    '下次一定要帶家人一起再來玩！',
    '這趟小旅行真的選對地方了～',
    '假日遠離市區來看海，整個人都活過來了。',
    '聽說這間水族館最近新蓋了好多設施！',
    '館長把這裡佈置得好用心喔，每個細節都讚！',
    '等一下去看看有沒有點心可以吃～',
    '今天步數一定破萬，但完全不覺得累！',
    '如果每天都能在這種地方上班就好了～',
    '哇，比網路上的照片還要漂亮十倍耶！',
    '好想在這裡待到閉館再走喔！',
    '跟朋友約來這裡聚會真是太棒的主意了！',
    '這間水族館已經收進我的必訪清單了！',
    '空氣裡有淡淡的海風味道，好舒服～',
    '看魚游來游去真的比滑手機舒壓多了！',
    '待會記得去入口拱門拍張大合照！',
    '今天的幸運色一定是海洋藍～',
    '真希望週末可以過得慢一點啊～',
    '剛才看到好多可愛的魚，心情超好！',
    '這裡連路燈和盆栽都擺得好好看喔！',
    '下次休假還要再來這裡放空一整天！',
  ],
}

/** Pick a context-appropriate random speech line for a visitor based on their world position. */
export function pickVisitorLine(pos: Point2, atShop: boolean = false): string {
  const pick = (cat: SpeechCategory): string => {
    const arr = VISITOR_LINES[cat]
    return arr[Math.floor(Math.random() * arr.length)]
  }
  if (atShop) return Math.random() < 0.75 ? pick('shop') : pick('daily')
  // 35% chance to say a general sightseeing/daily-life line anywhere
  if (Math.random() < 0.35) return pick('daily')
  if (pos.z < -2.2) {
    if (pos.x < -3) return pick('coral')
    if (pos.x < 3) return pick('freshwater')
    if (pos.x > 8.5) return pick('deepsea')
    return pick('shop')
  }
  if (pos.x < -3.5 && pos.z >= -2.5 && pos.z <= 9.5) return pick('tunnel')
  if ((pos.x > 8 && pos.z > 7 && pos.z < 18) || (pos.x < -5 && pos.z > 11)) return pick('exhibit')
  if (pos.z > 4) return pick('plaza')
  return pick('daily')
}

/** The Q-style UI font (src/ui/theme/q.css), with the system fallbacks. */
const Q_FONT = '"Huninn", "jf open 粉圓", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif'
/** The ink outline the toon models and the Q UI share. */
const Q_LINE = '#263f5b'

/**
 * A chubby Q sticker speech bubble: a cream capsule with the ink outline and a white sticker rim, a round little
 * tail, in the rounded UI font. Same look as the Q UI's toasts and the visitors' emote bubbles.
 */
export function createSpeechTexture(T: typeof THREE_NS, text: string): { texture: THREE_NS.CanvasTexture; aspect: number } {
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')!
  const font = `700 28px ${Q_FONT}`
  ctx.font = font
  const padX = 30
  const tailH = 16
  const rim = 7
  const textW = Math.ceil(ctx.measureText(text).width)
  const boxW = Math.max(110, textW + padX * 2)
  const boxH = 58
  c.width = boxW + rim * 2 + 4
  c.height = boxH + tailH + rim * 2 + 6

  const x = rim + 2
  const y = rim + 1
  const r = boxH / 2
  const midX = c.width / 2
  const shape = () => {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + boxW - r, y)
    ctx.arc(x + boxW - r, y + r, r, -Math.PI / 2, Math.PI / 2)
    ctx.lineTo(midX + 13, y + boxH)
    // a round little tail
    ctx.quadraticCurveTo(midX + 6, y + boxH + tailH * 0.55, midX + 1, y + boxH + tailH)
    ctx.quadraticCurveTo(midX - 4, y + boxH + tailH * 0.5, midX - 11, y + boxH)
    ctx.lineTo(x + r, y + boxH)
    ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5)
    ctx.closePath()
  }

  ctx.lineJoin = 'round'
  // white sticker rim with a soft shadow, then the cream fill and the ink line
  ctx.save()
  ctx.shadowColor = 'rgba(38, 63, 91, 0.25)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 3
  shape()
  ctx.lineWidth = rim * 2
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  ctx.restore()
  shape()
  ctx.fillStyle = '#fffaf0'
  ctx.fill()
  ctx.lineWidth = 3.5
  ctx.strokeStyle = Q_LINE
  ctx.stroke()

  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#24445c'
  ctx.fillText(text, midX, y + boxH / 2 + 2)

  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  return { texture, aspect: c.width / c.height }
}

/** A round Q sticker with one emoji in it (the visitors' mood bubbles). */
export function drawEmoteBubble(ctx: CanvasRenderingContext2D, size: number, emoji: string): void {
  const m = size / 2
  const r = size / 2 - 7
  ctx.beginPath()
  ctx.arc(m, m, r, 0, Math.PI * 2)
  ctx.lineWidth = 10
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  ctx.fillStyle = '#fffaf0'
  ctx.fill()
  ctx.lineWidth = 3.5
  ctx.strokeStyle = Q_LINE
  ctx.stroke()
  ctx.font = `${Math.round(size * 0.5)}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(emoji, m, m + size * 0.04)
}
