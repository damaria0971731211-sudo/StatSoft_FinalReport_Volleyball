const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const gi = require("react-icons/gi");
const { applyTheme } = require(process.env.APPLY_THEME || "/root/.claude/skills/synced/dccfb1f3-bea0-44d9-807d-a6770ff28b41_cff98d85-1787-48c6-a1ff-5292ea0f045c/pptx/scripts/apply_theme.js");
const path = require("path");
const IMG = (f) => path.join(__dirname, "img", f);

const OUT = process.argv[2] || "deck.pptx";
const HEX = {
  ink: "16191D", navy: "0F2A47", navy2: "173A60", orange: "E8590C", orangeSoft: "FFF0E6",
  blue: "257DE0", green: "0A7A32", gray: "79828E", grayLt: "F2F5F8", line: "E1E4E8",
  ice: "B8C7D9", white: "FFFFFF", gold: "F0D27A",
};
const THEME = {
  name: "Volley Navy Orange",
  headFontFace: "Microsoft JhengHei",
  bodyFontFace: "Microsoft JhengHei",
  colors: {
    dk1: HEX.ink, lt1: HEX.white, dk2: HEX.navy, lt2: HEX.grayLt,
    accent1: HEX.orange, accent2: HEX.blue, accent3: HEX.green, accent4: HEX.gray,
    accent5: HEX.navy2, accent6: HEX.gold, hlink: "1F5FBF", folHlink: "6B4FA0",
  },
};

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "跨球館排球實力評分與報名平台";
pres.author = "Iris";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
// scheme aliases
const S = {
  ink: C.text1, white: C.background1, navy: C.text2, light: C.background2,
  ice: C.background2, orange: C.accent1, blue: C.accent2, green: C.accent3, gray: C.accent4, navy2: C.accent5, gold: C.accent6,
};
const W = 13.333, H = 7.5, M = 0.6;
const LANG = "zh-TW";

// ---------- icons ----------
async function icon(Comp, color, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: String(size) }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

// ---------- layouts ----------
const FOOT = "跨球館排球實力評分平台｜球員與比賽資料皆為模擬｜報告 v0.4";
pres.defineSlideMaster({
  title: "TITLE_DARK",
  background: { color: S.navy },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 1.9, w: 8.6, h: 1.8, fontSize: 40, bold: true, color: S.white, valign: "bottom", align: "left", margin: 0, lang: LANG }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: M, y: 3.85, w: 8.2, h: 1.0, fontSize: 20, color: S.white, valign: "top", margin: 0, lang: LANG }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: S.white },
  margin: [0.5, 0.6, 0.8, 0.6],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.42, w: W - 2 * M, h: 0.85, fontSize: 34, bold: true, color: S.navy, valign: "middle", align: "left", margin: 0, lang: LANG }, text: "" } },
    { text: { text: FOOT, options: { x: M, y: 6.98, w: 7, h: 0.3, fontSize: 10, color: S.gray, margin: 0, lang: LANG } } },
  ],
  slideNumber: { x: W - M - 0.6, y: 6.98, w: 0.6, h: 0.3, fontSize: 10, color: S.gray, align: "right" },
});
pres.defineSlideMaster({
  title: "CLOSING_DARK",
  background: { color: S.navy },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.42, w: W - 2 * M, h: 0.85, fontSize: 34, bold: true, color: S.white, valign: "middle", align: "left", margin: 0, lang: LANG }, text: "" } },
  ],
  slideNumber: { x: W - M - 0.6, y: 6.98, w: 0.6, h: 0.3, fontSize: 10, color: S.ice, align: "right" },
});

