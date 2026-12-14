# Q 版資產工坊

把 V2.1「3D 水族館全量資產工坊」（`original/v2_1_3d_b62.html`，62 款模組）轉成遊戲用的可愛 Q 版 GLB。

```
npm run assets:q                 # 匯出 modules.json 裡的全部模組
npm run assets:q -- q_shipwreck  # 只匯出指定的 id（或工坊編號，如 12_scenery_shipwreck）
CHROMIUM_PATH=/opt/pw-browsers/chromium npm run assets:q   # Playwright 找不到瀏覽器時指定一個
```

- 原始工坊用 three.js r128，由 dev 依賴 `three-r128` 提供，不會進到遊戲打包。
- `qify.js` 做 Q 版化：方盒與倒角盒改大圓角、刪掉 3.5 cm 以下的細節、高度壓成 0.82 倍、顏色改糖果色並盡量對齊
  `src/data/palette.ts` 的共用色、拿掉內建燈光與預覽魚、同材質網格合併、原點移到底面中心。參數在檔案開頭的 `Q`。
- 輸出到 `public/assets/models/<id>.glb`，尺寸與面數寫進 `docs/manifests/q_workshop_manifest.json`。
- 預算在 `modules.json`：一般 6,000 面、12 材質、250 KB；標 `large` 的大型地標／造景 10,000 面、360 KB。超過就失敗。
- 共用的調整組合寫在 `modules.json` 的 `"presets"`，模組用 `"preset"` 套用（2A 水族缸用 `rich`：保留更小的細節、曲面更細、顏色較深）；超過 12 個材質會把最接近的顏色合併。
- 單一模組的調整寫在 `modules.json` 該行的 `"q"`，會覆蓋 `qify.js` 的 `Q`：例如 `icoDetail` / `tubeSegments`（降面數）、
  `cfg.baseColor`（主色）、`glassColor` / `glassOpacity` / `glassDoubleSide`（玻璃）、`flipSunkGlass`（修正工坊直隧道倒裝在地板下的玻璃）、
  `accents`（可愛點綴：`fish`、`penguin`、`jelly`、`star`、`bubbles`，`at` 是模組外框內的 0..1 位置，另可給 `scale`、`color`、`turn`）。
- 新模組要賣：在 `modules.json` 加一行，匯出後在 `src/data/furniture.ts` 的「可愛Q版」區加上商品（佔地照 manifest 的 size）。
  `q_` 開頭的模型在展館會加描邊，放下和點擊時有 Q 彈動作（`src/scenes/shop3d/jelly.ts`）。
