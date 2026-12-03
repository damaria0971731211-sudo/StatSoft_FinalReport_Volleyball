"""確認性重跑 第 3 步：依 2026-11-26 鎖定的門檻判定主問題。

每份資料 k（種子 20261218000+k）算兩件事：
  (1) 分級準確度：Spearman(評分, 真實實力) − Spearman(自報, 真實實力)，門檻 ≥ 0.05
  (2) 分隊均衡度：從該份資料抽一晚報名名單（20–36 人），用同一份名單、同一串比賽亂數
      比較「評分最佳化」與「自報程度蛇形」的每局平均絕對分差，門檻：評分分隊至少少 0.2 分
      評分 = 第 2 步 R 模型的實際輸出（不是加雜訊的真值）；比賽用 volleysplit 的逐球引擎，
      真實強度 = 該份資料的真值標準化後的值。
判定（事先寫好）：1,000 份平均差的 95% 區間下限達門檻＝成立；區間含 0＝不成立；其餘＝方向一致但未達門檻。
兩項都成立主問題才成立（交集-聯集檢定，不需多重比較校正）。

用法：python 03_judge.py --reps /path/to/reps --out results
"""
from __future__ import annotations

import argparse, csv, glob, json, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "python-team-split"))
from volleysplit.registration import Player  # noqa: E402
from volleysplit.simulate import SimConfig, night_metrics, play_night  # noqa: E402
from volleysplit.teaming import METHODS, choose_n_teams  # noqa: E402

THRESH_RHO, THRESH_MARGIN = 0.05, 0.2


def rank(xs):
    order = sorted(range(len(xs)), key=lambda i: xs[i])
    r = [0.0] * len(xs); i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and xs[order[j + 1]] == xs[order[i]]:
            j += 1
        for t in range(i, j + 1):
            r[order[t]] = (i + j) / 2 + 1
        i = j + 1
    return r


def spearman(a, b):
    ra, rb = rank(a), rank(b)
    ma, mb = sum(ra) / len(ra), sum(rb) / len(rb)
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb))
    return num / math.sqrt(sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb))


def read(path):
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def one_rep(d: str, k: int) -> dict:
    rat = {r["player"]: r for r in read(os.path.join(d, "ratings.csv"))}
    lvl = {r["player_id"]: int(r["self_level"]) for r in read(os.path.join(d, "data", "players.csv"))}
    pos = {r["player_id"]: r["main_position"] for r in read(os.path.join(d, "data", "players.csv"))}
    tru = {r["player_id"]: float(r["true_theta"]) for r in read(os.path.join(d, "truth", "players_truth.csv"))}
    ids = sorted(rat)  # 有出賽紀錄、模型估得到的球員
    t = [tru[i] for i in ids]
    rho_rating = spearman([float(rat[i]["theta"]) for i in ids], t)
    rho_self = spearman([lvl[i] for i in ids], t)
    # 一晚報名名單
    m, s = sum(t) / len(t), math.sqrt(sum((x - sum(t) / len(t)) ** 2 for x in t) / len(t))
    rng = random.Random(20261218000 + k)
    cfg = SimConfig()
    n = rng.randint(cfg.min_players, cfg.max_players)
    pick = rng.sample(ids, n)
    pmap = {"舉球": "舉球", "自由": "自由", "不限": "不限"}
    pool = [Player(code=i, self_level=lvl[i], position=pmap.get(pos[i], "攻擊"),
                   rating=float(rat[i]["theta"]), n_games=int(rat[i]["sets"]),
                   true_skill=(tru[i] - m) / s) for i in pick]
    nt = choose_n_teams(n)
    out = {"k": k, "seed": 20261218000 + k, "n_rated": len(ids), "rho_rating": rho_rating, "rho_self": rho_self,
           "d_rho": rho_rating - rho_self, "n_players": n, "n_teams": nt}
    for name in ("自報程度蛇形", "評分最佳化"):
        teams = METHODS[name](pool, nt, random.Random(20261218000 + k + 1))
        night = play_night(teams, random.Random(20261218000 + k + 2), cfg)  # 兩方法同一串比賽亂數
        met = night_metrics(teams, night)
        out[f"margin_{'snake' if name == '自報程度蛇形' else 'rating'}"] = met["mean_margin"]
        out[f"spread_{'snake' if name == '自報程度蛇形' else 'rating'}"] = met["strength_spread"]
    out["margin_gain"] = out["margin_snake"] - out["margin_rating"]  # 正 = 評分分隊分差較小
    return out


def boot_ci(xs, seed=20261218, b=5000):
    rng = random.Random(seed); n = len(xs)
    st = sorted(sum(xs[rng.randrange(n)] for _ in range(n)) / n for _ in range(b))
    return st[int(0.025 * b)], st[int(0.975 * b) - 1]


def verdict(lo, hi, th):
    if lo >= th:
        return "成立"
    if lo <= 0 <= hi:
        return "不成立"
    return "方向一致但未達門檻"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--reps", default="/tmp/confirmatory_reps")
    ap.add_argument("--out", default=os.path.join(HERE, "results"))
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    rows = []
    for d in sorted(glob.glob(os.path.join(a.reps, "rep*"))):
        if os.path.exists(os.path.join(d, "ratings.csv")):
            rows.append(one_rep(d, int(os.path.basename(d)[3:])))
    with open(os.path.join(a.out, "per_rep.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    res = {"n_reps": len(rows), "seeds": f"20261218000+k, k={rows[0]['k']}..{rows[-1]['k']}"}
    for key, th, label in (("d_rho", THRESH_RHO, "分級準確度：評分 − 自報的 Spearman"),
                           ("margin_gain", THRESH_MARGIN, "分隊均衡度：自報蛇形 − 評分分隊的平均分差（分）")):
        xs = [r[key] for r in rows]; lo, hi = boot_ci(xs)
        res[key] = {"label": label, "mean": sum(xs) / len(xs), "ci95": [lo, hi], "threshold": th,
                    "share_reps_above_threshold": sum(x >= th for x in xs) / len(xs),
                    "verdict": verdict(lo, hi, th)}
    for key in ("rho_rating", "rho_self", "margin_snake", "margin_rating", "spread_snake", "spread_rating"):
        xs = [r[key] for r in rows]; res[key + "_mean"] = sum(xs) / len(xs)
    both = res["d_rho"]["verdict"] == "成立" and res["margin_gain"]["verdict"] == "成立"
    res["main_question"] = "成立" if both else "不成立（兩項需都成立）"
    with open(os.path.join(a.out, "summary.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
