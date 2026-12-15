// Figures for the chess-robot page. Every figure is drawn from data/dec10.json (the 10 December run logs) or
// data/figures.json (rows of the paper's own figures and tables). Nothing here moves unless the reader asks.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const S = window.SITE || {};
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const C = { ink: css('--ink'), ink2: css('--ink2'), ink3: css('--ink3'), rule: css('--rule'), hair: css('--hair'), paper: css('--paper'),
  well: css('--well'), loop: css('--loop'), open: css('--open'), hand: css('--hand'), real: css('--real'), sim: css('--sim') };
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}
function txt(parent, x, y, s, attrs = {}) { const t = el('text', { x, y, ...attrs }, parent); t.textContent = s; return t; }
const fmt = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d);
const sgn = (v, d = 1) => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), d);
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const p90 = a => [...a].sort((x, y) => x - y)[Math.floor(0.9 * a.length)];   // as in the paper's make_figures.py
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const tagHtml = t => `<span class="tag ${t}">${{ r: 'real', s: 'sim', d: 'design' }[t]}</span>`;

/* ---------- media, links, explainer slot ---------- */
$$('.vbtn').forEach(b => {
  const v = document.getElementById(b.dataset.for);
  const sync = () => { b.textContent = v.paused ? 'Play' : 'Pause'; b.setAttribute('aria-label', v.paused ? 'Play the video' : 'Pause the video'); };
  b.addEventListener('click', () => { v.paused ? v.play() : v.pause(); });
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); }
  sync();
});
if (S.paper) $$('a.paper-link').forEach(a => { a.href = S.paper; });
if (S.youtube || S.mp4) {
  $('#video-slot').innerHTML = S.youtube
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${S.youtube}" title="Explainer video" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`
    : `<video src="${S.mp4}" controls preload="none"></video>`;
}
$$('.copy').forEach(b => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = 'Copied'; }
  catch (e) { b.textContent = 'Select and copy'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 1600);
}));

const [D, F] = await Promise.all([fetch('data/dec10.json').then(r => r.json()), fetch('data/figures.json').then(r => r.json())]);

/* ---------- a chessboard ---------- */
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
function parseFen(fen) {
  const b = {}; fen.split(' ')[0].split('/').forEach((row, ri) => {
    let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { b['abcdefgh'[f] + (8 - ri)] = ch; f++; } }
  }); return b;
}
function sqXY(sq, s) { return [('abcdefgh'.indexOf(sq[0])) * s, (8 - +sq[1]) * s]; }
function drawBoard(host, fen, opt = {}) {
  const s = 40, pad = opt.coords === false ? 0 : 16, W = 8 * s + pad;
  host.innerHTML = '';
  const svg = el('svg', { viewBox: `${-pad} 0 ${W} ${8 * s + pad}`, role: 'img', 'aria-label': opt.label || 'Chess position' }, host);
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    const dark = (f + r) % 2 === 1;
    el('rect', { x: f * s, y: r * s, width: s, height: s, fill: dark ? '#cdbfa3' : '#efe9dc' }, svg);
  }
  (opt.hi || []).forEach(([sq, col]) => { const [x, y] = sqXY(sq, s); el('rect', { x, y, width: s, height: s, fill: col, 'fill-opacity': 0.28 }, svg); });
  el('rect', { x: 0, y: 0, width: 8 * s, height: 8 * s, fill: 'none', stroke: C.ink, 'stroke-width': 1 }, svg);
  if (pad) for (let i = 0; i < 8; i++) {
    txt(svg, i * s + s / 2, 8 * s + 12, 'abcdefgh'[i], { 'text-anchor': 'middle', 'font-size': 10, fill: C.ink3 });
    txt(svg, -8, i * s + s / 2 + 4, 8 - i, { 'text-anchor': 'middle', 'font-size': 10, fill: C.ink3 });
  }
  const B = parseFen(fen);
  for (const [sq, p] of Object.entries(B)) {
    const [x, y] = sqXY(sq, s), white = p === p.toUpperCase();
    txt(svg, x + s / 2, y + s * 0.8, GLYPH[p.toLowerCase()], { 'text-anchor': 'middle', 'font-size': s * 0.84,
      'font-family': '"Noto Sans Symbols 2","Segoe UI Symbol","Apple Symbols","DejaVu Sans",sans-serif',
      fill: white ? '#fbf8f1' : C.ink, stroke: white ? C.ink : 'none', 'stroke-width': white ? 1.1 : 0, 'paint-order': 'stroke' });
  }
  if (opt.arrow) {
    const [a, b] = [opt.arrow.slice(0, 2), opt.arrow.slice(2, 4)].map(q => sqXY(q, s).map(v => v + s / 2));
    const col = opt.arrowColor || C.loop, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const e = [b[0] - ux * 12, b[1] - uy * 12];
    el('line', { x1: a[0], y1: a[1], x2: e[0], y2: e[1], stroke: col, 'stroke-width': 4, 'stroke-opacity': 0.78, 'stroke-linecap': 'round' }, svg);
    el('path', { d: `M${b[0]},${b[1]} L${e[0] - uy * 8},${e[1] + ux * 8} L${e[0] + uy * 8},${e[1] - ux * 8} Z`, fill: col, 'fill-opacity': 0.85 }, svg);
  }
  return svg;
}
{ // title board: game 1 after 11...Qxh2#
  const m = D.games[0].moves.at(-1);
  drawBoard($('#title-board'), m.fen, { arrow: m.uci, label: 'Game 1 after 11...Qxh2#, queen from c7 to h2', hi: [['h2', C.loop]] });
}

