"""模型比較 第 4 步：彙整 100 份資料的 7 種做法，輸出 results/summary.json 與圖。

輸入：每份資料夾的 compare.csv（02_compare.R）、results/split_compare.csv（03_split_eval.py，每份 8 晚）
指標的區間：以「資料份」為單位做 bootstrap（5,000 次）；和 B2 的差用配對差（同一份資料）。
用法：python 04_summarize.py --reps /tmp/mc_reps
"""
from __future__ import annotations

import argparse, glob, json, os

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
import sys
sys.path.insert(0, os.path.join(HERE, "..", "report", "src"))
import figs  # noqa: E402  共用報告圖表樣式

LABEL = {"S": "只看自報", "E": "Elo 每球版", "G": "Glicko-1", "O": "線上更新（本專題）",
         "B0": "BT 無自報先驗", "B1": "BT＋自報先驗", "B2": "BT＋自報＋球館（主模型）"}
ORDER = ["S", "G", "E", "O", "B0", "B1", "B2"]


def boot(x, b=5000, seed=20261210):
    x = np.asarray(x, float); rng = np.random.default_rng(seed)
    m = rng.choice(x, (b, len(x))).mean(1)
    return {"mean": float(x.mean()), "ci": [float(np.quantile(m, .025)), float(np.quantile(m, .975))],
            "mcse": float(x.std(ddof=1) / np.sqrt(len(x)))}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--reps", default="/tmp/mc_reps"); a = ap.parse_args()
    rows = []
    for f in sorted(glob.glob(os.path.join(a.reps, "rep*", "compare.csv"))):
        d = pd.read_csv(f); d["k"] = int(os.path.basename(os.path.dirname(f))[3:]); rows.append(d)
    pred = pd.concat(rows)
    sp = pd.read_csv(os.path.join(HERE, "results", "split_compare.csv"))
    # 每份資料平均 8 晚
    spk = sp.groupby(["k", "method"])[["margin", "spread", "close_rate"]].mean().reset_index()
    out = {"n_reps": int(pred.k.nunique()), "seeds": "20261218000+k, k=1..100（確認性種子的前 100 份）",
           "nights_per_rep": int(sp.night.nunique()), "train_test": "前 6 週訓練、後 2 週測試",
           "methods": {}, "diff_vs_B2": {}}
    for m in ORDER:
        p = pred[pred.method == m]; s = spk[spk.method == m]
        out["methods"][m] = {"label": LABEL[m], **{k: boot(p[k]) for k in ("rho", "logloss", "brier", "acc")},
                             "margin": boot(s.margin), "spread": boot(s.spread), "close_rate": boot(s.close_rate)}
    sn = spk[spk.method == "snake"]
    out["snake"] = {"label": "自報蛇形（現況分隊）", "margin": boot(sn.margin), "spread": boot(sn.spread),
                    "close_rate": boot(sn.close_rate)}
    b2p = pred[pred.method == "B2"].set_index("k"); b2s = spk[spk.method == "B2"].set_index("k")
    for m in ORDER + ["snake"]:
        if m == "B2": continue
        dd = {}
        if m != "snake":
            p = pred[pred.method == m].set_index("k")
            dd["rho"] = boot(b2p.rho - p.rho.reindex(b2p.index))
            dd["logloss"] = boot(b2p.logloss - p.logloss.reindex(b2p.index))
            dd["win_rho"] = float((b2p.rho > p.rho.reindex(b2p.index)).mean())
        s = spk[spk.method == m].set_index("k")
        dd["margin"] = boot(s.margin.reindex(b2s.index) - b2s.margin)   # 正＝B2 分差較小
        dd["spread"] = boot(s.spread.reindex(b2s.index) - b2s.spread)
        out["diff_vs_B2"][m] = dd
    os.makedirs(os.path.join(HERE, "results"), exist_ok=True)
    json.dump(out, open(os.path.join(HERE, "results", "summary.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    pred.to_csv(os.path.join(HERE, "results", "per_rep_prediction.csv"), index=False)

    # 圖：三個面板（排序、預測、分隊後強度差），點＝平均、線＝95% 區間
    C, INK2 = figs.C, figs.INK2
    fig, axes = plt.subplots(1, 3, figsize=(7.4, 2.7), sharey=True)
    ys = np.arange(len(ORDER))
    panels = [("rho", "與真實實力的 Spearman ↑"), ("logloss", "測試期每局 log loss ↓"),
              ("spread", "分隊後最強減最弱隊強度差 ↓")]
    for ax, (key, title) in zip(axes, panels):
        for y, m in zip(ys, ORDER):
            v = out["methods"][m][key]
            col = C[0] if m == "B2" else (C[1] if m == "S" else "#7a8594")
            ax.errorbar(v["mean"], y, xerr=[[v["mean"] - v["ci"][0]], [v["ci"][1] - v["mean"]]], fmt="o",
                        color=col, capsize=2.5, lw=1.4, ms=4.5)
        if key == "spread":
            v = out["snake"]["spread"]
            ax.axvline(v["mean"], color=C[1], ls="--", lw=0.9)
            ax.text(v["mean"], -0.6, "自報蛇形 ", color=C[1], fontsize=7, ha="right", va="center")
        ax.set_title(title, fontsize=8.5)
    axes[0].set_ylim(len(ORDER) - 0.5, -0.9); axes[0].set_yticks(ys); axes[0].set_yticklabels([LABEL[m] for m in ORDER])
    figs.note(fig, f"確認性種子前 {out['n_reps']} 份 4 館模擬資料；前 6 週估評分、後 2 週測試；分隊每份 {out['nights_per_rep']} 晚。"
                   "點為平均，橫線為 bootstrap 95% 區間。資料：model-compare/。")
    figs.FIG = os.path.join(HERE, "..", "report", "figures")
    figs.save(fig, "fig_model_compare.png")
    print(json.dumps({m: {k: round(out["methods"][m][k]["mean"], 3) for k in ("rho", "logloss", "brier", "acc", "margin", "spread")}
                      for m in ORDER}, ensure_ascii=False, indent=0))


if __name__ == "__main__":
    main()
