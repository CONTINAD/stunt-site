/* Hero, one continuous shot: a giant extruded STUNT stands in the bay, a drone fleet idles over the skyline.
   Scroll flies the camera low over the letters into the show: grid -> ticker -> coin (the fee) -> ballot (the vote)
   -> plane towing a banner, then tilts up as the fleet climbs away. RGB split appears only with fast scroll. */
import * as THREE from 'three';
import G from './glyphs.js';

const S = window.STAGE;
const cv = document.getElementById('swarm');
const hero = document.getElementById('hero');
const plate = document.querySelector('.hero-plate');
const hud = document.getElementById('dronecount');
const isMob = () => innerWidth < 800;
const MOB = isMob();
const N = MOB ? 1900 : 4200;
const PLATE = { w: 2048, h: 1143, water: 0.672, skyTop: 0.535 };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: !MOB, powerPreference: 'high-performance' }); }
catch (e) { cv.remove(); document.documentElement.classList.add('no-gl'); window.dispatchEvent(new Event('stunt:gl')); throw e; }
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.autoClear = false;
const gl = renderer.getContext();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 600);
camera.position.set(0, 0, 20);
const TAN = Math.tan(THREE.MathUtils.degToRad(17.5));
const VH = 2 * 20 * TAN;

/* depths: the fleet flies far out over the bay; the letters stand close in the water */
const ZF = -30;             // formation plane
const CHZ = 6;              // camera z while the show plays (formations are sized for this distance)
const DS = (CHZ - ZF) / 20; // formation-plane scale vs the z=0 plane seen from the rest camera
const ZH = 6;               // headline front face
const ZP = -80;             // where the skyline plate "is", for parallax

let W = 1, H = 1, K = 1, waterY = 0;
const pos = new Float32Array(N * 3);
const alpha = new Float32Array(N);
const seed = new Float32Array(N);
const col = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  seed[i] = Math.random();
  const gold = Math.random() < 0.16;
  col.set(gold ? [1.0, 0.78, 0.36] : [1.0, 0.95, 0.86], i * 3);
}
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
geo.setAttribute('aA', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));

const vert = /* glsl */`
  attribute float aA; attribute float aSeed; attribute vec3 aCol;
  uniform float uTime, uSize, uMirror, uWaterY, uPR;
  varying float vA; varying vec3 vCol;
  void main(){
    vec3 p = position;
    float tw = 0.78 + 0.22 * sin(uTime * 2.6 + aSeed * 60.0);
    float below = 0.0;
    if (uMirror > 0.5) {
      below = step(uWaterY, p.y);
      p.y = 2.0 * uWaterY - p.y;
      p.x += sin(uTime * 1.7 + p.y * 1.2 + aSeed * 3.0) * 0.09;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPR * tw * (20.0 / -mv.z) * (uMirror > 0.5 ? 2.2 : 1.0);
    vA = aA * tw * (uMirror > 0.5 ? 0.2 * below * smoothstep(16.0, 0.0, uWaterY - p.y) : 1.0);
    vCol = aCol;
  }`;
const frag = /* glsl */`
  uniform float uMirror; varying float vA; varying vec3 vCol;
  void main(){
    vec2 c = gl_PointCoord - 0.5;
    if (uMirror > 0.5) { c.x *= 2.6; c.y *= 0.5; }
    float r = length(c) * 2.0;
    float core = smoothstep(0.26, 0.0, r);
    float halo = exp(-r * r * 5.0) * 0.65;
    float a = (core + halo) * vA;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vCol * (core * 1.25 + halo), a);
  }`;
const mkMat = (mirror) => new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uSize: { value: 7 }, uMirror: { value: mirror }, uWaterY: { value: 0 }, uPR: { value: 1 } },
  vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
});
const mat = mkMat(0), matM = mkMat(1);
const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2;
const ptsM = new THREE.Points(geo, matM); ptsM.frustumCulled = false; ptsM.renderOrder = 1;
scene.add(ptsM, pts);

