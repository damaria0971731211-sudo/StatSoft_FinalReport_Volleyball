// 錄影報告簡報 v5（12/17）：顧問風格（結論式標題＋圖表數字＋「所以」小結），上方五段時程條
// 老師規範：16:9、五段結構、標題 28–36（本版 30，封面 48）、內文 ≥ 24、圖表 ≥ 18、頁碼、圖表註來源＋替代文字
// 小字例外：上方時程條、頁尾來源行（14）與參考資料清單（20）；物件名以 foot/src/refList 開頭，check_slides.py 放行
const pptxgen = require("pptxgenjs");
const React = require("react"), RDS = require("react-dom/server"), sharp = require("sharp");
const gi = require("react-icons/gi"), fa = require("react-icons/fa");
const path = require("path"), fs = require("fs");
const IMG = (f) => path.join(__dirname, "img", f);
const OUT = process.argv[2] || "deck.pptx";

const W = 13.333, H = 7.5, M = 0.6, CW = W - 2 * M, LANG = "zh-TW", FONT = "Microsoft JhengHei";
// 與網站 assets/style.css 同色；只用一個強調色（橘），accentInk 用在白底文字
const c = { bg: "FFFFFF", ink: "16191D", muted: "5B6470", brand: "0F2A47", brand2: "173A60", accent: "E8590C", accentInk: "C2410C",
  soft: "F3F5F8", line: "D9DEE5", good: "0A7A32", navTxt: "B8C7D9", navDim: "6F86A3" };
const SECS = ["題目與動機", "資料與方法", "展示與成果", "驗證與 AI 協作", "結論與限制"];
const TOTAL = 15;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; pres.title = "跨球館排球實力評分與報名平台"; pres.author = "曾琍婕";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
let n = 0;
const T = (s, text, o = {}) => s.addText(text, Object.assign({ isTextBox: true, lang: LANG, margin: 0, fontFace: FONT, fontSize: 24, color: c.ink, valign: "top", objectName: o.name || "t" + (++n) }, o));
const rect = (s, x, y, w, h, fill, extra = {}) => s.addShape(pres.shapes.RECTANGLE, Object.assign({ x, y, w, h, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: "deco" + (++n) }, extra));
const hline = (s, x, y, w, color = c.line, wt = 1.25) => s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width: wt }, objectName: "deco" + (++n) });
const vline = (s, x, y, h, color = c.line, wt = 1.25) => s.addShape(pres.shapes.LINE, { x, y, w: 0, h, line: { color, width: wt }, objectName: "deco" + (++n) });
async function icon(Comp, color) { const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: "512" })); return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64"); }
const TABLES = {};   // 第幾張 → 表格替代文字（check_slides.py 補進去）

pres.defineSlideMaster({ title: "PAGE", background: { color: c.bg },
  objects: [{ rect: { x: 0, y: 0, w: W, h: 0.55, fill: { color: c.brand }, line: { color: c.brand, width: 0 } } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.78, w: CW, h: 0.9, fontSize: 30, bold: true, color: c.brand, fontFace: FONT, valign: "middle", align: "left", margin: 0, lang: LANG }, text: "" } }],
  slideNumber: { x: W - M - 1.2, y: 6.98, w: 1.2, h: 0.32, fontSize: 16, color: c.muted, align: "right", fontFace: FONT } });
pres.defineSlideMaster({ title: "COVER", background: { color: c.bg }, objects: [
  { placeholder: { options: { name: "title", type: "title", x: M + 0.1, y: 1.75, w: 7.9, h: 2.2, fontSize: 48, bold: true, color: c.brand, fontFace: FONT, valign: "top", align: "left", margin: 0, lang: LANG }, text: "" } }] });

