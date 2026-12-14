import { TUNNEL, furnitureById } from '../../data/furniture'
import type { Zone } from '../../data/types'
import { ZONE_LABELS } from '../tank2d/layout'
import { clampTo, type Point2, type Rect } from './layout'
import { BACKYARD, GROUND_FILES, MARKET_AREA, PLAZA_CELLS, SEA, WEST_WALL } from './plaza'

/** One grid cell of the hall, in metres. */
export const CELL = 6

/**
 * Where the keeper may walk (world metres). Batch M doubled the map by adding 12 m of land west of the building
 * (x -21..-9) and 12 m south of the plaza (z 21..33); everything that stood before kept its coordinates.
 */
export const HALL_BOUNDS: Rect = { minX: -20.7, maxX: 20.6, minZ: -8.7, maxZ: 32.4 }

/**
 * One 3D model standing in the hall. Models have their origin at the bottom centre and face +z.
 * Add a line to PLACEMENTS to put another model in the hall.
 */
export interface Placement {
  id: string
  /** The file under public/assets/models. */
  file: string
  x: number
  z: number
  y?: number
  /** Turn around the vertical axis, in radians. */
  rotY?: number
  /** Stretch the height only (stairs that must match a platform's height). */
  scaleY?: number
  /** Child nodes to hide (a room's own floor, which the lobby tiles replace). */
  hide?: string[]
  /** For exhibition rooms: which tank (water colour, fish) this room shows. */
  zone?: Zone
  /** A model with water in it but no fish yet (the ocean tunnel): the water takes this zone's colour. */
  waterZone?: Zone
  /** Only shown while the east market is closed ('closed': the fences) or open ('open': the stalls). */
  market?: 'open' | 'closed'
  /** Floor area a solid prop covers before turning, centred at (cx, cz) from the model origin. Omit for things the keeper can walk through. */
  footprint?: { cx?: number; cz?: number; w: number; d: number }
}

/** The shop pavilion sits at the centre-east of the north row; furniture positions are relative to its centre. */
export const SHOP = { x: 6.0, z: -6.5 }
const inShop = (lx: number, lz: number) => ({ x: SHOP.x + lx, z: SHOP.z + lz })

const HIDE_FLOOR = ['floor_slab']
const TILE_COLS = [-6, 0, 6]
const TILE_ROWS = [-6, 0]

