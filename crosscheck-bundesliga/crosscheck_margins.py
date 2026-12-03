"""德甲 × 模擬：每局分差分布交叉驗證（資料整合）

問題：模擬器（參數由 D1 DataVolley 校準）打出來的每局分差，和真實比賽（D2 德甲 6,330 局）像不像？
做法：
  - 25 分局：德甲第 1–4 局（目標 25）vs 模擬中目標 25 分的局（V02 付費臨打館）
  - 15 分局：德甲決勝局（目標 15）vs 模擬中目標 15 分的局（政大野場 5–6 隊時）
  - 只比「正常打完」的局：贏家分數 ≥ 目標分（排除模擬中時間到提前結束的局）
  - 指標：平均分差、中位數、分差 ≤3（接近）與 ≥10（懸殊）比例、Kolmogorov–Smirnov 距離
    ＋ 置換檢定 p 值（隨機打散兩組標籤 2,000 次）
注意：德甲是職業隊、實力分布與野場不同，所以這不是要「一樣」，而是檢查模擬分差是否落在真實比賽的合理範圍，
      以及差異的方向能不能用實力分散程度解釋。
用法：python crosscheck_margins.py --reps /path/to/confirmatory_reps --max-reps 200
"""
from __future__ import annotations

import argparse, csv, glob, json, os, random

HERE = os.path.dirname(os.path.abspath(__file__))
BL = os.path.join(HERE, "..", "r-rating-model", "data", "public", "bundesliga_sets.csv")


def load_bl():
    out = {15: [], 25: []}
    with open(BL, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            a, b, t = int(r["score_a"]), int(r["score_b"]), int(r["target"])
            if t in out and max(a, b) >= t:
                out[t].append(abs(a - b))
    return out


def load_sim(reps, max_reps):
    """回傳各目標分的分差，以及 (真實實力差, 分差) 配對（用來分層）。"""
    out = {15: [], 25: []}; gap = {15: [], 25: []}; used = 0
    for d in sorted(glob.glob(os.path.join(reps, "rep*")))[:max_reps]:
        p = os.path.join(d, "data", "matches.csv")
        if not os.path.exists(p):
            continue
        used += 1
        with open(os.path.join(d, "truth", "players_truth.csv"), encoding="utf-8") as f:
            tru = {r["player_id"]: float(r["true_theta"]) for r in csv.DictReader(f)}
        with open(p, encoding="utf-8") as f:
            for r in csv.DictReader(f):
                a, b, t = int(r["score_a"]), int(r["score_b"]), int(r["target_points"])
                if t in out and max(a, b) >= t:
                    out[t].append(abs(a - b))
                    pa, pb = r["players_a"].split(), r["players_b"].split()
                    g = abs(sum(tru[x] for x in pa) / len(pa) - sum(tru[x] for x in pb) / len(pb))
                    gap[t].append((g, abs(a - b)))
    return out, gap, used


def ecdf_ks(x, y):
    vals = sorted(set(x) | set(y)); xs, ys = sorted(x), sorted(y)
    import bisect
    return max(abs(bisect.bisect_right(xs, v) / len(xs) - bisect.bisect_right(ys, v) / len(ys)) for v in vals)


def summ(x):
    s = sorted(x); n = len(s)
    return {"n": n, "mean": sum(s) / n, "median": s[n // 2], "q90": s[int(0.9 * n)],
            "close_le3": sum(v <= 3 for v in s) / n, "blowout_ge10": sum(v >= 10 for v in s) / n}


def perm_p(x, y, stat, b=2000, seed=20261203):
    rng = random.Random(seed); obs = stat(x, y); z = x + y; n = len(x); hit = 0
    for _ in range(b):
        rng.shuffle(z)
        if stat(z[:n], z[n:]) >= obs - 1e-12:
            hit += 1
    return (hit + 1) / (b + 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--reps", required=True)
    ap.add_argument("--max-reps", type=int, default=200)
    ap.add_argument("--out", default=os.path.join(HERE, "results"))
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    bl = load_bl(); sim, gap, used = load_sim(a.reps, a.max_reps)
    rng = random.Random(1)
    res = {"sim_datasets": used}
    for t in (25, 15):
        # 模擬局數很多，置換檢定時抽到和德甲同樣多局，避免樣本數不對稱主導 p 值
        s = sim[t] if len(sim[t]) <= len(bl[t]) else rng.sample(sim[t], len(bl[t]))
        res[f"target{t}"] = {
            "bundesliga": summ(bl[t]), "simulation": summ(sim[t]),
            "ks": ecdf_ks(bl[t], sim[t]),
            "ks_perm_p": perm_p(bl[t], s, ecdf_ks),
            "mean_diff_sim_minus_bl": summ(sim[t])["mean"] - summ(bl[t])["mean"],
        }
        # 依兩隊真實實力差分三等份：若差異來自「野場實力差比職業聯賽大」，實力接近的那一組應最像德甲
        gs = sorted(gap[t]); k3 = len(gs) // 3
        strata = {"實力差最小 1/3": gs[:k3], "中間 1/3": gs[k3:2 * k3], "實力差最大 1/3": gs[2 * k3:]}
        res[f"target{t}"]["by_true_gap"] = {
            name: dict(summ([m for _, m in grp]), gap_range=[grp[0][0], grp[-1][0]],
                       ks_vs_bundesliga=ecdf_ks(bl[t], [m for _, m in grp]))
            for name, grp in strata.items()}
        with open(os.path.join(a.out, f"margins_target{t}.csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(["source", "margin", "share"])
            for src, xs in (("德甲", bl[t]), ("模擬", sim[t])):
                for m in range(0, 26):
                    w.writerow([src, m, sum(v == m for v in xs) / len(xs)])
    with open(os.path.join(a.out, "summary.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
