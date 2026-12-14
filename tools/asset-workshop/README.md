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
- 新模組要賣：在 `modules.json` 加一行，匯出後在 `src/data/furniture.ts` 的「可愛Q版」區加上商品（佔地照 manifest 的 size）。
  `q_` 開頭的模型在展館會加描邊，放下和點擊時有 Q 彈動作（`src/scenes/shop3d/jelly.ts`）。
- 每個模組在 `modules.json` 可再加：
  - `variant`：選工坊的哪一款造型（預設第一款）。挑最胖、最好認的那款，例如 #11 用 E2 桌珊瑚。
  - `recolor`：換色，例如 `{ "wood": "sand" }`，值是 palette 名稱或 `#rrggbb`。
  - `accents`：1–2 個可愛點綴，`kind` 為 `star`、`heart`、`fish`、`bubbles`、`shell`；`at: [x, z]` 自動落在下面的表面上
    （`lift` 再抬高），或用 `y` 指定高度；另有 `size`、`color`、`turn`（度）、`lay`（平躺，例如海星）。
  - `thinFlat`：葉片很多的模組只留 N 片中的 1 片，壓面數。
- 沒有厚度的葉片、海帶會雙面繪製並命名 `_flat`，展館不幫它們加描邊（否則背面朝鏡頭時會變成深藍色剪影）。
  - `q`：覆寫這個模組的 Q 參數，例如 `{ "cylSegments": 16, "sphereSegments": 12 }` 壓面數。
- 平滑修飾：圓柱一律做成圓潤邊的車削體（太細的立桿加粗到 `minPole`），石頭、冰塊這類凹凸球體會先平滑成軟糖石再上色，
  曲面用平滑法線，避免低面數的稜角和尖刺。