export const PLACEMENTS: readonly Placement[] = [
  // the three exhibition rooms along the north wall (deepsea swapped to east end)
  { id: 'hall_coral', file: 'hall_coral.glb', x: -6, z: -6, hide: HIDE_FLOOR, zone: 'coral', footprint: { cz: -2.25, w: 4.4, d: 1.2 } },
  { id: 'hall_forest', file: 'hall_forest.glb', x: 0, z: -6, hide: HIDE_FLOOR, zone: 'freshwater', footprint: { cz: -2.15, w: 4.2, d: 1.35 } },
  { id: 'hall_jellyfish', file: 'hall_jellyfish.glb', x: 11.6, z: -6, hide: HIDE_FLOOR, zone: 'deepsea', footprint: { w: 4.8, d: 4.8 } },
  // lobby floor tiles under the rooms and in front of them
  ...TILE_ROWS.flatMap((z) => TILE_COLS.map((x) => ({ id: `lobby_${x}_${z}`, file: 'kit_floor_lobby.glb', x, z }))),
  // the same tiles east of the lobby, under the shop and the strip in front of it (no lawn path)
  { id: 'lobby_12_-6', file: 'kit_floor_lobby.glb', x: 12, z: -6 },
  { id: 'lobby_12_0', file: 'kit_floor_lobby.glb', x: 12, z: 0 },
  // the building's west wall
  { id: 'wall_w1', file: 'kit_wall_straight.glb', x: -9, z: -6, rotY: Math.PI / 2 },
  { id: 'wall_w3', file: 'kit_wall_straight.glb', x: -9, z: 12, rotY: Math.PI / 2 },
  { id: 'wall_w4', file: 'kit_wall_straight.glb', x: -9, z: 18, rotY: Math.PI / 2 },
  { id: 'corner_nw', file: 'kit_wall_corner.glb', x: -9, z: -9 },
  { id: 'corner_sw2', file: 'kit_wall_corner.glb', x: -9, z: 21 },
  // the low wall along the lobby front: one wing east of the gate (west of the gate the ocean tunnel stands, with a walkway between it and the gate pillar)
  ...[6].map((x) => ({ id: `low_wall_${x}`, file: 'kit_wall_low_6m.glb', x, z: 3, footprint: { w: 6, d: 0.38 } })),
  // the main gate between the wings, the ticket booth and the welcome steps in front of it
  { id: 'gate_main', file: 'gate_aquarium_main.glb', x: 0, z: 3 },
  { id: 'gate_booth', file: 'gate_ticket_booth.glb', x: 5.4, z: 4.7, footprint: { w: 2.0, d: 1.4 } },
  { id: 'steps_welcome', file: 'plaza_steps_wide_6m.glb', x: 0, z: 4.5 },
  // the ocean tunnel fills the west edge from z=-3 to 9 (its back wall outer face at x = -9; the front is 3.17 + 0.98 m deep)
  { id: 'hall_tunnel', file: 'hall_ocean_tunnel.glb', x: -5.83, z: 3, rotY: Math.PI / 2, waterZone: 'coral', footprint: { cz: -1.225, w: 12, d: 3.89 } },
  // the plaza: the whale fountain on the compass, four benches facing it, lamps and planters
  { id: 'fountain_whale', file: 'prop_whale_fountain.glb', x: 0, z: 12, footprint: { w: 1.8, d: 1.8 } },
  { id: 'plaza_bench_n', file: 'prop_bench.glb', x: 0, z: 8.9, footprint: { w: 1.4, d: 0.48 } },
  { id: 'plaza_bench_s', file: 'prop_bench.glb', x: 0, z: 15.1, rotY: Math.PI, footprint: { w: 1.4, d: 0.48 } },
  { id: 'plaza_bench_w', file: 'prop_bench.glb', x: -3.4, z: 12, rotY: Math.PI / 2, footprint: { w: 1.4, d: 0.48 } },
  { id: 'plaza_bench_e', file: 'prop_bench.glb', x: 3.4, z: 12, rotY: -Math.PI / 2, footprint: { w: 1.4, d: 0.48 } },
  { id: 'plaza_lamp_nw', file: 'prop_lamp_post.glb', x: -4.6, z: 9.2, footprint: { w: 0.4, d: 0.4 } },
  { id: 'plaza_lamp_ne', file: 'prop_lamp_post.glb', x: 4.6, z: 9.2, footprint: { w: 0.4, d: 0.4 } },
  { id: 'plaza_lamp_sw', file: 'prop_lamp_post.glb', x: -4.6, z: 14.8, footprint: { w: 0.4, d: 0.4 } },
  { id: 'plaza_lamp_se', file: 'prop_lamp_post.glb', x: 4.6, z: 14.8, footprint: { w: 0.4, d: 0.4 } },
  { id: 'plaza_planter_nw', file: 'prop_planter_long.glb', x: -6, z: 10.2, footprint: { w: 2.0, d: 0.55 } },
  { id: 'plaza_planter_ne', file: 'prop_planter_long.glb', x: 6, z: 7.6, footprint: { w: 2.0, d: 0.55 } },
  { id: 'plaza_planter_sw', file: 'prop_planter_long.glb', x: -6, z: 16.4, footprint: { w: 2.0, d: 0.55 } },
  { id: 'plaza_planter_se', file: 'prop_planter_long.glb', x: 6, z: 16.4, footprint: { w: 2.0, d: 0.55 } },
  // the street gap in the south edge: signs, lamps and planters on both sides
  { id: 'street_sign_w', file: 'prop_info_sign.glb', x: -3.8, z: 19, footprint: { w: 0.5, d: 0.34 } },
  { id: 'street_sign_e', file: 'prop_info_sign.glb', x: 3.8, z: 19, footprint: { w: 0.5, d: 0.34 } },
  { id: 'street_lamp_w', file: 'prop_lamp_post.glb', x: -3.4, z: 19.8, footprint: { w: 0.4, d: 0.4 } },
  { id: 'street_lamp_e', file: 'prop_lamp_post.glb', x: 3.4, z: 19.8, footprint: { w: 0.4, d: 0.4 } },
  { id: 'street_planter_w', file: 'prop_planter_long.glb', x: -5.6, z: 19.9, footprint: { w: 2.0, d: 0.55 } },
  { id: 'street_planter_e', file: 'prop_planter_long.glb', x: 5.6, z: 19.9, footprint: { w: 2.0, d: 0.55 } },
  // in front of the tunnel and along the west wall: marine museum exhibits (whale skeleton & interactive science wall)
  { id: 'tunnel_sign', file: 'prop_info_sign.glb', x: -4.2, z: 9.7, footprint: { w: 0.5, d: 0.34 } },
  { id: 'exhibit_whale_skeleton', file: 'exhibit_whale_skeleton.glb', x: -7.4, z: 14.0, rotY: Math.PI / 2, footprint: { w: 3.6, d: 1.5 } },
  { id: 'exhibit_science_wall', file: 'exhibit_science_wall.glb', x: -7.2, z: 17.8, rotY: Math.PI / 2, footprint: { w: 2.3, d: 0.6 } },
  // pictures and lamps on the west wall between the (empty) hanging spots; the inner face is at x = -8.85
  { id: 'frame_fish_a', file: 'deco_frame_fish.glb', x: -8.85, y: 1.7, z: 11, rotY: Math.PI / 2 },
  { id: 'frame_fish_b', file: 'deco_frame_fish.glb', x: -8.85, y: 1.7, z: 15, rotY: Math.PI / 2 },
  { id: 'wall_lamp_1', file: 'deco_wall_lamp.glb', x: -8.85, y: 2.1, z: 13, rotY: Math.PI / 2 },
  { id: 'wall_lamp_2', file: 'deco_wall_lamp.glb', x: -8.85, y: 2.1, z: 17, rotY: Math.PI / 2 },
  { id: 'wall_lamp_3', file: 'deco_wall_lamp.glb', x: -8.85, y: 2.1, z: 19, rotY: Math.PI / 2 },
  // east plaza aquarium exhibits: outdoor sea turtle lagoon & polar penguin ice pool (keeping 1 cozy cafe table & flowers)
  { id: 'exhibit_turtle_pond', file: 'exhibit_turtle_pond.glb', x: 11.8, z: 9.2, footprint: { w: 4.0, d: 3.2 } },
  { id: 'garden_table_b', file: 'prop_cafe_table.glb', x: 13.0, z: 12.2, footprint: { w: 0.9, d: 0.9 } },
  { id: 'garden_chair_b1', file: 'prop_cafe_chair.glb', x: 12.1, z: 12.2, rotY: Math.PI / 2, footprint: { w: 0.44, d: 0.44 } },
  { id: 'garden_chair_b2', file: 'prop_cafe_chair.glb', x: 13.9, z: 12.2, rotY: -Math.PI / 2, footprint: { w: 0.44, d: 0.44 } },
  { id: 'exhibit_penguin_pool', file: 'exhibit_penguin_pool.glb', x: 11.8, z: 15.6, footprint: { w: 3.8, d: 3.0 } },
  { id: 'garden_picnic', file: 'prop_picnic_table.glb', x: 9.8, z: 17.8, footprint: { w: 1.8, d: 1.4 } },
  { id: 'garden_tree_a', file: 'prop_tree_round.glb', x: 14.3, z: 6.8, footprint: { w: 0.5, d: 0.5 } },
  { id: 'garden_tree_b', file: 'prop_tree_round.glb', x: 9.4, z: 12.6, footprint: { w: 0.5, d: 0.5 } },
  { id: 'garden_flowers_a', file: 'prop_flower_bed.glb', x: 12, z: 6.6, footprint: { w: 2.4, d: 1.2 } },
  { id: 'garden_flowers_b', file: 'prop_flower_bed.glb', x: 12, z: 19.4, footprint: { w: 2.4, d: 1.2 } },
  { id: 'garden_bin', file: 'prop_trash_bin.glb', x: 9.4, z: 15.0, footprint: { w: 0.46, d: 0.46 } },
  // the east market stays fenced off until it is bought
  { id: 'fence_market_-2', file: 'prop_fence_2m.glb', x: 14.9, z: -2, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_0', file: 'prop_fence_2m.glb', x: 14.9, z: 0, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_2', file: 'prop_fence_2m.glb', x: 14.9, z: 2, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_4', file: 'prop_fence_2m.glb', x: 14.9, z: 4, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_6', file: 'prop_fence_2m.glb', x: 14.9, z: 6, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_8', file: 'prop_fence_2m.glb', x: 14.9, z: 8, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_10', file: 'prop_fence_2m.glb', x: 14.9, z: 10, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_12', file: 'prop_fence_2m.glb', x: 14.9, z: 12, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_14', file: 'prop_fence_2m.glb', x: 14.9, z: 14, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_16', file: 'prop_fence_2m.glb', x: 14.9, z: 16, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_18', file: 'prop_fence_2m.glb', x: 14.9, z: 18, rotY: Math.PI / 2, market: 'closed' },
  { id: 'fence_market_20', file: 'prop_fence_2m.glb', x: 14.9, z: 20, rotY: Math.PI / 2, market: 'closed' },
  // (the promenade south of the market is open land, so the closed market is fenced on its south side too)
  { id: 'fence_market_s16', file: 'prop_fence_2m.glb', x: 16, z: 21.1, market: 'closed' },
  { id: 'fence_market_s18', file: 'prop_fence_2m.glb', x: 18, z: 21.1, market: 'closed' },
  { id: 'crates_market_a', file: 'shop_crates.glb', x: 16.2, z: 0.6, market: 'closed' },
  { id: 'crates_market_b', file: 'shop_crates.glb', x: 17.4, z: 5.4, rotY: 0.5, market: 'closed' },
  { id: 'crates_market_c', file: 'shop_crates.glb', x: 16.4, z: 11.2, market: 'closed' },
  { id: 'crates_market_d', file: 'shop_crates.glb', x: 17.6, z: 17, rotY: -0.4, market: 'closed' },
  // the east market, on the promenade (x 15..19): three stalls facing the plaza, a shelf, a signboard, baskets and balloons, benches by the sea, an anchor and lamps
  { id: 'market_stall_fish', file: 'stall_fish_market.glb', x: 16.4, z: 5, rotY: -Math.PI / 2, market: 'open', footprint: { w: 2.4, d: 1.52 } },
  { id: 'market_stall_souvenir', file: 'stall_souvenir.glb', x: 16.4, z: 8.5, rotY: -Math.PI / 2, market: 'open', footprint: { w: 2.4, d: 1.52 } },
  { id: 'market_stall_drinks', file: 'stall_drinks.glb', x: 16.4, z: 16, rotY: -Math.PI / 2, market: 'open', footprint: { w: 2.06, d: 1.31 } },
  { id: 'market_signboard', file: 'prop_market_signboard.glb', x: 17.5, z: 7, rotY: -Math.PI / 2, market: 'open', footprint: { w: 0.89, d: 0.47 } },
  { id: 'market_baskets', file: 'prop_fish_baskets.glb', x: 17.6, z: 11.4, rotY: -Math.PI / 2, market: 'open', footprint: { w: 0.94, d: 0.67 } },
  { id: 'market_balloons', file: 'prop_balloon_bunch.glb', x: 18.5, z: 6, market: 'open', footprint: { w: 0.53, d: 0.45 } },
  { id: 'market_shelf', file: 'shop_shelf.glb', x: 15.8, z: 13, rotY: Math.PI / 2, market: 'open', footprint: { w: 1.27, d: 0.48 } },
  { id: 'market_bench_a', file: 'prop_bench.glb', x: 18.3, z: 4.5, rotY: Math.PI / 2, market: 'open', footprint: { w: 1.4, d: 0.48 } },
  { id: 'market_bench_b', file: 'prop_bench.glb', x: 18.3, z: 14.5, rotY: Math.PI / 2, market: 'open', footprint: { w: 1.4, d: 0.48 } },
  { id: 'market_anchor', file: 'prop_anchor_big.glb', x: 18.4, z: 9, rotY: Math.PI / 2, market: 'open', footprint: { w: 0.94, d: 0.5 } },
  { id: 'market_lamp_a', file: 'prop_lamp_post.glb', x: 17.2, z: 2.6, market: 'open', footprint: { w: 0.4, d: 0.4 } },
  { id: 'market_lamp_b', file: 'prop_lamp_post.glb', x: 17.2, z: 19.0, market: 'open', footprint: { w: 0.4, d: 0.4 } },
  { id: 'market_crates', file: 'shop_crates.glb', x: 16.0, z: 18.6, market: 'open', footprint: { w: 0.89, d: 0.44 } },
  // the plaza south of the lobby, and the coast column
  ...PLAZA_CELLS.map((c) => ({ id: `plaza_${c.ground}_${c.x}_${c.z}`, file: GROUND_FILES[c.ground], x: c.x, z: c.z, rotY: c.rotY || undefined })),
  // the edge of the (enlarged) map: a low railing all round the new land, with a 6 m gap in the south edge for the street
  ...[-20, -18, -16, -14, -12, -10, -8, -6, -4, 4, 6, 8, 10, 12, 14, 16, 18].map((x) => ({ id: `rail_south_${x}`, file: 'kit_railing_straight.glb', x, z: 32.55 })),
  ...Array.from({ length: 21 }, (_, i) => -8 + 2 * i).map((z) => ({ id: `rail_west_${z}`, file: 'kit_railing_straight.glb', x: -20.55, z, rotY: Math.PI / 2 })),
  ...[-20, -18, -16, -14, -12, -10].map((x) => ({ id: `rail_north_${x}`, file: 'kit_railing_straight.glb', x, z: -8.85 })),
  // M: the west garden (beyond the building's west wall): trees on the lawn, benches facing the walk, lamps along it
  { id: 'west_tree_a', file: 'prop_tree_round.glb', x: -18.6, z: -5, footprint: { w: 0.5, d: 0.5 } },
  { id: 'west_tree_b', file: 'prop_tree_round.glb', x: -18.6, z: 9, footprint: { w: 0.5, d: 0.5 } },
  { id: 'west_tree_c', file: 'prop_tree_round.glb', x: -18.6, z: 19, footprint: { w: 0.5, d: 0.5 } },
  { id: 'west_flowers_a', file: 'prop_flower_bed.glb', x: -18.6, z: 1, rotY: Math.PI / 2, footprint: { w: 2.4, d: 1.2 } },
  { id: 'west_flowers_b', file: 'prop_flower_bed.glb', x: -18.6, z: 14, rotY: Math.PI / 2, footprint: { w: 2.4, d: 1.2 } },
  { id: 'west_bench_a', file: 'prop_bench.glb', x: -16.6, z: 4, rotY: Math.PI / 2, footprint: { w: 1.4, d: 0.48 } },
  { id: 'west_bench_b', file: 'prop_bench.glb', x: -16.6, z: 16.5, rotY: Math.PI / 2, footprint: { w: 1.4, d: 0.48 } },
  { id: 'west_lamp_a', file: 'prop_lamp_post.glb', x: -14.8, z: -3, footprint: { w: 0.4, d: 0.4 } },
  { id: 'west_lamp_b', file: 'prop_lamp_post.glb', x: -14.8, z: 9, footprint: { w: 0.4, d: 0.4 } },
  { id: 'west_lamp_c', file: 'prop_lamp_post.glb', x: -14.8, z: 21, footprint: { w: 0.4, d: 0.4 } },
  // M: the south square round the street: benches facing the compass, lamps, planters and trees in the corners
  { id: 'south_bench_w', file: 'prop_bench.glb', x: -3.4, z: 24, rotY: Math.PI / 2, footprint: { w: 1.4, d: 0.48 } },
  { id: 'south_bench_e', file: 'prop_bench.glb', x: 3.4, z: 24, rotY: -Math.PI / 2, footprint: { w: 1.4, d: 0.48 } },
  { id: 'south_lamp_w', file: 'prop_lamp_post.glb', x: -4.6, z: 27.4, footprint: { w: 0.4, d: 0.4 } },
  { id: 'south_lamp_e', file: 'prop_lamp_post.glb', x: 4.6, z: 27.4, footprint: { w: 0.4, d: 0.4 } },
  { id: 'south_planter_w', file: 'prop_planter_long.glb', x: -5.6, z: 31.9, footprint: { w: 2.0, d: 0.55 } },
  { id: 'south_planter_e', file: 'prop_planter_long.glb', x: 5.6, z: 31.9, footprint: { w: 2.0, d: 0.55 } },
  { id: 'south_tree_a', file: 'prop_tree_round.glb', x: -13, z: 29.5, footprint: { w: 0.5, d: 0.5 } },
  { id: 'south_tree_b', file: 'prop_tree_round.glb', x: -18, z: 25, footprint: { w: 0.5, d: 0.5 } },
  { id: 'south_tree_c', file: 'prop_tree_round.glb', x: 12.5, z: 29.5, footprint: { w: 0.5, d: 0.5 } },
  { id: 'south_flowers_w', file: 'prop_flower_bed.glb', x: -10, z: 30.6, footprint: { w: 2.4, d: 1.2 } },
  { id: 'south_flowers_e', file: 'prop_flower_bed.glb', x: 9, z: 30.6, footprint: { w: 2.4, d: 1.2 } },
  { id: 'south_bench_sea', file: 'prop_bench.glb', x: 18.3, z: 27, rotY: Math.PI / 2, footprint: { w: 1.4, d: 0.48 } },
  // things to see and sit on in the lobby
  { id: 'stairs_jelly', file: 'kit_stairs.glb', x: 11.6, z: -1.84, scaleY: 0.44 / 1.28 },
  { id: 'bench_a', file: 'prop_bench.glb', x: -3.8, z: -0.6, rotY: Math.PI, footprint: { w: 1.4, d: 0.48 } },
  { id: 'bench_b', file: 'prop_bench.glb', x: -1.6, z: -0.6, rotY: Math.PI, footprint: { w: 1.4, d: 0.48 } },
  { id: 'sign_coral', file: 'prop_info_sign.glb', x: -6, z: -3.5, footprint: { w: 0.5, d: 0.34 } },
  { id: 'sign_forest', file: 'prop_info_sign.glb', x: 0, z: -3.5, footprint: { w: 0.5, d: 0.34 } },
  { id: 'fern_w1', file: 'prop_fern_tall.glb', x: -3.9, z: 8.6, footprint: { w: 0.6, d: 0.6 } },
  { id: 'fern_w2', file: 'prop_fern_tall.glb', x: -3.9, z: -2.4, footprint: { w: 0.6, d: 0.6 } },
  // clean deepsea forecourt: open walkway in front of stairs, symmetrical jellyfish lamps, giant pearl shell bench, planters, signboard & plushie rack
  { id: 'deepsea_planter_l', file: 'boutique_planter.glb', x: 9.6, z: 2.1, footprint: { w: 0.65, d: 0.65 } },
  { id: 'deepsea_planter_r', file: 'boutique_planter.glb', x: 13.6, z: 2.1, footprint: { w: 0.65, d: 0.65 } },
  { id: 'deepsea_shell_bench', file: 'deepsea_shell_bench.glb', x: 11.6, z: 2.0, rotY: Math.PI, footprint: { w: 1.65, d: 1.05 } },
  { id: 'deepsea_jelly_lamp_l', file: 'deepsea_jelly_lamp.glb', x: 10.1, z: -1.6, footprint: { w: 0.48, d: 0.48 } },
  { id: 'deepsea_jelly_lamp_r', file: 'deepsea_jelly_lamp.glb', x: 13.1, z: -1.6, footprint: { w: 0.48, d: 0.48 } },
  { id: 'deepsea_sign_stand', file: 'boutique_sign_stand.glb', x: 9.1, z: -1.9, rotY: 0.25, footprint: { w: 0.55, d: 0.4 } },
  { id: 'deepsea_plush_rack', file: 'boutique_plush_rack.glb', x: 14.0, z: -0.2, rotY: -Math.PI / 2, footprint: { w: 1.8, d: 0.55 } },
  // indoor lobby aquarium exhibits: central starfish touch pool & twin glowing seahorse pillar tanks
  { id: 'exhibit_touch_pool', file: 'exhibit_touch_pool.glb', x: 1.4, z: -1.6, footprint: { w: 2.2, d: 2.2 } },
  { id: 'exhibit_seahorse_l', file: 'exhibit_seahorse_tank.glb', x: -2.5, z: -1.5, footprint: { w: 1.05, d: 1.05 } },
  { id: 'exhibit_seahorse_r', file: 'exhibit_seahorse_tank.glb', x: 5.8, z: 0.6, footprint: { w: 1.05, d: 1.05 } },
  { id: 'fern_n1', file: 'prop_fern_tall.glb', x: -3, z: -3.5, footprint: { w: 0.6, d: 0.6 } },
  { id: 'fern_n2', file: 'prop_fern_tall.glb', x: 3.2, z: -3.5, footprint: { w: 0.6, d: 0.6 } },
  // E1/E2: the lobby gets a centrepiece, planters, a snack cart and a lounge corner
  { id: 'rug_lobby', file: 'prop_rug_round.glb', x: 1.6, z: 0.9 },
  { id: 'fountain_lobby', file: 'prop_fountain_small.glb', x: 1.6, z: 0.9, footprint: { w: 1.2, d: 1.2 } },
  { id: 'planter_a', file: 'prop_planter_long.glb', x: -3.6, z: 2.4, footprint: { w: 2.0, d: 0.55 } },
  { id: 'planter_b', file: 'prop_planter_long.glb', x: 5.2, z: 2.4, footprint: { w: 2.0, d: 0.55 } },
  { id: 'snack_cart', file: 'prop_snack_cart.glb', x: 7.9, z: 1.1, footprint: { w: 1.4, d: 0.8 } },
  { id: 'sofa_lounge', file: 'prop_sofa_two.glb', x: -3.7, z: 6.5, rotY: -Math.PI / 2, footprint: { w: 1.6, d: 0.77 } },
  { id: 'side_table_lounge', file: 'prop_side_table.glb', x: -3.7, z: 7.9, footprint: { w: 0.5, d: 0.5 } },
  { id: 'floor_lamp_lounge', file: 'prop_floor_lamp.glb', x: -3.7, z: 5.2, footprint: { w: 0.4, d: 0.4 } },
  { id: 'floor_lamp_east', file: 'prop_floor_lamp.glb', x: 8.5, z: -0.6, footprint: { w: 0.4, d: 0.4 } },
  { id: 'bin_lobby', file: 'prop_trash_bin.glb', x: -2.6, z: -0.6, footprint: { w: 0.46, d: 0.46 } },
  { id: 'bin_annex', file: 'prop_trash_bin.glb', x: 10.5, z: 1.9, footprint: { w: 0.46, d: 0.46 } },
  { id: 'signpost', file: 'prop_signpost_arrows.glb', x: 3.9, z: 1.5, footprint: { w: 0.7, d: 0.28 } },
  // F5: a theme beside each room
  { id: 'reef_rocks', file: 'prop_reef_rocks_dry.glb', x: -8.0, z: -3.7, footprint: { w: 1.4, d: 1.0 } },
  { id: 'treasure_chest', file: 'prop_treasure_chest.glb', x: -4.2, z: -3.7, footprint: { w: 0.78, d: 0.55 } },
  { id: 'driftwood', file: 'prop_driftwood_log.glb', x: -1.8, z: -3.7, footprint: { w: 1.56, d: 0.44 } },
  { id: 'feed_bucket', file: 'prop_feed_bucket.glb', x: 1.2, z: -3.6, footprint: { w: 0.47, d: 0.45 } },
  { id: 'net_stand', file: 'prop_net_stand.glb', x: 2.0, z: -3.6, footprint: { w: 0.7, d: 0.5 } },
  { id: 'step_stool', file: 'prop_step_stool.glb', x: 9.8, z: -3.0, footprint: { w: 0.6, d: 0.44 } },
  { id: 'crystals', file: 'prop_glow_crystals.glb', x: 13.6, z: -2.5, footprint: { w: 0.94, d: 0.88 } },
  { id: 'annex_lamp', file: 'prop_lamp_post.glb', x: 14.4, z: -1.6, footprint: { w: 0.4, d: 0.4 } },
  // the European Glass Conservatory Boutique interior (10 dedicated boutique_*.glb modules)
  { id: 'boutique_counter', file: 'boutique_counter.glb', ...inShop(0, 0.1), footprint: { w: 2.2, d: 1.04 } },
  { id: 'boutique_register', file: 'boutique_register.glb', ...inShop(0, 0.1), y: 0.901 },
  { id: 'boutique_tank_pillar_l', file: 'boutique_tank_pillar.glb', ...inShop(-0.82, 0.1), y: 0.901 },
  { id: 'boutique_tank_pillar_r', file: 'boutique_tank_pillar.glb', ...inShop(0.82, 0.1), y: 0.901 },
  { id: 'boutique_plush_rack', file: 'boutique_plush_rack.glb', ...inShop(-2.05, -0.2), rotY: Math.PI / 2, footprint: { w: 1.8, d: 0.55 } },
  { id: 'boutique_giant_whale', file: 'boutique_giant_whale.glb', ...inShop(-1.65, 1.35), rotY: 0.35, footprint: { w: 1.1, d: 0.9 } },
  { id: 'boutique_plush_basket', file: 'boutique_plush_basket.glb', ...inShop(1.65, 1.25), footprint: { w: 0.7, d: 0.7 } },
  { id: 'boutique_merch_shelf', file: 'boutique_merch_shelf.glb', ...inShop(0.65, -1.65), footprint: { w: 2.4, d: 0.5 } },
  { id: 'boutique_aquascape_table', file: 'boutique_aquascape_table.glb', ...inShop(-1.25, -1.55), footprint: { w: 1.1, d: 0.65 } },
  { id: 'boutique_planter_l', file: 'boutique_planter.glb', ...inShop(-2.55, 2.25), footprint: { w: 0.65, d: 0.65 } },
  { id: 'boutique_planter_r', file: 'boutique_planter.glb', ...inShop(2.55, 2.25), footprint: { w: 0.65, d: 0.65 } },
  { id: 'boutique_sign_stand', file: 'boutique_sign_stand.glb', ...inShop(-2.95, 1.1), rotY: 0.25, footprint: { w: 0.55, d: 0.4 } },
]

