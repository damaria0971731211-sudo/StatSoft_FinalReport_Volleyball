# 七種評分做法的比較（報告 5.2 節）

在確認性種子的前 100 份 4 館模擬資料上（種子 20261218000＋k，k＝1～100），比較：只看自報、Glicko-1、Elo 每球版、線上更新、Bradley–Terry 無自報先驗、加自報先驗、再加球館效果（主模型）。每份資料前 6 週估評分、後 2 週測試。

| 步驟 | 指令 | 時間（4 核） |
|---|---|---|
| 1 產生資料 | `OUT=/tmp/mc_reps N=100 JOBS=4 bash model-compare/01_make_data.sh` | 約 10 分 |
| 2 估 7 種評分＋預測 | `REPS=/tmp/mc_reps N=100 CORES=4 Rscript model-compare/02_compare.R` | 約 5 分 |
| 3 分隊評估（每份 8 晚） | `python model-compare/03_split_eval.py --reps /tmp/mc_reps --source compare --nights 8 --out model-compare/results/split_compare.csv` | 約 3 分 |
| 4 彙整與畫圖 | `python model-compare/04_summarize.py --reps /tmp/mc_reps` | 數秒 |

輸出：`results/summary.json`（各做法平均、bootstrap 95% 區間、MCSE、與主模型的配對差）、`results/per_rep_prediction.csv`、`report/figures/fig_model_compare.png`。
