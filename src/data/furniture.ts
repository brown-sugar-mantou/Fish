import type { Zone } from './types'

/** floor: free on the 0.5 m grid; rug: flat and walkable; wall: only on a hanging spot of the west wall. */
export type FurnitureKind = 'floor' | 'rug' | 'wall'

export type FurnitureCategory = '可愛Q版' | '互動設施' | '庭園' | '室內' | '展示' | '地面' | '牆面' | '展示缸'
export const FURNITURE_CATEGORIES: readonly FurnitureCategory[] = ['可愛Q版', '互動設施', '庭園', '室內', '展示', '地面', '牆面', '展示缸']

export interface FurnitureDef {
  /** The model's file name without .glb. */
  id: string
  name: string
  /** The file under public/assets/models. */
  file: string
  category: FurnitureCategory
  kind: FurnitureKind
  price: number
  /** 0..4: how much it adds to the hall's charm (the total is capped). */
  charm: number
  /** The floor it covers before turning, in metres. Walkable and wall items have none. */
  footprint?: { w: number; d: number }
  /** How many visitors can sit on it. */
  seats?: number
  /** A display tank: the fish room it adds (P3). */
  tank?: { capacity: number }
}

/** A piece of furniture standing in the hall. */
export interface PlacedFurniture {
  uid: string
  itemId: string
  x: number
  z: number
  /** Rotation around the vertical axis in quarter-turn units [0, 4) (0..360°). */
  rot: number
  /** The hanging spot it is on (wall items). */
  mount?: string
  /** The fish room a display tank belongs to. */
  zone?: Zone
}

/** The hall's charm stops counting here, so no pile of furniture can break the economy. */
export const CHARM_CAP = 60

/** The most pieces that may stand in the hall at once. */
export const MAX_FURNITURE = 150

/** The most display tanks (a tank module is a piece of furniture with `tank`) that may stand at once. */
export const MAX_TANK_MODULES = 8

const f = (
  id: string,
  name: string,
  category: FurnitureCategory,
  kind: FurnitureKind,
  price: number,
  charm: number,
  size?: [number, number],
  seats?: number,
  tank?: number,
): FurnitureDef => ({
  id,
  name,
  file: `${id}.glb`,
  category,
  kind,
  price,
  charm,
  ...(size ? { footprint: { w: size[0], d: size[1] } } : {}),
  ...(seats ? { seats } : {}),
  ...(tank ? { tank: { capacity: tank } } : {}),
})

