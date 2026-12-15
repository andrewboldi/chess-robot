// Long-arm project site. Three.js scene: real arm meshes + measured joint angles (Dec 10 2026, move 11, Qxh2#).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const S = window.SITE || {};

/* ---------- non-3D bits first (work without WebGL) ---------- */
(function media() {
  const v = $('#video-slot');
  if (v && (S.youtube || S.mp4)) {
    v.innerHTML = S.youtube
      ? `<iframe src="https://www.youtube-nocookie.com/embed/${S.youtube}" title="Explainer video" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>`
      : `<video src="${S.mp4}" controls preload="none"></video>`;
  }
  const p = $('#paper-slot');
  if (p && S.paper) p.innerHTML = `<a class="paper-link" href="${S.paper}"><b>Paper (PDF)</b><span>4-page workshop-style write-up</span><em style="color:var(--amber);font:11px var(--mono);letter-spacing:.2em">OPEN &#8599;</em></a>`;
  const c = $('#clips');
  if (c && S.clips && S.clips.length) {
    c.innerHTML = S.clips.map(k => k.src.match(/\.(mp4|webm)$/i)
      ? `<figure><video src="${k.src}" ${k.poster ? `poster="${k.poster}"` : ''} controls muted playsinline preload="none" loading="lazy"></video><figcaption class="fine">${k.title || ''}</figcaption></figure>`
      : `<figure><img src="${k.src}" alt="${k.title || ''}" loading="lazy"><figcaption class="fine">${k.title || ''}</figcaption></figure>`).join('');
  }
  const reach = $('.reach'), img = $('#reach-img');
  const counts = { 35: [48, 64], 45: [36, 64], 50: [28, 64], 57: [24, 64] };
  $$('.seg button').forEach(b => b.addEventListener('click', () => {
    $$('.seg button').forEach(x => x.classList.toggle('on', x === b));
    const [s, l] = counts[b.dataset.mm];
    const bars = $$('.reach-bars > div');
    bars[0].querySelector('u').style.setProperty('--w', (s / 64 * 100) + '%'); bars[0].querySelector('b').textContent = s + ' / 64';
    bars[1].querySelector('u').style.setProperty('--w', (l / 64 * 100) + '%'); bars[1].querySelector('b').textContent = l + ' / 64';
    $('.reach-h span').textContent = `squares ${b.dataset.mm} mm · grasp from above (≤15° tilt)`;
    reach.classList.add('show-img');
  }));
  const tog = document.createElement('button'); tog.type = 'button'; tog.textContent = 'show the grids'; tog.onclick = () => { reach.classList.toggle('show-img'); tog.textContent = reach.classList.contains('show-img') ? 'hide the grids' : 'show the grids'; };
  $('.seg').appendChild(tog);
  // nav / mode classes
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) {
      document.body.classList.toggle('right-mode', e.target.id === 'arm');
      document.body.classList.toggle('dim-mode', e.target.classList.contains('dim'));
    }
  }), { threshold: .35 });
  $$('.screen').forEach(s => io.observe(s));
})();

const hasGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
if (!hasGL) { document.body.classList.add('ready'); document.body.classList.add('dim-mode'); throw new Error('no webgl'); }

const THREE = await import('./vendor/three-bundle.js');
const { GLTFLoader, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, RoomEnvironment } = THREE;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 820px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);

/* ---------- renderer ---------- */
const canvas = $('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio, mobile ? 1.5 : 2);
renderer.setPixelRatio(dpr);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070d);
scene.fog = new THREE.FogExp2(0x05070d, .55);
const camera = new THREE.PerspectiveCamera(40, 1, .02, 20);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .35;
scene.add(new THREE.HemisphereLight(0x6fa8ff, 0x0a0f1a, .5));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(.6, 1.2, .8); scene.add(key);
const rim = new THREE.PointLight(0x5de6ff, 1.2, 2.2); rim.position.set(-.5, .5, -.6); scene.add(rim);