/* ---------- the headline: real extruded type from Big Shoulders 900 outlines ---------- */
const word = new THREE.Group(); scene.add(word);
const letters = [];
renderer.localClippingEnabled = true;
const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), below = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
const gold = { color: 0xffc865, metalness: 1, roughness: 0.16, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 1.6 };
const capMat = new THREE.MeshPhysicalMaterial({ ...gold, clippingPlanes: [above] });
const sideMat = new THREE.MeshPhysicalMaterial({ ...gold, color: 0xe9a93c, roughness: 0.22, clippingPlanes: [above] });
// the reflection: same letters, mirrored under the waterline, dimmed and clipped to the water
const rCap = new THREE.MeshPhysicalMaterial({ ...gold, transparent: true, opacity: 0.42, depthWrite: false, clippingPlanes: [below] });
const rSide = new THREE.MeshPhysicalMaterial({ ...gold, color: 0xe9a93c, transparent: true, opacity: 0.42, depthWrite: false, clippingPlanes: [below] });
const mirror = []; const reflGroup = new THREE.Group(); reflGroup.scale.y = -1;
let wordW = 1; const wordH = 1620;
(function buildWord() {
  let x = 0; const track = -30;
  for (const ch of 'STUNT') {
    const g = G.g[ch]; const sp = new THREE.ShapePath();
    for (const c of g.c) {
      if (c[0] === 'M') sp.moveTo(c[1], c[2]); else if (c[0] === 'L') sp.lineTo(c[1], c[2]);
      else if (c[0] === 'Q') sp.quadraticCurveTo(c[1], c[2], c[3], c[4]); else if (c[0] === 'C') sp.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
    }
    const geoL = new THREE.ExtrudeGeometry(sp.toShapes(), { depth: 300, bevelEnabled: true, bevelThickness: 40, bevelSize: 22, bevelSegments: MOB ? 2 : 5, curveSegments: MOB ? 5 : 9 });
    geoL.translate(-g.a / 2, 0, -300);
    const m = new THREE.Mesh(geoL, [capMat, sideMat]);
    const piv = new THREE.Group(); piv.add(m); piv.position.x = x + g.a / 2;
    word.add(piv); letters.push(piv);
    const rp = new THREE.Group(); rp.add(new THREE.Mesh(geoL, [rCap, rSide])); rp.position.x = piv.position.x; reflGroup.add(rp); mirror.push(rp);
    x += g.a + track;
  }
  wordW = x - track;
  letters.forEach((l) => { l.position.x -= wordW / 2; });
  mirror.forEach((l) => { l.position.x -= wordW / 2; });
  word.add(reflGroup);
})();
const hemi = new THREE.HemisphereLight(0x9ab0e8, 0x2a1406, 0.5); scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff0d8, 2.6); key.position.set(-8, 14, 30); scene.add(key);
const rim = new THREE.DirectionalLight(0xff7a2a, 5.5); rim.position.set(10, 6, -30); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0x6f9cff, 2.2); rim2.position.set(-12, 4, -20); scene.add(rim2);
const fleet = new THREE.PointLight(0xfff1da, 60, 60, 1.6); fleet.position.set(0, 6, 0); scene.add(fleet);
/* environment: a painted dusk panorama (bright horizon, city lights, a few long soft light strips) so the gold has
   something to reflect; a plain night photo turns polished gold into brown plastic */
(function env() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#060a16'); g.addColorStop(0.36, '#1c2a52'); g.addColorStop(0.47, '#ff9b48'); g.addColorStop(0.5, '#ffd9a0');
  g.addColorStop(0.53, '#3a2418'); g.addColorStop(1, '#05070d');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) { const px = Math.random() * 1024, py = 236 + Math.random() * 22; x.fillStyle = `rgba(255,${190 + Math.random() * 60 | 0},${120 + Math.random() * 90 | 0},${0.5 + Math.random() * 0.5})`; x.fillRect(px, py, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  x.fillStyle = 'rgba(255,240,215,.95)';
  [[60, 120, 140, 26], [330, 90, 220, 30], [610, 130, 120, 22], [820, 100, 170, 28], [430, 300, 200, 12]].forEach(([a, b, w, h]) => { x.filter = 'blur(6px)'; x.fillRect(a, b, w, h); });
  x.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose();
})();

/* ---------- formations, sampled from 2D drawings on a hex grid (like a real show) ---------- */
const NF = 5;
let F = [];
let start = null;
const off = document.createElement('canvas'); const octx = off.getContext('2d', { willReadFrequently: true });