export const FURNITURE: readonly FurnitureDef[] = [
  f('prop_wood_bridge_small', '小木橋', '庭園', 'rug', 300, 3),
  f('prop_fountain_small', '小噴泉', '庭園', 'floor', 260, 4, [1.2, 1.2]),
  f('prop_picnic_table', '野餐桌', '庭園', 'floor', 220, 3, [1.8, 1.4], 4),
  f('prop_fence_2m', '矮柵欄', '庭園', 'floor', 40, 1, [2.0, 0.14]),
  f('prop_path_stones', '踏石', '庭園', 'rug', 40, 1),
  f('prop_barrel_rain', '雨水桶', '庭園', 'floor', 60, 1, [0.67, 0.67]),
  f('prop_tree_round', '圓樹', '庭園', 'floor', 120, 3, [0.5, 0.5]),
  f('prop_bush_round', '灌木', '庭園', 'floor', 70, 1, [1.0, 0.9]),
  f('prop_flower_bed', '花圃', '庭園', 'floor', 110, 2, [2.4, 1.2]),
  f('prop_planter_long', '長花槽', '庭園', 'floor', 90, 2, [2.0, 0.55]),
  f('prop_bookshelf_low', '低書櫃', '室內', 'floor', 150, 2, [1.2, 0.35]),
  f('shop_shelf', '商店貨架', '室內', 'floor', 130, 2, [1.27, 0.48]),
  f('shop_tank_stand', '魚缸架', '室內', 'floor', 100, 1, [1.24, 0.63]),
  f('prop_sofa_two', '雙人沙發', '室內', 'floor', 180, 3, [1.6, 0.77], 2),
  f('prop_side_table', '邊桌', '室內', 'floor', 60, 1, [0.5, 0.5]),
  f('prop_floor_lamp', '立燈', '室內', 'floor', 80, 1, [0.4, 0.4]),
  f('prop_rug_round', '圓地毯', '室內', 'rug', 90, 1),
  f('prop_display_pedestal', '展示台', '展示', 'floor', 120, 2, [0.8, 0.8]),
  f('prop_poster_board', '海報板', '展示', 'floor', 90, 2, [1.2, 0.12]),
  f('prop_anchor_big', '大船錨', '展示', 'floor', 80, 2, [0.94, 0.5]),
  f('prop_treasure_chest', '寶箱', '展示', 'floor', 110, 2, [0.78, 0.55]),
  f('prop_reef_rocks_dry', '礁岩', '展示', 'floor', 130, 2, [1.4, 1.0]),
  f('prop_glow_crystals', '發光水晶', '展示', 'floor', 140, 3, [0.94, 0.88]),
  f('prop_driftwood_log', '浮木', '展示', 'floor', 70, 1, [1.56, 0.44]),
  f('prop_photo_board', '拍照立牌', '展示', 'floor', 160, 3, [1.3, 0.5]),
  f('prop_bench', '長椅', '地面', 'floor', 80, 2, [1.4, 0.48], 2),
  f('prop_cafe_table', '咖啡桌', '地面', 'floor', 90, 2, [0.9, 0.9]),
  f('prop_cafe_chair', '咖啡椅', '地面', 'floor', 40, 1, [0.44, 0.44], 1),
  f('prop_lamp_post', '路燈', '地面', 'floor', 100, 2, [0.4, 0.4]),
  f('prop_trash_bin', '垃圾桶', '地面', 'floor', 30, 0, [0.46, 0.46]),
  f('prop_signpost_arrows', '路標', '地面', 'floor', 60, 1, [0.7, 0.28]),
  f('deco_banner_wave', '波浪橫幅', '牆面', 'wall', 70, 2),
  f('deco_ring_buoy', '救生圈', '牆面', 'wall', 60, 2),
  f('deco_shelf_wall', '壁架', '牆面', 'wall', 80, 1),
  f('deco_frame_small_set', '貝殼小畫框組', '牆面', 'wall', 90, 2),
  f('deco_jelly_mobile', '水母吊飾', '牆面', 'wall', 120, 3),
  f('deco_lantern_string', '燈籠串', '牆面', 'wall', 110, 3),
  f('deco_pennant_flags', '彩旗串', '牆面', 'wall', 80, 2),
  // batch I–N: garden, seating, indoor, seaside and market pieces
  f('prop_arch_flower', '花拱門', '庭園', 'floor', 280, 3, [2.1, 0.8]),
  f('prop_birdbath', '鳥浴盆', '庭園', 'floor', 140, 2, [0.8, 0.8]),
  f('prop_mailbox_fish', '魚形郵筒', '庭園', 'floor', 70, 1, [0.35, 0.54]),
  f('prop_hedge_2m', '綠籬', '庭園', 'floor', 60, 1, [2.1, 0.74]),
  f('prop_tulip_pots', '鬱金香盆', '庭園', 'floor', 70, 1, [0.94, 0.45]),
  f('prop_pond_small', '小池塘', '庭園', 'floor', 260, 3, [1.96, 1.9]),
  f('prop_hammock_stand', '吊床', '庭園', 'floor', 240, 3, [2.65, 0.8], 1),
  f('prop_deck_chair', '躺椅', '庭園', 'floor', 90, 2, [0.71, 1.15], 1),
  f('prop_tea_table_set', '下午茶桌', '庭園', 'floor', 150, 2, [0.98, 0.98]),
  f('prop_picnic_set', '野餐墊', '庭園', 'floor', 100, 2, [1.8, 1.4], 2),
  f('prop_stool_round', '圓凳', '庭園', 'floor', 30, 0, [0.39, 0.38], 1),
  f('prop_bench_curved', '弧形長椅', '庭園', 'floor', 130, 2, [2.29, 0.74], 3),
  f('prop_display_case', '展示櫃', '室內', 'floor', 160, 2, [1.0, 0.5]),
  f('prop_globe_stand', '地球儀', '室內', 'floor', 110, 2, [0.57, 0.53]),
  f('prop_telescope', '望遠鏡', '室內', 'floor', 120, 2, [0.62, 0.83]),
  f('prop_bookcase_tall', '高書櫃', '室內', 'floor', 200, 2, [1.22, 0.42]),
  f('prop_armchair', '單人沙發', '室內', 'floor', 120, 2, [0.82, 0.76], 1),
  f('prop_rug_rect', '長方地毯', '室內', 'rug', 110, 1),
  f('prop_ship_wheel_stand', '舵輪立柱', '展示', 'floor', 150, 2, [0.92, 0.49]),
  f('prop_whale_statue', '鯨魚雕像', '展示', 'floor', 260, 3, [1.63, 0.9]),
  f('prop_lighthouse_mini', '迷你燈塔', '展示', 'floor', 220, 3, [0.9, 0.88]),
  f('prop_shell_chair', '貝殼椅', '展示', 'floor', 180, 2, [1.05, 0.87], 1),
  f('prop_coral_sculpture', '珊瑚雕塑', '展示', 'floor', 200, 3, [1.05, 0.82]),
  f('prop_penguin_statue', '企鵝雕像', '展示', 'floor', 180, 3, [0.7, 0.63]),
  f('prop_market_signboard', '市集立牌', '展示', 'floor', 60, 1, [0.89, 0.47]),
  f('prop_fish_baskets', '魚簍', '展示', 'floor', 70, 1, [0.94, 0.67]),
  f('prop_balloon_bunch', '氣球束', '展示', 'floor', 50, 1, [0.53, 0.45]),
  f('prop_lighthouse_big', '大燈塔', '展示', 'floor', 600, 4, [2.0, 2.0]),
  f('prop_sailboat_small', '帆船', '展示', 'floor', 420, 4, [1.52, 2.7]),
  f('prop_buoy_floating', '浮標', '展示', 'floor', 70, 1, [0.6, 0.6]),
  f('prop_rowboat_moored', '繫岸小艇', '展示', 'floor', 200, 2, [1.0, 2.57]),
  f('prop_rock_sea_cluster', '海邊礁石', '展示', 'floor', 160, 2, [1.97, 1.74]),
  f('prop_tank_mini_desk', '迷你桌缸', '展示缸', 'floor', 200, 2, [0.9, 0.54], undefined, 1),
  f('prop_tank_column', '圓柱立缸', '展示缸', 'floor', 450, 3, [1.0, 1.0], undefined, 2),
  f('prop_tank_island', '中島圓缸', '展示缸', 'floor', 800, 4, [2.0, 2.0], undefined, 3),
  // plaza pergola, parasol, railings, low walls & lamp
  f('prop_pergola_6m', '海濱木棚架', '庭園', 'floor', 420, 4, [6.0, 3.0]),
  f('prop_parasol_cafe', '咖啡遮陽傘', '地面', 'floor', 160, 2, [0.7, 0.7]),
  f('prop_bollard_rope', '護柱圍繩', '地面', 'floor', 50, 1, [1.0, 0.2]),
  f('kit_railing_corner', '轉角欄杆', '地面', 'floor', 60, 1, [0.91, 0.91]),
  f('kit_wall_low_3m', '矮圍牆', '庭園', 'floor', 80, 1, [3.0, 0.38]),
  f('kit_wall_low_corner', '矮牆轉角柱', '庭園', 'floor', 40, 1, [0.38, 0.38]),
  f('shop_lamp', '商店檯燈', '室內', 'floor', 60, 1, [0.32, 0.32]),
  f('prop_tank_wall_long', '長型牆缸', '展示缸', 'floor', 1200, 4, [3.2, 0.84], undefined, 4),
  // new aquarium facility & scene modules (all support 360° drag-and-drop placement)
  f('scene_wave_arch', '海洋波浪小拱門', '庭園', 'floor', 220, 3, [2.8, 0.8]),
  f('scene_coral_bridge', '海洋星光小拱橋', '地面', 'rug', 240, 3),
  f('scene_tidepool_pond', '迷你潮間帶水池', '庭園', 'floor', 260, 3, [2.2, 2.2]),
  f('scene_jelly_arch', '深海發光水母拱門', '展示', 'floor', 320, 4, [2.6, 0.9]),
  f('facility_dolphin_fountain', '雙海豚跳躍噴泉', '展示', 'floor', 480, 4, [2.4, 2.4]),
  f('facility_coral_gazebo', '海洋貝殼觀景涼亭', '庭園', 'floor', 520, 4, [3.2, 3.2], 2),
  f('facility_ticket_kiosk', '自動導覽售票機', '室內', 'floor', 180, 2, [0.9, 0.7]),
  f('facility_feed_dispenser', '小魚飼料投幣機', '互動設施', 'floor', 160, 3, [0.85, 0.75]),
  f('deepsea_jelly_lamp', '水母發光地燈', '展示', 'floor', 90, 2, [0.48, 0.48]),
  f('deepsea_shell_bench', '巨型珍珠貝殼椅', '庭園', 'floor', 180, 3, [1.65, 1.05], 2),
  f('boutique_planter', '海濱繡球棕櫚盆栽', '庭園', 'floor', 75, 1, [0.65, 0.65]),
  f('boutique_giant_whale', '巨型皇冠鯨魚玩偶', '展示', 'floor', 220, 3, [1.1, 0.9]),
  // default hall, exhibit & boutique props (editable, movable, stowable into inventory)
  f('prop_whale_fountain', '廣場鯨魚噴泉', '展示', 'floor', 450, 4, [1.8, 1.8]),
  f('prop_info_sign', '解說立牌', '地面', 'floor', 50, 1, [0.5, 0.34]),
  f('prop_fern_tall', '高蕨盆栽', '庭園', 'floor', 70, 1, [0.6, 0.6]),
  f('prop_snack_cart', '海洋點心推車', '室內', 'floor', 220, 3, [1.4, 0.8]),
  f('prop_feed_bucket', '飼料桶', '室內', 'floor', 40, 0, [0.47, 0.45]),
  f('prop_net_stand', '撈網架', '室內', 'floor', 50, 1, [0.7, 0.5]),
  f('prop_step_stool', '觀賞墊腳凳', '地面', 'floor', 40, 1, [0.6, 0.44]),
  f('exhibit_whale_skeleton', '鯨魚骨架標本', '展示', 'floor', 680, 4, [3.6, 1.5]),
  f('exhibit_science_wall', '海洋科普互動牆', '展示', 'floor', 420, 3, [2.3, 0.6]),
  f('exhibit_turtle_pond', '戶外海龜潟湖池', '展示', 'floor', 850, 4, [4.0, 3.2]),
  f('exhibit_penguin_pool', '極地企鵝冰池', '展示', 'floor', 850, 4, [3.8, 3.0]),
  f('exhibit_touch_pool', '星沙觸摸池', '展示', 'floor', 520, 4, [2.2, 2.2]),
  f('exhibit_seahorse_tank', '發光海馬柱缸', '展示', 'floor', 360, 3, [1.05, 1.05]),
  f('boutique_sign_stand', '迎賓木質立牌', '室內', 'floor', 65, 1, [0.55, 0.4]),
  f('boutique_plush_rack', '海洋玩偶展示架', '室內', 'floor', 180, 2, [1.8, 0.55]),
  f('boutique_plush_basket', '玩偶花車', '室內', 'floor', 110, 2, [0.7, 0.7]),
  f('boutique_merch_shelf', '精品紀念貨架', '室內', 'floor', 210, 2, [2.4, 0.5]),
  f('boutique_aquascape_table', '造景展示桌', '室內', 'floor', 190, 2, [1.1, 0.65]),
  // 4 dedicated interactive 3D facility machines (buildable in 互動設施 category)
  { id: 'interactive_claw_machine', name: '海洋夾娃娃機', file: 'prop_plush_trophy_shelf.glb', category: '互動設施', kind: 'floor', price: 320, charm: 4, footprint: { w: 1.15, d: 0.96 } },
  { id: 'interactive_coin_press', name: '手搖紀念壓幣機', file: 'prop_medallion_board.glb', category: '互動設施', kind: 'floor', price: 280, charm: 4, footprint: { w: 0.72, d: 0.56 } },
  { id: 'interactive_photo_booth', name: '海洋拍立得拍貼機', file: 'booth_interior_backdrop.glb', category: '互動設施', kind: 'floor', price: 360, charm: 4, footprint: { w: 1.2, d: 1.06 } },
  // 21 collectible 3D display shelves, backdrops & mini props (P1–P4)
  f('prop_plush_trophy_shelf', '玩偶獎盃展示架', '室內', 'floor', 260, 3, [1.1, 0.37]),
  f('prop_medallion_board', '紀念壓幣展示台', '展示', 'floor', 220, 3, [0.72, 0.35]),
  f('booth_interior_backdrop', '海洋拍貼背景牆', '室內', 'floor', 220, 3, [0.88, 0.24]),
  f('prop_photo_corkboard', '拍立得回憶軟木板', '室內', 'floor', 240, 3, [1.22, 0.2]),
  f('plush_crown_whale', '皇冠鯨魚小玩偶', '展示', 'floor', 85, 2, [0.25, 0.25]),
  f('plush_pink_jelly', '粉紅水母小玩偶', '展示', 'floor', 80, 2, [0.25, 0.25]),
  f('plush_baby_seal', '小海豹玩偶', '展示', 'floor', 80, 2, [0.25, 0.25]),
  f('plush_polar_penguin', '極地企鵝玩偶', '展示', 'floor', 80, 2, [0.25, 0.25]),
  f('plush_round_puffer', '圓滾河豚玩偶', '展示', 'floor', 80, 2, [0.25, 0.25]),
  f('plush_gold_starfish', '金色海星玩偶', '展示', 'floor', 85, 2, [0.25, 0.25]),
  f('prop_arcade_coin', '遊樂場幸運代幣', '展示', 'floor', 45, 1, [0.2, 0.2]),
  f('prop_gacha_capsule_top', '海洋扭蛋上殼', '展示', 'floor', 40, 1, [0.2, 0.2]),
  f('prop_gacha_capsule_bot', '海洋扭蛋下殼', '展示', 'floor', 40, 1, [0.2, 0.2]),
  f('prop_feed_pellets', '海洋飼料點心組', '室內', 'floor', 50, 1, [0.25, 0.2]),
  f('prop_mini_fish_3d', '3D 迷你小丑魚模型', '展示', 'floor', 90, 2, [0.25, 0.25]),
  f('coin_medallion_whale', '鯨魚壓紋紀念幣', '展示', 'floor', 75, 2, [0.2, 0.2]),
  f('coin_medallion_jelly', '水母壓紋紀念幣', '展示', 'floor', 75, 2, [0.2, 0.2]),
  f('coin_medallion_penguin', '企鵝壓紋紀念幣', '展示', 'floor', 75, 2, [0.2, 0.2]),
  f('coin_medallion_turtle', '海龜壓紋紀念幣', '展示', 'floor', 75, 2, [0.2, 0.2]),
  f('booth_photo_props', '拍貼皇冠墨鏡道具組', '室內', 'floor', 95, 2, [0.4, 0.25]),
  f('prop_polaroid_3d', '3D 拍立得紀念照', '展示', 'floor', 65, 1, [0.25, 0.2]),
  // cute squishy "Q" pieces made from the V2.1 asset workshop (tools/asset-workshop, docs/manifests/q_workshop_manifest.json)
  f('q_reef_tank', 'Q彈珊瑚礁展缸', '可愛Q版', 'floor', 480, 4, [2.45, 1.05]),
  f('q_vending_machine', '軟糖點心販賣機', '可愛Q版', 'floor', 200, 3, [1.06, 0.8]),
  f('q_shipwreck', 'Q版小沉船造景', '可愛Q版', 'floor', 380, 4, [2.36, 1.14]),
  // batch 2B: commerce and service facilities (workshop #26–#40 and #53; #34 is q_vending_machine above)
  f('q_ticket_desk', 'Q彈童話售票總台', '可愛Q版', 'floor', 360, 3, [2.95, 1.18]),
  f('q_ticket_kiosk', '小鯨魚自助售票機', '可愛Q版', 'floor', 160, 2, [0.93, 0.71]),
  f('q_turnstile', '海豚Q彈驗票閘門', '可愛Q版', 'floor', 180, 2, [1.08, 1.12]),
  f('q_souvenir_rack', '軟萌海洋玩偶貨架', '可愛Q版', 'floor', 260, 3, [1.56, 0.84]),
  f('q_checkout_counter', '珊瑚櫥窗收銀台', '可愛Q版', 'floor', 240, 3, [2.18, 0.84]),
  f('q_photo_gacha', '潛水艇親子拍貼機', '可愛Q版', 'floor', 280, 3, [1.4, 0.86]),
  f('q_cafe_bar', '童話甜點咖啡吧', '可愛Q版', 'floor', 380, 4, [2.48, 1.02]),
  f('q_cafe_seating', '貝殼軟墊雙人咖啡座', '可愛Q版', 'floor', 200, 2, [1.62, 0.83]),
  f('q_stroller_hub', '海豚親子推車站', '可愛Q版', 'floor', 220, 2, [2.08, 0.92]),
  f('q_stamp_coin', '海洋集章蓋章台', '可愛Q版', 'floor', 200, 3, [1.18, 0.66]),
  f('q_service_desk', '海洋解說服務台', '可愛Q版', 'floor', 260, 3, [2.26, 0.88]),
  f('q_food_cart', '爆米花棉花糖餐車', '可愛Q版', 'floor', 320, 4, [1.96, 1.15]),
  f('q_dive_booth', '海龜認養互動亭', '可愛Q版', 'floor', 300, 3, [2.06, 0.96]),
  f('q_wash_station', '貝殼洗手小站', '可愛Q版', 'floor', 160, 2, [1.12, 1]),
  f('q_ticket_booth', '童話帳篷售票亭', '可愛Q版', 'floor', 450, 4, [2.72, 2.18]),
]

/** The cute Q-style models (made by tools/asset-workshop) keep an ink outline in the hall and bounce like jelly. */
export function isCuteModel(file: string): boolean {
  return file.startsWith('q_')
}

const BY_ID = new Map(FURNITURE.map((d) => [d.id, d]))

export function furnitureById(id: string): FurnitureDef | undefined {
  return BY_ID.get(id)
}

/** The ocean tunnel, once bought, is a fish room of its own: it shows 4 more fish of one chosen zone. */
export const TUNNEL = { price: 1500, stars: 4, capacity: 4 } as const