// ---------- helpers ----------
let objN = 0;
function T(slide, text, o) {
  slide.addText(text, Object.assign({ isTextBox: true, lang: LANG, margin: 0, color: S.ink, fontSize: 16, valign: "top", objectName: "txt" + (++objN) }, o));
}
function card(slide, x, y, w, h, fill, extra = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, Object.assign({
    x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: "card" + (++objN),
  }, extra));
}
function shadow() { return { type: "outer", color: "0F2A47", opacity: 0.12, blur: 8, offset: 2, angle: 90 }; }
function circleIcon(slide, x, y, d, fill, img) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: "iconbg" + (++objN) });
  const p = d * 0.24;
  slide.addImage({ data: img, x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, objectName: "icon" + (++objN), altText: "icon" });
}
const SECS = new Set();
function newSlide(master, section) {
  if (!SECS.has(section)) { pres.addSection({ title: section }); SECS.add(section); }
  return pres.addSlide({ masterName: master, sectionTitle: section });
}
const chartText = { catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt", legendFontFace: "+mn-lt", titleFontFace: "+mn-lt", catAxisTitleFontFace: "+mn-lt", valAxisTitleFontFace: "+mn-lt" };
function chartBase(extra) {
  return Object.assign({
    catAxisLabelColor: HEX.gray, valAxisLabelColor: HEX.gray, catAxisLabelFontSize: 12, valAxisLabelFontSize: 12,
    valGridLine: { color: HEX.line, size: 0.75 }, catGridLine: { style: "none" },
    catAxisLineShow: true, catAxisLineColor: HEX.line, valAxisLineShow: false,
    dataLabelFontSize: 12, dataLabelColor: HEX.ink, legendFontSize: 12, legendColor: HEX.ink,
    titleFontSize: 14, titleColor: HEX.ink,
    catAxisTitleColor: HEX.gray, valAxisTitleColor: HEX.gray, catAxisTitleFontSize: 12, valAxisTitleFontSize: 12,
  }, chartText, extra);
}

// 黃底：Iris 要自己寫的地方（錄影前填好再重建）
const TODO_FILL = "FFF3B0";
function todo(slide, text, o) {
  card(slide, o.x, o.y, o.w, o.h, TODO_FILL);
  T(slide, text, { x: o.x + 0.25, y: o.y, w: o.w - 0.5, h: o.h, fontSize: o.fontSize || 14, color: "7A5A00", valign: "middle", bold: !!o.bold });
}
function demoTag(slide, label) {
  card(slide, W - M - 3.1, 0.55, 3.1, 0.55, S.orange);
  T(slide, label, { x: W - M - 3.1, y: 0.55, w: 3.1, h: 0.55, fontSize: 15, bold: true, color: S.white, align: "center", valign: "middle" });
}
function bigStat(slide, x, y, w, h, big, lab, sub, dark) {
  card(slide, x, y, w, h, dark ? S.navy : S.light);
  T(slide, big, { x: x + 0.3, y: y + 0.2, w: w - 0.6, h: 0.8, fontSize: 36, bold: true, color: dark ? S.gold : S.orange });
  T(slide, lab, { x: x + 0.3, y: y + 1.0, w: w - 0.6, h: 0.4, fontSize: 16, bold: true, color: dark ? S.white : S.navy });
  if (sub) T(slide, sub, { x: x + 0.3, y: y + 1.42, w: w - 0.6, h: h - 1.5, fontSize: 13, color: dark ? S.ice : S.gray });
}

(async () => {
  const I = {
    ball: await icon(gi.GiVolleyballBall, HEX.white),
    scale: await icon(fa.FaBalanceScale, HEX.white),
    idcard: await icon(fa.FaIdCard, HEX.white),
    link: await icon(fa.FaUnlink, HEX.white),
    db: await icon(fa.FaDatabase, HEX.white),
    flask: await icon(fa.FaFlask, HEX.white),
    table: await icon(fa.FaTable, HEX.white),
    check: await icon(fa.FaCheckCircle, HEX.green),
    checkW: await icon(fa.FaCheckCircle, HEX.gold),
    tri: await icon(fa.FaAdjust, HEX.orange),
    times: await icon(fa.FaTimesCircle, HEX.orange),
    clock: await icon(fa.FaHourglassHalf, HEX.white),
    door: await icon(fa.FaDoorOpen, HEX.white),
    vial: await icon(fa.FaVial, HEX.white),
  };
  const N = {}; // notes by slide number, also dumped to 講稿 by make_script.py

  // ===== 1 Title =====
  let s = newSlide("TITLE_DARK", "開場");
  s.addText("跨球館排球實力評分與報名平台", { placeholder: "title" });
  s.addText("用累積的比賽結果校正「自報程度」，支援報名門檻與分隊", { placeholder: "body" });
  T(s, "Iris｜115-1 程式設計與統計軟體 期末專題｜組別 Gxx\n生活與研究工具路線（含模擬）", { x: M, y: 5.35, w: 8, h: 0.8, fontSize: 14, color: S.ice, paraSpaceAfter: 4 });
  card(s, M, 6.4, 3.9, 0.42, S.orange);
  T(s, "球員與比賽資料皆為模擬，不是真人", { x: M, y: 6.4, w: 3.9, h: 0.42, fontSize: 13, bold: true, color: S.white, align: "center", valign: "middle" });
  s.addShape(pres.shapes.OVAL, { x: 9.55, y: 1.75, w: 3.1, h: 3.1, fill: { color: S.orange }, line: { color: S.orange, width: 0 }, objectName: "heroCircle" });
  s.addImage({ data: I.ball, x: 9.95, y: 2.15, w: 2.3, h: 2.3, objectName: "heroBall", altText: "排球圖示" });
  N[1] = "大家好，我是 Iris，這是我的期末專題「跨球館排球實力評分與報名平台」。我想用球員在各家球館累積的比賽結果，估出比自己填的程度更準的實力，再拿來設報名門檻和分隊。先說明，影片裡的球員和比賽都是模擬資料。";

  // ===== 2 Motivation =====
  s = newSlide("CONTENT", "開場");
  s.addText("起點：同一場球，體感差很多", { placeholder: "title" });
  const pains = [
    [I.scale, "實力不均", "政大體育館晚餐場、宵夜場一晚 4–6 隊，強的人擠在同一隊，比賽就一面倒。"],
    [I.idcard, "自報程度不準", "校外球館多半自己選級別，常有人報高或報低，同場的人都受影響。"],
    [I.link, "紀錄不互通", "A 館打過的紀錄到 B 館不算數，各館的「中級」標準也不一樣。"],
  ];
  const cw = (W - 2 * M - 2 * 0.35) / 3;
  pains.forEach(([ic, h, b], i) => {
    const x = M + i * (cw + 0.35), y = 1.6;
    card(s, x, y, cw, 2.9, S.light);
    circleIcon(s, x + 0.35, y + 0.3, 0.75, S.navy, ic);
    T(s, h, { x: x + 0.35, y: y + 1.2, w: cw - 0.7, h: 0.45, fontSize: 22, bold: true, color: S.navy });
    T(s, b, { x: x + 0.35, y: y + 1.75, w: cw - 0.7, h: 1.05, fontSize: 15 });
  });
  todo(s, "【待 Iris 填】一句自己的親身例子，例如哪一晚分隊一面倒，或在校外球館遇到自報失準的人（不要寫到可辨識的人）。", { x: M, y: 4.75, w: W - 2 * M, h: 0.85, fontSize: 15, bold: true });
  card(s, M, 5.8, W - 2 * M, 0.95, S.navy);
  T(s, [
    { text: "想做的事　", options: { bold: true, color: S.gold } },
    { text: "一份個人檔案在各家球館累積比賽紀錄，由統計估出真實程度，報名時可依程度設限制。", options: { color: S.white } },
  ], { x: M + 0.35, y: 5.8, w: W - 2 * M - 0.7, h: 0.95, fontSize: 17, valign: "middle" });
  N[2] = "題目來自我自己打野場的經驗。【待 Iris 填：一兩句親身例子】政大體育館的晚餐場和宵夜場，一晚四到六隊，強的人擠在同一隊，比賽就一面倒。校外球館多半自己選級別，常有人報高或報低。每家球館的紀錄又不互通。所以我想做一份跨館累積的個人檔案，由統計估出每個人的真實程度。";

  // ===== 3 Main question =====
  s = newSlide("CONTENT", "問題與方法");
  s.addText("一個主問題，兩個先鎖定的門檻", { placeholder: "title" });
  card(s, M, 1.6, 5.6, 3.7, S.navy);
  T(s, "主問題", { x: M + 0.4, y: 1.9, w: 4.8, h: 0.4, fontSize: 16, bold: true, color: S.gold });
  T(s, "跨館累積比賽結果算出的評分，是否比「自報程度」更準確地分級球員，並讓分隊更均衡？", { x: M + 0.4, y: 2.4, w: 4.8, h: 2.6, fontSize: 22, bold: true, color: S.white });
  const mx = M + 5.95, mw = W - M - mx;
  [["1", "分級準確度", "評分與真實實力的 Spearman，比自報至少高 ", "0.05"],
   ["2", "分隊均衡度", "依評分分隊的每局平均分差，比自報蛇形分隊至少少 ", "0.2 分"]].forEach(([n, h, b, v], i) => {
    const y = 1.6 + i * 1.9;
    card(s, mx, y, mw, 1.75, S.light);
    s.addShape(pres.shapes.OVAL, { x: mx + 0.3, y: y + 0.3, w: 0.62, h: 0.62, fill: { color: S.orange }, line: { color: S.orange, width: 0 }, objectName: "num" + i });
    T(s, n, { x: mx + 0.3, y: y + 0.3, w: 0.62, h: 0.62, fontSize: 20, bold: true, color: S.white, align: "center", valign: "middle" });
    T(s, h, { x: mx + 1.15, y: y + 0.3, w: mw - 1.45, h: 0.45, fontSize: 20, bold: true, color: S.navy });
    T(s, [{ text: b, options: {} }, { text: v, options: { bold: true, color: S.orange } }], { x: mx + 1.15, y: y + 0.82, w: mw - 1.45, h: 0.8, fontSize: 15 });
  });
  T(s, [
    { text: "判定規則（11/26 鎖定）：", options: { bold: true, color: S.navy } },
    { text: "95% 區間下限過門檻才算成立，兩項都成立主問題才成立。正式判定用沒用過的新種子 20261218000 + k 重跑 1,000 次。", options: {} },
  ], { x: M, y: 5.6, w: W - 2 * M, h: 1.0, fontSize: 15 });
  N[3] = "整個專題只回答一個問題：跨館累積的評分，是不是比自報更準地分級，也讓分隊更均衡。我在十一月二十六號先鎖定門檻：Spearman 至少高 0.05，每局平均分差至少少 0.2 分，兩項的 95% 區間下限都要過，主問題才算成立。正式判定用一千組沒用過的新種子重跑。";

  // ===== 4 Data =====
  s = newSlide("CONTENT", "問題與方法");
  s.addText("公開資料用來校準與檢驗，模擬資料用來回答", { placeholder: "title" });
  const data = [
    ["D1", "DataVolley 範例比賽", "datavolley 套件｜MIT", "1 場、127 球逐球紀錄", "設定攻擊、發球的得分與失誤機率", I.table],
    ["D2", "德甲排球每局比分", "volleystat 套件｜CC0", "2013–2019，6,330 局", "樣本外驗證：上半季預測下半季", I.db],
    ["D3", "多球館模擬平台", "自行產生｜參數來自 D1", "4 館、150 人、8 週", "知道真實實力，才能判斷誰分得準", I.flask],
  ];
  const dw = (W - 2 * M - 2 * 0.35) / 3;
  data.forEach(([id, name, src, size, use, ic], i) => {
    const x = M + i * (dw + 0.35), y = 1.6, dark = i === 2;
    card(s, x, y, dw, 4.0, dark ? S.navy : S.light);
    circleIcon(s, x + 0.35, y + 0.35, 0.75, dark ? S.orange : S.navy, ic);
    T(s, id, { x: x + 1.3, y: y + 0.42, w: 1.2, h: 0.6, fontSize: 28, bold: true, color: dark ? S.gold : S.orange, valign: "middle" });
    T(s, name, { x: x + 0.35, y: y + 1.3, w: dw - 0.7, h: 0.5, fontSize: 21, bold: true, color: dark ? S.white : S.navy });
    T(s, src, { x: x + 0.35, y: y + 1.85, w: dw - 0.7, h: 0.35, fontSize: 13, color: dark ? S.ice : S.gray });
    T(s, size, { x: x + 0.35, y: y + 2.35, w: dw - 0.7, h: 0.4, fontSize: 16, bold: true, color: dark ? S.white : S.ink });
    T(s, use, { x: x + 0.35, y: y + 2.85, w: dw - 0.7, h: 1.0, fontSize: 15, color: dark ? S.white : S.ink });
  });
  T(s, "沒有蒐集任何真人資料。職業與青年正式比賽程度遠高於野場，只借分布形狀和相對差距；模擬規則、種子與參數來源都寫在 repo。", { x: M, y: 5.85, w: W - 2 * M, h: 0.8, fontSize: 14, color: S.gray });
  N[4] = "真實世界看不到每個人的真實實力，所以我用兩份公開資料加一份模擬資料。DataVolley 範例比賽用來設定攻擊、發球的得分機率；德甲六千多局比分用來檢查模型在真實比賽準不準；模擬的四家球館、一百五十人，因為知道真值，才能回答主問題。";

  // ===== 5 Model =====
  s = newSlide("CONTENT", "問題與方法");
  s.addText("模型：自報當起點，打越多越相信比賽", { placeholder: "title" });
  card(s, M, 1.6, 6.2, 2.55, S.navy);
  T(s, "逐球 Bradley–Terry 模型（每一球是一次伯努利試驗）", { x: M + 0.4, y: 1.85, w: 5.4, h: 0.35, fontSize: 14, bold: true, color: S.gold });
  T(s, [
    { text: "logit P(A 隊得分) = θ̄A − θ̄B", options: { breakLine: true } },
    { text: "θi ~ N( α球館 + β·(自報 − 3), σ² )", options: {} },
  ], { x: M + 0.4, y: 2.35, w: 5.4, h: 1.6, fontSize: 21, color: S.white, fontFace: "Cambria Math", paraSpaceAfter: 10, valign: "middle" });
  [["自報程度當先驗", "打得少的人靠近同程度者的平均，打得多主要看比賽。"],
   ["球館隨機效果", "各館「中級」不一樣，靠跨館的球員把各館接到同一把尺。"],
   ["每人一條 95% 區間", "經驗貝氏＋Laplace 近似，另用自寫 HMC 做完整貝氏比對。"]].forEach(([h, b], i) => {
    const y = 1.6 + i * 0.9;
    s.addShape(pres.shapes.OVAL, { x: 7.2, y: y + 0.08, w: 0.42, h: 0.42, fill: { color: S.orange }, line: { color: S.orange, width: 0 }, objectName: "pt" + i });
    T(s, String(i + 1), { x: 7.2, y: y + 0.08, w: 0.42, h: 0.42, fontSize: 14, bold: true, color: S.white, align: "center", valign: "middle" });
    T(s, h, { x: 7.85, y, w: W - M - 7.85, h: 0.35, fontSize: 17, bold: true, color: S.navy });
    T(s, b, { x: 7.85, y: y + 0.38, w: W - M - 7.85, h: 0.5, fontSize: 14 });
  });
  T(s, "R 與 Python 的分工", { x: M, y: 4.5, w: 5, h: 0.35, fontSize: 15, bold: true, color: S.navy });
  const pipe = [
    ["Python", "多球館模擬器\n可見資料與真值分開存", false],
    ["R", "跨館實力模型\n7 種做法比較、診斷", true],
    ["CSV", "ratings.csv\nplayer, theta, se, level", false],
    ["Python", "報名門檻、分隊\n檢定力、網頁原型", false],
  ];
  const pw = 2.6, gap = (W - 2 * M - 4 * pw) / 3;
  pipe.forEach(([tag, body, dark], i) => {
    const x = M + i * (pw + gap), y = 4.95;
    card(s, x, y, pw, 1.55, dark ? S.navy : S.light);
    T(s, tag, { x: x + 0.25, y: y + 0.18, w: pw - 0.5, h: 0.35, fontSize: 15, bold: true, color: dark ? S.gold : S.orange });
    T(s, body, { x: x + 0.25, y: y + 0.6, w: pw - 0.5, h: 0.85, fontSize: 13, color: dark ? S.white : S.ink });
    if (i < 3) s.addShape(pres.shapes.ISOSCELES_TRIANGLE, { x: x + pw + gap / 2 - 0.12, y: y + 0.62, w: 0.3, h: 0.3, rotate: 90, fill: { color: S.orange }, line: { color: S.orange, width: 0 }, objectName: "arrow" + i });
  });
  N[5] = "模型的想法很簡單：每一球當成一次伯努利試驗，得分機率看兩隊的平均實力差。每個人的實力用自報程度當起點，再加上球館效果；打得少的人會靠近同程度者的平均，打得多就主要看比賽。R 負責估這個模型，Python 負責模擬、門檻和分隊，兩邊用 CSV 接起來。";

  // ===== 6 Demo 1: platform =====
  s = newSlide("CONTENT", "示範");
  s.addText("示範一：報名平台怎麼用這些數字", { placeholder: "title" });
  demoTag(s, "▶ 切到網頁示範（約 45 秒）");
  const steps6 = [
    ["我的檔案", "P05 沒打過球，區間很寬；換 P01（24 局），區間明顯變窄。"],
    ["報名與分組", "P05 報宵夜場（門檻 ≥ 0.40），達標機率約 15%，系統建議改報晚餐場。"],
    ["當場分隊", "依估計程度分 3 隊，最大差距 0.11；只用自報分隊是 0.25。"],
    ["球館", "各館的校正效果與 95% 區間，讓跨館紀錄可以比較。"],
  ];
  steps6.forEach(([h, b], i) => {
    const y = 1.6 + i * 1.22;
    card(s, M, y, 7.0, 1.08, i % 2 ? S.white : S.light, { line: { color: HEX.line, width: 0.75 } });
    s.addShape(pres.shapes.OVAL, { x: M + 0.25, y: y + 0.3, w: 0.48, h: 0.48, fill: { color: S.navy }, line: { color: S.navy, width: 0 }, objectName: "st" + i });
    T(s, String(i + 1), { x: M + 0.25, y: y + 0.3, w: 0.48, h: 0.48, fontSize: 15, bold: true, color: S.white, align: "center", valign: "middle" });
    T(s, h, { x: M + 0.95, y: y + 0.12, w: 5.8, h: 0.35, fontSize: 16, bold: true, color: S.navy });
    T(s, b, { x: M + 0.95, y: y + 0.5, w: 5.85, h: 0.55, fontSize: 13.5 });
  });
  T(s, "網址：…github.io/StatSoft_FinalReport_Volleyball/platform/gemini/", { x: M, y: 6.5, w: 7.0, h: 0.3, fontSize: 11, color: S.gray });
  s.addImage({ path: IMG("platform_gemini.png"), x: 8.0, y: 1.45, w: 4.73, h: 5.37, objectName: "shotPlatform", altText: "報名平台的報名與分組頁截圖" });
  N[6] = "【切到網頁：報名平台，先停在「我的檔案」】接下來直接看平台。每個人有一個估計程度和 95% 區間。P05 還沒打過球，所以區間很寬；換成打了 24 局的 P01，區間就窄很多。【點「報名與分組」】P05 想報宵夜場，這場限中高階以上，系統算出他達標的機率大約 15%，建議改報晚餐場。往下是當場分隊，用估計程度分的三隊，最大差距 0.11，只用自報分是 0.25。【點「球館」】最後這頁是各球館的校正效果。【切回簡報】";

  // ===== 7 Confirmatory =====
  s = newSlide("CONTENT", "結果");
  s.addText("正式結果：分級過門檻，分隊差一點，主問題不成立", { placeholder: "title" });
  s.addImage({ path: IMG("fig_conf.png"), x: M, y: 1.4, w: 10.3, h: 4.16, objectName: "figConf", altText: "確認性重跑兩項指標的分布與 95% 區間" });
  const vx = M + 10.5, vw = W - M - vx;
  [["①", "成立", I.check, S.light, S.green], ["②", "未達", I.tri, S.light, S.orange]].forEach(([n, t, ic, f, c], i) => {
    const y = 1.6 + i * 1.6;
    card(s, vx, y, vw, 1.4, f);
    T(s, n, { x: vx + 0.2, y: y + 0.15, w: vw - 0.4, h: 0.5, fontSize: 22, bold: true, color: S.navy, align: "center" });
    T(s, t, { x: vx + 0.2, y: y + 0.7, w: vw - 0.4, h: 0.5, fontSize: 20, bold: true, color: c, align: "center" });
  });
  card(s, vx, 4.8, vw, 0.76, S.navy);
  T(s, "主問題\n不成立", { x: vx, y: 4.8, w: vw, h: 0.76, fontSize: 14, bold: true, color: S.gold, align: "center", valign: "middle" });
  const th = { bold: true, color: S.white, fill: { color: S.navy }, fontSize: 13, align: "center", valign: "middle" };
  const td = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: 13, color: S.ink, align: "center", valign: "middle", fill: { color: S.white } }, o) });
  s.addTable([
    [{ text: "指標", options: Object.assign({}, th, { align: "left" }) }, { text: "評分", options: th }, { text: "自報", options: th }, { text: "差（95% 區間）", options: th }, { text: "門檻", options: th }],
    [td("① Spearman（越高越好）", { align: "left" }), td("0.857"), td("0.669"), td("+0.188（0.185～0.191）", { bold: true, color: S.green }), td("≥ 0.05")],
    [td("② 每局平均分差（越小越好）", { align: "left" }), td("4.96"), td("5.22"), td("少 0.263（0.180～0.345）", { bold: true, color: S.orange }), td("下限 ≥ 0.2")],
  ], { x: M, y: 5.7, w: W - 2 * M, colW: [3.6, 1.3, 1.3, 3.9, 2.03], rowH: 0.36, border: { type: "solid", pt: 0.75, color: HEX.line }, objectName: "tableConf" });
  N[7] = "這是正式結果。左邊是分級：評分比自報高 0.188，區間 0.185 到 0.191，一千份資料裡有 999 份超過 0.05，成立。右邊是分隊：平均少 0.26 分，方向是對的，但區間下限是 0.18，沒有到 0.2。依照事先的規則，兩項都要成立，所以主問題不成立。我沒有改門檻，也沒有追加重跑。";

  // ===== 8 Why ② fell short =====
  s = newSlide("CONTENT", "結果");
  s.addText("為什麼差一點：精度不夠，野場的局又太短", { placeholder: "title" });
  s.addChart(pres.charts.BAR, [
    { name: "分隊改善（分）", labels: ["全部打 15 分", "確認性設定（15／20 分）", "全部打 25 分"], values: [0.20, 0.26, 0.54] },
  ], chartBase({
    x: M, y: 1.5, w: 7.2, h: 4.6, barDir: "col", chartColors: [HEX.gray, HEX.navy, HEX.orange],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", barGapWidthPct: 60,
    valAxisMinVal: 0, valAxisMaxVal: 0.7, valAxisMajorUnit: 0.1, valAxisLabelFormatCode: "0.0", showLegend: false,
    showTitle: true, title: "每局分差的改善（分；200 份 × 8 晚，探索性）",
    objectName: "chartLen", altText: "長條圖：全部打 15 分改善 0.20、確認性設定 0.26、全部打 25 分 0.54",
  }));
  T(s, "95% 區間：15 分 0.15～0.26｜確認性設定 0.20～0.33｜25 分 0.42～0.65。敏感度分析不改變正式判定。", { x: M, y: 6.15, w: 7.2, h: 0.6, fontSize: 12, color: S.gray });
  const rx = 8.2, rw = W - M - rx;
  card(s, rx, 1.6, rw, 2.35, S.light);
  T(s, "精度", { x: rx + 0.3, y: 1.75, w: rw - 0.6, h: 0.4, fontSize: 18, bold: true, color: S.navy });
  T(s, "每份資料只模擬一晚，單晚雜訊大。0.263 離門檻只有 1.5 個蒙地卡羅標準誤，約要 1,700 份才分得出來。", { x: rx + 0.3, y: 2.2, w: rw - 0.6, h: 1.6, fontSize: 14 });
  card(s, rx, 4.15, rw, 2.4, S.navy);
  T(s, "比賽長度", { x: rx + 0.3, y: 4.3, w: rw - 0.6, h: 0.4, fontSize: 18, bold: true, color: S.gold });
  T(s, "評分分隊把最強與最弱隊的差距從 0.78 縮到 0.53，但一局越短，實力差越難反映在比分上。野場打 15 或 20 分，剛好在效果小的那一端。", { x: rx + 0.3, y: 4.75, w: rw - 0.6, h: 1.7, fontSize: 14, color: S.white });
  N[8] = "為什麼差一點？第一是精度：每份資料只模擬一晚，雜訊很大，0.263 離門檻只有 1.5 個標準誤，大約要一千七百份才分得出來。第二是比賽長度：全部打 25 分時改善 0.54 分，只打 15 分剩 0.20。評分確實把強弱隊的差距縮小了，但野場打 15 或 20 分，短局換成分差就不多。";

  // ===== 9 Seven methods =====
  s = newSlide("CONTENT", "結果");
  s.addText("跟現成方法比：為什麼不直接用 Elo？", { placeholder: "title" });
  const meth = [["BT 無自報", 0.594], ["只看自報", 0.669], ["Glicko-1", 0.709], ["Elo 每球版", 0.792], ["線上更新", 0.811], ["BT＋自報", 0.826], ["主模型", 0.827]];
  s.addChart(pres.charts.BAR, [{ name: "Spearman", labels: meth.map(m => m[0]), values: meth.map(m => m[1]) }], chartBase({
    x: M, y: 1.5, w: 7.6, h: 5.2, barDir: "bar", chartColors: [HEX.gray, HEX.gray, HEX.gray, HEX.gray, HEX.navy, HEX.navy, HEX.orange],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.000", barGapWidthPct: 45,
    valAxisMinVal: 0.5, valAxisMaxVal: 0.9, valAxisMajorUnit: 0.1, valAxisLabelFormatCode: "0.0", showLegend: false,
    catAxisLabelFontSize: 13, showTitle: true, title: "與真實實力的 Spearman（100 份資料，前 6 週估、後 2 週測）",
    objectName: "chartMethods", altText: "橫條圖：七種做法的 Spearman，主模型 0.827 最高，Elo 0.792，無自報先驗 0.594 最低",
  }));
  const r9x = 8.6, r9w = W - M - r9x;
  bigStat(s, r9x, 1.6, r9w, 2.1, "+0.035", "主模型比 Elo 高", "95% 區間 0.028～0.042；88% 的資料排得比 Elo 準", true);
  bigStat(s, r9x, 3.85, r9w, 2.1, "0.594", "不用自報反而最差", "6 週的比賽不夠單靠比分排好所有人。自報是好起點，評分負責修正它。", false);
  T(s, "預測：主模型測試期 log loss 0.610，比 Elo 低 0.006；擲硬幣是 0.693。", { x: r9x, y: 6.1, w: r9w, h: 0.6, fontSize: 12, color: S.gray });
  N[9] = "那為什麼不直接用 Elo？我把七種做法放在同一批資料上比。主模型的 Spearman 是 0.827，比 Elo 高 0.035，Glicko 只有 0.71。比較意外的是，不用自報的版本只有 0.594，比只看自報還差。所以自報是有用的起點，評分的價值在於修正它。";

  // ===== 10 Model checks =====
  s = newSlide("CONTENT", "結果");
  s.addText("模型可信嗎：四項檢查，一項沒過", { placeholder: "title" });
  const chk = [
    [I.check, "德甲樣本外", "上半季預測下半季 3,105 局，命中 68.5%，log loss 0.585（擲硬幣 0.693）。"],
    [I.check, "機率校準", "Brier 分解的可靠度 0.0005，接近 0：誤差來自比賽本身，不是機率給歪。"],
    [I.check, "近似算法", "自寫 HMC 完整貝氏，實力估計與 Laplace 近似相關 1.000，涵蓋率相同。"],
    [I.times, "每球獨立", "德甲實際平均分差 5.77，模型重打 6.36（6.23～6.47）。真實比賽比模型預期更接近。"],
  ];
  const cw2 = (W - 2 * M - 0.35) / 2, ch2 = 2.25;
  chk.forEach(([ic, h, b], i) => {
    const x = M + (i % 2) * (cw2 + 0.35), y = 1.6 + Math.floor(i / 2) * (ch2 + 0.3), bad = i === 3;
    card(s, x, y, cw2, ch2, bad ? S.navy : S.light);
    s.addImage({ data: bad ? I.times : I.check, x: x + 0.35, y: y + 0.32, w: 0.42, h: 0.42, objectName: "ck" + i, altText: bad ? "未通過" : "通過" });
    T(s, h, { x: x + 0.95, y: y + 0.28, w: cw2 - 1.3, h: 0.5, fontSize: 20, bold: true, color: bad ? S.gold : S.navy, valign: "middle" });
    T(s, b, { x: x + 0.35, y: y + 0.95, w: cw2 - 0.7, h: 1.2, fontSize: 15, color: bad ? S.white : S.ink });
  });
  T(s, "第四項的影響：不影響排序，但模型會高估懸殊局的分差，所以分隊結果更要保守解讀。", { x: M, y: 6.45, w: W - 2 * M, h: 0.4, fontSize: 14, bold: true, color: S.orange });
  N[10] = "模型本身可不可信，我做了四項檢查。德甲用上半季預測下半季，命中率 68.5%。勝率預測的可靠度接近 0，代表機率沒有給歪。自己寫的 HMC 完整貝氏和近似算法的結果幾乎一樣。沒過的是每球獨立這個假設：真實比賽比模型預期更接近。這不影響排序，但也是我保守解讀分隊結果的理由。";

  // ===== 11 Platform uses =====
  s = newSlide("CONTENT", "支持分析");
  s.addText("用在平台上：報名門檻、新人、為什麼要跨館", { placeholder: "title" });
  const c3w = (W - 2 * M - 2 * 0.35) / 3;
  const uses = [
    [I.door, "報名門檻", [["24% → 17%", "誤放率：只看自報 vs 後驗機率，放行率差不多"], ["但", "套到 R 模型的 80 人沒贏過自報，門檻要在實際尺度重新校準"]]],
    [I.clock, "新人要打幾局", [["約 53 局", "（約 11 晚）95% 區間半寬才縮到 0.4"], ["≈ 16 局", "一個大致誠實的自報，抵得上的比賽量"]]],
    [I.vial, "真實球館要試幾晚", [["512 晚／組", "證明評分分隊勝過自報蛇形（d = 0.17）"], ["2 年多 vs 6–7 週", "單一球館 vs 串連 20 館"]]],
  ];
  uses.forEach(([ic, h, items], i) => {
    const x = M + i * (c3w + 0.35), y = 1.6;
    card(s, x, y, c3w, 5.0, i === 2 ? S.navy : S.light);
    const dark = i === 2;
    circleIcon(s, x + 0.3, y + 0.3, 0.7, dark ? S.orange : S.navy, ic);
    T(s, h, { x: x + 1.15, y: y + 0.3, w: c3w - 1.4, h: 0.7, fontSize: 19, bold: true, color: dark ? S.white : S.navy, valign: "middle" });
    items.forEach(([big, sub], k) => {
      const yy = y + 1.3 + k * 1.8;
      T(s, big, { x: x + 0.3, y: yy, w: c3w - 0.6, h: 0.6, fontSize: k === 0 ? 28 : 20, bold: true, color: dark ? S.gold : S.orange });
      T(s, sub, { x: x + 0.3, y: yy + 0.65, w: c3w - 0.6, h: 1.0, fontSize: 14, color: dark ? S.white : S.ink });
    });
  });
  N[11] = "評分在平台上還有幾個用途。報名門檻：只看自報放行，誤放率 24%；改用後驗機率降到 17%。但套到 R 模型實際估出的 80 人時沒有贏過自報，門檻還要重新校準。新人大約要打 53 局評分才穩。要在球館用實驗證明評分分隊比較好，每組要 512 晚，單館要兩年多，串連 20 館大約六到七週，這就是做成跨館平台的理由。";

  // ===== 12 Demo 2: website + tests =====
  s = newSlide("CONTENT", "示範");
  s.addText("示範二：成果網站與重現", { placeholder: "title" });
  demoTag(s, "▶ 切到網頁示範（約 30 秒）");
  s.addImage({ path: IMG("site_analysis.png"), x: M, y: 1.5, w: 7.4, h: 4.63, objectName: "shotSite", altText: "成果網站統計分析分頁截圖" });
  T(s, "damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball", { x: M, y: 6.2, w: 7.4, h: 0.3, fontSize: 11, color: S.gray });
  const r12x = 8.4, r12w = W - M - r12x;
  card(s, r12x, 1.5, r12w, 5.0, S.light);
  T(s, "怎麼確定程式沒錯", { x: r12x + 0.3, y: 1.7, w: r12w - 0.6, h: 0.45, fontSize: 19, bold: true, color: S.navy });
  ["pytest 60 項：手算對照、髒名單、人數不足", "8 人窮舉驗證分隊；成本門檻對照理論值 0.67", "已知真值檢查排序、區間涵蓋率與 A/A 假陽性", "同一種子重跑，結果逐位元相同", "GitHub Actions 在乾淨環境照 README 從零重跑"].forEach((t, i) => {
    const y = 2.35 + i * 0.8;
    s.addImage({ data: I.check, x: r12x + 0.3, y: y + 0.04, w: 0.32, h: 0.32, objectName: "tk" + i, altText: "已完成" });
    T(s, t, { x: r12x + 0.8, y, w: r12w - 1.05, h: 0.75, fontSize: 14 });
  });
  N[12] = "【切到網頁：成果網站首頁】所有結果都放在成果網站。上方分頁從專題摘要、作品展示到統計分析，【點「統計分析」】剛才的圖表都在這裡，右下角有導覽小幫手可以問問題。【切回簡報】程式方面，Python 有 60 項自動測試，同一個種子重跑結果逐位元相同，GitHub Actions 也會在乾淨的環境照 README 從零重跑一次。";

  // ===== 13 AI =====
  s = newSlide("CONTENT", "AI 協作");
  s.addText("和 AI 協作：AI 寫程式，我做決定", { placeholder: "title" });
  const lw = (W - 2 * M - 0.4) / 2, r13x = M + lw + 0.4;
  card(s, M, 1.6, lw, 3.6, S.navy);
  T(s, "Claude（claude.ai 專案＋Claude Code）", { x: M + 0.35, y: 1.8, w: lw - 0.7, h: 0.4, fontSize: 16, bold: true, color: S.white });
  const flow = ["Define", "Plan", "Review", "Code", "Test", "Reflect"];
  const chipW = (lw - 0.7 - 5 * 0.1) / 6;
  flow.forEach((st, i) => {
    const x = M + 0.35 + i * (chipW + 0.1);
    card(s, x, 2.35, chipW, 0.45, S.orange, { rectRadius: 0.08 });
    T(s, st, { x, y: 2.35, w: chipW, h: 0.45, fontSize: 11, bold: true, color: S.white, align: "center", valign: "middle" });
  });
  T(s, [
    { text: "拒絕 AI「到現場記錄比分」的建議，改用公開＋模擬資料", options: { bullet: true, breakLine: true } },
    { text: "NCAA 網站條款禁止抓取，改用 CC0 的德甲資料", options: { bullet: true, breakLine: true } },
    { text: "先鎖門檻再看結果；把誤放定為型一錯誤", options: { bullet: true } },
  ], { x: M + 0.35, y: 3.0, w: lw - 0.7, h: 2.1, fontSize: 14, color: S.white, paraSpaceAfter: 6 });
  card(s, r13x, 1.6, lw, 3.6, S.light);
  T(s, "靠已知真值抓到的真實錯誤", { x: r13x + 0.35, y: 1.8, w: lw - 0.7, h: 0.4, fontSize: 16, bold: true, color: S.navy });
  T(s, [
    { text: "分隊 skill 報告寫 8 人，名單其實 9 列（重複 ID 被默默跳過）", options: { bullet: true, breakLine: true } },
    { text: "序位模型切點索引差一", options: { bullet: true, breakLine: true } },
    { text: "自由球員實力不影響比分，修正模擬引擎後相關從 0.06 升到約 0.5", options: { bullet: true, breakLine: true } },
    { text: "AI skill balance-teams 跑 5 次，含 2 個邊界案例", options: { bullet: true } },
  ], { x: r13x + 0.35, y: 2.35, w: lw - 0.7, h: 2.75, fontSize: 14, paraSpaceAfter: 6 });
  todo(s, "【待 Iris 填：Reflect】用自己的話寫一兩句：最有把握不靠 AI 也能解釋的一步，或你怎麼驗證 AI 的一個產出、下次會怎麼做。", { x: M, y: 5.4, w: W - 2 * M, h: 1.25, fontSize: 15, bold: true });
  N[13] = "這個專題我和 Claude 協作，照 Define 到 Reflect 的流程走。程式和初稿多半是 AI 寫的，但題目、門檻和資料來源是我決定的，例如我拒絕了到現場記錄比分的建議。測試時靠已知真值抓到幾個真的錯誤，像分隊報告的人數和名單列數對不上。【待 Iris 填：Reflect，用自己的話說一兩句】";

  // ===== 14 Conclusion =====
  s = newSlide("CLOSING_DARK", "結論");
  s.addText("結論與下一步", { placeholder: "title" });
  const cols = [
    ["答案", [["分級：評分明顯勝過自報（+0.19），七種做法中排第一", I.check], ["分隊：方向對，但區間下限 0.18 未達 0.2；主問題依規則不成立", I.tri]]],
    ["限制", [["全部是模擬，自報偏誤大小是假設", null], ["分差只是「好不好玩」的代理", null], ["真實比賽比模型預期更接近", null]]],
    ["下一步", [["到 2–3 家球館收真實比分", null], ["在實際尺度重新校準報名門檻", null], ["加入實力隨時間變化、球友滿意度", null]]],
  ];
  const ccw = (W - 2 * M - 2 * 0.35) / 3;
  cols.forEach(([h, items], i) => {
    const x = M + i * (ccw + 0.35), y = 1.6, dark = i !== 0;
    card(s, x, y, ccw, 4.5, dark ? S.navy2 : S.white);
    T(s, h, { x: x + 0.35, y: y + 0.3, w: ccw - 0.7, h: 0.45, fontSize: 20, bold: true, color: dark ? S.gold : S.orange });
    items.forEach(([t, ic], k) => {
      const yy = y + 1.0 + k * (i === 0 ? 1.65 : 1.05);
      if (ic) {
        s.addImage({ data: ic, x: x + 0.35, y: yy + 0.04, w: 0.36, h: 0.36, objectName: "cic" + i + k, altText: "判定圖示" });
        T(s, t, { x: x + 0.85, y: yy, w: ccw - 1.2, h: 1.5, fontSize: 15 });
      } else {
        T(s, [{ text: t, options: { bullet: true } }], { x: x + 0.35, y: yy, w: ccw - 0.7, h: 0.9, fontSize: 15, color: S.white });
      }
    });
  });
  T(s, "成果網站：damaria0971731211-sudo.github.io/StatSoft_FinalReport_Volleyball｜球員資料皆為模擬｜AI 使用紀錄見 repo 的 ai-log/", { x: M, y: 6.35, w: W - 2 * M, h: 0.4, fontSize: 12, color: S.ice });
  N[14] = "總結一下。在判斷誰比較強這件事上，評分明顯勝過自報，在七種做法裡也排第一。但主問題依事先的規則不成立，差在幅度和精度，方向是對的。下一步是到兩三家球館收真實比分，在實際的尺度上重新校準報名門檻，也把球友的滿意度納入評估。謝謝大家。";

  // notes → slides & json
  pres.slides.forEach((sl, i) => { if (N[i + 1]) sl.addNotes(N[i + 1]); });
  require("fs").writeFileSync(path.join(path.dirname(OUT), "notes.json"), JSON.stringify(N, null, 1));
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch(e => { console.error(e); process.exit(1); });
