"""無障礙後處理與檢查。用法：python3 check_slides.py deck.pptx
1. 名稱以 deco 開頭的圖形標為「裝飾用」（PowerPoint 無障礙檢查不會再要求替代文字）
2. 表格補上替代文字
3. 檢查：每張有標題、圖片／圖表／表格有替代文字、內文字級 ≥ 24、圖表字級 ≥ 18、頁碼存在
"""
import re, sys, zipfile, shutil
from lxml import etree
NS = {"p": "http://schemas.openxmlformats.org/presentationml/2006/main",
      "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
      "c": "http://schemas.openxmlformats.org/drawingml/2006/chart"}
DEC_URI = "{C183D7F6-B498-43B3-948B-1728B52AA6E4}"
ADEC = "http://schemas.microsoft.com/office/drawing/2017/decorative"
SMALL_OK = ("src", "foot", "refList")   # 來源行、頁尾、參考資料（另行說明）
TABLE_ALT = {"tableAssume": "模型假設與檢查方式對照表：每球獨立用德甲後驗預測檢查；隊伍等於個人平均用逐球模擬器交叉驗證；自報偏誤大小用敏感度分析；近似算法用自寫 HMC 比對。"}

src = sys.argv[1]; tmp = src + ".tmp"
import json, os
_tj = os.path.join(os.path.dirname(os.path.abspath(src)), "tables.json")
TBL = {int(k): v for k, v in json.load(open(_tj, encoding="utf-8")).items()} if os.path.exists(_tj) else {}
zin = zipfile.ZipFile(src); zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
problems, n_slides = [], 0
for it in zin.infolist():
    d = zin.read(it.filename)
    m = re.match(r"ppt/slides/slide(\d+)\.xml$", it.filename)
    if m:
        k = int(m.group(1)); n_slides += 1
        root = etree.fromstring(d)
        for c in root.iter("{%s}cNvPr" % NS["p"]):
            name = c.get("name", "")
            if name.startswith("deco"):
                ext = c.find("a:extLst", NS)
                if ext is None:
                    ext = etree.SubElement(c, "{%s}extLst" % NS["a"])
                e = etree.SubElement(ext, "{%s}ext" % NS["a"]); e.set("uri", DEC_URI)
                dd = etree.SubElement(e, "{%s}decorative" % ADEC); dd.set("val", "1")
            elif name in TABLE_ALT and not c.get("descr"):
                c.set("descr", TABLE_ALT[name])
        alts = list(TBL.get(k, []))
        for gf in root.iter("{%s}graphicFrame" % NS["p"]):
            if gf.find(".//a:tbl", NS) is not None:
                cc = gf.find(".//p:cNvPr", NS)
                if not (cc.get("descr") or "").strip() and alts: cc.set("descr", alts.pop(0))
        # 檢查
        titles = [sp for sp in root.iter("{%s}sp" % NS["p"]) if sp.find(".//p:ph[@type='title']", NS) is not None]
        if not titles or not "".join(titles[0].itertext()).strip():
            problems.append(f"第 {k} 張沒有標題")
        for tag in ("pic", "graphicFrame"):
            for el in root.iter("{%s}%s" % (NS["p"], tag)):
                c = el.find(".//p:cNvPr", NS)
                if not c.get("name", "").startswith("deco") and not (c.get("descr") or "").strip():
                    problems.append(f"第 {k} 張 {c.get('name')} 沒有替代文字")
        for sp in root.iter("{%s}sp" % NS["p"]):
            name = sp.find(".//p:cNvPr", NS).get("name", "")
            if name.startswith(SMALL_OK): continue
            floor = 1800 if name.startswith("chartlbl") else 2400
            for r in sp.iter("{%s}rPr" % NS["a"]):
                sz = r.get("sz")
                if sz and int(sz) < floor:
                    problems.append(f"第 {k} 張 {name} 字級 {int(sz)/100:g} < {floor//100}"); break
        for tb in root.iter("{%s}tbl" % NS["a"]):
            for r in tb.iter("{%s}rPr" % NS["a"]):
                if r.get("sz") and int(r.get("sz")) < 2400:
                    problems.append(f"第 {k} 張表格字級 < 24"); break
        d = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
    if re.match(r"ppt/charts/chart\d+\.xml$", it.filename):
        for sz in re.findall(r'sz="(\d+)"', d.decode()):
            if int(sz) < 1800: problems.append(f"{it.filename} 圖表字級 {int(sz)/100:g} < 18"); break
    zout.writestr(it, d)
zout.close(); shutil.move(tmp, src)
layout = zipfile.ZipFile(src).read("ppt/slideLayouts/slideLayout2.xml").decode() if "ppt/slideLayouts/slideLayout2.xml" in zipfile.ZipFile(src).namelist() else ""
print(f"{n_slides} 張；頁碼欄位：{'有' if 'type=\"slidenum\"' in layout else '請確認'}")
print("\n".join(problems) if problems else "檢查通過：每張有標題、非裝飾圖片／圖表／表格都有替代文字、內文 ≥ 24、圖表 ≥ 18")
