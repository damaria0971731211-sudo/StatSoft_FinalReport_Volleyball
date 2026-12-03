"""畫圖：德甲 vs 模擬的每局分差分布（25 分局），模擬再依兩隊真實實力差分層。"""
import csv, json, os, sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm

HERE = os.path.dirname(os.path.abspath(__file__))
for f in ["/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"]:
    if os.path.exists(f):
        fm.fontManager.addfont(f); plt.rcParams["font.family"] = fm.FontProperties(fname=f).get_name()
plt.rcParams["axes.unicode_minus"] = False
INK, INK2, GRID = "#16191d", "#4d5662", "#e1e4e8"
REF, ALL, CLOSE = "#3a4654", "#f47230", "#257de0"

reps = sys.argv[1]
sys.path.insert(0, HERE)
from crosscheck_margins import load_bl, load_sim  # noqa: E402
bl = load_bl(); sim, gap, _ = load_sim(reps, 1000)
d = json.load(open(os.path.join(HERE, "results", "summary.json"), encoding="utf-8"))

fig, axes = plt.subplots(1, 2, figsize=(11, 4.2), dpi=200, sharey=True)
for ax, t in zip(axes, (25, 15)):
    gs = sorted(gap[t]); k3 = len(gs) // 3; close = [m for _, m in gs[:k3]]
    xs = range(0, 21 if t == 25 else 13)
    def share(v): return [100 * sum(1 for a in v if a == x) / len(v) for x in xs]
    ax.plot(xs, share(bl[t]), color=REF, lw=2.2, marker="o", ms=4, label="德甲（真實比賽）")
    ax.plot(xs, share(sim[t]), color=ALL, lw=2, label="模擬：全部")
    ax.plot(xs, share(close), color=CLOSE, lw=2, ls="--", label="模擬：實力最接近的 1/3")
    s = d[f"target{t}"]
    ax.set_title(f"{t} 分局　平均分差：德甲 {s['bundesliga']['mean']:.1f}、模擬 {s['simulation']['mean']:.1f}、"
                 f"最接近 1/3 {s['by_true_gap']['實力差最小 1/3']['mean']:.1f}", fontsize=10, color=INK, loc="left")
    ax.set_xlabel("每局分差（分）", color=INK2)
    ax.grid(axis="y", color=GRID, lw=0.8); ax.set_axisbelow(True)
    for sp in ("top", "right"): ax.spines[sp].set_visible(False)
    for sp in ("left", "bottom"): ax.spines[sp].set_color(GRID)
    ax.tick_params(colors=INK2)
    ax.set_xticks(list(range(0, 21 if t == 25 else 13, 2)))
axes[0].set_ylabel("占該類局數的比例（%）", color=INK2)
axes[0].legend(frameon=False, fontsize=9, loc="upper right")
fig.suptitle("模擬的分差比德甲大，但只看實力接近的比賽，分布幾乎和德甲一樣", fontsize=12, color=INK, x=0.01, ha="left")
fig.text(0.01, -0.02, "資料：德甲 2013/14–2018/19 每局比分（CC0）；模擬為確認性種子 1,000 份 4 館資料。只計打滿目標分的局。", fontsize=8, color=INK2)
fig.tight_layout()
fig.savefig(os.path.join(HERE, "figures", "margins_bundesliga_vs_sim.png"), bbox_inches="tight", facecolor="white")
