"""由 notes.json 產生 講稿.md、字幕初稿 .srt 與純文字稿。
用法：python3 make_script.py notes.json OUTDIR
秒數是估計值（每秒約 4.5 字，切換畫面另加幾秒）；錄完影片後要依實際聲音對齊 SRT 時間。"""
import json, re, sys, os
N = {int(k): v for k, v in json.load(open(sys.argv[1], encoding="utf-8")).items()}
OUT = sys.argv[2]
TITLES = {1: "封面", 2: "痛點與主問題", 3: "三份資料", 4: "統計核心與假設", 5: "資料流程與 R／Python 分工",
          6: "實際操作：報名平台（網頁示範）", 7: "主要結果", 8: "和常見方法比較", 9: "主要發現：局太短",
          10: "測試與驗證", 11: "AI 協作與可重用技能", 12: "修正示例與查核案例",
          13: "結論、限制與成果網站（網頁示範）", 14: "參考資料與授權"}
SEG = [("題目與動機", [1, 2], "0:00–0:40"), ("資料與方法", [3, 4, 5], "0:40–1:40"),
       ("展示與成果", [6, 7, 8, 9], "1:40–3:40"), ("驗證與 AI 協作", [10, 11, 12], "3:40–5:20"),
       ("結論與限制", [13, 14], "5:20–7:00")]
CPS = 4.5
EXTRA = {2: 6, 6: 12, 12: 8, 13: 10}      # 待填句子、切換視窗與點擊
PLACE = {2: "（待補：親身例子）", 12: "（待補：Reflect）"}
def spoken(t): return re.sub(r"【[^】]*】", "", t)
def nchar(t): return len(re.sub(r"[\s，。、：；「」？！（）]", "", t))
dur = {k: round(nchar(spoken(N[k])) / CPS) + EXTRA.get(k, 0) for k in N}
fmt = lambda s: f"{int(s)//60}:{int(s)%60:02d}"

# 講稿.md
lines = ["# 錄影講稿（G29_Slides，14 張）", "",
         "> 依老師「專題影片要求」的五段時間分配排列，用白話寫給沒修過統計的人也聽得懂。錄影前請順過一遍，改成你習慣的說法（老師要求用自己的話解釋，不逐字念稿）。",
         "> 粗體【切到網頁…】是切換畫面的時機；【待 Iris 填】是只有你能寫的部分，簡報上同位置有黃底框。",
         f"> 秒數以每秒約 {CPS} 字估算，切換畫面另加幾秒。講稿也在 pptx 每張的備註欄。", ""]
t = 0
for name, ks, target in SEG:
    seg = sum(dur[k] for k in ks)
    lines += [f"## {name}（建議 {target}；估計 {fmt(t)}–{fmt(t+seg)}）", ""]
    for k in ks:
        lines += [f"### {k}. {TITLES[k]}（約 {dur[k]} 秒）", "", re.sub(r"(【[^】]*】)", r"**\1**", N[k]), ""]
    t += seg
lines.append(f"合計約 {fmt(t)}（課程要求 5–7 分鐘）。")
open(os.path.join(OUT, "講稿.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")

# SRT 初稿：依標點切成短句，時間按字數比例分配
def chunks(text, maxlen=18):
    parts = [p for p in re.split(r"(?<=[，。；：？！])", text) if p.strip()]
    out, buf = [], ""
    for p in parts:
        p = p.strip()
        if len(buf) + len(p) <= maxlen: buf += p
        else:
            if buf: out.append(buf)
            buf = p
    if buf: out.append(buf)
    return [re.sub(r"[，。；：]$", "", c) for c in out]
def ts(s):
    ms = int(round(s * 1000)); return f"{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}"
srt, txt, idx, t = [], [], 1, 0.0
for k in sorted(N):
    text = spoken(N[k]).strip()
    cs = chunks(text)
    if k in PLACE:  # 待補句放在原本的位置（第 2 張在第一句後、第 12 張在最後）
        pos = 1 if k == 2 else len(cs); cs.insert(pos, PLACE[k])
    total = sum(max(nchar(c), 6) for c in cs)
    span = dur[k]
    for c in cs:
        d = span * max(nchar(c), 6) / total
        srt.append(f"{idx}\n{ts(t)} --> {ts(t + d - 0.05)}\n{c}\n"); idx += 1; t += d
    txt.append(f"[{k}] " + text)
open(os.path.join(OUT, "G29_subtitles_draft.srt"), "w", encoding="utf-8").write("\n".join(srt))
open(os.path.join(OUT, "G29_transcript.txt"), "w", encoding="utf-8").write("\n\n".join(txt) + "\n")
print("total", fmt(t))
for name, ks, target in SEG: print(name, target, sum(dur[k] for k in ks), "秒")
