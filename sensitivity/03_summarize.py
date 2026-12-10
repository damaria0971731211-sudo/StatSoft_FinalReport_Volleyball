"""敏感度分析 第 3 步（探索性）：彙整各情境的主問題兩項指標，輸出 results/summary.json 與森林圖。

不改變確認性判定：這裡的數字只用來說明「結論在什麼假設下會改變」。
每份資料：d_rho＝Spearman(評分, 真值)−Spearman(自報, 真值)；margin_gain＝8 晚平均的（自報蛇形 − 評分最佳化）每局分差。
用法：MC=/tmp/mc_reps SENS=/tmp/sens_reps python 03_summarize.py
"""
from __future__ import annotations

import glob, json, os, sys

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "report", "src"))
import figs  # noqa: E402

MC = os.environ.get("MC", "/tmp/mc_reps"); SENS = os.environ.get("SENS", "/tmp/sens_reps")
RAW = os.path.join(HERE, "results", "raw")
# (檔名, 群組, 標籤, 資料夾)
CONDS = [
    ("baseline", "基準", "基準（確認性設定，8 晚評估）", MC),
    ("report_sd_0.3", "自報雜訊（基準 0.6）", "自報雜訊 0.3", None),
    ("report_sd_0.9", "自報雜訊（基準 0.6）", "自報雜訊 0.9", None),
    ("cross_0.03", "跨館比例（基準 10%）", "跨館 3%", None),
    ("cross_0.30", "跨館比例（基準 10%）", "跨館 30%", None),
    ("weeks_4", "累積週數（基準 8 週）", "4 週", None),
    ("weeks_12", "累積週數（基準 8 週）", "12 週", None),
    ("target_15", "每局目標分（基準：依隊數 15 或 20）", "全部打 15 分", MC),
    ("target_25", "每局目標分（基準：依隊數 15 或 20）", "全部打 25 分", MC),
    ("rally_k_0.35", "得分對強度差的敏感度（基準 0.5）", "敏感度 0.35", MC),
    ("rally_k_0.7", "得分對強度差的敏感度（基準 0.5）", "敏感度 0.7", MC),
]


def rank_corr(a, b):
    return pd.Series(a).rank().corr(pd.Series(b).rank())


def d_rho_for(folder):
    out = {}
    for d in sorted(glob.glob(os.path.join(folder, "rep*"))):
        f = os.path.join(d, "ratings.csv")
        if not os.path.exists(f): continue
        r = pd.read_csv(f); pl = pd.read_csv(os.path.join(d, "data", "players.csv")).set_index("player_id")
        tr = pd.read_csv(os.path.join(d, "truth", "players_truth.csv")).set_index("player_id")
        t = tr.true_theta.reindex(r.player).values
        out[int(os.path.basename(d)[3:])] = rank_corr(r.theta.values, t) - rank_corr(pl.self_level.reindex(r.player).values, t)
    return pd.Series(out)


def boot(x, b=5000, seed=20261210):
    x = np.asarray(x, float); rng = np.random.default_rng(seed)
    m = rng.choice(x, (b, len(x))).mean(1)
    return {"mean": float(x.mean()), "ci": [float(np.quantile(m, .025)), float(np.quantile(m, .975))],
            "mcse": float(x.std(ddof=1) / np.sqrt(len(x)))}


def gain(path):
    s = pd.read_csv(path)
    w = s.pivot_table(index=["k", "night"], columns="method", values=["margin", "spread"])
    g = (w["margin"]["snake"] - w["margin"]["B2"]).groupby("k").mean()
    sg = (w["spread"]["snake"] - w["spread"]["B2"]).groupby("k").mean()
    return g, sg, s.night.nunique()


