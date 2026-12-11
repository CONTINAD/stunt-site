/* STUNT extras: smoke-cursor reveal under the hero (desktop only) and opt-in sound (crowd bed, drone hum, whooshes).
   No audio files: everything is synthesised with WebAudio after the visitor turns sound on. */
(() => {
  const S = window.STAGE || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;

  /* ---------- smoke reveal: wipe the dusk plate to show a render of the night it flies ---------- */
  (function smoke() {
    if (reduce || !fine || innerWidth < 900) return;
    const plate = document.querySelector('.hero-plate'); const hero = document.getElementById('hero');
    if (!plate || !hero) return;
    const after = new Image(); after.decoding = 'async'; after.src = 'assets/img/hero-after.webp';
    const cv = document.createElement('canvas'); cv.className = 'smoke'; cv.setAttribute('aria-hidden', 'true');
    plate.appendChild(cv);
    const ctx = cv.getContext('2d');
    // one soft, lumpy puff sprite, made once
    const puff = document.createElement('canvas'); puff.width = puff.height = 256;
    const pc = puff.getContext('2d');
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.pow(Math.random(), 0.7) * 80;
      const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 26 + Math.random() * 44;
      const g = pc.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      pc.fillStyle = g; pc.beginPath(); pc.arc(x, y, r, 0, 7); pc.fill();
    }
    let cw = 0, ch = 0, ready = false, idle = true;
    const fit = () => { const r = plate.getBoundingClientRect(); const pr = Math.min(devicePixelRatio, 1.5); cw = cv.width = Math.round(plate.offsetWidth * pr); ch = cv.height = Math.round(plate.offsetHeight * pr); };
    fit(); addEventListener('resize', fit);
    after.onload = () => { ready = true; document.documentElement.classList.add('has-smoke'); };
    setInterval(() => document.documentElement.classList.toggle('smoke-live', ready && (S.hero || 0) < 0.05), 200);
    const puffs = []; let lx = -1e9, ly = -1e9;
    hero.addEventListener('pointermove', (e) => {
      if (!ready || (S.hero || 0) > 0.1) return;
      const r = cv.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * cw, y = ((e.clientY - r.top) / r.height) * ch;
      const dx = x - lx, dy = y - ly; if (dx * dx + dy * dy < 140) return;
      const steps = Math.min(6, Math.ceil(Math.hypot(dx, dy) / 30));
      for (let i = 1; i <= steps; i++) {
        const t = lx < -1e8 ? 1 : i / steps;
        puffs.push({ x: lx < -1e8 ? x : lx + dx * t, y: ly < -1e8 ? y : ly + dy * t, r: (90 + Math.random() * 60) * (cw / 1600), t0: performance.now(), rot: Math.random() * 6.3, vx: (Math.random() - 0.5) * 0.04, vy: -0.03 - Math.random() * 0.03 });
      }
      lx = x; ly = y;
      if (puffs.length > 140) puffs.splice(0, puffs.length - 140);
      if (idle) { idle = false; requestAnimationFrame(draw); }
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { lx = ly = -1e9; });
    const LIFE = 2200;
    function draw(now) {
      ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, cw, ch);
      for (let i = puffs.length - 1; i >= 0; i--) { if (now - puffs[i].t0 > LIFE) puffs.splice(i, 1); }
      if (!puffs.length) { idle = true; return; }
      for (const p of puffs) {
        const k = (now - p.t0) / LIFE; const a = k < 0.12 ? k / 0.12 : Math.pow(1 - (k - 0.12) / 0.88, 1.6);
        const r = p.r * (0.7 + k * 1.5); const age = now - p.t0;
        ctx.globalAlpha = a; ctx.save(); ctx.translate(p.x + p.vx * age, p.y + p.vy * age); ctx.rotate(p.rot + k * 0.8);
        ctx.drawImage(puff, -r, -r, r * 2, r * 2); ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-in';
      const s = Math.max(cw / after.width, ch / after.height); const w = after.width * s, h = after.height * s;
      ctx.drawImage(after, (cw - w) / 2, (ch - h) / 2, w, h);
      ctx.globalCompositeOperation = 'source-over';
      requestAnimationFrame(draw);
    }
  })();

  /* ---------- sound: off by default, one master bus ---------- */
  const btn = document.getElementById('snd'); if (!btn) return;
  let ac = null, master = null, bed = null, hum = null, on = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function noiseBuf(sec, pink) {
    const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate); const d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (pink) { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18; } else d[i] = w;
    }
    return b;
  }
  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.connect(master);
    master.comp = comp;
    // crowd bed: pink noise through a voice-band filter, breathing slowly
    const src = ac.createBufferSource(); src.buffer = noiseBuf(6, true); src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 850; bp.Q.value = 0.6;
    const bp2 = ac.createBiquadFilter(); bp2.type = 'peaking'; bp2.frequency.value = 2400; bp2.gain.value = 4;
    bed = ac.createGain(); bed.gain.value = 0.0;
    src.connect(bp).connect(bp2).connect(bed).connect(comp); src.start();
    setInterval(() => { if (on) bed.gain.setTargetAtTime(bedLevel() * rnd(0.75, 1.15), ac.currentTime, 0.6); }, 700);
    // drone hum: two detuned saws, low-passed, only while the fleet is on screen
    hum = ac.createGain(); hum.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2;
    [196, 197.3, 293.7].forEach((f) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = 0.18; o.connect(g).connect(lp); o.start(); });
    lp.connect(hum).connect(comp);
  }
  const inView = (id) => { const el = document.getElementById(id); if (!el) return false; const r = el.getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4; };
  const bedLevel = () => (inView('hero') ? 0.22 : inView('lift') ? 0.3 : 0.08);
  setInterval(() => { if (on && hum) hum.gain.setTargetAtTime(inView('hero') && (S.hero || 0) > 0.08 ? 0.05 : 0, ac.currentTime, 0.4); }, 300);

  function whoosh(big) {
    if (!on) return;
    const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noiseBuf(1.6, false);
    s.playbackRate.value = rnd(0.95, 1.05);
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(big ? 3200 : 2200, t + 0.45); f.frequency.exponentialRampToValueAtTime(380, t + 1.1);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.9 : 0.42, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    const pan = ac.createStereoPanner(); pan.pan.setValueAtTime(-0.7, t); pan.pan.linearRampToValueAtTime(0.7, t + 1.1);
    s.connect(f).connect(g).connect(pan).connect(master.comp); s.start(t); s.stop(t + 1.3);
  }
  function cheer() { // crowd swell: lift the bed, add a bright noise roar
    if (!on) return;
    const t = ac.currentTime; bed.gain.setTargetAtTime(0.7, t, 0.25); bed.gain.setTargetAtTime(bedLevel(), t + 1.6, 1.2);
    const s = ac.createBufferSource(); s.buffer = noiseBuf(3, true); s.playbackRate.value = rnd(0.95, 1.05);
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.5;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    s.connect(f).connect(g).connect(master.comp); s.start(t); s.stop(t + 3);
    // low boom under the cheer
    const o = ac.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.8);
    const og = ac.createGain(); og.gain.setValueAtTime(0.7, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    o.connect(og).connect(master.comp); o.start(t); o.stop(t + 1.05);
  }
  btn.addEventListener('click', () => {
    if (!ac) init();
    on = !on; ac.resume();
    master.gain.setTargetAtTime(on ? 0.85 : 0, ac.currentTime, 0.25);
    if (on) bed.gain.setTargetAtTime(bedLevel(), ac.currentTime, 0.5);
    btn.setAttribute('aria-pressed', on); btn.classList.toggle('is-on', on);
    btn.querySelector('.snd-l').textContent = on ? 'Sound on' : 'Sound off';
    if (on) whoosh();
  });
  // whooshes ride the timelines: hero chapters, scene slates; the greenlight gets a cheer
  let lastCh = -1;
  const CH = [0.14, 0.36, 0.56, 0.72, 0.93];
  setInterval(() => { const h = S.hero || 0; const c = CH.filter((x) => h >= x).length; if (c !== lastCh) { if (lastCh !== -1 && inView('hero')) whoosh(c === 5); lastCh = c; } }, 120);
  addEventListener('stunt:slate', () => whoosh());
  addEventListener('stunt:ignite', () => { whoosh(true); setTimeout(cheer, 120); });
})();
