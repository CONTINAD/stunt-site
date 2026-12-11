/* Hero: a drone light show over the bay. Drones launch from the skyline, spell the ticker,
   then re-form as you scroll: ticker -> coin (the fee) -> ballot (the vote) -> plane towing a banner. */
import * as THREE from 'three';

const S = window.STAGE;
const cv = document.getElementById('swarm');
const hero = document.getElementById('hero');
const hud = document.getElementById('dronecount');
const isMob = () => innerWidth < 800;
const N = isMob() ? 1900 : 4200;
const PLATE = { w: 2048, h: 1143, water: 0.672, skyTop: 0.535 };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { cv.remove(); throw e; }
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
camera.position.set(0, 0, 20);
const VH = 2 * 20 * Math.tan(THREE.MathUtils.degToRad(17.5));

let W = 1, H = 1, K = 1, waterY = 0; // K = world units per css px
const pos = new Float32Array(N * 3);
const alpha = new Float32Array(N);
const seed = new Float32Array(N);
const col = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  seed[i] = Math.random();
  const gold = Math.random() < 0.16;
  const c = gold ? [1.0, 0.78, 0.36] : [1.0, 0.95, 0.86];
  col.set(c, i * 3);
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
      p.x += sin(uTime * 1.7 + p.y * 2.5 + aSeed * 3.0) * 0.05;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPR * tw * (20.0 / -mv.z) * (uMirror > 0.5 ? 2.2 : 1.0);
    vA = aA * tw * (uMirror > 0.5 ? 0.2 * below * smoothstep(9.0, 0.0, uWaterY - p.y) : 1.0);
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
  vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
});
const mat = mkMat(0), matM = mkMat(1);
const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
const ptsM = new THREE.Points(geo, matM); ptsM.frustumCulled = false;
scene.add(ptsM, pts);

/* ---------- formations, sampled from 2D drawings on a grid (like a real show) ---------- */
const NF = 4;
let F = []; // each: {p: Float32Array(N*3), a: Float32Array(N)}
let start = null;
const off = document.createElement('canvas'); const octx = off.getContext('2d', { willReadFrequently: true });

