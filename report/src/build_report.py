# -*- coding: utf-8 -*-
"""產生期末報告 G09_Report.docx。執行：python build_report.py --toc（需 soffice、pdftotext，算目錄頁碼）後再跑一次 python build_report.py。
【...】標記會以黃色底色標示，代表待曾琍婕填寫、待更新或屬於推測的內容。"""
import re, os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_TAB_ALIGNMENT
import subprocess, sys, tempfile, shutil
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FIG = os.path.join(ROOT, "figures")
OUT = os.path.join(ROOT, "G09_Report.docx")
CJK = "Microsoft JhengHei"   # Windows 有；其他系統會自動替代
LAT = "Calibri"

import json
PROJ = os.path.dirname(ROOT)
def J(*p): return json.load(open(os.path.join(PROJ, *p), encoding="utf-8"))
MC = J("model-compare", "results", "summary.json")      # 5.2 模型比較
SE = J("sensitivity", "results", "summary.json")        # 5.3 敏感度
def f2(x): return f"{x:.2f}"
def f3(x): return f"{x:.3f}"
def ci(v, fmt=f2): return f"{fmt(v[0])}～{fmt(v[1])}"

doc = Document()
sec = doc.sections[0]
sec.page_height, sec.page_width = Cm(29.7), Cm(21.0)
sec.left_margin = sec.right_margin = Cm(2.0)
sec.top_margin, sec.bottom_margin = Cm(1.8), Cm(1.8)

def set_font(run, size=None, bold=None, color=None):
    run.font.name = LAT
    rpr = run._element.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = OxmlElement("w:rFonts"); rpr.append(rf)
    rf.set(qn("w:eastAsia"), CJK); rf.set(qn("w:ascii"), LAT); rf.set(qn("w:hAnsi"), LAT)
    if size: run.font.size = Pt(size)
    if bold is not None: run.bold = bold
    if color: run.font.color.rgb = RGBColor.from_string(color)

st = doc.styles["Normal"]
st.font.name = LAT; st.font.size = Pt(10)
st.element.rPr.rFonts.set(qn("w:eastAsia"), CJK)
st.paragraph_format.space_after = Pt(3)
st.paragraph_format.line_spacing = 1.15
for name, sz in (("Heading 1", 15), ("Heading 2", 12.5), ("Heading 3", 11)):
    h = doc.styles[name]; h.font.name = LAT; h.font.size = Pt(sz); h.font.bold = True
    h.font.color.rgb = RGBColor(0x1F, 0x3A, 0x5F)
    rpr = h.element.get_or_add_rPr(); rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = OxmlElement("w:rFonts"); rpr.append(rf)
    rf.set(qn("w:eastAsia"), CJK); rf.set(qn("w:ascii"), LAT); rf.set(qn("w:hAnsi"), LAT)
    h.paragraph_format.space_before = Pt(10 if name == "Heading 1" else 7)
    h.paragraph_format.space_after = Pt(4)
    if name == "Heading 1":
        ppr = h.element.get_or_add_pPr(); bd = OxmlElement("w:pBdr"); b = OxmlElement("w:bottom")
        for k, v in (("val", "single"), ("sz", "6"), ("space", "2"), ("color", "1F3A5F")): b.set(qn("w:" + k), v)
        bd.append(b); ppr.append(bd)

TOK = re.compile(r"(【[^】]*】|\*\*[^*]+\*\*)")
def add_runs(p, text, size=None):
    for part in TOK.split(text):
        if not part: continue
        if part.startswith("【"):
            r = p.add_run(part); set_font(r, size, bold=True, color="7A4B00")
            r.font.highlight_color = WD_COLOR_INDEX.YELLOW
        elif part.startswith("**"):
            r = p.add_run(part[2:-2]); set_font(r, size, bold=True)
        else:
            r = p.add_run(part); set_font(r, size)
    return p

def P(text, size=None, align=None, indent=True):
    p = doc.add_paragraph()
    if align: p.alignment = align
    add_runs(p, text, size); return p
HEADS = []; _IN_BODY = [False]
def H(text, lvl=1):
    if text.startswith("1　"): _IN_BODY[0] = True
    if _IN_BODY[0] and lvl <= 2 and not text.startswith("附錄 ") and text != "附錄": HEADS.append((text, lvl))
    if text == "附錄": HEADS.append((text, 1))
    return doc.add_heading(text, level=lvl)
def B(items, style="List Bullet"):
    for t in items:
        p = doc.add_paragraph(style=style); add_runs(p, t)
        p.paragraph_format.space_after = Pt(2)

def shade(cell, hexcolor):
    tcPr = cell._element.get_or_add_tcPr(); s = OxmlElement("w:shd")
    s.set(qn("w:val"), "clear"); s.set(qn("w:color"), "auto"); s.set(qn("w:fill"), hexcolor); tcPr.append(s)

CNT = {"表": 0, "圖": 0, "附表": 0, "附圖": 0}
NUMRE = re.compile(r"^(附表|附圖|表|圖) ?[A-Z]?\d+　")
def num(caption):
    m = NUMRE.match(caption or "")
    if not m: return caption
    k = m.group(1); CNT[k] += 1
    tag = f"{k} {CNT[k]}"
    return "**" + tag + "**　" + caption[m.end():]

def three_line(t):
    tblPr = t._element.tblPr; bd = OxmlElement("w:tblBorders")
    for edge, val, sz in (("top", "single", "12"), ("bottom", "single", "12"), ("left", "nil", "0"), ("right", "nil", "0"),
                          ("insideH", "single", "2"), ("insideV", "nil", "0")):
        e = OxmlElement("w:" + edge); e.set(qn("w:val"), val); e.set(qn("w:sz"), sz); e.set(qn("w:space"), "0")
        e.set(qn("w:color"), "1F3A5F" if edge in ("top", "bottom") else "BFC8D2"); bd.append(e)
    old = tblPr.find(qn("w:tblBorders"))
    if old is not None: tblPr.remove(old)
    tblPr.append(bd)

def cell_border(cell, **edges):
    tcPr = cell._element.get_or_add_tcPr(); b = OxmlElement("w:tcBorders")
    for edge, (val, sz, color) in edges.items():
        e = OxmlElement("w:" + edge); e.set(qn("w:val"), val); e.set(qn("w:sz"), sz); e.set(qn("w:color"), color); b.append(e)
    tcPr.append(b)

def BOX(title, items):
    t = doc.add_table(rows=1, cols=1); t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = t.cell(0, 0); shade(c, "EEF3F8"); c.width = Cm(16.6)
    cell_border(c, left=("single", "24", "1F3A5F"), top=("nil", "0", "auto"), bottom=("nil", "0", "auto"), right=("nil", "0", "auto"))
    p = c.paragraphs[0]; add_runs(p, "**" + title + "**", 10.5); p.runs[0].font.color.rgb = RGBColor(0x1F, 0x3A, 0x5F)
    for i, it in enumerate(items, 1):
        q = c.add_paragraph(); add_runs(q, f"**{i}.** " + it, 9.5)
        q.paragraph_format.left_indent = Cm(0.5); q.paragraph_format.first_line_indent = Cm(-0.5); q.paragraph_format.space_after = Pt(2)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)

def T(rows, widths=None, caption=None, size=9):
    caption = num(caption)
    if caption:
        c = doc.add_paragraph(); add_runs(c, caption, 9.5); c.runs[0].bold = True
        c.paragraph_format.keep_with_next = True
    t = doc.add_table(rows=len(rows), cols=len(rows[0])); t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    three_line(t)
    for i, row in enumerate(rows):
        for j, val in enumerate(row):
            cell = t.cell(i, j); cell.text = ""
            p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(0); p.paragraph_format.line_spacing = 1.1
            add_runs(p, str(val), size)
            if i == 0:
                for r in p.runs: r.bold = True
                cell_border(cell, bottom=("single", "6", "1F3A5F"))
            if widths: cell.width = Cm(widths[j])
    doc.add_paragraph().paragraph_format.space_after = Pt(0)
    return t

def F(path, width_cm, caption):
    caption = num(caption)
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(os.path.join(FIG, path), width=Cm(width_cm))
    c = doc.add_paragraph(); add_runs(c, caption, 8.5); c.alignment = WD_ALIGN_PARAGRAPH.LEFT
    for _r in c.runs:
        if not _r.bold and _r.font.highlight_color is None: _r.font.color.rgb = RGBColor(0x44, 0x4B, 0x55)
    c.paragraph_format.space_after = Pt(8)

DEFER = []
DEFER_T = []
def FD(path, width_cm, caption):
    DEFER.append((path, width_cm, caption))

def page_field(par):
    r = par.add_run(); set_font(r, 9)
    for tag, txt in (("begin", None), (None, "PAGE"), ("end", None)):
        if tag:
            e = OxmlElement("w:fldChar"); e.set(qn("w:fldCharType"), tag); r._element.append(e)
        else:
            e = OxmlElement("w:instrText"); e.set(qn("xml:space"), "preserve"); e.text = txt; r._element.append(e)