let composer = null, bloom = null;
function buildComposer() {
  const size = new THREE.Vector2(); renderer.getSize(size);
  composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr); composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), .32, .45, .95);
  composer.addPass(bloom); composer.addPass(new OutputPass());
}
if (!mobile) buildComposer();
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); }
}
addEventListener('resize', resize); resize();
const navEl = document.querySelector('.nav'); const navUpd = () => navEl.classList.toggle('scrolled', scrollY > innerHeight * .5); addEventListener('scroll', navUpd, { passive: true }); navUpd();

/* ---------- board frame (metres). x: a->h files, z: toward rank 1 (the human), y: up. top of board = y 0 ---------- */
const SQ = .042, N = 8, HALF = SQ * N / 2;
const sqPos = (f, r) => new THREE.Vector3((f - 3.5) * SQ, 0, -(r - 3.5) * SQ); // f 0..7 (a..h), r 0..7 (rank 1..8)
const world = new THREE.Group(); scene.add(world);

// floor: polar grid
{
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t;
      void main(){float d=length(p);vec2 g=abs(fract(p*10.-.5)-.5)/fwidth(p*10.);float l=1.-min(min(g.x,g.y),1.);
      float ring=smoothstep(.012,0.,abs(fract(d*3.)-.5)-.49)*.0;
      float pulse=smoothstep(.04,0.,abs(mod(d-t*.35,1.2)-.0));
      float a=(l*.22+pulse*.5)*smoothstep(1.6,.1,d);
      gl_FragColor=vec4(vec3(.25,.8,1.)*a*1.6,a);}`
  });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), m);
  fl.rotation.x = -Math.PI / 2; fl.position.y = -.0268; world.add(fl); world.userData.floor = m;
}

// board
const boardTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  const b = 64, s = (1024 - 2 * b) / 8;
  g.fillStyle = '#060b16'; g.fillRect(0, 0, 1024, 1024);
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    g.fillStyle = (f + r) % 2 ? '#27406b' : '#101c33'; g.fillRect(b + f * s, b + r * s, s, s);
  }
  g.strokeStyle = 'rgba(93,230,255,.9)'; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(b + i * s, b); g.lineTo(b + i * s, 1024 - b); g.moveTo(b, b + i * s); g.lineTo(1024 - b, b + i * s); g.stroke(); }
  g.strokeRect(b - 6, b - 6, 1024 - 2 * b + 12, 1024 - 2 * b + 12);
  g.fillStyle = 'rgba(93,230,255,.85)'; g.font = '600 30px ui-monospace,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) { g.fillText('abcdefgh'[i], b + (i + .5) * s, 1024 - b / 2); g.fillText(String(8 - i), b / 2, b + (i + .5) * s); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const bw = HALF + .021 * 2 * (64 / (1024 - 128)) * 1.0;
const boardSize = HALF * 2 * 1024 / (1024 - 128);
{
  const top = new THREE.Mesh(new THREE.PlaneGeometry(boardSize, boardSize), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false, color: 0xcfe9ff }));
  top.rotation.x = -Math.PI / 2; top.position.y = .0003; world.add(top);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(boardSize, .025, boardSize), new THREE.MeshStandardMaterial({ color: 0x0a1222, roughness: .5, metalness: .6 }));
  slab.position.y = -.0127; world.add(slab);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry), new THREE.LineBasicMaterial({ color: new THREE.Color(.2, 1.3, 1.8) }));
  edge.position.copy(slab.position); world.add(edge);
  // scan sheet
  const sm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 }, on: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t;uniform float on;
      void main(){float y=fract(t*.35);float d=abs(u.y-y);float a=exp(-d*60.)*1.5+exp(-d*10.)*.15*step(u.y,y);
      a+=.05*step(.5,fract(u.y*160.));gl_FragColor=vec4(vec3(.3,1.,1.5)*a*on,a*on);}`
  });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(boardSize, boardSize), sm);
  sc.rotation.x = -Math.PI / 2; sc.position.y = .002; world.add(sc); world.userData.scan = sm;
}

