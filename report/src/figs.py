# -*- coding: utf-8 -*-
"""報告 v0.4 圖表：統一樣式重畫。

同一套字型（文泉驛正黑）、字級、配色（類別色固定順序：藍、橘、青綠、黃）、標註格式。
每張圖的資料都從專案既有的結果檔讀取，不重新估計；只有圖 6（門檻取捨曲線）需要重算曲線，
用與 python-team-split/analysis/q5_q6.py 相同的種子與亂數順序，數字與表 6 相同。
用法：python figs.py [圖名 ...]（不給就全部重畫）
"""
from __future__ import annotations

import csv, json, os, sys
from collections import defaultdict

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                 # report/
PROJ = os.path.dirname(ROOT)                 # 專案根目錄
FIG = os.path.join(ROOT, "figures")
DATA = os.path.join(ROOT, "figdata")

C = ["#257de0", "#f47230", "#00b894", "#f2a600", "#6a4ce2"]   # 類別色，固定順序
INK, INK2, GRID, NEUTRAL = "#191919", "#5c5c5c", "#e4e4e4", "#b8bec7"
for f in ("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",):
    if os.path.exists(f):
        font_manager.fontManager.addfont(f)
        plt.rcParams["font.family"] = font_manager.FontProperties(fname=f).get_name()
plt.rcParams.update({
    "font.size": 9, "axes.titlesize": 9.5, "axes.titleweight": "bold", "axes.titlelocation": "left",
    "axes.labelsize": 9, "xtick.labelsize": 8, "ytick.labelsize": 8, "legend.fontsize": 8,
    "axes.edgecolor": INK2, "axes.labelcolor": INK, "xtick.color": INK2, "ytick.color": INK2,
    "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True, "grid.color": GRID,
    "grid.linewidth": 0.7, "lines.linewidth": 1.8, "lines.markersize": 4.5, "legend.frameon": False,
    "axes.unicode_minus": False, "axes.axisbelow": True,
})


