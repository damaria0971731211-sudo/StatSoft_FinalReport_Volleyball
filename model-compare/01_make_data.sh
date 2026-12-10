#!/usr/bin/env bash
# 模型比較 第 1 步：重產確認性資料的前 N 份（報告用 N=100）（種子 20261218000+k，與 confirmatory/ 相同）
# 用法：OUT=/tmp/mc_reps N=100 JOBS=4 bash 01_make_data.sh
set -euo pipefail
SIM="$(cd "$(dirname "$0")/../volley-sim" && pwd)/platform_sim.py"
OUT="${OUT:-/tmp/mc_reps}"; JOBS="${JOBS:-4}"; N="${N:-100}"
mkdir -p "$OUT"
one() {
  k=$1; d="$OUT/rep$(printf %04d "$k")"
  [ -f "$d/done" ] && return 0
  python3 "$SIM" --seed $((20261218000 + k)) --out "$d" > /dev/null
  find "$d/data" -type f ! -name matches.csv ! -name players.csv -delete
  find "$d/truth" -type f ! -name players_truth.csv ! -name venues_truth.csv -delete
  touch "$d/done"
}
export -f one; export SIM OUT
seq 1 "$N" | xargs -P "$JOBS" -I{} bash -c 'one {}'
echo "完成 $(ls "$OUT" | wc -l) 份"
