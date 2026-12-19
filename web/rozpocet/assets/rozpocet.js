/* Rozpočet Pozořic – grafy bez knihoven. Data: data/rozpocet.json (Monitor MF) a data/smlouvy.json (ručně). */
(() => {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const nf1 = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf0 = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
  const mil = v => nf1.format(v);                       // 12,3
  const kc = v => (v == null ? '–' : (Number.isInteger(v) ? nf0 : nf2).format(v) + ' Kč');
  const milKc = v => (v == null ? '–' : nf1.format(v / 1e6) + ' mil. Kč');
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const $ = id => document.getElementById(id);
  const DATE = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
  const date = iso => DATE.format(new Date(iso + 'T12:00:00'));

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

  /* ---------- tooltip ---------- */
  const tip = $('tip');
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
  const hideTip = () => tip.classList.remove('show');
  function hover(node, fn) {
    node.addEventListener('pointerenter', ev => fn(ev));
    node.addEventListener('pointermove', moveTip);
    node.addEventListener('pointerleave', hideTip);
    node.addEventListener('focus', ev => fn(ev));
    node.addEventListener('blur', hideTip);
  }

  /* ---------- helpers ---------- */
  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }
  function ticks(max, n = 5) {
    const step = niceMax(max / n);
    const out = [];
    for (let t = 0; t <= max + 1e-9; t += step) out.push(+t.toFixed(6));
    return out;
  }
  // sloupek s 4px zaoblením nahoře, rovný u základny
  function colPath(x, y, w, hgt) {
    if (hgt <= 0) return '';
    const r = Math.min(4, w / 2, hgt);
    return `M${x},${y + hgt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt}Z`;
  }
  const observed = new Map();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(es => {
    for (const e of es) { const f = observed.get(e.target); if (f && Math.abs((f.w || 0) - e.contentRect.width) > 2) { f.w = e.contentRect.width; f.draw(); } }
  }) : null;
  function responsive(node, draw) {
    const rec = { draw, w: node.clientWidth };
    observed.set(node, rec);
    if (ro) ro.observe(node);
    draw();
  }
  function table(container, head, rows, opts = {}) {
    container.replaceChildren();
    const t = h('table', null, container);
    const tr = h('tr', null, h('thead', null, t));
    head.forEach((c, i) => h('th', { class: opts.num && opts.num.includes(i) ? 'n' : null, scope: 'col' }, tr, c));
    const tb = h('tbody', null, t);
    for (const r of rows) {
      const row = h('tr', { class: r.cls || null }, tb);
      r.cells.forEach((c, i) => {
        const td = h('td', { class: opts.num && opts.num.includes(i) ? 'n' : null }, row);
        if (c instanceof Node) td.appendChild(c); else td.textContent = c;
      });
    }
    return t;
  }
  function link(text, url) { const a = h('a', { href: url }); a.textContent = text; return a; }
  // tabulka, ve které jde řádek s `sub` rozbalit; obsah detailu se vykreslí až při prvním otevření
  function drill(container, head, rows, opts = {}) {
    const t = table(container, head, [], opts);
    const tb = t.tBodies[0];
    for (const r of rows) {
      const tr = h('tr', { class: [r.cls, r.sub ? 'dr-row' : null].filter(Boolean).join(' ') || null, id: r.id || null }, tb);
      let btn = null;
      r.cells.forEach((c, i) => {
        const td = h('td', { class: opts.num && opts.num.includes(i) ? 'n' : null }, tr);
        const node = c instanceof Node ? c : document.createTextNode(c);
        if (i === 0 && r.sub) {
          btn = h('button', { type: 'button', class: 'dr-btn', 'aria-expanded': 'false' }, td);
          h('span', { class: 'hb-caret', 'aria-hidden': 'true' }, btn, '▸');
          btn.appendChild(node);
        } else td.appendChild(node);
      });
      if (!r.sub) continue;
      const sub = h('tr', { class: 'dr-sub', hidden: '' }, tb);
      const cell = h('td', { colspan: head.length }, sub);
      let built = false;
      const toggle = force => {
        const open = force ?? btn.getAttribute('aria-expanded') !== 'true';
        if (open && !built) { r.sub(cell); built = true; }
        btn.setAttribute('aria-expanded', String(open));
        sub.hidden = !open;
      };
      btn.addEventListener('click', () => toggle());
      tr.addEventListener('click', ev => { if (!ev.target.closest('a,button')) toggle(); });
      tr.toggleDetail = toggle;
    }
    return t;
  }

  /* ---------- sloupcový graf (seskupené sloupce) ---------- */
  function columns(node, cfg) {
    responsive(node, () => {
      node.replaceChildren();
      const W = Math.max(300, node.clientWidth), H = cfg.height || 300;
      const m = { l: 40, r: 8, t: 22, b: 30 };
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H }, node);
      const max = cfg.max || niceMax(Math.max(...cfg.series.flatMap(x => x.values)));
      const tk = ticks(max, 5);
      const y = v => m.t + (H - m.t - m.b) * (1 - v / tk[tk.length - 1]);
      for (const t of tk) {
        s('line', { class: t === 0 ? 'base' : 'grid', x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, svg);
        s('text', { x: m.l - 6, y: y(t) + 4, 'text-anchor': 'end' }, svg, nf0.format(t));
      }
      const band = (W - m.l - m.r) / cfg.categories.length;
      const n = cfg.series.length, gap = 2;
      const bw = Math.min(24, (band * 0.72 - gap * (n - 1)) / n);
      cfg.categories.forEach((cat, ci) => {
        const gx = m.l + ci * band + (band - (bw * n + gap * (n - 1))) / 2;
        const hit = s('rect', { class: cfg.onPick ? 'hit pick' : 'hit', x: m.l + ci * band, y: m.t, width: band, height: H - m.t - m.b, tabindex: 0, 'aria-label': cfg.pickLabel ? cfg.pickLabel(ci) : cat, role: cfg.onPick ? 'button' : null }, svg);
        if (cfg.onPick) {
          hit.addEventListener('click', () => cfg.onPick(ci));
          hit.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); cfg.onPick(ci); } });
        }
        cfg.series.forEach((se, si) => {
          const v = se.values[ci];
          const x = gx + si * (bw + gap);
          s('path', { d: colPath(x, y(v), bw, y(0) - y(v)), fill: se.color, opacity: cfg.faded && cfg.faded(ci) ? 0.55 : 1, 'pointer-events': 'none' }, svg);
          if (cfg.label && cfg.label(ci, si)) s('text', { class: 'val', x: x + bw / 2, y: y(v) - 5, 'text-anchor': 'middle' }, svg, mil(v));
        });
        s('text', { x: m.l + ci * band + band / 2, y: H - m.b + 18, 'text-anchor': 'middle' }, svg, cfg.catLabel ? cfg.catLabel(ci) : cat);
        hover(hit, ev => showTip(ev, cfg.tipTitle ? cfg.tipTitle(ci) : cat, cfg.tipRows(ci)));
      });
    });
  }

  /* ---------- spojnicový graf ---------- */
  function lines(node, cfg) {
    responsive(node, () => {
      node.replaceChildren();
      const W = Math.max(300, node.clientWidth), H = cfg.height || 300;
      const m = { l: 44, r: cfg.endLabels ? 118 : 14, t: 18, b: 30 };
      if (W < 480) m.r = 14;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H }, node);
      const xs = cfg.x;
      const lo = cfg.min ?? 0;
      const hiRaw = Math.max(...cfg.series.flatMap(x => x.values));
      const tk = cfg.ticks || ticks(hiRaw, 5);
      const hi = tk[tk.length - 1];
      const x = i => m.l + (W - m.l - m.r) * (cfg.xpos ? cfg.xpos(i) : i / (xs.length - 1));
      const y = v => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo));
      for (const t of tk) {
        s('line', { class: t === lo ? 'base' : 'grid', x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, svg);
        s('text', { x: m.l - 6, y: y(t) + 4, 'text-anchor': 'end' }, svg, cfg.tickFmt ? cfg.tickFmt(t) : nf0.format(t));
      }
      const every = Math.ceil(xs.length / Math.max(2, Math.floor((W - m.l - m.r) / 52)));
      xs.forEach((lab, i) => { if (cfg.xLabelAll || i % every === 0 || i === xs.length - 1) s('text', { x: x(i), y: H - m.b + 18, 'text-anchor': 'middle' }, svg, cfg.xLabel ? cfg.xLabel(i) : lab); });
      const cross = s('line', { x1: 0, x2: 0, y1: m.t, y2: H - m.b, stroke: cssVar('--axis'), 'stroke-width': 1, opacity: 0 }, svg);
      for (const se of cfg.series) {
        const d = se.values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('');
        s('path', { d, fill: 'none', stroke: se.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
        se.values.forEach((v, i) => {
          if (se.dots || i === se.values.length - 1) s('circle', { cx: x(i), cy: y(v), r: 4, fill: se.color, stroke: cssVar('--card'), 'stroke-width': 2 }, svg);
        });
        if (cfg.endLabels && W >= 480) {
          const last = se.values.length - 1;
          s('text', { class: 'val', x: x(last) + 10, y: y(se.values[last]) + 4 + (se.dy || 0) }, svg, `${se.name} ${mil(se.values[last])}`);
        }
      }
      if (cfg.pointLabels) cfg.pointLabels(svg, x, y);
      // zachytávací vrstva: nejbližší bod na ose X
      const layer = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent', tabindex: 0, 'aria-label': cfg.aria || 'graf' }, svg);
      let focusIdx = xs.length - 1;
      const show = (ev, i) => {
        cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', 1);
        showTip(ev, cfg.tipTitle ? cfg.tipTitle(i) : xs[i], cfg.series.map(se => ({ color: se.color, label: se.name, value: (cfg.valFmt || mil)(se.values[i]) })).concat(cfg.tipExtra ? cfg.tipExtra(i) : []));
      };
      const nearest = ev => {
        const r = svg.getBoundingClientRect();
        const px = (ev.clientX - r.left) * (W / r.width);
        let best = 0, bd = Infinity;
        xs.forEach((_, i) => { const d = Math.abs(x(i) - px); if (d < bd) { bd = d; best = i; } });
        return best;
      };
      layer.addEventListener('pointermove', ev => { focusIdx = nearest(ev); show(ev, focusIdx); });
      layer.addEventListener('pointerleave', () => { hideTip(); cross.setAttribute('opacity', 0); });
      layer.addEventListener('focus', ev => show(ev, focusIdx));
      layer.addEventListener('blur', () => { hideTip(); cross.setAttribute('opacity', 0); });
      layer.addEventListener('keydown', ev => {
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
          focusIdx = Math.max(0, Math.min(xs.length - 1, focusIdx + (ev.key === 'ArrowRight' ? 1 : -1)));
          show({ target: layer, type: 'focus' }, focusIdx); ev.preventDefault();
        }
      });
    });
  }

  /* ---------- vodorovné pruhy (HTML) ---------- */
  function hbars(node, rows, cfg) {
    node.replaceChildren();
    const max = Math.max(...rows.map(r => Math.max(r.value, r.plan || 0)), 1e-9);
    const list = h('div', { class: 'hb' }, node);
    for (const r of rows) {
      const wrap = h('div', { class: 'hb-item' }, list);
      const expandable = !!(r.children || r.render);
      const row = h(expandable ? 'button' : 'div', { class: 'hb-row', type: expandable ? 'button' : null, 'aria-expanded': expandable ? 'false' : null, tabindex: expandable ? null : 0 }, wrap);
      const name = h('span', { class: 'hb-name' }, row);
      if (expandable) h('span', { class: 'hb-caret', 'aria-hidden': 'true' }, name, '▸');
      name.appendChild(document.createTextNode(r.name));
      const track = h('span', { class: 'hb-track' }, row);
      h('span', { class: 'hb-bar', style: `width:${(100 * Math.max(0, r.value) / max).toFixed(2)}%;background:${cfg.color}` }, track);
      if (r.plan != null) h('span', { class: 'hb-tick', style: `left:${(100 * r.plan / max).toFixed(2)}%` }, track);
      h('span', { class: 'hb-val' }, row, cfg.fmt(r.value));
      hover(row, ev => showTip(ev, r.name, cfg.tipRows(r)));
      if (expandable) {
        const det = h('div', { class: 'hb-detail', hidden: '' }, wrap);
        if (r.children) table(det, cfg.childHead, r.children, { num: [2, 3, 4] });
        let built = !r.render;
        row.addEventListener('click', () => {
          const open = row.getAttribute('aria-expanded') === 'true';
          if (!open && !built) { r.render(det); built = true; }
          row.setAttribute('aria-expanded', String(!open));
          det.hidden = open;
        });
      }
    }
  }

  /* ---------- stránka ---------- */
  Promise.all([
    fetch('data/rozpocet.json?v=2').then(r => r.json()),
    fetch('data/smlouvy.json?v=2').then(r => r.json()),
  ]).then(([R, S]) => {
    const C = { s1: cssVar('--s1'), s2: cssVar('--s2'), s3: cssVar('--s3'), s4: cssVar('--s4'), s5: cssVar('--s5'), o1: cssVar('--o1'), o2: cssVar('--o2'), o3: cssVar('--o3') };
    const Y = R.roky;
    const yrs = Object.keys(Y);
    const yLab = y => (y === '2026' ? '2026*' : y);
    const st = $('stazeno'); if (st && R.stazeno) st.textContent = date(R.stazeno);

    /* ---------- společné stavební kameny detailů ---------- */
    const areaName = Object.fromEntries(R.oblasti.map(a => [a.klic, a.nazev]));
    const groupName = Object.fromEntries(R.skupiny_prijmu.map(a => [a.klic, a.nazev]));
    const P = R.polozky_vydaju;                       // položka -> [název, skupina „za co“]
    const D = S.dokumenty;
    const yTitle = y => (y === '2026' ? '2026 do 31. 10.' : y);
    const contracts = S.smlouvy.map((c, i) => Object.assign(c, { _i: i }));
    const byPar = {};
    for (const c of contracts) for (const k of c.paragrafy || []) (byPar[k] || (byPar[k] = [])).push(c);
    const since = (c, y) => c.datum.slice(0, 4) <= y;   // smlouva uzavřená nejpozději v roce y
    const price = c => (c.bez_dph != null ? kc(c.bez_dph) + ' bez DPH' : c.s_dph != null ? kc(c.s_dph) : '');
    const NO_ITEMS = 'Za rok 2026 jsou zatím jen paragrafy. Rozpad na položky (za co se platilo) zveřejní ministerstvo financí v otevřených datech až s několikaměsíčním zpožděním.';
    const tipFor = color => r => [{ color, label: 'Skutečnost', value: mil(r.value) + ' mil.' }, { label: 'Rozpočet po změnách', value: mil(r.plan) + ' mil.' }];
    const triHead = first => [first, 'Název', 'Schválený', 'Po změnách', 'Skutečnost'];
    function fact(parent, label, big, sub) {
      const f = h('div', { class: 'fact' }, parent);
      h('span', null, f, label);
      h('b', { class: 'big' }, f, big);
      if (sub) h('span', null, f, sub);
      return f;
    }
    function contractLinks(cell, list, title) {
      if (!list.length) return;
      h('p', { class: 'dr-title' }, cell, title);
      const ul = h('ul', { class: 'ctr-list' }, cell);
      for (const c of list) {
        const li = h('li', null, ul);
        const a = h('a', { href: '#smlouva-' + c._i }, li, c.co);
        a.addEventListener('click', ev => { ev.preventDefault(); openContract(c._i); });
        li.appendChild(document.createTextNode(` · ${c.kdo} · ${date(c.datum)}` + (price(c) ? ' · ' + price(c) : '')));
      }
    }
    // paragraf -> položky (za co se v něm platilo) a smlouvy, které do něj patří
    function paraDetail(cell, p, y) {
      if (p.polozky && p.polozky.length) {
        table(cell, triHead('Položka'), p.polozky.map(([k, a, b, c]) => ({ cells: [k, P[k][0], mil(a), mil(b), mil(c)] })), { num: [2, 3, 4] });
      }
      contractLinks(cell, (byPar[p.kod] || []).filter(c => since(c, y)), 'Smlouvy k tomuto paragrafu');
    }
    function paraTable(cell, items, y) {
      if (!Y[y].polozky_v_paragrafech) h('p', { class: 'note' }, cell, NO_ITEMS);
      drill(h('div', null, cell), triHead('§'), items.map(p => ({
        cells: [p.kod, p.nazev, mil(p.schvaleny), mil(p.upraveny), mil(p.skutecnost)],
        sub: (p.polozky && p.polozky.length) || (byPar[p.kod] || []).some(c => since(c, y)) ? cell2 => paraDetail(cell2, p, y) : null,
      })), { num: [2, 3, 4] });
    }
    // oblasti -> paragrafy -> položky
    function areaRows(y, skipSchool) {
      const agg = {};
      for (const p of Y[y].paragrafy) {
        if (skipSchool && p.oblast === 'skola') continue;
        const a = agg[p.oblast] || (agg[p.oblast] = { value: 0, plan: 0, items: [] });
        a.value += p.skutecnost; a.plan += p.upraveny; a.items.push(p);
      }
      return Object.entries(agg).filter(([, a]) => a.value >= 0.05 || a.plan >= 0.05).sort((a, b) => b[1].value - a[1].value).map(([k, a]) => {
        const items = a.items.sort((x, z) => z.skutecnost - x.skutecnost);
        const codes = new Set(items.map(p => p.kod));
        const ctr = contracts.filter(c => since(c, y) && (c.paragrafy || []).some(code => codes.has(code)));
        return { name: areaName[k], value: a.value, plan: a.plan, render: det => { paraTable(det, items, y); contractLinks(det, ctr, 'Smlouvy v této oblasti'); } };
      });
    }
    // druhy výdajů („za co“) -> položky -> paragrafy, kde se položka platila
    function kindRows(y) {
      const agg = {};
      for (const [k, a, b, c] of Y[y].druhy_vydaju) {
        const g = agg[P[k][1]] || (agg[P[k][1]] = { value: 0, plan: 0, items: [] });
        g.value += c; g.plan += b; g.items.push([k, a, b, c]);
      }
      const where = k => Y[y].paragrafy.flatMap(p => (p.polozky || []).filter(r => r[0] === k && r[3]).map(r => ({ p, v: r[3] }))).sort((a, b) => b.v - a.v);
      return R.za_co.filter(g => agg[g.klic] && (agg[g.klic].value >= 0.05 || agg[g.klic].plan >= 0.05)).map(g => ({
        name: g.nazev, value: agg[g.klic].value, plan: agg[g.klic].plan,
        render: det => drill(det, triHead('Položka'), agg[g.klic].items.sort((x, z) => z[3] - x[3]).map(([k, a, b, c]) => ({
          cells: [k, P[k][0], mil(a), mil(b), mil(c)],
          sub: Y[y].polozky_v_paragrafech && c ? cell => {
            h('p', { class: 'dr-title' }, cell, 'Kde se platilo');
            table(h('div', null, cell), ['§', 'Paragraf', 'Oblast', 'Skutečnost'], where(k).map(({ p, v }) => ({ cells: [p.kod, p.nazev, areaName[p.oblast], mil(v)] })), { num: [3] });
          } : null,
        })), { num: [2, 3, 4] }),
      })).sort((a, b) => b.value - a.value);
    }
    // skupiny příjmů -> položky
    function incomeRows(y) {
      const agg = {};
      for (const p of Y[y].polozky_prijmu) {
        const a = agg[p.skupina] || (agg[p.skupina] = { value: 0, plan: 0, items: [] });
        a.value += p.skutecnost; a.plan += p.upraveny; a.items.push(p);
      }
      return R.skupiny_prijmu.map(g => g.klic).filter(k => agg[k]).map(k => ({
        name: groupName[k], value: agg[k].value, plan: agg[k].plan,
        children: agg[k].items.sort((x, z) => z.skutecnost - x.skutecnost).map(p => ({ cells: [p.kod, p.nazev, mil(p.schvaleny), mil(p.upraveny), mil(p.skutecnost)] })),
      })).sort((a, b) => b.value - a.value);
    }

    /* 01 detail roku */
    const yd = $('rok-detail'), yPick = $('f-detail-rok');
    for (const y of yrs) h('button', { type: 'button', 'data-rok': y, 'aria-pressed': 'false' }, yPick, yLab(y));
    const yBtns = [...yPick.querySelectorAll('button')];
    function closeYear() { yd.hidden = true; yBtns.forEach(b => b.setAttribute('aria-pressed', 'false')); }
    function openYear(y, scroll) {
      yBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rok === y)));
      yd.replaceChildren();
      yd.hidden = false;
      const e = Y[y];
      const head = h('div', { class: 'yd-head' }, yd);
      h('h3', null, head, y === '2026' ? 'Rok 2026 (do 31. 10.)' : 'Rok ' + y);
      h('button', { type: 'button', class: 'yd-close', 'aria-label': 'Zavřít detail roku' }, head, '×').addEventListener('click', closeYear);
      const facts = h('div', { class: 'facts' }, yd);
      const inv = (e.tridy_vydaju['6'] || {}).skutecnost || 0, saldo = e.prijmy.skutecnost - e.vydaje.skutecnost;
      fact(facts, 'Příjmy', mil(e.prijmy.skutecnost) + ' mil. Kč', `rozpočet po změnách ${mil(e.prijmy.upraveny)} mil. Kč`);
      fact(facts, 'Výdaje', mil(e.vydaje.skutecnost) + ' mil. Kč', `rozpočet po změnách ${mil(e.vydaje.upraveny)} mil. Kč`);
      fact(facts, 'Z toho investice', mil(inv) + ' mil. Kč', `${nf0.format(100 * inv / e.vydaje.skutecnost)} % výdajů; na provoz ${mil(e.vydaje.skutecnost - inv)} mil. Kč`);
      fact(facts, 'Saldo', (saldo >= 0 ? '+' : '−') + mil(Math.abs(saldo)) + ' mil. Kč', saldo >= 0 ? 'příjmy byly vyšší než výdaje' : 'rozdíl pokryly peníze z účtů a úvěry');
      const split = h('div', { class: 'split' }, yd);
      const c1 = h('div', null, split);
      h('h4', null, c1, 'Za co se platilo');
      hbars(h('div', null, c1), kindRows(y), { color: C.s2, fmt: mil, tipRows: tipFor(C.s2) });
      const c2 = h('div', null, split);
      h('h4', null, c2, 'Odkud přišly peníze');
      hbars(h('div', null, c2), incomeRows(y), { color: C.s1, fmt: mil, childHead: triHead('Položka'), tipRows: tipFor(C.s1) });
      h('h4', null, yd, 'Na co: oblasti a paragrafy');
      hbars(h('div', null, yd), areaRows(y, false), { color: C.s2, fmt: mil, tipRows: tipFor(C.s2) });
      contractLinks(yd, contracts.filter(c => c.datum.startsWith(y)), `Smlouvy a dotace schválené v roce ${y}`);
      h('p', { class: 'note' }, yd, 'V mil. Kč. Pruh je skutečnost, svislá čárka rozpočet po změnách. Klepnutím na řádek se rozbalí podrobnosti. Zdroj: Monitor státní pokladny' +
        (e.polozky_v_paragrafech ? '; rozpad paragrafů na položky z otevřených dat ministerstva financí.' : '.'));
      if (scroll) yd.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    yBtns.forEach(b => b.addEventListener('click', () => (b.getAttribute('aria-pressed') === 'true' ? closeYear() : openYear(b.dataset.rok, false))));

    /* 01 vývoj */
    columns($('ch-vyvoj'), {
      categories: yrs, catLabel: i => yLab(yrs[i]),
      onPick: ci => openYear(yrs[ci], true), pickLabel: ci => `Rok ${yTitle(yrs[ci])}: otevřít detail`,
      series: [{ name: 'Příjmy', color: C.s1, values: yrs.map(y => Y[y].prijmy.skutecnost) }, { name: 'Výdaje', color: C.s2, values: yrs.map(y => Y[y].vydaje.skutecnost) }],
      label: ci => yrs[ci] === '2026' || yrs[ci] === '2025',
      tipTitle: ci => yrs[ci] === '2026' ? '2026 (do 31. 10.)' : yrs[ci],
      tipRows: ci => { const e = Y[yrs[ci]]; return [
        { color: C.s1, label: 'Příjmy', value: mil(e.prijmy.skutecnost) + ' mil.' },
        { color: C.s2, label: 'Výdaje', value: mil(e.vydaje.skutecnost) + ' mil.' },
        { label: 'Saldo', value: (e.prijmy.skutecnost - e.vydaje.skutecnost >= 0 ? '+' : '') + mil(e.prijmy.skutecnost - e.vydaje.skutecnost) + ' mil.' }]; },
    });
    table($('tb-vyvoj'), ['Rok', 'Příjmy', 'Výdaje', 'Saldo', 'Investice (třída 6)'], yrs.map(y => ({ cells: [
      y === '2026' ? '2026 (do 31. 10.)' : y, mil(Y[y].prijmy.skutecnost), mil(Y[y].vydaje.skutecnost),
      mil(Y[y].prijmy.skutecnost - Y[y].vydaje.skutecnost), mil((Y[y].tridy_vydaju['6'] || {}).skutecnost || 0)] })), { num: [1, 2, 3, 4] });

    /* 02 plán a skutečnost */
    const dYrs = ['2024', '2025', '2026'];
    const pmax = niceMax(Math.max(...dYrs.flatMap(y => ['prijmy', 'vydaje'].flatMap(k => Object.values(Y[y][k])))));
    for (const [id, key] of [['ch-plan-v', 'vydaje'], ['ch-plan-p', 'prijmy']]) {
      columns($(id), {
        categories: dYrs, catLabel: i => yLab(dYrs[i]), max: pmax, height: 260,
        series: [
          { name: 'Schválený', color: C.o1, values: dYrs.map(y => Y[y][key].schvaleny) },
          { name: 'Po změnách', color: C.o2, values: dYrs.map(y => Y[y][key].upraveny) },
          { name: 'Skutečnost', color: C.o3, values: dYrs.map(y => Y[y][key].skutecnost) }],
        label: (ci, si) => si === 2,
        tipTitle: ci => (key === 'vydaje' ? 'Výdaje ' : 'Příjmy ') + (dYrs[ci] === '2026' ? '2026 (skutečnost do 31. 10.)' : dYrs[ci]),
        tipRows: ci => { const e = Y[dYrs[ci]][key]; return [
          { color: C.o1, label: 'Schválený', value: mil(e.schvaleny) + ' mil.' },
          { color: C.o2, label: 'Po změnách', value: mil(e.upraveny) + ' mil.' },
          { color: C.o3, label: 'Skutečnost', value: mil(e.skutecnost) + ' mil.' }]; },
      });
    }
    const planRows = [];
    for (const y of dYrs) for (const [k, n] of [['prijmy', 'Příjmy'], ['vydaje', 'Výdaje']]) {
      const e = Y[y][k];
      planRows.push({ cells: [y === '2026' ? '2026*' : y, n, mil(e.schvaleny), mil(e.upraveny), mil(e.skutecnost), nf0.format(100 * e.skutecnost / e.upraveny) + ' %'] });
    }
    table($('tb-plan'), ['Rok', '', 'Schválený', 'Po změnách', 'Skutečnost', 'Plnění'], planRows, { num: [2, 3, 4, 5] });

    /* 03 + 04 výdaje a příjmy podle oblastí */
    let rok = '2026', bezSkoly = false;
    function drawAreas() {
      const e = Y[rok];
      const rows = areaRows(rok, bezSkoly);
      hbars($('ch-oblasti'), rows, { color: C.s2, fmt: v => mil(v), tipRows: tipFor(C.s2) });
      const tot = rows.reduce((a, r) => a + r.value, 0);
      $('nt-oblasti').textContent = `V mil. Kč, ${Y[rok].obdobi}. Součet ${bezSkoly ? 'bez školy ' : ''}${mil(tot)} mil. Kč. Zdroj: Monitor státní pokladny.`;
      table($('tb-oblasti'), ['§', 'Název', 'Oblast', 'Schválený', 'Po změnách', 'Skutečnost'],
        e.paragrafy.filter(p => !(bezSkoly && p.oblast === 'skola')).map(p => ({ cells: [p.kod, p.nazev, areaName[p.oblast], mil(p.schvaleny), mil(p.upraveny), mil(p.skutecnost)] })), { num: [3, 4, 5] });
    }
    function drawIncome() {
      const e = Y[rok];
      hbars($('ch-prijmy'), incomeRows(rok), { color: C.s1, fmt: v => mil(v), childHead: triHead('Položka'), tipRows: tipFor(C.s1) });
      const notes = {
        '2024': ' „Vratky, vypořádání, ostatní“ obsahuje 17,7 mil. Kč z vypořádání vkladů u Sberbank CZ.',
        '2025': ' Dotace: 11,3 mil. Kč SFŽP na retenční nádrž Panská zahrada, 6,3 mil. Kč na MŠ v Dělnickém domě, 1,9 mil. Kč šablony pro ZŠ a MŠ.',
        '2026': ' Dotace do října: mimo jiné 4 mil. Kč od Ministerstva vnitra a 1,9 mil. Kč od kraje na cisternu, 5,8 mil. Kč z IROP. Vratky: 4,3 mil. Kč vrácený investiční příspěvek na cyklostezku.',
      };
      $('nt-prijmy').textContent = `V mil. Kč, ${Y[rok].obdobi}. Součet ${mil(Y[rok].prijmy.skutecnost)} mil. Kč.` + (notes[rok] || '');
      table($('tb-prijmy'), ['Položka', 'Název', 'Skupina', 'Schválený', 'Po změnách', 'Skutečnost'],
        e.polozky_prijmu.map(p => ({ cells: [p.kod, p.nazev, groupName[p.skupina], mil(p.schvaleny), mil(p.upraveny), mil(p.skutecnost)] })), { num: [3, 4, 5] });
    }
    const segBtns = [...$('f-rok').querySelectorAll('button')];
    segBtns.forEach(b => b.addEventListener('click', () => {
      rok = b.dataset.rok;
      segBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      drawAreas(); drawIncome();
    }));
    $('f-bezskoly').addEventListener('change', ev => { bezSkoly = ev.target.checked; drawAreas(); });
    drawAreas(); drawIncome();

    /* 05 škola */
    const SK = S.skola;
    table($('tb-etapy'), ['Etapa', 'Co', 'Lhůta podle smlouvy'], SK.etapy.map(e => ({ cells: [e.kod, e.nazev, e.lhuta] })));
    const cena = SK.cena;
    const t0 = new Date(cena[0].datum).getTime(), t1 = new Date(cena[cena.length - 1].datum).getTime();
    lines($('ch-cena'), {
      x: cena.map(c => c.co), height: 240, min: 290, ticks: [290, 292, 294, 296, 298, 300, 302],
      xpos: i => (new Date(cena[i].datum).getTime() - t0) / (t1 - t0),
      xLabelAll: true, xLabel: i => (i === 0 ? 'Smlouva' : 'D' + i),
      series: [{ name: 'Cena bez DPH', color: C.s2, values: cena.map(c => c.bez_dph / 1e6), dots: true }],
      valFmt: v => nf2.format(v) + ' mil.',
      tipTitle: i => `${cena[i].co} · ${date(cena[i].datum)}`,
      tipExtra: i => [{ label: 'Změna', value: i ? '+' + nf2.format((cena[i].bez_dph - cena[i - 1].bez_dph) / 1e6) + ' mil.' : '–' }],
      aria: 'Cena stavby školy, šipkami lze procházet body',
      pointLabels: (svg, x, y) => {
        const a = cena[0].bez_dph / 1e6, b = cena[cena.length - 1].bez_dph / 1e6;
        s('text', { class: 'val', x: x(0) + 8, y: y(a) - 10 }, svg, nf1.format(a));
        s('text', { class: 'val', x: x(cena.length - 1) - 8, y: y(b) - 10, 'text-anchor': 'end' }, svg, nf1.format(b));
      },
    });
    table($('tb-cena'), ['Schváleno', 'Smlouva / dodatek', 'Cena bez DPH', 'Změna', 'Co se měnilo'], cena.map((c, i) => ({ cells: [
      date(c.datum), link(c.co + ' (' + c.usneseni + ')', D[c.dok].url), kc(c.bez_dph),
      i ? '+' + kc(Math.round((c.bez_dph - cena[i - 1].bez_dph) * 100) / 100) : '', c.pozn || ''] })), { num: [2, 3] });
    table($('tb-skola-dalsi'), ['Co', 'Kdo', 'Bez DPH', 'S DPH', 'Poznámka'], SK.dalsi_smlouvy.map(c => ({ cells: [
      link(c.co, D[c.dok].url), c.kdo, kc(c.bez_dph), c.s_dph ? kc(c.s_dph) : '–', c.pozn || ''] })), { num: [2, 3] });

    const fa = $('fa-dotace');
    const mfSum = SK.dotace.reduce((a, d) => a + d.dotace, 0);
    for (const d of SK.dotace) {
      const f = h('div', { class: 'fact' }, fa);
      h('span', null, f, d.zdroj);
      h('b', { class: 'big' }, f, milKc(d.dotace));
      h('span', null, f, `dotace z ${milKc(d.zpusobile)} způsobilých výdajů; obec doplácí ${milKc(d.zadatel)}; realizace ${d.termin}`);
    }
    const fs = h('div', { class: 'fact' }, fa);
    h('span', null, fs, 'Modernizační fond celkem');
    h('b', { class: 'big' }, fs, milKc(mfSum));
    const fsx = h('span', null, fs, 'podle informační tabule projektu; ');
    fsx.appendChild(link('zdroj', D.mf_billboard.url));

    const sb = $('sb-podily'), lg = $('lg-podily');
    const pal = [C.s1, C.s2, C.s3, C.s4, C.s5];
    const bar = h('div', { class: 'segbar' }, sb);
    SK.podily_obci.podily.forEach((p, i) => {
      const part = h('div', { style: `flex:${p.procent} 1 0;background:${pal[i]}`, class: i === 3 ? 'dark' : null, tabindex: 0, 'aria-label': `${p.obec} ${nf2.format(p.procent)} %` }, bar);
      if (p.procent >= 8) part.textContent = nf2.format(p.procent).replace(/,00$/, '').replace(/0$/, '') + ' %';
      hover(part, ev => showTip(ev, p.obec, [{ color: pal[i], label: 'Podíl na nákladech', value: nf2.format(p.procent) + ' %' }]));
      const li = h('li', null, lg);
      h('span', { class: 'key', style: `background:${pal[i]}` }, li);
      li.appendChild(document.createTextNode(p.obec));
    });

    const fu = $('fa-uvery');
    for (const u of SK.uvery) {
      const f = h('div', { class: 'fact' }, fu);
      h('span', null, f, u.banka + ', č. ' + u.cislo);
      h('b', { class: 'big' }, f, milKc(u.jistina));
      h('span', null, f, `${u.urok}, splatnost ${u.splatnost}`);
    }
    const dl = R.dluh;
    const f2 = h('div', { class: 'fact' }, fu);
    h('span', null, f2, 'Dluh městyse celkem');
    h('b', { class: 'big' }, f2, mil(dl[dl.length - 1].dluh) + ' mil. Kč');
    h('span', null, f2, `k 30. 9. 2026; na konci roku 2025 ${mil(dl[dl.length - 2].dluh)} mil. Kč`);
    $('nt-uvery').textContent = SK.uvery_pozn;

    const fz = $('fa-zaplaceno');
    for (const y of dYrs) {
      const p = Y[y].paragrafy.find(x => x.kod === '3119');
      const f = h('div', { class: 'fact' }, fz);
      h('span', null, f, y === '2026' ? '2026 do 31. 10.' : 'Rok ' + y);
      h('b', { class: 'big' }, f, mil(p.skutecnost) + ' mil. Kč');
      h('span', null, f, `rozpočet po změnách ${mil(p.upraveny)} mil. Kč`);
    }
    const sum3119 = dYrs.reduce((a, y) => a + Y[y].paragrafy.find(x => x.kod === '3119').skutecnost, 0);
    const ft = h('div', { class: 'fact' }, fz);
    h('span', null, ft, 'Celkem 2024 – říjen 2026');
    h('b', { class: 'big' }, ft, mil(sum3119) + ' mil. Kč');
    h('span', null, ft, 'včetně běžných příspěvků škole na provoz');

    /* 06 dluh */
    lines($('ch-dluh'), {
      x: dl.map(d => String(d.rok)), height: 300, endLabels: true,
      xLabel: i => (dl[i].rok === 2026 ? '2026*' : String(dl[i].rok)),
      series: [{ name: 'Účty', color: C.s1, values: dl.map(d => d.ucty) }, { name: 'Dluh', color: C.s2, values: dl.map(d => d.dluh) }],
      tipTitle: i => (dl[i].rok === 2026 ? '30. 9. 2026' : 'Konec roku ' + dl[i].rok),
      aria: 'Dluh a peníze na účtech, šipkami lze procházet roky',
    });
    table($('tb-dluh'), ['Rok', 'Peníze na účtech', 'Dluh'], dl.map(d => ({ cells: [d.rok === 2026 ? '2026 (30. 9.)' : String(d.rok), mil(d.ucty), mil(d.dluh)] })), { num: [1, 2] });

    /* 07 smlouvy */
    const skLabel = { skola: 'škola', obec: 'obec', uver: 'úvěr', dotace: 'dotace' };
    let filtr = '';
    // detail smlouvy: průběh (dodatky), kde je v rozpočtu, odkazy
    function contractDetail(cell, c) {
      const box = h('div', { class: 'ctr-detail' }, cell);
      const steps = c.prubeh_skola
        ? SK.cena.map((e, i) => ({ datum: e.datum, co: e.co + (e.usneseni ? ` (${e.usneseni})` : ''), bez_dph: e.bez_dph, dok: e.dok, zmena: i ? e.bez_dph - SK.cena[i - 1].bez_dph : null }))
        : c.prubeh ? [{ datum: c.datum, co: 'Schváleno', bez_dph: c.bez_dph, dok: c.dok }, ...c.prubeh] : [];
      if (steps.length) {
        h('p', { class: 'dr-title' }, box, 'Průběh');
        const ul = h('ul', { class: 'ctr-list' }, box);
        for (const st of steps) {
          const li = h('li', null, ul);
          li.appendChild(document.createTextNode(date(st.datum) + ' · '));
          li.appendChild(st.dok ? link(st.co, D[st.dok].url) : document.createTextNode(st.co));
          if (st.bez_dph != null) li.appendChild(document.createTextNode(` · ${kc(st.bez_dph)} bez DPH` + (st.zmena ? ` (+${kc(Math.round(st.zmena * 100) / 100)})` : '')));
        }
      }
      const from = c.datum.slice(0, 4);
      const ys = dYrs.filter(y => y >= from);
      for (const code of c.paragrafy || []) {
        const any = ys.map(y => Y[y].paragrafy.find(p => p.kod === code)).find(Boolean);
        h('p', { class: 'dr-title' }, box, `V rozpočtu: § ${code} ${any ? any.nazev : ''}` + (any ? ` (${areaName[any.oblast]})` : ''));
        const head = ['Rok', 'Celý paragraf'];
        if (c.polozka) head.push(`z toho ${c.polozka} ${P[c.polozka] ? P[c.polozka][0] : ''}`);
        table(h('div', null, box), head, ys.map(y => {
          const p = Y[y].paragrafy.find(x => x.kod === code);
          const cells = [yTitle(y), p ? mil(p.skutecnost) : '0,0'];
          if (c.polozka) {
            const r = p && p.polozky ? p.polozky.find(x => x[0] === c.polozka) : null;
            cells.push(!Y[y].polozky_v_paragrafech ? 'zatím nezveřejněno' : r ? mil(r[3]) : '0,0');
          }
          return { cells };
        }), { num: [1, 2] });
      }
      if (c.paragrafy) h('p', { class: 'note' }, box, 'Skutečné výdaje v mil. Kč za celý paragraf (a položku) v daném roce. Jsou v nich i jiné výdaje stejného druhu, nejen tato smlouva; podle nich se dá dohledat, kdy se platilo.');
      if (c.prijmy) {
        h('p', { class: 'dr-title' }, box, `V příjmech: ${groupName[c.prijmy]} (celá skupina)`);
        table(h('div', null, box), ['Rok', 'Skutečnost'], ys.map(y => ({ cells: [yTitle(y), mil(Y[y].polozky_prijmu.filter(p => p.skupina === c.prijmy).reduce((a, p) => a + p.skutecnost, 0))] })), { num: [1] });
      }
      const more = h('p', { class: 'ctr-links' }, box);
      more.appendChild(document.createTextNode('Zdroj: '));
      more.appendChild(link(D[c.dok].nazev, D[c.dok].url));
      if (c.sekce) {
        more.appendChild(document.createTextNode(' · Podrobnosti v části '));
        more.appendChild(link(c.sekce === 'skola' ? 'Škola' : 'Dluh a úspory', '#' + c.sekce));
      }
    }
    function drawContracts() {
      const rows = S.smlouvy.filter(c => !filtr || c.skupina === filtr).map(c => {
        const pill = h('span', { class: 'pill' }, null, skLabel[c.skupina]);
        const what = document.createElement('span');
        what.appendChild(document.createTextNode(c.co + ' '));
        what.appendChild(pill);
        return { id: 'smlouva-' + c._i, sub: cell => contractDetail(cell, c),
          cells: [date(c.datum), what, c.kdo, c.bez_dph != null ? kc(c.bez_dph) : '–', c.s_dph != null ? kc(c.s_dph) : '–', c.pozn || '', link(D[c.dok].nazev, D[c.dok].url)] };
      });
      drill($('tb-smlouvy'), ['Datum', 'Předmět', 'Strana', 'Bez DPH', 'S DPH / celkem', 'Poznámka', 'Zdroj'], rows, { num: [3, 4] });
    }
    const chips = [...$('f-skupina').querySelectorAll('button')];
    chips.forEach(b => b.addEventListener('click', () => { filtr = b.dataset.sk; chips.forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawContracts(); }));
    drawContracts();
    function openContract(i) {
      if (filtr && S.smlouvy[i].skupina !== filtr) {
        filtr = '';
        chips.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.sk === '')));
        drawContracts();
      }
      const tr = $('smlouva-' + i);
      if (!tr) return;
      tr.toggleDetail(true);
      tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
      tr.querySelector('.dr-btn').focus({ preventScroll: true });
    }
    const hashM = /^#smlouva-(\d+)$/.exec(location.hash);
    if (hashM && S.smlouvy[+hashM[1]]) openContract(+hashM[1]);

    /* 08 spolky */
    hbars($('ch-spolky'), S.dotace_spolkum_2025.map(([n, v]) => ({ name: n, value: v / 1000 })), {
      color: C.s1, fmt: v => nf0.format(v), tipRows: r => [{ color: C.s1, label: 'Dotace', value: kc(r.value * 1000) }],
    });

    /* 09 chystá se */
    hbars($('ch-chysta'), S.pripravovane.akce.map(([n, v]) => ({ name: n, value: v / 1e6 })), {
      color: C.o2, fmt: v => mil(v), tipRows: r => [{ color: C.o2, label: 'Odhad ceny', value: mil(r.value) + ' mil. Kč' }],
    });
  }).catch(err => {
    console.error(err);
    const m = document.querySelector('main');
    const p = h('p', { class: 'card' }, null, 'Data se nepodařilo načíst. Zkuste stránku obnovit.');
    m.insertBefore(p, m.children[1]);
  });
})();