/* ---------- pieces (procedural lathe) ---------- */
const prof = {
  P: [[0, 0], [15, 0], [15, 2.5], [12, 4.5], [6, 9], [4.5, 16], [7.5, 18], [7.5, 20], [5.5, 25], [3, 28], [0, 29]],
  R: [[0, 0], [15.5, 0], [15.5, 2.5], [12.5, 5], [8.5, 9], [7, 24], [10, 26], [10, 34], [7.5, 34], [7.5, 31], [0, 31]],
  B: [[0, 0], [15.5, 0], [15.5, 2.5], [12, 5], [6, 10], [4.5, 22], [8, 25], [7.5, 33], [4, 40], [0, 43]],
  Q: [[0, 0], [15.5, 0], [15.5, 2.5], [12.5, 5], [7, 10], [5, 26], [10, 32], [9, 38], [11.5, 45], [6, 47], [3, 50], [0, 51]],
  K: [[0, 0], [15.5, 0], [15.5, 2.5], [12.5, 5], [7, 10], [5, 30], [10, 35], [9, 42], [6, 45], [0, 46]],
  N: [[0, 0], [15, 0], [15, 2.5], [12, 5], [8, 8], [7, 14], [0, 14]],
};
const geoCache = {};
function pieceGeo(t) {
  if (geoCache[t]) return geoCache[t];
  const pts = prof[t].map(([r, y]) => new THREE.Vector2(r / 1000, y / 1000));
  let g = new THREE.LatheGeometry(pts, 28);
  const extra = [];
  if (t === 'K') { // cross
    const a = new THREE.BoxGeometry(.004, .014, .004); a.translate(0, .053, 0);
    const b2 = new THREE.BoxGeometry(.011, .004, .004); b2.translate(0, .054, 0); extra.push(a, b2);
  }
  if (t === 'R') { for (let i = 0; i < 4; i++) { const c = new THREE.BoxGeometry(.004, .004, .0035); c.translate(.0085 * Math.cos(i * Math.PI / 2), .0365, .0085 * Math.sin(i * Math.PI / 2)); extra.push(c); } }
  if (t === 'N') {
    const sh = new THREE.Shape([[-8, 13], [-9, 28], [-5, 40], [2, 44], [11, 36], [14, 31], [8, 28], [4, 30], [6, 21], [9, 13]].map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)));
    const e = new THREE.ExtrudeGeometry(sh, { depth: .009, bevelEnabled: false }); e.translate(0, 0, -.0045); e.rotateY(-Math.PI / 2); extra.push(e);
  }
  extra.forEach(e => { g = mergeSimple(g, e); });
  geoCache[t] = g; return g;
}
function mergeSimple(a, b) { // merge two non-indexed copies
  const A = a.index ? a.toNonIndexed() : a, B = b.index ? b.toNonIndexed() : b;
  const g = new THREE.BufferGeometry();
  const pa = A.attributes.position.array, pb = B.attributes.position.array;
  const p = new Float32Array(pa.length + pb.length); p.set(pa); p.set(pb, pa.length);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
const matW = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, roughness: .3, metalness: .25, emissive: 0x0d3550, emissiveIntensity: .25 });
const matB = new THREE.MeshStandardMaterial({ color: 0x1d2640, roughness: .28, metalness: .5, emissive: 0x0a2c66, emissiveIntensity: 1.1 });
const pieces = {}; // 'c7' -> mesh
const piecesGroup = new THREE.Group(); world.add(piecesGroup);
const FEN = 'r1b1kb1r/ppq1ppp1/2n5/2Pp2p1/3N4/3BP3/PPP2PP1/R2Q1RK1'; // position before Qxh2# (the h2 pawn had already been removed)
FEN.split('/').forEach((row, i) => {
  let f = 0; const rank = 7 - i;
  for (const ch of row) {
    if (/\d/.test(ch)) { f += +ch; continue; }
    const white = ch === ch.toUpperCase(), t = ch.toUpperCase();
    const m = new THREE.Mesh(pieceGeo(t), white ? matW : matB);
    m.position.copy(sqPos(f, rank)); if (t === 'N') m.rotation.y = white ? 0 : Math.PI;
    m.userData = { rest: m.position.clone(), type: t, white };
    piecesGroup.add(m); pieces['abcdefgh'[f] + (rank + 1)] = m; f++;
  }
});
const queen = pieces.c7, king = pieces.g1;

