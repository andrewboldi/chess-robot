// "Where the error is": a light SVG redraw of the paper's Figure 3a (numbers from the paper's text and Table A2).
(() => {
  const OPEN = '#e07a35', LOOP = '#3a9fd4', INK = '#c9d4ea', MUTE = '#8a98b5', GRID = 'rgba(138,152,181,.22)', SURF = '#0a1020';
  // [label, status, kind, lo, median, p90-or-range-end, max]; null = not reported
  const groups = [
    ['Open loop: the arm\'s model vs. reality', [
      ['Nov 21, stock arm: cameras vs. arm model', 'real', 'open', null, 21, null, null],
      ['Dec 3: tip height after a hand-held calibration', 'real', 'open', 17, null, 50, null],
      ['Dec 3: elbow lag at the default servo gain', 'real', 'open', 20, null, 50, null],
      ['Dec 7: after a careful calibration (135 looks)', 'real', 'open', null, 3.2, 5.8, 10.0],
    ]],
    ['Placement: piece vs. the square\'s center', [
      ['Open loop, 18 picks', 'sim', 'open', null, 5.0, 9.6, 12.4],
      ['Wrist loop, 18 picks', 'sim', 'loop', null, 0.7, 1.7, 2.3],
      ['Wrist loop, Dec 10 games, 31 pieces', 'real', 'loop', 1.1, 6.0, 12.8, 21.9],
      ['Same, one constant offset removed', 'real', 'loop2', null, 3.7, 7.4, null],
    ]],
  ];
  const el = document.getElementById('budget-plot');
  if (!el) return;
  const tip = document.createElement('div'); tip.className = 'budget-tip'; tip.hidden = true; el.appendChild(tip);
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const fmt = v => (v == null ? '–' : (v < 10 && v % 1 ? v.toFixed(1) : String(v))) ;
  function draw() {
    el.querySelectorAll('svg').forEach(s => s.remove());
    const W = Math.max(300, el.clientWidth), L = 20, R = 14, X0 = 0.5, X1 = 60;
    const x = v => L + (Math.log(v / X0) / Math.log(X1 / X0)) * (W - L - R);
    const RH = 40, GH = 30, TOP = 6;
    let H = TOP; groups.forEach(g => { H += GH + g[1].length * RH; }); H += 30;
    const svg = mk('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
    // tolerance band and grid
    [0.5, 1, 2, 5, 10, 20, 50].forEach(v => {
      mk('line', { x1: x(v), x2: x(v), y1: TOP, y2: H - 30, stroke: GRID, 'stroke-width': 1 }, svg);
      const t = mk('text', { x: x(v), y: H - 12, fill: MUTE, 'font-size': 11, 'text-anchor': 'middle', 'font-family': 'ui-monospace,monospace' }, svg); t.textContent = v;
    });
    if (W >= 520) { const tl = mk('text', { x: W - R, y: H - 12, fill: MUTE, 'font-size': 11, 'text-anchor': 'end', 'font-family': 'ui-monospace,monospace' }, svg); tl.textContent = 'mm'; }
    let y = TOP;
    groups.forEach(([title, rows]) => {
      const h = mk('text', { x: L, y: y + 20, fill: INK, 'font-size': 12.5, 'font-weight': 700 }, svg); h.textContent = title;
      y += GH;
      rows.forEach(([lab, st, kind, lo, med, p9, mx]) => {
        const col = kind === 'open' ? OPEN : LOOP, by = y + 27;
        mk('rect', { x: x(2), y: by - 10, width: x(3) - x(2), height: 20, fill: 'rgba(255,194,31,.16)' }, svg);
        const g = mk('g', { class: 'brow', tabindex: 0 }, svg);
        const t = mk('text', { x: L, y: y + 12, fill: MUTE, 'font-size': 12 }, g); t.textContent = lab + '  ';
        const ts = mk('tspan', { fill: st === 'sim' ? '#7aa2ff' : '#3dffa0', 'font-size': 10, 'font-family': 'ui-monospace,monospace' }, t); ts.textContent = st.toUpperCase();
        const a = lo != null ? lo : med;
        if (mx != null) mk('line', { x1: x(a), x2: x(mx), y1: by, y2: by, stroke: col, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
        if (p9 != null) mk('line', { x1: x(med != null ? med : lo), x2: x(p9), y1: by, y2: by, stroke: col, 'stroke-width': 8, 'stroke-linecap': 'round' }, g);
        if (med != null) {
          if (kind === 'loop2') mk('circle', { cx: x(med), cy: by, r: 5, fill: SURF, stroke: col, 'stroke-width': 2.5 }, g);
          else mk('circle', { cx: x(med), cy: by, r: 6, fill: col, stroke: SURF, 'stroke-width': 2 }, g);
        }
        mk('rect', { x: 0, y: y, width: W, height: RH, fill: 'transparent' }, g);
        const text = `<b>${lab}</b><br>${st.toUpperCase()} &middot; ` + (med != null ? `median ${fmt(med)} mm` : `${fmt(lo)}&ndash;${fmt(p9)} mm`) +
          (med != null && p9 != null ? `, 90th pct ${fmt(p9)}` : '') + (mx != null ? `, max ${fmt(mx)}` : '') + (lo != null && med != null ? `, min ${fmt(lo)}` : '');
        const show = ev => { tip.innerHTML = text; tip.hidden = false; const r = el.getBoundingClientRect(); const px = Math.min(Math.max(8, (ev.clientX || r.left + x(med || lo)) - r.left + 12), W - 250); tip.style.left = px + 'px'; tip.style.top = (by + 14) + 'px'; };
        g.addEventListener('mousemove', show); g.addEventListener('focus', show);
        g.addEventListener('mouseleave', () => { tip.hidden = true; }); g.addEventListener('blur', () => { tip.hidden = true; });
        y += RH;
      });
    });
    el.insertBefore(svg, tip);
  }
  draw();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(draw, 120); });
})();