/* ---------- Figure 2: error budget ---------- */
{
  const host = $('#budget'), out = $('#budget-readout');
  const hops = D.games.flatMap(G => G.moves.flatMap(m => (m.attempts || []).flatMap(a => a.hops.filter(h => h.seen))));
  const mx = mean(hops.map(h => h.seen[0])), my = mean(hops.map(h => h.seen[1]));
  const d = hops.map(h => Math.hypot(...h.seen)), dc = hops.map(h => Math.hypot(h.seen[0] - mx, h.seen[1] - my));
  const rows = F.budget.map(r => r.calc === 'raw' ? { ...r, lo: Math.min(...d), mid: median(d), p90: p90(d), hi: Math.max(...d) }
    : r.calc === 'cent' ? { ...r, mid: median(dc), p90: p90(dc), hi: Math.max(...dc) } : r);
  const W = 980, L = 400, R = 968, rowH = 25, top = 26;
  const H = top + rows.length * rowH + 40;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}` }, host);
  const lx = v => L + (Math.log(v) - Math.log(0.45)) / (Math.log(75) - Math.log(0.45)) * (R - L);
  el('rect', { x: lx(2), y: top - 8, width: lx(3) - lx(2), height: rows.length * rowH + 4, fill: '#e2dccd' }, svg);
  txt(svg, (lx(2) + lx(3)) / 2, top - 13, 'grasp tolerance', { 'text-anchor': 'middle', 'font-size': 11, fill: C.ink2 });
  [0.5, 1, 2, 5, 10, 20, 50].forEach(v => {
    el('line', { x1: lx(v), x2: lx(v), y1: top - 8, y2: top + rows.length * rowH, stroke: C.hair, 'stroke-width': 1 }, svg);
    txt(svg, lx(v), top + rows.length * rowH + 16, v, { 'text-anchor': 'middle', 'font-size': 11, fill: C.ink2 });
  });
  txt(svg, R, top + rows.length * rowH + 34, 'error, mm (log scale)', { 'text-anchor': 'end', 'font-size': 11, fill: C.ink2 });
  const gs = [];
  rows.forEach((r, i) => {
    const y = top + i * rowH + 8;
    if (r.hdr) { txt(svg, 0, y + 4, r.hdr, { 'font-size': 12, 'font-weight': 500, fill: C.ink, 'font-family': 'var(--serif)', style: 'font-family:var(--serif);font-size:14.5px;font-weight:600' }); return; }
    const g = el('g', { class: 'row', tabindex: 0, 'data-kind': r.kind.replace('2', '') }, svg); gs.push([g, r]);
    el('rect', { x: 0, y: y - 11, width: R, height: rowH - 2, fill: 'transparent' }, g);
    txt(g, 0, y + 4, r.label.replace(/^SIM: |^Dec 10: wrist/, m => m === 'SIM: ' ? '' : 'Dec 10: wrist'), { class: 'rl', 'font-size': 12, fill: C.ink2 });
    txt(g, L - 14, y + 4, r.tag === 's' ? 'sim' : 'real', { 'text-anchor': 'end', 'font-size': 12.5, fill: r.tag === 's' ? C.sim : C.real, style: 'font-family:"Garamond SC";letter-spacing:.05em' });
    const col = r.kind === 'open' ? C.open : C.loop;
    const x0 = r.lo ?? r.mid;
    if (r.hi != null) el('line', { x1: lx(x0), x2: lx(r.hi), y1: y, y2: y, stroke: col, 'stroke-width': 1.3 }, g);
    if (r.p90 != null) el('line', { x1: lx(r.mid), x2: lx(r.p90), y1: y, y2: y, stroke: col, 'stroke-width': 5 }, g);
    if (r.lo != null && r.mid == null) el('line', { x1: lx(r.lo), x2: lx(r.hi), y1: y, y2: y, stroke: col, 'stroke-width': 5 }, g);
    if (r.mid != null) el('circle', { cx: lx(r.mid), cy: y, r: 4.6, fill: r.kind === 'closed2' ? C.paper : col, stroke: r.kind === 'closed2' ? col : C.paper, 'stroke-width': r.kind === 'closed2' ? 1.6 : 1 }, g);
    const show = () => {
      gs.forEach(([h]) => h.classList.toggle('hi', h === g));
      const parts = []; if (r.mid != null) parts.push(`median ${fmt(r.mid)}`); if (r.p90 != null) parts.push(`90th pct ${fmt(r.p90)}`);
      if (r.lo != null) parts.push(`${r.mid != null ? 'min' : 'from'} ${fmt(r.lo)}`); if (r.hi != null) parts.push(`${r.mid != null || r.p90 != null ? 'max' : 'to'} ${fmt(r.hi)}`);
      out.innerHTML = `<b>${r.label}</b> ${tagHtml(r.tag)} · ${parts.join(', ')} mm. ${r.src}`;
    };
    g.addEventListener('mouseenter', show); g.addEventListener('focus', show);
  });
  $$('#fig-budget .fig-ctl button').forEach(b => b.addEventListener('click', () => {
    $$('#fig-budget .fig-ctl button').forEach(x => x.classList.toggle('on', x === b));
    gs.forEach(([g]) => g.classList.toggle('dim', b.dataset.k !== 'all' && g.dataset.kind !== b.dataset.k));
  }));
}

/* ---------- Figure 3: reach ---------- */
{
  const host = $('#reach-grid'), out = $('#reach-readout');
  const bins = [[2, '#2b7a3d', '≤2° (vertical)'], [15, '#93c98a', '≤15°'], [30, '#e8c95a', '≤30°'], [45, '#e39a4c', '≤45°'], [60, '#c8483b', '≤60°'], [null, '#9b968c', 'unreachable']];
  const colOf = v => (bins.find(b => b[0] === v) || bins[5])[1];
  const s = 38, bx = 30, by = 16, border = 50 * s / 57;
  const svg = el('svg', { viewBox: `0 0 ${bx * 2 + 8 * s} ${by + 8 * s + 2 * border + 92}` }, host);
  el('rect', { x: bx - border, y: by, width: 8 * s + 2 * border, height: 8 * s + 2 * border, fill: '#d9c39a', stroke: C.ink3, 'stroke-width': 0.8, transform: `translate(${border},0)` }, svg);
  const g = el('g', { transform: `translate(${bx},${by + border})` }, svg);
  const cells = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const c = el('rect', { x: f * s, y: r * s, width: s, height: s, stroke: C.paper, 'stroke-width': 1 }, g);
    const t = txt(g, f * s + s / 2, r * s + s / 2 + 4, '', { 'text-anchor': 'middle', 'font-size': 10.5 });
    const sq = 'abcdefgh'[f] + (8 - r);
    cells.push({ c, t, r, f, sq });
  }
  // the pan axis, 100 mm from the playing area (rank 1 side)
  const ay = by + border + 8 * s + 100 * s / 57;
  el('path', { d: `M${bx + 4 * s},${ay - 7} l7,12 l-14,0 Z`, fill: C.ink }, svg);
  el('line', { x1: bx + 4 * s + 20, x2: bx + 4 * s + 20, y1: by + border + 8 * s, y2: ay, stroke: C.ink2, 'stroke-width': 0.8, 'marker-start': '', 'stroke-dasharray': '' }, svg);
  txt(svg, bx + 4 * s + 26, (by + border + 8 * s + ay) / 2 + 4, '100 mm', { 'font-size': 10.5, fill: C.ink2 });
  let cur = 3;
  function show(i) {
    cur = i; const A = F.reach[i];
    cells.forEach(o => { const v = A.rows[o.r][o.f]; o.c.setAttribute('fill', colOf(v)); o.t.textContent = v == null ? '–' : v;
      o.t.setAttribute('fill', v === 2 || v === 60 ? '#fbf8f1' : C.ink); });
    out.innerHTML = `<b>${A.name}</b>: ${A.green} of 64 squares within 15° (green), ${A.reachable} reachable at all. ${tagHtml('d')}`;
    $$('#fig-reach .fig-ctl button').forEach(b => b.classList.toggle('on', +b.dataset.arm === i));
  }
  cells.forEach(o => {
    o.c.addEventListener('mouseenter', () => { const v = F.reach[cur].rows[o.r][o.f];
      out.innerHTML = `<b>${o.sq}</b>, ${F.reach[cur].name}: ${v == null ? 'no grasp of both pieces from any tilt' : `smallest tilt bin ≤${v}°`}. ${tagHtml('d')}`; });
  });
  $$('#fig-reach .fig-ctl button').forEach(b => b.addEventListener('click', () => show(+b.dataset.arm)));
  // legend
  const lg = el('g', { transform: `translate(${bx},${ay + 22})` }, svg);
  bins.forEach(([v, col, lab], i) => {
    const x = (i % 3) * 112, y = Math.floor(i / 3) * 16;
    el('rect', { x, y, width: 10, height: 10, fill: col }, lg); txt(lg, x + 15, y + 9, lab, { 'font-size': 10.5, fill: C.ink2 });
  });
  show(3);
}

/* ---------- Figure 4: the two estimates of the jaws' pose ---------- */
{
  const svg = $('#frames-svg');
  const g = el('g', {}, svg);
  const defs = el('defs', {}, svg);
  [['ah-o', C.open], ['ah-l', C.loop], ['ah-k', C.ink2]].forEach(([id, col]) => {
    const m = el('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,1 L10,5 L0,9 Z', fill: col }, m);
  });
  const ln = (x1, y1, x2, y2, a = {}) => el('line', { x1, y1, x2, y2, stroke: C.ink, 'stroke-width': 1.2, ...a }, g);
  const it = (x, y, s, a = {}) => { const t = txt(g, x, y, '', { 'font-size': 16, fill: C.ink, style: 'font-family:KaTeX_Math,var(--serif);font-style:italic', ...a }); t.innerHTML = s; return t; };
  // table and board (side section)
  ln(20, 318, 940, 318, { stroke: C.ink3, 'stroke-width': 0.8 });
  for (let x = 24; x < 940; x += 12) ln(x, 318, x - 8, 328, { stroke: C.ink3, 'stroke-width': 0.6 });
  el('rect', { x: 330, y: 296, width: 560, height: 22, fill: '#e7dfcd', stroke: C.ink, 'stroke-width': 1 }, g);
  for (let i = 0; i < 8; i++) el('rect', { x: 350 + i * 65, y: 296, width: 65, height: 4, fill: i % 2 ? '#bfae8c' : '#efe9dc', stroke: 'none' }, g);
  // pieces on the board (outlines)
  const piece = (cx, h) => el('path', { d: `M${cx - 10},296 L${cx - 10},${292} Q${cx - 7},${296 - h * 0.55} ${cx - 4},${296 - h * 0.8} Q${cx - 8},${296 - h} ${cx},${296 - h} Q${cx + 8},${296 - h} ${cx + 4},${296 - h * 0.8} Q${cx + 7},${296 - h * 0.55} ${cx + 10},${292} L${cx + 10},296 Z`, fill: '#fbf8f1', stroke: C.ink, 'stroke-width': 1 }, g);
  piece(447, 36); piece(578, 36); piece(773, 46);
  // board frame b at the a1 corner
  const tri = (x, y, lab, col = C.ink) => {
    ln(x, y, x + 34, y, { stroke: col, 'stroke-width': 1.4, 'marker-end': 'url(#ah-k)' });
    ln(x, y, x, y - 34, { stroke: col, 'stroke-width': 1.4, 'marker-end': 'url(#ah-k)' });
    el('circle', { cx: x, cy: y, r: 2.6, fill: col }, g); it(x - 16, y - 8, lab, { 'font-size': 17 });
  };
  // arm: base, links, wrist, camera, jaws
  el('rect', { x: 60, y: 262, width: 70, height: 56, fill: '#fbf8f1', stroke: C.ink, 'stroke-width': 1.2 }, g);
  const J = [[95, 250], [160, 92], [610, 70], [640, 168]];
  const path = `M${J[0][0]},${J[0][1]} L${J[1][0]},${J[1][1]} L${J[2][0]},${J[2][1]} L${J[3][0]},${J[3][1]}`;
  el('path', { d: path, fill: 'none', stroke: C.ink, 'stroke-width': 9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
  el('path', { d: path, fill: 'none', stroke: '#fbf8f1', 'stroke-width': 6.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
  J.forEach(([x, y]) => { el('circle', { cx: x, cy: y, r: 7, fill: '#fbf8f1', stroke: C.ink, 'stroke-width': 1.2 }, g); el('circle', { cx: x, cy: y, r: 1.6, fill: C.ink }, g); });
  // spring
  let sp = 'M120,262'; for (let i = 1; i <= 10; i++) sp += ` L${120 + i * 4.2 + (i % 2 ? 6 : -6)},${262 - i * 13.5}`; el('path', { d: sp, fill: 'none', stroke: C.ink3, 'stroke-width': 0.9 }, g);
  // wrist body, camera and jaws (rigid body, shaded)
  el('rect', { x: 628, y: 168, width: 26, height: 64, fill: '#efe9dc', stroke: C.ink, 'stroke-width': 1.2 }, g);
  el('rect', { x: 654, y: 190, width: 22, height: 16, fill: C.ink }, g);       // camera
  el('path', { d: 'M632,232 L632,262 L638,262 L640,236 Z', fill: '#fbf8f1', stroke: C.ink, 'stroke-width': 1.1 }, g);
  el('path', { d: 'M650,232 L650,262 L644,262 L642,236 Z', fill: '#fbf8f1', stroke: C.ink, 'stroke-width': 1.1 }, g);
  // camera view frustum onto the board corners
  el('path', { d: 'M676,198 L560,296 L870,296 Z', fill: C.loop, 'fill-opacity': 0.06, stroke: C.loop, 'stroke-opacity': 0.5, 'stroke-width': 0.8, 'stroke-dasharray': '3 3' }, g);
  [610, 675, 740, 805].forEach(x => el('circle', { cx: x, cy: 296, r: 3, fill: 'none', stroke: C.loop, 'stroke-width': 1.2 }, g));
  // ghost: where the arm's model puts the jaws
  el('path', { d: `M${J[2][0]},${J[2][1]} L${J[3][0] + 26},${J[3][1] - 22} L${J[3][0] + 26},${J[3][1] + 50}`, fill: 'none', stroke: C.open, 'stroke-width': 1, 'stroke-dasharray': '4 3' }, g);
  el('circle', { cx: 667, cy: 246, r: 5, fill: 'none', stroke: C.open, 'stroke-width': 1.2 }, g);
  // frames
  tri(350, 296, 'b'); tri(95, 300, 'a');
  el('circle', { cx: 641, cy: 262, r: 3.2, fill: C.ink }, g); it(612, 280, 't');
  el('circle', { cx: 676, cy: 198, r: 3.2, fill: C.ink }, g); it(684, 190, 'c');
  el('circle', { cx: 641, cy: 178, r: 3.2, fill: C.ink }, g); it(612, 176, 'w');
  // transform arrows
  const curve = (d, col, mk) => el('path', { d, fill: 'none', stroke: col, 'stroke-width': 1.6, 'marker-end': `url(#${mk})` }, g);
  curve('M340,288 C260,250 160,300 104,300', C.open, 'ah-o');
  it(214, 254, 'T<tspan baseline-shift="sub" font-size="12">ba</tspan>', { fill: C.open });
  curve('M168,82 C300,20 520,24 600,58', C.open, 'ah-o');
  it(330, 30, 'F(q + δ)', { fill: C.open });
  txt(g, 680, 250, 'jaws per the model,', { 'font-size': 11, fill: C.open, stroke: C.paper, 'stroke-width': 4, 'paint-order': 'stroke', });
  txt(g, 680, 263, '3–50 mm off', { 'font-size': 11, fill: C.open, stroke: C.paper, 'stroke-width': 4, 'paint-order': 'stroke', });
  curve('M846,296 C856,236 766,196 686,200', C.loop, 'ah-l');
  it(818, 228, 'T<tspan baseline-shift="sub" font-size="12">bc</tspan>', { fill: C.loop });
  curve('M676,186 C668,170 656,172 648,176', C.loop, 'ah-l');
  it(676, 162, 'M<tspan baseline-shift="super" font-size="11">−1</tspan>', { fill: C.loop });
  curve('M630,184 C612,210 614,240 634,258', C.loop, 'ah-l');
  it(596, 226, 'G', { fill: C.loop });
  // dimension: hover height
  const dx = 912;
  ln(dx, 296, dx, 176, { stroke: C.ink2, 'stroke-width': 0.8, 'marker-start': 'url(#ah-k)', 'marker-end': 'url(#ah-k)' });
  ln(660, 176, dx + 8, 176, { stroke: C.ink3, 'stroke-width': 0.6, 'stroke-dasharray': '2 3' });
  txt(g, dx - 8, 238, 'hover', { 'text-anchor': 'end', 'font-size': 11, fill: C.ink2 });
  txt(g, dx - 8, 252, '≥ 92 mm', { 'text-anchor': 'end', 'font-size': 11, fill: C.ink2 });
  // legend
  const lg = el('g', { transform: 'translate(20,352)' }, g);
  el('line', { x1: 0, y1: 0, x2: 26, y2: 0, stroke: C.open, 'stroke-width': 1.6 }, lg); txt(lg, 34, 4, 'open loop: T_bt = T_ba F(q+δ) G', { 'font-size': 11.5, fill: C.ink2 });
  el('line', { x1: 290, y1: 0, x2: 316, y2: 0, stroke: C.loop, 'stroke-width': 1.6 }, lg); txt(lg, 324, 4, 'wrist loop: T_bt = T_bc M⁻¹ G', { 'font-size': 11.5, fill: C.ink2 });
  el('rect', { x: 566, y: -5, width: 12, height: 10, fill: '#efe9dc', stroke: C.ink, 'stroke-width': 1 }, lg); txt(lg, 586, 4, 'one rigid body: wrist, camera, jaws', { 'font-size': 11.5, fill: C.ink2 });
}