// 上方時程條：五段，講過的打勾、現在這段亮起；下方細線是整支影片的進度
function page(sec, idx, titleText, source) {
  const s = pres.addSlide({ masterName: "PAGE" });
  s.addText(titleText, { placeholder: "title" });
  T(s, "G09｜跨球館排球實力評分", { x: M, y: 0, w: 3.3, h: 0.55, fontSize: 14, bold: true, color: "FFFFFF", valign: "middle", name: "foot" + (++n) });
  const x0 = 4.1, sw = (W - M - x0) / 5;
  SECS.forEach((name, i) => {
    const x = x0 + i * sw, cur = i === sec, done = i < sec;
    if (cur) rect(s, x, 0, sw, 0.55, c.brand2);
    T(s, [{ text: (done ? "✓ " : `${i + 1} `), options: { color: cur ? c.accent : done ? c.navTxt : c.navDim, bold: true } },
          { text: name, options: { color: cur ? "FFFFFF" : done ? c.navTxt : c.navDim, bold: cur } }],
      { x, y: 0, w: sw, h: 0.55, fontSize: 14, align: "center", valign: "middle", name: "foot" + (++n) });
    if (i) vline(s, x, 0.15, 0.25, "2A4A6E", 1);
  });
  rect(s, 0, 0.55, W, 0.06, c.line);
  rect(s, 0, 0.55, W * idx / TOTAL, 0.06, c.accent);
  if (source) T(s, "來源：" + source, { x: M, y: 6.98, w: CW - 1.4, h: 0.32, fontSize: 14, color: c.muted, name: "src" + (++n) });
  return s;
}
// 「所以」小結：淺灰底＋橘色左條
function soWhat(s, text, o) {
  rect(s, o.x, o.y, o.w, o.h, c.soft);
  rect(s, o.x, o.y, 0.09, o.h, c.accent);
  T(s, [{ text: "所以　", options: { bold: true, color: c.accentInk } }].concat(typeof text === "string" ? [{ text, options: { color: c.brand, bold: !!o.bold } }] : text),
    { x: o.x + 0.3, y: o.y, w: o.w - 0.45, h: o.h, valign: "middle", paraSpaceAfter: 4 });
}
function kpi(s, x, y, w, num, color, label, note) {
  T(s, num, { x, y, w, h: 0.85, fontSize: 48, bold: true, color });
  T(s, label, { x, y: y + 0.85, w, h: 0.42, bold: true });
  if (note) T(s, note, { x, y: y + 1.27, w, h: 0.42, color: c.muted });
}
function sectionHead(s, k, text, x, y, w) {
  T(s, [{ text: k + "　", options: { color: c.accentInk, bold: true } }, { text, options: { color: c.brand, bold: true } }], { x, y, w, h: 0.45 });
  hline(s, x, y + 0.5, w, c.brand, 1.5);
}
function table(s, idx, rows, o, alt, hi = -1) {
  const body = rows.map((r, i) => r.map((cell, j) => ({ text: cell, options: {
    bold: i === 0 || i === hi || j === 0, color: i === 0 ? "FFFFFF" : (i === hi ? c.accentInk : c.ink),
    fill: { color: i === 0 ? c.brand : (i === hi ? "FFF1E8" : (i % 2 ? "FFFFFF" : c.soft)) } } })));
  s.addTable(body, Object.assign({ fontFace: FONT, fontSize: 24, lang: LANG, valign: "middle", margin: [0.04, 0.12, 0.04, 0.12],
    border: { type: "solid", pt: 1, color: c.line } }, o));
  (TABLES[idx] = TABLES[idx] || []).push(alt);
}
const tick = (s, ic, x, y) => s.addImage({ data: ic, x, y, w: 0.4, h: 0.4, objectName: "deco" + (++n), altText: "" });