function box() {
  const k = Math.max(W / PLATE.w, H / PLATE.h); const dispH = PLATE.h * k; const top = (H - dispH) / 2;
  const yWater = top + PLATE.water * dispH; const ySky = top + PLATE.skyTop * dispH;
  const nav = MOB ? 60 : 72;
  const y0 = nav + (MOB ? 70 : 90), y1 = Math.max(y0 + 120, ySky - (MOB ? 16 : 40));
  const xm = MOB ? 0.07 : 0.16; return { x0: W * xm, x1: W * (1 - xm), y0, y1, yWater, ySky };
}
function sample(draw, b) {
  const sc = 0.5; const cw = Math.ceil(W * sc), ch = Math.ceil(H * sc);
  off.width = cw; off.height = ch; octx.setTransform(sc, 0, 0, sc, 0, 0);
  octx.clearRect(0, 0, W, H); octx.fillStyle = '#fff'; octx.strokeStyle = '#fff';
  draw(octx, b);
  const d = octx.getImageData(0, 0, cw, ch).data;
  if (draw.lines) for (let i = 0; i < d.length; i += 4) { const dark = d[i + 3] > 128 && d[i] + d[i + 1] + d[i + 2] < 300; d[i + 3] = dark ? 255 : 0; }
  let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) area++;
  let step = Math.max(1.2, Math.sqrt(area / N) * 0.98);
  let lit = [];
  for (let tries = 0; tries < 6; tries++) {
    lit = [];
    for (let y = step / 2, row = 0; y < ch; y += step * 0.866, row++) {
      for (let x = (row % 2 ? step / 2 : 0) + step / 4; x < cw; x += step) {
        const ix = (Math.floor(y) * cw + Math.floor(x)) * 4 + 3;
        if (d[ix] > 128) lit.push([x / sc, y / sc]);
      }
    }
    if (lit.length > N) step *= 1.05; else break;
  }
  const out = { p: new Float32Array(N * 3), a: new Float32Array(N) };
  const all = lit.map((q) => [q[0], q[1], 1]);
  while (all.length < N) { const q = lit[(Math.random() * lit.length) | 0] || [W / 2, H / 3]; all.push([q[0] + (Math.random() - 0.5) * 6, q[1] + (Math.random() - 0.5) * 6, 0]); }
  all.length = N;
  all.sort((u, v) => u[0] + u[1] * 0.02 - (v[0] + v[1] * 0.02));
  const KS = K * DS;
  all.forEach((q, i) => {
    out.p[i * 3] = (q[0] - W / 2) * KS; out.p[i * 3 + 1] = (H / 2 - q[1]) * KS; out.p[i * 3 + 2] = ZF + (Math.random() - 0.5) * 0.6;
    out.a[i] = q[2];
  });
  return out;
}
function fitText(ctx, txt, b, maxH) {
  const bw = b.x1 - b.x0, bh = (b.y1 - b.y0) * maxH;
  let fs = 200; ctx.font = `900 ${fs}px Shoulders, Impact, sans-serif`;
  const w = ctx.measureText(txt).width; fs = Math.min(fs * (bw * 0.9) / w, bh / 0.78);
  ctx.font = `900 ${fs}px Shoulders, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  return fs;
}
/* 0: the parked fleet, a dim lattice just above the skyline, as the rest camera sees it */
const mascotImg = new Image(); mascotImg.src = 'assets/img/cut-goose.webp';
const drawGrid = (ctx, b) => { // formation 0: a holder's mascot, outlined in drones, top right of the sky
  const sc = (CHZ - ZF) / (20 - ZF);
  const toS = (xs, ys) => [W / 2 + (xs - W / 2) / sc, H / 2 + (ys - H / 2) / sc];
  const [x0, y0] = toS(W * (MOB ? 0.18 : 0.6), H * (MOB ? 0.3 : 0.1));
  const [x1, y1] = toS(W * (MOB ? 0.82 : 0.9), H * (MOB ? 0.48 : 0.39));
  if (!mascotImg.naturalWidth) { ctx.fillRect(x0, y0, x1 - x0, 4); return; }
  const r = Math.min((x1 - x0) / mascotImg.naturalWidth, (y1 - y0) / mascotImg.naturalHeight);
  const w = mascotImg.naturalWidth * r, h = mascotImg.naturalHeight * r;
  ctx.drawImage(mascotImg, (x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h);
};
drawGrid.lines = true;
const drawTicker = (ctx, b) => { fitText(ctx, S.ticker, b, 1); ctx.fillText(S.ticker, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 + 4); };
const drawCoin = (ctx, b) => {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, R = Math.min(b.y1 - b.y0, b.x1 - b.x0) * 0.46;
  ctx.lineWidth = R * 0.11; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  ctx.lineWidth = R * 0.04; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, 7); ctx.stroke();
  ctx.font = `900 ${R * 1.25}px Shoulders, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', cx, cy + R * 0.06);
  for (let i = 0; i < 3; i++) { const a = -2.4 + i * 0.5; ctx.lineWidth = R * 0.05; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 1.25, cy + Math.sin(a) * R * 1.25); ctx.lineTo(cx + Math.cos(a) * R * 1.6, cy + Math.sin(a) * R * 1.6); ctx.stroke(); }
};
const drawBallot = (ctx, b) => {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, s = Math.min(b.y1 - b.y0, (b.x1 - b.x0) * 0.6) * 0.86;
  const x = cx - s / 2, y = cy - s / 2, r = s * 0.12; ctx.lineWidth = s * 0.07;
  ctx.beginPath(); ctx.roundRect(x, y, s, s, r); ctx.stroke();
  ctx.lineWidth = s * 0.12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x + s * 0.24, y + s * 0.53); ctx.lineTo(x + s * 0.43, y + s * 0.72); ctx.lineTo(x + s * 0.8, y + s * 0.3); ctx.stroke();
  ctx.lineWidth = s * 0.04;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 4; i++) { const tx = cx + side * (s * 0.75 + i * s * 0.1); if (tx < b.x0 || tx > b.x1) continue; ctx.beginPath(); ctx.moveTo(tx, cy - s * 0.25); ctx.lineTo(tx, cy + s * 0.25); ctx.stroke(); }
};
const drawPlane = (ctx, b) => {
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0; const u = Math.min(bw / 10, bh / 3.2);
  const cx = (b.x0 + b.x1) / 2; const cy = (b.y0 + b.y1) / 2;
  const px = cx + u * 2.6, py = cy - u * 0.2;
  ctx.save(); ctx.translate(px, py); ctx.scale(u, u);
  ctx.beginPath();
  ctx.moveTo(1.55, 0); ctx.quadraticCurveTo(1.5, -0.32, 0.9, -0.36); ctx.lineTo(-1.4, -0.16); ctx.lineTo(-1.95, -0.8); ctx.lineTo(-2.2, -0.8); ctx.lineTo(-2.05, 0.05);
  ctx.lineTo(-1.3, 0.14); ctx.lineTo(0.9, 0.26); ctx.quadraticCurveTo(1.5, 0.24, 1.55, 0); ctx.fill();
  ctx.fillRect(-0.55, -0.5, 1.3, 0.16);
  ctx.fillRect(1.6, -0.55, 0.08, 1.1);
  ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(0.2, 0.25); ctx.lineTo(0.35, 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(0.36, 0.66, 0.12, 0, 7); ctx.fill();
  ctx.restore();
  const bx1 = px - u * 2.4, bx0 = b.x0 + bw * 0.02; const by = py + u * 0.1;
  ctx.lineWidth = Math.max(2, u * 0.05); ctx.beginPath(); ctx.moveTo(px - u * 2.05, py); ctx.lineTo(bx1, by); ctx.stroke();
  const bwid = Math.max(u * 3, bx1 - bx0 - u * 0.4), bhgt = u * 1.1;
  ctx.lineWidth = Math.max(2, u * 0.08); ctx.beginPath();
  ctx.moveTo(bx1 - u * 0.4, by - bhgt / 2);
  for (let t = 0; t <= 1.001; t += 0.05) ctx.lineTo(bx1 - u * 0.4 - bwid * t, by - bhgt / 2 + Math.sin(t * 9) * u * 0.1);
  for (let t = 1; t >= -0.001; t -= 0.05) ctx.lineTo(bx1 - u * 0.4 - bwid * t, by + bhgt / 2 + Math.sin(t * 9) * u * 0.1);
  ctx.closePath(); ctx.stroke();
  ctx.font = `900 ${bhgt * 0.72}px Shoulders, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(S.ticker).width; const fs = Math.min(bhgt * 0.72, (bhgt * 0.72) * (bwid * 0.8) / tw);
  ctx.font = `900 ${fs}px Shoulders, Impact, sans-serif`; ctx.fillText(S.ticker, bx1 - u * 0.4 - bwid / 2, by + 2);
};
const DRAW = [drawGrid, drawTicker, drawCoin, drawBallot, drawPlane];
const NAMES = () => ['a holder mascot', S.ticker, 'the fee', 'the vote', 'the banner run'];
const DIM = [1, 1, 1, 1, 1];

function buildStart(b) {
  start = new Float32Array(N * 3);
  const sc = (20 - ZF) / 20;
  for (let i = 0; i < N; i++) {
    start[i * 3] = (Math.random() - 0.5) * W * 0.95 * K * sc;
    start[i * 3 + 1] = (H / 2 - b.yWater) * K * sc + 0.1 + Math.random() * 0.4;
    start[i * 3 + 2] = ZF - Math.random() * 20;
  }
}
let built = false, lastRev = -1;
function build(which) {
  const b = box();
  waterY = (H / 2 - b.yWater) * K * DS;
  mat.uniforms.uWaterY.value = matM.uniforms.uWaterY.value = waterY;
  if (!which) { F = DRAW.map((fn) => sample(fn, b)); buildStart(b); }
  else which.forEach((i) => (F[i] = sample(DRAW[i], b)));
  built = true;
}

/* headline layout: as wide as the frame allows, standing in the water, cropped by the bottom edge */
function layoutWord() {
  const d = 20 - ZH; const vh = 2 * d * TAN; const vw = vh * (W / H);
  const s = Math.min((vw * (MOB ? 0.94 : 0.74)) / wordW, (vh * (MOB ? 0.2 : 0.36)) / wordH);
  word.scale.setScalar(s);
  word.position.z = ZH;
  const base = vh / 2 - vh * (MOB ? 0.74 : 0.8); // waterline the letters stand on (screen 80% down)
  word.position.y = base;
  above.constant = -base; below.constant = base;
}
function resize() {
  W = hero.clientWidth; H = hero.clientHeight; K = VH / H;
  const pr = Math.min(devicePixelRatio, MOB ? 1.5 : 2);
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  const sz = Math.max(6, Math.min(12, (H / 900) * 9.5)) * DS;
  mat.uniforms.uSize.value = matM.uniforms.uSize.value = sz;
  mat.uniforms.uPR.value = matM.uniforms.uPR.value = pr;
  layoutWord();
}

/* ---------- the camera path: one keyframed move, Catmull-Rom between keys ---------- */
const KEYS = [ // progress, position, look target
  [0.00, [0, 0, 20], [0, 0, 0]],
  [0.13, [0, 0.9, 13.0], [0, 0.5, ZF]],
  [0.24, [0, 0.8, 6.5], [0, 0.8, ZF]],
  [0.46, [-1.4, 0.7, 6.0], [0, 0.8, ZF]],
  [0.68, [1.6, 0.4, 6.4], [0, 0.6, ZF]],
  [0.86, [0.2, 0.9, 7.0], [0, 1.6, ZF]],
  [1.00, [0, 2.4, 6.0], [0, 9, ZF]]
];
const cr = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); };
function camAt(p, outP, outL) {
  let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
  const t = Math.max(0, Math.min(1, (p - k1[0]) / (k2[0] - k1[0])));
  for (let j = 0; j < 3; j++) { outP[j] = cr(k0[1][j], k1[1][j], k2[1][j], k3[1][j], t); outL[j] = cr(k0[2][j], k1[2][j], k2[2][j], k3[2][j], t); }
}

/* ---------- motion ---------- */
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const clamp01 = (t) => Math.max(0, Math.min(1, t));
function formOf(h) {
  const k = [[0, 0.1, 0, 0], [0.1, 0.22, 0, 1], [0.22, 0.36, 1, 1], [0.36, 0.46, 1, 2], [0.46, 0.56, 2, 2], [0.56, 0.66, 2, 3], [0.66, 0.72, 3, 3], [0.72, 0.8, 3, 4], [0.8, 1.01, 4, 4]];
  for (const [a, z, f0, f1] of k) if (h >= a && h < z) return f0 + (f1 - f0) * ((h - a) / (z - a));
  return 4;
}
let form = 0, morph = null, mx = 0, my = 0, pSm = 0;
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
const cP = [0, 0, 20], cL = [0, 0, 0], look = new THREE.Vector3(), tmpV = new THREE.Vector3();

function update(time) {
  const now = performance.now();
  pSm += (S.hero - pSm) * (S.reduce ? 1 : 0.14);
  const tgt = S.reduce ? 0 : formOf(pSm);
  form += (tgt - form) * (S.reduce ? 1 : 0.12);
  if (Math.abs(tgt - form) < 1e-4) form = tgt;
  const k = Math.min(NF - 2, Math.floor(form)); const lt = form - k;
  const A = F[k], B = F[k + 1];
  const intro = S.introAt ? (now - S.introAt) / 3000 : 0;
  const exit = clamp01((pSm - 0.93) / 0.07);
  const mt = morph ? clamp01((now - morph.t0) / 1400) : 1;
  const dA = DIM[k], dB = DIM[k + 1];
  let shown = 0;
  for (let i = 0; i < N; i++) {
    const d = seed[i];
    const tt = ease(clamp01((lt - d * 0.35) / 0.65));
    const i3 = i * 3;
    let x = A.p[i3] + (B.p[i3] - A.p[i3]) * tt;
    let y = A.p[i3 + 1] + (B.p[i3 + 1] - A.p[i3 + 1]) * tt;
    let z = A.p[i3 + 2] + (B.p[i3 + 2] - A.p[i3 + 2]) * tt;
    const arc = Math.sin(tt * Math.PI);
    z += arc * (4 + d * 6); y += arc * 0.9 * (d - 0.3);
    let a = A.a[i] * dA + (B.a[i] * dB - A.a[i] * dA) * tt;
    if (morph && mt < 1) { const e = ease(clamp01((mt - d * 0.3) / 0.7)); x = morph.p[i3] + (x - morph.p[i3]) * e; y = morph.p[i3 + 1] + (y - morph.p[i3 + 1]) * e; z = morph.p[i3 + 2] + (z - morph.p[i3 + 2]) * e + Math.sin(e * Math.PI) * 4; a = morph.a[i] + (a - morph.a[i]) * e; }
    if (intro < 1.6 && !S.reduce) { // take off from the waterfront
      const e = ease(clamp01((intro - d * 0.45) / 0.55));
      const sx = start[i3], sy = start[i3 + 1], sz = start[i3 + 2];
      x = sx + (x - sx) * e; y = sy + (y - sy) * e + Math.sin(e * Math.PI) * 1.4; z = sz + (z - sz) * e;
      a *= clamp01(e * 3) * (S.introAt ? 1 : 0);
    }
    x += Math.sin(now * 0.0011 + d * 40) * 0.02; y += Math.cos(now * 0.0013 + d * 30) * 0.02;
    if (exit > 0) { y += exit * exit * (8 + d * 16); a *= 1 - exit * 0.5; }
    if (tier < 1 && (i & 1)) a = 0; // low tier: every other drone sits out
    pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z; alpha[i] = a;
    if (a > 0.5) shown++;
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.aA.needsUpdate = true;
  if (hud) hud.textContent = `${shown.toLocaleString('en-US')} drones · forming ${NAMES()[Math.round(form)]}`;

  // letters rise out of the bay one by one (expo out), then hold still
  const li = S.reduce ? 9 : intro * 3;
  letters.forEach((l, i) => {
    const e = expoOut(clamp01((li - 0.25 - i * 0.09) / 1.1));
    l.position.y = (1 - e) * -wordH * 1.15;
    l.rotation.x = (1 - e) * 0.5;
    mirror[i].position.y = l.position.y; mirror[i].rotation.x = l.rotation.x;
  });

  camAt(S.reduce ? 0 : pSm, cP, cL);
  const par = MOB || S.reduce ? 0 : 1;
  camera.position.set(cP[0] + mx * 0.8 * par, cP[1] - my * 0.4 * par, cP[2]);
  look.set(cL[0], cL[1], cL[2]);
  camera.lookAt(look);
  camera.rotation.z += Math.sin(pSm * Math.PI * 2.2) * 0.02 * (1 - exit);
  fleet.position.set(0, waterY + 10, ZF + 4);

  // plate parallax: project the plate centre through the moving camera
  if (plate && !S.reduce) {
    camera.updateMatrixWorld();
    tmpV.set(0, 0, ZP).project(camera);
    const sc = (20 - ZP) / Math.max(1, camera.position.z - ZP);
    plate.style.transform = `translate3d(${((tmpV.x * W) / 2).toFixed(1)}px, ${((-tmpV.y * H) / 2).toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
  }
  mat.uniforms.uTime.value = matM.uniforms.uTime.value = time * 0.001;
}

/* RGB split only while scrolling fast: three colour-masked passes at slightly different zoom */
let ca = 0, tier = 1;
function render() {
  const v = window.LENIS ? Math.abs(window.LENIS.velocity || 0) : 0;
  const tgt = S.reduce || tier < 1 || MOB ? 0 : Math.min(1, Math.max(0, (v - 6) / 50));
  ca += (tgt - ca) * (tgt > ca ? 0.25 : 0.08);
  window.STUNT_FPS.ca = +ca.toFixed(3);
  renderer.clear();
  if (ca < 0.02) { renderer.render(scene, camera); return; }
  const z0 = camera.zoom, amt = ca * 0.022;
  const pass = (r, g, b, a, z) => { camera.zoom = z0 * z; camera.updateProjectionMatrix(); gl.colorMask(r, g, b, a); renderer.render(scene, camera); renderer.clearDepth(); };
  pass(true, false, false, false, 1 + amt);
  pass(false, true, false, true, 1);
  pass(false, false, true, false, 1 - amt);
  gl.colorMask(true, true, true, true); camera.zoom = z0; camera.updateProjectionMatrix();
}

let visible = true;
new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(hero);
let frames = 0, fpsT = performance.now(), probe = [], lastT = 0, warm = 0;
window.STUNT_FPS = Object.assign(window.STUNT_FPS || {}, { swarm: 0, tier: 1 });
function loop(t) {
  requestAnimationFrame(loop);
  if (!visible || !built || document.hidden) { lastT = 0; return; }
  if (S.reduce) {
    if (S.tickerRev !== lastRev) { lastRev = S.tickerRev; build([1, 4]); update(0); renderer.clear(); renderer.render(scene, camera); }
    return;
  }
  if (S.tickerRev !== lastRev) {
    if (lastRev !== -1) { morph = { p: pos.slice(), a: alpha.slice(), t0: performance.now() }; build([1, 4]); }
    lastRev = S.tickerRev;
  }
  // frame-time probe: a slow device drops half the fleet and the RGB split
  warm++;
  if (lastT && warm > 120 && probe.length < 90) { probe.push(t - lastT); if (probe.length === 90) { probe.sort((a, b) => a - b); if (probe[45] > 26) { tier = 0; window.STUNT_FPS.tier = 0; } } }
  lastT = t;
  update(t);
  render();
  frames++; if (t - fpsT > 1000) { window.STUNT_FPS.swarm = frames; frames = 0; fpsT = t; }
}

(async () => {
  resize();
  try { await Promise.all([document.fonts.load('900 100px Shoulders'), mascotImg.decode()]); } catch (e) {}
  build(); lastRev = S.tickerRev;
  if (S.reduce) { S.introAt = performance.now() - 99999; form = 0; }
  update(0); renderer.compile(scene, camera); renderer.clear(); renderer.render(scene, camera);
  window.STAGE.glReady = true;
  window.dispatchEvent(new Event('stunt:gl'));
  requestAnimationFrame(loop);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = hero.clientWidth; if (Math.abs(w - W) < 2 && Math.abs(hero.clientHeight - H) < 120) return; resize(); build(); if (S.reduce) { update(0); renderer.clear(); renderer.render(scene, camera); } }, 200); });
})();
