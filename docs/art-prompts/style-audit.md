# 風格離群清單（自動產生）

執行 `npm run audit:style` 重新產生。檢查 177 個模型，**60 個**用了不在共用色票（`src/data/palette.ts`）的材質名。
材質名不在色票不一定代表顏色不搭，但這些是最可能「像另一套」的模型；要重做時看 `docs/art-prompts/style-guide.md`。

| 模型 | 色票外的材質 | 用在哪 |
|---|---|---|
| `booth_interior_backdrop.glb` | `btq_navy`、`btq_screen`、`ds_lavender`、`btq_cream`、`ds_aqua`、`btq_coral`、`btq_peach`、`btq_yellow`、`btq_leaf`、`ds_ice_blue`、`ds_ice_white` | 家具商店 |
| `booth_photo_props.glb` | `btq_coral`、`btq_yellow`、`btq_cream`、`btq_screen` | 家具商店 |
| `boutique_aquascape_table.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_honey_light`、`btq_sand`、`btq_leaf`、`btq_leaf_dark`、`btq_honey_dark`、`btq_coral`、`btq_mint`、`btq_glass` | 展館擺設、家具商店 |
| `boutique_counter.glb` | `btq_navy`、`btq_cream`、`btq_cream_shade`、`btq_honey`、`btq_honey_light`、`btq_mint`、`btq_coral`、`btq_navy_dark` | 展館擺設 |
| `boutique_giant_whale.glb` | `btq_sky`、`btq_cream`、`btq_navy_dark`、`btq_coral`、`btq_yellow` | 展館擺設、家具商店 |
| `boutique_merch_shelf.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_cream_shade`、`btq_mint`、`btq_sand`、`btq_coral`、`btq_sky`、`btq_peach`、`btq_screen`、`btq_honey_dark`、`btq_leaf`、`btq_yellow`、`btq_glass` | 展館擺設、家具商店 |
| `boutique_planter.glb` | `btq_cream_shade`、`btq_cream`、`btq_navy`、`btq_mint`、`btq_honey_dark`、`btq_leaf_dark`、`btq_leaf`、`btq_sky`、`btq_lavender` | 展館擺設、家具商店 |
| `boutique_plush_basket.glb` | `btq_honey_dark`、`btq_honey`、`btq_honey_light`、`btq_cream_shade`、`btq_cream`、`btq_mint`、`btq_yellow`、`btq_navy_dark`、`btq_coral`、`btq_peach`、`btq_sky` | 展館擺設、家具商店 |
| `boutique_plush_rack.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_mint`、`btq_sky`、`btq_navy_dark`、`btq_coral`、`btq_peach` | 展館擺設、家具商店 |
| `boutique_register.glb` | `btq_navy`、`btq_cream`、`btq_mint`、`btq_cream_shade`、`btq_coral`、`btq_screen`、`btq_yellow` | 展館擺設 |
| `boutique_sign_stand.glb` | `btq_honey`、`btq_honey_dark`、`btq_mint_light`、`btq_coral`、`btq_cream`、`btq_navy_dark` | 展館擺設、家具商店 |
| `boutique_tank_pillar.glb` | `btq_navy`、`btq_mint`、`btq_cream`、`btq_sand`、`btq_coral`、`btq_peach`、`btq_sky`、`btq_leaf`、`btq_glass`、`btq_screen` | 展館擺設 |
| `coin_medallion_jelly.glb` | `btq_yellow`、`ds_gold_rim`、`ds_gold_hi` | 家具商店 |
| `coin_medallion_penguin.glb` | `btq_yellow`、`ds_gold_rim`、`ds_gold_hi` | 家具商店 |
| `coin_medallion_turtle.glb` | `btq_yellow`、`ds_gold_rim`、`ds_gold_hi` | 家具商店 |
| `coin_medallion_whale.glb` | `btq_yellow`、`ds_gold_rim`、`ds_gold_hi` | 家具商店 |
| `deepsea_jelly_lamp.glb` | `btq_navy`、`ds_aqua`、`btq_cream`、`btq_screen`、`ds_lavender`、`btq_glass` | 展館擺設、家具商店 |
| `deepsea_shell_bench.glb` | `btq_navy`、`btq_cream`、`ds_aqua`、`ds_shell_pink` | 展館擺設、家具商店 |
| `exhibit_penguin_pool.glb` | `btq_navy`、`btq_cream`、`ds_ice_blue`、`ds_ice_white`、`btq_peach`、`btq_navy_dark`、`btq_coral`、`btq_glass` | 展館擺設、家具商店 |
| `exhibit_science_wall.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_mint`、`btq_cream_shade`、`btq_screen`、`btq_navy_dark`、`btq_coral`、`btq_honey_dark`、`btq_yellow`、`btq_peach`、`btq_sky`、`btq_glass` | 展館擺設、家具商店 |
| `exhibit_seahorse_tank.glb` | `btq_navy`、`btq_cream`、`btq_mint`、`btq_sand`、`btq_leaf`、`btq_leaf_dark`、`btq_coral`、`btq_peach`、`btq_yellow`、`btq_navy_dark`、`btq_glass`、`btq_screen` | 展館擺設、家具商店 |
| `exhibit_touch_pool.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_mint`、`btq_sand`、`btq_leaf`、`btq_peach`、`btq_coral`、`btq_sky`、`btq_navy_dark`、`btq_glass` | 展館擺設、家具商店 |
| `exhibit_turtle_pond.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_mint`、`btq_sand`、`ds_shell_grn`、`btq_honey_light`、`ds_turtle`、`btq_navy_dark`、`btq_coral`、`btq_leaf`、`btq_peach`、`btq_sky`、`btq_glass` | 展館擺設、家具商店 |
| `exhibit_whale_skeleton.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_mint_light`、`btq_mint`、`btq_cream_shade` | 展館擺設、家具商店 |
| `facility_coral_gazebo.glb` | `btq_navy`、`btq_honey`、`btq_honey_light`、`btq_cream`、`btq_mint`、`btq_coral` | 家具商店 |
| `facility_dolphin_fountain.glb` | `btq_navy`、`btq_cream`、`btq_mint`、`btq_sky`、`btq_navy_dark`、`btq_glass` | 家具商店 |
| `facility_feed_dispenser.glb` | `btq_navy`、`btq_cream`、`btq_mint`、`btq_coral`、`btq_peach`、`btq_yellow`、`btq_sky`、`btq_glass`、`btq_navy_dark` | 家具商店 |
| `facility_ticket_kiosk.glb` | `btq_navy`、`btq_cream`、`btq_mint`、`btq_screen`、`btq_coral`、`btq_honey`、`btq_sky`、`btq_yellow` | 家具商店 |
| `hall_ocean_tunnel.glb` | `btq_navy`、`btq_honey`、`btq_honey_light`、`btq_screen`、`btq_cream`、`btq_mint`、`btq_glass`、`btq_coral`、`btq_leaf`、`btq_peach`、`btq_sky` | 展館擺設 |
| `plush_baby_seal.glb` | `btq_cream`、`btq_cream_shade`、`btq_navy_dark`、`btq_coral` | 家具商店 |
| `plush_crown_whale.glb` | `btq_sky`、`btq_cream`、`btq_navy_dark`、`btq_coral`、`btq_yellow` | 家具商店 |
| `plush_gold_starfish.glb` | `btq_yellow`、`btq_navy_dark`、`btq_coral` | 家具商店 |
| `plush_pink_jelly.glb` | `btq_coral`、`btq_cream`、`btq_navy_dark` | 家具商店 |
| `plush_polar_penguin.glb` | `btq_peach`、`btq_navy`、`btq_cream`、`btq_navy_dark`、`btq_coral` | 家具商店 |
| `plush_round_puffer.glb` | `btq_peach`、`btq_cream`、`btq_yellow`、`btq_navy_dark`、`btq_coral` | 家具商店 |
| `prop_arcade_coin.glb` | `ds_gold_rim`、`btq_yellow` | 家具商店 |
| `prop_feed_pellets.glb` | `btq_leaf`、`btq_leaf_dark`、`btq_mint`、`ds_shrimp`、`btq_cream`、`btq_coral`、`btq_yellow`、`btq_screen`、`ds_gold_rim` | 家具商店 |
| `prop_gacha_capsule_bot.glb` | `btq_coral`、`btq_cream` | 家具商店 |
| `prop_gacha_capsule_top.glb` | `btq_glass`、`btq_cream` | 家具商店 |
| `prop_glow_crystals.glb` | `pastel_violet` | 展館擺設、家具商店 |
| `prop_medallion_board.glb` | `btq_navy`、`btq_honey`、`ds_velvet`、`btq_honey_dark`、`ds_gold_rim`、`btq_sky`、`btq_coral`、`btq_cream`、`btq_leaf`、`btq_screen` | 家具商店 |
| `prop_mini_fish_3d.glb` | `ds_shrimp`、`btq_cream`、`btq_peach`、`btq_navy_dark`、`btq_coral` | 家具商店 |
| `prop_photo_corkboard.glb` | `btq_honey`、`ds_cork`、`btq_navy`、`btq_mint`、`btq_cream`、`btq_yellow`、`btq_coral`、`btq_sky` | 家具商店 |
| `prop_plush_trophy_shelf.glb` | `btq_navy`、`btq_cream`、`btq_honey`、`btq_mint`、`btq_yellow` | 家具商店 |
| `prop_polaroid_3d.glb` | `btq_cream`、`btq_sky`、`btq_coral`、`btq_mint_light` | 家具商店 |
| `q_reef_tank.glb` | `q_candy_5b99d6`、`q_candy_75b2ef`、`q_candy_75efef`、`q_candy_efef75`、`q_candy_ef7575`、`q_candy_b275ef`、`btq_glass` | 家具商店 |
| `q_shipwreck.glb` | `q_candy_efef75`、`q_candy_5bd699` | 家具商店 |
| `q_vending_machine.glb` | `q_candy_5b99d6`、`q_candy_ef75b2`、`q_candy_efef75`、`btq_glass`、`q_candy_75efef`、`q_candy_84b2e0`、`q_candy_7575ef`、`q_candy_ef7575` | 家具商店 |
| `scene_coral_bridge.glb` | `btq_honey`、`btq_honey_light`、`btq_navy`、`btq_cream`、`btq_mint`、`btq_screen` | 家具商店 |
| `scene_jelly_arch.glb` | `btq_navy`、`btq_mint`、`btq_screen`、`ds_lavender`、`ds_aqua`、`btq_glass` | 家具商店 |
| `scene_tidepool_pond.glb` | `btq_sand`、`btq_cream`、`ds_stone_blu`、`btq_peach`、`btq_coral`、`btq_yellow`、`btq_leaf`、`btq_leaf_dark`、`btq_glass` | 家具商店 |
| `scene_wave_arch.glb` | `btq_navy`、`btq_mint`、`btq_cream`、`ds_aqua`、`btq_coral`、`btq_peach`、`btq_yellow` | 家具商店 |
| `shop_awning.glb` | `wood_frame`、`wood_sign`、`awning_blue`、`awning_white`、`metal_ring` | （沒用到） |
| `shop_counter.glb` | `wood_main`、`wood_slat`、`pink_top`、`pink_trim`、`fish_recess`、`fish_rim` | （沒用到） |
| `shop_crates.glb` | `wood_mid`、`rope` | 展館擺設 |
| `shop_lamp.glb` | `wood_canopy`、`cord_dark`、`brass_cap`、`bulb_glow`、`bulb_core`、`glass_bowl`、`glass_rim` | 家具商店 |
| `shop_plant.glb` | `pot_cream`、`pot_band`、`soil`、`pebble`、`stem`、`leaf_1`、`leaf_2`、`leaf_3` | （沒用到） |
| `shop_room_diorama.glb` | `plank_1`、`plank_2`、`plank_3`、`slab_base`、`slab_edge`、`wall_cream`、`wainscot_wood`、`wainscot_slat`、`trim_wood`、`porthole_frame`、`porthole_rim`、`door_wood`、`door_trim` | （沒用到） |
| `shop_shelf.glb` | `blue_frame`、`blue_dark`、`blue_back`、`wood_shelf`、`wood_trim`、`fish_gold` | 展館擺設、家具商店 |
| `shop_tank_stand.glb` | `mint_main`、`mint_dark`、`mint_door`、`wood_top`、`knob_gold` | 家具商店 |
