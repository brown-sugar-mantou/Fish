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
- `modules.json` 每款可加 `variant`（工坊款式，如 V4、D8）、`q`（覆寫 qify 的 `Q`，例如 `blueTo` 把工坊的深藍換成別的糖果色、`minDetail`、`sphereSegments`）和 `accents`（`accents.js` 的可愛點綴：星星、愛心、泡泡、貝殼、小魚，貼在頂面或正面）。材質超過 12 種時，最少面的顏色會併進最接近的顏色。
- 標 `"fit": true` 的模組會從最細的細節等級開始試（`Q.fine` 放大圓柱、球、圓角的段數並保留更小的零件），超過面數預算就降一級；還是太重就改成多刪小零件、不降低圓弧。`q.decals` 會保留工坊原本的螢幕、招牌、菜單圖（重畫成糖果色、256 px JPEG）。
- 新模組要賣：在 `modules.json` 加一行，匯出後在 `src/data/furniture.ts` 的「可愛Q版」區加上商品（佔地照 manifest 的 size）。
  `q_` 開頭的模型在展館會加描邊，放下和點擊時有 Q 彈動作（`src/scenes/shop3d/jelly.ts`）。
