#!/usr/bin/env bash
# 確認性重跑 第 1 步：用事先鎖定的種子產生 1,000 份 4 館模擬資料
# 種子 20261218000 + k（k = 1..1000），2026-11-26 鎖定，開發期間沒用過
# 用法：OUT=/path/to/reps JOBS=4 bash 01_make_data.sh
set -euo pipefail
SIM="$(cd "$(dirname "$0")/../volley-sim" && pwd)/platform_sim.py"
OUT="${OUT:-/tmp/confirmatory_reps}"; JOBS="${JOBS:-4}"; N="${N:-1000}"
mkdir -p "$OUT"
one() {
  k=$1; d="$OUT/rep$(printf %04d "$k")"
  [ -f "$d/done" ] && return 0
  python3 "$SIM" --seed $((20261218000 + k)) --out "$d" > /dev/null
  # 只留模型與判定需要的檔案
  find "$d/data" -type f ! -name matches.csv ! -name players.csv -delete
  find "$d/truth" -type f ! -name players_truth.csv ! -name venues_truth.csv -delete
  touch "$d/done"
}
export -f one; export SIM OUT
seq 1 "$N" | xargs -P "$JOBS" -I{} bash -c 'one {}'
echo "完成 $(ls "$OUT" | wc -l) 份"
