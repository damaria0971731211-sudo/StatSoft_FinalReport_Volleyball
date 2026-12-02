/* 分頁切換、圖表與球員查詢 */
(function () {
  'use strict';

  /* ---------- 分頁 ---------- */
  var panels = Array.prototype.slice.call(document.querySelectorAll('.panel'));
  var tabLinks = Array.prototype.slice.call(document.querySelectorAll('.tabs a'));
  var ids = panels.map(function (p) { return p.id.replace(/^p-/, ''); });

  function show(id, scroll) {
    var target = null;
    if (ids.indexOf(id) < 0) {
      var t = id && document.getElementById(id);
      var host = t && t.closest ? t.closest('.panel') : null;
      if (host) { target = t; id = host.id.replace(/^p-/, ''); } else id = 'summary';
    }
    panels.forEach(function (p) { p.classList.toggle('active', p.id === 'p-' + id); });
    tabLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) {
        a.setAttribute('aria-current', 'page');
        var ul = a.closest('ul'), li = a.parentNode;
        if (ul && (li.offsetLeft < ul.scrollLeft || li.offsetLeft + li.offsetWidth > ul.scrollLeft + ul.clientWidth)) ul.scrollLeft = li.offsetLeft - 16;
      } else a.removeAttribute('aria-current');
    });
    if (target) {
      var d = target.closest('details'); if (d) d.open = true;
      setTimeout(function () { target.scrollIntoView({ block: 'start' }); }, 0);
    } else if (scroll) window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });
  show(location.hash.slice(1) || 'summary', true);
  window.addEventListener('load', function () { if (!location.hash || ids.indexOf(location.hash.slice(1)) >= 0) window.scrollTo(0, 0); });

  /* ---------- 工具 ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    var t = el('text', Object.assign({ x: x, y: y }, attrs || {}), parent);
    t.textContent = s;
    return t;
  }
  var tip = document.getElementById('tooltip');
  function bindTip(node, html) {
    function move(ev) {
      var x = ev.clientX, y = ev.clientY;
      tip.innerHTML = html;
      tip.classList.add('show');
      var w = tip.offsetWidth, h = tip.offsetHeight;
      var left = Math.min(x + 14, window.innerWidth - w - 8);
      var top = y - h - 12 < 8 ? y + 16 : y - h - 12;
      tip.style.left = left + 'px';
      tip.style.top = top + 'px';
    }
    node.addEventListener('mousemove', move);
    node.addEventListener('mouseenter', move);
    node.addEventListener('mouseleave', function () { tip.classList.remove('show'); });
  }
  function pct(v, d) { return (v * 100).toFixed(d == null ? 1 : d) + '%'; }
  function niceTicks(lo, hi, n) {
    var step = Math.pow(10, Math.floor(Math.log10((hi - lo) / n)));
    var err = (hi - lo) / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var out = [];
    for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }

  /* 點＋區間圖（水平） */
  function dotWhisker(container, opts) {
    var rows = opts.rows, W = opts.W || 360, rowH = opts.rowH || 34, top = opts.top || (opts.title ? 40 : ((opts.refs || []).some(function (r) { return r.label; }) ? 26 : 12)), bottom = 28, left = opts.left || 92, right = 16;
    var H = top + rows.length * rowH + bottom;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': opts.title });
    container.appendChild(svg);
    txt(svg, 0, 16, opts.title, { class: 't-strong', 'font-size': 14 });
    if (opts.subtitle) txt(svg, 0, 32, opts.subtitle, { 'font-size': 11 });
    var x0 = opts.min, x1 = opts.max;
    var sx = function (v) { return left + (v - x0) / (x1 - x0) * (W - left - right); };
    niceTicks(x0, x1, 4).forEach(function (t) {
      el('line', { x1: sx(t), x2: sx(t), y1: top - 4, y2: H - bottom, class: 'gridline' }, svg);
      txt(svg, sx(t), H - bottom + 16, opts.fmt(t), { 'text-anchor': 'middle', 'font-size': 11 });
    });
    if (opts.pass) el('rect', { x: sx(opts.pass[0]), y: top - 4, width: sx(opts.pass[1]) - sx(opts.pass[0]), height: H - bottom - top + 4, class: 'gate-pass' }, svg);
    (opts.refs || []).forEach(function (r) {
      el('line', { x1: sx(r.v), x2: sx(r.v), y1: top - 4, y2: H - bottom, class: r.cls || 'thresh' }, svg);
      if (r.label) txt(svg, sx(r.v) + (r.dx || 4), top - 8, r.label, { 'font-size': 11, 'text-anchor': r.anchor || 'start' });
    });
    rows.forEach(function (r, i) {
      var y = top + i * rowH + rowH / 2;
      txt(svg, left - 10, y + 4, r.label, { 'text-anchor': 'end' });
      el('line', { x1: sx(r.lo), x2: sx(r.hi), y1: y, y2: y, stroke: r.color, class: 'whisker' }, svg);
      el('circle', { cx: sx(r.mean), cy: y, r: 6, fill: r.color, stroke: 'var(--surface)', 'stroke-width': 2 }, svg);
      if (opts.direct) txt(svg, sx(r.hi) + 6, y + 4, (opts.fmtDirect || opts.fmt)(r.mean), { 'font-size': 11 });
      var hit = el('rect', { x: left, y: y - rowH / 2, width: W - left - right, height: rowH, class: 'hit' }, svg);
      bindTip(hit, '<div>' + r.label + '</div><b>' + opts.fmtTip(r.mean) + '</b><div class="small">95% 區間 ' + opts.fmtTip(r.lo) + '～' + opts.fmtTip(r.hi) + '</div>' + (r.extra || ''));
    });
  }

  /* ---------- 圖 1：三種分隊方法 ---------- */
  var M = [
    { key: '隨機', color: 'var(--series-1)' },
    { key: '自報程度蛇形', color: 'var(--series-2)' },
    { key: '評分最佳化', color: 'var(--series-3)' }
  ];
  var S = {
    close: { '隨機': [0.3355, 0.3236, 0.3471], '自報程度蛇形': [0.3813, 0.3690, 0.3940], '評分最佳化': [0.4108, 0.3990, 0.4230] },
    blow:  { '隨機': [0.1269, 0.1175, 0.1360], '自報程度蛇形': [0.0862, 0.0790, 0.0930], '評分最佳化': [0.0720, 0.0650, 0.0790] },
    margin:{ '隨機': [5.526, 5.433, 5.614], '自報程度蛇形': [5.047, 4.968, 5.124], '評分最佳化': [4.831, 4.755, 4.907] }
  };
  var cm = document.getElementById('chart-methods');
  if (cm) {
    [
      { k: 'close', title: '接近比賽比例', sub: '分差 ≤ 3，越高越好', min: 0.30, max: 0.45, fmt: function (v) { return pct(v, 0); }, fmtTip: function (v) { return pct(v); } },
      { k: 'blow', title: '懸殊比賽比例', sub: '分差 ≥ 10，越低越好', min: 0.05, max: 0.15, fmt: function (v) { return pct(v, 0); }, fmtTip: function (v) { return pct(v); } },
      { k: 'margin', title: '平均分差', sub: '每局兩隊得分差，越低越好', min: 4.5, max: 6, fmt: function (v) { return v.toFixed(1); }, fmtTip: function (v) { return v.toFixed(2) + ' 分'; } }
    ].forEach(function (c) {
      var d = document.createElement('div'); d.className = 'chart'; cm.appendChild(d);
      dotWhisker(d, {
        title: c.title, subtitle: c.sub, min: c.min, max: c.max, fmt: c.fmt, fmtTip: c.fmtTip, direct: true, W: 290, left: 84,
        rows: M.map(function (m) { var v = S[c.k][m.key]; return { label: m.key, mean: v[0], lo: v[1], hi: v[2], color: m.color }; })
      });
    });
  }

  /* ---------- 球員分析 ---------- */
  var D = window.SITE_DATA;
  if (!D) return;
  var players = D.players.slice().sort(function (a, b) { return b.theta - a.theta; });
  var rank = {}; players.forEach(function (p, i) { rank[p.id] = i + 1; });
  var byId = {}; players.forEach(function (p) { byId[p.id] = p; });
  var fmtN = function (n) { return n.toLocaleString('zh-TW'); };
  var setText = function (id, v) { var e = document.getElementById(id); if (e) e.textContent = v; };
  setText('n-pairs', fmtN(D.nPairs));
  setText('n-pairs5', fmtN(D.nPairsGe5));

  // 位置圖與表
  var pos = D.positions.filter(function (p) { return p.att > 0; });
  var cp = document.getElementById('chart-position');
  if (cp) {
    dotWhisker(cp, {
      title: '各位置攻擊得分率', subtitle: '點：得分率；線：95% 區間', min: 0.24, max: 0.36, left: 56, direct: true,
      fmt: function (v) { return pct(v, 0); }, fmtTip: function (v) { return pct(v); },
      rows: pos.map(function (p) { return { label: p.pos, mean: p.rate, lo: p.ci[0], hi: p.ci[1], color: 'var(--series-1)', extra: '<div class="small">' + fmtN(p.kill) + ' / ' + fmtN(p.att) + ' 次</div>' }; })
    });
  }
  var pt = document.querySelector('#position-table tbody');
  if (pt) D.positions.forEach(function (p) {
    var tr = document.createElement('tr');
    tr.innerHTML = '<td>' + p.pos + '</td><td class="num">' + p.n + '</td><td class="num">' + fmtN(p.att) + '</td><td class="num">' + (p.rate == null ? '—' : pct(p.rate)) + '</td><td class="num">' + (p.eff == null ? '—' : pct(p.eff)) + '</td>';
    pt.appendChild(tr);
  });
  var tp = document.querySelector('#toppairs-table tbody');
  if (tp) D.topPairs.forEach(function (p) {
    var tr = document.createElement('tr');
    tr.innerHTML = '<td>' + p.a + ' ＋ ' + p.b + '</td><td class="num">' + p.n + '</td>';
    tp.appendChild(tr);
  });

  // 森林圖（全部球員）
  var forest = document.getElementById('chart-forest');
  var forestMarks = {};
  if (forest) {
    var W = 360, H = 260, L = 34, R = 10, T = 10, B = 26;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '80 位球員估計實力與 95% 區間' });
    forest.appendChild(svg);
    var lo = Math.min.apply(null, players.map(function (p) { return p.lo; }));
    var hi = Math.max.apply(null, players.map(function (p) { return p.hi; }));
    lo = Math.floor(lo * 2) / 2; hi = Math.ceil(hi * 2) / 2;
    var sy = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
    var sx = function (i) { return L + (i + 0.5) / players.length * (W - L - R); };
    niceTicks(lo, hi, 4).forEach(function (t) {
      el('line', { x1: L, x2: W - R, y1: sy(t), y2: sy(t), class: 'gridline' }, svg);
      txt(svg, L - 6, sy(t) + 4, t.toFixed(1), { 'text-anchor': 'end', 'font-size': 10 });
    });
    txt(svg, L, H - 8, '← 實力較高', { 'font-size': 10 });
    txt(svg, W - R, H - 8, '實力較低 →', { 'font-size': 10, 'text-anchor': 'end' });
    var bw = (W - L - R) / players.length;
    players.forEach(function (p, i) {
      var g = el('g', {}, svg);
      var line = el('line', { x1: sx(i), x2: sx(i), y1: sy(p.hi), y2: sy(p.lo), stroke: 'var(--muted-mark)', 'stroke-width': 1.5 }, g);
      var dot = el('circle', { cx: sx(i), cy: sy(p.theta), r: 2.6, fill: 'var(--series-1)' }, g);
      var hit = el('rect', { x: sx(i) - bw / 2, y: T, width: bw, height: H - T - B, class: 'hit' }, g);
      hit.style.cursor = 'pointer';
      hit.addEventListener('click', function () { select(p.id); });
      bindTip(hit, '<div>' + p.id + '（第 ' + (i + 1) + ' 名）</div><b>' + p.theta.toFixed(2) + '</b><div class="small">95% 區間 ' + p.lo.toFixed(2) + '～' + p.hi.toFixed(2) + '</div>');
      forestMarks[p.id] = { line: line, dot: dot, g: g };
    });
  }

  var sel = document.getElementById('player-select');
  function select(id) {
    var p = byId[id]; if (!p) return;
    if (sel.value !== id) sel.value = id;
    setText('player-sub', '自評程度 ' + p.level + ' · 位置 ' + p.pos);
    var rate = p.att ? pct(p.kill / p.att) : '—';
    var eff = p.att ? pct((p.kill - p.err - p.blk) / p.att) : '—';
    var stats = [
      ['實力排名', rank[p.id] + ' / ' + players.length],
      ['實力估計', p.theta.toFixed(2)],
      ['95% 區間', p.lo.toFixed(2) + '～' + p.hi.toFixed(2)],
      ['上場局數', p.games + ' 局'],
      ['勝率', p.games ? pct(p.wins / p.games, 0) : '—'],
      ['攻擊得分率', rate],
      ['攻擊效率', eff]
    ];
    document.getElementById('player-stats').innerHTML = stats.map(function (s) {
      return '<div class="stat"><div class="k">' + s[0] + '</div><div class="v">' + s[1] + '</div></div>';
    }).join('');
    var tb = document.querySelector('#partner-table tbody');
    tb.innerHTML = p.partners.map(function (q) {
      var g = q.g == null ? '—' : (q.g >= 0 ? '+' : '') + q.g.toFixed(2) + '（' + q.lo.toFixed(2) + '～' + q.hi.toFixed(2) + '）';
      return '<tr><td><a href="#players" data-pid="' + q.id + '">' + q.id + '</a></td><td class="num">' + q.n + '</td><td>' + g + '</td></tr>';
    }).join('');
    Array.prototype.forEach.call(tb.querySelectorAll('a[data-pid]'), function (a) {
      a.addEventListener('click', function (ev) { ev.preventDefault(); select(a.getAttribute('data-pid')); });
    });
    for (var k in forestMarks) {
      var m = forestMarks[k], on = k === id;
      m.line.setAttribute('stroke', on ? 'var(--accent)' : 'var(--muted-mark)');
      m.line.setAttribute('stroke-width', on ? 3 : 1.5);
      m.dot.setAttribute('fill', on ? 'var(--accent)' : 'var(--series-1)');
      m.dot.setAttribute('r', on ? 4.5 : 2.6);
      if (on) m.g.parentNode.appendChild(m.g);
    }
  }
  if (sel) {
    D.players.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }).forEach(function (p) {
      var o = document.createElement('option'); o.value = p.id; o.textContent = p.id + '（程度 ' + p.level + '，' + p.pos + '）'; sel.appendChild(o);
    });
    sel.addEventListener('change', function () { select(sel.value); });
    select(players[0].id);
  }

  /* ================= 12/02 新增：結果數字與圖 ================= */
  var R = window.RESULTS || null;
  if (R && R.t) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-r]'), function (e) {
      var v = R.t[e.getAttribute('data-r')]; if (v != null) e.textContent = v;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-r-html]'), function (e) {
      var v = R.t[e.getAttribute('data-r-html')]; if (v != null) e.innerHTML = v;
    });
  }
  function f2(v) { return (v >= 0 ? '＋' : '−') + Math.abs(v).toFixed(2); }

  /* 首頁：兩項門檻 */
  var cg = document.getElementById('chart-gate');
  if (cg && R && R.gate) {
    var g1 = R.gate.sp, g2 = R.gate.margin;
    dotWhisker(cg, { title: '① 分級準確度：Spearman 差（評分 − 自報）', min: -0.02, max: 0.25, W: 420, left: 70, rowH: 40,
      fmt: function (v) { return v.toFixed(2); }, fmtTip: f2, pass: [0.05, 0.25],
      refs: [{ v: 0, cls: 'zero' }, { v: 0.05, label: '門檻 ＋0.05' }],
      rows: [{ label: '預試', mean: g1.mean, lo: g1.lo, hi: g1.hi, color: 'var(--accent)', extra: '<div class="small">' + g1.note + '</div>' }] });
    dotWhisker(cg, { title: '② 分隊均衡度：每局平均分差（評分 − 自報蛇形）', min: -0.45, max: 0.02, W: 420, left: 70, rowH: 40,
      fmt: function (v) { return v.toFixed(1); }, fmtTip: function (v) { return f2(v) + ' 分'; }, pass: [-0.45, -0.2],
      refs: [{ v: 0, cls: 'zero' }, { v: -0.2, label: '門檻 −0.2', anchor: 'end', dx: -4 }],
      rows: [{ label: '預試', mean: g2.mean, lo: g2.lo, hi: g2.hi, color: 'var(--accent)', extra: '<div class="small">' + g2.note + '</div>' }] });
  }

  /* 基準比較 */
  var cb = document.getElementById('chart-baseline');
  if (cb && R && R.baseline) {
    var colors = { ours: 'var(--accent)', base: 'var(--series-1)', self: 'var(--muted-mark)' };
    dotWhisker(cb, { title: '', min: 0.4, max: 0.9, W: 560, left: 170, rowH: 30,
      fmt: function (v) { return v.toFixed(1); }, fmtTip: function (v) { return v.toFixed(3); }, fmtDirect: function (v) { return v.toFixed(2); }, direct: true,
      rows: R.baseline.map(function (r) { return { label: r.label, mean: r.mean, lo: r.lo, hi: r.hi, color: colors[r.group],
        extra: '<div class="small">預測後 2 週的 log loss ' + r.log_loss.toFixed(3) + '</div>' }; }) });
  }
  var tb2 = document.querySelector('#table-bundes tbody');
  if (tb2 && R && R.bundes) tb2.innerHTML = R.bundes.map(function (r) {
    return '<tr><td>' + r.label + '</td><td class="num">' + r.log_loss.toFixed(3) + '</td><td class="num">' + r.brier.toFixed(3) + '</td><td class="num">' + pct(r.accuracy) + '</td></tr>';
  }).join('');

  /* 模型拆解 */
  var ca = document.getElementById('chart-ablation');
  if (ca && R && R.ablation) {
    dotWhisker(ca, { title: '', min: -0.5, max: 5, W: 560, left: 150, rowH: 34, direct: true, fmtDirect: function (v) { return v.toFixed(2); },
      fmt: function (v) { return v.toFixed(1); }, fmtTip: function (v) { return v.toFixed(2); },
      refs: [{ v: 0, cls: 'zero' }],
      rows: R.ablation.map(function (r) { return { label: r.label, mean: r.mean, lo: r.lo, hi: r.hi,
        color: r.ref ? 'var(--accent)' : 'var(--series-1)', extra: '<div class="small">' + r.note + '</div>' }; }) });
  }

  /* 校準圖 */
  var cc = document.getElementById('chart-calib');
  if (cc && R && R.calib) {
    var W = 420, H = 340, L = 48, Rm = 12, T = 12, B = 40;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '校準圖：預測機率與實際比例' });
    cc.appendChild(svg);
    var sx = function (v) { return L + v * (W - L - Rm); }, sy = function (v) { return T + (1 - v) * (H - T - B); };
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (t) {
      el('line', { x1: sx(t), x2: sx(t), y1: T, y2: H - B, class: 'gridline' }, svg);
      el('line', { x1: L, x2: W - Rm, y1: sy(t), y2: sy(t), class: 'gridline' }, svg);
      txt(svg, sx(t), H - B + 16, pct(t, 0), { 'text-anchor': 'middle', 'font-size': 11 });
      txt(svg, L - 6, sy(t) + 4, pct(t, 0), { 'text-anchor': 'end', 'font-size': 11 });
    });
    txt(svg, (L + W - Rm) / 2, H - 4, '模型預測 A 隊贏的機率', { 'text-anchor': 'middle', 'font-size': 12 });
    el('line', { x1: sx(0), y1: sy(0), x2: sx(1), y2: sy(1), class: 'thresh' }, svg);
    R.calib.forEach(function (r) {
      el('line', { x1: sx(r.pred), x2: sx(r.pred), y1: sy(r.lo), y2: sy(r.hi), stroke: 'var(--series-1)', class: 'whisker' }, svg);
      el('circle', { cx: sx(r.pred), cy: sy(r.obs), r: 6, fill: 'var(--series-1)', stroke: 'var(--surface)', 'stroke-width': 2 }, svg);
      var hit = el('circle', { cx: sx(r.pred), cy: sy(r.obs), r: 14, class: 'hit' }, svg);
      bindTip(hit, '預測平均 <b>' + pct(r.pred) + '</b><br>實際贏 <b>' + pct(r.obs) + '</b><div class="small">' + r.n.toLocaleString('zh-TW') + ' 局</div>');
    });
  }

  /* 定級場：誤差隨局數 */
  var cpl = document.getElementById('chart-placement');
  if (cpl && R && R.placement) {
    var P = R.placement, W2 = 440, H2 = 300, L2 = 46, R2 = 100, T2 = 14, B2 = 40;
    var svg2 = el('svg', { viewBox: '0 0 ' + W2 + ' ' + H2, role: 'img', 'aria-label': '新人評分誤差隨局數下降' });
    cpl.appendChild(svg2);
    var allv = []; P.series.forEach(function (s) { allv = allv.concat(s.rmse); });
    var ymax = Math.max.apply(null, allv) * 1.03, ymin = Math.min.apply(null, allv) * 0.9;
    var nmax = P.sets[P.sets.length - 1];
    var px = function (n) { return L2 + (n - 1) / (nmax - 1) * (W2 - L2 - R2); };
    var py = function (v) { return T2 + (ymax - v) / (ymax - ymin) * (H2 - T2 - B2); };
    niceTicks(ymin, ymax, 4).filter(function (t) { return t >= ymin; }).forEach(function (t) {
      el('line', { x1: L2, x2: W2 - R2, y1: py(t), y2: py(t), class: 'gridline' }, svg2);
      if (t >= ymin) txt(svg2, L2 - 6, py(t) + 4, t.toFixed(2), { 'text-anchor': 'end', 'font-size': 11 });
    });
    [1, 10, 20, 30, 40, 50, 60].filter(function (n) { return n <= nmax; }).forEach(function (n) {
      txt(svg2, px(n), H2 - B2 + 16, n, { 'text-anchor': 'middle', 'font-size': 11 });
    });
    txt(svg2, (L2 + W2 - R2) / 2, H2 - 4, '上場局數', { 'text-anchor': 'middle', 'font-size': 12 });
    var pal = ['var(--muted-mark)', 'var(--accent)', 'var(--series-1)'];
    var ends = P.series.map(function (s, k) { return { k: k, y: py(s.rmse[s.rmse.length - 1]) }; }).sort(function (a, b) { return a.y - b.y; });
    for (var e = 1; e < ends.length; e++) if (ends[e].y - ends[e - 1].y < 13) ends[e].y = ends[e - 1].y + 13;
    var labelY = {}; ends.forEach(function (o) { labelY[o.k] = o.y; });
    P.series.forEach(function (s, k) {
      var d = s.rmse.map(function (v, i) { return (i ? 'L' : 'M') + px(P.sets[i]).toFixed(1) + ' ' + py(v).toFixed(1); }).join(' ');
      el('path', { d: d, fill: 'none', stroke: pal[k], 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg2);
      var last = s.rmse.length - 1;
      txt(svg2, px(P.sets[last]) + 6, labelY[k] + 4, s.label, { 'font-size': 11 });
    });
    var guide = el('line', { y1: T2, y2: H2 - B2, class: 'gridline', 'stroke-width': 1, visibility: 'hidden' }, svg2);
    var hit2 = el('rect', { x: L2, y: T2, width: W2 - L2 - R2, height: H2 - T2 - B2, class: 'hit' }, svg2);
    hit2.addEventListener('mousemove', function (ev) {
      var r = svg2.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W2;
      var i = Math.max(0, Math.min(P.sets.length - 1, Math.round((x - L2) / (W2 - L2 - R2) * (nmax - 1))));
      guide.setAttribute('x1', px(P.sets[i])); guide.setAttribute('x2', px(P.sets[i])); guide.setAttribute('visibility', 'visible');
      tip.innerHTML = '第 ' + P.sets[i] + ' 局<br>' + P.series.map(function (s) { return s.label + '：<b>' + s.rmse[i].toFixed(3) + '</b>'; }).join('<br>');
      tip.classList.add('show');
      tip.style.left = Math.min(ev.clientX + 14, window.innerWidth - tip.offsetWidth - 8) + 'px';
      tip.style.top = (ev.clientY - tip.offsetHeight - 12) + 'px';
    });
    hit2.addEventListener('mouseleave', function () { tip.classList.remove('show'); guide.setAttribute('visibility', 'hidden'); });
  }

  /* 後驗預測檢查表 */
  var tp2 = document.querySelector('#table-ppc tbody');
  if (tp2 && R && R.ppc) tp2.innerHTML = R.ppc.map(function (r) {
    return '<tr><td>' + r.stat + '</td><td class="num">' + r.bl_obs + '</td><td>' + r.bl_rep + '</td><td class="num">' + r.pl_obs + '</td><td>' + r.pl_rep + '</td></tr>';
  }).join('');

  /* 統計分析頁目錄：捲動時標示目前小節 */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) tocLinks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-80px 0px -70% 0px' });
    tocLinks.forEach(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) io.observe(t); });
  }
})();
