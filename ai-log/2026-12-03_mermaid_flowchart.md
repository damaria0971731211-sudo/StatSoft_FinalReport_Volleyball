# 2026-12-03 Mermaid 流程圖（ChatGPT 產出）

**這階段在做什麼**
老師要求流程圖用 Mermaid 畫，並且是在 ChatGPT 裡下 Mermaid 指令產出（老師認為 ChatGPT 比較擅長畫圖）。

**完成了什麼**
- 一開始理解成「流程圖裡要有 ChatGPT 節點」，Iris 說明後改正：ChatGPT 是畫圖的工具，不是流程的一部分。
- Claude 準備好兩段可直接貼進 ChatGPT 的提示詞和操作步驟：`mermaid/ChatGPT_提示詞與步驟.md`。
- Claude 另外畫了參考版（`mermaid/01_ai_workflow.mmd`、`02_analysis_flow.mmd` 與 PNG），用來對照 ChatGPT 的結果。

**決策點**

| AI 做法 | 我的決定 | 理由 |
|---|---|---|
| 先在圖裡放「ChatGPT 待確認」節點 | 更正：改成在 ChatGPT 裡產圖 | 老師的意思是用 ChatGPT 畫圖 |
| ChatGPT 產出的圖 | ✍️ 待補（哪裡畫錯、我怎麼改） | ✍️ |

**下一步**
- Iris 在 ChatGPT 貼提示詞、修改、截圖，存下最後的 .mmd 和對話連結。
- 確認後放進網站與報告（推送前先給 Iris 看），並在 00_階段大綱.md 的 AI 使用揭露加上 ChatGPT。

---

## 更新（同日）：改成 Claude 直接產出 draw.io 檔

**在做什麼**
Iris 希望由 AI 直接串接產圖，不要自己貼提示詞；也可以用 draw.io。

**完成了什麼**
- 直接串 ChatGPT 目前做不到：這個工作環境沒有連上 Iris 的瀏覽器，用 OpenAI API 要另外的付費金鑰。
- 改由 Claude 直接產出 draw.io 原始檔：`drawio/01_ai_workflow.drawio`、`drawio/02_analysis_flow.drawio`，附預覽 PNG。可以在 app.diagrams.net 直接開啟、拖拉修改、匯出 PNG／SVG。
- Mermaid 版（`mermaid/*.mmd`）和 ChatGPT 提示詞保留，之後要走 ChatGPT 路線還能用。

**決策點**

| AI 做法 | 我的決定 | 理由 |
|---|---|---|
| draw.io 版取代 HTML 截圖的舊流程圖 | ✍️ 待 Iris 看過預覽 | ✍️ |

**下一步**
Iris 確認後放進網站與報告（推送前先確認），AI 使用揭露的工具欄位視最後用哪個工具更新。

---

## 更新（同日）：改回 Mermaid，重新設計得更精緻

**在做什麼**
Iris 決定直接在這裡用 Mermaid 做，但覺得第一版不夠精緻。

**完成了什麼**
- 配色改成和網站一致（深藍 #0f2a47、橘 #e8590c，資料流程圖用網站的三個系列色區分公開資料、Python、R），字體改 Noto Sans TC。
- AI 協作圖：六階段由左到右一排，每階段「AI → 我的決定」；原本的迴圈箭頭會把版面拉亂，改在 Test 階段放「未通過 → 回到 04 修正後重跑」。
- 資料流程圖：分成公開資料、模擬、評分模型、平台應用四區，節點文字精簡。
- 輸出 3 倍解析度 PNG 和 SVG；舊版保留在 `mermaid/v1/`，附前後對照圖。

**決策點**

| AI 做法 | 我的決定 | 理由 |
|---|---|---|
| 第一版 Mermaid 圖 | 不接受：不夠精緻 | ✍️ |
| 改版後的兩張圖 | ✍️ 待確認 | ✍️ |

**下一步**
Iris 確認後放進網站與報告（推送前先確認）。
