#!/usr/bin/env bash
# 敏感度分析 第 2 步：每種情境做分隊評估（每份資料 8 晚；第 0 晚與確認性判定同一串亂數）
# 前置：每個情境資料夾已跑 confirmatory/02_fit_ratings.R 產生 ratings.csv；
#       基準情境＝model-compare 的 200 份資料（MC=/tmp/mc_reps）
# 用法：MC=/tmp/mc_reps SENS=/tmp/sens_reps bash 02_eval.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; EV="$HERE/../model-compare/03_split_eval.py"
MC="${MC:-/tmp/mc_reps}"; SENS="${SENS:-/tmp/sens_reps}"; R="$HERE/results/raw"; mkdir -p "$R"
# 基準：1 晚（重現確認性判定）與 8 晚
python3 "$EV" --reps "$MC" --source ratings --nights 1 --out "$R/baseline_n1.csv"
python3 "$EV" --reps "$MC" --source ratings --nights 8 --out "$R/baseline.csv"
python3 "$EV" --reps "$MC" --source ratings --nights 8 --target 25 --out "$R/target_25.csv"
python3 "$EV" --reps "$MC" --source ratings --nights 8 --target 15 --out "$R/target_15.csv"
python3 "$EV" --reps "$MC" --source ratings --nights 8 --rally-k 0.35 --out "$R/rally_k_0.35.csv"
python3 "$EV" --reps "$MC" --source ratings --nights 8 --rally-k 0.7 --out "$R/rally_k_0.7.csv"
for c in "$SENS"/*; do
  python3 "$EV" --reps "$c" --source ratings --nights 8 --out "$R/$(basename "$c").csv"
done
