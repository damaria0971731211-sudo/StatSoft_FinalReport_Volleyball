# 錄影報告簡報（v4，12/17，A 網站同款版型；依老師「書面報告與 PPT 要求」「專題影片要求」）

| 檔案 | 用途 |
|---|---|
| `G29_Slides.pptx`／`G29_Slides.pdf` | 14 張，16:9，五段結構；講稿在每張備註欄 |
| `講稿.md` | 依影片五段時間分配排列，標出切到網頁的時機；估計全長約 6 分 01 秒，白話口語 |
| `G29_subtitles_draft.srt` | 字幕初稿（UTF-8，時間是估計值，錄完要依實際聲音對齊） |
| `G29_transcript.txt` | 純文字稿（老師要求另交文字稿或 SRT） |

## 對照老師規定

- 五段與張數：題目與動機 1–2、資料與方法 3–5、展示與成果 6–9、驗證與 AI 協作 10–12、結論與限制 13–14（含參考與授權）。
- 版型：白底＋上方深藍分頁列（同網站導覽，標出五段中的哪一段），顏色同網站 assets/style.css；圖表由 `src/charts.py`（matplotlib，思源黑體）畫，流程圖由 `src/mermaid/flow.mmd` 產生。
- 字級：標題 32（封面 48）、內文 ≥ 24、圖表標籤 ≥ 18、頁碼 16。例外：上方分頁列與「來源」行 14、參考資料清單 20。
- 每張圖表註明來源；圖片、圖表、表格有替代文字，純裝飾圖形標為「裝飾用」。`src/check_slides.py` 會自動檢查標題、替代文字與字級。
- 修正示例與查核案例：第 12 張（skill D01 修正前後＋作者手算 8 人名單）。
- 網頁示範：第 6 張（報名平台）、第 13 張（成果網站）。
- 樣張：`樣張_A_網站同款淺色.png`（已選用）、`樣張_B_深色舞台.png`。

## 黃底【待 Iris 填】

第 2 張親身例子、第 12 張 Reflect。直接在 PowerPoint 裡改黃框文字、把黃底改回一般底色，並把同一句補進備註欄與 SRT 的「（待補…）」那一行。

## 重建（改內容請改 src/build.js，不要手改 pptx）

```
npm install pptxgenjs react-icons react react-dom sharp
NODE_PATH=$(pwd)/node_modules node src/build.js out/G29_Slides.pptx
python3 src/patch.py out/G29_Slides.pptx          # 中文字型設為微軟正黑體
python3 src/check_slides.py out/G29_Slides.pptx   # 裝飾標記＋無障礙與字級檢查
python3 src/make_script.py out/notes.json .       # 講稿、SRT 初稿、文字稿
# 圖表與流程圖（改數字或配色時才需要）：
python3 src/charts.py src/img
mmdc -c src/mermaid/cfg_light.json -i src/mermaid/flow.mmd -o src/img/flow_light.png -s 3
```
`apply_theme.js` 來自 pptx skill，可用環境變數 `APPLY_THEME` 指定路徑。11/26 舊版在 `archive_1126/`。
