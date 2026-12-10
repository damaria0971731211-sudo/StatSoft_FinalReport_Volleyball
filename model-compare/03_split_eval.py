"""分隊評估（模型比較與敏感度分析共用）。

沿用 confirmatory/03_judge.py 的做法：從一份資料抽一晚報名名單，用同一份名單、同一串比賽亂數
比較不同評分做出的分隊，記錄每局平均絕對分差與最強最弱隊真實強度差。

--source compare ：讀 compare_ratings.csv（7 種做法，訓練期 6 週估出），每種做法都用「評分最佳化」分隊，
                   另加自報蛇形當現況基準。
--source ratings ：讀 ratings.csv（主模型，全部週數估出），只比自報蛇形 vs 評分最佳化（與確認性判定相同）。
--nights N       ：每份資料評估幾晚。第 0 晚的亂數與確認性判定完全相同；第 j 晚種子再加 10,000,000×j。
--target T       ：把每局目標分固定為 T（預設照野場規則：≤4 隊 20 分、5–6 隊 15 分）。
--rally-k K      ：每球得分機率對強度差的敏感度（預設 0.5）。

用法：python 03_split_eval.py --reps /tmp/mc_reps --source compare --out results/split_compare.csv
"""
from __future__ import annotations

import argparse, csv, glob, math, os, random, statistics, sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "python-team-split"))
from volleysplit.registration import Player  # noqa: E402
from volleysplit.simulate import SimConfig, night_metrics, play_night  # noqa: E402
from volleysplit.teaming import METHODS, choose_n_teams  # noqa: E402

BASE = 20261218000


def read(path):
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def zscore(d):
    v = list(d.values()); m = statistics.fmean(v); s = statistics.pstdev(v) or 1.0
    return {k: (x - m) / s for k, x in d.items()}


def one(args):
    d, source, nights, target, rally_k = args
    k = int(os.path.basename(d)[3:])
    pl = read(os.path.join(d, "data", "players.csv"))
    lvl = {r["player_id"]: int(r["self_level"]) for r in pl}
    pos = {r["player_id"]: r["main_position"] for r in pl}
    tru = {r["player_id"]: float(r["true_theta"]) for r in read(os.path.join(d, "truth", "players_truth.csv"))}
    if source == "ratings":
        rr = read(os.path.join(d, "ratings.csv"))
        ratings = {"B2": {r["player"]: float(r["theta"]) for r in rr}}
        sets = {r["player"]: int(r["sets"]) for r in rr}
        ids = sorted(ratings["B2"])
    else:
        ratings = defaultdict(dict)
        for r in read(os.path.join(d, "compare_ratings.csv")):
            ratings[r["method"]][r["player"]] = float(r["rating"])
        ratings = {m: zscore(v) for m, v in ratings.items()}
        sets = defaultdict(lambda: 1000)  # 每種做法都直接用自己的評分，不再和自報混合
        ids = sorted(ratings["B2"])
    t = [tru[i] for i in ids]
    mu = sum(t) / len(t); sd = math.sqrt(sum((x - mu) ** 2 for x in t) / len(t))
    cfg = SimConfig(rally_k=rally_k)
    if target:
        cfg.target_by_teams = ((6, target),); cfg.short_target = target
    pmap = {"舉球": "舉球", "自由": "自由", "不限": "不限"}
    rows = []
    for j in range(nights):
        seed = BASE + k + 10_000_000 * j
        rng = random.Random(seed)
        n = rng.randint(cfg.min_players, cfg.max_players)
        pick = rng.sample(ids, n)
        nt = choose_n_teams(n)
        plans = [("snake", "自報程度蛇形", None)] + [(m, "評分最佳化", m) for m in ratings]
        for label, meth, m in plans:
            pool = [Player(code=i, self_level=lvl[i], position=pmap.get(pos[i], "攻擊"),
                           rating=(ratings[m][i] if m else 0.0), n_games=(sets[i] if m else 0),
                           true_skill=(tru[i] - mu) / sd) for i in pick]
            teams = METHODS[meth](pool, nt, random.Random(seed + 1))
            night = play_night(teams, random.Random(seed + 2), cfg)
            met = night_metrics(teams, night)
            rows.append({"k": k, "night": j, "method": label, "n_players": n, "n_teams": nt,
                         "margin": met["mean_margin"], "spread": met["strength_spread"],
                         "close_rate": met["close_rate"]})
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--reps", required=True)
    ap.add_argument("--source", choices=["compare", "ratings"], default="compare")
    ap.add_argument("--nights", type=int, default=1)
    ap.add_argument("--target", type=int, default=0)
    ap.add_argument("--rally-k", type=float, default=0.5)
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    need = "compare_ratings.csv" if a.source == "compare" else "ratings.csv"
    dirs = sorted(d for d in glob.glob(os.path.join(a.reps, "rep*")) if os.path.exists(os.path.join(d, need)))
    with ProcessPoolExecutor(a.jobs) as ex:
        res = list(ex.map(one, [(d, a.source, a.nights, a.target, a.rally_k) for d in dirs]))
    rows = [r for rr in res for r in rr]
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    print(f"{len(dirs)} 份資料、{len(rows)} 列 → {a.out}")


if __name__ == "__main__":
    main()
