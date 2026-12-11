/* Scene 2: a small plane drags a cloth banner across the beach sky. Scroll scrubs the flight.
   The banner is a Verlet cloth simulated in the tow frame (constant airflow + gusts), so it
   always flutters, even when the scroll stops. */
import * as THREE from 'three';

const S = window.STAGE;
const sec = document.getElementById('run');
const cv = document.getElementById('rungl');
const mob = () => innerWidth < 800;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { cv.remove(); throw e; }
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd9b48f, 18, 70);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
camera.position.set(0, 0.6, 22); camera.lookAt(0, 0.6, 0);

// golden-hour light: low warm sun from behind-left, cool sky fill
scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x6b4a2a, 1.1));
const sun = new THREE.DirectionalLight(0xffc68a, 2.6); sun.position.set(-8, 4, -6); scene.add(sun);
const key = new THREE.DirectionalLight(0xffe6c8, 1.4); key.position.set(4, 3, 10); scene.add(key);

/* ---------- plane (procedural high-wing taildragger) ---------- */
const plane = new THREE.Group();
const white = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.45, metalness: 0.05 });
const red = new THREE.MeshStandardMaterial({ color: 0xc8372b, roughness: 0.5 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.6 });
const glass = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.6 });
{
  const prof = []; // fuselage lathe profile (x along length after rotation)
  const pts = [[0, 0], [0.18, 0.05], [0.3, 0.3], [0.33, 0.8], [0.32, 1.4], [0.24, 2.2], [0.12, 3.0], [0.06, 3.3], [0, 3.32]];
  pts.forEach(([r, y]) => prof.push(new THREE.Vector2(r, y)));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), white);
  fus.rotation.z = Math.PI / 2; fus.position.x = 1.55; fus.scale.set(1, 1, 1.05); plane.add(fus);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.3, 1.9, 24, 1, true), red);
  stripe.rotation.z = Math.PI / 2; stripe.position.x = 0.2; stripe.scale.set(1, 1, 0.25); stripe.position.y = -0.02; plane.add(stripe);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  cab.scale.set(1.6, 0.9, 1); cab.position.set(0.75, 0.24, 0); plane.add(cab);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 5.4), white); wing.position.set(0.7, 0.42, 0); plane.add(wing);
  const wtip = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.065, 0.5), red); wtip.position.set(0.7, 0.42, 2.5); plane.add(wtip);
  const wtip2 = wtip.clone(); wtip2.position.z = -2.5; plane.add(wtip2);
  const strutG = new THREE.CylinderGeometry(0.018, 0.018, 1.25, 6);
  [-1, 1].forEach((s) => { const st = new THREE.Mesh(strutG, dark); st.position.set(0.7, 0.05, s * 0.75); st.rotation.x = s * 0.95; plane.add(st); });
  const hstab = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 1.7), white); hstab.position.set(-1.55, 0.05, 0); plane.add(hstab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.62, 0.04), red); fin.position.set(-1.6, 0.36, 0); fin.geometry.translate(0, 0, 0);
  fin.rotation.z = -0.35; plane.add(fin);
  const legG = new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6);
  [-1, 1].forEach((s) => { const l = new THREE.Mesh(legG, dark); l.position.set(1.05, -0.45, s * 0.3); l.rotation.x = s * -0.45; plane.add(l);
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.045, 8, 16), dark); w.position.set(1.05, -0.68, s * 0.42); plane.add(w); });
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 16), red); spinner.rotation.z = -Math.PI / 2; spinner.position.x = 1.66; plane.add(spinner);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.85, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.y = Math.PI / 2; disc.position.x = 1.6; plane.add(disc);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.6, 0.1), dark); blade.position.x = 1.6; plane.add(blade); plane.userData.blade = blade;
}
plane.scale.setScalar(0.78);
scene.add(plane);

/* ---------- tow line ---------- */
const towLine = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), new THREE.MeshBasicMaterial({ color: 0x2b2a2a }));
scene.add(towLine);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function setTow(a, b) { _a.copy(b).sub(a); const len = _a.length(); towLine.position.copy(a).add(b).multiplyScalar(0.5); towLine.scale.set(1, len, 1); towLine.quaternion.setFromUnitVectors(_up, _a.normalize()); }