# ---------------- 封面（不計頁數） ----------------
sec.different_first_page_header_footer = False
for _ in range(5): doc.add_paragraph()
P("115-1 程式設計與統計軟體　期末專題書面報告", 13, WD_ALIGN_PARAGRAPH.CENTER)
P("**跨球館排球實力評分與報名平台**", 22, WD_ALIGN_PARAGRAPH.CENTER)
P("用累積比賽結果校正自報程度，支援報名門檻與分隊", 13, WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph()
P("組別：G09（第 09 組）　　成員：金融三　113302005　曾琍婕", 11, WD_ALIGN_PARAGRAPH.CENTER)
P("成果路線：生活與研究工具路線（含模擬）", 11, WD_ALIGN_PARAGRAPH.CENTER)
P("授課教師：吳漢銘　　國立政治大學統計學系", 11, WD_ALIGN_PARAGRAPH.CENTER)
P("版本：定稿候選 v1.0-rc（2026-12-17）　　定稿期限：2026-12-18 23:59", 11, WD_ALIGN_PARAGRAPH.CENTER)
P("GitHub：github.com/damaria0971731211-sudo/StatSoft_FinalReport_Volleyball（交件版本 tag final-v1.0；內容 commit 18060da）", 9.5, WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph()

def pgnum(section, fmt, start=1):
    sp = section._sectPr; e = sp.find(qn("w:pgNumType"))
    if e is None: e = OxmlElement("w:pgNumType"); sp.append(e)
    e.set(qn("w:fmt"), fmt); e.set(qn("w:start"), str(start))

def head_foot(section):
    section.different_first_page_header_footer = False
    section.header.is_linked_to_previous = False; section.footer.is_linked_to_previous = False
    hp = section.header.paragraphs[0]; hp.text = ""
    r = hp.add_run("跨球館排球實力評分與報名平台\t\tG09｜115-1 程式設計與統計軟體期末專題"); set_font(r, 8, color="5B6573")
    ppr = hp._p.get_or_add_pPr(); bd = OxmlElement("w:pBdr"); b = OxmlElement("w:bottom")
    for k, v in (("val", "single"), ("sz", "4"), ("space", "1"), ("color", "BFC8D2")): b.set(qn("w:" + k), v)
    bd.append(b); ppr.append(bd)
    fp = section.footer.paragraphs[0]; fp.text = ""; fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    page_field(fp)

# ---------------- 前置頁：摘要、主要發現、目錄（不計入正文頁數） ----------------
front = doc.add_section(WD_SECTION.NEW_PAGE); head_foot(front); pgnum(front, "lowerRoman")
H("摘要")
P("**背景與目的**　政大體育館排球野場與校外球館臨打多由報名者自選程度，自評誤差使分隊失衡、比賽一面倒。本研究檢驗：以跨球館累積的比賽結果估計球員實力，是否比自報程度更準確地分級球員，並使分隊更均衡。")
P("**資料與方法**　以逐球 Bradley–Terry 模型結合自報程度先驗與球館隨機效果，採經驗貝氏估計實力與 95% 區間（R）；以 Python 實作模擬器、報名門檻與分隊最佳化。DataVolley 範例比賽（127 球）用於校準，德國排球甲級聯賽 6,330 局用於樣本外驗證，4 館、150 人、8 週的模擬資料（真值已知）用於回答主問題。成功門檻於看結果前鎖定：Spearman 至少高 0.05，每局平均分差至少少 0.2 分，以 1,000 份新種子資料的 95% 區間下限判定。")
P("**結果**　評分與真實實力的 Spearman 比自報高 0.188（95% CI 0.185–0.191），達門檻；依評分分隊的每局平均分差比自報蛇形分隊少 0.263 分（95% CI 0.180–0.345），方向一致但區間下限未達 0.2，主問題依事先規則判定不成立。與 Elo、Glicko 等六種做法比較，主模型的排序與預測均最佳。敏感度分析顯示分隊效果主要取決於比賽長度：25 分局改善 0.54 分，15 分局僅 0.20 分。德甲後驗預測檢查顯示真實比賽比「每球獨立」假設更接近。")
P("**結論**　跨館評分能可靠地改善分級與報名門檻；分隊均衡的改善在野場短局下幅度小，需以「晚」為單位的跨館實驗確認。")
P("**關鍵詞**　Bradley–Terry 模型；經驗貝氏；自評偏誤；分隊最佳化；確認性模擬研究", 9.5)
doc.add_paragraph().paragraph_format.space_after = Pt(0)
BOX("主要發現", [
  "**分級成立**：評分的排序準確度比自報高 0.188（Spearman，95% CI 0.185–0.191），遠超事先門檻 0.05；在基準與 10 種敏感度情境下都成立（區間下限皆 ≥ 0.078）。",
  "**分隊未達門檻**：每局平均分差少 0.263 分，95% 區間下限 0.180 低於門檻 0.2，依事先規則主問題不成立，門檻未事後更改。",
  "**關鍵在比賽長度**：25 分局時分隊改善 0.54 分，野場常用的 15 分局只有 0.20 分；短局讓實力差來不及反映在比分上。",
  "**自報仍有價值**：完全不用自報的模型 Spearman 僅 0.594，低於只看自報；自報是有效的先驗，比賽結果用來修正它。",
])
H("目錄")
TOC = {}
_tp = os.path.join(HERE, "toc_pages.json")
if os.path.exists(_tp): TOC = json.load(open(_tp, encoding="utf-8"))
TOC_SLOT = doc.add_paragraph()

body = doc.add_section(WD_SECTION.NEW_PAGE); head_foot(body); pgnum(body, "decimal", 1)

# ---------------- 1 動機與問題 ----------------
H("1　動機與問題")
H("1.1　使用者與痛點", 2)
P("使用者是在各家球館報名臨打的排球愛好者，以及負責分級、分隊的球館管理者。需求來自作者本人的觀察，沒有做正式訪談：")
B(["**實力不均**：政大野場一晚約 4–6 隊、每隊 4–6 人，分隊後強者集中時比賽一面倒，大家體驗都差。",
   "**自報程度不準**：校外球館多半讓報名者自建檔案、自選級別；即使有分級，仍常有高估或低估。",
   "**紀錄不互通**：每館各自分級，A 館的紀錄到 B 館不算數，而且各館的「中級」標準不同。"])
P("**作者的親身經驗**：我很常去外面報名臨打，也常在學校體育館打球，時常發現明明場次標註了程度，來的人程度還是差很多。我因此想到，即使有排球程度的分類，大家還是常誤解自己的程度。能不能做一個網站，同時匯聚報名、分隊和數據統計，讓整個球場的程度分配更均衡，比賽有更多來回？")
H("1.2　主問題與事先成功門檻", 2)
P("**主問題（唯一一項）**：球員在多家球館累積比賽結果後算出的評分，是否比自報程度更準確地分級球員，並讓分隊更均衡？")
P("門檻在看正式結果前寫入提案，不看結果再挑：")
T([["指標", "比較對象", "事先門檻", "判定規則"],
   ["分級準確度：與真實實力的 Spearman 相關", "評分 vs 自報程度", "評分至少高 0.05", "95% 區間下限達門檻＝成立；區間含 0＝不成立；其餘＝方向一致但未達門檻"],
   ["分隊均衡度：每局平均絕對分差（分）", "依評分最佳化分隊 vs 依自報蛇形分隊", "評分分隊至少少 0.2 分", "同上"]],
  widths=[4.2, 3.8, 3.0, 5.6], caption="表 1　主問題的指標、比較基準與事先門檻")
P("門檻已於 2026-11-26 經作者確認並鎖定。程式開發期間用預試種子跑出的結果一律列為**探索性**；正式判定改用事先記錄、未用過的新種子重複 1,000 次：第 k 次用種子 20261218000＋k（k＝1 至 1,000），結果見 5.1 節。其餘問題（球館校正、冷啟動、報名門檻錯誤率、實驗檢定力、搭檔默契）為**支持分析**，用來解釋主結果為何成立或不成立，不另外宣稱「通過」。")
H("1.3　相關研究", 2)
P("**評分系統**。成對比較模型始於 Bradley 與 Terry [2]。西洋棋的 Elo 系統 [14] 可以看成它的線上版本：每場比賽後依「實際結果減預期結果」調整分數。Glicko [3] 為每人加上評分的不確定度，打得越少更新越大；TrueSkill [15] 再把對象擴充到多人隊伍，用近似推論更新每位隊員。本專題的線上更新（3.1 節）和 Glicko、TrueSkill 屬於同一類做法，批次模型則改成經驗貝氏階層結構，讓自報程度與主場球館進入先驗，而不是只當起始分數。打得少的人向同程度者的平均靠攏，這種收縮的道理和 Efron 與 Morris [16] 用棒球打擊率示範的 Stein 估計相同。")
P("**自評偏誤**。Kruger 與 Dunning [17] 的實驗顯示能力較低的人傾向高估自己。模擬器中「實力越弱、高估越多」的設定方向依此而來，但幅度是假設值，不是從排球資料估出來的。")
P("**排球的機率模型**。Ferrante 與 Fonseca [18] 假設每一球獨立、得分機率固定，推導出贏局機率與一局的期望長度，並以義大利聯賽檢驗；本專題 3.1 節的概似用的是同一個假設，所以第 5.4 節特別拿德甲比分檢查它。Ntzoufras 等人 [19] 用貝氏模型預測聯賽的局數差，對象是固定的隊伍。野場和臨打的隊伍每晚重新組成，必須先估「個人」再組合成隊伍，這是本專題和既有排球模型最大的不同。")
H("1.4　範圍", 2)
P("願景是全台球館共用的平台，但本學期只交付「統計引擎＋4 館模擬示範網頁」。必做：多球館模擬器、R 跨館貝氏實力模型、Python 門檻與分隊、評分與自報的模擬比較、GitHub Pages 網頁。不做：真實帳號、後端資料庫、球館系統串接、金流、真實球員資料與現場記錄。")

# ---------------- 2 資料蒐集 ----------------
H("2　資料蒐集")
P("主問題需要「真實實力」才能判斷誰分得準，但真實世界看不到真實實力，所以資料策略是：用公開比賽校準與檢驗模型，用已知真值的模擬資料回答主問題。本專題走生活與研究工具路線（含模擬），指引對此路線評的是參數來源、至少 2 種測試情境、模擬輸出與試用紀錄。作者無法在現場記錄野場比分，因此不蒐集任何個人資料，改以兩份彼此獨立的公開資料加一份模擬資料。「以模擬＋公開資料取代真實野場資料」已於 2026-11-26 向老師詢問，老師回覆可以這樣做。")
T([["編號", "資料與來源", "授權", "期間／樣本", "用途"],
   ["D1", "DataVolley 範例比賽檔（R 套件 openvolley/datavolley）", "MIT", "2015 斯洛維尼亞青年女子組決賽，1 場、127 球", "校準模擬器：攻擊得分 .290、失誤 .071、被攔 .043；發球得分與失誤各 .141；每球 29 秒"],
   ["D2", "德國排球甲級聯賽每局比分（R 套件 volleystat，commit c385865；原始資料 volleyball-bundesliga.de）", "CC0", "2013/14–2018/19 男女聯賽，12 個聯賽×球季，6,330 局", "實力模型樣本外驗證；借實力離散程度；與模擬器比較每局分差分布"],
   ["D3", "多球館模擬資料（本專題 platform_sim.py，種子 20261126）", "自行產生", "4 館、150 人、8 週、128 時段、772 局", "回答主問題與支持分析；含真值（truth/）只供驗證"]],
  widths=[1.2, 5.0, 1.4, 4.0, 5.0], caption="表 2　資料清單（D1、D2 於 2026-11-26 下載並存入 repo；檔案 SHA-256 記於 repo 根目錄 SHA256SUMS.txt）")
P("**整合方式**。三份資料以「實力差 → 每球得分機率」這個共同機制連接：(1) 用 D1 的逐球紀錄設定模擬器的基準得分機率；(2) 把 D2 每支隊伍當成一位「球員」，以同一個模型用上半季預測下半季，檢查模型在真實比分上是否可信；(3) 比較德甲與模擬的每局分差分布（交叉驗證，見 5.4 節）。")
P("**模擬設計（合成資料標示）**。D3 有 4 家球館：V01 政大野場（週一至四 18:00–19:30、22:00–23:30；4 隊以下打 20 分、5–6 隊打 15 分，規則由作者提供），其餘 3 館為虛構（市區付費臨打、限自報 ≥4 級的進階場、限 ≤3 級的新手友善館）。真實實力 θ 隨球齡增加；自報程度＝θ＋主場自評文化 α＋0.30＋0.20·男性－0.06·(球齡－3)－0.20·θ＋N(0, 0.6²)，再切成 1–5 級。預設 10% 球員會跨館，只有 17 人實際在 2 館以上出賽。每局逐球模擬發球、接發、攻擊、攔網與防守。實力效果、默契、自評偏誤、跨館比例等都是**假設**，以敏感度分析處理。資料字典見 volley-sim/README.md。")
P("**品質紀錄**。模擬資料無缺失值；連接鍵為 game_id、session_id＋team、player_id。可見資料（data/）與真值（truth/）分開存放，模型只讀前者。模擬後攻擊得分率 0.30、發球得分率 0.17，與 D1 基準接近。D1 只有一場青年正式比賽，D2 是職業聯賽，兩者程度都遠高於野場，所以只借「分布形狀與相對差距」，不直接當野場數值。")

# ---------------- 3 方法與假設 ----------------
H("3　方法與假設")
H("3.1　逐球 Bradley–Terry 模型（R）", 2)
P("把一局看成很多次「球」，A 隊每球得分機率 p 滿足 logit(p) ＝ θ̄_A － θ̄_B ＋ δ(n_A － n_B)，θ̄ 為隊員實力平均，δ 為人數差效果。若每球獨立且機率相同，「先到目標分且領先 2 分」的停止規則不影響概似，概似與二項分布 p^a(1－p)^b 成正比，因此只需要每局名單與比分，不需逐球紀錄。")
P("**先驗與收縮**：θ_i ~ N(α_{h(i)} ＋ β(自報_i － 3), σ²)，α_v ~ N(0, σ_v²)。h(i) 是主場球館；自報程度當先驗平均，打得少的人被拉向同程度者的平均，打得多的人主要由比賽決定。球館不進比賽式（同一局兩隊同館，館效果相消），只透過先驗影響；各館能否放上同一把尺，取決於跨館的「橋接球員」。β、σ、σ_v 由資料估計：給定變異數，以 Newton 法求後驗眾數，再以 Laplace 近似的邊際概似最大化（經驗貝氏）；95% 區間＝MAP ± 1.96×後驗標準差。只用 base R 與 Matrix，程式在 r-rating-model/R/platform_model.R。")
P("**線上更新**：平台不可能每局重跑整個模型，另寫一個每局即時更新的常態近似（假設密度濾波，與 Glicko 同一家族），每人只存平均與變異數，並與批次模型比較。")
H("3.2　替代做法與評估方式", 2)
P("只和自報比較，回答不了「為什麼不直接用 Elo」。因此在同一批資料上比較 7 種做法：(S) 只看自報；(E) Elo 每球版；(G) Glicko-1；(O) 本專題的線上更新；(B0) Bradley–Terry 批次估計但不用自報；(B1) 加自報先驗；(B2) 再加球館隨機效果（本專題主模型）。E 與 G 的起始分數同樣依自報設定，K 值、RD 等超參數在訓練期以 log loss 選出，避免基準方法因為沒調參而吃虧。")
P("評估依時間切分：每份資料前 6 週當訓練期估評分，後 2 週當測試期，只用過去預測未來，符合指引「時間資料按時間評估」的要求。指標分三類：(1) 排序，和真實實力的 Spearman；(2) 預測，測試期每局勝負的 log loss 與 Brier 分數，兩者都是嚴格適當評分規則 [21]，模型必須報出誠實的機率才拿得到好分數；(3) 用途，拿各做法的評分做分隊後，最強與最弱隊的真實強度差，以及每局平均分差。")
H("3.3　報名門檻（Python）", 2)
P("某場次限真實實力 θ ≥ c。對每位報名者檢定 H0：未達門檻。放行＝拒絕 H0，因此**誤放（未達標卻放行）為型一錯誤**，受害的是同場球友；**誤擋（達標卻被擋）為型二錯誤**，受害的是本人。以常態共軛貝氏更新算 P(θ ≥ c | 自報, 比賽紀錄)：先驗為同一自報等級者的實力分布，每打一局精度增加 0.044（校準自 R 模型的標準誤）。用 ROC 比較三種選門檻準則：Youden 指數、誤放率 ≤ 5%、誤放成本為誤擋 2 倍。")
H("3.4　分隊與實驗設計（Python）", 2)
P("三種分隊法：隨機、自報程度蛇形選秀（現況）、評分最佳化（蛇形起點＋兩兩交換局部搜尋，縮小最強與最弱隊的平均實力差，並盡量每隊有舉球員）。同一晚三種方法使用同一份名單與同一串比賽亂數（共同隨機數），以配對差與 bootstrap 95% 信賴區間比較。另外考慮真實球館一晚只能用一種方法，以「晚」為分析單位做檢定力分析（含 ANCOVA 調整隊數與人數），並以 A/A 測試檢查若誤把「局」當獨立樣本會怎樣。")
H("3.5　主要假設與檢查方式", 2)
T([["假設", "檢查或處理"],
   ["每球獨立、機率相同", "德甲資料的後驗預測檢查（5.4 節）：真實比賽比模型預期更接近，略不成立；列為限制"],
   ["隊伍實力＝個人平均", "Python 模擬器用逐球攻防（舉球、接發、防守者實力各自作用），機制不同，當作模型設定錯誤的考驗"],
   ["實力在學期內不變", "線上更新已預留漂移參數，本學期未分析，列為限制（第 7 章）"],
   ["自報誤差大小影響結論", "自報雜訊、評分誤差、實力離散度、搭檔效果等 9 種情境敏感度分析"],
   ["經驗貝氏把變異數估計當已知", "自寫 HMC 做完整貝氏，比對點估計與區間（5.4 節）；以模擬檢查 95% 區間涵蓋率"],
   ["模型結論依賴模擬器設定", "主問題的敏感度分析：改變自報雜訊、跨館比例、累積週數、比賽分數與得分敏感度（5.3 節）"]],
  widths=[5.0, 11.6], caption="表 3　模型假設與檢查")
H("3.6　模擬研究的設計", 2)
P("依 Morris 等人 [9] 建議的 ADEMP 架構交代模擬研究，並對每個模擬估計值報告蒙地卡羅標準誤（MCSE），讓讀者分得出差異是方法造成的，還是重複次數不夠造成的。")
T([["項目", "本專題的設定"],
   ["目的（Aims）", "比較評分與自報在分級與分隊上的表現；找出結論在哪些假設下會改變"],
   ["資料產生（Data）", "platform_sim.py：4 館、150 人、8 週，逐球攻防引擎（參數由 D1 校準）；確認性種子 20261218000＋k；敏感度情境另用種子 20261210000＋1000×情境＋k"],
   ["估計目標（Estimands）", "評分與自報各自和真實實力的 Spearman 差；同一晚兩種分隊的每局平均分差之差"],
   ["方法（Methods）", "7 種評分做法（3.2 節）；3 種分隊法（3.4 節）"],
   ["表現指標（Performance）", "平均與 bootstrap 95% 區間、MCSE、門檻判定；預測另看 log loss、Brier、命中率"]],
  widths=[3.6, 13.0], caption="表 4　模擬研究的 ADEMP 設定", size=8.5)

# ---------------- 4 系統流程 ----------------
H("4　系統流程與 R／Python 分工")
P("第 3 章的方法分散在 R 與 Python 兩套程式中，本章說明資料怎麼在兩者之間流動，以及使用者在平台上會看到什麼。")
F("fig1_flow.png", 11.0, "圖 1　資料與分析流程。實線為資料流，虛線為驗證或交叉檢查；R 與 Python 以 CSV 銜接（ratings.csv 欄位：player、theta、se、level、sets、n_venues）。網站版流程圖見 mermaid/02_analysis_flow。")
P("**Python**：模擬器（volley-sim/platform_sim.py）產生可見資料與真值；volleysplit 套件負責報名、門檻（threshold.py）、分隊（teaming.py）、實驗設計（design.py）與瀏覽器試用頁 web/split.html（以 Pyodide 在瀏覽器執行，不需伺服器）。**R**：讀取公開資料與模擬資料，估計跨館實力模型並輸出 ratings.csv、做冷啟動與跨館模擬研究、產生 report.html 與 platform_report.html。另以 Python 的 volley-sim 引擎重跑分隊比較（crosscheck.py），確認結論不是單一模擬器的簡化造成。")
P("**使用者看到的流程**：建立檔案（代號、自報程度、常去球館）→ 報名某館某場 → 系統以 P(達標) 決定放行、待定或擋下 → 依評分分隊並顯示預測勝率 → 比賽後更新評分與區間。圖 2 是報名步驟的畫面：新人 P05 自報中階、還沒打過，宵夜場要求估計實力 ≥ 0.4，系統算出達標機率約 15%，建議改報晚餐場。")
F("fig_platform.png", 10.0, "圖 2　報名平台示範畫面（模擬示範，非真實球員）。球員 P05：自報中階、0 局，估計實力 −0.213（logit 尺度）；宵夜場門檻為估計實力 ≥ 0.4，達標機率＝Φ((估計－門檻)÷SE)。資料：D3 模擬平台 demo 名單。來源：網站 platform/gemini/（Gemini Canvas 產生、作者修改），2026-12-03 截圖。")

# ---------------- 5 結果 ----------------
H("5　結果")
P("本章先回答主問題（5.1），再用模型比較、敏感度分析與模型診斷說明這個答案有多可靠（5.2–5.4），最後是五項支持分析，解釋評分在平台各功能上的表現與限制（5.5–5.9）。")
H("5.1　主問題：分級準確度成立，分隊均衡度未達門檻", 2)
F("fig_conf.png", 12.0, "圖 2　確認性重跑（D3 多館模擬，1,000 份新種子資料，種子 20261218000＋k）。左：每份資料中評分與自報各自和真實實力的 Spearman 之差；右：同一晚名單、同一串比賽亂數下，自報蛇形減評分分隊的每局平均絕對分差（分）。點與文字為 1,000 份的平均與 95% 區間，虛線為事先門檻。來源：confirmatory/。")
T([["指標", "評分", "自報（蛇形）", "差（95% CI）", "事先門檻", "判定"],
   ["分級準確度：與真實實力的 Spearman", "0.857", "0.669", "＋0.188（0.185～0.191）", "≥ 0.05", "成立"],
   ["分隊均衡度：每局平均絕對分差（分）", "4.96", "5.22", "少 0.263（0.180～0.345）", "至少少 0.2", "方向一致但未達門檻"],
   ["主問題（兩項都須成立）", "", "", "", "", "不成立"]],
  widths=[4.6, 1.5, 1.8, 3.6, 2.0, 3.3], caption="表 4　主問題的確認性判定（D3 模擬 1,000 份，種子 20261218000＋k；門檻與判定規則 2026-11-26 鎖定，未因結果更改。來源：confirmatory/results/summary.json）", size=8.5)
P("分級準確度在 1,000 份中有 999 份超過 0.05，結論穩定。分隊均衡度只有 49% 的資料差距超過 0.2 分；每份資料只模擬一晚，單晚的分差隨機性很大（右圖分布橫跨 ±4 分）。評分分隊確實把最強與最弱隊的真實強度差從 0.78 縮到 0.53，但野場只打 15 或 20 分，這個改善換算成分差只有約四分之一分，區間下限 0.18 差一點未達門檻。兩項差值的蒙地卡羅標準誤分別為 0.0014 與 0.042：分級的結論遠離門檻，分隊的平均 0.263 則離門檻只有 1.5 個標準誤，1,000 份資料的精度不足以分辨它是否真的超過 0.2（若真值就是 0.263，約需 1,700 份才能讓區間下限過門檻）。依事先規則，本報告不宣稱主問題成立，也不追加重跑；較審慎的解讀是：**評分在「判斷誰比較強」上明顯勝過自報，但「讓比賽更接近」的效果小，需要更多晚的資料才能確認**（5.3 節與 5.8 節）。")


def _mci(m, k, d=False, fmt=f3, neg=False):
    v = (MC["diff_vs_B2"][m] if d else MC["methods"][m])[k]
    a, lo, hi = v["mean"], v["ci"][0], v["ci"][1]
    if neg: a, lo, hi = -a, -hi, -lo
    return f"{fmt(a)}（95% CI {fmt(lo)}～{fmt(hi)}）"
MC2_TEXT = (
  f"**排序**：主模型 B2 的 Spearman 為 {f3(MC['methods']['B2']['rho']['mean'])}，比最強的現成方法 Elo（起點同樣依自報）高 {_mci('E','rho',True)}，"
  f"在 {MC['diff_vs_B2']['E']['win_rho']:.0%} 的資料中排得較準；Glicko-1 只有 {f3(MC['methods']['G']['rho']['mean'])}。"
  f"不用自報先驗的 B0 只有 {f3(MC['methods']['B0']['rho']['mean'])}，比只看自報（{f3(MC['methods']['S']['rho']['mean'])}）還低：6 週的比賽量不足以單靠比分排好所有人，自報是有用的起點，評分的價值在於修正它，而不是取代它。"
  f"B1 與 B2 幾乎相同（差 {_mci('B1','rho',True)}），球館效果在 D3 上沒有額外幫助，原因見 5.5 節。"
  f"**預測**：B2 的測試期 log loss {f3(MC['methods']['B2']['logloss']['mean'])}，比 Elo 低 {_mci('E','logloss',True,neg=True)}，比只看自報低 {f3(-MC['diff_vs_B2']['S']['logloss']['mean'])}。"
  f"批次模型之間差距的絕對值小，因為兩週後的單局勝負本身就很難預測（擲硬幣為 0.693）。"
  f"**分隊**：用 B2 分隊，最強與最弱隊的真實強度差 {f2(MC['methods']['B2']['spread']['mean'])}，自報蛇形 {f2(MC['snake']['spread']['mean'])}，Elo {f2(MC['methods']['E']['spread']['mean'])}；"
  f"換成每局分差，B2 比自報蛇形少 {_mci('snake','margin',True,fmt=f2)} 分，但和 Elo、線上更新之間的差異都在雜訊範圍內。"
  f"綜合三類指標，B2 在三類指標都排第一或並列第一；線上更新（O）排序只差 {f3(MC['diff_vs_B2']['O']['rho']['mean'])}，又不必每局重跑整個模型，適合平台即時顯示，每晚再以 B2 批次重估。"
)


_c = {c["name"]: c for c in SE["conditions"]}
def _g(n, k="margin_gain"):
    v = _c[n][k]; return f"{f2(v['mean'])}（{f2(v['ci'][0])}～{f2(v['ci'][1])}）"
_nc = {x["nights"]: x for x in SE["nights_curve"]}
SE_TEXT1 = (
  "確認性判定只回答「在事先設定下是否過門檻」。這一節改問：結論在哪些假設下會改變？分析是探索性的，不改變 5.1 節的判定，也不用來挑選比較有利的設定。"
  "先檢查重現性：用同樣的種子重產前 200 份資料、重估模型、重做第 1 晚分隊，與確認性的逐份結果完全相同（最大差 "
  f"{SE['reproduce_confirmatory_first200']['max_abs_diff_margin_gain']:.0f}）。"
  "接著改兩類設定：資料產生的假設（自報雜訊、跨館比例、累積週數，各 40 份新資料），以及評估方式（比賽目標分、每球得分對實力差的敏感度 k，沿用同一批 200 份資料）。每份資料改評估 8 晚，降低單晚雜訊。"
)
SE_TEXT2 = (
  f"**分級準確度在所有情境都過門檻**：自報越準，評分的優勢越小（自報雜訊 0.3 時差 {_g('report_sd_0.3','d_rho')}），自報越不準優勢越大（0.9 時 {_g('report_sd_0.9','d_rho')}）；"
  f"只累積 4 週時差 {_g('weeks_4','d_rho')}，12 週時 {_g('weeks_12','d_rho')}。此結果與預期一致：自報本身越可靠、比賽資料越少，評分能修正的空間越小。"
  f"**分隊均衡度主要取決於比賽怎麼打，而不是資料怎麼來**。評估 8 晚時，基準設定的改善為 {_g('baseline')} 分；單晚評估時每份資料的標準差 {_nc[1]['sd_per_rep']:.2f} 分，8 晚降到 {_nc[8]['sd_per_rep']:.2f} 分，說明 5.1 節的寬區間主要來自單晚雜訊。"
  f"改變自報雜訊、跨館比例與週數，改善落在 {min(_c[n]['margin_gain']['mean'] for n in ('report_sd_0.3','report_sd_0.9','cross_0.03','cross_0.30','weeks_4','weeks_12')):.2f}～{max(_c[n]['margin_gain']['mean'] for n in ('report_sd_0.3','report_sd_0.9','cross_0.03','cross_0.30','weeks_4','weeks_12')):.2f} 分，40 份資料的區間都跨過 0.2。"
  f"影響最大的是比賽長度與得分敏感度：全部打 25 分時改善 {_g('target_25')} 分，k＝0.7 時 {_g('rally_k_0.7')} 分，都明確超過門檻；全部打 15 分時只有 {_g('target_15')} 分，k＝0.35 時 {_g('rally_k_0.35')} 分。"
  "一局越長、實力差越能反映在比分上，隊伍強度差縮小的效果就越容易換成分差。政大野場依隊數打 15 或 20 分，正好落在效果偏小的一端，這是主問題第二項沒過門檻的主要原因。"
)


CONCL1 = ("本專題做出一個能跨球館累積比賽結果的實力評分引擎，並用事先鎖定門檻的確認性模擬檢驗它。在「誰比較強」這件事上，評分明顯勝過自報：Spearman 高 0.19，"
          f"在 7 種做法中排第一（比 Elo 高 {f3(MC['diff_vs_B2']['E']['rho']['mean'])}），機率校準良好；在模擬中，用後驗機率設報名門檻能在相同放行率下把誤放率由 24% 降到 17%，但換到實際模型輸出時還沒贏過自報規則，門檻需要重新校準。分級上的優勢在所有敏感度情境都成立。")
CONCL2 = ("主問題依事先規則判定不成立，原因在幅度與精度，不在方向。評分分隊把最強與最弱隊的真實強度差縮小約三成，但野場一局只打 15 或 20 分，換算成分差只少約 0.26 分，"
          "離門檻 0.2 只有 1.5 個蒙地卡羅標準誤。敏感度分析指出關鍵在比賽長度：打 25 分局時改善超過 0.5 分。因此，評分分隊是否值得採用，要看球館打幾分、比分多大程度反映實力，"
          "這兩件事真實球館都可以先觀察；評分用在報名門檻與個人程度提醒，則不受這個限制。")
CONCL3 = ("下一步依序是：(1) 到 2–3 家球館蒐集真實比分，估出自報偏誤的真實大小，並在實際使用的評分尺度上重新校準報名門檻；(2) 在模型中加入實力隨時間變化；"
          "(3) 以「晚」為單位做跨館隨機化實驗，依 5.8 節每組約需 512 晚，串連 20 館約 6–7 週；(4) 除了分差，也量測球友的滿意度與再報名意願。")

# ---- 5.2 模型比較 ----
H("5.2　七種評分做法：主模型的排序與預測皆最佳", 2)
_m = MC["methods"]; _d = MC["diff_vs_B2"]
P(f"主問題只拿評分和自報比。如果現成的 Elo 或 Glicko 就夠用，就沒有理由自己建模型，所以圖 4 與表 6 把 3.2 節的 7 種做法放在同一批 {MC['n_reps']} 份資料上比較（確認性種子的前 {MC['n_reps']} 份，前 6 週估評分、後 2 週測試）。")
F("fig_model_compare.png", 12.5, f"圖 9　七種評分做法在三項指標上的比較。點為 {MC['n_reps']} 份資料的平均，橫線為 bootstrap 95% 區間；右圖虛線為自報蛇形分隊。D3 多館模擬（4 館、150 人、8 週），分隊每份資料評估 {MC['nights_per_rep']} 晚。來源：model-compare/。")
_rows = [["做法", "Spearman", "log loss", "Brier", "命中率", "強度差", "每局分差"]]
for _k in ["S", "G", "E", "O", "B0", "B1", "B2"]:
    _v = _m[_k]
    _rows.append([_v["label"], f3(_v["rho"]["mean"]), f3(_v["logloss"]["mean"]), f3(_v["brier"]["mean"]),
                  f"{_v['acc']['mean']:.1%}", f2(_v["spread"]["mean"]), f2(_v["margin"]["mean"])])
_rows.append(["自報蛇形（現況分隊）", "—", "—", "—", "—", f2(MC["snake"]["spread"]["mean"]), f2(MC["snake"]["margin"]["mean"])])
T(_rows, widths=[4.6, 1.9, 1.9, 1.7, 1.7, 1.8, 2.0],
  caption=f"表 9　七種做法的排序、預測與分隊表現（{MC['n_reps']} 份資料平均；測試期 log loss 擲硬幣為 0.693、Brier 為 0.250；強度差＝最強減最弱隊真實強度差，以實力標準差為單位；每局分差單位為分。來源：model-compare/results/summary.json）", size=8)
P(MC2_TEXT)

# ---- 5.3 敏感度 ----
H("5.3　敏感度分析：比賽長度決定分隊效果（探索性）", 2)
P(SE_TEXT1)
F("fig_sensitivity.png", 12.0, "圖 9　主問題兩項指標在不同假設下的平均與 95% 區間。上方 5 列改變資料產生方式（各 40 份新資料），基準與最後 4 列沿用確認性種子前 200 份、只改評估設定；每份資料評估 8 晚。藍＝區間下限達門檻。探索性分析，不改變 5.1 節的判定。來源：sensitivity/。")
P(SE_TEXT2)

# ---- 5.4 模型診斷 ----
H("5.4　模型診斷：機率校準良好，每球獨立假設略不成立", 2)
P("**每個元件帶來多少預測力**。依「晚」分組做 5 折交叉驗證（31 份開發用資料，同一晚的局一起留出），以每球 log loss 比較：只看自報比完整模型每 1,000 球多 4.23 的誤差（95% CI 3.92–4.54），只看比分多 0.65（0.55–0.75），加上自報先驗後與完整模型幾乎相同（0.03，−0.02–0.07）。比分是主要資訊，自報先驗補足局數少的人。")
P("**機率準不準**。留出局的勝率預測 Brier 0.211，依 Murphy [23] 分解為可靠度 0.0005、解析度 0.036、不確定度 0.247；可靠度接近 0，代表誤差主要來自比賽本身的隨機，而不是機率給錯。報名門檻用的「實力高於平均」後驗機率也校準良好：機率 ≥ 0.8 的人實際有 94% 高於平均（模型平均給 94%）。95% 區間涵蓋率 98%，略保守。")
P("**近似算法夠不夠準**。另以 R 自寫 Hamiltonian Monte Carlo 做完整貝氏（4 條鏈各 4,000 次抽樣，最大 R-hat 1.03、最小有效樣本數 284）。實力點估計與 Laplace 近似的相關為 1.000，後驗標準差比的中位數 0.98，Spearman 與涵蓋率相同。差別只在球館間的變異 σ_v：經驗貝氏給 0.35，完整貝氏的後驗中位數 0.43、95% 區間 0.13–1.19。只有 4 家球館時，這個量本來就估不準，經驗貝氏低估了它的不確定性。")
P("**每球獨立的假設**。以後驗預測檢查 [22] 檢驗：用德甲上半季估出的實力重新模擬 5,982 局 25 分局的比分。實際平均分差 5.77，模型重打 6.36（95% 範圍 6.23–6.47）；懸殊局（差 ≥ 10）實際 15.4%、模型 21.1%；接近比賽（差 ≤ 3）實際 32.6%、模型 29.7%。真實比賽比「每球獨立」的模型更接近，假設在職業比賽中不完全成立；可能的原因是落後方調整戰術，比分有自我修正的傾向，但這一點本專題沒有資料可以驗證。對結論的影響是：模型會高估強弱懸殊時的分差，不影響排序；若真實比賽本來就比較接近，評分分隊能再縮小的分差也更少，這支持把 5.1 節的分隊結果保守解讀。")
F("fig_crosscheck.png", 10.0, "圖 9　每局分差分布：德甲（2013/14–2018/19，25 分局 5,982 局）與模擬（確認性種子 1,000 份 4 館資料，25 分局 241,784 局）。藍虛線為依真實實力差最接近的 1/3 模擬局。只計打滿目標分的局。來源：crosscheck-bundesliga/。")
P("**與模擬器交叉驗證**：25 分局平均分差德甲 5.77、模擬 6.71（KS 0.10），模擬的懸殊局較多（分差 ≥ 10：25% 對 15%）。但只看真實實力差最接近的 1/3 模擬局，平均 5.62、懸殊局 14.7%，KS 僅 0.03，分布幾乎與德甲一致。這合理：職業聯賽同級隊伍實力接近，野場隨機湊隊的實力差較大。因此模擬器的逐球機制在「實力接近」時與真實比賽相符，D1 校準的參數不需調整。15 分局（德甲僅 348 局決勝局，有選擇偏誤）只當參考。")
P("**樣本外預測**。德甲每個球季用上半季估計、預測下半季 3,105 局：命中率 68.5%，log loss 0.585（擲硬幣 0.693），Brier 0.200（擲硬幣 0.250），校準圖貼近對角線。職業隊每隊上半季已打 30 局以上，所以收縮與否差異很小；收縮的價值在資料少時（5.6 節）才出現。")
H("5.5　支持分析一：跑館球員讓各館放上同一把尺", 2)
P("5.5–5.9 節的圖表放在附錄 D（附圖 1–5、附表 4），正文只摘述結論。")
FD("fig_bridge.png", 11.0, "附圖 9　跑館球員比例與跨館排名準確度（左：Spearman；右：95% 區間涵蓋率，虛線為名目 95%）。各館自行分級的情境，5 館×40 人、每館 16 晚，每個比例重複 100 次。資料：R 模擬（r-rating-model/analysis/04_platform_venues.R）。")
P("各館自行分級時，不加球館效果的模型把各館「4 級」當成一樣，跑館 10% 時 Spearman 0.77、涵蓋率只有 84%，**區間過窄，等於對錯誤的估計過度有信心**。加入球館隨機效果後，跑館 5%（每館約 2 人）就升到 0.87、涵蓋率 94%；10% 時 0.88、95%。沒有人跨館時模型無法比較各館，但會誠實地把區間放寬（涵蓋 89%）。因此平台應同時顯示跨館比較的可信度。")
P("**不利結果（照實呈現）**：在 D3 Python 多館資料上，階層模型**沒有**比單館模型好（跨館 10%：兩者 Spearman 都是 0.86），還把進階館與新手館跟政大的差距估得過大。原因推測是 D3 的自報本來就是「全台同一把尺加自評文化」，自報已部分把各館連起來（相當於附圖 1 研究中「全台同一分級」的情境，兩模型 0.85 對 0.87），再加上逐球引擎與 logit 線性假設不同（此為推測，尚未用分級方式不同的 D3 版本驗證）。所以要不要球館效果取決於各館分級能否互相比較；平台保留階層模型，讓 σ_v 由資料決定。")
H("5.6　支持分析二：新人約需 53 局才能定級", 2)
FD("fig_coldstart.png", 11.0, "附圖 9　左：新人 95% 區間半寬（logit 尺度）隨上場局數縮小，虛線為半寬 0.4（約一個自報級距）與 0.3；右：線上更新區間的實際涵蓋率。400 位模擬新人、每晚約 4.8 局、追蹤 15 晚。資料：R 模擬（analysis/05_cold_start.R）。")
P("自報準確的新人一開始半寬 0.69，約 53 局（約 11 晚）才縮到 0.4；不填自報要 69 局，所以一個大致誠實的自報約抵 16 局比賽資料。自報錯 2 級的人約 29 局修正一半。線上更新給新人的區間偏窄（自報錯 2 級時涵蓋率只有約 68%），建議架構為「每局線上更新即時顯示＋每晚關館後批次重估覆蓋」，並在等級旁顯示可信度。")
H("5.7　支持分析三：後驗門檻降低誤放，但需在實際尺度重校準", 2)
DEFER_T.append(([["準則", "門檻 q", "正確放行率", "誤放率", "放行者中未達標"],
   ["現況：自報 ≥ 4 就放行", "—", "89.5%", "23.7%", "33.1%"],
   ["Youden（兩種錯誤同樣嚴重）", "0.33", "87.3%", "17.4%", "27.1%"],
   ["誤放率 ≤ 5%", "0.63", "65.7%", "4.9%", "12.3%"],
   ["誤放成本為誤擋 2 倍", "0.68", "62.0%", "3.9%", "10.4%"]],
  dict(widths=[5.4, 1.8, 2.6, 2.2, 3.4], caption="附表 9　三種選門檻準則的比較（門檻 θ ≥ 0.4；40,000 位模擬報名者；率為占達標者或未達標者的比例。來源：python-team-split/results/threshold.json）")))
FD("fig_threshold.png", 9.0, "附圖 9　放行門檻 q 與誤放率（型一）、誤擋率（型二）；點線為現況「自報 ≥4 就放行」。門檻 θ ≥ 0.4；40,000 位模擬報名者，局數分布取自 R 模型 80 人。資料：Python 模擬（python-team-split/analysis/q5_q6.py）。")
P("只看自報時，放行者有三分之一其實未達標；後驗規則在幾乎相同的正確放行率下把誤放率由 23.7% 降到 17.4%，整體 AUC 0.93。成本準則選到 0.68，與理論值 2/(1＋2)＝0.67 一致。門檻多嚴是價值判斷，統計負責把取捨量化。三段式規則（P ≥ 0.8 放行、≤ 0.2 擋下、中間給試打名額）下，約 152 局後才有 80% 的人可被判定，這正是需要跨館累積的理由。**但換到 R 模型的實際輸出（80 人，27 人達標）時結果不同**：R 評分換算的達標機率 AUC 0.94（bootstrap 95% CI 0.87–0.99），自報 0.90，排序較好但區間重疊；直接套用模擬選出的 q＝0.33，抓到 23/27 位達標者、誤放 12 人，自報 ≥ 4 同樣抓到 23 人、誤放 10 人，**沒有贏過自報規則**。可能原因是 R 的 θ 經過收縮與置中，換算後尺度和模擬中的後驗不同；且只有 80 人，差 2 人在誤差範圍內。結論是：**評分的排序較準，但門檻必須在實際使用的模型上重新校準**，不能直接沿用模擬選出的 q。R 尺度上的重新校準本學期沒有完成，列為下一步（7.2 節）。")
H("5.8　支持分析四：單一球館一學期無法驗證分隊效果", 2)
FD("fig_effect.png", 9.0, "附圖 9　評分最佳化分隊減對照方法的每局平均分差（分）與 bootstrap 95% 信賴區間。藍：同一晚配對（只有模擬做得到）；橘：不同晚（真實實驗）。1,000 晚模擬。資料：python-team-split/results/design.json。")
P("評分分隊對隨機分隊的效果中等（d＝0.52），α＝0.05、檢定力 80% 時每組約 64 晚，單館約 16 週；對自報蛇形效果小（d＝0.17），每組約 512 晚（已用 ANCOVA 調整隊數與人數，省約 20%），單館約 128 週，串連 20 館約 6–7 週。**單一球館一學期證明不了「評分分隊比自報蛇形好」，這是跨館平台在統計上的價值。** A/A 測試顯示同一晚各局並不獨立（隨機分隊 ICC 0.05），若以「局」為分析單位，名目 5% 的檢定實際假陽性 7–8%（偽重複），以「晚」為單位則回到約 5%。")
H("5.9　支持分析五：個人自報偏誤可偵測，搭檔默契訊號太弱", 2)
P("**自報偏誤**：R 平台模型（不用自報先驗，避免循環論證）算出的「每人高估多少」與真值相關 0.88，個人層級可作為平台提醒（例如「你的自報比比賽結果高 1 級」）；性別、球齡、球館文化等群體效果在 150 人時大多不顯著，是檢定力不足。正式檢定（self-report-bias/）把比分估出的實力切成官方 5 級（級寬依德甲同聯賽實力差定為 0.249 logit），再與自報比較：自報平均比官方級高 **0.55 級**（bootstrap 95% CI 0.35–0.76），53% 報高、25% 報低（Wilcoxon 符號等級 p＝3×10⁻⁷），加權 kappa 0.34；官方 3 級的人有 54% 自稱 4 級以上。換用德甲各季最窄到最寬的級寬，平均差距都在 0.53–0.59 級。重產 50 份資料檢定力 100%，在無偏誤的 50 份資料中誤報 4%。「誰在高估」則需約 600 人才有 80% 檢定力偵測性別差。這是痛點「自報程度失準」的統計證據，但偏誤大小是模擬設定的，不能當成真實世界的估計。")
FD("fig_selfreport.png", 6.0, "附圖 9　自報級（縱軸）與由比分估出的官方級（橫軸）交叉表，格內為人數。D3 模擬，150 人、8 週（2026-09-14 起）。來源：self-report-bias/。")
P("**搭檔默契**：單館模擬研究中，即使 32 晚，估計默契與真值的相關也只有 0.18；兩人同隊局數太少、訊號被 4–6 人平均稀釋。因此「跟誰很合」只當探索性指標，不作為分隊依據。")
# ---------------- 6 測試與 AI 驗證 ----------------
H("6　測試與 AI 驗證")
P("第 5 章的數字要可信，前提是程式本身沒有錯。測試分六層（逐項證據見附錄 B）：資料層檢查欄位、範圍與連接鍵，可見資料和真值分開存放；計算層用 8 人窮舉驗證分隊搜尋、用理論值 2/(1＋2)＝0.67 驗證成本門檻 0.68、用公式驗證檢定力；邊界層測髒名單與人數不足時能否停下並說明原因；統計層在已知真值下檢查排序、涵蓋率與 A/A 假陽性；程式層有 pytest 60 項全數通過、同一種子結果逐位元相同；系統層由 GitHub Actions 在乾淨的 Ubuntu 環境照 README 從零重跑。使用者層只有作者自測 10 個任務，不能代表一般使用者（結果：10 個任務全部完成且與預期一致，合計約 21 分鐘，沒有卡住，分隊工具載入約 4 秒；docs/self-test/）。")
H("6.1　AI 協作流程與人工決策", 2)
P("工具：claude.ai 專案中的 Claude Code 雲端工作階段（Anthropic Claude，Opus 5.5 系列），以一個協調者加多條平行工作線進行；作者使用付費的 Claude 訂閱，未另外呼叫外部 API；只用公開與模擬資料。流程依指引 Define → Plan → Review → Code → Test → Reflect，階段大綱見 ai-log/00_階段大綱.md。")
T([["階段", "作者的決定（依紀錄整理）", "AI 的角色"],
   ["Define", "題目來自作者的野場經驗；作者主動指出「統計關聯薄弱」，促成以 8 個統計問題重構；作者把願景擴大為跨球館平台", "把構想收斂成可檢驗問題、列出指引缺口"],
   ["Plan", "作者拒絕 AI「現場記錄野場比分」的建議，改用公開＋模擬資料；選擇 GitHub Pages 而非 Streamlit；改用德甲資料而不用 NCAA", "拆成模擬、R、Python、網站、skill 五條工作線"],
   ["Review", "作者鎖定事先成功門檻（理由：先定標準，才不會看結果再挑指標）；將誤放定為型一錯誤（理由：讓程度不夠的人進場，對同場其他人傷害較大）；因 NCAA 網站條款禁止抓取與公開散布而不用該資料", "提出方案比較、查證資料授權"],
   ["Code／Test", "作者同意 skill 四組測試的判定（2026-12-02），並親自手算 8 人小名單：兩隊實力加總皆為 24、各有一位舉球員，與工具結果一致。作者接受自報偏誤 D1–D5 的修正，前提是每一項都要有合理依據，例如 D3 以重複模擬比對真值，確認先驗加入球齡後係數較接近真值（迴歸校準）。", "實作、寫測試、自行比對真值找錯"],
   ["Reflect", "作者的反思：技術性的實作大多由 AI 完成，作者負責想法、方向與最後確認；作者判斷與修正最多的是整體風格與內容細節（全文見 7.3 節）", "整理限制"]],
  widths=[2.0, 9.0, 5.6], caption="表 8　Agent 流程中的人工決策點", size=8.5)
P("**真實錯誤與修正（節錄）**：(1) D01：skill 測試時報告寫「8 人」，實際名單 9 列（重複 ID 被跳過），違反「不可默默刪列」，改為同時回報原始列數與通過檢查人數（runs/D01_fix.diff）。(2) 自報偏誤工作線比對真值時發現：序位模型切點索引差一（off-by-one）；所有人共用先驗導致跨館水準被拉平（V03 真實 +0.79、估計約 0）；自由球員的估計實力與真值相關只有 0.06，追查到模擬引擎中自由球員實力不影響比分，修正引擎（v1.1）後升到約 0.5；模型報告的標準誤偏小，實際誤差變異約為模型宣稱的 2 倍。這些都是靠「已知真值」抓到的，不是 AI 自稱通過。")
P("**AI skill**：balance-teams（分隊平衡檢核）以 SKILL.md 寫明用途、輸入欄位、步驟、輸出、禁止事項與失敗處理，跑了 5 次：正常 2 次（換種子結論不變）、異常名單 1 次、人數不足 1 次、8 人窮舉獨立答案 1 次。啟用方式：repo 的 .claude/skills/balance-teams/，Claude Code 在專案資料夾中會自動載入。**Vibe coding**：以 12/03 的 AI 協作流程圖為例（ai-log/vibe-coding-flowchart.md），起點需求是作者的原話「老師說要用到 mermaid 畫流程圖 串聯 chatgpt 使用」。第 1 版 AI 誤解成在每個階段加上 ChatGPT 節點，作者說明原意後改寫；AI 提出改用 draw.io，作者決定回到 Mermaid；作者認為「不夠精緻」後產生第 2 版（網站配色、分區、高解析度），再依作者同意的加層提案做出第 3 版（決策菱形、產出物、三個真實修正迴圈）。每一版都保留在 mermaid/v1、v2 與 mermaid/，前後對照見 mermaid/01_ai_workflow_前後對照.png。**Prompt 前後比較**：以同一需求的第一句提示，依課程指引附錄 B 五個面向評分（ai-log/prompt-quality-review.md），AI 參考分為 2／10；作者自評修訂前 7／10，採用改寫後的提示（說清楚 ChatGPT 的角色、要畫的兩張圖、不可編造、配色與完成標準）後自評 9／10。")
P("**本報告的 AI 揭露**：本報告由 AI 依 repo 的結果檔與紀錄起草，數字皆取自結果檔，作者已逐一核對後定稿。")

# ---------------- 7 效度與限制 ----------------
H("7　限制與反思")
H("7.1　效度與限制", 2)
P("第 5 章的結果要放在「能推論到多遠」的脈絡下讀。依 Shadish、Cook 與 Campbell [20] 的四種效度整理主要威脅、已經做的處理，以及仍然存在的風險。")
T([["效度", "主要威脅", "已做的處理", "仍存在的風險"],
   ["統計結論效度：數字本身可不可靠", "單晚分差雜訊大；模擬次數不夠；把同一晚的局當獨立樣本", "1,000 份確認性資料並報 MCSE；以「晚」為分析單位（A/A 測試）；分隊比較用共同隨機數", "分差改善的 MCSE 約 0.04 分，和「是否超過 0.2」的差距同一量級，確認性判定因此落在門檻附近"],
   ["內部效度：差異是不是方法造成", "模擬器與評分模型出自同一人，可能「自己出題自己答」", "評分模型用 logit 線性假設，模擬器用逐球攻防引擎，兩者機制不同；分隊另用 volley-sim 引擎交叉驗證；可見資料與真值分開存放", "兩個引擎仍共用同一份 D1 參數；搭檔默契等未模擬的機制不在檢驗範圍"],
   ["建構效度：指標是否量到想量的東西", "「每局分差」只是好玩程度的代理；「真實實力」在真實世界沒有定義", "另報最強最弱隊強度差與接近比賽比例；Spearman 只看排序，不依賴尺度", "沒有測量球友的滿意度或再報名意願；作者自測不能代表一般使用者"],
   ["外部效度：能不能推到真實野場", "公開資料是職業聯賽與青年正式比賽；自報偏誤的大小是假設", "德甲與模擬分差在實力接近時幾乎一致（KS 0.03）；敏感度分析涵蓋自報雜訊、跨館比例、累積週數", "野場程度更分散、人員流動更大；自報偏誤真實大小未知，需要真實資料才能估"]],
  widths=[2.9, 4.0, 5.2, 4.5], caption="表 7　四種效度的威脅與處理", size=8)
P("**倫理**：真實平台若上線，跨館累積紀錄需本人同意，評分不公開排名，球館只看到「是否達門檻」；德甲資料只用隊伍與比分，不評價個人。本專題沒有蒐集任何真實球員資料。")

H("7.2　結論與下一步", 2)
P(CONCL1)
P(CONCL2)
P(CONCL3)
P("**成果入口**：網站 damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball（報名平台示範、互動分隊頁、所有圖表）；程式與重跑步驟見 repo 根目錄 README。")
H("7.3　AI 協作反思", 2)
P("技術比較重的部分，例如寫程式、跑模擬、做網站，大多是 AI 幫我完成的。我負責的是想法和方向：要解決什麼問題、門檻定在哪裡，最後也由我確認結果能不能用。我自己判斷和修正最多的，是整體風格和內容細節。AI 給的東西常常太像 AI 寫的，有些地方講得不夠白話，這些我都一一要求重改，直到我自己看得懂、也講得出來為止。")

# ---------------- 分工 ----------------
H("8　分工")
P("每一部分都由曾琍婕發起並主導：提出想法、做決策、確認結果；AI 負責寫程式與實作。交叉檢查以自我檢核加作者自測補足（沒有外部同學試跑）。")
T([["工作", "負責", "產出", "審查／交叉檢查"],
   ["問題與統計設計", "曾琍婕主導，AI 協助草擬", "提案、本報告第 1、3 節", "作者已逐項閱讀"],
   ["資料與模擬", "曾琍婕主導，AI 實作", "volley-sim/", "已知真值檢查"],
   ["R 評分模型", "曾琍婕主導，AI 實作", "r-rating-model/", "德甲樣本外驗證、模擬涵蓋率"],
   ["Python 原型", "曾琍婕主導，AI 實作", "python-team-split/、web/split.html", "pytest 60 項、跨引擎交叉驗證"],
   ["網站、報告、簡報、影片", "曾琍婕主導，AI 協助製作", "index.htm、本報告", "無同學試跑，以作者自測 10 個任務代替"]],
  widths=[3.2, 3.0, 4.6, 5.8], caption="表 9　分工與交叉檢查（每週進度紀錄見 ai-log/weekly-progress.md）", size=8.5)

# ---------------- 參考資料 ----------------
_last = doc.paragraphs[-1]
if not _last.text.strip():
    _last._element.getparent().remove(_last._element)
H("參考資料").paragraph_format.page_break_before = True
refs = [
 "吳漢銘（2026）。115-1 程式設計與統計軟體分組期末報告指引 v1.1。國立政治大學統計學系。",
 "Bradley, R. A., & Terry, M. E. (1952). Rank analysis of incomplete block designs: I. The method of paired comparisons. Biometrika, 39(3/4), 324–345.",
 "Glickman, M. E. (1999). Parameter estimation in large dynamic paired comparison experiments. Journal of the Royal Statistical Society: Series C, 48(3), 377–394.",
 "Tierney, L., & Kadane, J. B. (1986). Accurate approximations for posterior moments and marginal densities. Journal of the American Statistical Association, 81(393), 82–86.",
 "Bland, J. M., & Altman, D. G. (1986). Statistical methods for assessing agreement between two methods of clinical measurement. The Lancet, 327(8476), 307–310.",
 "Youden, W. J. (1950). Index for rating diagnostic tests. Cancer, 3(1), 32–35.",
 "Cohen, J. (1988). Statistical Power Analysis for the Behavioral Sciences (2nd ed.). Lawrence Erlbaum.",
 "Hurlbert, S. H. (1984). Pseudoreplication and the design of ecological field experiments. Ecological Monographs, 54(2), 187–211.",
 "Morris, T. P., White, I. R., & Crowther, M. J. (2019). Using simulation studies to evaluate statistical methods. Statistics in Medicine, 38(11), 2074–2102.",
 "Bozhinov, V. volleystat: Volleyball Bundesliga data (R package). https://github.com/bozhinvi/volleystat （CC0，commit c385865；2026-11-26 下載）",
 "openvolley. datavolley: Reading DataVolley scouting files (R package). https://github.com/openvolley/datavolley （MIT；master 分支 inst/extdata/example_data.dvw，2026-11-26 下載）",
 "R Core Team (2024). R: A language and environment for statistical computing (version 4.3.3). R Foundation for Statistical Computing.",
 "Pyodide contributors. Pyodide: Python in the browser. https://pyodide.org （MPL-2.0）",
 "Elo, A. E. (1978). The Rating of Chessplayers, Past and Present. Arco.",
 "Herbrich, R., Minka, T., & Graepel, T. (2006). TrueSkill™: A Bayesian skill rating system. Advances in Neural Information Processing Systems 19 (NIPS 2006).",
 "Efron, B., & Morris, C. (1975). Data analysis using Stein's estimator and its generalizations. Journal of the American Statistical Association, 70(350), 311–319.",
 "Kruger, J., & Dunning, D. (1999). Unskilled and unaware of it: How difficulties in recognizing one's own incompetence lead to inflated self-assessments. Journal of Personality and Social Psychology, 77(6), 1121–1134.",
 "Ferrante, M., & Fonseca, G. (2014). On the winning probabilities and mean durations of volleyball. Journal of Quantitative Analysis in Sports, 10(2), 91–98.",
 "Ntzoufras, I., Palaskas, V., & Drikos, S. (2021). Bayesian models for prediction of the set-difference in volleyball. IMA Journal of Management Mathematics. https://doi.org/10.1093/imaman/dpab007",
 "Shadish, W. R., Cook, T. D., & Campbell, D. T. (2002). Experimental and Quasi-Experimental Designs for Generalized Causal Inference. Houghton Mifflin.",
 "Gneiting, T., & Raftery, A. E. (2007). Strictly proper scoring rules, prediction, and estimation. Journal of the American Statistical Association, 102(477), 359–378.",
 "Gelman, A., Meng, X.-L., & Stern, H. (1996). Posterior predictive assessment of model fitness via realized discrepancies. Statistica Sinica, 6(4), 733–807.",
 "Murphy, A. H. (1973). A new vector partition of the probability score. Journal of Applied Meteorology, 12(4), 595–600.",
]
for i, rtxt in enumerate(refs, 1):
    p = doc.add_paragraph(); add_runs(p, f"[{i}] {rtxt}", 9.5)
    p.paragraph_format.left_indent = Cm(0.8); p.paragraph_format.first_line_indent = Cm(-0.8)
    p.paragraph_format.space_after = Pt(2)

# ---------------- 附錄 ----------------
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
H("附錄")
H("附錄 A　開發期間的探索性結果（對照用）", 2)
T([["指標", "評分", "自報程度", "差", "對照事先門檻", "來源"],
   ["分級準確度 Spearman（D3，跨館 10%，150 人）", "0.86", "0.67", "＋0.19", "點估計超過 0.05", "platform_report 第 6 節；volley-sim README"],
   ["分級準確度 Spearman（單館模擬研究，16 晚，200 次）", "0.82（M2）", "0.65（B1）", "＋0.17", "點估計超過 0.05", "r-rating-model report 5.2"],
   ["每局平均絕對分差（1,000 晚，單館引擎）", "4.83 分", "5.05 分（蛇形）", "－0.22（95% CI －0.30～－0.14）", "方向一致但未達門檻（區間端點 0.14 < 0.2）", "python-team-split summary.json"],
   ["同上，換 volley-sim 引擎交叉驗證（500 晚）", "4.78 分", "5.02 分", "－0.24（95% CI －0.37～－0.10）", "方向一致但未達門檻", "crosscheck_summary.json"]],
  widths=[4.4, 1.6, 2.4, 2.6, 3.2, 2.6], caption="附表 1　開發期間的探索性結果（預試種子，不作為判定依據）", size=8.5)
P("初步看來，評分在「分級準確度」上明顯優於自報；在「分隊均衡度」上方向一致但幅度小。原因有二：野場只打 15 或 20 分，一局隨機性大；自報蛇形本身已經去掉了大部分的實力差（最強與最弱隊真實強度差：隨機 1.00、蛇形 0.65、評分 0.37）。評分分隊把強度差再縮小近一半，但換算成分差只少約 0.2 分。分差 ≤ 3 的接近比賽比例，評分比蛇形多 2.9 個百分點（95% CI 1.5–4.4）。探索性與確認性結果方向一致，確認性的分差改善（0.26 分）略大於探索性（0.22 分），但區間都跨過門檻 0.2。")

H("附錄 B　測試層次與證據", 2)
T([["層次", "做了什麼", "證據"],
   ["資料", "模擬輸出欄位、範圍、連接鍵與無缺失；可見資料與真值分開", "volley-sim/README.md 資料字典"],
   ["計算", "分隊窮舉（8 人 2 隊）與局部搜尋結果一致；成本門檻 0.68 對理論 0.67；檢定力公式與模擬一致（64 晚：0.84 vs 0.84）", "skill run3；Q5_Q6_結果說明.md"],
   ["邊界", "髒名單（重複 ID、空白、超出 1–5、非數字）應停止並逐列回報；人數不足以分隊應停止並建議可行隊數", "skill run2、run4"],
   ["統計", "已知真值下的排序相關與 95% 區間涵蓋率（單館 M2 約 90–93%，略偏樂觀）；A/A 測試；9 種敏感度情境；跨引擎交叉驗證", "simulation_log.txt；design.json；scenarios.json"],
   ["程式", "Python pytest 60 項全數通過；同一種子結果完全相同", "python-team-split/tests/"],
   ["系統與使用者", "網頁離線備援（Pyodide 載入失敗時看固定結果）；GitHub Actions 每次推送在乾淨 Ubuntu 環境照 README 從零重跑（非真人重跑）；找不到外部同學，改由作者自測 10 個任務，標為「作者自測」，不能代表一般使用者（10 個全部符合預期，約 21 分鐘）", "confirmatory/ci_reproduce.yml；self-test/"]],
  widths=[2.2, 9.4, 5.0], caption="附表 2　測試層次與證據", size=8.5)

H("附錄 C　檔案與重現入口", 2)
T([["內容", "位置（repo 相對路徑）"],
   ["資料字典、模擬規則與參數來源", "volley-sim/README.md"],
   ["R 模型、單館與平台報告", "r-rating-model/README.md、report.html、platform_report.html"],
   ["Python 原型、測試、第 5／6 題說明", "python-team-split/README.md、tests/、docs/Q5_Q6_結果說明.md"],
   ["AI skill 與 5 次執行紀錄", "ai-skill/skills/balance-teams/、ai-skill/docs/skill-run-log.md"],
   ["AI 協作階段大綱與各工作線紀錄", "ai-log/00_階段大綱.md、ai-log/"],
   ["自報偏誤檢定", "self-report-bias/README.md"],
   ["環境", "Python 3.13＋requirements.txt（版本已鎖定）；R 4.3.3＋renv.lock（根目錄與 r-rating-model/）、sessionInfo.txt"],
   ["確認性重跑與德甲交叉驗證", "confirmatory/、crosscheck-bundesliga/"],
   ["Prompt 原文與評分", "ai-log/prompt-quality-review.md；gemini-canvas/01_提示詞.md、04_第三輪提示詞.md；mermaid/ChatGPT_提示詞與步驟.md；各工作線 ai-log/2026-*.md"],
   ["資料檔雜湊", "SHA256SUMS.txt"],
   ["本報告原始碼", "report/src/build_report.py（產生本 docx）"],
   ["交件版本", "GitHub tag final-v1.0（內容 commit 18060da；tag 所在 commit 只多了本行版本號）"]],
  widths=[6.0, 10.6], caption="附表 3　檔案與重現入口（資料字典、測試、prompt 與版本）", size=8.5)

H("附錄 D　支持分析圖（對應 5.5–5.9 節）", 2)
for _p, _w, _c in DEFER:
    F(_p, _w, _c)
for _rows, _kw in DEFER_T:
    T(_rows, **_kw)

doc.core_properties.author = "曾琍婕"
doc.core_properties.title = "跨球館排球實力評分與報名平台（G09 期末報告）"
def fill_toc():
    anchor = TOC_SLOT._p
    for txt, lvl in HEADS:
        q = doc.add_paragraph(); q.paragraph_format.tab_stops.add_tab_stop(Cm(16.8), WD_TAB_ALIGNMENT.RIGHT, 1)
        q.paragraph_format.space_after = Pt(1 if lvl == 2 else 3); q.paragraph_format.left_indent = Cm(0 if lvl == 1 else 0.7)
        q.paragraph_format.line_spacing = 1.0
        r = q.add_run(f"{txt}\t{TOC.get(txt, '')}"); set_font(r, 9.5 if lvl == 1 else 9, bold=(lvl == 1))
        anchor.addprevious(q._p)
    anchor.getparent().remove(anchor)
fill_toc()
doc.core_properties.subject = "115-1 程式設計與統計軟體期末專題"
doc.save(OUT)
print("saved", OUT)

def _norm(x): return re.sub(r"\s+", "", x)
if "--toc" in sys.argv:
    tmp = tempfile.mkdtemp()
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, OUT], check=True, capture_output=True)
    pdf = os.path.join(tmp, os.path.basename(OUT)[:-4] + "pdf")
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout).group(1))
    pages = [subprocess.run(["pdftotext", "-f", str(i), "-l", str(i), pdf, "-"], capture_output=True, text=True).stdout for i in range(1, n + 1)]
    lines = [_norm(pg) for pg in pages]
    key = _norm(HEADS[0][0] + HEADS[1][0])
    first = next(i for i, L in enumerate(lines) if key in L)
    out = {}; cur = first
    for txt, lvl in HEADS:
        body_txt = _norm(txt.split("　", 1)[-1])
        for i in range(cur, n):
            if _norm(txt) in lines[i] or body_txt in lines[i]:
                out[txt] = str(i - first + 1); cur = i; break
    json.dump(out, open(os.path.join(HERE, "toc_pages.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("toc pages written; rebuild without --toc to apply"); shutil.rmtree(tmp)