/** Solid things that have no model of their own: the shop room's tall west wall and the sea. */
const EXTRA_OBSTACLES: readonly Rect[] = [
  { minX: SHOP.x - 2.7, maxX: SHOP.x - 2.4, minZ: SHOP.z - 2.1, maxZ: SHOP.z + 2.1 },
  SEA,
  WEST_WALL,
  // the gate's pillars (the opening between them is 3.1 m wide) and the planters at the ends of the steps
  { minX: 1.57, maxX: 3.02, minZ: 2.53, maxZ: 3.47 },
  { minX: -3.02, maxX: -1.57, minZ: 2.53, maxZ: 3.47 },
  { minX: 2.02, maxX: 3.01, minZ: 3.59, maxZ: 5.41 },
  { minX: -3.01, maxX: -2.02, minZ: 3.59, maxZ: 5.41 },
]

/** Every distinct model file the hall needs. */
export const WORLD_FILES: string[] = [...new Set(PLACEMENTS.map((p) => p.file))]

/** True when a default placement is an editable furniture piece (movable, 360° rotatable, stowable into inventory). */
export function isEditablePlacement(p: Placement): boolean {
  if (p.market || p.y !== undefined) return false
  const def = furnitureById(p.file.replace(/\.glb$/, ''))
  return !!def && def.kind !== 'wall'
}