/* ---------- banner cloth ---------- */
const CW = mob() ? 34 : 52, CH = mob() ? 7 : 10; // segments
const BL = 9.2, BH = 1.4; // banner length / height (world)
const nX = CW + 1, nY = CH + 1, NP = nX * nY;
const P = new Float32Array(NP * 3), O = new Float32Array(NP * 3);
for (let j = 0; j < nY; j++) for (let i = 0; i < nX; i++) {
  const k = (j * nX + i) * 3; P[k] = -i * (BL / CW); P[k + 1] = BH / 2 - j * (BH / CH); P[k + 2] = 0; O[k] = P[k]; O[k + 1] = P[k + 1]; O[k + 2] = 0;
}
const restX = BL / CW, restY = BH / CH;
const clothGeo = new THREE.PlaneGeometry(BL, BH, CW, CH);
const texCanvas = document.createElement('canvas'); texCanvas.width = 2048; texCanvas.height = 340;
const tex = new THREE.CanvasTexture(texCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
let mascot = null, mascotSrc = null;
function paintBanner() {
  if ((S.mascot || null) !== mascotSrc) { // a known coin's mascot gets printed on the banner too
    mascotSrc = S.mascot || null; mascot = null;
    if (mascotSrc) { const im = new Image(); im.onload = () => { if (mascotSrc === im.dataset.src) { mascot = im; paintBanner(); } }; im.dataset.src = mascotSrc; im.src = mascotSrc; }
  }
  const c = texCanvas.getContext('2d'); const w = texCanvas.width, h = texCanvas.height;
  c.fillStyle = '#f6f1e6'; c.fillRect(0, 0, w, h);
  // fabric weave + seams
  c.globalAlpha = 0.05; c.fillStyle = '#000'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
  c.globalAlpha = 0.18; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8); c.globalAlpha = 1;
  // letters: real banner letters are separate panels, so print them heavy, red ticker + black line
  const txt = S.ticker; const line = 'HOLDERS PAID FOR THIS PLANE';
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = '900 250px Shoulders, Impact, sans-serif'; let tw = c.measureText(txt).width;
  c.font = '900 150px Shoulders, Impact, sans-serif'; let lw = c.measureText(line).width;
  const mh = h * 0.86, mw = mascot ? mh * (mascot.width / mascot.height) : 0;
  const total = mw + (mascot ? 50 : 0) + tw + 70 + lw; const s = Math.min(1, (w * 0.94) / total);
  let x = (w - total * s) / 2;
  if (mascot) { c.drawImage(mascot, x, (h - mh) / 2, mw * s, mh); x += (mw + 50) * s; }
  c.save(); c.translate(x, h / 2 + 8); c.scale(s, 1);
  c.fillStyle = '#c8261c'; c.font = '900 250px Shoulders, Impact, sans-serif'; c.fillText(txt, 0, 0);
  c.fillStyle = '#16171b'; c.font = '900 150px Shoulders, Impact, sans-serif'; c.fillText(line, tw + 70, 6);
  c.restore();
  tex.needsUpdate = true;
}
// PlaneGeometry has u running left->right; our cloth x runs from 0 (pole) to -BL (tail), flying right, so text reads correctly.
const clothMat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 });
const cloth = new THREE.Mesh(clothGeo, clothMat); cloth.frustumCulled = false;
scene.add(cloth);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, BH + 0.2, 8), dark); scene.add(pole);

const gpos = clothGeo.attributes.position;
// map PlaneGeometry vertex index -> cloth particle (PlaneGeometry: rows top->bottom, cols left->right)
// we want col 0 (left in texture) to be the tail end so text reads left->right while flying right: col i -> particle (CW - i)
function writeCloth(ox, oy, oz) {
  for (let j = 0; j < nY; j++) for (let i = 0; i < nX; i++) {
    const v = j * nX + i; const p = (j * nX + (CW - i)) * 3;
    gpos.setXYZ(v, P[p] + ox, P[p + 1] + oy, P[p + 2] + oz);
  }
  gpos.needsUpdate = true; clothGeo.computeVertexNormals();
}
function stepCloth(dt, t, air) {
  const g = -1.4 * dt * dt; const drag = 0.985;
  for (let j = 0; j < nY; j++) for (let i = 0; i < nX; i++) {
    const k = (j * nX + i) * 3; if (i === 0) { P[k] = 0; P[k + 1] = BH / 2 - j * restY; P[k + 2] = 0; O[k] = P[k]; O[k + 1] = P[k + 1]; O[k + 2] = 0; continue; }
    const x = P[k], y = P[k + 1], z = P[k + 2];
    const flutter = Math.sin(t * 9 - i * 0.55 + j * 0.2) * 0.9 + Math.sin(t * 4.3 - i * 0.31) * 0.6;
    const ax = -air * (0.9 + 0.1 * Math.sin(t * 2 + j));
    const az = flutter * (0.6 + i / CW * 1.6);
    P[k] += (x - O[k]) * drag + ax * dt * dt;
    P[k + 1] += (y - O[k + 1]) * drag + g + Math.sin(t * 3 + i * 0.4) * 0.2 * dt * dt;
    P[k + 2] += (z - O[k + 2]) * drag + az * dt * dt;
    O[k] = x; O[k + 1] = y; O[k + 2] = z;
  }
  for (let it = 0; it < 4; it++) {
    for (let j = 0; j < nY; j++) for (let i = 0; i < nX; i++) {
      const a = (j * nX + i) * 3;
      if (i < CW) sat(a, a + 3, restX, i === 0);
      if (j < CH) sat(a, a + nX * 3, restY, i === 0);
      if (i < CW && j < CH) sat(a, a + nX * 3 + 3, Math.hypot(restX, restY), i === 0);
    }
  }
}
function sat(a, b, rest, pinA) {
  const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const diff = (d - rest) / d;
  if (pinA) { P[b] -= dx * diff; P[b + 1] -= dy * diff; P[b + 2] -= dz * diff; return; }
  const h = diff * 0.5; P[a] += dx * h; P[a + 1] += dy * h; P[a + 2] += dz * h; P[b] -= dx * h; P[b + 1] -= dy * h; P[b + 2] -= dz * h;
}

