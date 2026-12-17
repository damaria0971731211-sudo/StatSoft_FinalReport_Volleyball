// 錄影報告簡報 v4（12/17）：A 網站同款淺色版型
// 老師規範：16:9、五段結構、標題 28–36（本版 32，封面 48）、內文 ≥ 24、圖表 ≥ 18、頁碼、圖表註來源＋替代文字
// 小字例外：上方分頁列、頁尾來源行（14）與參考資料清單（20）；物件名以 foot/src/refList 開頭，check_slides.py 放行
const pptxgen = require("pptxgenjs");
const React = require("react"), RDS = require("react-dom/server"), sharp = require("sharp");
const gi = require("react-icons/gi"), fa = require("react-icons/fa");
const path = require("path"), fs = require("fs");
const IMG = (f) => path.join(__dirname, "img", f);
const OUT = process.argv[2] || "deck.pptx";

const W = 13.333, H = 7.5, M = 0.7, LANG = "zh-TW", FONT = "Microsoft JhengHei";
// 與網站 assets/style.css 同色；accentInk 用在白底文字（對比 5:1 以上）
const c = { bg: "FFFFFF", ink: "16191D", muted: "5B6470", brand: "0F2A47", brand2: "173A60", accent: "E8590C", accentInk: "C2410C",
  soft: "F5F6F8", line: "E1E4E8", good: "0A7A32", navTxt: "B8C7D9", todo: "FFF7D6", todoInk: "7A5800" };
const SECS = ["題目與動機", "資料與方法", "展示與成果", "驗證與 AI 協作", "結論與限制"];

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; pres.title = "跨球館排球實力評分與報名平台"; pres.author = "Iris";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
let n = 0;
const T = (s, text, o = {}) => s.addText(text, Object.assign({ isTextBox: true, lang: LANG, margin: 0, fontFace: FONT, fontSize: 24, color: c.ink, valign: "top", objectName: o.name || "t" + (++n) }, o));
const rect = (s, x, y, w, h, fill, extra = {}) => s.addShape(pres.shapes.RECTANGLE, Object.assign({ x, y, w, h, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: "deco" + (++n) }, extra));
const hline = (s, x, y, w, color = c.line, wt = 1.5) => s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width: wt }, objectName: "deco" + (++n) });
async function icon(Comp, color) { const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: "512" })); return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64"); }

// 母片：上方深藍分頁列（同網站導覽）＋頁碼
pres.defineSlideMaster({ title: "PAGE", background: { color: c.bg },
  objects: [{ rect: { x: 0, y: 0, w: W, h: 0.5, fill: { color: c.brand }, line: { color: c.brand, width: 0 } } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.82, w: W - 2 * M, h: 0.72, fontSize: 32, bold: true, color: c.brand, fontFace: FONT, valign: "middle", align: "left", margin: 0, lang: LANG }, text: "" } }],
  slideNumber: { x: W - M - 0.8, y: 6.95, w: 0.8, h: 0.35, fontSize: 16, color: c.muted, align: "right", fontFace: FONT } });
pres.defineSlideMaster({ title: "COVER", background: { color: c.bg }, objects: [
  { placeholder: { options: { name: "title", type: "title", x: M, y: 1.75, w: 8.0, h: 2.2, fontSize: 48, bold: true, color: c.brand, fontFace: FONT, valign: "top", align: "left", margin: 0, lang: LANG }, text: "" } }] });