let _editableWorldIds: ReadonlySet<string> | null = null

/** IDs of default placements that are migrated into `save.furniture` on load. */
export function editableWorldIds(): ReadonlySet<string> {
  if (!_editableWorldIds) {
    _editableWorldIds = new Set(PLACEMENTS.filter(isEditablePlacement).map((p) => p.id))
  }
  return _editableWorldIds
}

/**
 * The floor each solid prop covers, for keeping the keeper from walking through it. A new array each time (the
 * path finder caches its grid by the array's identity). While the east market is closed all of it is blocked;
 * once open only the backyard behind the shop stays blocked, and the stalls count.
 */
export function obstacleRects(marketOpen: boolean = false, excludeEditable: boolean = false): Rect[] {
  const rects: Rect[] = [...EXTRA_OBSTACLES, marketOpen ? BACKYARD : MARKET_AREA]
  const skip = excludeEditable ? editableWorldIds() : null
  for (const p of PLACEMENTS) {
    const f = p.footprint
    if (!f) continue
    if (skip && skip.has(p.id)) continue
    if (p.market === (marketOpen ? 'closed' : 'open')) continue
    const rot = p.rotY ?? 0
    const cos = Math.cos(rot)
    const sin = Math.sin(rot)
    const cx = f.cx ?? 0
    const cz = f.cz ?? 0
    const x = p.x + cx * cos + cz * sin
    const z = p.z - cx * sin + cz * cos
    const turned = Math.abs(sin) > 0.5
    const hw = (turned ? f.d : f.w) / 2
    const hd = (turned ? f.w : f.d) / 2
    rects.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd })
  }
  return rects
}

