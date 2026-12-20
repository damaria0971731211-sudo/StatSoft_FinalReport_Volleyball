# 錄影報告簡報（v5，12/17，顧問風格；依老師「書面報告與 PPT 要求」「專題影片要求」）

| 檔案 | 用途 |
|---|---|
| `G09_Slides.pptx`／`G09_Slides.pdf` | 14 張主投影片＋1 張參考資料，16:9，五段結構；講稿在每張備註欄 |
| `講稿.md` | 依影片五段時間分配排列，標出切到網頁的時機；估計全長約 6 分 56 秒，白話、每張先說為什麼講（12/20 改寫） |
| `影片分鏡腳本.md` | 錄影用：錄前準備、事先開好的分頁、每一段的時間／畫面／滑鼠操作／口白、出狀況怎麼辦、錄完交件 |
| `storyboard/` | 網頁示範每一步的截圖（S＝報名平台與成果網站，T＝分隊工具），錄影時對照用 |
| `G09_subtitles_draft.srt` | 字幕初稿（UTF-8，時間是估計值，錄完要依實際聲音對齊） |
| `G09_transcript.txt` | 純文字稿（老師要求另交文字稿或 SRT） |

## 版型（v5）

- 每張標題是一句結論；下面是支撐的圖表或表格與關鍵數字；「所以」框是這張的重點。
- 上方深藍時程條標出五段：講過的打勾、目前這段亮起；底下橘色細線是整支影片的進度。
- 只用一個強調色（橘），其餘是網站的深藍與灰。

## 對照老師規定

- 五段與張數：題目與動機 1–2、資料與方法 3–5、展示與成果 6–9、驗證與 AI 協作 10–12、結論與限制 13–14，第 15 張參考資料與授權另列。
- 字級：標題 30（封面 48）、內文與表格 ≥ 24、圖表標籤 ≥ 18、頁碼 16。例外：上方時程條與「來源」行 14、參考資料清單 20。
- 每張圖表註明來源；圖片、圖表、表格有替代文字，純裝飾圖形標為「裝飾用」。`src/check_slides.py` 會自動檢查標題、替代文字與字級。
- 修正示例與查核案例：第 12 張。網頁示範：第 6 張（報名平台、分隊工具）、第 14 張（成果網站）。

## 曾琍婕的原話

第 2 張親身例子、第 12 張 AI 協作反思依曾琍婕 12/17 提供的文字改寫（12/20 改寫，原意不變）；講稿、SRT、文字稿、分鏡腳本同步。

## 重建（改內容請改 src/build.js，不要手改 pptx）

```
npm install pptxgenjs react-icons react react-dom sharp
NODE_PATH=$(pwd)/node_modules node src/build.js out/G09_Slides.pptx   # 也會寫出 notes.json、tables.json
python3 src/patch.py out/G09_Slides.pptx          # 中文字型設為微軟正黑體
python3 src/check_slides.py out/G09_Slides.pptx   # 裝飾標記、表格替代文字、無障礙與字級檢查
python3 src/make_script.py out/notes.json .       # 講稿、SRT 初稿、文字稿
python3 src/make_storyboard.py out/notes.json .   # 影片分鏡腳本
# 圖表（讀 repo 的 results/*.json；REPO 環境變數指定 repo 路徑）：
python3 src/charts.py src/img
mmdc -c src/mermaid/cfg_light.json -i src/mermaid/flow.mmd -o src/img/flow_light.png -s 3
```
舊版：v4 在 git 歷史（commit 6da03a8），11/26 版在 `archive_1126/`。