/* ---------- Figure 6: the two games ---------- */
{
  const runsBy = Object.fromEntries(D.runs.map(r => [r.run, r]));
  const boardHost = $('#g-board'), list = $('#g-moves'), det = $('#g-detail'), pos = $('#g-pos');
  let gi = 0, items = [];
  const hopsText = a => a.hops.map(h => `${h.frm}→${h.to} (${PIECE[h.piece.toLowerCase()] || h.piece})${h.seen ? `, landed <b>${fmt(Math.hypot(...h.seen))} mm</b> off center (${sgn(h.seen[0])}, ${sgn(h.seen[1])})` : h.to === 'table' ? ', to the table' : ''}`).join('<br>');
  const closes = a => a.checks.length ? `<span class="closes" aria-label="${a.checks.map(c => c.held ? 'held' : 'missed').join(', ')}">${a.checks.map(c => `<i class="${c.held ? 'h' : 'x'}" title="${c.held ? 'held' : 'missed'}: the jaw stopped ${c.deg}° short of its command"></i>`).join('')}</span>` : '';
  function attemptHtml(a) {
    const r = runsBy[a.run];
    const verdict = a.result === 'made' ? `<span class="ok">made by the arm</span> in ${fmt(a.loop, 1)} s` : `<span class="bad">not made.</span> ${r.end}`;
    const cl = a.checks.length ? `<br>Grasp closes ${closes(a)} ${a.checks.map(c => `${c.held ? 'held' : 'missed'} ${c.deg}°`).join(', ')}` : '';
    const hp = a.hops.length ? `<br>${hopsText(a)}` : '';
    const hd = a.hand ? `<br><span class="hand">Hand: ${a.hand}</span>` : '';
    return `<div class="att"><span class="h">Launch ${a.run}</span>, started ${r.start}: ${verdict}${cl}${hp}${hd}</div>`;
  }
  function select(i) {
    const it = items[i]; if (!it) return;
    $$('button', list).forEach(b => b.classList.toggle('on', +b.dataset.i === i));
    const G = D.games[gi];
    let html = '';
    if (it.kind === 'phantom-w') {
      drawBoard(boardHost, G.phantom.fen_w, { arrow: G.phantom.uci_w, arrowColor: C.hand, label: 'Position the game accepted after the misread 19.Nxf6+' });
      pos.textContent = 'The position the game believed in after the misread.';
      html = `<h4>19.Nxf6+ <span class="bad">(misread)</span></h4><p>${G.phantom.note}</p>`;
    } else if (it.kind === 'phantom-b') {
      drawBoard(boardHost, G.phantom.fen_w, { arrow: G.phantom.uci_b, arrowColor: C.open, label: '19...Bxf6, the engine reply to the misread move, not made' });
      pos.textContent = 'The engine’s reply to the misread move, which the arm could not make.';
      html = `<h4>19…Bxf6 <span class="bad">(not made)</span></h4>${G.phantom.attempt ? attemptHtml(G.phantom.attempt) : ''}`;
    } else {
      const m = it.m, white = m.side === 'w';
      const made = white || (m.attempts || []).some(a => a.result === 'made');
      drawBoard(boardHost, made ? m.fen : (items[i - 1]?.m?.fen || m.fen), { arrow: m.uci, arrowColor: white ? C.ink2 : made ? C.loop : C.open,
        label: `Position after ${m.n}${white ? '.' : '...'}${m.san}` });
      pos.textContent = made ? `After ${m.n}${white ? '.' : '…'}${m.san}.` : `Before ${m.n}…${m.san}, which the arm did not make.`;
      if (white) {
        html = `<h4>${m.n}.${m.san}</h4><p>The person’s move. ${m.how === 'entered' ? 'Entered in the start position of a relaunch, not read by the camera.' : 'Read and confirmed by the overhead camera.'}</p>`;
        if (gi === 1 && m.n === 19) html += `<p>Read correctly at first, then taken for 19.Nxf6+ once the cameras lost the grid; see the struck-through row.</p>`;
      } else {
        html = `<h4>${m.n}…${m.san}</h4>` + (m.attempts || []).map(attemptHtml).join('');
      }
    }
    det.innerHTML = html;
  }
  function build() {
    const G = D.games[gi]; items = []; list.innerHTML = '';
    const rowsByN = {};
    G.moves.forEach(m => { (rowsByN[m.n] ||= {})[m.side] = m; });
    for (const n of Object.keys(rowsByN).map(Number)) {
      if (gi === 1 && n === 19) {   // the phantom row before the real 19th
        const li = document.createElement('li'); li.className = 'ph';
        const iw = items.push({ kind: 'phantom-w' }) - 1, ib = items.push({ kind: 'phantom-b' }) - 1;
        li.innerHTML = `<span class="no">19</span><button type="button" class="nm" data-i="${iw}">Nxf6+</button><button type="button" class="nm" data-i="${ib}">Bxf6</button>`;
        list.appendChild(li);
      }
      const li = document.createElement('li'); li.innerHTML = `<span class="no">${n}</span>`;
      for (const side of ['w', 'b']) {
        const m = rowsByN[n][side]; if (!m) { li.appendChild(document.createElement('span')); continue; }
        const i = items.push({ kind: 'move', m }) - 1;
        const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i;
        const hand = (m.attempts || []).some(a => a.hand), made = side === 'w' || (m.attempts || []).some(a => a.result === 'made');
        b.innerHTML = m.san + (hand ? '<i class="mk" aria-label="a person handled a piece"></i>' : '');
        if (m.how === 'entered') b.classList.add('entered');
        if (!made) b.classList.add('nm');
        li.appendChild(b);
      }
      list.appendChild(li);
    }
    $$('button', list).forEach(b => b.addEventListener('click', () => select(+b.dataset.i)));
    const last = gi === 0 ? items.length - 1 : items.findIndex(o => o.m && o.m.n === 13 && o.m.side === 'b');
    select(last);
    drawRuns();
  }
  list.addEventListener('keydown', e => {
    const on = $('button.on', list); if (!on) return;
    const i = +on.dataset.i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0);
    if (i !== +on.dataset.i && items[i]) { e.preventDefault(); select(i); $(`button[data-i="${i}"]`, list).focus(); }
  });
  function drawRuns() {
    const host = $('#g-runs'); host.innerHTML = '';
    const t = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
    const t0 = t('07:10'), t1 = t('10:00'), W = 980, x = v => 40 + (v - t0) / (t1 - t0) * (W - 60);
    const svg = el('svg', { viewBox: `0 0 ${W} 74`, role: 'img', 'aria-label': 'The 17 launches on the morning clock' }, host);
    for (let h = 7; h <= 10; h++) for (const mm of [0, 30]) { const v = h * 60 + mm; if (v < t0 || v > t1) continue;
      el('line', { x1: x(v), x2: x(v), y1: 12, y2: 50, stroke: C.hair }, svg);
      txt(svg, x(v), 66, `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, { 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink3 }); }
    txt(svg, 0, 34, 'launch', { 'font-size': 10.5, fill: C.ink3 });
    D.runs.forEach((r, k) => {
      const nx = D.runs[k + 1] ? t(D.runs[k + 1].start) : t('09:52'), sx = t(r.start);
      const g = el('g', { class: 'run', tabindex: 0 }, svg);
      const cur = r.game === gi + 1;
      el('rect', { class: 'b', x: x(sx) + 0.5, y: 20, width: Math.max(2, x(nx) - x(sx) - 1.5), height: 20, fill: cur ? C.ink : C.rule, 'fill-opacity': cur ? 0.82 : 0.7 }, g);
      txt(g, x(sx) + 3, 16, r.run, { 'font-size': 10.5, fill: cur ? C.ink : C.ink3 });
      const t_ = el('title', {}, g); t_.textContent = `Launch ${r.run}, ${r.start}, game ${r.game}: ${r.end}`;
      const go = () => {
        if (r.game !== gi + 1) { gi = r.game - 1; $$('#fig-games .fig-ctl button[data-g]').forEach(b => b.classList.toggle('on', +b.dataset.g === gi)); build(); }
        const i = items.findIndex(o => o.m && (o.m.attempts || []).some(a => a.run === r.run));
        if (i >= 0) { select(i); $(`button[data-i="${i}"]`, list)?.scrollIntoView({ block: 'nearest' }); }
        else det.innerHTML = `<h4>Launch ${r.run}</h4><p>Started ${r.start}. ${r.end}</p>`;
      };
      g.addEventListener('click', go); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }
  $$('#fig-games .fig-ctl button[data-g]').forEach(b => b.addEventListener('click', () => {
    gi = +b.dataset.g; $$('#fig-games .fig-ctl button[data-g]').forEach(x => x.classList.toggle('on', x === b)); build();
  }));
  build();
}

/* ---------- Figure 9: placements ---------- */
{
  const host = $('#place-plot'), out = $('#place-readout'), stats = $('#place-stats');
  const P = [];
  D.games.forEach(G => G.moves.forEach(m => (m.attempts || []).forEach(a => a.hops.forEach(h => {
    if (h.seen) P.push({ x: h.seen[0], y: h.seen[1], piece: h.piece.toLowerCase(), run: a.run, game: G.game, move: `${m.n}…${m.san}`, hop: `${h.frm}→${h.to}` });
  }))));
  const mx = mean(P.map(p => p.x)), my = mean(P.map(p => p.y));
  const W = 460, c = W / 2, k = (W - 40) / 46;      // 46 mm across
  const X = v => c + v * k, Y = v => c - v * k;
  const svg = el('svg', { viewBox: `0 0 ${W} ${W + 20}`, role: 'img', 'aria-label': 'Scatter of the 31 placement errors on one 42 mm square' }, host);
  el('rect', { x: X(-21), y: Y(21), width: 42 * k, height: 42 * k, fill: '#efe9dc', stroke: C.ink, 'stroke-width': 1 }, svg);
  for (let v = -20; v <= 20; v += 5) {
    el('line', { x1: X(v), x2: X(v), y1: Y(21), y2: Y(-21), stroke: v ? C.hair : C.rule, 'stroke-width': v ? 0.6 : 1 }, svg);
    el('line', { y1: Y(v), y2: Y(v), x1: X(-21), x2: X(21), stroke: v ? C.hair : C.rule, 'stroke-width': v ? 0.6 : 1 }, svg);
  }
  el('circle', { cx: X(0), cy: Y(0), r: 10 * k, fill: 'none', stroke: C.ink3, 'stroke-dasharray': '3 3' }, svg);
  txt(svg, X(7.4), Y(-8.6), '10 mm', { 'font-size': 10.5, fill: C.ink2 });
  // dimension line: 42 mm
  const dy = Y(-21) + 14;
  el('line', { x1: X(-21), x2: X(21), y1: dy, y2: dy, stroke: C.ink2, 'stroke-width': 0.8 }, svg);
  [X(-21), X(21)].forEach(x => el('line', { x1: x, x2: x, y1: dy - 5, y2: dy + 5, stroke: C.ink2, 'stroke-width': 0.8 }, svg));
  txt(svg, c, dy + 15, '42 mm square', { 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink2 });
  txt(svg, X(21) - 6, Y(21) + 15, '+x toward the h-file →', { 'text-anchor': 'end', 'font-size': 10.5, fill: C.ink3 });
  txt(svg, X(-21) + 6, Y(21) + 15, '↑ +y toward the robot', { 'font-size': 10.5, fill: C.ink3 });
  const defs = el('defs', {}, svg), mk = el('marker', { id: 'pa', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
  el('path', { d: 'M0,1 L10,5 L0,9 Z', fill: C.ink }, mk);
  const arrow = el('line', { x1: X(0), y1: Y(0), x2: X(mx), y2: Y(my), stroke: C.ink, 'stroke-width': 1.6, 'marker-end': 'url(#pa)' }, svg);
  const cross = el('g', {}, svg);
  el('path', { d: `M${X(-3.5) - 6},${Y(-2.9) - 6} l12,12 m0,-12 l-12,12`, stroke: C.open, 'stroke-width': 2 }, cross);
  const dots = P.map(p => {
    const d = el('circle', { class: 'dot', cx: X(p.x), cy: Y(p.y), r: 5.2, fill: C.loop, 'fill-opacity': 0.85, stroke: C.paper, 'stroke-width': 1, tabindex: 0,
      style: 'transition: cx .45s ease, cy .45s ease' }, svg);
    const show = () => {
      dots.forEach(o => o.setAttribute('r', o === d ? 7.5 : 5.2));
      const cen = view === 'cent', ex = cen ? p.x - mx : p.x, ey = cen ? p.y - my : p.y;
      out.innerHTML = `<b>Game ${p.game}, ${p.move}</b>, launch ${p.run}: the ${PIECE[p.piece]} ${p.hop}. ${cen ? 'About the mean offset' : 'Seen'} <b>${fmt(Math.hypot(ex, ey))} mm</b> from ${cen ? 'it' : 'the center'}, (${sgn(ex)}, ${sgn(ey)}) mm.`;
    };
    d.addEventListener('mouseenter', show); d.addEventListener('focus', show);
    return d;
  });
  svg.appendChild(arrow); svg.appendChild(cross);
  let view = 'raw', filt = '';
  function update() {
    const sel = P.filter(p => !filt || p.piece === filt);
    P.forEach((p, i) => {
      const cen = view === 'cent';
      dots[i].setAttribute('cx', X(cen ? p.x - mx : p.x)); dots[i].setAttribute('cy', Y(cen ? p.y - my : p.y));
      dots[i].style.opacity = !filt || p.piece === filt ? 1 : 0.13;
    });
    arrow.style.opacity = view === 'raw' ? 1 : 0; cross.style.opacity = view === 'raw' ? 1 : 0;
    const dd = sel.map(p => view === 'cent' ? Math.hypot(p.x - mx, p.y - my) : Math.hypot(p.x, p.y));
    const rows = [[filt ? `${PIECE[filt]} placements` : 'placements', sel.length],
      [view === 'cent' ? 'median about the mean' : 'median from center', `${fmt(median(dd))} mm`],
      ['90th percentile', sel.length >= 5 ? `${fmt(p90(dd))} mm` : '–'],
      ['range', `${fmt(Math.min(...dd))}–${fmt(Math.max(...dd))} mm`],
      ['within 10 mm', `${dd.filter(v => v <= 10).length} of ${sel.length}`]];
    if (!filt) rows.push(['mean offset (all 31)', `(${sgn(mx)}, ${sgn(my)}) mm, ${fmt(Math.hypot(mx, my))} mm`],
      ['toward the a-file (x < 0)', `${P.filter(p => p.x < 0).length} of 31`], ['away from the robot (y < 0)', `${P.filter(p => p.y < 0).length} of 31`],
      ['correction applied, reversed', '(−3.5, −2.9) mm']);
    stats.innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  }
  $$('#fig-place .fig-ctl button').forEach(b => b.addEventListener('click', () => {
    view = b.dataset.v; $$('#fig-place .fig-ctl button').forEach(x => x.classList.toggle('on', x === b)); update();
  }));
  $('#place-piece').addEventListener('change', e => { filt = e.target.value; update(); });
  update();
}

/* ---------- Figure 10: one SYNC_WRITE, byte by byte ---------- */
{
  const host = $('#packet'), out = $('#packet-readout'), tbl = $('#servo-table');
  const T = F.tick;
  const h2 = v => v.toString(16).toUpperCase().padStart(2, '0');
  const bytes = [];   // [value, group, explanation]
  bytes.push([0xFF, 'header', 'Header, first byte: 0xFF. Two 0xFF bytes mark the start of every packet.']);
  bytes.push([0xFF, 'header', 'Header, second byte: 0xFF.']);
  bytes.push([0xFE, 'ID', 'ID 0xFE = 254, the broadcast address: every servo listens, none replies. A SYNC_WRITE always goes to broadcast.']);
  const LEN = 2 + 2 + T.length * 3;
  bytes.push([LEN, 'LEN', `LEN = 0x${h2(LEN)} = ${LEN}: the bytes after it (the instruction, ${LEN - 2} parameters and the checksum).`]);
  bytes.push([0x83, 'INST', 'Instruction 0x83, SYNC_WRITE: one packet writes the same registers on several servos.']);
  bytes.push([0x2A, 'addr', 'Start address 0x2A = 42: the Goal_Position register.']);
  bytes.push([0x02, 'L', 'Data length per servo: 2 bytes, one 16-bit goal position.']);
  T.forEach(j => {
    const g = `servo ${j.id}`;
    bytes.push([j.id, g, `Servo ${j.id}, ${j.joint.toLowerCase()}: its ID.`, j.id]);
    bytes.push([j.goal & 255, g, `${j.joint}, low byte 0x${h2(j.goal & 255)}. Goal ${j.goal} counts = 0x${h2(j.goal >> 8)}${h2(j.goal & 255)}, sent low byte first.`, j.id]);
    bytes.push([j.goal >> 8, g, `${j.joint}, high byte 0x${h2(j.goal >> 8)}: ${j.goal >> 8} × 256 + ${j.goal & 255} = ${j.goal} counts. The planned ${j.deg}° gave exactly ${j.exact}; LeRobot’s int() truncates it to ${j.goal}.`, j.id]);
  });
  const sum = bytes.slice(2).reduce((s, b) => s + b[0], 0), chk = 255 - (sum % 256);
  bytes.push([chk, 'CHK', `Checksum 0x${h2(chk)}: the bytes from ID on sum to ${sum}; ${sum} mod 256 = ${sum % 256}; 255 − ${sum % 256} = ${chk} = 0x${h2(chk)}. A receiver adds them again and drops the packet if they disagree.`]);
  // groups
  const groups = []; bytes.forEach((b, i) => { const last = groups.at(-1); if (last && last.name === b[1]) last.idx.push(i); else groups.push({ name: b[1], idx: [i] }); });
  const btns = [];
  groups.forEach(G => {
    const gd = document.createElement('div'); gd.className = 'grp';
    const row = document.createElement('div'); row.className = 'bytes';
    G.idx.forEach(i => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'byte'; b.textContent = h2(bytes[i][0]); b.dataset.i = i;
      b.setAttribute('aria-label', `byte ${i}: 0x${h2(bytes[i][0])}`);
      row.appendChild(b); btns[i] = b;
    });
    const lab = document.createElement('div'); lab.className = 'lab'; lab.textContent = G.name;
    gd.append(row, lab); host.appendChild(gd); G.el = gd;
  });
  tbl.innerHTML = `<thead><tr><th>Joint (ID)</th><th class="n">Sent (deg)</th><th class="n">Exact count</th><th class="n">Goal</th><th class="n">Bytes</th><th class="n">Reading</th><th class="n">Goal − reading</th></tr></thead><tbody>` +
    T.map(j => `<tr data-id="${j.id}"><td>${j.joint} (${j.id})</td><td class="n">${j.deg.toFixed(3)}</td><td class="n">${j.exact.toFixed(2)}</td><td class="n">${j.goal}</td><td class="n"><code>${h2(j.goal & 255)} ${h2(j.goal >> 8)}</code></td><td class="n">${j.reading ?? '–'}</td><td class="n">${j.reading == null ? '–' : (j.goal - j.reading > 0 ? '+' : j.goal - j.reading < 0 ? '−' : '') + Math.abs(j.goal - j.reading)}</td></tr>`).join('') + '</tbody>';
  function show(i) {
    btns.forEach((b, k) => b.classList.toggle('on', k === i));
    groups.forEach(G => G.el.classList.toggle('on', G.idx.includes(i)));
    $$('tr', tbl).forEach(tr => tr.classList.toggle('on', +tr.dataset.id === bytes[i][3]));
    out.innerHTML = `<b>Byte ${i} of ${bytes.length}, 0x${h2(bytes[i][0])}</b> (${bytes[i][0]}). ${bytes[i][2]}`;
  }
  btns.forEach((b, i) => { b.addEventListener('mouseenter', () => show(i)); b.addEventListener('focus', () => show(i)); });
  host.addEventListener('keydown', e => {
    const on = btns.findIndex(b => b.classList.contains('on')); if (on < 0) return;
    const i = on + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0);
    if (i !== on && btns[i]) { e.preventDefault(); btns[i].focus(); }
  });
  console.assert(chk === 0x67 && bytes.length === 26, 'packet check');
}

/* ---------- Figure 5: squares against exact boards ---------- */
{
  const host = $('#exact-plot'), out = $('#exact-readout'), R = F.exact.rows;
  const W = 640, H = 300, l = 52, r = 20, t = 14, b = 42;
  const lx0 = Math.log10(0.01), lx1 = Math.log10(10);           // square error, percent, log scale
  const X = e => l + (Math.log10(e) - lx0) / (lx1 - lx0) * (W - l - r), Y = v => t + (1 - v / 100) * (H - t - b);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Exact boards against square error, with the curve (1 − ε)^64 and seven readers' }, host);
  [0.01, 0.1, 1, 10].forEach(e => {
    el('line', { x1: X(e), x2: X(e), y1: t, y2: H - b, stroke: C.hair }, svg);
    txt(svg, X(e), H - b + 15, `${e}%`, { 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink3 });
  });
  [0, 25, 50, 75, 100].forEach(v => {
    el('line', { x1: l, x2: W - r, y1: Y(v), y2: Y(v), stroke: v ? C.hair : C.rule }, svg);
    txt(svg, l - 7, Y(v) + 3.5, `${v}%`, { 'text-anchor': 'end', 'font-size': 10.5, fill: C.ink3 });
  });
  txt(svg, (l + W - r) / 2, H - 6, 'squares read wrong, ε (log scale)', { 'text-anchor': 'middle', 'font-size': 11, fill: C.ink2 });
  txt(svg, 12, t + (H - t - b) / 2, 'boards read exactly', { 'text-anchor': 'middle', 'font-size': 11, fill: C.ink2, transform: `rotate(-90 12 ${t + (H - t - b) / 2})` });
  const pts = []; for (let i = 0; i <= 120; i++) { const e = 10 ** (lx0 + (lx1 - lx0) * i / 120); pts.push(`${X(e).toFixed(1)},${Y(100 * (1 - e / 100) ** 64).toFixed(1)}`); }
  el('polyline', { points: pts.join(' '), fill: 'none', stroke: C.ink, 'stroke-width': 1.3 }, svg);
  // 99% of boards needs eps <= 0.016%
  el('line', { x1: X(0.0157), x2: X(0.0157), y1: Y(99), y2: H - b, stroke: C.ink3, 'stroke-dasharray': '3 3' }, svg);
  txt(svg, X(0.0157) + 6, Y(78), '99% of boards', { 'font-size': 10.5, fill: C.ink2 });
  txt(svg, X(0.0157) + 6, Y(78) + 13, 'needs ε ≤ 0.016%', { 'font-size': 10.5, fill: C.ink2 });
  el('circle', { cx: X(1), cy: Y(100 * 0.99 ** 64), r: 3, fill: C.paper, stroke: C.ink, 'stroke-width': 1.2 }, svg);
  txt(svg, X(1) - 8, Y(100 * 0.99 ** 64) + 4, '99% of squares → 53% of boards', { 'font-size': 10.5, fill: C.ink2, 'text-anchor': 'end' });
  const cross = el('g', { opacity: 0 }, svg);
  const cl = el('line', { y1: t, y2: H - b, stroke: C.ink3, 'stroke-width': 0.8 }, cross), cd = el('circle', { r: 3.5, fill: 'none', stroke: C.ink, 'stroke-width': 1.2 }, cross);
  const col = { render: C.sim, real: C.real, unseen: C.ink };
  const dots = R.map(p => {
    const e = 100 - p.sq;
    const d = el('circle', { class: 'dot', cx: X(e), cy: Y(p.ex), r: 5.5, fill: col[p.k], stroke: C.paper, 'stroke-width': 1.2, tabindex: 0 }, svg);
    const show = ev => {
      if (ev) ev.stopPropagation();
      dots.forEach(o => o.setAttribute('r', o === d ? 7.5 : 5.5)); cross.setAttribute('opacity', 0);
      out.innerHTML = `<b>${p.l}</b>: ${fmt(p.sq)}% of squares, <b>${fmt(p.ex)}% of boards</b> exactly right. Independent errors would predict ${fmt(100 * (p.sq / 100) ** 64)}%.`;
    };
    d.addEventListener('mouseenter', show); d.addEventListener('focus', show);
    return d;
  });
  const hit = el('rect', { x: l, y: t, width: W - l - r, height: H - t - b, fill: 'transparent' }, svg);
  svg.insertBefore(hit, dots[0]);
  hit.addEventListener('mousemove', ev => {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    const e = 10 ** (lx0 + (q.x - l) / (W - l - r) * (lx1 - lx0)), v = 100 * (1 - e / 100) ** 64;
    cl.setAttribute('x1', X(e)); cl.setAttribute('x2', X(e)); cd.setAttribute('cx', X(e)); cd.setAttribute('cy', Y(v)); cross.setAttribute('opacity', 1);
    dots.forEach(o => o.setAttribute('r', 5.5));
    out.innerHTML = `ε = ${e < 0.1 ? e.toFixed(3) : e < 1 ? e.toFixed(2) : e.toFixed(1)}% of squares wrong (${(100 - e).toFixed(e < 0.1 ? 3 : 2)}% right) → <b>${fmt(v)}% of boards</b> exactly right, if errors were independent.`;
  });
  hit.addEventListener('mouseleave', () => cross.setAttribute('opacity', 0));
}

/* ---------- Figure 8: every wrist look of 10 December ---------- */
fetch('data/looks.json').then(r => r.json()).then(LK => {
  const host = $('#looks-plot'), out = $('#looks-readout'), stats = $('#looks-stats');
  const MODES = { lattice: ['lattice search', C.loop], track: ['tracked prediction', '#2a7f7a'], prior: ['tied to the prediction', '#b07a12'] };
  const L = LK.looks.filter(x => x.m === null || MODES[x.m]);
  const W = 560, H = 330, l = 48, r = 14, t = 12, b = 40;
  const X = n => l + n / 40 * (W - l - r), Y = z => t + (1 - (z - 40) / 140) * (H - t - b);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Scatter of 440 wrist looks: corners used against camera height, by solver' }, host);
  for (let n = 0; n <= 40; n += 10) { el('line', { x1: X(n), x2: X(n), y1: t, y2: H - b, stroke: C.hair }, svg); txt(svg, X(n), H - b + 15, n, { 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink3 }); }
  for (let z = 40; z <= 180; z += 20) { el('line', { x1: l, x2: W - r, y1: Y(z), y2: Y(z), stroke: C.hair }, svg); txt(svg, l - 7, Y(z) + 3.5, z, { 'text-anchor': 'end', 'font-size': 10.5, fill: C.ink3 }); }
  [[3, 'tied fit ≥ 3', 0], [6, 'free fit ≥ 6', 13]].forEach(([n, s, dy]) => {
    el('line', { x1: X(n), x2: X(n), y1: t, y2: H - b, stroke: C.ink2, 'stroke-dasharray': '4 3', 'stroke-width': 0.9 }, svg);
    txt(svg, X(n) + 4, t + 10 + dy, s, { 'font-size': 10, fill: C.ink2 });
  });
  txt(svg, (l + W - r) / 2, H - 6, 'board corners used (found, for looks without a pose)', { 'text-anchor': 'middle', 'font-size': 11, fill: C.ink2 });
  txt(svg, 12, t + (H - t - b) / 2, 'camera height above the board (mm)', { 'text-anchor': 'middle', 'font-size': 11, fill: C.ink2, transform: `rotate(-90 12 ${t + (H - t - b) / 2})` });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const RUNGAME = Object.fromEntries(D.runs.map(x => [x.run, x.game]));
  const dots = L.map(p => {
    const jx = (rnd() - 0.5) * 0.7, none = p.m === null;
    const d = el('circle', { class: 'dot', cx: X(p.n + jx), cy: Y(p.z), r: 3.4, tabindex: 0,
      fill: none ? 'none' : MODES[p.m][1], 'fill-opacity': 0.8, stroke: none ? C.ink : C.paper, 'stroke-width': none ? 1.1 : 0.6 }, svg);
    const show = () => {
      dots.forEach(o => o.setAttribute('r', o === d ? 6 : 3.4));
      out.innerHTML = `<b>Run ${p.r}</b> (game ${RUNGAME[p.r]}), look <code>${p.tag}</code> at the point over <b>${p.sq}</b>. ` + (none
        ? `No pose: the detector found ${p.n} corner${p.n === 1 ? '' : 's'}; the arm put the camera ${fmt(p.z, 0)} mm above the board.`
        : `${MODES[p.m][0]}: ${p.n} corners, camera ${fmt(p.z, 0)} mm above the board; reprojection ${fmt(p.px, 2)} px RMS; the three frames agreed to ${fmt(p.s, 2)} mm.`);
    };
    d.addEventListener('mouseenter', show); d.addEventListener('focus', show);
    return d;
  });
  let sel = '';
  function update() {
    const S2 = L.filter(p => !sel || (sel === 'none' ? p.m === null : p.m === sel));
    L.forEach((p, i) => { dots[i].style.opacity = !sel || S2.includes(p) ? 1 : 0.08; });
    const ws = S2.filter(p => p.m !== null);
    const rows = [['looks', S2.length], ['median corners', median(S2.map(p => p.n))], ['median height', `${fmt(median(S2.map(p => p.z)), 0)} mm`]];
    if (ws.length) rows.push(['median frame agreement', `${fmt(median(ws.map(p => p.s)), 2)} mm`]);
    if (!sel) rows.push(['with a pose', `${L.filter(p => p.m !== null).length + 3} of ${LK.looks.length}`], ['by rarer solvers (not drawn)', 3]);
    stats.innerHTML = rows.map(([a, b2]) => `<dt>${a}</dt><dd>${b2}</dd>`).join('');
  }
  $$('#fig-looks .fig-ctl button').forEach(bt => bt.addEventListener('click', () => {
    sel = bt.dataset.m; $$('#fig-looks .fig-ctl button').forEach(x => x.classList.toggle('on', x === bt)); update();
  }));
  update();
});

/* ---------- Figure 20: the repository by week ---------- */
{
  const host = $('#weekly-plot'), out = $('#weekly-readout'), R = F.weekly.rows;
  const W = 640, H = 210, l = 44, r = 10, t = 12, b = 34, bw = (W - l - r) / R.length;
  const Y = v => t + (1 - v / 1400) * (H - t - b);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Commits now on main by week, 2 November to 14 December 2026' }, host);
  [0, 500, 1000].forEach(v => { el('line', { x1: l, x2: W - r, y1: Y(v), y2: Y(v), stroke: v ? C.hair : C.ink }, svg); txt(svg, l - 7, Y(v) + 3.5, v.toLocaleString('en-US'), { 'text-anchor': 'end', 'font-size': 10.5, fill: C.ink3 }); });
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const lab = w => { const [, m, d] = w.split('-'); return `${M[+m - 1]} ${+d}`; };
  const bars = R.map((w, i) => {
    const x = l + i * bw + bw / 2 - 5, g = el('g', { tabindex: 0, class: 'wk' }, svg);
    el('rect', { x: l + i * bw, y: t, width: bw, height: H - t - b, fill: 'transparent' }, g);
    const rc = el('rect', { x, y: Y(w.c), width: 10, height: Y(0) - Y(w.c), fill: C.ink }, g);
    txt(g, x + 5, Y(w.c) - 5, w.c.toLocaleString('en-US'), { 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink2 });
    txt(g, l + i * bw + bw / 2, H - b + 15, lab(w.w), { 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink3 });
    const show = () => { bars.forEach(o => o.setAttribute('fill', o === rc ? C.loop : C.ink));
      out.innerHTML = `<b>Week of ${lab(w.w)}</b>: ${w.c.toLocaleString('en-US')} commits now on main (merges included), ${w.p} pull requests merged, ${w.i} issues opened.`; };
    g.addEventListener('mouseenter', show); g.addEventListener('focus', show);
    return rc;
  });
  txt(svg, (l + W - r) / 2, H - 4, 'week starting', { 'text-anchor': 'middle', 'font-size': 11, fill: C.ink2 });
}