/* ---------- arm ---------- */
const armRoot = new THREE.Group(); armRoot.matrixAutoUpdate = false; world.add(armRoot);
const joints = {}; let tcpMark;
const motion = await (await fetch('assets/motion.json')).json();
const tree = await (await fetch('assets/arm_tree.json')).json();
{ // mujoco z-up -> three y-up, then board-frame yaw + offset (fit from the logged grasp/release squares)
  const A = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const Bm = new THREE.Matrix4().makeRotationZ(motion.fit.phi).setPosition(motion.fit.tx_mm / 1000, motion.fit.ty_mm / 1000, 0);
  armRoot.matrix.copy(A).multiply(Bm); armRoot.matrix.premultiply(new THREE.Matrix4().makeTranslation(0, -.0268, 0));
  armRoot.matrixWorldNeedsUpdate = true;
}
const groups = tree.map(b => { const g = new THREE.Group(); g.name = b.name; g.position.set(...b.pos); g.quaternion.set(b.quat[1], b.quat[2], b.quat[3], b.quat[0]); g.userData.q0 = g.quaternion.clone(); return g; });
tree.forEach((b, i) => { if (i === 0) armRoot.add(groups[0]); else groups[b.parent].add(groups[i]); if (b.joint) joints[b.joint] = { g: groups[i], axis: b.axis }; });
const jointOrder = ['shoulder_pan', 'shoulder_lift', 'elbow_flex', 'wrist_flex', 'wrist_roll', 'gripper'];
const linkMat = new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: .5, metalness: .1, emissive: 0x16324a, emissiveIntensity: .35 });
const servoMat = new THREE.MeshStandardMaterial({ color: 0x20232c, roughness: .4, metalness: .6 });
const armDone = new Promise(res => new GLTFLoader().load('assets/arm.glb', gltf => {
  const nodes = []; gltf.scene.traverse(o => { if (o.isMesh) nodes.push(o); });
  nodes.forEach(o => {
    const [bn, kind] = o.name.split('|');
    const i = tree.findIndex(b => b.name === bn); if (i < 0) return;
    o.geometry.computeVertexNormals(); o.material = kind === 'servo' ? servoMat : linkMat;
    o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); o.matrixAutoUpdate = true;
    groups[i].add(o.clone());
  });
  res();
}));
await armDone;
{ // tcp marker (the gripperframe site)
  const gi = tree.findIndex(b => b.name === 'gripper');
  tcpMark = new THREE.Object3D(); tcpMark.position.set(-.0079, -.000218, -.0981274); groups[gi].add(tcpMark);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(.003, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 3, 3.6) }));
  tcpMark.add(glow); tcpMark.userData.glow = glow;
}
function setPose(q) {
  jointOrder.forEach((n, k) => { const j = joints[n]; if (!j) return; const a = j.axis; const r = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(a[0], a[1], a[2]), q[k]); j.g.quaternion.copy(j.g.userData.q0).multiply(r); });
  armRoot.updateMatrixWorld(true);
}

