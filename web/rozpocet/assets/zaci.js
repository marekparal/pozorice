/* Žáci ZŠ Pozořice a narozené děti ve spádových obcích. Data: data/zaci.json (tools/build_zaci.py).
   Samostatný soubor vedle rozpocet.js; sdílí jen tooltip #tip a CSS. */
(() => {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const nf0 = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const $ = id => document.getElementById(id);
  if (!$('ch-zaci')) return;

  function h(tag, attrs, parent, text) {
    const n = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function s(tag, attrs, parent, text) {
    const n = document.createElementNS(SVG, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }

  /* tooltip: stejný prvek #tip jako rozpocet.js */
  const tip = $('tip');
  function moveTip(ev) {
    let x, y;
    if (ev.clientX != null && ev.type !== 'focus') { x = ev.clientX; y = ev.clientY; }
    else { const b = ev.target.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top; }
    const w = tip.offsetWidth, hh = tip.offsetHeight;
    let left = x + 14, top = y - hh - 12;
    if (left + w > innerWidth - 8) left = x - w - 14;
    if (top < 8) top = y + 16;
    tip.style.left = Math.max(8, left) + 'px';
    tip.style.top = top + 'px';
  }
  function showTip(ev, title, rows) {
    tip.replaceChildren();
    h('div', { class: 't' }, tip, title);
    for (const r of rows) {
      const row = h('div', { class: 'r' }, tip);
      const l = h('span', null, row);
      if (r.color) h('span', { class: 'k', style: `background:${r.color}` }, l);
      l.appendChild(document.createTextNode(r.label));
      h('b', null, row, r.value);
    }
    tip.classList.add('show');
    moveTip(ev);
  }
  const hideTip = () => tip.classList.remove('show');
  function hover(node, fn) {
    node.addEventListener('pointerenter', fn);
    node.addEventListener('pointermove', moveTip);
    node.addEventListener('pointerleave', hideTip);
    node.addEventListener('focus', fn);
    node.addEventListener('blur', hideTip);
  }

  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }
  function ticks(max, n = 5) {
    const step = niceMax(max / n), out = [];
    for (let t = 0; t <= max + 1e-9; t += step) out.push(+t.toFixed(6));
    if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
    return out;
  }
  function colPath(x, y, w, hgt, round) {
    if (hgt <= 0) return '';
    if (!round) return `M${x},${y + hgt}V${y}H${x + w}V${y + hgt}Z`;
    const r = Math.min(3, w / 2, hgt);
    return `M${x},${y + hgt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt}Z`;
  }
  const observed = new Map();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(es => {
    for (const e of es) { const f = observed.get(e.target); if (f && Math.abs((f.w || 0) - e.contentRect.width) > 2) { f.w = e.contentRect.width; f.draw(); } }
  }) : null;
  function responsive(node, draw) {
    observed.set(node, { draw, w: node.clientWidth });
    if (ro) ro.observe(node);
    draw();
  }

  /* skládané sloupce; cfg.split = index prvního odhadovaného sloupce, cfg.range = [lo, hi] na sloupec,
     cfg.step = hodnota schodovité čáry na sloupec (kapacita), cfg.refs = vodorovné průměry */
  function stacked(node, cfg) {
    responsive(node, () => {
      node.replaceChildren();
      const W = Math.max(300, node.clientWidth), H = cfg.height || 300;
      const m = { l: 40, r: 10, t: 24, b: 30 };
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H }, node);
      const n = cfg.categories.length;
      const tot = i => cfg.series.reduce((a, se) => a + (se.values[i] || 0), 0);
      let hi = 0;
      for (let i = 0; i < n; i++) hi = Math.max(hi, tot(i), cfg.range && cfg.range[i] ? cfg.range[i][1] : 0, cfg.step && cfg.step[i] ? cfg.step[i] : 0);
      const tk = ticks(hi, 5), top = tk[tk.length - 1];
      const y = v => m.t + (H - m.t - m.b) * (1 - v / top);
      for (const t of tk) {
        s('line', { class: t === 0 ? 'base' : 'grid', x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, svg);
        s('text', { x: m.l - 6, y: y(t) + 4, 'text-anchor': 'end' }, svg, nf0.format(t));
      }
      const band = (W - m.l - m.r) / n, bw = Math.max(3, Math.min(26, band * 0.7));
      const cx = i => m.l + i * band + band / 2;
      if (cfg.split != null && cfg.split < n) {
        const xs = m.l + cfg.split * band;
        s('rect', { x: xs, y: m.t - 18, width: W - m.r - xs, height: H - m.t - m.b + 18, fill: cssVar('--hover') }, svg);
        s('text', { class: 'name', x: xs + 6, y: m.t - 6 }, svg, cfg.splitLabel || 'odhad');
      }
      const every = Math.ceil(n / Math.max(2, Math.floor((W - m.l - m.r) / (cfg.labelW || 44))));
      for (let i = 0; i < n; i++) {
        const future = cfg.split != null && i >= cfg.split;
        let acc = 0;
        cfg.series.forEach((se, si) => {
          const v = se.values[i] || 0;
          s('path', { d: colPath(cx(i) - bw / 2, y(acc + v), bw, y(acc) - y(acc + v), si === cfg.series.length - 1), fill: se.color, opacity: future ? 0.5 : 1, 'pointer-events': 'none' }, svg);
          acc += v;
        });
        if (cfg.range && cfg.range[i]) {
          const [lo, hi2] = cfg.range[i], ink = cssVar('--ink');
          s('line', { x1: cx(i), x2: cx(i), y1: y(lo), y2: y(hi2), stroke: ink, 'stroke-width': 1.2 }, svg);
          for (const v of [lo, hi2]) s('line', { x1: cx(i) - 4, x2: cx(i) + 4, y1: y(v), y2: y(v), stroke: ink, 'stroke-width': 1.2 }, svg);
        }
        if (i % every === 0 || i === n - 1) s('text', { x: cx(i), y: H - m.b + 18, 'text-anchor': 'middle' }, svg, cfg.catLabel ? cfg.catLabel(i) : cfg.categories[i]);
      }
      if (cfg.step) {
        let d = '';
        cfg.step.forEach((v, i) => { const x0 = m.l + i * band, x1 = x0 + band; d += `${i ? 'L' : 'M'}${x0},${y(v)}L${x1},${y(v)}`; });
        s('path', { d, fill: 'none', stroke: cfg.stepColor, 'stroke-width': 2, 'stroke-dasharray': '6 4' }, svg);
        const last = cfg.step.length - 1;
        s('text', { class: 'val', x: W - m.r - 2, y: y(cfg.step[last]) - 6, 'text-anchor': 'end', style: `fill:${cfg.stepColor}` }, svg, cfg.stepLabel(cfg.step[last]));
      }
      for (const r of cfg.refs || []) {
        const x0 = m.l + r.from * band + 2, x1 = m.l + (r.to + 1) * band - 2;
        s('line', { x1: x0, x2: x1, y1: y(r.value), y2: y(r.value), stroke: cssVar('--ink'), 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, svg);
        s('text', { class: 'val', x: (x0 + x1) / 2, y: y(r.value) - 6, 'text-anchor': 'middle' }, svg, r.label);
      }
      for (let i = 0; i < n; i++) {
        const hit = s('rect', { class: 'hit', x: m.l + i * band, y: m.t, width: band, height: H - m.t - m.b, tabindex: 0, 'aria-label': cfg.categories[i] }, svg);
        hover(hit, ev => showTip(ev, cfg.tipTitle(i), cfg.tipRows(i)));
      }
    });
  }

  function legend(ul, items) {
    ul.replaceChildren();
    for (const it of items) {
      const li = h('li', null, ul);
      const cls = 'key' + (it.line ? ' line' : '') + (it.tick ? ' tick' : '');
      h('span', { class: cls, style: it.tick ? null : `background:${it.color}${it.faded ? ';opacity:.5' : ''}`, 'aria-hidden': 'true' }, li);
      li.appendChild(document.createTextNode(it.label));
    }
  }

  fetch('data/zaci.json?v=1').then(r => r.json()).then(Z => {
    const C = [cssVar('--s1'), cssVar('--s2'), cssVar('--s3'), cssVar('--s4'), cssVar('--s5')];
    const kod = Z.obce.map(o => o.kod);
    const yrs = Z.roky;
    const sum = i => kod.reduce((a, k) => a + (Z.narozeni[k][i] || 0), 0);
    const idx = y => yrs.indexOf(y);
    const avg = (a, b) => { let t = 0; for (let y = a; y <= b; y++) t += sum(idx(y)); return t / (b - a + 1); };

    /* 1) narození v pěti obcích */
    stacked($('ch-narozeni'), {
      categories: yrs.map(String), height: 280, labelW: 40,
      catLabel: i => String(yrs[i]),
      series: Z.obce.map((o, i) => ({ name: o.nazev, color: C[i], values: Z.narozeni[o.kod] })),
      refs: [
        { from: idx(2014), to: idx(2019), value: avg(2014, 2019), label: `průměr ${nf0.format(avg(2014, 2019))}` },
        { from: idx(2023), to: idx(2025), value: avg(2023, 2025), label: `${nf0.format(avg(2023, 2025))}` },
      ],
      tipTitle: i => `Narození v roce ${yrs[i]}`,
      tipRows: i => Z.obce.map((o, k) => ({ color: C[k], label: `${o.nazev} (${o.skola})`, value: nf0.format(Z.narozeni[o.kod][i]) }))
        .concat([{ label: 'Celkem', value: nf0.format(sum(i)) }, { label: 'Do 1. třídy v roce', value: `${yrs[i] + 6}/${String(yrs[i] + 7).slice(2)}` }]),
    });
    legend($('lg-narozeni'), Z.obce.map((o, i) => ({ color: C[i], label: `${o.nazev} – ${o.skola}` })));

    /* 2) žáci: skutečnost a odhad */
    const rows = Z.zaci.map(r => ({ rok: r.rok, st1: r.st1, st2: r.st2, kap: r.kapacita, r }))
      .concat(Z.vyhled.map(v => ({ rok: v.rok, st1: v.stredni.st1, st2: v.stredni.st2, kap: Z.zaci[Z.zaci.length - 1].kapacita, v })));
    const split = Z.zaci.length;
    const c1 = cssVar('--o1'), c2 = cssVar('--o3'), cap = cssVar('--s2');
    const shortYr = rok => rok.slice(2);
    stacked($('ch-zaci'), {
      categories: rows.map(r => r.rok), height: 320, labelW: 46, catLabel: i => shortYr(rows[i].rok),
      series: [{ name: '1. stupeň', color: c1, values: rows.map(r => r.st1) }, { name: '2. stupeň', color: c2, values: rows.map(r => r.st2) }],
      split, splitLabel: 'odhad →',
      range: rows.map(r => r.v ? [r.v.nizka.celkem, r.v.vysoka.celkem] : null),
      step: rows.map(r => r.kap), stepColor: cap, stepLabel: v => `kapacita ${nf0.format(v)}`,
      tipTitle: i => rows[i].v ? `Školní rok ${rows[i].rok} – odhad` : `Školní rok ${rows[i].rok}`,
      tipRows: i => {
        const r = rows[i];
        if (r.v) {
          const out = [
            { color: c1, label: '1. stupeň (střed)', value: nf0.format(r.st1) },
            { color: c2, label: '2. stupeň (střed)', value: nf0.format(r.st2) },
            { label: 'Celkem (střed)', value: nf0.format(r.st1 + r.st2) },
            { label: 'Rozpětí', value: `${nf0.format(r.v.nizka.celkem)}–${nf0.format(r.v.vysoka.celkem)}` },
          ];
          if (r.v.predpoklad1 || r.v.predpoklad2) out.push({ label: 'Děti ještě nenarozené', value: 'předpoklad' });
          return out;
        }
        const out = [
          { color: c1, label: '1. stupeň', value: nf0.format(r.st1) },
          { color: c2, label: '2. stupeň', value: nf0.format(r.st2) },
          { label: 'Celkem', value: nf0.format(r.st1 + r.st2) },
          { color: cap, label: 'Kapacita', value: nf0.format(r.kap) },
          { label: 'Nastoupilo do 1. třídy', value: nf0.format(r.r.prvnaci) },
        ];
        if (r.r.tridy) out.push({ label: 'Tříd', value: nf0.format(r.r.tridy) });
        return out;
      },
    });
    legend($('lg-zaci'), [
      { color: c1, label: '1. stupeň (1.–5. třída)' }, { color: c2, label: '2. stupeň (6.–9. třída)' },
      { color: cap, label: 'kapacita školy', line: true },
      { color: c2, faded: true, label: 'odhad, střední varianta' }, { tick: true, label: 'rozpětí odhadu' },
    ]);

    /* tabulka */
    const t = $('tb-zaci');
    t.replaceChildren();
    const tab = h('table', null, t);
    const hr = h('tr', null, h('thead', null, tab));
    ['Školní rok', '1. stupeň', '2. stupeň', 'Celkem', 'Kapacita', 'Do 1. třídy', 'Tříd'].forEach((c, i) => h('th', { scope: 'col', class: i ? 'n' : null }, hr, c));
    const tb = h('tbody', null, tab);
    for (const r of rows) {
      const tr = h('tr', null, tb);
      const cells = r.v
        ? [`${r.rok} odhad`, nf0.format(r.st1), nf0.format(r.st2), `${nf0.format(r.st1 + r.st2)} (${nf0.format(r.v.nizka.celkem)}–${nf0.format(r.v.vysoka.celkem)})`, '', '', '']
        : [r.rok, nf0.format(r.st1), nf0.format(r.st2), nf0.format(r.st1 + r.st2), nf0.format(r.kap), nf0.format(r.r.prvnaci), r.r.tridy ? nf0.format(r.r.tridy) : '–'];
      cells.forEach((c, i) => h('td', { class: i ? 'n' : null }, tr, c));
    }
  }).catch(err => {
    console.error(err);
    const n = $('ch-zaci');
    if (n) n.textContent = 'Data o žácích se nepodařilo načíst.';
  });
})();
