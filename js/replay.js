// Figure 5: 11...Qxh2#, replayed from the run's logged joint angles (assets/motion.json, run 20261210_081914) on the long
// arm's CAD meshes (assets/arm.glb, assets/arm_tree.json), drawn as a line drawing on paper, beside the wrist video.
// The scene renders only when the reader scrubs, plays or drags.
const $ = s => document.querySelector(s);
const fig = $('#fig-mate'), canvas = $('#mate-canvas'), video = $('#mate-video'), range = $('#mate-range');
const playBtn = $('#mate-play'), phasesEl = $('#mate-phases');
const out = { t: $('#mr-t'), ph: $('#mr-ph'), tcp: $('#mr-tcp'), q: $('#mr-q') };
const VID0 = 15.6;              // the clip starts at 15.6 s on the run's recorder clock (the clock of events.jsonl)
const motion = await (await fetch('assets/motion.json')).json();
const T0 = motion.t0, DT = motion.dt, NSAMP = motion.q.length, TEND = Math.min(T0 + (NSAMP - 1) * DT, VID0 + 79.9);
const ev = motion.events;
// Phases from the run's events (leave, hover c7, grasp, lift, hover h2, release, home) and its look records
// (hover0 31.0 s, final0 59.2 s, phover0 77.4 s; software chapter, figure of the mate's wrist looks).
const PH = [[T0, 'leave', 'Leaving the rest pose.'],
  [ev.hover_c7, 'look', 'Over c7 at the hover height: the wrist camera finds the board and reads the queen.'],
  [31.0, 'correct', 'Looks and steps: the loop corrects toward the queen and descends, looking again at each level.'],
  [59.2, 'grasp', 'Final look with the jaws around the queen, then the close; the grasp check passes (2.9° short).'],
  [ev.lift, 'carry', 'Lift and carry over the board to h2, clear of the other pieces.'],
  [77.4, 'place', 'Over h2 with the queen held: look, correct, descend.'],
  [ev.release, 'release', 'Release, rise, and the look that measures where the queen landed: 21.9 mm off center.'],
  [ev.home, 'home', 'Back toward the rest pose. Checkmate.']];
const phaseAt = t => { let k = 0; PH.forEach((p, i) => { if (t >= p[0]) k = i; }); return k; };
const sample = (arr, t) => { const f = Math.min(NSAMP - 1.001, Math.max(0, (t - T0) / DT)), i = Math.floor(f), a = f - i; return arr[i].map((v, k) => v + (arr[i + 1][k] - v) * a); };

let t = ev.hover_c7, playing = false, rate = 1, draw = () => {};
const tToR = v => Math.round(1000 * (v - T0) / (TEND - T0)), rToT = r => T0 + (TEND - T0) * r / 1000;

// phase buttons on the scrub track
const btns = PH.map(([pt, name], i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
  b.style.left = (100 * (pt - T0) / (TEND - T0)) + '%';
  b.addEventListener('click', () => { pause(); setT(pt + (i === 0 ? 0 : 0.05)); });
  phasesEl.appendChild(b); return b;
});

