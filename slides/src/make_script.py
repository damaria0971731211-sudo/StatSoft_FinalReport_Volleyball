"""由 notes.json 產生 講稿.md 與秒數估計。用法：python3 make_script.py notes.json ../講稿.md"""
import json, re, sys
N = json.load(open(sys.argv[1], encoding="utf-8"))
TITLES = {1: "標題", 2: "動機", 3: "主問題與門檻", 4: "資料", 5: "模型與 R／Python 分工",
          6: "示範一：報名平台", 7: "正式結果", 8: "為什麼差一點", 9: "七種做法比較",
          10: "模型檢查", 11: "平台用途：門檻、新人、檢定力", 12: "示範二：成果網站與重現",
          13: "AI 協作", 14: "結論"}
CPS = 4.5            # 每秒約 4.5 字（中文口語偏慢的速度）
EXTRA = {2: 8, 6: 12, 12: 10, 13: 12}  # 待填句子、切換視窗與點擊的預留秒數
out, total = [], 0
for k in sorted(N, key=int):
    t = N[k]; spoken = re.sub(r"【[^】]*】", "", t)
    n = len(re.sub(r"[\s，。、：；「」？！（）]", "", spoken))
    sec = round(n / CPS) + EXTRA.get(int(k), 0); total += sec
    body = re.sub(r"(【[^】]*】)", r"**\1**", t)
    out.append(f"## {k}. {TITLES[int(k)]}（約 {sec} 秒）\n\n{body}\n")
head = ("# 錄影講稿（Gxx_Slides，14 張，依報告 v0.4）\n\n"
        "> AI 起草，錄影前請改成自己的口吻。粗體【切到網頁…】是切換畫面的時機；"
        "【待 Iris 填】是只有你能寫的部分，簡報上同位置有黃底框，填好後把黃框文字換掉。"
        f"以每秒約 {CPS} 字估算，切換畫面另加幾秒。講稿也放在 pptx 每張的備註欄。\n\n")
m, s = divmod(total, 60)
open(sys.argv[2], "w", encoding="utf-8").write(head + "\n".join(out) + f"\n合計約 {m} 分 {s:02d} 秒（課程要求 5–7 分鐘）。\n")
print(total, f"{m}:{s:02d}")