def main():
    res = {"note": "探索性；不改變第 5.1 節的確認性判定", "thresholds": {"d_rho": 0.05, "margin_gain": 0.2}, "conditions": []}
    drho_cache = {}
    for name, group, label, folder in CONDS:
        folder = folder or os.path.join(SENS, name)
        if folder not in drho_cache: drho_cache[folder] = d_rho_for(folder)
        g, sg, nn = gain(os.path.join(RAW, f"{name}.csv"))
        res["conditions"].append({"name": name, "group": group, "label": label, "n_reps": int(len(g)), "nights": int(nn),
                                  "d_rho": boot(drho_cache[folder]), "margin_gain": boot(g), "spread_gain": boot(sg),
                                  "share_gain_ge_0.2": float((g >= 0.2).mean())})
    # 重現確認性第 1 晚：與 confirmatory/results/per_rep.csv 前 200 份比對
    g1, _, _ = gain(os.path.join(RAW, "baseline_n1.csv"))
    conf = pd.read_csv(os.path.join(HERE, "..", "confirmatory", "results", "per_rep.csv")).set_index("k")
    diff = (g1 - conf.margin_gain.reindex(g1.index)).abs().max()
    res["reproduce_confirmatory_first200"] = {"max_abs_diff_margin_gain": float(diff), "mean_n1": float(g1.mean())}
    # 評估晚數：同 200 份基準資料，前 n 晚平均
    s = pd.read_csv(os.path.join(RAW, "baseline.csv"))
    w = s.pivot_table(index=["k", "night"], columns="method", values="margin")
    dd = (w["snake"] - w["B2"]).reset_index(); dd.columns = ["k", "night", "g"]
    res["nights_curve"] = []
    for n in (1, 2, 4, 8):
        x = dd[dd.night < n].groupby("k").g.mean()
        res["nights_curve"].append({"nights": n, "sd_per_rep": float(x.std(ddof=1)), **boot(x)})
    json.dump(res, open(os.path.join(HERE, "results", "summary.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # 森林圖
    C, INK2 = figs.C, figs.INK2
    cs = res["conditions"]
    fig, axes = plt.subplots(1, 2, figsize=(7.4, 3.6), sharey=True)
    ys = np.arange(len(cs))
    for ax, key, th, title in ((axes[0], "d_rho", 0.05, "分級準確度：評分減自報的 Spearman"),
                               (axes[1], "margin_gain", 0.2, "分隊均衡度：蛇形減評分的每局分差（分）")):
        for y, c in zip(ys, cs):
            v = c[key]
            ok = v["ci"][0] >= th
            ax.errorbar(v["mean"], y, xerr=[[v["mean"] - v["ci"][0]], [v["ci"][1] - v["mean"]]], fmt="o",
                        color=C[0] if ok else C[1], capsize=2.5, lw=1.4, ms=4.5)
        ax.axvline(th, color=INK2, ls="--", lw=0.9); ax.axvline(0, color=INK2, lw=0.6)
        ax.text(th, -0.9, f" 門檻 {th}", fontsize=7, color=INK2, va="bottom")
        ax.set_title(title, fontsize=8.5)
    axes[0].set_yticks(ys); axes[0].set_yticklabels([c["label"] for c in cs]); axes[0].invert_yaxis()
    axes[0].set_ylim(len(cs) - 0.5, -1.2)
    figs.note(fig, "探索性分析，不改變確認性判定。藍＝95% 區間下限達門檻，橘＝未達。基準與後 4 種評估設定用確認性種子前 200 份；"
                   "資料產生情境各 40 份（種子 20261210000＋1000×情境＋k）。每份資料評估 8 晚。資料：sensitivity/。")
    figs.FIG = os.path.join(HERE, "..", "report", "figures")
    figs.save(fig, "fig_sensitivity.png")
    for c in cs:
        print(f"{c['label']:<24} d_rho {c['d_rho']['mean']:.3f} {c['d_rho']['ci']}  gain {c['margin_gain']['mean']:.3f} "
              f"[{c['margin_gain']['ci'][0]:.3f},{c['margin_gain']['ci'][1]:.3f}] spread {c['spread_gain']['mean']:.3f}")
    print(res["reproduce_confirmatory_first200"]); print(res["nights_curve"])


if __name__ == "__main__":
    main()