/* ---------- motion timeline ---------- */
// scroll-progress -> real log time (seconds): compress the long wrist-camera jogging, keep grasp and place readable
const KN = [[0, 15.5], [.10, 25], [.30, 57], [.40, 61.8], [.52, 67.2], [.72, 83.5], [.80, 86.5], [.92, 92.5], [1, 102.5]];
function timeAt(p) { p = Math.min(1, Math.max(0, p)); for (let i = 1; i < KN.length; i++) if (p <= KN[i][0]) { const [p0, t0] = KN[i - 1], [p1, t1] = KN[i]; return t0 + (t1 - t0) * (p - p0) / (p1 - p0); } return KN[KN.length - 1][1]; }
const PH = [[15.5, 'Leaving the rest pose'], [25, 'Hovering over c7: the wrist camera looks at the queen and nudges the arm until it is centred'], [57.5, 'Down onto the queen, jaw closing'], [62.5, 'Lifting the queen; the gripper reads closed on a piece'], [67.5, 'Carrying it over the board to h2, clear of every other piece'], [83.5, 'Set down and released; the camera measures where it landed'], [92, 'Back to the rest pose']];
const jointsUI = $('#joints');
const JN = ['shoulder pan', 'shoulder lift', 'elbow', 'wrist flex', 'wrist roll', 'gripper'];
const RG = jointOrder.map(n => { const b = tree.find(x => x.joint === n); return b.range; });
jointsUI.innerHTML = JN.map((n, i) => `<div class="j"><span>${n}</span><div class="bar"><i id="jd${i}"></i></div><b id="jv${i}">0</b></div>`).join('');
const jd = JN.map((_, i) => $('#jd' + i)), jv = JN.map((_, i) => $('#jv' + i));
const mateEl = $('#mate'), phaseEl = $('#phase'), clockEl = $('#clock');
const T0 = motion.t0, DT = motion.dt, NS = motion.q.length;
function sampleQ(t) { const f = Math.min(NS - 1.001, Math.max(0, (t - T0) / DT)), i = Math.floor(f), a = f - i; return motion.q[i].map((v, k) => v + (motion.q[i + 1][k] - v) * a); }
function sampleTcp(t) { const f = Math.min(NS - 1.001, Math.max(0, (t - T0) / DT)), i = Math.floor(f), a = f - i; return motion.tcp[i].map((v, k) => v + (motion.tcp[i + 1][k] - v) * a); }
const ev = motion.events, qy0 = sampleTcp(ev.grasp)[2] / 1000;
let shownP = -1, lastPhase = '';
const trail = (() => {
  const pts = []; for (let i = 0; i < NS; i += 3) { const p = motion.tcp[i]; pts.push(new THREE.Vector3(p[0] / 1000, p[2] / 1000 - .0268, -p[1] / 1000)); }
  const g = new THREE.BufferGeometry().setFromPoints(pts); g.setDrawRange(0, 0);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(.3, 2, 2.4), transparent: true, opacity: .9 })); l.frustumCulled = false; world.add(l); l.userData.n = pts.length; l.userData.ts = pts.map((_, i) => T0 + i * 3 * DT); return l;
})();
function applyMove(p) {
  const t = timeAt(p), q = sampleQ(t); setPose(q);
  const tc = sampleTcp(t); // board-frame mm
  // queen rides in the gripper from the logged grasp to the logged release, then settles onto h2
  const h2 = sqPos(7, 1);
  if (t < ev.grasp) queen.position.copy(pieces.c7.userData.rest);
  else if (t <= ev.release) { // the closing jaws centre the piece: ease from its resting spot into the gripper over 0.5 s
    const g0 = sampleTcp(ev.grasp), a = Math.min(1, (t - ev.grasp) / .5), e = a * a * (3 - 2 * a), rs = pieces.c7.userData.rest;
    const ox = (rs.x - g0[0] / 1000) * (1 - e), oz = (rs.z + g0[1] / 1000) * (1 - e);
    queen.position.set(tc[0] / 1000 + ox, Math.max(0, tc[2] / 1000 - qy0), -tc[1] / 1000 + oz);
  }
  else {
    const r = sampleTcp(ev.release), a = Math.min(1, (t - ev.release) / .4), e = a * a * (3 - 2 * a);
    queen.position.set(r[0] / 1000 + (h2.x - r[0] / 1000) * e, Math.max(0, r[2] / 1000 - qy0) * (1 - e), -r[1] / 1000 + (h2.z + r[1] / 1000) * e);
  }
  const held = t >= ev.grasp && t <= ev.release;
  // the logged placement is a few mm off-centre: show the queen on the square once released
  const mated = t >= ev.release + 1;
  mateEl.classList.toggle('on', mated && p < .985);
  king.material = mated ? matKingMate : matW;
  // trail
  let n = 0; const ts = trail.userData.ts; while (n < ts.length && ts[n] <= t) n++; trail.geometry.setDrawRange(0, n);
  trail.visible = t > 25 && p > 0 && p < .995;
  // HUD
  q.forEach((v, k) => { jv[k].textContent = (v * 180 / Math.PI).toFixed(0) + '°'; const [lo, hi] = RG[k]; jd[k].style.left = (100 * (v - lo) / (hi - lo)) + '%'; });
  clockEl.textContent = 't+' + (t - 15.5).toFixed(0).padStart(2, '0') + 's';
  let ph = PH[0][1]; for (const [pt, tx] of PH) if (t >= pt) ph = tx; if (ph !== lastPhase) { phaseEl.textContent = ph; lastPhase = ph; }
  moveFocus.set(tc[0] / 1000, tc[2] / 1000 - .0268 + .02, -tc[1] / 1000);
  tcpMark.userData.glow.scale.setScalar(held ? 1.6 : 1);
}
const matKingMate = matW.clone(); matKingMate.emissive = new THREE.Color(1.6, .12, .2); matKingMate.emissiveIntensity = 1;
const moveFocus = new THREE.Vector3();