def save(fig, name):
    fig.savefig(os.path.join(FIG, name), dpi=220, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print("saved", name)


def note(fig, text):
    h = fig.get_size_inches()[1]
    fig.text(0.0, -0.34 / h, text, fontsize=7, color=INK2, ha="left", va="top", wrap=True)


def read(path):
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


# ---------------- 跨館：跑館比例與排名準確度 ----------------
def fig_bridge():
    rows = [r for r in read(os.path.join(DATA, "bridge.csv")) if r["level_mode"] == "venue"]
    models = [("階層模型_球館隨機效果", "階層模型（本專題）", C[0]),
              ("單館模型_無球館效果", "不分球館", C[1]),
              ("線上更新", "線上更新", C[2])]
    fig, axes = plt.subplots(1, 2, figsize=(7.2, 2.7))
    for key, lab, col in models:
        rr = sorted((r for r in rows if r["model"] == key), key=lambda r: float(r["p_travel"]))
        x = [100 * float(r["p_travel"]) for r in rr]
        for ax, m, sd in ((axes[0], "spearman", "sp_sd"), (axes[1], "coverage", "cov_sd")):
            y = np.array([float(r[m]) for r in rr]); se = np.array([float(r[sd]) for r in rr]) / np.sqrt(100)
            ax.plot(x, y, marker="o", color=col, label=lab)
            ax.fill_between(x, y - 1.96 * se, y + 1.96 * se, color=col, alpha=0.15, lw=0)
    axes[1].axhline(0.95, color=INK2, ls="--", lw=0.9)
    axes[1].text(20, 0.955, "名目 95%", ha="right", va="bottom", fontsize=7.5, color=INK2)
    axes[0].set_title("全體排名與真實實力的 Spearman"); axes[1].set_title("95% 區間實際涵蓋率")
    for ax in axes:
        ax.set_xlabel("跑館球員比例（%）"); ax.set_xticks([0, 2, 5, 10, 20])
    axes[0].legend(loc="lower right")
    note(fig, "各館自行分級；5 館 × 40 人、每館 16 晚；每個比例重複 100 次，色帶為蒙地卡羅 95% 區間。資料：R 模擬（r-rating-model/analysis/04_platform_venues.R）。")
    save(fig, "fig_bridge.png")


# ---------------- 冷啟動：區間半寬 ----------------
def fig_coldstart():
    rows = read(os.path.join(DATA, "coldstart.csv"))
    sc = [("自報準確", C[0]), ("不填自報", C[1]), ("高估2級", C[2]), ("低估2級", C[3])]
    fig, axes = plt.subplots(1, 2, figsize=(7.2, 2.6))
    for name, col in sc:
        rr = sorted((r for r in rows if r["scenario"] == name and float(r["set"]) <= 75), key=lambda r: float(r["set"]))
        x = [float(r["set"]) for r in rr]
        if name in ("自報準確", "不填自報"):  # 高估、低估 2 級的半寬與自報準確相同，左圖只畫兩條
            axes[0].plot(x, [float(r["hw"]) for r in rr], color=col)
        axes[1].plot(x, [float(r["covered"]) for r in rr], color=col, label=name.replace("2級", " 2 級"))
    for y in (0.4, 0.3):
        axes[0].axhline(y, color=INK2, ls="--", lw=0.8)
    axes[0].text(75, 0.41, "約一個級距", ha="right", va="bottom", fontsize=7.5, color=INK2)
    axes[1].axhline(0.95, color=INK2, ls="--", lw=0.8)
    axes[0].set_title("95% 區間半寬（logit 尺度）"); axes[1].set_title("線上更新的 95% 區間涵蓋率")
    for ax in axes:
        ax.set_xlabel("新人上場局數")
    axes[1].legend(loc="lower right", ncol=2)
    note(fig, "400 位模擬新人，每晚約 4.8 局，追蹤 15 晚；只畫到 75 局（之後人數太少）。高估、低估 2 級的半寬與自報準確相同。資料：R 模擬（r-rating-model/analysis/05_cold_start.R）。")
    save(fig, "fig_coldstart.png")


# ---------------- 報名門檻取捨 ----------------
def fig_threshold():
    sys.path.insert(0, os.path.join(PROJ, "python-team-split"))
    import pandas as pd
    from volleysplit import threshold as T
    cfg = T.ThresholdConfig(); prior = T.level_prior(cfg)
    rng = np.random.default_rng(20261126)
    for s in (0, 10, 40, 150):  # 與 q5_q6.py 相同的亂數消耗順序
        d = T.simulate_applicants(20000, s, rng, cfg, prior)
        T.bootstrap_auc_ci(d["p_qualified"][:4000], d["qualified"][:4000], rng, b=300)
    T.simulate_applicants(20000, 0, rng, cfg, prior)
    rset = pd.read_csv(os.path.join(PROJ, "r-rating-model", "output", "ratings_volley_sim.csv"))["sets"].to_numpy()
    sets = rng.choice(rset, 40000)
    dm = T.simulate_applicants(40000, sets, rng, cfg, prior)
    choice = T.choose_threshold(dm["p_qualified"], dm["qualified"])
    qs = np.linspace(0.02, 0.98, 49)
    er = [T.error_rates(dm["p_qualified"] >= q, dm["qualified"]) for q in qs]
    self4 = T.error_rates(dm["level"] >= 4, dm["qualified"])
    fig, ax = plt.subplots(figsize=(5.6, 2.9))
    ax.plot(qs, [e["fpr"] for e in er], color=C[0], label="誤放率（型一）")
    ax.plot(qs, [e["fnr"] for e in er], color=C[1], label="誤擋率（型二）")
    ax.axhline(self4["fpr"], color=C[0], ls=":", lw=1); ax.axhline(self4["fnr"], color=C[1], ls=":", lw=1)
    ax.text(0.99, self4["fpr"] + 0.01, f"現況自報 ≥4 的誤放 {self4['fpr']:.0%}", ha="right", va="bottom", fontsize=7.5, color=INK2)
    ax.text(0.99, self4["fnr"] + 0.01, f"現況自報 ≥4 的誤擋 {self4['fnr']:.0%}", ha="right", va="bottom", fontsize=7.5, color=INK2)
    names = {"youden": "Youden", "fpr_5pct": "誤放 ≤5%", "cost_2to1": "成本 2:1"}
    for i, (k, v) in enumerate(choice.items()):
        ax.axvline(v["q"], color=INK2, lw=0.8, ls="--")
        ax.text(v["q"] + 0.01, 0.95 - 0.09 * i, f"{names[k]} q={v['q']:.2f}", color=INK, va="top", fontsize=7.5)
    ax.set_xlabel("放行門檻 q（P(達標 | 資料) ≥ q 才放行）"); ax.set_ylabel("錯誤率"); ax.set_ylim(0, 1)
    ax.legend(loc="center left", bbox_to_anchor=(0.0, 0.62))
    note(fig, f"門檻 θ ≥ 0.4；40,000 位模擬報名者，局數分布取自 R 模型 80 人（達標 {dm['qualified'].mean():.0%}）。資料：python-team-split（q5_q6.py，種子 20261126）。")
    save(fig, "fig_threshold.png")


# ---------------- 實驗設計：效果大小 ----------------
def fig_effect():
    d = json.load(open(os.path.join(PROJ, "python-team-split", "results", "design.json"), encoding="utf-8"))
    fig, ax = plt.subplots(figsize=(5.6, 2.3))
    ys, labels = 0, []
    for key, res in d["effects"].items():
        for j, (mode, lab) in enumerate([("paired", "同一晚配對（只有模擬做得到）"), ("independent", "不同晚（真實實驗）")]):
            e = res["mean_margin"][mode]
            ax.errorbar(e["mean_diff"], ys, xerr=[[e["mean_diff"] - e["ci95"][0]], [e["ci95"][1] - e["mean_diff"]]],
                        fmt="o", color=C[j], capsize=3, lw=1.6, label=lab if ys < 2 else None)
            ax.text(e["ci95"][1] + 0.02, ys, f"d = {abs(e['cohen_d']):.2f}", va="center", fontsize=7.5, color=INK)
            labels.append(key.replace("評分最佳化 − ", "對 ")); ys += 1
    ax.axvline(0, color=INK2, lw=0.9)
    ax.set_yticks(range(ys)); ax.set_yticklabels(labels); ax.invert_yaxis()
    ax.set_xlabel("評分最佳化減對照方法的每局平均分差（分；負值＝比賽更接近）")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.32), ncol=2)
    note(fig, "1,000 晚模擬（種子 2026），點為平均差，橫線為 bootstrap 95% 信賴區間。資料：python-team-split/results/design.json。")
    fig.subplots_adjust(bottom=0.3)
    save(fig, "fig_effect.png")


