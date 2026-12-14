import type { FurnitureDef, PlacedFurniture } from '../../data/furniture'
import type { Zone } from '../../data/types'

export type PropInteractionKind =
  | 'tank'
  | 'lamp'
  | 'seat'
  | 'pond'
  | 'fountain'
  | 'service'
  | 'knowledge'
  | 'photo'
  | 'telescope'
  | 'treasure'
  | 'plush'
  | 'plant'
  | 'plush_arcade'
  | 'medallion'
  | 'photobooth'
  | 'corkboard'

export interface PropInteraction {
  kind: PropInteractionKind
  /** Short hover hint shown in the floating tooltip. */
  hint: string
  /** Optional zone when kind === 'tank'. */
  zone?: Zone
}

const MARINE_FACTS = [
  '海洋小知識：海馬是少數由雄性懷孕育兒的海洋生物喔！',
  '海洋小知識：藍鯨的心臟大約跟一輛小客車一樣大！',
  '海洋小知識：小丑魚身上的黏液可以保護牠不被海葵刺傷。',
  '海洋小知識：水母沒有大腦也沒有心臟，卻已在地球存在超過五億年！',
  '海洋小知識：海龜每次換氣後可以在水下待上數十分鐘喔。',
  '海洋小知識：企鵝雖然不會飛，但在水裡游泳時速可達 30 公里！',
  '海洋小知識：章魚擁有三個心臟，而且血液是藍色的！',
  '海洋小知識：珊瑚其實不是植物，而是由無數珊瑚蟲組成的動物群體！',
]

const SEAT_QUOTES = [
  '坐下來吹吹海風，休息一下真舒服～ ☕',
  '看著遊客開心地逛水族館，一切辛苦都值得了！',
  '小憩片刻，補充一下元氣再繼續照顧魚兒～',
  '這裡的視野真好，最適合發呆放鬆了！ 🌊',
]

const POSTCARDS = [
  '📬 遊客明信片：「上次來水族館玩得超開心，水母館太美了！」',
  '📬 遊客明信片：「小朋友回家後一直念著企鵝池，下週還要再來！」',
  '📬 遊客明信片：「館長把廣場佈置得好漂亮，好像在歐洲海邊度假！」',
  '📬 遊客明信片：「海底隧道超震撼，已經推薦給所有朋友了！」',
]

const LOOKOUT_LINES = [
  '🔭 眺望海面：遠方好像有海豚躍出水面耶！',
  '🔭 眺望海面：海面閃閃發亮，今天能見度超棒！',
  '🔭 眺望海面：一艘白色帆船正緩緩駛過地平線～',
  '🔭 眺望海面：成群海鷗正迎著海風盤旋飛翔！',
]

const WISH_LINES = [
  '✨ 許了個願：希望水族館的每條魚都健康長大！',
  '✨ 水花飛濺閃閃發亮！今天一定會有好運降臨～',
  '✨ 投下一枚幸運許願幣，水波蕩漾好療癒！',
]

const PLUSH_DROPS = [
  { id: 'plush_crown_whale', name: '皇冠鯨魚小玩偶' },
  { id: 'plush_pink_jelly', name: '粉紅水母小玩偶' },
  { id: 'plush_baby_seal', name: '小海豹玩偶' },
  { id: 'plush_polar_penguin', name: '極地企鵝玩偶' },
  { id: 'plush_round_puffer', name: '圓滾河豚玩偶' },
  { id: 'plush_gold_starfish', name: '金色海星玩偶' },
] as const

const MEDALLION_DROPS = [
  { id: 'coin_medallion_whale', name: '鯨魚壓紋紀念幣' },
  { id: 'coin_medallion_jelly', name: '水母壓紋紀念幣' },
  { id: 'coin_medallion_penguin', name: '企鵝壓紋紀念幣' },
  { id: 'coin_medallion_turtle', name: '海龜壓紋紀念幣' },
] as const

const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]

