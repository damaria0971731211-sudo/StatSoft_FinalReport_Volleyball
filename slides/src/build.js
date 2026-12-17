// 錄影報告簡報 v3（12/17，依老師「書面報告與 PPT 要求」「專題影片要求」與報告 v0.4）
// 字級：標題 32、內文 ≥ 24、圖表 ≥ 18；只有頁尾與「來源」行用 14（物件名以 src/foot 開頭，check_slides.py 會放行）
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const gi = require("react-icons/gi");
const path = require("path");
const fs = require("fs");
const { applyTheme } = require(process.env.APPLY_THEME || "/root/.claude/skills/synced/dccfb1f3-bea0-44d9-807d-a6770ff28b41_cff98d85-1787-48c6-a1ff-5292ea0f045c/pptx/scripts/apply_theme.js");
const IMG = (f) => path.join(__dirname, "img", f);

const OUT = process.argv[2] || "deck.pptx";
const HEX = {
  ink: "16191D", navy: "0F2A47", navy2: "173A60", orange: "C2410C", gray: "5B6470", grayLt: "F2F5F8",
  line: "C9D0D8", ice: "D6E0EB", white: "FFFFFF", gold: "F7D774", green: "0A7A32", blue: "257DE0", todo: "FFF3B0", todoInk: "6B4E00",
};
// 對比：orange C2410C 在白底 5.2:1、gray 5B6470 在白底 6.0:1、gold 在 navy 上 10:1
const THEME = {
  name: "Volley Navy Orange", headFontFace: "Microsoft JhengHei", bodyFontFace: "Microsoft JhengHei",
  colors: { dk1: HEX.ink, lt1: HEX.white, dk2: HEX.navy, lt2: HEX.grayLt, accent1: HEX.orange, accent2: HEX.blue,
    accent3: HEX.green, accent4: HEX.gray, accent5: HEX.navy2, accent6: HEX.gold, hlink: "1F5FBF", folHlink: "6B4FA0" },
};
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "跨球館排球實力評分與報名平台";
pres.author = "Iris";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const S = { ink: C.text1, white: C.background1, navy: C.text2, light: C.background2, orange: C.accent1, blue: C.accent2,
  green: C.accent3, gray: C.accent4, navy2: C.accent5, gold: C.accent6 };
const W = 13.333, H = 7.5, M = 0.6, LANG = "zh-TW";
const BODY = 24, SMALL = 14, CHART = 18;

async function icon(Comp, color, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: String(size) }));
  return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
}

const FOOT = "跨球館排球實力評分平台｜球員與比賽皆為模擬資料";
pres.defineSlideMaster({
  title: "TITLE_DARK", background: { color: S.navy },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 1.0, w: 12.1, h: 1.3, fontSize: 36, bold: true, color: S.white, valign: "bottom", align: "left", margin: 0, lang: LANG }, text: "" } },
  ],
  slideNumber: { x: W - M - 0.8, y: 6.95, w: 0.8, h: 0.35, fontSize: 16, color: HEX.ice, align: "right" },
});
pres.defineSlideMaster({
  title: "CONTENT", background: { color: S.white }, margin: [0.5, 0.6, 0.8, 0.6],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.35, w: W - 2 * M, h: 0.85, fontSize: 32, bold: true, color: S.navy, valign: "middle", align: "left", margin: 0, lang: LANG }, text: "" } },
    { text: { text: FOOT, options: { x: M, y: 6.98, w: 8, h: 0.3, fontSize: SMALL, color: S.gray, margin: 0, lang: LANG, objectName: "foot" } } },
  ],
  slideNumber: { x: W - M - 0.8, y: 6.95, w: 0.8, h: 0.35, fontSize: 16, color: S.gray, align: "right" },
});