/* ---------- pipeline highlights ---------- */
const hl = new THREE.Group(); world.add(hl);
const mkRing = (c, r = .02) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * .8, r, 40), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: .9 })); m.rotation.x = -Math.PI / 2; m.position.y = .003; return m; };
const dots = new THREE.Group(); Object.values(pieces).forEach(p => { const r = mkRing(new THREE.Color(.2, 2.4, 1.6), .019); r.position.x = p.userData.rest.x; r.position.z = p.userData.rest.z; dots.add(r); }); dots.visible = false; hl.add(dots);
const frus = (() => { const g = new THREE.ConeGeometry(.26, .55, 4, 1, true); g.translate(0, -.275, 0); g.rotateY(Math.PI / 4); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2ab8ff, wireframe: true, transparent: true, opacity: .25 })); m.position.set(0, .62, 0); m.visible = false; hl.add(m); return m; })();
const arrow = (() => { const a = sqPos(2, 6), b = sqPos(7, 1); const mid = a.clone().add(b).multiplyScalar(.5); mid.y = .09; const c = new THREE.QuadraticBezierCurve3(a.clone().setY(.004), mid, b.clone().setY(.004)); const g = new THREE.TubeGeometry(c, 60, .0016, 6); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, .2) })); m.visible = false; hl.add(m); return m; })();
const fenSprites = (() => { const gp = new THREE.Group(); Object.entries(pieces).forEach(([sq, p]) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#5de6ff'; g.font = '600 40px ui-monospace,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; const ch = p.userData.type === 'N' ? 'N' : p.userData.type; g.fillText(p.userData.white ? ch : ch.toLowerCase(), 32, 34); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false })); s.scale.setScalar(.026); s.position.copy(p.userData.rest); s.position.y = .075; gp.add(s); }); gp.visible = false; hl.add(gp); return gp; })();
const wristRing = mkRing(new THREE.Color(2.4, 2.4, .4), .021); wristRing.position.copy(sqPos(7, 1)); wristRing.visible = false; hl.add(wristRing);
function setStep(s) {
  dots.visible = frus.visible = s === 1; fenSprites.visible = s === 2; arrow.visible = s === 3;
  world.userData.scan.uniforms.on.value = s === 1 ? 1 : 0;
  wristRing.visible = s === 5; hl.userData.s = s;
}

/* ---------- camera rig driven by scroll ---------- */
const poses = $$('[data-cam]').map(el => { const v = el.dataset.cam.trim().split(/\s+/).map(Number); return { el, pos: new THREE.Vector3(v[0], v[1], v[2]), tgt: new THREE.Vector3(v[3], v[4], v[5]), fov: v[6] || 40, off: parseFloat(el.dataset.off || 0) }; });
const moveEl = $('#move'), steps = $$('.step');
const mvKeys = [ // camera keyframes through the pinned move, keyed by scroll progress
  [0, [.75, .55, .85], [0, .09, -.2]], [.12, [.55, .42, .55], [-.02, .09, -.14]], [.38, [.34, .24, .22], [-.063, .06, -.115]],
  [.55, [.5, .42, .5], [.04, .07, -.05]], [.74, [.22, .3, .42], [.147, .04, .08]], [.9, [.72, .55, .8], [0, .09, -.15]], [1, [.62, .42, .78], [-.02, .07, -.2]]];
const camPos = new THREE.Vector3(.62, .42, .78), camTgt = new THREE.Vector3(0, .07, -.2); let camFov = 38;
const tp = new THREE.Vector3(), tt = new THREE.Vector3();
const ss = x => x * x * (3 - 2 * x);
let mouse = { x: 0, y: 0 }, drag = { x: 0, y: 0, vx: 0, vy: 0, on: false };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; if (drag.on) { drag.x += (e.movementX || 0) * .004; drag.y = Math.max(-.5, Math.min(.5, drag.y + (e.movementY || 0) * .003)); } });
canvas.addEventListener('pointerdown', () => { drag.on = true; }); addEventListener('pointerup', () => { drag.on = false; });
let moveP = 0, autoplay = false;
function scrollState() {
  const vh = innerHeight, y = scrollY;
  const r = moveEl.getBoundingClientRect(); const span = r.height - vh;
  moveP = Math.min(1, Math.max(0, -r.top / span));
  const inMove = r.top <= vh * .6 && r.bottom >= vh * .4;
  let tpos, ttgt, tfov, toff = 0, toffY = 0;
  if (-r.top > -vh * .6 && r.bottom > vh * .4 && r.top < vh * .6) { // pinned region (blend in/out)
    let i = 1; while (i < mvKeys.length - 1 && moveP > mvKeys[i][0]) i++;
    const [p0, a0, b0] = mvKeys[i - 1], [p1, a1, b1] = mvKeys[i]; const u = ss(Math.min(1, Math.max(0, (moveP - p0) / (p1 - p0))));
    tpos = tp.set(a0[0] + (a1[0] - a0[0]) * u, a0[1] + (a1[1] - a0[1]) * u, a0[2] + (a1[2] - a0[2]) * u);
    ttgt = tt.set(b0[0] + (b1[0] - b0[0]) * u, b0[1] + (b1[1] - b0[1]) * u, b0[2] + (b1[2] - b0[2]) * u);
    // gently follow the gripper during grasp/carry
    const f = Math.sin(Math.PI * Math.min(1, Math.max(0, (moveP - .3) / .5))) * .5; ttgt.lerp(moveFocus, f);
    tfov = 38; toffY = .07;
  } else {
    // between content sections: interpolate poses by section centres
    const c = y + vh / 2; let a = poses[0], b = poses[poses.length - 1], u = 0;
    const mids = poses.map(p => { const rr = p.el.getBoundingClientRect(); return rr.top + scrollY + rr.height / 2; });
    if (c <= mids[0]) { a = b = poses[0]; } else if (c >= mids[mids.length - 1]) { a = b = poses[poses.length - 1]; } else {
      let i = 1; while (mids[i] < c) i++; a = poses[i - 1]; b = poses[i]; u = ss((c - mids[i - 1]) / (mids[i] - mids[i - 1]));
    }
    tpos = tp.copy(a.pos).lerp(b.pos, u); ttgt = tt.copy(a.tgt).lerp(b.tgt, u); tfov = a.fov + (b.fov - a.fov) * u; toff = a.off + (b.off - a.off) * u;
  }
  // which pipeline step is centred?
  let cs = 0; steps.forEach(el => { const rr = el.getBoundingClientRect(); if (rr.top < vh * .6 && rr.bottom > vh * .4) cs = +el.dataset.step; });
  if (hl.userData.s !== cs) setStep(cs);
  return { tpos, ttgt, tfov, toff, toffY };
}

/* ---------- particles ---------- */
const parts = (() => {
  const n = mobile ? 260 : 700, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - .5) * 2.4; a[i * 3 + 1] = Math.random() * 1.2; a[i * 3 + 2] = (Math.random() - .5) * 2.4 - .2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const dc = document.createElement('canvas'); dc.width = dc.height = 32; const dg = dc.getContext('2d'); const gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: .008, map: new THREE.CanvasTexture(dc), color: new THREE.Color(.5, 1.6, 2), transparent: true, opacity: .5, depthWrite: false, sizeAttenuation: true }));
  scene.add(p); return p;
})();

