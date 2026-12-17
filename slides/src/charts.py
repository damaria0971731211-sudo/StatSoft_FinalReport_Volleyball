"""簡報用圖表（淺色／深色兩套），字級在投影片上 ≥ 18 點。用法：python3 charts.py OUTDIR
數字取自 repo 的 confirmatory、model-compare、sensitivity 結果檔（見各圖註解）。"""
import sys, os, numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
for f in ["/root/.fonts/NotoSansTC-Regular.otf", "/root/.fonts/NotoSansTC-Bold.otf"]:
    if os.path.exists(f): fm.fontManager.addfont(f)
plt.rcParams["font.family"] = "Noto Sans TC"
OUT = sys.argv[1] if len(sys.argv) > 1 else "img"
TH = {"light": dict(bg="#ffffff", ink="#16191d", muted="#5b6470", grid="#e1e4e8", accent="#e8590c", brand="#0f2a47", gray="#a7b0bb", good="#0a7a32"),
      "dark": dict(bg="#0f2a47", ink="#f2f5f8", muted="#b8c7d9", grid="#2a4a6e", accent="#ff8a3d", brand="#8ab4ff", gray="#5d7590", good="#5fd08a")}
def base(T, w, h):
    fig, ax = plt.subplots(figsize=(w, h), dpi=220); fig.patch.set_facecolor(T["bg"]); ax.set_facecolor(T["bg"])
    for sp in ["top", "right"]: ax.spines[sp].set_visible(False)
    for sp in ["left", "bottom"]: ax.spines[sp].set_color(T["grid"])
    ax.tick_params(colors=T["muted"], labelsize=18, length=0, pad=6)
    return fig, ax
def save(fig, T, name, th): fig.tight_layout(); fig.savefig(os.path.join(OUT, f"{name}_{th}.png"), facecolor=T["bg"]); plt.close(fig)

for th, T in TH.items():
    # 確認性結果（confirmatory/results/summary.json）
    fig, axes = plt.subplots(2, 1, figsize=(7.6, 4.4), dpi=220); fig.patch.set_facecolor(T["bg"])
    rows = [("① 排名準度：比自報高多少", 0.05, 0.185, 0.191, 0.188, T["good"], "+0.188（0.185–0.191）"),
            ("② 分隊：每局少差幾分", 0.2, 0.180, 0.345, 0.263, T["accent"], "0.263")]
    for ax, (lab, thr, lo, hi, m, c, txt) in zip(axes, rows):
        ax.set_facecolor(T["bg"]); ax.set_xlim(0, 0.4); ax.set_ylim(-1, 1)
        for sp in ["top", "right", "left"]: ax.spines[sp].set_visible(False)
        ax.spines["bottom"].set_color(T["muted"]); ax.tick_params(colors=T["muted"], labelsize=18, length=0, pad=8)
        ax.set_yticks([]); ax.set_xticks([0, .1, .2, .3, .4]); ax.set_xticklabels(["0", "0.1", "0.2", "0.3", "0.4"])
        ax.axvline(thr, color=T["accent"], ls=(0, (4, 3)), lw=2.2)
        ax.text(thr + .005, -.9, f"門檻 {thr}", color=T["accent"], fontsize=18, va="bottom", fontweight="bold")
        ax.plot([lo, hi], [0, 0], color=c, lw=16, solid_capstyle="butt")
        narrow = hi - lo < .05
        ax.plot([m], [0], "o", ms=13, mfc=c if narrow else T["bg"], mec=c if narrow else T["bg"], mew=2)
        ax.set_title(lab, loc="left", fontsize=20, color=T["ink"], fontweight="bold", pad=6)
        ax.text(hi + .012, 0, txt, fontsize=18, color=T["ink"], va="center")
    fig.tight_layout(h_pad=1.2); fig.savefig(os.path.join(OUT, f"conf_{th}.png"), facecolor=T["bg"]); plt.close(fig)

    # 得分機率曲線（模型示意）
    fig, ax = base(T, 6.2, 4.4)
    x = np.linspace(-2, 2, 200); ax.plot(x, 1 / (1 + np.exp(-x)), color=T["accent"], lw=4)
    ax.axhline(.5, color=T["grid"], lw=1.5); ax.axvline(0, color=T["grid"], lw=1.5)
    ax.set_xlabel("兩隊實力差（A − B）", fontsize=18, color=T["ink"]); ax.set_ylabel("A 隊拿下這一球的機率", fontsize=18, color=T["ink"])
    ax.set_yticks([0, .25, .5, .75, 1]); ax.set_yticklabels(["0", "25%", "50%", "75%", "100%"]); ax.set_xticks([-2, -1, 0, 1, 2])
    ax.text(.15, .2, "實力一樣\n＝ 一半一半", fontsize=18, color=T["muted"])
    save(fig, T, "curve", th)

    # 七種做法（model-compare/results/summary.json）
    meth = [("不看自報", .594), ("只看自報", .669), ("Glicko-1", .709), ("Elo", .792), ("即時更新版", .811), ("加自報起點", .826), ("我的模型", .827)]
    fig, ax = base(T, 7.6, 4.6)
    cols = [T["gray"]] * 4 + [T["brand"]] * 2 + [T["accent"]]
    ax.barh([m[0] for m in meth], [m[1] for m in meth], color=cols, height=.66)
    for i, (n, v) in enumerate(meth): ax.text(v + .005, i, f"{v:.3f}", va="center", fontsize=18, color=T["ink"], fontweight="bold" if i == 6 else "normal")
    ax.set_xlim(.5, .9); ax.set_xticks([.5, .6, .7, .8, .9]); ax.tick_params(axis="y", labelsize=18, colors=T["ink"])
    ax.set_xlabel("名次和真實實力的相關（Spearman，越高越好）", fontsize=18, color=T["muted"]); ax.grid(axis="x", color=T["grid"]); ax.set_axisbelow(True)
    save(fig, T, "methods", th)

    # 比賽長度（sensitivity/results/summary.json）
    fig, ax = base(T, 7.0, 4.6)
    labs, vals = ["全打 15 分", "野場設定\n15／20 分", "全打 25 分"], [.20, .26, .54]
    ax.bar(labs, vals, color=[T["gray"], T["brand"], T["accent"]], width=.6)
    for i, v in enumerate(vals): ax.text(i, v + .015, f"{v:.2f}", ha="center", fontsize=20, color=T["ink"], fontweight="bold")
    ax.axhline(.2, color=T["accent"], ls=(0, (4, 3)), lw=2); ax.text(1.5, .185, "門檻 0.2", color=T["accent"], fontsize=18, ha="center", va="top", fontweight="bold", bbox=dict(fc=T["bg"], ec="none", pad=1))
    ax.set_ylim(0, .65); ax.set_yticks([0, .2, .4, .6]); ax.tick_params(axis="x", labelsize=18, colors=T["ink"])
    ax.set_ylabel("每局少差幾分", fontsize=18, color=T["muted"]); ax.grid(axis="y", color=T["grid"]); ax.set_axisbelow(True)
    save(fig, T, "length", th)
print("ok")
