"""確認性重跑結果圖：兩項指標各一格，灰色直方圖是 1,000 份資料各自的差，
深色點與橫線是平均差與 95% 區間，橘色虛線是事先鎖定的門檻。"""
import csv, json, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm

HERE = os.path.dirname(os.path.abspath(__file__))
f = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
if os.path.exists(f):
    fm.fontManager.addfont(f); plt.rcParams["font.family"] = fm.FontProperties(fname=f).get_name()
plt.rcParams["axes.unicode_minus"] = False
INK, INK2, GRID, BAR, MEAN, TH = "#16191d", "#4d5662", "#e1e4e8", "#c3cad4", "#0f2a47", "#e8590c"
rows = list(csv.DictReader(open(os.path.join(HERE, "results", "per_rep.csv"), encoding="utf-8")))
s = json.load(open(os.path.join(HERE, "results", "summary.json"), encoding="utf-8"))

fig, axes = plt.subplots(1, 2, figsize=(11, 4.2), dpi=200)
spec = [("d_rho", "分級準確度：評分減自報的 Spearman", 0.05, 40),
        ("margin_gain", "分隊均衡度：自報蛇形減評分分隊的每局平均分差（分）", 0.2, 40)]
for ax, (key, label, th, bins) in zip(axes, spec):
    xs = [float(r[key]) for r in rows]
    ax.hist(xs, bins=bins, color=BAR, edgecolor="white", linewidth=0.6)
    top = ax.get_ylim()[1]
    m, (lo, hi) = s[key]["mean"], s[key]["ci95"]
    ax.axvline(th, color=TH, ls="--", lw=1.6)
    ax.text(th, top * 0.97, f" 門檻 {th:g}", color=TH, fontsize=9, va="top")
    y = top * 0.82
    ax.plot([lo, hi], [y, y], color=MEAN, lw=3, solid_capstyle="round")
    ax.plot([m], [y], "o", color=MEAN, ms=7)
    ax.text(hi, y, f"  平均 {m:.3f}\n  95% 區間 {lo:.3f}–{hi:.3f}", color=INK, fontsize=9, va="center")
    ax.set_title(f"{label}\n判定：{s[key]['verdict']}", fontsize=10, color=INK, loc="left")
    ax.set_ylabel("資料份數", color=INK2)
    ax.grid(axis="y", color=GRID, lw=0.8); ax.set_axisbelow(True)
    for sp in ("top", "right"): ax.spines[sp].set_visible(False)
    for sp in ("left", "bottom"): ax.spines[sp].set_color(GRID)
    ax.tick_params(colors=INK2)
fig.suptitle("確認性重跑（1,000 份新種子資料）：分級準確度過門檻，分隊均衡度方向一致但區間下限 0.18 未達 0.2",
             fontsize=11.5, color=INK, x=0.01, ha="left")
fig.text(0.01, -0.02, "種子 20261218000+k（k = 1–1,000），2026-11-26 事先鎖定。灰色：每份資料各自的差；分隊每份只模擬一晚，所以個別值很分散。",
         fontsize=8, color=INK2)
fig.tight_layout()
os.makedirs(os.path.join(HERE, "figures"), exist_ok=True)
fig.savefig(os.path.join(HERE, "figures", "confirmatory_result.png"), bbox_inches="tight", facecolor="white")