/* ---------- loop ---------- */
$('#play').addEventListener('click', () => { autoplay = !autoplay; $('#play').innerHTML = autoplay ? '&#10073;&#10073; pause' : '&#9654; autoplay'; if (autoplay) { const r = moveEl.getBoundingClientRect(); const span = r.height - innerHeight; autoplay = { start: performance.now(), from: Math.max(0, Math.min(1, -r.top / span)), span, top: scrollY + r.top }; autoplay.from = autoplay.from > .97 ? 0 : autoplay.from; } });
$('#reset').addEventListener('click', () => { autoplay = false; $('#play').innerHTML = '&#9654; autoplay'; scrollTo({ top: moveEl.offsetTop + 2, behavior: 'smooth' }); });
addEventListener('wheel', () => { if (autoplay) { autoplay = false; $('#play').innerHTML = '&#9654; autoplay'; } }, { passive: true });
addEventListener('touchstart', () => { if (autoplay) { autoplay = false; $('#play').innerHTML = '&#9654; autoplay'; } }, { passive: true });

const clock = new THREE.Clock(); let frames = 0, acc = 0, slow = 0, dead = false;
const idleOrbit = { a: 0 }; let voX = 0, voY = 0, lastVo = [9, 9];
let visible = true; document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
function frame() {
  requestAnimationFrame(frame);
  if (!visible) return;
  const dt = Math.min(.1, clock.getDelta()), t = clock.elapsedTime;
  if (autoplay && autoplay.start) { const p = autoplay.from + (performance.now() - autoplay.start) / 1000 / 40; if (p >= 1) { autoplay = false; $('#play').innerHTML = '&#9654; autoplay'; } else scrollTo({ top: autoplay.top + p * autoplay.span, behavior: 'instant' }); }
  const { tpos, ttgt, tfov, toff, toffY } = scrollState();
  if (Math.abs(moveP - shownP) > 1e-5 || shownP < 0) { applyMove(moveP); shownP = moveP; }
  world.userData.floor.uniforms.t.value = t; world.userData.scan.uniforms.t.value = t;
  parts.rotation.y = t * .01;
  const k = 1 - Math.exp(-dt * (reduce ? 20 : 5));
  camPos.lerp(tpos, k); camTgt.lerp(ttgt, k); camFov += (tfov - camFov) * k;
  // idle orbit on the hero, plus pointer parallax and drag
  const heroish = scrollY < innerHeight * .8 && !reduce; if (heroish) idleOrbit.a = Math.sin(t * .15) * .35;
  const off = camPos.clone().sub(camTgt); if (camera.aspect < 1.2) off.multiplyScalar(1 + (1.2 - camera.aspect) * .95); const ang = (heroish ? idleOrbit.a : 0) + mouse.x * -.12 + drag.x; const cs = Math.cos(ang), sn = Math.sin(ang);
  const ox = off.x * cs + off.z * sn, oz = -off.x * sn + off.z * cs; off.x = ox; off.z = oz; off.y += mouse.y * .06 - drag.y * .25;
  camera.position.copy(camTgt).add(off); camera.lookAt(camTgt);
  const wide = innerWidth > 900, tx = wide ? toff : 0, ty = wide ? toffY : 0;
  voX += (tx - voX) * k; voY += (ty - voY) * k;
  if (Math.abs(camera.fov - camFov) > .01 || Math.abs(voX - lastVo[0]) > 1e-4 || Math.abs(voY - lastVo[1]) > 1e-4) {
    camera.fov = camFov; lastVo = [voX, voY];
    if (Math.abs(voX) > 1e-3 || Math.abs(voY) > 1e-3) camera.setViewOffset(innerWidth, innerHeight, voX * innerWidth, voY * innerHeight, innerWidth, innerHeight); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  drag.x *= drag.on ? 1 : .985; drag.y *= drag.on ? 1 : .985;
  // hover pulse on the highlighted rings
  hl.children.forEach(c => { if (c.isMesh && c.geometry.type === 'RingGeometry') c.material.opacity = .6 + .4 * Math.sin(t * 4); });
  dots.children.forEach(c => c.material.opacity = .5 + .4 * Math.sin(t * 3 + c.position.x * 20));
  (composer ? composer.render() : renderer.render(scene, camera));
  // adaptive quality
  acc += dt; frames++;
  if (frames === 90) { const avg = acc / frames; if (avg > .034 && dpr > 1) { dpr = Math.max(1, dpr - .5); renderer.setPixelRatio(dpr); resize(); } else if (avg > .034 && composer && !mobile) { composer = null; } frames = 0; acc = 0; }
}
requestAnimationFrame(() => { document.body.classList.add('ready'); frame(); });
window.__site = { renderer, scene, camera, queen, tcpMark, timeAt, pieces, ev: motion.events };
