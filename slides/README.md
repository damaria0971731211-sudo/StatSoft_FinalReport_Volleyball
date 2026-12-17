# 錄影報告用簡報（v2，12/17，依報告 v0.4）

- `Gxx_Slides.pptx`／`Gxx_Slides.pdf`：14 張，16:9，深藍＋排球橘（與網站同色），字型微軟正黑體。講稿在每張的備註欄。
- `講稿.md`：同一份講稿，標出切到網頁示範的時機（第 6 張報名平台、第 12 張成果網站）與每張秒數，全長約 6 分 40 秒（課程要求影片 5–7 分鐘）。
- 黃底【待 Iris 填】：第 2 張親身例子、第 13 張 AI 協作 Reflect。填好後改 `src/build.js` 對應文字（`todo(...)` 與 `N[2]`、`N[13]`）再重建。
- 數字來源：confirmatory/results/summary.json、model-compare/results/summary.json、sensitivity/results/summary.json、report/Gxx_Report.pdf（v0.4）。
- 重建（改內容請改 build.js，不要手改 pptx）：
  ```
  npm install pptxgenjs react-icons react react-dom sharp
  NODE_PATH=$(pwd)/node_modules node src/build.js out/Gxx_Slides.pptx
  python3 src/patch.py out/Gxx_Slides.pptx                     # 中文字型設為微軟正黑體
  python3 src/make_script.py out/notes.json 講稿.md             # 由備註產生講稿與秒數
  soffice --headless --convert-to pdf out/Gxx_Slides.pptx
  ```
  `apply_theme.js` 來自 pptx skill，路徑可用環境變數 `APPLY_THEME` 指定。
- 11/26 舊版（未含確認性結果）留在 `archive_1126/`，不再使用。
