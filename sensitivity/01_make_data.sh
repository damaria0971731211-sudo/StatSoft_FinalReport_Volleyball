#!/usr/bin/env bash
# 主問題敏感度分析（探索性，不改變確認性判定）第 1 步：改變資料產生假設
# 基準情境＝確認性資料前 200 份（model-compare/）；這裡另產 6 種情境、各 40 份
# 種子：20261210000 + 1000×情境編號 + k（2026-12-10 記錄，與確認性種子不重疊）
# 用法：OUT=/tmp/sens_reps N=40 JOBS=2 bash 01_make_data.sh
set -euo pipefail
SIM="$(cd "$(dirname "$0")/../volley-sim" && pwd)/platform_sim.py"
OUT="${OUT:-/tmp/sens_reps}"; JOBS="${JOBS:-4}"; N="${N:-100}"
# 編號:名稱:參數
CONDS="1:report_sd_0.3:--report-sd 0.3
2:report_sd_0.9:--report-sd 0.9
3:cross_0.03:--cross 0.03
4:cross_0.30:--cross 0.30
5:weeks_4:--weeks 4
6:weeks_12:--weeks 12"
mkdir -p "$OUT"
one() {
  c=$1; name=$2; k=$3; shift 3
  d="$OUT/$name/rep$(printf %04d "$k")"
  [ -f "$d/done" ] && return 0
  mkdir -p "$d"
  python3 "$SIM" --seed $((20261210000 + 1000 * c + k)) "$@" --out "$d" > /dev/null
  find "$d/data" -type f ! -name matches.csv ! -name players.csv -delete
  find "$d/truth" -type f ! -name players_truth.csv ! -name venues_truth.csv -delete
  touch "$d/done"
}
export -f one; export SIM OUT
while IFS=: read -r c name args; do
  for k in $(seq 1 "$N"); do echo "$c $name $k $args"; done
done <<< "$CONDS" | xargs -P "$JOBS" -L 1 bash -c 'one "$@"' _
echo done
