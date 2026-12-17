# 乾淨 clone 重跑紀錄（2026-12-17）

目的：確認照根目錄 README「重跑順序」，在一台沒有任何舊檔的機器上能得到相同結果。

| 項目 | 內容 |
|---|---|
| 起點 | `git clone` main（commit 47e3d19），新建 Python 虛擬環境 |
| 環境 | Linux，Python 3.13.18，R 4.3.3（Ubuntu 套件），`pip install -r requirements.txt` |
| 執行者 | Claude（AI agent）代跑；非主要作者的真人重跑仍待補 |

## 結果

| 步驟 | 指令 | 結果 | 時間 |
|---|---|---|---|
| 1 單館模擬 | `python volley_sim.py` | 與 `SHA256SUMS.txt` 雜湊全部相同 | 5 秒 |
| 2 平台模擬 | `python platform_sim.py` | 雜湊全部相同 | 13 秒 |
| 3 R 實力評分 | `Rscript analysis/03_volley_sim.R` | `ratings_volley_sim.csv` 與 repo 內版本完全相同 | 12 秒 |
| 4 分隊比較 1,000 晚 | `python -m volleysplit simulate --reps 1000` | `summary.json` 與 repo 內版本完全相同 | 19 秒 |
| 5 測試 | `python -m pytest -q` | 60 項通過 | 6 秒 |
| AI skill 4 個案例 | 見 `ai-skill/README.md` | 正常案例結束碼 0、兩個邊界案例照設計停止（結束碼 1） | 1 秒內 |
| 06 跨館比例分析 | 見 `r-rating-model/README.md` | 可跑完（Bland-Altman 相關 0.876） | 6 秒 |

唯一會變的是 `volley-sim/truth/config.json`、`volley-sim/platform/truth/config.json` 裡的產生時間欄位，屬正常現象，不在雜湊比對範圍內。

## 這次發現並修正的問題

1. `r-rating-model/analysis/03_volley_sim.R` 的資料路徑預設值寫死成開發機的路徑，沒有設環境變數就讀不到資料。改成預設 `../volley-sim`，README 第 3 步不必再設 `VOLLEY_SIM_DIR`（設了也照樣有效）。
2. `06_platform_python.R` 同樣有寫死的暫存路徑，改成 `../volley-sim/platform_cross0`、`platform`、`platform_cross30`，並在 `r-rating-model/README.md` 寫出產生這兩份資料的指令。
3. `ai-skill` 的 run3 輸出還是 D01 修正前的格式，重跑後更新（多了「資料列數」欄位，分隊結果不變）。
4. 根目錄補上 `renv.lock`（與 `r-rating-model/renv.lock` 相同），`.gitignore` 補上金鑰、帳密、FTP 連線設定等機密檔案的規則。