export type HotspotAction = { kind: 'shop' } | { kind: 'tank'; zone: Zone } | { kind: 'say'; text: string } | { kind: 'tunnel' }

/** What the tunnel sign says: how to open it, or which fish swim there now. */
export function tunnelNote(tunnel: Zone | null): string {
  if (!tunnel) return `海底隧道還沒開放：口碑 ★${TUNNEL.stars} 並付 ${TUNNEL.price} 金幣（商店「擴建」分頁）就能開張，可多展出 ${TUNNEL.capacity} 條魚。`
  return `海底隧道裡游著${ZONE_LABELS[tunnel]}的魚（多展出 ${TUNNEL.capacity} 條）。`
}

/** Something in the hall the player can tap. Add an entry here (and handle its action) to add an interaction. */
export interface Hotspot {
  id: string
  label: string
  action: HotspotAction
  /** Where the keeper walks to before the action happens. */
  stand: Point2
  /** The invisible box that catches taps (centre and size, world metres). */
  hit: { x: number; y: number; z: number; w: number; h: number; d: number }
  /** Where the floating name tag hangs. */
  labelAt: { x: number; y: number; z: number }
}

export const HOTSPOTS: readonly Hotspot[] = [
  {
    id: 'counter',
    label: '進貨商店',
    action: { kind: 'shop' },
    stand: { x: SHOP.x, z: SHOP.z + 1.4 },
    hit: { x: SHOP.x, y: 0.7, z: SHOP.z + 0.1, w: 2.2, h: 1.4, d: 1.1 },
    labelAt: { x: SHOP.x, y: 2.0, z: SHOP.z + 0.1 },
  },
  {
    id: 'tunnel',
    label: '海底隧道',
    action: { kind: 'tunnel' },
    stand: { x: -4.2, z: 3 },
    hit: { x: -7.0, y: 1.3, z: 3, w: 3.8, h: 2.6, d: 11 },
    labelAt: { x: -7.0, y: 3.4, z: 3 },
  },
  {
    id: 'tank_coral',
    label: ZONE_LABELS.coral,
    action: { kind: 'tank', zone: 'coral' },
    stand: { x: -6, z: -6.8 },
    hit: { x: -6, y: 1.1, z: -8.25, w: 4.5, h: 2.2, d: 1.4 },
    labelAt: { x: -6, y: 2.7, z: -8.2 },
  },
  {
    id: 'tank_freshwater',
    label: ZONE_LABELS.freshwater,
    action: { kind: 'tank', zone: 'freshwater' },
    stand: { x: 0, z: -6.7 },
    hit: { x: 0, y: 1.1, z: -8.15, w: 4.3, h: 2.2, d: 1.5 },
    labelAt: { x: 0, y: 2.9, z: -8.2 },
  },
  {
    id: 'tank_deepsea',
    label: ZONE_LABELS.deepsea,
    action: { kind: 'tank', zone: 'deepsea' },
    stand: { x: 11.6, z: -3.2 },
    hit: { x: 11.6, y: 0.9, z: -6.5, w: 3.8, h: 1.8, d: 2.8 },
    labelAt: { x: 11.6, y: 2.4, z: -6.5 },
  },
]