function box() {
  const k = Math.max(W / PLATE.w, H / PLATE.h); const dispH = PLATE.h * k; const top = (H - dispH) / 2;
  const yWater = top + PLATE.water * dispH; const ySky = top + PLATE.skyTop * dispH;
  const nav = isMob() ? 60 : 72;
  const y0 = nav + (isMob() ? 70 : 96), y1 = Math.max(y0 + 120, ySky - (isMob() ? 16 : 40));
  const xm = isMob() ? 0.07 : 0.14; return { x0: W * xm, x1: W * (1 - xm), y0, y1, yWater };
}
function sample(draw, b) {
  const sc = 0.5; const cw = Math.ceil(W * sc), ch = Math.ceil(H * sc);
  off.width = cw; off.height = ch; octx.setTransform(sc, 0, 0, sc, 0, 0);
  octx.clearRect(0, 0, W, H); octx.fillStyle = '#fff'; octx.strokeStyle = '#fff';
  draw(octx, b);
  const d = octx.getImageData(0, 0, cw, ch).data;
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
  all.forEach((q, i) => {
    out.p[i * 3] = (q[0] - W / 2) * K; out.p[i * 3 + 1] = (H / 2 - q[1]) * K; out.p[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
    out.a[i] = q[2];
  });
  out.lit = lit.length;
  return out;
}
function fitText(ctx, txt, b, maxH) {
  const bw = b.x1 - b.x0, bh = (b.y1 - b.y0) * maxH;
  let fs = 200; ctx.font = `900 ${fs}px Shoulders, Impact, sans-serif`;
  const w = ctx.measureText(txt).width; fs = Math.min(fs * (bw * 0.9) / w, bh / 0.78);
  ctx.font = `900 ${fs}px Shoulders, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  return fs;
}
const drawTicker = (ctx, b) => { fitText(ctx, S.ticker, b, 1); ctx.fillText(S.ticker, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 + 4); };
const drawCoin = (ctx, b) => {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, R = Math.min(b.y1 - b.y0, b.x1 - b.x0) * 0.46;
  ctx.lineWidth = R * 0.11; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  ctx.lineWidth = R * 0.04; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, 7); ctx.stroke();
  ctx.font = `900 ${R * 1.25}px Shoulders, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', cx, cy + R * 0.06);
  // fee sparks flying into the coin
  for (let i = 0; i < 3; i++) { const a = -2.4 + i * 0.5; ctx.lineWidth = R * 0.05; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 1.25, cy + Math.sin(a) * R * 1.25); ctx.lineTo(cx + Math.cos(a) * R * 1.6, cy + Math.sin(a) * R * 1.6); ctx.stroke(); }
};
const drawBallot = (ctx, b) => {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, s = Math.min(b.y1 - b.y0, (b.x1 - b.x0) * 0.6) * 0.86;
  const x = cx - s / 2, y = cy - s / 2, r = s * 0.12, lw = s * 0.07; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.roundRect(x, y, s, s, r); ctx.stroke();
  ctx.lineWidth = s * 0.12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x + s * 0.24, y + s * 0.53); ctx.lineTo(x + s * 0.43, y + s * 0.72); ctx.lineTo(x + s * 0.8, y + s * 0.3); ctx.stroke();
  // tally marks either side
  ctx.lineWidth = s * 0.04;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 4; i++) { const tx = cx + side * (s * 0.75 + i * s * 0.1); if (tx < b.x0 || tx > b.x1) continue; ctx.beginPath(); ctx.moveTo(tx, cy - s * 0.25); ctx.lineTo(tx, cy + s * 0.25); ctx.stroke(); }
};
const drawPlane = (ctx, b) => {
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0; const u = Math.min(bw / 10, bh / 3.2);
  const cx = (b.x0 + b.x1) / 2; const cy = (b.y0 + b.y1) / 2;
  const px = cx + u * 2.6, py = cy - u * 0.2;
  ctx.save(); ctx.translate(px, py); ctx.scale(u, u);
  ctx.beginPath(); // fuselage (side view, nose right)
  ctx.moveTo(1.55, 0); ctx.quadraticCurveTo(1.5, -0.32, 0.9, -0.36); ctx.lineTo(-1.4, -0.16); ctx.lineTo(-1.95, -0.8); ctx.lineTo(-2.2, -0.8); ctx.lineTo(-2.05, 0.05);
  ctx.lineTo(-1.3, 0.14); ctx.lineTo(0.9, 0.26); ctx.quadraticCurveTo(1.5, 0.24, 1.55, 0); ctx.fill();
  ctx.fillRect(-0.55, -0.5, 1.3, 0.16); // wing
  ctx.fillRect(1.6, -0.55, 0.08, 1.1); // prop
  ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(0.2, 0.25); ctx.lineTo(0.35, 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(0.36, 0.66, 0.12, 0, 7); ctx.fill();
  ctx.restore();
  // tow line and banner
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
const DRAW = [drawTicker, drawCoin, drawBallot, drawPlane];
const NAMES = () => [S.ticker, 'the fee', 'the vote', 'the banner run'];

function buildStart(b) {
  start = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const x = (Math.random() - 0.5) * W * 0.95;
    start[i * 3] = x * K; start[i * 3 + 1] = (H / 2 - b.yWater) * K + 0.05 + Math.random() * 0.15; start[i * 3 + 2] = -2 - Math.random() * 10;
  }
}
let built = false, lastRev = -1;
function build(which) {
  const b = box();
  waterY = (H / 2 - b.yWater) * K;
  mat.uniforms.uWaterY.value = matM.uniforms.uWaterY.value = waterY;
  if (!which) { F = DRAW.map((fn) => sample(fn, b)); buildStart(b); }
  else which.forEach((i) => (F[i] = sample(DRAW[i], b)));
  built = true;
}
function resize() {
  W = hero.clientWidth; H = hero.clientHeight; K = VH / H;
  const pr = Math.min(devicePixelRatio, isMob() ? 1.5 : 1.75);
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  const sz = Math.max(6, Math.min(12, (H / 900) * 9.5));
  mat.uniforms.uSize.value = matM.uniforms.uSize.value = sz;
  mat.uniforms.uPR.value = matM.uniforms.uPR.value = pr;
}

/* ---------- motion ---------- */
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
function formOf(h) { // hero pin progress -> formation float
  const k = [[0, 0.1, 0, 0], [0.1, 0.3, 0, 1], [0.3, 0.43, 1, 1], [0.43, 0.6, 1, 2], [0.6, 0.69, 2, 2], [0.69, 0.86, 2, 3], [0.86, 1.01, 3, 3]];
  for (const [a, z, f0, f1] of k) if (h >= a && h < z) return f0 + (f1 - f0) * ((h - a) / (z - a));
  return 3;
}
let form = 0, morph = null, mx = 0, my = 0;
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

function update(time) {
  const now = performance.now();
  const tgt = formOf(S.hero);
  form += (tgt - form) * 0.12;
  if (Math.abs(tgt - form) < 1e-4) form = tgt;
  const k = Math.min(NF - 2, Math.floor(form)); const lt = form - k;
  const A = F[k], B = F[k + 1];
  const intro = S.introAt ? (now - S.introAt) / 3000 : 0;
  const exit = clamp01((S.hero - 0.94) / 0.06);
  const mt = morph ? clamp01((now - morph.t0) / 1400) : 1;
  let shown = 0;
  for (let i = 0; i < N; i++) {
    const d = seed[i];
    const tt = ease(clamp01((lt - d * 0.35) / 0.65));
    const i3 = i * 3;
    let x = A.p[i3] + (B.p[i3] - A.p[i3]) * tt;
    let y = A.p[i3 + 1] + (B.p[i3 + 1] - A.p[i3 + 1]) * tt;
    let z = A.p[i3 + 2] + (B.p[i3 + 2] - A.p[i3 + 2]) * tt;
    const arc = Math.sin(tt * Math.PI);
    z += arc * (2 + d * 3); y += arc * 0.5 * (d - 0.3);
    let a = A.a[i] + (B.a[i] - A.a[i]) * tt;
    if (morph && mt < 1) { const e = ease(clamp01((mt - d * 0.3) / 0.7)); x = morph.p[i3] + (x - morph.p[i3]) * e; y = morph.p[i3 + 1] + (y - morph.p[i3 + 1]) * e; z = morph.p[i3 + 2] + (z - morph.p[i3 + 2]) * e + Math.sin(e * Math.PI) * 2; a = morph.a[i] + (a - morph.a[i]) * e; }
    // launch from the skyline
    if (intro < 1.6 && !S.reduce) {
      const e = ease(clamp01((intro - d * 0.45) / 0.55));
      const sx = start[i3], sy = start[i3 + 1], sz = start[i3 + 2];
      const ax = sx + (x - sx) * e, ay = sy + (y - sy) * e + Math.sin(e * Math.PI) * 0.8, az = sz + (z - sz) * e;
      x = ax; y = ay; z = az; a *= clamp01(e * 3) * (S.introAt ? 1 : 0);
    }
    // hover drift
    x += Math.sin(now * 0.0011 + d * 40) * 0.012; y += Math.cos(now * 0.0013 + d * 30) * 0.012;
    if (exit > 0) { y += exit * exit * (4 + d * 8); a *= 1 - exit * 0.6; }
    pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z; alpha[i] = a;
    if (a > 0.5) shown++;
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.aA.needsUpdate = true;
  if (hud) hud.textContent = `${shown.toLocaleString('en-US')} drones · forming ${NAMES()[Math.round(form)]}`;
  camera.position.x += (mx * 0.9 - camera.position.x) * 0.04;
  camera.position.y += (-my * 0.5 - camera.position.y) * 0.04;
  camera.lookAt(0, 0, 0);
  mat.uniforms.uTime.value = matM.uniforms.uTime.value = time * 0.001;
}

let visible = true;
new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(hero);
let frames = 0, fpsT = performance.now();
window.STUNT_FPS = { swarm: 0 };
function loop(t) {
  requestAnimationFrame(loop);
  if (!visible || !built) return;
  if (S.reduce) {
    if (S.tickerRev !== lastRev) { lastRev = S.tickerRev; build([0, 3]); update(0); renderer.render(scene, camera); }
    return;
  }
  if (S.tickerRev !== lastRev) {
    if (lastRev !== -1) { morph = { p: pos.slice(), a: alpha.slice(), t0: performance.now() }; build([0, 3]); }
    lastRev = S.tickerRev;
  }
  update(t);
  renderer.render(scene, camera);
  frames++; if (t - fpsT > 1000) { window.STUNT_FPS.swarm = frames; frames = 0; fpsT = t; }
}

(async () => {
  resize();
  try { await document.fonts.load('900 100px Shoulders'); } catch (e) {}
  build(); lastRev = S.tickerRev;
  if (S.reduce) { S.introAt = performance.now() - 99999; update(0); renderer.render(scene, camera); }
  requestAnimationFrame(loop);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = hero.clientWidth; if (Math.abs(w - W) < 2 && Math.abs(hero.clientHeight - H) < 120) return; resize(); build(); if (S.reduce) { update(0); renderer.render(scene, camera); } }, 200); });
})();