function readout() {
  const k = phaseAt(t), q = sample(motion.q, t), p = sample(motion.tcp, t);
  out.t.textContent = `${t.toFixed(1)} s on the run clock`;
  out.ph.textContent = PH[k][2];
  out.tcp.textContent = `x ${p[0].toFixed(0)}, y ${p[1].toFixed(0)}, z ${(p[2] - 26.8).toFixed(0)} mm above the board`;
  out.q.textContent = q.slice(0, 5).map(v => (v * 180 / Math.PI).toFixed(0) + '°').join('  ');
  btns.forEach((b, i) => b.classList.toggle('on', i === k));
}
function setT(v, fromVideo = false) {
  t = Math.min(TEND, Math.max(T0, v));
  range.value = tToR(t);
  if (!fromVideo && video.readyState >= 1) { try { video.currentTime = Math.max(0, t - VID0); } catch (e) {} }
  readout(); draw();
}
range.addEventListener('input', () => { pause(); setT(rToT(+range.value)); });
function play() {
  if (t >= TEND - 0.2) setT(T0);
  playing = true; playBtn.textContent = 'Pause'; playBtn.setAttribute('aria-label', 'Pause');
  video.playbackRate = rate;
  video.play().catch(() => {});
  const tick = () => {
    if (!playing) return;
    if (!video.paused && video.readyState >= 2) setT(VID0 + video.currentTime, true);
    if (t >= TEND - 0.05) { pause(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function pause() { playing = false; video.pause(); playBtn.textContent = 'Play'; playBtn.setAttribute('aria-label', 'Play'); }
playBtn.addEventListener('click', () => (playing ? pause() : play()));
{ // speed
  const sp = document.createElement('button'); sp.type = 'button'; sp.className = 'play'; sp.textContent = '1×'; sp.title = 'Playback speed';
  sp.addEventListener('click', () => { rate = rate === 1 ? 2 : rate === 2 ? 4 : 1; sp.textContent = rate + '×'; video.playbackRate = rate; });
  playBtn.after(sp);
}
video.addEventListener('loadedmetadata', () => { try { video.currentTime = Math.max(0, t - VID0); } catch (e) {} });
video.preload = 'auto';
{ const m = location.hash.match(/t=([\d.]+)/); if (m) t = +m[1]; }
range.value = tToR(t);
readout();

/* ---------- the 3D line drawing (loaded when the figure is near) ---------- */
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
if (!hasGL) { fig.querySelector('.nogl').hidden = false; canvas.style.visibility = 'hidden'; }
else new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); build(); } }, { rootMargin: '600px' }).observe(fig);