export function hotspotById(id: string): Hotspot | undefined {
  return HOTSPOTS.find((h) => h.id === id)
}

/** Where the keeper first appears: in the lobby, facing the glass conservatory shop. */
export const START: Point2 = { x: 6.0, z: -1.5 }

/** The camera looks from this direction (towards the target), always. Only its target and distance change. */
export const CAM_DIR = { x: 0.55, y: 0.8, z: 1 }
export const CAM_FOV = 35
/** The farthest the camera pulls back: from here the view still fits on the ground laid around the hall (`SKIRT_MARGIN`). */
export const CAM_LIMITS = { minDist: 6, maxDist: 22, initialDist: 10 }
/** Ground is laid this many metres beyond the hall on every side, so the view never shows the page behind the canvas. */
export const SKIRT_MARGIN = 40
/** The camera opens on the keeper. */
export const INITIAL_TARGET: Point2 = START

/** Keep the point the camera looks at inside the hall. */
export function clampTarget(p: Point2): Point2 {
  return clampTo(HALL_BOUNDS, p)
}

/**
 * The patch of ground the whole screen shows, relative to the camera target: the four screen corners are cast onto the
 * floor. Looking down at 35 degrees it reaches far ahead (towards -x, -z) and little behind.
 */
export function viewFootprint(dist: number, aspect: number): Rect {
  const n = Math.hypot(CAM_DIR.x, CAM_DIR.y, CAM_DIR.z)
  const eye = { x: (CAM_DIR.x / n) * dist, y: (CAM_DIR.y / n) * dist, z: (CAM_DIR.z / n) * dist }
  const look = { x: -eye.x / dist, y: -eye.y / dist, z: -eye.z / dist }
  const rl = Math.hypot(look.z, look.x)
  const right = { x: look.z / rl, y: 0, z: -look.x / rl }
  const up = {
    x: right.y * look.z - right.z * look.y,
    y: right.z * look.x - right.x * look.z,
    z: right.x * look.y - right.y * look.x,
  }
  const th = Math.tan((CAM_FOV * Math.PI) / 360)
  const out: Rect = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const dir = {
      x: look.x + right.x * sx * th * aspect + up.x * sy * th,
      y: look.y + right.y * sx * th * aspect + up.y * sy * th,
      z: look.z + right.z * sx * th * aspect + up.z * sy * th,
    }
    if (dir.y >= 0) continue // above the horizon: no ground there (never happens at these angles)
    const t = -eye.y / dir.y
    const x = eye.x + dir.x * t
    const z = eye.z + dir.z * t
    out.minX = Math.min(out.minX, x)
    out.maxX = Math.max(out.maxX, x)
    out.minZ = Math.min(out.minZ, z)
    out.maxZ = Math.max(out.maxZ, z)
  }
  return out
}

