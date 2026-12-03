# 2026-12-03 用 Gemini Canvas 做報名平台網頁

## 這階段做什麼
Iris 想試試用 Gemini 的 Canvas 功能做報名平台系統的網頁。做法是讓 Claude 透過 Claude 桌面 App 內建瀏覽器，用 Iris 自己登入的 Google 帳號操作 gemini.google.com。

## 完成什麼
- Claude 依現有示範頁（個人檔案→報名門檻→分隊）與模擬資料寫提示詞：五個上方分頁、深藍＋橘配色、12 位示範球員與 5 個球館數據、達標機率公式。
- Iris 在內建瀏覽器登入 Google；Claude 開 Canvas、送出提示詞，Gemini 產出單一 HTML 檔（約 6 萬字元）。
- 取出程式碼、截圖，存在 /mnt/project-files/gemini-canvas/；本機開檔無 JavaScript 錯誤。

## 檢查發現
- P05 已打 0 局，示範資料的估計卻是 +1.852，報名頁算出達標機率 99%。0 局的人應該只靠自報程度的先驗（中階約 -0.21），這是提示詞給的資料問題，不是 Gemini 的錯。

- Iris 同意修正，Claude 請 Gemini 在同一個 Canvas 改成 -0.213。新版達標機率 15%、建議改報晚餐場；分隊最大差距：系統估計 0.106、只用自報 0.252。Claude 手算核對過這些數字。

## 下一步
- 決定是否放進網站（推 GitHub 前先給 Iris 確認）。

## 放進網站（12/03）
- Iris 要求：在成果網站「作品展示」裡，用報名平台取代原本的「平台示範」，按按鈕就連過去。
- Claude 做法：作品展示第一張卡片換成報名平台（截圖、三步操作、開啟按鈕），頁首連結改成「報名平台」；平台頁右上加「← 回成果網站」。舊的 platform/index.html 檔案保留，但不再從網站連結。
- 網址：https://damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball/platform/gemini/index.html