# ---------------- 自報 × 官方級交叉表 ----------------
def fig_selfreport():
    rows = read(os.path.join(DATA, "selfreport_crosstab.csv"))
    M = np.zeros((5, 5), int)
    for r in rows:
        M[int(r["self"]) - 1, int(r["official"]) - 1] = int(r["Freq"])
    n = M.sum(); over = sum(M[i, j] for i in range(5) for j in range(5) if i > j)
    under = sum(M[i, j] for i in range(5) for j in range(5) if i < j)
    fig, ax = plt.subplots(figsize=(3.3, 3.0))
    ax.imshow(M, origin="lower", cmap=matplotlib.colors.LinearSegmentedColormap.from_list("b", ["#f3f7fd", "#0b4f9c"]))
    for i in range(5):
        for j in range(5):
            if M[i, j]:
                ax.text(j, i, M[i, j], ha="center", va="center", fontsize=8,
                        color="white" if M[i, j] > M.max() * 0.55 else INK)
    ax.plot([-0.5, 4.5], [-0.5, 4.5], color=INK2, ls="--", lw=0.8)
    ax.set_xticks(range(5)); ax.set_xticklabels(range(1, 6)); ax.set_yticks(range(5)); ax.set_yticklabels(range(1, 6))
    ax.set_xlabel("官方級（由比分估計）"); ax.set_ylabel("自報級"); ax.grid(False)
    ax.set_title(f"對角線以上＝自報較高（{over / n:.0%}）")
    note(fig, f"D3 模擬，{n} 人、8 週。資料：self-report-bias/。")
    save(fig, "fig_selfreport.png")


ALL = {"bridge": fig_bridge, "coldstart": fig_coldstart, "threshold": fig_threshold,
       "effect": fig_effect, "selfreport": fig_selfreport}

if __name__ == "__main__":
    for k in (sys.argv[1:] or ALL):
        ALL[k]()