/**
 * The patch of ground the sun's shadows cover: centred on what the camera looks at (snapped to whole metres) and as
 * wide as the view needs (in steps of 2 m), so shadows stay sharp near and do not shimmer when the camera drifts.
 */
export function shadowRegion(target: Point2, camDist: number): { x: number; z: number; half: number } {
  const half = Math.min(30, Math.max(12, 2 * Math.round((camDist * 0.8) / 2)))
  return { x: Math.round(target.x), z: Math.round(target.z), half }
}

export function clampDist(d: number): number {
  return Math.min(CAM_LIMITS.maxDist, Math.max(CAM_LIMITS.minDist, d))
}

/** One press of + (`dir` 1, closer) or - (`dir` -1, farther). */
export function zoomStep(dist: number, dir: 1 | -1): number {
  return clampDist(dir === 1 ? dist * 0.85 : dist / 0.85)
}

/**
 * How far the camera target moves (world metres) when the map is dragged by (dxPx, dyPx).
 * Dragging right moves the target left; dragging down moves it away from the camera (the ground
 * covers more distance per pixel vertically because we look down at it).
 */
export function panDelta(dxPx: number, dyPx: number, viewHeightPx: number, dist: number, fovDeg: number): Point2 {
  const mpp = (2 * dist * Math.tan((fovDeg * Math.PI) / 360)) / viewHeightPx
  const n = Math.hypot(CAM_DIR.x, CAM_DIR.z)
  const vx = -CAM_DIR.x / n // the way the camera looks, along the ground
  const vz = -CAM_DIR.z / n
  const rx = -vz // to the camera's right
  const rz = vx
  const elevation = Math.atan2(CAM_DIR.y, n)
  const forward = (dyPx * mpp) / Math.sin(elevation)
  return {
    x: -rx * dxPx * mpp + vx * forward + 0,
    z: -rz * dxPx * mpp + vz * forward + 0,
  }
}