/** Classify any placed furniture piece into a logical, contextual interaction. */
export function describePropInteraction(def: FurnitureDef, piece: PlacedFurniture): PropInteraction {
  const id = def.id
  if (def.tank || id === 'exhibit_seahorse_tank') {
    return { kind: 'tank', hint: '點擊進入 2D 互動魚缸照顧魚兒', zone: piece.zone ?? 'coral' }
  }
  if (id === 'interactive_claw_machine' || id === 'prop_plush_trophy_shelf') {
    return { kind: 'plush_arcade', hint: '點擊開始遊玩 3D 海洋夾娃娃機！🕹️' }
  }
  if (id === 'interactive_coin_press' || id === 'prop_medallion_board') {
    return { kind: 'medallion', hint: '點擊開始手搖壓製 3D 海洋紀念幣！🪙' }
  }
  if (id === 'interactive_photo_booth' || id === 'booth_interior_backdrop' || id === 'booth_photo_props') {
    return { kind: 'photobooth', hint: '點擊進入 3D 海洋拍貼機拍照！📸' }
  }
  if (id === 'prop_photo_corkboard' || id === 'prop_polaroid_3d') {
    return { kind: 'corkboard', hint: '點擊檢視 3D 拍立得回憶牆！📌' }
  }
  if (/lamp|lantern|crystal/.test(id)) {
    return { kind: 'lamp', hint: '點擊切換開燈／關燈' }
  }
  if (def.seats || /bench|chair|sofa|hammock|gazebo|picnic|stool|tea_table/.test(id)) {
    return { kind: 'seat', hint: '點擊坐下小憩一下' }
  }
  if (/touch_pool|turtle_pond|penguin_pool|tidepool|pond_small/.test(id)) {
    return { kind: 'pond', hint: '點擊觀察生態互動' }
  }
  if (/fountain|birdbath|barrel_rain/.test(id)) {
    return { kind: 'fountain', hint: '點擊觸發水花許願' }
  }
  if (/ticket_kiosk|gate_booth|feed_dispenser|snack_cart|trash_bin|mailbox|vending/.test(id)) {
    return { kind: 'service', hint: '點擊使用館內設施' }
  }
  if (/science_wall|whale_skeleton|info_sign|signpost|book|globe|display_|aquascape/.test(id)) {
    return { kind: 'knowledge', hint: '點擊查看海洋小知識' }
  }
  if (/photo_board|poster_board|arch|sign_stand|signboard/.test(id)) {
    return { kind: 'photo', hint: '點擊拍照打卡留念 📸' }
  }
  if (/telescope|lighthouse|ship_wheel|anchor/.test(id)) {
    return { kind: 'telescope', hint: '點擊眺望海景' }
  }
  if (id === 'prop_treasure_chest' || id === 'prop_arcade_coin' || /coin_medallion_|shipwreck/.test(id)) {
    return { kind: 'treasure', hint: '點擊欣賞閃亮紀念寶物！' }
  }
  if (/plush|whale|penguin_statue|coral_sculpture|balloon|gacha_capsule|mini_fish/.test(id)) {
    return { kind: 'plush', hint: '點擊摸一摸可愛擺飾' }
  }
  return { kind: 'plant', hint: '點擊互動整理造景' }
}

/** Execute a non-tank prop interaction and return feedback message + optional coin/item reward. */
export function runPropInteraction(
  def: FurnitureDef,
  interaction: PropInteraction,
  lampOn: boolean,
): { message: string; coins?: number; openShop?: boolean; grantItemId?: string; grantLabel?: string } {
  switch (interaction.kind) {
    case 'plush_arcade': {
      const drop = pick(PLUSH_DROPS)
      return {
        message: `🧸 夾娃娃大成功！獲得 3D「${drop.name}」（已放入佈置庫存）`,
        coins: 6,
        grantItemId: drop.id,
        grantLabel: drop.name,
      }
    }
    case 'medallion': {
      const drop = pick(MEDALLION_DROPS)
      return {
        message: `🪙 咔鏘！壓製出一枚金閃閃的「${drop.name}」（已放入佈置庫存）`,
        coins: 8,
        grantItemId: drop.id,
        grantLabel: drop.name,
      }
    }
    case 'photobooth':
      return {
        message: '📸 閃光咔嚓！戴上皇冠墨鏡拍下超可愛海洋拍貼！（獲得 3D 拍立得紀念照）',
        coins: 5,
        grantItemId: 'prop_polaroid_3d',
        grantLabel: '3D 拍立得紀念照',
      }
    case 'corkboard':
      return {
        message: '📌 把最新的海洋拍立得釘上回憶牆，遊客紛紛按讚打卡！',
        coins: 4,
      }
    case 'lamp':
      return { message: lampOn ? `💡 已開啟「${def.name}」的柔和燈光！` : `🌙 已關閉「${def.name}」。` }
    case 'seat':
      return { message: pick(SEAT_QUOTES) }
    case 'pond':
      return { message: `🌊 在「${def.name}」跟海洋小夥伴互動，遊客紛紛圍觀！`, coins: 3 }
    case 'fountain':
      return { message: pick(WISH_LINES) }
    case 'service':
      if (def.id.includes('ticket') || def.id.includes('booth')) return { message: '🎟️ 收取自動售票機門票收益！', coins: 8 }
      if (def.id.includes('feed_dispenser')) return { message: '🍤 打開飼料補給，前往商店看看飼料吧！', openShop: true }
      if (def.id.includes('snack_cart')) return { message: '🧋 買了一杯海鹽氣泡飲，館長元氣滿滿！' }
      if (def.id.includes('vending')) return { message: '🧃 投幣咚！滾出一瓶軟糖汽水，Q 彈又冰涼～' }
      if (def.id.includes('trash_bin')) return { message: '✨ 順手整理了環境，水族館一塵不染！', coins: 2 }
      if (def.id.includes('mailbox')) return { message: pick(POSTCARDS) }
      return { message: `使用了「${def.name}」` }
    case 'knowledge':
      return { message: pick(MARINE_FACTS) }
    case 'photo':
      return { message: `📸 咔嚓！在「${def.name}」拍下了一張超美紀念照！` }
    case 'telescope':
      return { message: pick(LOOKOUT_LINES) }
    case 'treasure':
      return { message: '🪙 閃亮亮的海洋幸運金幣，好運滿滿！', coins: 5 }
    case 'plush':
      return { message: `💙 輕輕摸了摸「${def.name}」，軟萌超療癒～` }
    case 'plant':
    default:
      return { message: `🌿 細心照料了「${def.name}」，整個水族館更有生氣了！` }
  }
}