/* ---------- layout + flight path ---------- */
let W = 1, H = 1, halfW = 10;
function resize() {
  W = sec.clientWidth; H = sec.clientHeight;
  const pr = Math.min(devicePixelRatio, mob() ? 1.5 : 1.75);
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.fov = mob() ? 42 : 30; camera.updateProjectionMatrix();
  const vh = 2 * 22 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); halfW = (vh * camera.aspect) / 2;
}
const TOW = 2.8; // tow line length
let prog = 0, autoT = 0, lastT = performance.now(), simT = 0, acc = 0;
function flight(p) {
  // from fully off-screen left (banner included) to off-screen right
  const span = halfW * 2 + BL + TOW + 4;
  const x = -halfW - 2.2 + p * span;
  const y = (mob() ? 2.4 : 1.6) + Math.sin(p * Math.PI) * 0.7 - p * 0.3;
  return { x, y, z: -1.5 + Math.sin(p * 3) * 0.6 };
}
let visible = false, rdone = -2;
new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(sec);
function loop(t) {
  requestAnimationFrame(loop);
  if (!visible) { lastT = t; return; }
  if (S.reduce) { if (rdone === rev) return; rdone = rev; }
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  if (S.runAuto) { autoT = (autoT + dt / 14) % 1; prog = autoT; }
  else if (S.reduce) prog = 0.42;
  else prog += (S.run - prog) * 0.1;
  const f = flight(prog);
  const ahead = flight(Math.min(1, prog + 0.01));
  const climb = Math.atan2(ahead.y - f.y, ahead.x - f.x || 1e-3);
  plane.position.set(f.x, f.y, f.z);
  plane.rotation.set(0.22 + Math.sin(t * 0.0011) * 0.05, -0.42, climb * 0.6 + Math.sin(t * 0.0017) * 0.03);
  plane.userData.blade.rotation.x = t * 0.09;
  // pole hangs behind the tail on the tow line
  plane.updateMatrixWorld();
  const tail = new THREE.Vector3(-1.75, 0, 0).applyMatrix4(plane.matrixWorld);
  const px = tail.x - TOW, py = tail.y - 0.35, pz = tail.z;
  pole.position.set(px, py, pz);
  setTow(tail, _b.set(px, py + BH * 0.15, pz));
  // fixed-step cloth
  acc += dt; let n = 0;
  while (acc > 1 / 120 && n < 4) { simT += 1 / 120; stepCloth(1 / 120, simT, 60); acc -= 1 / 120; n++; }
  writeCloth(px, py, pz);
  renderer.render(scene, camera);
}
let rev = -1;
function checkTicker() { if (S.tickerRev !== rev) { rev = S.tickerRev; paintBanner(); } requestAnimationFrame(checkTicker); }

(async () => {
  resize();
  try { await document.fonts.load('900 100px Shoulders'); } catch (e) {}
  paintBanner(); rev = S.tickerRev; checkTicker();
  // settle the cloth before first view
  for (let i = 0; i < 240; i++) { simT += 1 / 120; stepCloth(1 / 120, simT, 60); }
  requestAnimationFrame(loop);
  addEventListener('resize', resize);
})();