let objN = 0;
function T(slide, text, o) {
  slide.addText(text, Object.assign({ isTextBox: true, lang: LANG, margin: 0, color: S.ink, fontSize: BODY, valign: "top", objectName: (o && o.name) || "txt" + (++objN) }, o));
}
function SRC(slide, text, o) { T(slide, "來源：" + text, Object.assign({ fontSize: SMALL, color: S.gray, name: "src" + (++objN) }, o)); }
function card(slide, x, y, w, h, fill, extra = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, Object.assign({ x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: "deco" + (++objN) }, extra));
}
function dot(slide, x, y, d, fill, label) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: "deco" + (++objN) });
  if (label) T(slide, label, { x, y, w: d, h: d, fontSize: BODY, bold: true, color: S.white, align: "center", valign: "middle" });
}
function circleIcon(slide, x, y, d, fill, img) {
  dot(slide, x, y, d, fill);
  const p = d * 0.24;
  slide.addImage({ data: img, x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, objectName: "deco" + (++objN), altText: "" });
}
function todo(slide, text, o) {
  card(slide, o.x, o.y, o.w, o.h, HEX.todo, { line: { color: "D9B400", width: 1.5, dashType: "dash" } });
  T(slide, text, { x: o.x + 0.25, y: o.y, w: o.w - 0.5, h: o.h, fontSize: BODY, bold: true, color: HEX.todoInk, valign: "middle", name: "todo" + (++objN) });
}
function demoTag(slide, label) {
  card(slide, W - M - 3.6, 0.45, 3.6, 0.65, S.orange);
  T(slide, label, { x: W - M - 3.6, y: 0.45, w: 3.6, h: 0.65, fontSize: BODY, bold: true, color: S.white, align: "center", valign: "middle" });
}
const SECS = new Set();
function newSlide(master, section) {
  if (!SECS.has(section)) { pres.addSection({ title: section }); SECS.add(section); }
  return pres.addSlide({ masterName: master, sectionTitle: section });
}
const chartText = { catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt", legendFontFace: "+mn-lt", titleFontFace: "+mn-lt" };
function chartBase(extra) {
  return Object.assign({
    catAxisLabelColor: HEX.ink, valAxisLabelColor: HEX.gray, catAxisLabelFontSize: CHART, valAxisLabelFontSize: CHART,
    valGridLine: { color: HEX.line, size: 0.75 }, catGridLine: { style: "none" }, catAxisLineShow: true, catAxisLineColor: HEX.line, valAxisLineShow: false,
    dataLabelFontSize: CHART, dataLabelColor: HEX.ink, legendFontSize: CHART, legendColor: HEX.ink, titleFontSize: CHART, titleColor: HEX.ink,
  }, chartText, extra);
}
// 數線＋95% 區間（取代小字直方圖）
function ciLine(slide, o) {
  const { x, y, w, min, max, thr, lo, hi, mean, ticks, color } = o;
  const X = (v) => x + (v - min) / (max - min) * w;
  slide.addShape(pres.shapes.LINE, { x, y: y + 0.6, w, h: 0, line: { color: HEX.gray, width: 1.5 }, objectName: "deco" + (++objN) });
  ticks.forEach((t) => {
    slide.addShape(pres.shapes.LINE, { x: X(t), y: y + 0.6, w: 0, h: 0.12, line: { color: HEX.gray, width: 1.5 }, objectName: "deco" + (++objN) });
    T(slide, String(t), { x: X(t) - 0.5, y: y + 0.78, w: 1.0, h: 0.35, fontSize: CHART, color: S.gray, align: "center", name: "chartlbl" + (++objN) });
  });
  slide.addShape(pres.shapes.LINE, { x: X(thr), y: y - 0.15, w: 0, h: 0.95, line: { color: HEX.orange, width: 3, dashType: "dash" }, objectName: "deco" + (++objN) });
  T(slide, "門檻 " + thr, { x: X(thr) - 1.2, y: y - 0.6, w: 2.4, h: 0.4, fontSize: CHART, bold: true, color: S.orange, align: "center", name: "chartlbl" + (++objN) });
  const x0 = X(lo), x1 = Math.max(X(hi), x0 + 0.06);
  slide.addShape(pres.shapes.RECTANGLE, { x: x0, y: y + 0.42, w: x1 - x0, h: 0.36, fill: { color: color }, line: { color: color, width: 0 }, objectName: "deco" + (++objN) });
  dot(slide, X(mean) - 0.14, y + 0.46, 0.28, HEX.white);
}

(async () => {
  const I = {
    ball: await icon(gi.GiVolleyballBall, HEX.white),
    scale: await icon(fa.FaBalanceScale, HEX.white), idcard: await icon(fa.FaIdCard, HEX.white), link: await icon(fa.FaUnlink, HEX.white),
    db: await icon(fa.FaDatabase, HEX.white), flask: await icon(fa.FaFlask, HEX.white), table: await icon(fa.FaTable, HEX.white),
    check: await icon(fa.FaCheckCircle, HEX.green), times: await icon(fa.FaTimesCircle, HEX.orange), tri: await icon(fa.FaAdjust, HEX.orange),
  };
  const N = {};

  // ================= 一、題目與動機（2 張，0:00–0:40） =================
  // 1
  let s = newSlide("TITLE_DARK", "題目與動機");
  s.addText("跨球館排球實力評分與報名平台", { placeholder: "title" });
  T(s, [
    { text: "野場和球館報名多半靠自報程度，常常分得不均。", options: { bullet: { code: "25CF" }, breakLine: true } },
    { text: "我用各館累積的比賽結果估實力，拿來設報名門檻和分隊。", options: { bullet: { code: "25CF" }, breakLine: true } },
    { text: "主問題：這個評分是否比自報更準、分隊更均衡？", options: { bullet: { code: "25CF" } } },
  ], { x: M, y: 2.6, w: 9.2, h: 2.4, fontSize: BODY, color: S.white, paraSpaceAfter: 10 });
  T(s, "Iris（一人一組）｜115-1 程式設計與統計軟體｜組別 Gxx", { x: M, y: 5.5, w: 9.5, h: 0.45, fontSize: BODY, color: HEX.ice });
  card(s, M, 6.15, 6.2, 0.55, S.orange);
  T(s, "球員與比賽資料皆為模擬，不是真人", { x: M, y: 6.15, w: 6.2, h: 0.55, fontSize: BODY, bold: true, color: S.white, align: "center", valign: "middle" });
  dot(s, 10.3, 2.6, 2.4, HEX.orange);
  s.addImage({ data: I.ball, x: 10.65, y: 2.95, w: 1.7, h: 1.7, objectName: "deco" + (++objN), altText: "" });
  N[1] = "大家好，我是 Iris，一人一組。我的題目是跨球館排球實力評分與報名平台。影片裡的球員和比賽都是模擬資料。";

  // 2
  s = newSlide("CONTENT", "題目與動機");
  s.addText("使用者、痛點與主問題", { placeholder: "title" });
  const pains = [[I.scale, "實力不均", "強者擠同隊"], [I.idcard, "自報不準", "常報高報低"], [I.link, "紀錄不互通", "各館標準不同"]];
  const cw = (W - 2 * M - 2 * 0.3) / 3;
  pains.forEach(([ic, h, b], i) => {
    const x = M + i * (cw + 0.3), y = 1.4;
    card(s, x, y, cw, 1.6, S.light);
    circleIcon(s, x + 0.25, y + 0.25, 0.7, S.navy, ic);
    T(s, h, { x: x + 1.1, y: y + 0.25, w: cw - 1.3, h: 0.7, fontSize: 26, bold: true, color: S.navy, valign: "middle" });
    T(s, b, { x: x + 0.25, y: y + 1.05, w: cw - 0.4, h: 0.5 });
  });
  todo(s, "【待 Iris 填】一句親身例子（不要寫到可辨識的人）", { x: M, y: 3.15, w: W - 2 * M, h: 0.75 });
  card(s, M, 4.05, W - 2 * M, 2.7, S.navy);
  T(s, "主問題", { x: M + 0.35, y: 4.2, w: 3, h: 0.45, fontSize: BODY, bold: true, color: S.gold });
  T(s, "跨館累積的評分，是否比自報更準、分隊更均衡？", { x: M + 0.35, y: 4.7, w: W - 2 * M - 0.7, h: 0.55, fontSize: 28, bold: true, color: S.white });
  T(s, [
    { text: "事先鎖定門檻：", options: { bold: true, color: S.gold } },
    { text: "Spearman 至少高 0.05；每局分差至少少 0.2 分", options: { color: S.white, breakLine: true } },
    { text: "兩項的 95% 區間下限都要過門檻，主問題才成立", options: { color: HEX.ice } },
  ], { x: M + 0.35, y: 5.45, w: W - 2 * M - 0.7, h: 1.15, paraSpaceAfter: 6 });
  N[2] = "使用者是去野場和球館臨打的人。【待 Iris 填：一句親身例子】痛點是強的人擠在同一隊、自報程度不準，各館紀錄又不互通。所以我問：跨館累積的評分，是不是比自報更準，也讓分隊更均衡？門檻事先鎖定：Spearman 至少高 0.05，每局分差至少少 0.2 分。";

  // ================= 二、資料與方法（3 張，0:40–1:40） =================
  // 3
  s = newSlide("CONTENT", "資料與方法");
  s.addText("資料：兩份公開資料＋一份模擬資料", { placeholder: "title" });
  const data = [
    ["D1", "DataVolley", "範例比賽 127 球", "設定得分機率", I.table],
    ["D2", "德甲比分", "6,330 局", "樣本外驗證", I.db],
    ["D3", "多館模擬", "4 館 150 人", "回答主問題", I.flask],
  ];
  const dw = (W - 2 * M - 2 * 0.3) / 3;
  data.forEach(([id, name, size, use, ic], i) => {
    const x = M + i * (dw + 0.3), y = 1.4, dark = i === 2;
    card(s, x, y, dw, 4.2, dark ? S.navy : S.light);
    circleIcon(s, x + 0.3, y + 0.3, 0.75, dark ? HEX.orange : S.navy, ic);
    T(s, id, { x: x + 1.25, y: y + 0.35, w: 1.4, h: 0.65, fontSize: 32, bold: true, color: dark ? S.gold : S.orange, valign: "middle" });
    T(s, name, { x: x + 0.3, y: y + 1.3, w: dw - 0.6, h: 0.6, fontSize: 28, bold: true, color: dark ? S.white : S.navy });
    T(s, size, { x: x + 0.3, y: y + 2.35, w: dw - 0.6, h: 0.5, color: dark ? S.white : S.ink });
    T(s, "→ " + use, { x: x + 0.3, y: y + 3.0, w: dw - 0.6, h: 0.9, bold: true, color: dark ? S.gold : S.orange });
  });
  T(s, "整合方式：三份資料都用同一個「實力差 → 每球得分機率」機制連接。", { x: M, y: 5.8, w: W - 2 * M, h: 0.5 });
  SRC(s, "D1 datavolley（MIT）；D2 volleystat（CC0）；D3 自行產生（volley-sim/）", { x: M, y: 6.4, w: W - 2 * M, h: 0.4 });
  N[3] = "真實世界看不到每個人的真實實力，所以我用三份資料。DataVolley 範例比賽用來設定得分機率，德甲六千多局比分用來檢查模型在真實比賽準不準，模擬的四館一百五十人有真值，用來回答主問題。";

  // 4
  s = newSlide("CONTENT", "資料與方法");
  s.addText("統計核心與假設", { placeholder: "title" });
  card(s, M, 1.4, 5.3, 5.3, S.navy);
  T(s, "逐球 Bradley–Terry 模型", { x: M + 0.35, y: 1.6, w: 4.6, h: 0.5, bold: true, color: S.gold });
  T(s, [
    { text: "logit P(A 隊得分)", options: { breakLine: true } },
    { text: "　= 平均實力A − 平均實力B", options: { breakLine: true } },
    { text: "θ ~ N(球館 + β·自報, σ²)", options: {} },
  ], { x: M + 0.35, y: 2.25, w: 4.7, h: 2.0, color: S.white, paraSpaceAfter: 8 });
  T(s, [
    { text: "自報當起點", options: { bullet: true, breakLine: true } },
    { text: "打越多越信比賽", options: { bullet: true, breakLine: true } },
    { text: "每人一條 95% 區間", options: { bullet: true } },
  ], { x: M + 0.35, y: 4.35, w: 4.7, h: 2.2, color: HEX.ice, paraSpaceAfter: 8 });
  const tx = M + 5.6, tww = W - M - tx;
  const th = { bold: true, color: S.white, fill: { color: S.navy }, fontSize: BODY, valign: "middle" };
  const td = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: BODY, color: S.ink, valign: "middle", fill: { color: S.white } }, o) });
  s.addTable([
    [{ text: "假設", options: th }, { text: "怎麼檢查", options: th }],
    [td("每球獨立"), td("德甲後驗預測檢查")],
    [td("隊伍＝個人平均"), td("逐球模擬器交叉驗證")],
    [td("自報偏誤大小"), td("敏感度分析")],
    [td("近似算法"), td("自寫 HMC 比對")],
  ], { x: tx, y: 1.4, w: tww, colW: [2.7, tww - 2.7], rowH: 1.0, border: { type: "solid", pt: 0.75, color: HEX.line }, objectName: "tableAssume", altText: "模型假設與檢查方式對照表" });
  N[4] = "統計核心是逐球的 Bradley–Terry 模型：每一球的得分機率看兩隊實力差，每個人以自報程度當起點，再加上球館效果。每個主要假設都有對應的檢查，像每球獨立就用德甲比分做後驗預測檢查。";

  // 5
  s = newSlide("CONTENT", "資料與方法");
  s.addText("系統架構與 R／Python 分工", { placeholder: "title" });
  const pipe = [["Python", "模擬資料", false], ["R", "實力模型", true], ["CSV", "ratings.csv", false], ["Python", "門檻、分隊、網頁", false]];
  const pw = 2.6, gap = (W - 2 * M - 4 * pw) / 3;
  pipe.forEach(([tag, body, dark], i) => {
    const x = M + i * (pw + gap), y = 1.5;
    card(s, x, y, pw, 1.9, dark ? S.navy : S.light);
    T(s, tag, { x: x + 0.25, y: y + 0.25, w: pw - 0.5, h: 0.55, fontSize: 28, bold: true, color: dark ? S.gold : S.orange });
    T(s, body, { x: x + 0.25, y: y + 0.95, w: pw - 0.5, h: 0.8, color: dark ? S.white : S.ink });
    if (i < 3) s.addShape(pres.shapes.ISOSCELES_TRIANGLE, { x: x + pw + gap / 2 - 0.15, y: y + 0.8, w: 0.3, h: 0.3, rotate: 90, fill: { color: S.orange }, line: { color: S.orange, width: 0 }, objectName: "deco" + (++objN) });
  });
  T(s, "使用者看到的流程", { x: M, y: 3.8, w: 6, h: 0.5, bold: true, color: S.navy });
  const flow = ["建檔", "報名", "門檻判斷", "分隊", "賽後更新"];
  const fw = (W - 2 * M - 4 * 0.2) / 5;
  flow.forEach((f, i) => {
    const x = M + i * (fw + 0.2);
    card(s, x, 4.45, fw, 0.9, i === 2 || i === 3 ? HEX.orange : S.navy2);
    T(s, f, { x, y: 4.45, w: fw, h: 0.9, bold: true, color: S.white, align: "center", valign: "middle" });
  });
  T(s, "可見資料和真值分開存放，模型只讀可見資料。", { x: M, y: 5.7, w: W - 2 * M, h: 0.5 });
  SRC(s, "repo 的 volley-sim/、r-rating-model/、python-team-split/；網站版流程圖 mermaid/02_analysis_flow", { x: M, y: 6.4, w: W - 2 * M, h: 0.4 });
  N[5] = "架構上，Python 產生模擬資料，R 估實力模型並輸出 ratings.csv，再交給 Python 做報名門檻、分隊和網頁。使用者看到的流程是建檔、報名、判斷門檻、分隊，比賽後再更新評分。";

  // ================= 三、展示與成果（4 張，1:40–3:40） =================
  // 6 demo
  s = newSlide("CONTENT", "展示與成果");
  s.addText("核心操作：報名平台", { placeholder: "title" });
  demoTag(s, "▶ 切到網頁示範");
  [["我的檔案", "打越多局，區間越窄"], ["報名", "宵夜場達標機率約 15%"], ["分隊", "最大差距 0.11 vs 自報 0.25"]].forEach(([h, b], i) => {
    const y = 1.45 + i * 1.6;
    card(s, M, y, 7.1, 1.4, i % 2 ? S.white : S.light, { line: { color: HEX.line, width: 0.75 } });
    dot(s, M + 0.25, y + 0.4, 0.6, HEX.navy, String(i + 1));
    T(s, h, { x: M + 1.1, y: y + 0.15, w: 5.8, h: 0.5, bold: true, color: S.navy });
    T(s, b, { x: M + 1.1, y: y + 0.7, w: 5.9, h: 0.5 });
  });
  SRC(s, "網站 platform/gemini/（Gemini Canvas 產生、作者修改；模擬資料）", { x: M, y: 6.4, w: 7.1, h: 0.4 });
  s.addImage({ path: IMG("platform_gemini.png"), x: 8.0, y: 1.4, w: 4.73, h: 5.37, objectName: "shotPlatform", altText: "報名平台「報名與分組」頁截圖：選宵夜場後顯示達標機率約 15%，下方是 3 隊分隊結果，並和只用自報分隊比較最大差距。" });
  N[6] = "【切到網頁：報名平台，停在「我的檔案」】先看核心操作。P05 還沒打過球，區間很寬；換成打了 24 局的 P01，區間窄很多。【點「報名與分組」】P05 報宵夜場，這場限中高階，達標機率約 15%，系統建議改報晚餐場。下面是當場分隊，用估計程度分，三隊最大差距 0.11，只用自報分是 0.25。【點「球館」】最後這頁是各球館的校正效果，讓不同球館的紀錄能放在同一把尺上比較。【切回簡報】";

  // 7 confirmatory
  s = newSlide("CONTENT", "展示與成果");
  s.addText("主要結果：分級過門檻，分隊差一點", { placeholder: "title" });
  const lx = M + 0.2, lw = 7.4;
  T(s, "① 分級：Spearman 差（評分 − 自報）", { x: M, y: 1.35, w: 8, h: 0.5, bold: true, color: S.navy });
  ciLine(s, { x: lx, y: 2.45, w: lw, min: 0, max: 0.4, thr: 0.05, lo: 0.185, hi: 0.191, mean: 0.188, ticks: [0, 0.1, 0.2, 0.3, 0.4], color: HEX.green });
  T(s, "② 分隊：每局分差少幾分（自報 − 評分）", { x: M, y: 3.85, w: 8, h: 0.5, bold: true, color: S.navy });
  ciLine(s, { x: lx, y: 4.95, w: lw, min: 0, max: 0.4, thr: 0.2, lo: 0.18, hi: 0.345, mean: 0.263, ticks: [0, 0.1, 0.2, 0.3, 0.4], color: HEX.orange });
  SRC(s, "confirmatory/summary.json；1,000 份新種子；色帶＝95% 區間，白點＝平均", { x: M, y: 6.4, w: 7.8, h: 0.4 });
  const vx = 8.6, vw = W - M - vx;
  card(s, vx, 1.4, vw, 1.7, S.light);
  s.addImage({ data: I.check, x: vx + 0.25, y: 1.6, w: 0.5, h: 0.5, objectName: "icChk", altText: "成立" });
  T(s, "① +0.188 成立", { x: vx + 0.9, y: 1.55, w: vw - 1.1, h: 0.6, fontSize: 26, bold: true, color: S.green });
  T(s, "區間 0.185–0.191", { x: vx + 0.25, y: 2.35, w: vw - 0.5, h: 0.5 });
  card(s, vx, 3.3, vw, 1.7, S.light);
  s.addImage({ data: I.tri, x: vx + 0.25, y: 3.5, w: 0.5, h: 0.5, objectName: "icTri", altText: "未達門檻" });
  T(s, "② 0.263 未達", { x: vx + 0.9, y: 3.45, w: vw - 1.1, h: 0.6, fontSize: 26, bold: true, color: S.orange });
  T(s, "下限 0.18 < 0.2", { x: vx + 0.25, y: 4.25, w: vw - 0.5, h: 0.5 });
  card(s, vx, 5.2, vw, 1.55, S.navy);
  T(s, "主問題依事先規則：不成立", { x: vx + 0.25, y: 5.2, w: vw - 0.5, h: 1.55, fontSize: 26, bold: true, color: S.gold, valign: "middle" });
  N[7] = "正式結果用一千組新種子重跑。分級：評分比自報高 0.188，區間下限 0.185，遠超過 0.05，成立。分隊：平均少 0.26 分，方向對，但區間下限是 0.18，沒到 0.2。評分分隊確實把最強和最弱隊的實力差從 0.78 縮到 0.53，只是換成分差不夠多。兩項都要成立，所以主問題依規則不成立。我沒有改門檻，也沒有追加重跑。";

  // 8 baseline
  s = newSlide("CONTENT", "展示與成果");
  s.addText("基準比較：七種評分做法", { placeholder: "title" });
  const meth = [["不用自報", 0.594], ["只看自報", 0.669], ["Glicko-1", 0.709], ["Elo", 0.792], ["線上更新", 0.811], ["加自報先驗", 0.826], ["主模型", 0.827]];
  s.addChart(pres.charts.BAR, [{ name: "Spearman", labels: meth.map(m => m[0]), values: meth.map(m => m[1]) }], chartBase({
    x: M, y: 1.3, w: 7.6, h: 5.0, barDir: "bar", chartColors: [HEX.gray, HEX.gray, HEX.gray, HEX.gray, HEX.navy, HEX.navy, HEX.orange],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.000", barGapWidthPct: 40,
    valAxisMinVal: 0.5, valAxisMaxVal: 0.9, valAxisMajorUnit: 0.1, valAxisLabelFormatCode: "0.0", showLegend: false,
    showTitle: true, title: "與真實實力的 Spearman（越高越好）",
    objectName: "chartMethods", altText: "橫條圖：七種做法和真實實力的 Spearman。主模型 0.827 最高，加自報先驗 0.826，線上更新 0.811，Elo 0.792，Glicko-1 0.709，只看自報 0.669，不用自報 0.594 最低。",
  }));
  SRC(s, "model-compare/summary.json；100 份資料，前 6 週估、後 2 週測", { x: M, y: 6.4, w: 7.6, h: 0.4 });
  const r8x = 8.5, r8w = W - M - r8x;
  card(s, r8x, 1.4, r8w, 2.5, S.navy);
  T(s, "+0.035", { x: r8x + 0.3, y: 1.55, w: r8w - 0.6, h: 0.9, fontSize: 44, bold: true, color: S.gold });
  T(s, "主模型比 Elo 高\n區間 0.028–0.042", { x: r8x + 0.3, y: 2.5, w: r8w - 0.6, h: 1.2, color: S.white });
  card(s, r8x, 4.1, r8w, 2.65, S.light);
  T(s, "0.594", { x: r8x + 0.3, y: 4.25, w: r8w - 0.6, h: 0.9, fontSize: 44, bold: true, color: S.orange });
  T(s, "不用自報反而最差：自報是好起點", { x: r8x + 0.3, y: 5.2, w: r8w - 0.6, h: 1.4, color: S.ink });
  N[8] = "跟現成方法比，主模型的 Spearman 是 0.827，比 Elo 高 0.035。不用自報的版本只有 0.594，比只看自報還差，所以自報是好的起點，評分負責修正它。預測方面，主模型的 log loss 是 0.610，也比 Elo 低，擲硬幣是 0.693。整體來說，主模型在排序、預測和分隊三類指標都是第一或並列第一。";

  // 9 finding
  s = newSlide("CONTENT", "展示與成果");
  s.addText("主要發現：差在比賽長度與精度", { placeholder: "title" });
  s.addChart(pres.charts.BAR, [{ name: "分差改善（分）", labels: ["打 15 分", "野場設定", "打 25 分"], values: [0.20, 0.26, 0.54] }], chartBase({
    x: M, y: 1.3, w: 7.2, h: 5.0, barDir: "col", chartColors: [HEX.gray, HEX.navy, HEX.orange],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", barGapWidthPct: 55,
    valAxisMinVal: 0, valAxisMaxVal: 0.7, valAxisMajorUnit: 0.1, valAxisLabelFormatCode: "0.0", showLegend: false,
    showTitle: true, title: "評分分隊讓每局分差少幾分",
    objectName: "chartLen", altText: "長條圖：評分分隊比自報蛇形少的每局分差。全部打 15 分 0.20 分，野場設定（15 或 20 分）0.26 分，全部打 25 分 0.54 分。",
  }));
  SRC(s, "sensitivity/summary.json；200 份 × 8 晚；探索性", { x: M, y: 6.4, w: 7.2, h: 0.4 });
  const r9x = 8.1, r9w = W - M - r9x;
  card(s, r9x, 1.4, r9w, 2.55, S.light);
  T(s, "比賽長度", { x: r9x + 0.3, y: 1.55, w: r9w - 0.6, h: 0.5, bold: true, color: S.navy });
  T(s, "局越短，實力差越難反映在比分上", { x: r9x + 0.3, y: 2.15, w: r9w - 0.6, h: 1.6 });
  card(s, r9x, 4.15, r9w, 2.6, S.navy);
  T(s, "精度", { x: r9x + 0.3, y: 4.3, w: r9w - 0.6, h: 0.5, bold: true, color: S.gold });
  T(s, "單晚雜訊大，約要 1,700 份資料才分得出來", { x: r9x + 0.3, y: 4.9, w: r9w - 0.6, h: 1.7, color: S.white });
  N[9] = "那分隊為什麼差一點？敏感度分析顯示關鍵在比賽長度：全部打 25 分時改善 0.54 分，只打 15 分剩 0.20。野場打 15 或 20 分，剛好落在效果小的一端。另外單晚雜訊大，大約要一千七百份資料才分得出來。這也表示，評分分隊值不值得要看球館打幾分；報名門檻和個人程度提醒則不受這個限制。";

  // ================= 四、驗證與 AI 協作（3 張，3:40–5:20） =================
  // 10
  s = newSlide("CONTENT", "驗證與 AI 協作");
  s.addText("測試與驗證", { placeholder: "title" });
  const hw = (W - 2 * M - 0.35) / 2, r10x = M + hw + 0.35;
  card(s, M, 1.4, hw, 5.35, S.light);
  T(s, "程式層", { x: M + 0.3, y: 1.55, w: hw - 0.6, h: 0.5, bold: true, color: S.navy });
  ["pytest 60 項全過", "8 人窮舉驗證分隊", "同種子重跑逐位元相同", "GitHub Actions 從零重跑"].forEach((t, i) => {
    const y = 2.25 + i * 1.05;
    s.addImage({ data: I.check, x: M + 0.3, y: y + 0.05, w: 0.42, h: 0.42, objectName: "ck" + i, altText: "通過" });
    T(s, t, { x: M + 0.9, y, w: hw - 1.1, h: 0.9 });
  });
  card(s, r10x, 1.4, hw, 5.35, S.navy);
  T(s, "模型層", { x: r10x + 0.3, y: 1.55, w: hw - 0.6, h: 0.5, bold: true, color: S.gold });
  [[I.check, "德甲樣本外命中 68.5%"], [I.check, "機率校準：可靠度 0.0005"], [I.check, "HMC 與近似算法一致"], [I.times, "每球獨立：真實比賽更接近"]].forEach(([ic, t], i) => {
    const y = 2.25 + i * 1.05;
    s.addImage({ data: ic, x: r10x + 0.3, y: y + 0.05, w: 0.42, h: 0.42, objectName: "mk" + i, altText: i === 3 ? "未通過" : "通過" });
    T(s, t, { x: r10x + 0.9, y, w: hw - 1.1, h: 0.9, color: i === 3 ? S.gold : S.white, bold: i === 3 });
  });
  N[10] = "驗證分兩層。程式層有 60 項 pytest，同一個種子重跑結果完全相同，GitHub Actions 也會在乾淨環境從零重跑。模型層做了四項檢查：德甲樣本外命中 68.5%、機率校準良好、HMC 和近似算法一致。沒過的是每球獨立，真實比賽比模型預期更接近，所以分隊結果我保守解讀。另外，A/A 測試發現，如果把同一晚的各局當成獨立樣本，假陽性會從 5% 膨脹到 7%、8%，所以分析單位用「晚」。";

  // 11
  s = newSlide("CONTENT", "驗證與 AI 協作");
  s.addText("人類決策與可重用 skill", { placeholder: "title" });
  const steps = ["Define", "Plan", "Review", "Code", "Test", "Reflect"];
  const chipW = (W - 2 * M - 5 * 0.15) / 6;
  steps.forEach((st, i) => {
    const x = M + i * (chipW + 0.15);
    card(s, x, 1.35, chipW, 0.65, i === 2 || i === 5 ? HEX.orange : S.navy2);
    T(s, st, { x, y: 1.35, w: chipW, h: 0.65, bold: true, color: S.white, align: "center", valign: "middle" });
  });
  card(s, M, 2.25, hw, 4.5, S.light);
  T(s, "我做的決定", { x: M + 0.3, y: 2.4, w: hw - 0.6, h: 0.5, bold: true, color: S.navy });
  T(s, [
    { text: "不到現場記錄比分，改用公開＋模擬", options: { bullet: true, breakLine: true } },
    { text: "NCAA 條款禁止抓取，改用德甲", options: { bullet: true, breakLine: true } },
    { text: "先鎖門檻，再看結果", options: { bullet: true } },
  ], { x: M + 0.3, y: 3.05, w: hw - 0.6, h: 3.5, paraSpaceAfter: 10 });
  card(s, r10x, 2.25, hw, 4.5, S.navy);
  T(s, "AI skill：balance-teams", { x: r10x + 0.3, y: 2.4, w: hw - 0.6, h: 0.5, bold: true, color: S.gold });
  T(s, [
    { text: "先檢查名單，再平衡分隊", options: { bullet: true, breakLine: true } },
    { text: "跑 5 次，含 2 個邊界案例", options: { bullet: true, breakLine: true } },
    { text: "名單有錯就停下回報", options: { bullet: true } },
  ], { x: r10x + 0.3, y: 3.05, w: hw - 0.6, h: 2.8, color: S.white, paraSpaceAfter: 10 });
  SRC(s, "ai-log/00_階段大綱.md；.claude/skills/balance-teams/", { x: r10x + 0.3, y: 6.15, w: hw - 0.6, h: 0.45, color: HEX.ice });
  N[11] = "我和 Claude 協作，照 Define 到 Reflect 的流程。程式多半是 AI 寫的，關鍵決定是我做的：不到現場記錄比分、因為 NCAA 的條款改用德甲資料、先鎖門檻再看結果。審查時，我會要 AI 拿已知真值比對結果，不接受它自己說通過。可重用的 skill 是 balance-teams，分隊前先檢查名單，跑了五次，包含兩個邊界案例。";

  // 12
  s = newSlide("CONTENT", "驗證與 AI 協作");
  s.addText("修正示例與查核案例", { placeholder: "title" });
  const c3 = (W - 2 * M - 2 * 0.3) / 3;
  [["修正前", "報告寫 8 人，名單其實 9 列：重複 ID 被默默跳過", S.light, S.orange, S.ink],
   ["修正後", "同時回報 9 列原始資料、8 人通過，並列出被擋的那一列", S.light, S.green, S.ink],
   ["我的查核", "手算 8 人名單：兩隊實力加總都是 24，各有一位舉球", S.navy, S.gold, S.white]].forEach(([h, b, f, hc, bc], i) => {
    const x = M + i * (c3 + 0.3);
    card(s, x, 1.4, c3, 3.35, f);
    T(s, h, { x: x + 0.3, y: 1.55, w: c3 - 0.6, h: 0.55, fontSize: 28, bold: true, color: hc });
    T(s, b, { x: x + 0.3, y: 2.25, w: c3 - 0.6, h: 2.4, color: bc });
  });
  todo(s, "【待 Iris 填：Reflect】一兩句自己的反思，例如最有把握不靠 AI 解釋的一步", { x: M, y: 4.95, w: W - 2 * M, h: 1.2 });
  SRC(s, "ai-skill/skills/balance-teams/runs/D01_fix.diff、ai-skill/docs/skill-run-log.md", { x: M, y: 6.35, w: W - 2 * M, h: 0.4 });
  N[12] = "一個修正的例子：skill 第一次跑，報告寫 8 人，但名單其實有 9 列，重複的 ID 被默默跳過。修正後會同時回報原始列數和通過檢查的人數。我也自己手算一份 8 人名單，兩隊實力加總都是 24，和工具結果一致。【待 Iris 填：Reflect，一兩句】";

  // ================= 五、結論與限制（2 張，5:20–7:00） =================
  // 13
  s = newSlide("CONTENT", "結論與限制");
  s.addText("貢獻、限制與下一步", { placeholder: "title" });
  const ccw = (W - 2 * M - 2 * 0.3) / 3;
  [["貢獻", ["分級明顯勝過自報", "七種做法排第一", "照實判定不成立"], S.light, S.orange, S.ink],
   ["限制", ["全部是模擬資料", "分差只是代理指標", "每球獨立不完全成立"], S.light, S.navy, S.ink],
   ["下一步", ["收真實比分", "重新校準報名門檻", "量球友滿意度"], S.navy, S.gold, S.white]].forEach(([h, items, f, hc, bc], i) => {
    const x = M + i * (ccw + 0.3);
    card(s, x, 1.4, ccw, 3.55, f);
    T(s, h, { x: x + 0.3, y: 1.55, w: ccw - 0.6, h: 0.55, fontSize: 28, bold: true, color: hc });
    T(s, items.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < items.length - 1 } })), { x: x + 0.3, y: 2.25, w: ccw - 0.6, h: 2.6, color: bc, paraSpaceAfter: 10 });
  });
  card(s, M, 5.15, W - 2 * M, 1.6, S.navy);
  T(s, [
    { text: "成果入口　", options: { bold: true, color: S.gold } },
    { text: "damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball", options: { color: S.white, breakLine: true, hyperlink: { url: "https://damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball/" } } },
    { text: "分工　", options: { bold: true, color: S.gold } },
    { text: "一人組，所有決策、審查與交付由 Iris 負責", options: { color: S.white } },
  ], { x: M + 0.3, y: 5.2, w: W - 2 * M - 0.6, h: 1.5, valign: "middle", paraSpaceAfter: 6 });
  N[13] = "總結：評分在判斷誰比較強上明顯勝過自報，但主問題依規則不成立，差在幅度和精度。限制是全部用模擬資料，分差也只是好不好玩的代理。下一步是到兩三家球館收真實比分、重新校準報名門檻。這是一人組，所有決定和交付都由我負責。【切到成果網站首頁，停約 5 秒】程式、報告和平台都在這個網站：作品展示可以開報名平台，統計分析有所有圖表，AI 協作頁有流程和 skill 的紀錄。【切回簡報】";

  // 14 references
  s = newSlide("CONTENT", "結論與限制");
  s.addText("參考資料與授權", { placeholder: "title" });
  T(s, [
    "Bradley & Terry (1952). Biometrika 39, 324–345.",
    "Elo (1978). The Rating of Chessplayers. Arco.",
    "Glickman (1999). JRSS-C 48, 377–394.",
    "Morris, White & Crowther (2019). Stat Med 38, 2074–2102.",
    "Ferrante & Fonseca (2014). J Quant Anal Sports 10, 1–15.",
    "吳漢銘（2026）。期末專題指引 v1.1。政大統計系。",
  ].map((t, k, a) => ({ text: t, options: { bullet: true, breakLine: k < a.length - 1 } })), { x: M, y: 1.35, w: 7.6, h: 4.9, fontSize: 20, paraSpaceAfter: 8, name: "refList" });
  const r14x = 8.5, r14w = W - M - r14x;
  card(s, r14x, 1.35, r14w, 5.4, S.light);
  T(s, "資料與軟體授權", { x: r14x + 0.3, y: 1.5, w: r14w - 0.6, h: 0.5, bold: true, color: S.navy });
  T(s, [
    "datavolley：MIT", "volleystat：CC0", "Pyodide：MPL-2.0", "Noto Sans TC：OFL", "AI：Claude、Gemini",
  ].map((t, k, a) => ({ text: t, options: { breakLine: k < a.length - 1 } })), { x: r14x + 0.3, y: 2.15, w: r14w - 0.6, h: 4.4, paraSpaceAfter: 10 });
  SRC(s, "完整 23 筆參考資料見書面報告；AI 使用紀錄見 repo 的 ai-log/", { x: M, y: 6.35, w: 7.6, h: 0.4 });
  N[14] = "最後一頁是參考資料與授權。謝謝大家。";

  pres.slides.forEach((sl, i) => { if (N[i + 1]) sl.addNotes(N[i + 1]); });
  fs.writeFileSync(path.join(path.dirname(path.resolve(OUT)), "notes.json"), JSON.stringify(N, null, 1));
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch(e => { console.error(e); process.exit(1); });
