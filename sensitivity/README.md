# 主問題的敏感度分析（報告 5.3 節，探索性）

不改變確認性判定，只回答「結論在哪些假設下會改變」。

- 基準：確認性種子前 200 份資料（`model-compare/01_make_data.sh` 用 N=200 產生，再跑 `confirmatory/02_fit_ratings.R` 得到 ratings.csv）。第 1 晚的分隊結果與 `confirmatory/results/per_rep.csv` 逐份相同（已驗證，最大差 0）。
- 資料產生情境（`01_make_data.sh`，各 40 份，種子 20261210000＋1000×情境＋k）：自報雜訊 0.3／0.9、跨館 3%／30%、累積 4／12 週。每個情境資料夾都要再跑 `confirmatory/02_fit_ratings.R`。
- 評估設定（同一批 200 份）：全部打 15／25 分、每球得分對強度差的敏感度 k＝0.35／0.7。
- 每份資料評估 8 晚（第 0 晚的亂數與確認性判定相同）。

| 步驟 | 指令 |
|---|---|
| 1 | `OUT=/tmp/sens_reps N=40 JOBS=4 bash sensitivity/01_make_data.sh`，再對每個情境 `REPS=/tmp/sens_reps/<情境> Rscript confirmatory/02_fit_ratings.R` |
| 2 | `MC=/tmp/mc_reps SENS=/tmp/sens_reps bash sensitivity/02_eval.sh` |
| 3 | `MC=/tmp/mc_reps SENS=/tmp/sens_reps python sensitivity/03_summarize.py` |

輸出：`results/summary.json`、`results/raw/*.csv`、`report/figures/fig_sensitivity.png`。