(async () => {
  const I = { ball: await icon(gi.GiVolleyballBall, "FFFFFF"), ok: await icon(fa.FaCheckCircle, c.good), no: await icon(fa.FaTimesCircle, c.accentInk),
    arrow: await icon(fa.FaArrowRight, c.accent) };
  const N = {};

  // ===== 1 封面 =====
  let s = pres.addSlide({ masterName: "COVER" });
  rect(s, 8.9, 0, W - 8.9, H, c.brand);
  s.addShape(pres.shapes.OVAL, { x: 9.55, y: 1.4, w: 3.1, h: 3.1, fill: { color: c.accent }, line: { color: c.accent, width: 0 }, objectName: "deco" + (++n) });
  s.addImage({ data: I.ball, x: 9.95, y: 1.8, w: 2.3, h: 2.3, objectName: "deco" + (++n), altText: "" });
  T(s, "球員與比賽\n皆為模擬資料", { x: 9.2, y: 5.0, w: 3.8, h: 1.0, color: "FFFFFF", align: "center" });
  s.addText("跨球館排球\n實力評分與報名平台", { placeholder: "title" });
  T(s, "115-1 程式設計與統計軟體｜期末專題", { x: M + 0.1, y: 1.1, w: 8, h: 0.5, bold: true, color: c.accentInk });
  rect(s, M + 0.1, 4.15, 0.9, 0.07, c.accent);
  T(s, "用大家在各球館打過的比賽，估出比「自己填的程度」更準的實力，拿來設報名門檻和分隊。", { x: M + 0.1, y: 4.4, w: 7.7, h: 1.3 });
  T(s, "曾琍婕｜第 09 組（G09）", { x: M + 0.1, y: 6.1, w: 7.7, h: 0.5, color: c.muted });
  N[1] = "各位好，我是第 09 組的曾琍婕。我的題目是「跨球館排球實力評分與報名平台」。影片裡的球員和比賽都是模擬的。";

  // ===== 2 動機與主問題 =====
  s = page(0, 2, "只看自報程度報名，放行的人約三分之一其實不夠格", "python-team-split/results/threshold.json（模擬：自報 ≥ 4 級放行時，放行者中未達門檻的比例 33.1%）");
  T(s, "33%", { x: M, y: 1.95, w: 2.4, h: 1.05, fontSize: 60, bold: true, color: c.accentInk });
  T(s, "用「自報 ≥ 4 級」放行時，實際不夠格的比例（模擬）", { x: M + 2.5, y: 2.05, w: 4.4, h: 0.95, valign: "middle" });
  hline(s, M, 3.2, 6.9);
  [["實力不均", "強的人常擠在同一隊"], ["紀錄不互通", "換一家球館，程度就要重填"]].forEach(([h, b], i) => {
    const y = 3.4 + i * 0.95;
    T(s, String(i + 1).padStart(2, "0"), { x: M, y, w: 0.8, h: 0.5, fontSize: 28, bold: true, color: c.accentInk });
    T(s, [{ text: h + "　", options: { bold: true, color: c.brand } }, { text: b, options: { color: c.ink } }], { x: M + 0.85, y: y + 0.03, w: 6.1, h: 0.5 });
  });
  rect(s, M, 5.45, 6.9, 1.25, c.soft); rect(s, M, 5.45, 0.09, 1.25, c.accent);
  T(s, [{ text: "「場次標了程度，來的人還是差很多。」", options: { bold: true, color: c.brand, breakLine: true } }, { text: "— 我在臨打和學校野場的經驗", options: { color: c.muted } }],
    { x: M + 0.3, y: 5.45, w: 6.5, h: 1.25, valign: "middle" });
  const px = 7.85, pw = W - M - px;
  rect(s, px, 1.95, pw, 4.75, c.brand);
  T(s, "研究問題", { x: px + 0.35, y: 2.15, w: pw - 0.7, h: 0.45, bold: true, color: "F7D774" });
  T(s, "用比賽估的實力，會不會比自己填的更準？分隊會不會更平均？", { x: px + 0.35, y: 2.65, w: pw - 0.7, h: 1.4, bold: true, color: "FFFFFF" });
  hline(s, px + 0.35, 4.2, pw - 0.7, "2A4A6E");
  T(s, "事先訂好的判定標準", { x: px + 0.35, y: 4.35, w: pw - 0.7, h: 0.45, bold: true, color: "F7D774" });
  T(s, [{ text: "① 排名準度高 0.05 以上", options: { breakLine: true } }, { text: "② 每局分差少 0.2 分以上", options: { breakLine: true } }, { text: "兩項都過才算成立", options: { color: c.navTxt } }],
    { x: px + 0.35, y: 4.85, w: pw - 0.7, h: 1.7, color: "FFFFFF", paraSpaceAfter: 4 });
  N[2] = "先說我為什麼做這個題目。我常去球館臨打，也常打學校野場。場次都會寫程度，但來的人還是強弱差很多，因為很多人填的程度不準。我用模擬算過，只看自己填的程度，放進來的人大約三分之一其實不夠強。所以我想做一個平台，用大家打過的比賽來估實力。我想回答兩件事：第一，這樣估會不會比自己填的準？第二，用它來分隊，會不會更平均？兩個及格標準我事先就訂好，兩個都過才算成功。";

  // ===== 3 資料 =====
  s = page(1, 3, "三份資料各管一件事：定機率、驗模型、對答案", "D1 openvolley/datavolley；D2 volleystat（德甲 2013–2019）；D3 repo 的 volley-sim/");
  table(s, 3, [["資料", "規模", "授權", "在專題裡做什麼"],
    ["D1 範例比賽", "127 球", "MIT", "設定發球、攻擊成功的機率"],
    ["D2 德國職業聯賽", "6,330 局", "CC0", "檢查模型猜比分準不準"],
    ["D3 模擬 4 家球館", "150 人、772 局", "自產", "知道真實實力，可以對答案"]],
    { x: M, y: 1.95, w: CW, colW: [3.3, 3.0, 1.2, CW - 7.5], rowH: 0.66 },
    "三份資料對照表。D1 範例比賽 127 球，MIT 授權，用來設定發球與攻擊成功機率；D2 德國職業聯賽 6,330 局，CC0，用來檢查模型；D3 模擬 4 家球館 150 人 772 局，自行產生，知道真實實力可對答案。");
  [["攻擊得分率", "29%", "D1 → 模擬器"], ["德甲比分", "6,330 局", "D2 → 檢查"], ["模擬球員", "150 人", "D3 → 對答案"]].forEach(([h, v, note], i) => {
    const w = (CW - 0.6) / 3, x = M + i * (w + 0.3);
    T(s, [{ text: v + " ", options: { fontSize: 36, bold: true, color: i === 2 ? c.accentInk : c.brand } }, { text: h, options: { color: c.ink } }], { x, y: 4.95, w, h: 0.6, valign: "bottom" });
    T(s, note, { x, y: 5.55, w, h: 0.4, color: c.muted });
  });
  soWhat(s, "沒有標準答案，就用模擬補上；三份資料用同一條規則串起來。", { x: M, y: 6.05, w: CW, h: 0.8 });
  N[3] = "要知道估得準不準，就要有正確答案。但現實中沒有人知道每個人的真實實力，所以我用三份資料。第一份是比賽範例，用來知道發球、攻擊多常得分。第二份是德國職業聯賽的比分，用來測試模型猜得準不準。第三份是我模擬的四家球館、一百五十位球員，因為是我自己產生的，知道正確答案。";

  // ===== 4 模型 =====
  s = page(1, 4, "每一球都偏向強隊；打越多局，估計範圍越窄", "逐球 Bradley–Terry 模型（Bradley & Terry, 1952）；範圍寬度依平台公式 SE = 0.6 ÷ √(1 + 0.044 × 局數)");
  sectionHead(s, "A", "實力差 → 每一球的得分機率", M, 1.9, 5.9);
  s.addImage({ path: IMG("curve_light.png"), x: M, y: 2.5, w: 5.9, h: 3.25, objectName: "chartCurve", altText: "S 形曲線：橫軸是兩隊實力差，縱軸是 A 隊得分機率。實力相同時 50%，實力差 1 時約 73%。" });
  sectionHead(s, "B", "打越多局，估計越有把握", M + 6.23, 1.9, 5.9);
  s.addImage({ path: IMG("certainty_light.png"), x: M + 6.23, y: 2.5, w: 5.9, h: 3.25, objectName: "chartCertainty", altText: "遞減曲線：橫軸是已打局數，縱軸是 95% 範圍寬度。0 局 2.35，24 局 1.64，152 局 0.98。" });
  soWhat(s, "自報程度只當起點，每打一局就修正一次；要約 150 局範圍才縮到一半以下，所以紀錄必須跨球館累積。", { x: M, y: 5.95, w: CW, h: 0.9 });
  N[4] = "模型的想法很簡單：每一球都像擲硬幣，但硬幣會偏向比較強的一隊，兩隊差越多，偏得越多。每個人一開始用自己填的程度，每打一局，系統就修正一次。右圖是誤差範圍，打得越多，範圍越窄。大約要一百五十局，範圍才縮成一半。所以紀錄要能跨館累積。";

  // ===== 5 研究設計 =====
  s = page(1, 5, "研究設計：先訂標準，模型不看答案，再用新資料重跑", "repo 的 volley-sim/、r-rating-model/、python-team-split/、confirmatory/；流程圖以 Mermaid 繪製");
  const fwid = CW - 0.4, fh = fwid * 675 / 2352;
  s.addImage({ path: IMG("flow_light.png"), x: M + 0.2, y: 1.9, w: fwid, h: fh, objectName: "flowArch", altText: "流程圖：公開比賽資料用來設定機率；Python 模擬球館產生比賽紀錄；R 用比賽紀錄估出每人實力；評分交給 Python 做報名門檻和自動分隊；模擬的真實實力只拿來對答案。" });
  [["資料", "150 人、772 局"], ["評估", "前 6 週估、後 2 週測"], ["確認性重跑", "1,000 份新資料"]].forEach(([h, v], i) => {
    const w = (CW - 0.6) / 3, x = M + i * (w + 0.3), y = 5.35;
    rect(s, x, y, w, 0.07, i === 2 ? c.accent : c.brand);
    T(s, h, { x, y: y + 0.18, w, h: 0.45, bold: true, color: i === 2 ? c.accentInk : c.brand });
    T(s, v, { x, y: y + 0.68, w, h: 0.5, bold: true });
  });
  N[5] = "這張是整個流程。我先用 Python 模擬比賽，再用 R 算出每個人的實力，最後用 Python 做報名和分隊。模型在算的時候看不到真實答案，只有最後對答案才用。我先用前六週的比賽估實力，再看後兩週猜得準不準；最後換一千份新資料重做一次，確定不是運氣好。";

  // ===== 6 報名門檻＋示範 =====
  s = page(2, 6, "報名門檻改看達標機率，誤放從 24% 降到 17%", "python-team-split/results/threshold.json（模擬）；右圖：platform/gemini/、python-team-split/web/split.html");
  table(s, 6, [["放行規則", "正確放行", "誤放"], ["現況：自報 ≥ 4 級", "89.5%", "23.7%"], ["達標機率 ≥ 0.34", "87.2%", "17.1%"], ["誤放上限 5%", "65.3%", "5.0%"]],
    { x: M, y: 1.95, w: 7.7, colW: [3.9, 1.9, 1.9], rowH: 0.62 },
    "報名門檻比較表。現況只看自報 4 級以上放行：正確放行 89.5%、誤放 23.7%。改用達標機率 0.34 以上：正確放行 87.2%、誤放 17.1%。誤放上限 5%：正確放行 65.3%、誤放 5.0%。", 2);
  T(s, "平台的三段式規則", { x: M, y: 4.55, w: 7.7, h: 0.45, bold: true, color: c.brand });
  [["≥ 80%", "直接放行", c.good], ["20–80%", "先試打", c.muted], ["≤ 20%", "建議改場", c.accentInk]].forEach(([v, lab, col], i) => {
    const w = 2.4, x = M + i * (w + 0.25), y = 5.05;
    rect(s, x, y, w, 0.08, col);
    T(s, [{ text: v, options: { bold: true, color: col, breakLine: true } }, { text: lab, options: { color: c.ink } }], { x, y: y + 0.12, w, h: 0.85 });
  });
  soWhat(s, "放對的人幾乎沒少，誤放少了約三成。", { x: M, y: 6.1, w: 7.7, h: 0.75, bold: true });
  const dx = 8.65, dw = W - M - dx, dh = 1.65, iw = dh * 1160 / 629, ix = W - M - iw;
  rect(s, dx, 1.95, dw, 0.55, c.accent);
  T(s, "▶ 切到網頁示範", { x: dx, y: 1.95, w: dw, h: 0.55, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
  [["① 報名平台", "demo_platform.png", "shotPlatform", "報名平台「報名與分組」頁截圖：P05 報宵夜場，達標機率約 15%，建議改報晚餐場。"],
   ["② 分隊工具", "demo_split.png", "shotSplit", "分隊工具結果截圖：同一份 30 人名單分 5 隊，最強與最弱隊的強度差：隨機 0.44、自報程度蛇形 0.47、評分最佳化 0.01，下方是各隊強度點圖。"]].forEach(([cap, f, nm, alt], i) => {
    const y = 2.6 + i * (dh + 0.6);
    T(s, cap, { x: ix, y, w: iw, h: 0.42, bold: true, color: c.brand });
    s.addShape(pres.shapes.RECTANGLE, { x: ix - 0.02, y: y + 0.43, w: iw + 0.04, h: dh + 0.04, fill: { color: c.line }, line: { color: c.line, width: 0 }, objectName: "deco" + (++n) });
    s.addImage({ path: IMG(f), x: ix, y: y + 0.45, w: iw, h: dh, objectName: nm, altText: alt });
  });
  N[6] = "接下來看成果。第一個用途是報名門檻。系統會算出你夠格的機率，用這個機率決定能不能報名。這樣做，不夠格卻被放進來的人，從 24% 降到 17%。實際用起來是這樣。【切到分頁 1：報名平台】【點「我的檔案」→「示範 A」】P05 還沒打過球，系統只能看他自己填的程度，所以範圍很寬。【點「示範 B」】P01 在 4 家球館打過 24 局，範圍就窄很多。【點「示範 A」→「以此身分前往報名」】P05 想報宵夜場，這場要中高階以上。系統算出他夠格的機率只有 15% 左右，所以建議他改報晚餐場。【切到分頁 2：分隊工具，按「三種方法一起分隊」】第二個用途是分隊。我寫的程式會把同一份 30 人名單，用三種方法分成 5 隊。【往下捲到「分隊結果比較」】看最強和最弱兩隊差多少：隨機分差 0.44，照自己填的程度分差 0.47，用系統估的實力分只差 0.01。【滑鼠移到點圖】每個點是一隊，系統分的五隊幾乎疊在一起。不過這只是一個晚上，一千個晚上平均起來，效果沒這麼大，下一張說明。【切回簡報】";

  // ===== 7 主結果 =====
  s = page(2, 7, "排名準度大幅過關；分隊有改善，但沒到事先訂的門檻", "confirmatory/results/summary.json｜1,000 份新種子模擬資料，色帶是 95% 區間");
  s.addImage({ path: IMG("conf_light.png"), x: M, y: 1.95, w: 7.6, h: 4.4, objectName: "chartConf", altText: "兩條數線。① 排名準度：評分比自報的 Spearman 高 0.188，區間 0.185 到 0.191，遠超過門檻 0.05。② 分隊：每局少差 0.263 分，區間 0.180 到 0.345，下限沒到門檻 0.2。" });
  const rx = 8.65, rw = W - M - rx;
  kpi(s, rx, 1.85, rw, "+0.188", c.good, "① 排名準度：過關", "門檻 0.05，999 份過");
  hline(s, rx, 3.65, rw);
  kpi(s, rx, 3.8, rw, "0.263", c.accentInk, "② 每局少差：未達", "下限 0.18 < 門檻 0.2");
  soWhat(s, "主問題不成立；標準沒有事後改。", { x: rx, y: 5.7, w: rw, h: 1.15, bold: true });
  N[7] = "這張回答我的兩個問題。第一，排名有沒有比較準？系統比自己填的準了 0.188，及格線是 0.05，輕鬆過關。第二，分隊有沒有更平均？每局分差平均少了 0.26 分，但保守估計只有 0.18，沒到 0.2 的及格線。兩個都要過才算成功，所以照事先訂的規則，這次不算成功。標準也沒有事後改。";

  // ===== 8 方法比較 =====
  s = page(2, 8, "和六種做法比，我的模型排名最準、分出的隊伍最平均", "model-compare/results/summary.json｜確認性種子前 100 份，前 6 週估、後 2 週測");
  s.addImage({ path: IMG("methods_light.png"), x: M, y: 1.9, w: 7.6, h: 4.6, objectName: "chartMethods", altText: "橫條圖：七種方法的名次和真實實力相關。我的模型 0.827 最高，加自報起點 0.826，即時更新版 0.811，Elo 0.792，Glicko-1 0.709，只看自報 0.669，不看自報 0.594 最低。" });
  kpi(s, rx, 1.85, rw, "+0.035", c.brand, "排名比 Elo 準", "100 份資料中贏 88 份");
  hline(s, rx, 3.65, rw);
  kpi(s, rx, 3.8, rw, "0.54", c.brand, "強弱隊差距最小", "自報 0.77、Elo 0.58");
  soWhat(s, "不看自報反而最差：自報是好起點。", { x: rx, y: 5.7, w: rw, h: 1.15 });
  N[8] = "可能有人懷疑，是不是我的模型不夠好？所以我和另外六種做法比。結果我的模型排名最準、分隊也最平均。而完全不看自己填的程度反而最差，表示自己填的還是有用，只是要靠比賽修正。";

  // ===== 9 敏感度 =====
  s = page(2, 9, "分隊只差一點，關鍵在野場的局太短", "sensitivity/results/summary.json｜11 種設定，基準 200 份、其他各 40 份；探索性分析");
  s.addImage({ path: IMG("sens_light.png"), x: M, y: 1.9, w: 7.4, h: 4.75, objectName: "chartSens", altText: "點與區間圖：11 種設定下評分分隊每局少差的分數。基準 0.26；全部打 15 分 0.20；全部打 25 分 0.54 最高，區間 0.42 到 0.65；實力影響減半 0.15 最低。門檻 0.2 畫成虛線，多數設定的區間跨過門檻。" });
  const r9 = 8.45, r9w = W - M - r9;
  kpi(s, r9, 1.85, r9w, "0.54", c.accentInk, "每局打到 25 分", "只打 15 分時剩 0.20");
  hline(s, r9, 3.65, r9w);
  kpi(s, r9, 3.8, r9w, "0.78→0.53", c.brand, "強弱隊差距縮小三成", "隊伍其實有變平均");
  soWhat(s, "方法有效，但短局比分拉不開。", { x: r9, y: 5.7, w: r9w, h: 1.15 });
  N[9] = "那為什麼分隊只進步一點？我換了十一種條件重算，發現關鍵是一局打幾分。打到 25 分，進步有 0.54 分；只打 15 分，就只剩 0.2。也就是說，隊伍其實變平均了，只是野場一局太短，分數差不太出來。";

  // ===== 10 驗證 =====
  s = page(3, 10, "程式檢查全數通過；模型有一項沒過：真實比賽更接近", "python-team-split/tests/；crosscheck-bundesliga/results/summary.json（德甲 5,982 局 vs 模擬）");
  const checks = [["60 個自動測試全過", 1], ["同一設定重跑，結果一模一樣", 1], ["GitHub 在乾淨環境從頭重跑", 1], ["德甲上半季猜下半季：68.5%", 1], ["機率校準：預測和實際幾乎一致", 1], ["比分分布：模擬的一面倒太多", 0]];
  T(s, "程式", { x: M, y: 1.9, w: 5.9, h: 0.45, bold: true, color: c.brand });
  T(s, "模型", { x: M, y: 3.85, w: 5.9, h: 0.45, bold: true, color: c.brand });
  checks.forEach(([t, ok], i) => {
    const y = 2.38 + i * 0.5 + (i >= 3 ? 0.5 : 0);
    tick(s, ok ? I.ok : I.no, M, y + 0.03);
    T(s, t, { x: M + 0.55, y, w: 5.6, h: 0.46, bold: !ok, color: ok ? c.ink : c.accentInk });
  });
  T(s, "比分接近和一面倒的比例", { x: 6.73, y: 1.9, w: 6.0, h: 0.45, bold: true, color: c.brand });
  s.addImage({ path: IMG("cross_light.png"), x: 6.73, y: 2.35, w: 5.6, h: 3.64, objectName: "chartCross", altText: "長條圖：比分差 3 分以內的局，德甲 33%、模擬 27%；差 10 分以上的局，德甲 15%、模擬 25%。模擬比真實比賽更常一面倒。" });
  soWhat(s, [{ text: "分隊結果保守看待。A/A 測試也發現同一晚的局不獨立，分析單位改成「一晚」。", options: { color: c.brand } }], { x: M, y: 6.1, w: CW, h: 0.78 });
  N[10] = "前面的數字都來自模擬，老師要求說明結果可不可信，這張是我的檢查。程式方面，60 個自動測試全部通過，重跑結果都一樣。模型方面，用德甲上半季猜下半季，大約七成猜對。但有一項沒過：真實比賽比我的模擬更膠著，所以分隊的結果，我會保守看待。";

  // ===== 11 AI 協作 =====
  s = page(3, 11, "AI 負責寫程式，關鍵決定由我來做", "ai-log/00_階段大綱.md；ai-skill/skills/balance-teams/；工具：Claude、Gemini Canvas");
  const steps = ["Define", "Plan", "Review", "Code", "Test", "Reflect"], chipW = (CW - 5 * 0.12) / 6;
  steps.forEach((st, i) => {
    const x = M + i * (chipW + 0.12), mine = i === 0 || i === 2 || i === 5;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.9, w: chipW, h: 0.55, rectRadius: 0.27, fill: { color: mine ? c.accent : c.brand2 }, line: { color: mine ? c.accent : c.brand2, width: 0 }, objectName: "deco" + (++n) });
    T(s, st, { x, y: 1.9, w: chipW, h: 0.55, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
  });
  T(s, "橘色＝我主導的步驟", { x: M, y: 2.5, w: CW, h: 0.4, color: c.muted });
  table(s, 11, [["遇到的情況", "我的決定", "原因"],
    ["野場沒有現成比賽紀錄", "公開資料＋模擬", "沒人能每晚記比分"],
    ["NCAA 條款禁止抓資料", "改用德甲（CC0）", "合法、可以公開"],
    ["怕看完結果才改標準", "先訂門檻再重跑", "結果才可信"]],
    { x: M, y: 3.0, w: CW, colW: [4.3, 3.8, CW - 8.1], rowH: 0.6 },
    "人工決策表。野場沒有現成比賽紀錄，決定用公開資料加模擬，因為沒人能每晚記比分；NCAA 條款禁止抓資料，改用德甲 CC0 資料；為避免看完結果才改標準，先訂門檻再重跑。");
  soWhat(s, [{ text: "可重用技能 balance-teams：", options: { bold: true, color: c.brand } }, { text: "分隊前先檢查名單，測 5 次（含 2 種錯誤名單），有錯就停下來說明。", options: { color: c.brand } }], { x: M, y: 5.75, w: CW, h: 1.1 });
  N[11] = "除了結果可信，老師也要求說明怎麼和 AI 合作。我照老師給的六個步驟做。程式大多是 AI 寫的，但重要的決定是我做的。例如，野場沒有比賽紀錄，我決定用公開資料加模擬；NCAA 不准抓資料，我改用德國聯賽；及格標準我在看結果前就訂好。我也做了一個可以重複使用的 AI 工具，分隊前會先檢查名單有沒有錯。";

  // ===== 12 修正示例 =====
  s = page(3, 12, "修正示例：技能少算一個人，修好後再手算查核", "ai-skill/skills/balance-teams/runs/D01_fix.diff、ai-skill/docs/skill-run-log.md");
  const c3 = (CW - 2 * 0.75) / 3;
  [["修正前", "9 行", "報告寫 8 人，重複的那行被默默跳過", c.accentInk], ["修正後", "9 → 8", "列出 9 行、8 人通過，說明擋掉哪一行", c.good], ["查核", "24 : 24", "手算 8 人名單：兩隊都是 24 分，各一位舉球", c.brand]].forEach(([h, big, b, col], i) => {
    const x = M + i * (c3 + 0.75);
    rect(s, x, 1.95, c3, 0.07, col);
    T(s, h, { x, y: 2.12, w: c3, h: 0.5, bold: true, color: col });
    T(s, big, { x, y: 2.6, w: c3, h: 0.8, fontSize: 44, bold: true, color: col });
    T(s, b, { x, y: 3.45, w: c3, h: 1.3 });
    if (i < 2) s.addImage({ data: I.arrow, x: x + c3 + 0.17, y: 2.75, w: 0.42, h: 0.42, objectName: "deco" + (++n), altText: "" });
  });
  rect(s, M, 4.95, CW, 1.9, c.soft); rect(s, M, 4.95, 0.09, 1.9, c.accent);
  T(s, [{ text: "我的反思", options: { bold: true, color: c.accentInk, breakLine: true } },
        { text: "技術交給 AI，想法、方向和最後確認是我。我改最多的是風格和細節：太像 AI 寫的、不夠白話的地方，都要求重改到我自己講得出來。", options: { color: c.brand } }],
    { x: M + 0.3, y: 4.95, w: CW - 0.5, h: 1.9, valign: "middle", paraSpaceAfter: 4 });
  N[12] = "這是一個 AI 出錯、被我抓出來的例子。這個工具第一次跑時，說名單有 8 個人，但名單其實有 9 行，有一個重複的人被偷偷跳過。修好之後，它會清楚列出幾行、幾人通過、哪一行被擋掉。回頭看，寫程式、跑模擬、做網站，大多是 AI 幫我完成的。我負責想法和方向，像是要解決什麼問題、標準訂在哪裡，最後也是我確認結果能不能用。我改最多的是文字，AI 寫的東西常常太像 AI，或講得不清楚，我都要它重改，直到我自己看得懂、也講得出來。";

  // ===== 13 結論 =====
  s = page(4, 13, "結論：排名做得到，分隊還要真實資料來證明", "confirmatory/results/summary.json；python-team-split/results/threshold.json");
  table(s, 13, [["問題", "結果（95% 區間）", "門檻", "判定"],
    ["① 排名準度", "+0.188（0.185–0.191）", "≥ 0.05", "成立"],
    ["② 分隊均衡", "0.263（0.180–0.345）", "下限 ≥ 0.2", "未達"],
    ["主問題", "兩項都要成立", "—", "不成立"]],
    { x: M, y: 1.95, w: CW, colW: [2.6, 4.9, 2.4, CW - 9.9], rowH: 0.6 },
    "結論計分表。排名準度 +0.188，區間 0.185 到 0.191，門檻 0.05，成立；分隊均衡 0.263，區間 0.180 到 0.345，下限未達 0.2，未達；主問題需兩項都成立，判定不成立。", 3);
  const hw = (CW - 0.5) / 2;
  sectionHead(s, "✓", "可以說", M, 4.6, hw);
  T(s, [{ text: "比賽估的排名比自報準", options: { bullet: true, breakLine: true } }, { text: "報名誤放 24% → 17%", options: { bullet: true } }], { x: M, y: 5.2, w: hw, h: 1.5, paraSpaceAfter: 6 });
  sectionHead(s, "✗", "還不能說", M + hw + 0.5, 4.6, hw);
  T(s, [{ text: "真實球館一定有效（全是模擬）", options: { bullet: true, breakLine: true } }, { text: "比分接近＝大家打得開心", options: { bullet: true } }], { x: M + hw + 0.5, y: 5.2, w: hw, h: 1.5, paraSpaceAfter: 6 });
  soWhat(s, "最有把握的用途是報名門檻；分隊要等真實資料。", { x: M, y: 6.05, w: CW, h: 0.8, bold: true });
  N[13] = "最後整理結論。第一，用比賽估實力，比自己填的準，這點成立。第二，用在報名，不夠格卻被放進來的人從 24% 降到 17%。第三，分隊有進步，但沒到我訂的標準。限制是資料都是模擬的，而且分數接近，不代表大家打得開心。";

  // ===== 14 下一步 =====
  s = page(4, 14, "要在真實球館證明分隊，一館要 128 週，跨 20 館約 6–7 週", "python-team-split/results/design.json（α = 0.05、檢定力 80%）；sensitivity/results/summary.json");
  T(s, "評估晚數越多，區間越窄", { x: M, y: 1.9, w: 5.6, h: 0.45, bold: true, color: c.brand });
  s.addImage({ path: IMG("nights_light.png"), x: M, y: 2.35, w: 5.6, h: 3.4, objectName: "chartNights", altText: "點與區間圖：評估 1、2、4、8 晚時，分隊改善的 95% 區間半寬分別是 0.18、0.13、0.09、0.07；8 晚時下限才接近門檻 0.2。" });
  const r14 = 6.75, w14 = W - M - r14;
  kpi(s, r14, 1.85, w14, "512 晚", c.accentInk, "每種分法要的晚數", "才分得出評分和自報分隊的差別");
  hline(s, r14, 3.65, w14);
  [["到 2–3 家球館收真實比分"], ["用真實資料重新校準門檻"], ["問球友打得開不開心"]].forEach(([t], i) =>
    T(s, [{ text: String(i + 1).padStart(2, "0") + "　", options: { bold: true, color: c.accentInk } }, { text: t }], { x: r14, y: 3.85 + i * 0.6, w: w14, h: 0.5 }));
  rect(s, M, 5.9, CW, 0.98, c.brand);
  T(s, [{ text: "成果網站", options: { bold: true, color: "F7D774", breakLine: true } },
        { text: "damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball", options: { color: "FFFFFF", hyperlink: { url: "https://damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball/" } } }],
    { x: M + 0.25, y: 5.9, w: CW - 0.35, h: 0.98, valign: "middle" });
  N[14] = "既然分隊還沒被證明，下一步就是用真實資料。那要收多少資料才夠？我算過，每種分法大約要 512 個晚上。一家球館要兩年多，二十家一起收只要六到七週，這也是平台一定要跨球館的原因。所以我想先找兩三家球館收真實比分，也問問大家打得開不開心。【切到成果網站首頁，停約 5 秒】程式、報告和平台，都放在這個網站。【切回簡報】";

  // ===== 15 參考 =====
  s = page(4, 15, "參考資料與授權", "完整 23 筆參考資料見書面報告 G09_Report；AI 使用紀錄見 repo 的 ai-log/");
  T(s, ["Bradley & Terry (1952). Biometrika 39, 324–345.", "Elo (1978). The Rating of Chessplayers. Arco.", "Glickman (1999). JRSS-C 48, 377–394.",
        "Morris et al. (2019). Stat Med 38, 2074–2102.", "Ferrante & Fonseca (2014). JQAS 10(2), 91–98.", "吳漢銘（2026）。期末專題指引 v1.1。"]
    .map((t, k, a) => ({ text: t, options: { bullet: true, breakLine: k < a.length - 1 } })), { x: M, y: 2.0, w: 7.6, h: 4.6, fontSize: 20, paraSpaceAfter: 10, name: "refList" });
  vline(s, 8.55, 2.0, 4.5);
  T(s, "資料與軟體授權", { x: 8.9, y: 2.0, w: 3.8, h: 0.5, bold: true, color: c.brand });
  T(s, ["datavolley：MIT", "volleystat：CC0", "Pyodide：MPL-2.0", "思源黑體：OFL", "AI：Claude、Gemini"].map((t, k, a) => ({ text: t, options: { breakLine: k < a.length - 1 } })),
    { x: 8.9, y: 2.6, w: 3.8, h: 3.8, paraSpaceAfter: 10 });
  N[15] = "以上是參考資料。謝謝大家。";

  pres.slides.forEach((sl, i) => { if (N[i + 1]) sl.addNotes(N[i + 1]); });
  const dir = path.dirname(path.resolve(OUT));
  fs.writeFileSync(path.join(dir, "notes.json"), JSON.stringify(N, null, 1));
  fs.writeFileSync(path.join(dir, "tables.json"), JSON.stringify(TABLES, null, 1));
  await pres.writeFile({ fileName: OUT });
  console.log("wrote", OUT);
})().catch(e => { console.error(e); process.exit(1); });
