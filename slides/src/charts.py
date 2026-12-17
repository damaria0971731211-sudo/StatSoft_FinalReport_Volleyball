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
TH = {"light": dict(bg="#ffffff", ink="#16191d", muted="#5b6470", grid="#e1e4e8", accent="#e8590c", brand="#0f2a47", gray="#a7b0bb", good="#0a7a32")}
import json
REPO = os.environ.get("REPO", "/home/user/statsoft_finalreport_volleyball")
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
    fig, ax = base(T, 5.9, 3.25)
    x = np.linspace(-2, 2, 200); ax.plot(x, 1 / (1 + np.exp(-x)), color=T["accent"], lw=4)
    ax.axhline(.5, color=T["grid"], lw=1.5); ax.axvline(0, color=T["grid"], lw=1.5)
    ax.set_xlabel("兩隊實力差（A − B）", fontsize=18, color=T["ink"]); ax.set_ylabel("A 隊得分機率", fontsize=18, color=T["ink"])
    ax.set_yticks([0, .25, .5, .75, 1]); ax.set_yticklabels(["0", "25%", "50%", "75%", "100%"]); ax.set_xticks([-2, -1, 0, 1, 2])
    ax.text(.15, .12, "實力一樣＝一半一半", fontsize=18, color=T["muted"])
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
    # 打越多局，範圍越窄（平台公式 SE = 0.6/√(1+0.044n)）
    fig, ax = base(T, 5.9, 3.25)
    g = np.arange(0, 201); wd = 2 * 1.96 * 0.6 / np.sqrt(1 + 0.044 * g)
    ax.plot(g, wd, color=T["brand"], lw=3.5)
    for gg, lab, dx in [(0, "0 局：2.35", 8), (24, "24 局：1.64", 8), (152, "152 局：0.98", 0)]:
        v = 2 * 1.96 * 0.6 / np.sqrt(1 + 0.044 * gg); ax.plot([gg], [v], "o", ms=10, color=T["accent"], mec=T["bg"], mew=2)
        ax.text(gg + (dx or -4), v + (.1 if dx else -.12), lab, fontsize=18, color=T["ink"], ha="left" if dx else "center", va="bottom" if dx else "top")
    ax.set_xlim(-5, 205); ax.set_ylim(0, 2.9); ax.set_xticks([0, 50, 100, 150, 200]); ax.set_yticks([0, 1, 2])
    ax.set_xlabel("已打局數", fontsize=18, color=T["ink"]); ax.set_ylabel("95% 範圍寬度", fontsize=18, color=T["ink"])
    ax.grid(axis="y", color=T["grid"]); ax.set_axisbelow(True)
    save(fig, T, "certainty", th)

    # 敏感度：各情境的分隊改善與 95% 區間（sensitivity/results/summary.json）
    S = json.load(open(f"{REPO}/sensitivity/results/summary.json"))["conditions"]
    nm = {"baseline": "基準設定", "report_sd_0.3": "自報較準（雜訊 0.3）", "report_sd_0.9": "自報更亂（雜訊 0.9）", "cross_0.03": "跨館 3%", "cross_0.30": "跨館 30%",
          "weeks_4": "只累積 4 週", "weeks_12": "累積 12 週", "target_15": "全部打 15 分", "target_25": "全部打 25 分", "rally_k_0.35": "實力影響減半", "rally_k_0.7": "實力影響加倍"}
    S = [s for s in S if s["name"] in nm][::-1]
    fig, ax = base(T, 7.4, 4.75)
    for i, s in enumerate(S):
        lo, hi = s["margin_gain"]["ci"]; m = s["margin_gain"]["mean"]
        col = T["accent"] if s["name"] in ("target_25", "target_15") else (T["brand"] if s["name"] == "baseline" else T["gray"])
        ax.plot([lo, hi], [i, i], color=col, lw=3.5, solid_capstyle="round"); ax.plot([m], [i], "o", ms=10, color=col, mec=T["bg"], mew=2)
        ax.text(0.79, i, f"{m:.2f}", va="center", ha="right", fontsize=18, color=T["ink"], fontweight="bold" if s["name"] in ("target_25", "baseline") else "normal")
    ax.axvline(.2, color=T["accent"], ls=(0, (4, 3)), lw=2); ax.text(.2, len(S) - .35, " 門檻 0.2", color=T["accent"], fontsize=18, va="bottom", fontweight="bold")
    ax.set_yticks(range(len(S))); ax.set_yticklabels([nm[s["name"]] for s in S]); ax.tick_params(axis="y", labelsize=18, colors=T["ink"])
    ax.set_xlim(0, .8); ax.set_ylim(-.6, len(S) + .3); ax.set_xticks([0, .2, .4, .6]); ax.grid(axis="x", color=T["grid"]); ax.set_axisbelow(True)
    ax.set_xlabel("每局少差幾分（點＝平均，線＝95% 區間）", fontsize=18, color=T["muted"])
    save(fig, T, "sens", th)

    # 德甲 vs 模擬：比分接近與一面倒的比例（crosscheck-bundesliga/results/summary.json）
    X = json.load(open(f"{REPO}/crosscheck-bundesliga/results/summary.json"))["target25"]
    cats = ["接近（差 ≤ 3 分）", "一面倒（差 ≥ 10 分）"]
    bl = [X["bundesliga"]["close_le3"], X["bundesliga"]["blowout_ge10"]]; sm = [X["simulation"]["close_le3"], X["simulation"]["blowout_ge10"]]
    fig, ax = base(T, 6.0, 3.9); xx = np.arange(2); bw = .36
    ax.bar(xx - bw / 2 - .01, bl, bw, color=T["brand"], label="德甲真實比賽"); ax.bar(xx + bw / 2 + .01, sm, bw, color=T["accent"], label="我的模擬")
    for i in range(2):
        ax.text(i - bw / 2 - .01, bl[i] + .01, f"{bl[i]*100:.0f}%", ha="center", fontsize=18, color=T["ink"])
        ax.text(i + bw / 2 + .01, sm[i] + .01, f"{sm[i]*100:.0f}%", ha="center", fontsize=18, color=T["ink"], fontweight="bold")
    ax.set_xticks(xx); ax.set_xticklabels(cats); ax.tick_params(axis="x", labelsize=18, colors=T["ink"]); ax.set_yticks([0, .1, .2, .3]); ax.set_yticklabels(["0", "10%", "20%", "30%"])
    ax.set_ylim(0, .4); ax.legend(frameon=False, fontsize=18, loc="upper right", labelcolor=T["ink"]); ax.grid(axis="y", color=T["grid"]); ax.set_axisbelow(True)
    save(fig, T, "cross", th)

    # 評估晚數越多，區間越窄（sensitivity nights_curve）
    NC = json.load(open(f"{REPO}/sensitivity/results/summary.json"))["nights_curve"]
    fig, ax = base(T, 5.6, 3.4)
    for i, d in enumerate(NC):
        lo, hi = d["ci"]; ax.plot([i, i], [lo, hi], color=T["brand"], lw=4, solid_capstyle="round"); ax.plot([i], [d["mean"]], "o", ms=10, color=T["brand"], mec=T["bg"], mew=2)
    ax.axhline(.2, color=T["accent"], ls=(0, (4, 3)), lw=2); ax.text(3.35, .2, "門檻", color=T["accent"], fontsize=18, va="center", ha="left", fontweight="bold")
    ax.set_xticks(range(len(NC))); ax.set_xticklabels([f"{d['nights']} 晚\n±{(d['ci'][1]-d['ci'][0])/2:.2f}" for d in NC]); ax.tick_params(axis="x", labelsize=18, colors=T["ink"])
    ax.set_xlim(-.4, 3.9); ax.set_ylim(0, .45); ax.set_yticks([0, .2, .4]); ax.set_ylabel("每局少差幾分", fontsize=18, color=T["ink"])
    ax.grid(axis="y", color=T["grid"]); ax.set_axisbelow(True)
    save(fig, T, "nights", th)
print("ok")