async function build() {
  const THREE = await import('../vendor/three-bundle.js');
  const { GLTFLoader } = THREE;
  const tree = await (await fetch('assets/arm_tree.json')).json();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -5, 5);
  const INK = new THREE.Color('#1e1d1a'), INK3 = new THREE.Color('#8a8478'), LOOP = new THREE.Color('#2456a6');
  const fillW = new THREE.MeshBasicMaterial({ color: '#fbf8f1', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const fillS = new THREE.MeshBasicMaterial({ color: '#d9d1c1', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const fillB = new THREE.MeshBasicMaterial({ color: '#6d665a', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const lineM = new THREE.LineBasicMaterial({ color: INK });
  const lineL = new THREE.LineBasicMaterial({ color: INK3 });
  const lineB = new THREE.LineBasicMaterial({ color: '#2b2924' });
  const withEdges = (geo, fill, lm = lineM, thr = 28) => { const g = new THREE.Group(); g.add(new THREE.Mesh(geo, fill)); g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, thr), lm)); return g; };

  // world: x toward the h-file, y up, z toward rank 1 (the person). Board top at y = 0. Meters.
  const SQ = 0.042, sqPos = (f, r) => new THREE.Vector3((f - 3.5) * SQ, 0, -(r - 3.5) * SQ);
  const world = new THREE.Group(); scene.add(world);
  { // board: squares as a texture, the slab as a line drawing
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
    const b = 56, s = (1024 - 2 * b) / 8;
    g.fillStyle = '#f3efe6'; g.fillRect(0, 0, 1024, 1024);
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { g.fillStyle = (f + r) % 2 ? '#cdbfa3' : '#efe9dc'; g.fillRect(b + f * s, b + r * s, s, s); }
    g.strokeStyle = '#1e1d1a'; g.lineWidth = 2; g.strokeRect(b, b, 1024 - 2 * b, 1024 - 2 * b);
    g.fillStyle = '#5b574f'; g.font = '28px "Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) { g.fillText('abcdefgh'[i], b + (i + .5) * s, 1024 - b / 2); g.fillText(String(8 - i), b / 2, b + (i + .5) * s); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const size = 8 * SQ * 1024 / (1024 - 2 * b);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.0002; world.add(top);
    const slab = new THREE.BoxGeometry(size, 0.0268, size); slab.translate(0, -0.0134, 0);
    world.add(withEdges(slab, fillW));
  }
  // pieces: lathe profiles (mm), flat fill and edges
  const prof = {
    P: [[0, 0], [15, 0], [15, 2.5], [12, 4.5], [6, 9], [4.5, 16], [7.5, 18], [7.5, 20], [5.5, 25], [3, 28], [0, 29]],
    R: [[0, 0], [15.5, 0], [15.5, 2.5], [12.5, 5], [8.5, 9], [7, 24], [10, 26], [10, 34], [0, 34]],
    B: [[0, 0], [15.5, 0], [15.5, 2.5], [12, 5], [6, 10], [4.5, 22], [8, 25], [7.5, 33], [4, 40], [0, 43]],
    Q: [[0, 0], [15.5, 0], [15.5, 2.5], [12.5, 5], [7, 10], [5, 26], [10, 32], [9, 38], [11.5, 45], [6, 47], [3, 50], [0, 51]],
    K: [[0, 0], [15.5, 0], [15.5, 2.5], [12.5, 5], [7, 10], [5, 30], [10, 35], [9, 42], [6, 45], [0, 46]],
    N: [[0, 0], [15, 0], [15, 2.5], [12, 5], [8, 8], [7, 14], [3, 24], [6, 34], [0, 36]] };
  const geo = {}; for (const [k, p] of Object.entries(prof)) geo[k] = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r / 1000, y / 1000)), 16);
  const pieces = {};
  'r1b1kb1r/ppq1ppp1/2n5/2Pp2p1/3N4/3BP3/PPP2PP1/R2Q1RK1'.split('/').forEach((row, i) => {   // before 11...Qxh2# (run i had taken the h2 pawn off)
    let f = 0; const rank = 7 - i;
    for (const ch of row) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      const white = ch === ch.toUpperCase(), m = withEdges(geo[ch.toUpperCase()], white ? fillW : fillB, white ? lineM : lineB, 40);
      m.position.copy(sqPos(f, rank)); m.userData.rest = m.position.clone(); world.add(m); pieces['abcdefgh'[f] + (rank + 1)] = m; f++;
    }
  });
  const queen = pieces.c7;
  // arm
  const armRoot = new THREE.Group(); armRoot.matrixAutoUpdate = false; world.add(armRoot);
  { const A = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    const B = new THREE.Matrix4().makeRotationZ(motion.fit.phi).setPosition(motion.fit.tx_mm / 1000, motion.fit.ty_mm / 1000, 0);
    armRoot.matrix.copy(A).multiply(B).premultiply(new THREE.Matrix4().makeTranslation(0, -0.0268, 0)); }
  const groups = tree.map(b => { const g = new THREE.Group(); g.position.set(...b.pos); g.quaternion.set(b.quat[1], b.quat[2], b.quat[3], b.quat[0]); g.userData.q0 = g.quaternion.clone(); return g; });
  const joints = {};
  tree.forEach((b, i) => { if (i === 0) armRoot.add(groups[0]); else groups[b.parent].add(groups[i]); if (b.joint) joints[b.joint] = { g: groups[i], axis: new THREE.Vector3(...b.axis) }; });
  const order = ['shoulder_pan', 'shoulder_lift', 'elbow_flex', 'wrist_flex', 'wrist_roll', 'gripper'];
  await new Promise((res, rej) => new GLTFLoader().load('assets/arm.glb', gltf => {
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const [bn, kind] = o.name.split('|'); const i = tree.findIndex(b => b.name === bn); if (i < 0) return;
      const m = withEdges(o.geometry, kind === 'servo' ? fillS : fillW, lineM, 32);
      groups[i].add(m);
    }); res();
  }, undefined, rej));
  const setPose = q => { order.forEach((n, k) => { const j = joints[n]; if (!j) return; j.g.quaternion.copy(j.g.userData.q0).multiply(new THREE.Quaternion().setFromAxisAngle(j.axis, q[k])); }); armRoot.updateMatrixWorld(true); };
  // jaw-center path, by forward kinematics of the measured angles (board frame, mm; z above the table)
  const P = motion.tcp.map(p => new THREE.Vector3(p[0] / 1000, p[2] / 1000 - 0.0268, -p[1] / 1000));
  const full = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineDashedMaterial({ color: LOOP, dashSize: 0.004, gapSize: 0.003, transparent: true, opacity: 0.55 }));
  full.computeLineDistances(); world.add(full);
  const done = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: LOOP })); world.add(done);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 14, 10), new THREE.MeshBasicMaterial({ color: LOOP })); world.add(dot);
  // target rings on c7 and h2
  [[2, 6], [7, 1]].forEach(([f, r]) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.0185, 0.0198, 48), new THREE.MeshBasicMaterial({ color: LOOP, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.copy(sqPos(f, r)).setY(0.0006); world.add(m); });

  const qz = sample(motion.tcp, ev.grasp)[2] / 1000;   // jaw height at the grasp, mm above the table
  function place() {
    setPose(sample(motion.q, t));
    const tc = sample(motion.tcp, t), rest = queen.userData.rest, h2 = sqPos(7, 1);
    if (t < ev.grasp) queen.position.copy(rest);
    else if (t <= ev.release) {
      const g0 = sample(motion.tcp, ev.grasp), a = Math.min(1, (t - ev.grasp) / 0.5), e = a * a * (3 - 2 * a);
      queen.position.set(tc[0] / 1000 + (rest.x - g0[0] / 1000) * (1 - e), Math.max(0, tc[2] / 1000 - qz), -tc[1] / 1000 + (rest.z + g0[1] / 1000) * (1 - e));
    } else {   // the logged landing: 21.9 mm toward the g-file from the center of h2
      const r = sample(motion.tcp, ev.release), a = Math.min(1, (t - ev.release) / 0.4), e = a * a * (3 - 2 * a);
      const land = h2.clone().add(new THREE.Vector3(-0.02191, 0, -0.00009));
      queen.position.set(r[0] / 1000 + (land.x - r[0] / 1000) * e, Math.max(0, r[2] / 1000 - qz) * (1 - e), -r[1] / 1000 + (land.z + r[1] / 1000) * e);
    }
    const n = Math.max(0, Math.min(P.length, Math.round((t - T0) / DT) + 1));
    done.geometry.setDrawRange(0, n);
    dot.position.set(tc[0] / 1000, tc[2] / 1000 - 0.0268, -tc[1] / 1000);
  }
  // view: drag to orbit around the board
  let az = 0.78, el = 0.42, zoom = 1;
  const target = new THREE.Vector3(0.0, 0.11, -0.17);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false);
    const span = 0.30 / zoom, asp = w / h; cam.left = -span * asp; cam.right = span * asp; cam.top = span; cam.bottom = -span; cam.updateProjectionMatrix();
  }
  function render() {
    cam.position.set(target.x + Math.sin(az) * Math.cos(el), target.y + Math.sin(el), target.z + Math.cos(az) * Math.cos(el)); cam.lookAt(target);
    place(); renderer.render(scene, cam);
  }
  let queued = false;
  draw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; render(); }); };
  new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; az -= (e.clientX - drag.x) * 0.008; el = Math.max(0.08, Math.min(1.45, el + (e.clientY - drag.y) * 0.006)); drag = { x: e.clientX, y: e.clientY }; draw(); });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom = Math.max(0.6, Math.min(3, zoom * (e.deltaY < 0 ? 1.1 : 0.9))); resize(); draw(); }, { passive: false });
  resize(); draw();
  window.__mate = { setT, get t() { return t; } };
}