/** The camera target eases towards `goal` (the keeper): about two thirds of the way in 260 ms, whatever the frame rate. */
export function followStep(current: Point2, goal: Point2, dtMs: number): Point2 {
  if (!(dtMs > 0)) return current
  const k = 1 - Math.exp(-dtMs / 260)
  return { x: current.x + (goal.x - current.x) * k, z: current.z + (goal.z - current.z) * k }
}

type KeyDir = { x: -1 | 0 | 1; y: -1 | 0 | 1 }

/** A unit step on the ground for keys held: `dir.y = -1` is screen-up (along the way the camera looks), `dir.x = 1` screen-right. */
function groundDir(dir: KeyDir): Point2 {
  const norm = Math.hypot(dir.x, dir.y)
  if (norm === 0) return { x: 0, z: 0 }
  const n = Math.hypot(CAM_DIR.x, CAM_DIR.z)
  const look = { x: -CAM_DIR.x / n, z: -CAM_DIR.z / n }
  const right = { x: -look.z, z: look.x }
  const fwd = -dir.y / norm
  const side = dir.x / norm
  return { x: look.x * fwd + right.x * side, z: look.z * fwd + right.z * side }
}

/** How far the camera target moves while keys are held for `dtMs`: 0.9 of the camera distance per second, never faster on a diagonal. */
export function keyPanDelta(dir: KeyDir, dist: number, dtMs: number): Point2 {
  const d = groundDir(dir)
  const step = (0.9 * dist * dtMs) / 1000
  return { x: d.x * step, z: d.z * step }
}

/** How far the keeper walks while keys are held for `dtMs` at `speed` metres per second (the same directions as the camera keys). */
export function keyWalkDelta(dir: KeyDir, speed: number, dtMs: number): Point2 {
  const d = groundDir(dir)
  const step = (speed * dtMs) / 1000
  return { x: d.x * step, z: d.z * step }
}

/** The thing to interact with from here: the nearest hotspot whose standing spot is within `maxDist` metres, or null. */
export function nearestHotspot(pos: Point2, maxDist: number): Hotspot | null {
  let best: Hotspot | null = null
  let bestD = maxDist
  for (const h of HOTSPOTS) {
    const d = Math.hypot(h.stand.x - pos.x, h.stand.z - pos.z)
    if (d <= bestD) {
      best = h
      bestD = d
    }
  }
  return best
}

/** Name tags grow a little as the camera pulls back (up to 1.6x), so they stay readable. */
export function labelScale(dist: number): number {
  return Math.min(1.6, Math.max(1, dist / 11.5))
}