function page(sec, titleText, source) {
  const s = pres.addSlide({ masterName: "PAGE" });
  s.addText(titleText, { placeholder: "title" });
  rect(s, M, 1.62, 0.9, 0.07, c.accent);
  T(s, "跨球館排球實力評分", { x: M, y: 0, w: 3.0, h: 0.5, fontSize: 14, bold: true, color: "FFFFFF", valign: "middle", name: "foot" + (++n) });
  const tw = 1.95;
  SECS.forEach((name, i) => {
    const x = W - M - (SECS.length - i) * tw;
    T(s, name, { x, y: 0, w: tw, h: 0.5, fontSize: 14, color: i === sec ? "FFFFFF" : c.navTxt, bold: i === sec, align: "center", valign: "middle", name: "foot" + (++n) });
    if (i === sec) rect(s, x + 0.3, 0.44, tw - 0.6, 0.06, c.accent);
  });
  if (source) T(s, "來源：" + source, { x: M, y: 6.98, w: 10.5, h: 0.3, fontSize: 14, color: c.muted, name: "src" + (++n) });
  return s;
}
function bigNum(s, x, y, w, num, color, label, note) {
  T(s, num, { x, y, w, h: 0.95, fontSize: 54, bold: true, color });
  T(s, label, { x, y: y + 0.95, w, h: 0.45, bold: true });
  if (note) T(s, note, { x, y: y + 1.42, w, h: 0.45, color: c.muted });
}
function numbered(s, x, y, w, k, head, body, colr = c.accentInk) {
  T(s, String(k).padStart(2, "0"), { x, y, w: 0.9, h: 0.6, fontSize: 32, bold: true, color: colr });
  T(s, head, { x: x + 1.0, y: y + 0.02, w: w - 1.0, h: 0.5, bold: true, color: c.brand });
  if (body) T(s, body, { x: x + 1.0, y: y + 0.55, w: w - 1.0, h: 0.5, color: c.muted });
}
function todo(s, text, o) {
  s.addShape(pres.shapes.RECTANGLE, { x: o.x, y: o.y, w: o.w, h: o.h, fill: { color: c.todo }, line: { color: "D9B400", width: 1.5, dashType: "dash" }, objectName: "deco" + (++n) });
  T(s, text, { x: o.x + 0.3, y: o.y, w: o.w - 0.6, h: o.h, bold: true, color: c.todoInk, valign: "middle", name: "todo" + (++n) });
}
function quote(s, text, o) {
  rect(s, o.x, o.y, o.w, o.h, c.soft);
  rect(s, o.x, o.y, 0.1, o.h, c.accent);
  T(s, text, { x: o.x + 0.35, y: o.y, w: o.w - 0.55, h: o.h, valign: "middle", color: c.brand, bold: !!o.bold });
}
function demoTag(s, text) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: W - M - 3.3, y: 0.9, w: 3.3, h: 0.6, rectRadius: 0.3, fill: { color: c.accent }, line: { color: c.accent, width: 0 }, objectName: "deco" + (++n) });
  T(s, text, { x: W - M - 3.3, y: 0.9, w: 3.3, h: 0.6, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
}
const check = (s, ic, x, y) => s.addImage({ data: ic, x, y, w: 0.42, h: 0.42, objectName: "deco" + (++n), altText: "" });

(async () => {
  const I = { ball: await icon(gi.GiVolleyballBall, "FFFFFF"), ok: await icon(fa.FaCheckCircle, c.good), no: await icon(fa.FaTimesCircle, c.accentInk),
    arrow: await icon(fa.FaArrowRight, c.accent) };
  const N = {};

  // ===== 1 封面（題目與動機）=====
  let s = pres.addSlide({ masterName: "COVER" });
  rect(s, 8.9, 0, W - 8.9, H, c.brand);
  s.addShape(pres.shapes.OVAL, { x: 9.55, y: 1.6, w: 3.1, h: 3.1, fill: { color: c.accent }, line: { color: c.accent, width: 0 }, objectName: "deco" + (++n) });
  s.addImage({ data: I.ball, x: 9.95, y: 2.0, w: 2.3, h: 2.3, objectName: "deco" + (++n), altText: "" });
  T(s, "球員與比賽\n皆為模擬資料", { x: 9.2, y: 5.2, w: 3.8, h: 1.0, color: "FFFFFF", align: "center" });
  s.addText("跨球館排球\n實力評分與報名平台", { placeholder: "title" });
  T(s, "115-1 程式設計與統計軟體｜期末專題", { x: M, y: 1.1, w: 8, h: 0.5, bold: true, color: c.accentInk });
  T(s, "用大家在各球館打過的比賽，估出比「自己填的程度」更準的實力，拿來設報名門檻和分隊。", { x: M, y: 4.2, w: 7.7, h: 1.3 });
  T(s, "Iris（一人一組）｜第 29 組（G29）", { x: M, y: 6.0, w: 7.7, h: 0.5, color: c.muted });
  N[1] = "大家好，我是 Iris，這組只有我一個人。題目是「跨球館排球實力評分與報名平台」。影片裡的球員和比賽都是模擬的，不是真人。";

  // ===== 2 痛點與主問題 =====
  s = page(0, "分隊常常一面倒，問題出在「自己填的程度」");
  [["實力不均", "強的人擠在同一隊"], ["自報不準", "有人填高、有人填低"], ["紀錄不互通", "換一家球館就重來"]].forEach(([h, b], i) => numbered(s, M, 2.0 + i * 1.25, 6.0, i + 1, h, b));
  quote(s, "「標了程度，來的人還是差很多」", { x: M, y: 5.75, w: 6.2, h: 0.95, bold: true });
  rect(s, 7.3, 2.0, W - M - 7.3, 4.7, c.brand);
  T(s, "我想回答的問題", { x: 7.65, y: 2.25, w: 4.7, h: 0.5, bold: true, color: "F7D774" });
  T(s, "用比賽結果估的實力，會不會比自己填的更準？分隊會不會更平均？", { x: 7.65, y: 2.85, w: 4.7, h: 1.9, fontSize: 28, bold: true, color: "FFFFFF" });
  hline(s, 7.65, 4.95, 4.6, "2A4A6E");
  T(s, [{ text: "事先訂好的標準", options: { bold: true, color: "F7D774", breakLine: true } },
        { text: "排名準度至少 +0.05", options: { color: "FFFFFF", breakLine: true } },
        { text: "每局分差至少少 0.2 分", options: { color: "FFFFFF" } }], { x: 7.65, y: 5.1, w: 4.7, h: 1.5 });
  N[2] = "我很常去外面報名臨打，也常在學校體育館打球，常常發現：明明場次標了程度，來的人程度還是差很多。就算有程度分類，大家還是常誤會自己的程度，強的人擠在同一隊，比賽就一面倒。所以我想做一個網站，把報名、分隊和數據統計放在一起，讓球場的程度分配更平均，比賽有更多來回。我的問題是：用大家打過的比賽來估實力，會不會比自己填的更準，分隊也更平均？";

  // ===== 3 資料 =====
  s = page(1, "沒人知道真正實力，所以用三份資料", "D1 openvolley/datavolley（MIT）；D2 volleystat（CC0）；D3 自行產生（volley-sim/）");
  const cols3 = [["D1", "範例比賽", "127 球的逐球紀錄", "決定發球、攻擊成功的機率"],
                 ["D2", "德國職業聯賽", "6,330 局比分", "檢查模型在真實比賽準不準"],
                 ["D3", "模擬 4 家球館", "150 位虛擬球員", "知道真實實力，可以對答案"]];
  const cw = (W - 2 * M - 2 * 0.5) / 3;
  cols3.forEach(([id, name, size, use], i) => {
    const x = M + i * (cw + 0.5), y = 2.05;
    rect(s, x, y, cw, 0.08, i === 2 ? c.accent : c.brand);
    T(s, id, { x, y: y + 0.3, w: cw, h: 0.9, fontSize: 54, bold: true, color: i === 2 ? c.accentInk : c.brand });
    T(s, name, { x, y: y + 1.35, w: cw, h: 0.55, fontSize: 28, bold: true, color: c.brand });
    T(s, size, { x, y: y + 2.0, w: cw, h: 0.5, color: c.muted });
    T(s, use, { x, y: y + 2.75, w: cw, h: 1.0 });
  });
  N[3] = "可是沒有人知道每個人的真正實力，所以我用三份資料。範例比賽用來決定發球、攻擊成功的機率；德國職業聯賽六千多局的比分，用來檢查模型準不準；再模擬四家球館、一百五十個球員，因為是我產生的，知道真正實力，可以對答案。";

  // ===== 4 統計核心 =====
  s = page(1, "每一球像擲一枚會偏向強隊的硬幣", "逐球 Bradley–Terry 模型（Bradley & Terry, 1952）；示意圖");
  s.addImage({ path: IMG("curve_light.png"), x: M, y: 1.95, w: 6.2, h: 4.4, objectName: "chartCurve", altText: "曲線圖：橫軸是兩隊實力差，縱軸是 A 隊拿下一球的機率。實力相同時是 50%，A 隊越強機率越高，呈 S 形。" });
  const r4 = 7.4, r4w = W - M - r4;
  T(s, "怎麼估", { x: r4, y: 2.0, w: r4w, h: 0.5, bold: true, color: c.accentInk });
  T(s, [{ text: "自己填的程度當起點", options: { bullet: true, breakLine: true } },
        { text: "打越多，越相信比賽結果", options: { bullet: true, breakLine: true } },
        { text: "每人一個「可信範圍」", options: { bullet: true } }], { x: r4, y: 2.55, w: r4w, h: 1.8, paraSpaceAfter: 6 });
  hline(s, r4, 4.45, r4w);
  T(s, "假設與檢查", { x: r4, y: 4.6, w: r4w, h: 0.5, bold: true, color: c.accentInk });
  T(s, [{ text: "每球互不影響 → 用德甲比分檢查", options: { bullet: true, breakLine: true } },
        { text: "自報偏多少 → 換不同設定重算", options: { bullet: true } }], { x: r4, y: 5.15, w: r4w, h: 1.4, paraSpaceAfter: 6 });
  N[4] = "模型的想法是：每一球像擲一枚會偏向強隊的硬幣，兩隊差越多，偏得越明顯。每個人先用自己填的程度當起點，打越多，就越相信比賽結果。這裡假設每一球互不影響，所以我用德國聯賽的真實比分去檢查。";

  // ===== 5 架構 =====
  s = page(1, "資料怎麼流動：R 估實力，Python 做應用", "repo 的 volley-sim/、r-rating-model/、python-team-split/；Mermaid 繪製");
  const fwid = W - 2 * M, fh = fwid * 675 / 2352;
  s.addImage({ path: IMG("flow_light.png"), x: M, y: 2.0, w: fwid, h: fh, objectName: "flowArch", altText: "流程圖：公開比賽資料用來設定機率；Python 模擬球館產生比賽紀錄；R 用比賽紀錄估出每人實力；每人評分交給 Python 做報名門檻和自動分隊；模擬的真實實力只拿來對答案。" });
  T(s, "模擬資料裡藏著每個人的「真實實力」，模型看不到，只拿來對答案。", { x: M, y: 2.0 + fh + 0.35, w: fwid, h: 0.5 });
  N[5] = "整個流程是這樣：公開比賽資料用來設定機率，Python 模擬出球館的比賽紀錄；R 用這些紀錄估出每個人的實力；最後再交回 Python，做報名門檻和自動分隊。模擬的真實實力只拿來對答案，模型看不到。";

  // ===== 6 示範 =====
  s = page(2, "實際操作：報名平台", "網站 platform/gemini/（Gemini Canvas 產生、作者修改；模擬資料）");
  demoTag(s, "▶ 切到網頁示範");
  [["我的檔案", "打越多局，範圍越窄"], ["報名", "宵夜場達標機會約 15%"], ["分隊", "三隊差距 0.11（自報 0.25）"]].forEach(([h, b], i) => numbered(s, M, 2.05 + i * 1.45, 6.6, i + 1, h, b));
  s.addShape(pres.shapes.RECTANGLE, { x: 7.75, y: 1.95, w: 4.25 + 0.04, h: 4.83 + 0.04, fill: { color: c.line }, line: { color: c.line, width: 0 }, objectName: "deco" + (++n) });
  s.addImage({ path: IMG("platform_gemini.png"), x: 7.77, y: 1.97, w: 4.25, h: 4.83, objectName: "shotPlatform", altText: "報名平台「報名與分組」頁截圖：選宵夜場後顯示達標機率約 15%，下方是 3 隊分隊結果，並和只用自報分隊比較最大差距。" });
  N[6] = "【切到網頁：報名平台，停在「我的檔案」】直接看平台。這個球員還沒打過球，所以他的程度範圍很寬；換一個打過 24 局的人，範圍就窄很多，代表系統比較有把握。【點「報名與分組」】他想報宵夜場，這場要中高階以上，系統算出他達標的機會只有 15% 左右，所以建議他改報晚餐場。往下是分隊結果，用系統估的程度分，三隊差距是 0.11；只看自己填的程度分，差距是 0.25，多了一倍多。【點「球館」】最後這頁是各球館的校正，讓不同球館的紀錄可以放在一起比。【切回簡報】";

  // ===== 7 主結果 =====
  s = page(2, "排名變準了，分隊只差一點點", "confirmatory/results/summary.json｜1,000 份新種子模擬資料，色帶是 95% 區間");
  s.addImage({ path: IMG("conf_light.png"), x: M, y: 1.95, w: 7.6, h: 4.4, objectName: "chartConf", altText: "兩條數線。① 排名準度：評分比自報的 Spearman 高 0.188，區間 0.185 到 0.191，遠超過門檻 0.05。② 分隊：每局少差 0.263 分，區間 0.180 到 0.345，下限沒到門檻 0.2。" });
  bigNum(s, 8.9, 1.95, 3.8, "+0.188", c.good, "排名準度：過門檻");
  bigNum(s, 8.9, 3.55, 3.8, "0.263", c.accentInk, "分隊：下限 0.18", "門檻是 0.2");
  hline(s, 8.9, 5.65, 3.7);
  T(s, "主問題：依規則不成立", { x: 8.9, y: 5.8, w: 3.9, h: 0.5, bold: true, color: c.brand });
  N[7] = "結果怎麼樣？我用一千份全新的模擬資料重跑。第一個問題是「誰比較強」：系統排出來的名次比自己填的準很多，遠遠超過我事先設的標準。第二個問題是「分隊有沒有比較平均」：有，每局平均少差四分之一分左右，但保守來看只少 0.18 分，沒到我事先說好的 0.2 分。所以照一開始定的規則，主問題不算成立，我也沒有事後去改標準。";

  // ===== 8 基準比較 =====
  s = page(2, "和常見的積分方法比，我的模型排名最準", "model-compare/results/summary.json｜100 份資料，前 6 週估、後 2 週測");
  s.addImage({ path: IMG("methods_light.png"), x: M, y: 1.9, w: 7.6, h: 4.6, objectName: "chartMethods", altText: "橫條圖：七種方法的名次和真實實力相關。我的模型 0.827 最高，加自報起點 0.826，即時更新版 0.811，Elo 0.792，Glicko-1 0.709，只看自報 0.669，不看自報 0.594 最低。" });
  bigNum(s, 8.9, 1.95, 3.8, "+0.035", c.accentInk, "比 Elo 再準一點", "88% 的資料都贏");
  hline(s, 8.9, 4.0, 3.7);
  bigNum(s, 8.9, 4.2, 3.8, "0.594", c.muted, "完全不看自報最差", "自報是好的起點");
  N[8] = "可能有人會問，為什麼不直接用西洋棋常用的 Elo 積分？我把七種方法放在同一批資料上比，我的模型排名最準，比 Elo 再好一點。比較意外的是，完全不看自己填的程度，結果反而最差。所以自己填的程度不是沒用，它是很好的起點，比賽結果是拿來修正它的。";

  // ===== 9 主要發現 =====
  s = page(2, "分隊差一點，是因為野場的局太短", "sensitivity/results/summary.json｜200 份 × 8 晚，探索性分析");
  s.addImage({ path: IMG("length_light.png"), x: M, y: 1.9, w: 7.0, h: 4.6, objectName: "chartLength", altText: "長條圖：評分分隊比自報分隊每局少差的分數。全打 15 分是 0.20，野場設定 15 或 20 分是 0.26，全打 25 分是 0.54，門檻 0.2 畫成虛線。" });
  const r9 = 8.3, r9w = W - M - r9;
  T(s, "局越長，差距越明顯", { x: r9, y: 2.0, w: r9w, h: 0.5, bold: true, color: c.brand });
  T(s, "打到 25 分改善 0.54 分；只打 15 分就剩 0.20 分。", { x: r9, y: 2.6, w: r9w, h: 1.3 });
  hline(s, r9, 4.1, r9w);
  T(s, "每晚變化很大", { x: r9, y: 4.3, w: r9w, h: 0.5, bold: true, color: c.brand });
  T(s, "要大約 1,700 份資料才分得出來。", { x: r9, y: 4.9, w: r9w, h: 1.0 });
  N[9] = "那分隊為什麼差一點？我換了不同條件重算，發現關鍵是一局打幾分。如果每局打到 25 分，分隊改善有 0.54 分，很明顯；只打 15 分就剩 0.2 分。野場通常打 15 或 20 分，局太短，強弱差距還來不及拉開，比賽就結束了。另外每一晚的變化很大，要更多資料才能確定。";

  // ===== 10 測試 =====
  s = page(3, "結果可信嗎？程式和模型分開檢查", "python-team-split/tests/、.github/workflows/、crosscheck-bundesliga/");
  const hw = (W - 2 * M - 0.6) / 2, rx10 = M + hw + 0.6;
  T(s, "程式", { x: M, y: 2.0, w: hw, h: 0.5, fontSize: 28, bold: true, color: c.brand });
  [["60 個自動測試全過", 1], ["同樣設定重跑，結果完全一樣", 1], ["乾淨電腦上從頭重跑一次", 1]].forEach(([t], i) => { check(s, I.ok, M, 2.75 + i * 1.05); T(s, t, { x: M + 0.6, y: 2.72 + i * 1.05, w: hw - 0.6, h: 0.9 }); });
  s.addShape(pres.shapes.LINE, { x: M + hw + 0.3, y: 2.0, w: 0, h: 4.5, line: { color: c.line, width: 1.5 }, objectName: "deco" + (++n) });
  T(s, "模型", { x: rx10, y: 2.0, w: hw, h: 0.5, fontSize: 28, bold: true, color: c.brand });
  [["德甲預測命中約七成", I.ok], ["機率給得準", I.ok], ["沒過：真實比賽比模型更接近", I.no]].forEach(([t, ic], i) => { check(s, ic, rx10, 2.75 + i * 1.05); T(s, t, { x: rx10 + 0.6, y: 2.72 + i * 1.05, w: hw - 0.6, h: 0.9, bold: ic === I.no, color: ic === I.no ? c.accentInk : c.ink }); });
  N[10] = "結果可不可信，我分兩部分檢查。程式部分，有 60 個自動測試，同樣的設定重跑，結果完全一樣，GitHub 也會在乾淨的電腦上從頭跑一次。模型部分，用德國聯賽上半季預測下半季，命中率大約七成。有一項沒通過：真實比賽比模型想的更接近，所以分隊的結果我比較保守看待。";

  // ===== 11 AI 協作 =====
  s = page(3, "AI 寫程式，方向由我決定", "ai-log/00_階段大綱.md；.claude/skills/balance-teams/");
  const steps = ["Define", "Plan", "Review", "Code", "Test", "Reflect"], chipW = (W - 2 * M - 5 * 0.12) / 6;
  steps.forEach((st, i) => {
    const x = M + i * (chipW + 0.12), mine = i === 0 || i === 2 || i === 5;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.95, w: chipW, h: 0.62, rectRadius: 0.31, fill: { color: mine ? c.accent : c.brand2 }, line: { color: mine ? c.accent : c.brand2, width: 0 }, objectName: "deco" + (++n) });
    T(s, st, { x, y: 1.95, w: chipW, h: 0.62, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
  });
  T(s, "橘色是我主導的步驟", { x: M, y: 2.7, w: 6, h: 0.45, fontSize: 24, color: c.muted });
  T(s, "我做的決定", { x: M, y: 3.4, w: hw, h: 0.5, fontSize: 28, bold: true, color: c.brand });
  T(s, [{ text: "不去現場記錄，改用公開＋模擬", options: { bullet: true, breakLine: true } },
        { text: "NCAA 禁止抓資料，改用德甲", options: { bullet: true, breakLine: true } },
        { text: "先訂標準，再看結果", options: { bullet: true } }], { x: M, y: 4.0, w: hw, h: 2.6, paraSpaceAfter: 8 });
  s.addShape(pres.shapes.LINE, { x: M + hw + 0.3, y: 3.4, w: 0, h: 3.2, line: { color: c.line, width: 1.5 }, objectName: "deco" + (++n) });
  T(s, "可重複用的 AI 技能", { x: rx10, y: 3.4, w: hw, h: 0.5, fontSize: 28, bold: true, color: c.brand });
  T(s, [{ text: "balance-teams：分隊前先檢查名單", options: { bullet: true, breakLine: true } },
        { text: "測了 5 次，含 2 種錯誤名單", options: { bullet: true, breakLine: true } },
        { text: "名單有錯就停下來說明", options: { bullet: true } }], { x: rx10, y: 4.0, w: hw, h: 2.6, paraSpaceAfter: 8 });
  N[11] = "這個專題我和 AI 一起做，照老師要求的六個步驟進行。例如 AI 建議我去現場記錄比分，我覺得不實際，改用公開資料加模擬；NCAA 網站禁止抓資料，所以改用德國聯賽；我也先把成功標準訂好，才去看結果。另外我做了一個可以重複使用的 AI 技能，叫 balance-teams，分隊前會先檢查名單有沒有錯，總共測了五次。";

  // ===== 12 修正示例 =====
  s = page(3, "抓到錯誤的例子：少算了一個人", "ai-skill/skills/balance-teams/runs/D01_fix.diff、ai-skill/docs/skill-run-log.md");
  const c3 = (W - 2 * M - 2 * 0.9) / 3;
  [["修正前", "報告寫 8 人，名單其實有 9 行", c.accentInk], ["修正後", "列出 9 行、8 人通過、擋掉哪一行", c.good], ["我自己查核", "手算 8 人名單：兩隊都是 24 分", c.brand]].forEach(([h, b, col], i) => {
    const x = M + i * (c3 + 0.9);
    rect(s, x, 2.0, c3, 0.08, col);
    T(s, h, { x, y: 2.25, w: c3, h: 0.6, fontSize: 32, bold: true, color: col });
    T(s, b, { x, y: 3.0, w: c3, h: 1.6 });
    if (i < 2) s.addImage({ data: I.arrow, x: x + c3 + 0.22, y: 2.35, w: 0.46, h: 0.46, objectName: "deco" + (++n), altText: "" });
  });
  quote(s, [{ text: "我的反思　", options: { bold: true, color: c.accentInk } }, { text: "技術交給 AI，想法和確認是我；我改最多的是風格和細節。", options: {} }], { x: M, y: 5.0, w: W - 2 * M, h: 1.3 });
  N[12] = "舉一個抓到錯誤的例子。這個分隊技能第一次跑，報告寫 8 個人，名單其實有 9 行，重複的那個人被默默跳過。修正之後，它會列出原本幾行、通過幾人、擋掉哪一行。我也自己手算一份 8 人名單，兩隊加起來都是 24，和工具一樣。回頭看整個專題，比較技術性的部分，像寫程式、跑模擬、做網站，大多是 AI 幫我完成的。我負責提出想法，最後也由我確認結果。我自己判斷和修正最多的，是整體風格和內容細節，像這份簡報和講稿，我就要求改得更白話、不要有 AI 感。";

  // ===== 13 結論 =====
  s = page(4, "排名做得到，分隊還要真實資料來證明");
  const c13 = (W - 2 * M - 2 * 0.6) / 3;
  [["做到了", ["排名比自報準", "七種方法中最準", "結果照實報告"], c.good],
   ["限制", ["全部是模擬資料", "比分接近≠打得開心", "真實比賽更接近"], c.accentInk],
   ["下一步", ["到球館收真實比分", "重新調整報名門檻", "問球友滿不滿意"], c.brand]].forEach(([h, items, col], i) => {
    const x = M + i * (c13 + 0.6);
    rect(s, x, 2.0, c13, 0.08, col);
    T(s, h, { x, y: 2.25, w: c13, h: 0.6, fontSize: 28, bold: true, color: col });
    T(s, items.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < items.length - 1 } })), { x, y: 2.95, w: c13, h: 2.3, paraSpaceAfter: 8 });
  });
  rect(s, M, 5.05, W - 2 * M, 1.7, c.brand);
  T(s, [{ text: "成果網站　", options: { bold: true, color: "F7D774" } },
        { text: "damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball", options: { color: "FFFFFF", breakLine: true, hyperlink: { url: "https://damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball/" } } },
        { text: "分工　", options: { bold: true, color: "F7D774" } },
        { text: "一人組，所有決定與交付由 Iris 負責", options: { color: "FFFFFF" } }], { x: M + 0.35, y: 5.15, w: W - 2 * M - 0.7, h: 1.5, valign: "middle", paraSpaceAfter: 6 });
  N[13] = "總結一下。用比賽結果估實力，在判斷誰比較強這件事上，明顯比自己填的準。但分隊只差一點點，照規則主問題不算成立。限制是資料都是模擬的，而且比分接不接近，也不等於大家打得開不開心。下一步，我想去兩三家球館收真實的比分。這組只有我一個人，所有決定都是我做的。【切到成果網站首頁，停約 5 秒】所有程式、報告和平台都放在這個網站。【切回簡報】";

  // ===== 14 參考 =====
  s = page(4, "參考資料與授權", "完整 23 筆參考資料見書面報告；AI 使用紀錄見 repo 的 ai-log/");
  T(s, ["Bradley & Terry (1952). Biometrika 39, 324–345.", "Elo (1978). The Rating of Chessplayers. Arco.", "Glickman (1999). JRSS-C 48, 377–394.",
        "Morris et al. (2019). Stat Med 38, 2074–2102.", "Ferrante & Fonseca (2014). JQAS 10, 1–15.", "吳漢銘（2026）。期末專題指引 v1.1。"]
    .map((t, k, a) => ({ text: t, options: { bullet: true, breakLine: k < a.length - 1 } })), { x: M, y: 2.0, w: 7.4, h: 4.6, fontSize: 20, paraSpaceAfter: 10, name: "refList" });
  s.addShape(pres.shapes.LINE, { x: 8.45, y: 2.0, w: 0, h: 4.5, line: { color: c.line, width: 1.5 }, objectName: "deco" + (++n) });
  T(s, "資料與軟體授權", { x: 8.8, y: 2.0, w: 3.9, h: 0.5, bold: true, color: c.brand });
  T(s, ["datavolley：MIT", "volleystat：CC0", "Pyodide：MPL-2.0", "思源黑體：OFL", "AI：Claude、Gemini"].map((t, k, a) => ({ text: t, options: { breakLine: k < a.length - 1 } })),
    { x: 8.8, y: 2.6, w: 3.9, h: 3.8, paraSpaceAfter: 10 });
  N[14] = "最後是參考資料和授權。謝謝大家。";

  pres.slides.forEach((sl, i) => { if (N[i + 1]) sl.addNotes(N[i + 1]); });
  fs.writeFileSync(path.join(path.dirname(path.resolve(OUT)), "notes.json"), JSON.stringify(N, null, 1));
  await pres.writeFile({ fileName: OUT });
  console.log("wrote", OUT);
})().catch(e => { console.error(e); process.exit(1); });
