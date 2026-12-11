/* STUNT main: smooth scroll, cold open, scroll scenes, vote, liftoff, case files, paste-a-coin. */
(() => {
  const D = window.STUNT;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => innerWidth < 800;
  const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');

  // shared stage state read by the WebGL modules
  const STAGE = (window.STAGE = { hero: 0, run: 0, runAuto: false, ticker: '$STUNT', introAt: 0, reduce, tickerRev: 0 });

  gsap.registerPlugin(ScrollTrigger, SplitText);
  let lenis = null;
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  window.LENIS = lenis;
  const scrollTo = (target) => (lenis ? lenis.scrollTo(target, { duration: 1.6 }) : $(target)?.scrollIntoView());
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    e.preventDefault(); scrollTo(id === '#top' ? 0 : id);
  }));

  /* ---------- timecode ---------- */
  const tc = $('#tc'); const t0 = performance.now();
  const pad = (n) => String(n).padStart(2, '0');
  setInterval(() => {
    const f = Math.floor((performance.now() - t0) / (1000 / 24));
    tc.textContent = `${pad(Math.floor(f / 86400))}:${pad(Math.floor(f / 1440) % 60)}:${pad(Math.floor(f / 24) % 60)}:${pad(f % 24)}`;
  }, 1000 / 24);

  /* ---------- nav ---------- */
  const nav = $('#nav'); let lastY = 0;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('is-stuck', y > 40);
    nav.classList.toggle('is-hidden', y > innerHeight * 1.2 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove('is-hidden');
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------- hero entrance (after cold open) ---------- */
  const split = SplitText.create('.h1 .h1-a, .h1 .h1-b', { type: 'lines', mask: 'lines' });
  gsap.set('.hero-copy', { autoAlpha: 0 });
  function heroIn() {
    STAGE.introAt = performance.now();
    gsap.set('.hero-copy', { autoAlpha: 1 });
    if (reduce) return;
    const tl = gsap.timeline({ delay: 0.5 });
    tl.from('.hero-k', { autoAlpha: 0, y: 12, duration: 0.8, ease: 'expo.out' }, 0)
      .from(split.lines, { yPercent: 115, duration: 1.1, ease: 'expo.out', stagger: 0.08 }, 0.05)
      .from('.lede', { autoAlpha: 0, y: 18, duration: 0.8, ease: 'expo.out' }, '-=0.7')
      .from('.hero-act .btn', { autoAlpha: 0, y: 14, duration: 0.6, ease: 'expo.out', stagger: 0.08 }, '-=0.55')
      .from('.hud', { autoAlpha: 0, duration: 0.8 }, '-=0.8');
  }

  /* ---------- cold open ---------- */
  const cold = $('#cold');
  const seen = sessionStorage.getItem('stunt-cold');
  const params = new URLSearchParams(location.search);
  const skipCold = reduce || seen || params.has('nocold');
  function endCold(fast) {
    if (cold.classList.contains('is-off')) return;
    sessionStorage.setItem('stunt-cold', '1');
    lenis && lenis.start();
    if (fast) { gsap.killTweensOf(cold.querySelectorAll('*')); cold.classList.add('is-off'); heroIn(); return; }
    gsap.timeline({ onComplete: () => cold.classList.add('is-off') })
      .to('.leader, .card, .cold-skip', { autoAlpha: 0, duration: 0.2 })
      .to('.cold-bar--t', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 0.05)
      .to('.cold-bar--b', { yPercent: 100, duration: 1.1, ease: 'expo.inOut' }, 0.05);
    heroIn();
  }
  if (skipCold) { cold.classList.add('is-off'); heroIn(); }
  else {
    lenis && lenis.stop();
    const n = $('.leader-n'); const sweep = $('.lsweep');
    const arc = (a) => { const r = 86, x = 100 + r * Math.sin(a), y = 100 - r * Math.cos(a); return `M100 100 L100 14 A86 86 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`; };
    // honest progress: the three type faces, the hero photo, and the compiled 3D scene
    const parts = { fonts: 0, plate: 0, gl: 0 }; const wt = { fonts: 0.3, plate: 0.3, gl: 0.4 };
    const real = () => Object.keys(parts).reduce((a, k) => a + parts[k] * wt[k], 0);
    Promise.all(['900 100px Shoulders', 'italic 400 40px Serif', '500 16px Tight'].map((f) => document.fonts.load(f).catch(() => {}))).then(() => (parts.fonts = 1));
    const pimg = $('.hero-plate img');
    if (pimg.complete) parts.plate = 1; else { pimg.addEventListener('load', () => (parts.plate = 1)); pimg.addEventListener('error', () => (parts.plate = 1)); }
    if (STAGE.glReady || document.documentElement.classList.contains('no-gl')) parts.gl = 1; else addEventListener('stunt:gl', () => (parts.gl = 1), { once: true });
    const lt0 = performance.now(); let shown = 0, loaded = false, tl = null;
    const tick = () => {
      if (loaded) return;
      const el = performance.now() - lt0;
      const r = el > 3200 ? 1 : real(); // never hold anyone past 3.2s
      shown += (r - shown) * 0.14; if (r - shown < 0.004) shown = r;
      n.textContent = Math.round(shown * 100);
      sweep.setAttribute('d', arc(Math.min(Math.PI * 2 - 0.001, shown * Math.PI * 2)));
      if (shown >= 1 && el > 900) { loaded = true; play(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    function play() {
      tl = gsap.timeline({ onComplete: () => endCold(false) });
      tl.to('.leader', { autoAlpha: 0, scale: 1.25, duration: 0.25, ease: 'power2.in' }, 0.12);
      $$('.card').forEach((c, i) => {
        const at = 0.4 + i * 0.62;
        tl.fromTo(c, { autoAlpha: 0, yPercent: 30, clipPath: 'inset(0 0 100% 0)' }, { autoAlpha: 1, yPercent: 0, clipPath: 'inset(0 0 0% 0)', duration: 0.5, ease: 'expo.out' }, at)
          .to(c, { autoAlpha: 0, yPercent: -20, duration: 0.18, ease: 'power2.in' }, at + 0.46);
      });
    }
    const skip = () => { loaded = true; tl && tl.kill(); endCold(true); };
    $('.cold-skip').addEventListener('click', skip);
    addEventListener('keydown', skip, { once: true });
    addEventListener('wheel', skip, { once: true, passive: true });
    addEventListener('touchmove', skip, { once: true, passive: true });
  }

  /* ---------- scene 1: hero pin drives the swarm ---------- */
  const mm = gsap.matchMedia();
  if (!reduce) {
    const beats = $$('.beat');
    const htl = gsap.timeline({
      scrollTrigger: { trigger: '#hero', start: 'top top', end: () => '+=' + innerHeight * (mobile() ? 8 : 9.6), pin: true, scrub: 1, anticipatePin: 1,
        onUpdate: (s) => { STAGE.hero = s.progress; } }
    });
    htl.to('.hero-copy', { autoAlpha: 0, yPercent: -30, duration: 0.07, ease: 'power2.in' }, 0.015)
      .to('.scrollcue', { autoAlpha: 0, duration: 0.03 }, 0);
    // four chapters, equal share: fade in 20%, hold 60%, fade out 20%
    const spans = [[0.14, 0.36], [0.36, 0.56], [0.56, 0.72], [0.72, 0.97]];
    beats.forEach((b, i) => {
      const [a, z] = spans[i]; const len = z - a;
      htl.fromTo(b, { autoAlpha: 0, yPercent: 40, clipPath: 'inset(0 0 100% 0)' }, { autoAlpha: 1, yPercent: 0, clipPath: 'inset(0 0 0% 0)', duration: len * 0.2, ease: 'expo.out' }, a);
      if (i < beats.length - 1) htl.to(b, { autoAlpha: 0, yPercent: -30, duration: len * 0.2, ease: 'power2.in' }, z - len * 0.2);
    });
    htl.to({}, { duration: 0.001 }, 1);
  } else {
    STAGE.hero = 0;
  }

  /* ---------- scene 2: banner run ---------- */
  if (!reduce) {
    mm.add('(min-width: 800px)', () => {
      STAGE.runAuto = false;
      const tl = gsap.timeline({ scrollTrigger: { trigger: '#run', start: 'top top', end: () => '+=' + innerHeight * 1.8, pin: true, scrub: 0.6, anticipatePin: 1, onUpdate: (s) => { STAGE.run = s.progress; } } });
      tl.fromTo('.run-back span', { xPercent: 0 }, { xPercent: -45, ease: 'none', duration: 1 }, 0)
        .fromTo('.run-plate', { yPercent: 0, scale: 1.08 }, { yPercent: 4, scale: 1, ease: 'none', duration: 1 }, 0)
        .from('.run-copy > *', { autoAlpha: 0, y: 40, stagger: 0.04, duration: 0.15, ease: 'expo.out' }, 0.08);
      return () => {};
    });
    mm.add('(max-width: 799px)', () => { STAGE.runAuto = true; });
  } else STAGE.runAuto = false, STAGE.run = 0.5;

  /* ---------- scene 3: vote ---------- */
  const posters = $('#posters');
  const voted = { id: null };
  const reel = [...D.stunts].sort((a, b) => (a.cost || 1e9) - (b.cost || 1e9));
  posters.innerHTML = reel.map((s, i) => `
    <article class="poster" data-id="${s.id}">
      <div class="tl-mark"><i></i><span class="tl-n">${String(i + 1).padStart(2, '0')}</span><span class="tl-v">${s.cost ? 'Fund at ' + fmt(s.cost) : 'Quote only'}</span></div>
      <div class="poster-card">
        <img src="${s.img}" alt="Made-up key art: ${s.title.toLowerCase()}" loading="lazy" width="720" height="960">
        <span class="poster-rank">1</span>
        <div class="poster-in">
          <p class="poster-bill">${s.bill}</p>
          <h3 class="poster-title">${s.title}</h3>
          <p class="poster-tag">${s.tag}</p>
          <p class="poster-cred">${s.cred}</p>
        </div>
      </div>
      <div class="ballot">
        <span class="ballot-cost">${s.costLabel}</span>
        <button class="vbtn" type="button" aria-pressed="false" aria-label="Vote for ${s.title}">Vote</button>
        <span class="ballot-basis">${s.basis}</span>
        <span class="ballot-bar"><i style="width:0%"></i></span>
        <span class="ballot-pct"></span>
      </div>
    </article>`).join('');
  const leader = () => D.stunts.filter((s) => s.cost).reduce((a, b) => (b.votes > a.votes ? b : a));
  function paintVotes() {
    const total = D.stunts.reduce((a, s) => a + s.votes, 0);
    const lead = D.stunts.reduce((a, b) => (b.votes > a.votes ? b : a));
    $$('.poster', posters).forEach((el) => {
      const s = D.stunts.find((x) => x.id === el.dataset.id);
      const pct = (s.votes / total) * 100;
      el.querySelector('.ballot-bar i').style.width = pct.toFixed(1) + '%';
      el.querySelector('.ballot-pct').textContent = `${pct.toFixed(0)}% · ${s.votes.toLocaleString('en-US')} votes`;
      el.classList.toggle('is-lead', s === lead);
      const b = el.querySelector('.vbtn'); const on = voted.id === s.id;
      b.setAttribute('aria-pressed', on); b.textContent = on ? 'Voted' : 'Vote';
    });
    fund.goal = leader().cost; $('#fund-goal').textContent = fmt(fund.goal);
    paintFund();
  }
  posters.addEventListener('click', (e) => {
    const b = e.target.closest('.vbtn'); if (!b) return;
    const id = b.closest('.poster').dataset.id;
    if (voted.id) D.stunts.find((s) => s.id === voted.id).votes--;
    if (voted.id === id) voted.id = null; else { voted.id = id; D.stunts.find((s) => s.id === id).votes++; }
    paintVotes();
    if (!reduce) gsap.fromTo(b, { scale: 0.9 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1,.4)' });
  });
  // poster tilt + art parallax
  if (!reduce && matchMedia('(hover:hover)').matches) {
    $$('.poster', posters).forEach((p) => {
      const c = p.querySelector('.poster-card');
      p.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5; const y = (e.clientY - r.top) / r.height - 0.5;
        c.style.transform = `skewX(var(--skew,0deg)) rotateY(${x * 14}deg) rotateX(${-y * 12}deg) translateZ(10px)`;
        c.style.setProperty('--px', `${-x * 14}px`); c.style.setProperty('--py', `${-y * 14}px`);
        c.style.setProperty('--gx', `${(x + 0.5) * 100}%`); c.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
      });
      p.addEventListener('pointerleave', () => { c.style.transform = ''; c.style.setProperty('--px', '0px'); c.style.setProperty('--py', '0px'); });
    });
  }
  // live fund meter (simulated)
  const fund = { now: 2140, goal: 3430 };
  function paintFund() {
    $('#fund-now').textContent = fmt(fund.now);
    $('#fund-bar').style.width = Math.min(100, (fund.now / fund.goal) * 100).toFixed(2) + '%';
  }
  const feed = $('#feed');
  const kinds = ['buy', 'buy', 'sell', 'buy'];
  setInterval(() => {
    if (document.hidden) return;
    const sol = +(Math.random() ** 2 * 4 + 0.05).toFixed(2);
    const fee = sol * 190 * 0.0095 * (0.6 + Math.random() * 0.8);
    const room = fund.goal - fund.now;
    fund.now += Math.min(fee, Math.max(0.2, room * 0.02));
    paintFund();
    const line = document.createElement('span');
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; const pick = (n) => Array.from({ length: n }, () => B58[(Math.random() * 58) | 0]).join('');
    line.innerHTML = `<img src="assets/img/avatar-${1 + ((Math.random() * 9) | 0)}.webp" alt="" width="18" height="18"><em>${pick(4)}…${pick(4)}</em> ${kinds[(Math.random() * 4) | 0]} ${sol} SOL · <b>+$${fee.toFixed(2)}</b> to the fund`;
    feed.prepend(line);
    if (!reduce) gsap.from(line, { yPercent: -100, duration: 0.45, ease: 'expo.out' });
    while (feed.children.length > 2) feed.lastChild.remove();
  }, 1700);
  paintVotes();

  if (!reduce) {
    mm.add('(min-width: 800px)', () => {
      const dist = () => Math.max(0, posters.scrollWidth - innerWidth);
      const cards = $$('.poster-card', posters);
      const sk = { v: 0 }; const setSk = () => cards.forEach((c) => c.style.setProperty('--skew', sk.v.toFixed(2) + 'deg'));
      const tw = gsap.to(posters, { x: () => -dist(), ease: 'none',
        scrollTrigger: { trigger: '#vote', start: 'top top', end: () => '+=' + Math.max(innerHeight * 0.6, dist() * 1.2), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: (self) => {
            const v = gsap.utils.clamp(-14, 14, self.getVelocity() / -300);
            if (Math.abs(v) > Math.abs(sk.v)) { gsap.killTweensOf(sk); sk.v = v; setSk(); gsap.to(sk, { v: 0, duration: 0.8, ease: 'power3.out', onUpdate: setSk }); }
          } } });
      gsap.from('.poster', { y: 120, rotate: (i) => (i % 2 ? 4 : -4), autoAlpha: 0, stagger: 0.08, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '#vote', start: 'top 70%', once: true } });
      return () => tw.scrollTrigger && tw.scrollTrigger.kill();
    });
    mm.add('(max-width: 799px)', () => {
      const wrap = $('.vote-pin'); wrap.style.overflowX = 'auto'; wrap.style.scrollSnapType = 'x mandatory';
      $$('.poster').forEach((p) => (p.style.scrollSnapAlign = 'center'));
    });
  } else {
    const wrap = $('.vote-pin'); wrap.style.overflowX = 'auto';
  }

  /* ---------- scene 4: liftoff (the whole screen is the tank) ---------- */
  const fx = setupFx($('#liftfx'));
  const tm = $('#tm'); const pctEl = $('#pct'); const fill = $('#tankfill'); const items = $$('#checklist li'); const usd = $('#tankusd');
  const liftSec = $('#lift'); const ui = $('.lift-ui');
  let launched = false;
  // text over the rising fuel turns ink; the countdown splits exactly at the fuel line
  const sinkEls = $$('.lift-k, .lift-line, .checklist, .tank-num, .lift-ui .tminus');
  const tmEl = $('.lift-ui .tminus');
  function sink(pct) {
    const r = liftSec.querySelector('.lift-pin').getBoundingClientRect();
    const line = r.bottom - r.height * pct * 0.86 / 100;
    sinkEls.forEach((el) => { const b = el.getBoundingClientRect(); el.classList.toggle('is-sunk', line < b.top + b.height / 2); });
    const t = tmEl.getBoundingClientRect();
    tmEl.style.setProperty('--fl', (((line - t.top) / t.height) * 100).toFixed(1) + '%');
  }
  function setLift(p) {
    const pct = Math.min(100, (p / 0.8) * 100);
    fill.style.height = (pct * 0.86) + '%';
    sink(pct);
    pctEl.textContent = Math.floor(pct);
    usd.textContent = `${fmt(3430 * pct / 100)} of $3,430`;
    tm.textContent = pct >= 100 ? '0' : String(Math.max(1, Math.ceil(10 - pct / 10)));
    items.forEach((li) => li.classList.toggle('on', pct >= +li.dataset.at));
    fx.level = pct / 100;
    fx.shake = reduce ? 0 : (pct > 45 ? ((pct - 45) / 55) ** 2 * 9 : 0);
    liftSec.classList.toggle('is-boil', pct > 85);
    if (pct >= 100 && !launched) { launched = true; ignite(); }
    if (pct < 96 && launched) { launched = false; gsap.to('#greenlit', { autoAlpha: 0, duration: 0.3 }); }
  }
  function ignite() {
    if (reduce) { gsap.set('#greenlit', { autoAlpha: 1 }); return; }
    dispatchEvent(new Event('stunt:ignite'));
    fx.burst();
    gsap.timeline()
      .fromTo('#flash', { opacity: 1 }, { opacity: 0, duration: 1.1, ease: 'power2.out' })
      .fromTo('#greenlit', { autoAlpha: 0, scale: 3 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(2.4)' }, 0.06)
      .fromTo('.lift-pin', { y: 18 }, { y: 0, duration: 0.8, ease: 'elastic.out(1.3,.22)' }, 0.1);
  }
  if (!reduce) {
    ScrollTrigger.create({ trigger: '#lift', start: 'top top', end: () => '+=' + innerHeight * (mobile() ? 1.6 : 2.2), pin: '#liftpin', scrub: true, anticipatePin: 1,
      onUpdate: (s) => setLift(s.progress), onToggle: (s) => (fx.active = s.isActive) });
    gsap.ticker.add(() => {
      const s = fx.shake; if (!s) { if (ui.style.transform) ui.style.transform = ''; return; }
      ui.style.transform = `translate(${(Math.random() - 0.5) * s}px, ${(Math.random() - 0.5) * s}px)`;
    });
  } else setLift(1);

  function setupFx(cv) {
    const ctx = cv.getContext('2d');
    const st = { level: 0, shake: 0, active: false, burst: () => { for (let i = 0; i < 260; i++) spawn(true, true); } };
    const P = []; let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(devicePixelRatio, 1.5); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); addEventListener('resize', size);
    // bubbles rise inside the liquid; sparks jump off the surface
    function spawn(spark, big) {
      const surf = H * (1 - st.level * 0.86);
      if (!spark) { P.push({ x: Math.random() * W, y: H + 10, vx: 0, vy: -(1 + Math.random() * 2.5) * (0.6 + st.level), r: 1.5 + Math.random() * 4, life: 1, decay: 0, spark: false, surf }); return; }
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (big ? 1.4 : 0.8);
      const sp = (big ? 8 : 3) + Math.random() * (big ? 18 : 5);
      P.push({ x: Math.random() * W, y: surf, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1 + Math.random() * (big ? 3 : 1.8), life: 1, decay: 0.01 + Math.random() * 0.02, spark: true });
    }
    function frame() {
      requestAnimationFrame(frame);
      if (!st.active && !P.length) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (st.active && st.level > 0.02) {
        const k = mobile() ? 0.5 : 1;
        if (Math.random() < 0.9 * k) spawn(false);
        if (Math.random() < st.level * 1.4 * k) spawn(true, false);
        if (st.level > 0.85) for (let i = 0; i < 3 * k; i++) spawn(true, false);
      }
      const surf = H * (1 - st.level * 0.86);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.x += p.vx; p.y += p.vy;
        if (p.spark) { p.vy += 0.32; p.life -= p.decay; } else { p.x += Math.sin(p.y * 0.03) * 0.4; if (p.y < surf + 4) p.life = 0; }
        if (p.life <= 0 || p.y > H + 20) { P.splice(i, 1); continue; }
        if (p.spark) { ctx.fillStyle = `rgba(255,${200 + ((p.life * 50) | 0)},120,${p.life})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
        else { ctx.strokeStyle = 'rgba(255,240,200,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.stroke(); }
      }
      if (P.length > 900) P.splice(0, P.length - 900);
    }
    if (!reduce) frame();
    return st;
  }

  /* ---------- scene 5: case files ---------- */
  const dz = $('#dossiers');
  const arrows = '<svg viewBox="0 0 24 24"><path d="M9 6 3 12l6 6M15 6l6 6-6 6"/></svg>';
  dz.innerHTML = D.cases.map((c) => `
    <article class="dossier" data-tab="${c.tab}">
      <div class="dossier-meta">
        <i class="clip" aria-hidden="true"></i>
        <h3>${c.title}</h3>
        <p class="df-coin"><img src="${c.logo}" alt="" width="44" height="44" loading="lazy"><b>${c.coin.replace(' (made up)', '')}</b><span>example coin</span></p>
        <dl>
          <div><dt>COIN</dt><dd>${c.coin}</dd></div>
          <div><dt>FUND</dt><dd>${c.fund}</dd></div>
          <div><dt>VOTED BY</dt><dd>${c.votes}</dd></div>
          <div><dt>VENDOR</dt><dd>${c.vendor}</dd></div>
          <div><dt>STATUS</dt><dd>${c.status}</dd></div>
        </dl>
        <span class="stamp">Sample</span>
      </div>
      <div class="compare" role="slider" tabindex="0" aria-label="Drag to compare the previz and an example render" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
        <img src="${c.previz}" alt="Previz render of ${c.title.toLowerCase()}" loading="lazy">
        <img class="cmp-top" src="${c.footage}" alt="Example render of ${c.title.toLowerCase()} for ${c.coin}" loading="lazy">
        <span class="cmp-lab cmp-lab--l">PREVIZ</span>
        <span class="cmp-lab cmp-lab--r"><i class="rec"></i>THE SHOT</span>
        <span class="cmp-tc">TC ${c.tc}</span>
        <span class="cmp-ph">Example render · not real footage</span>
        <span class="cmp-handle">${arrows}</span>
      </div>
    </article>`).join('');
  $$('.compare').forEach((el) => {
    const set = (v) => { v = Math.max(2, Math.min(98, v)); el.style.setProperty('--cut', v + '%'); el.setAttribute('aria-valuenow', Math.round(v)); };
    const fromEvent = (e) => { const r = el.getBoundingClientRect(); set(((e.clientX - r.left) / r.width) * 100); };
    let drag = false;
    el.addEventListener('pointerdown', (e) => { drag = true; el.setPointerCapture(e.pointerId); fromEvent(e); });
    el.addEventListener('pointermove', (e) => drag && fromEvent(e));
    el.addEventListener('pointerup', () => (drag = false));
    el.addEventListener('keydown', (e) => { const v = parseFloat(getComputedStyle(el).getPropertyValue('--cut')) || 50; if (e.key === 'ArrowLeft') set(v - 5); if (e.key === 'ArrowRight') set(v + 5); });
    set(50);
    if (!reduce) {
      const o = { v: 92 };
      gsap.to(o, { v: 50, duration: 1.8, ease: 'power3.inOut', onUpdate: () => set(o.v), scrollTrigger: { trigger: el, start: 'top 70%', once: true } });
    }
  });
  if (!reduce) {
    $$('.dossier').forEach((d, i) => {
      gsap.fromTo(d, { y: 160, rotate: i % 2 ? 3 : -3, autoAlpha: 0.2 }, { y: 0, rotate: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: { trigger: d, start: 'top 95%', end: 'top 55%', scrub: 0.6 } });
      gsap.fromTo(d.querySelector('.stamp'), { scale: 2.6, autoAlpha: 0, rotate: -30 }, { scale: 1, autoAlpha: 0.85, rotate: -9, duration: 0.35, ease: 'back.out(2)', scrollTrigger: { trigger: d, start: 'top 45%', once: true } });
    });
  }

  /* ---------- scene 6: paste a coin ---------- */
  const out = $('#coinfile'); const msg = $('#pastemsg');
  out.innerHTML = '<div class="cf-empty"><b>No file open</b>Paste a pump.fun link, a mint address or a ticker.</div>';
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)), ((seed ^= seed >>> 16) >>> 0) / 4294967296);
  function parse(raw) {
    const s = raw.trim(); if (!s) return null;
    const url = s.match(/pump\.fun\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})/);
    const mint = url ? url[1] : (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s) ? s : null);
    if (mint) return { key: mint, ticker: '$' + mint.slice(0, 4).toUpperCase(), label: mint.slice(0, 4) + '…' + mint.slice(-4), mint: true };
    const t = s.replace(/^\$/, '').replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8);
    if (!t) return null;
    return { key: t, ticker: '$' + t, label: '$' + t, mint: false };
  }
  function openFile(raw) {
    const c = parse(raw);
    if (!c) { msg.textContent = 'That doesn’t look like a pump.fun link, a mint address or a ticker.'; return; }
    const r = rng(hash(c.key));
    const known = D.coins[c.key];
    const order = [...D.stunts].sort(() => r() - 0.5);
    const next = known ? D.stunts.find((s) => s.id === known.next) : (order.find((s) => s.cost) || D.stunts[0]);
    if (known) { order.splice(order.indexOf(next), 1); order.unshift(next); }
    const raised = known ? known.raised : next.cost * (0.18 + r() * 0.74);
    const logo = known ? known.logo : D.standins[hash(c.key) % D.standins.length];
    const art = known ? known.art : 'assets/img/scene-' + next.id + '.webp';
    const pct = raised / next.cost;
    const days = Math.max(1, Math.round((1 - pct) * (4 + r() * 18)));
    const w = order.slice(0, 4).map(() => 0.1 + r()); w.sort((a, b) => b - a); const tot = w.reduce((a, b) => a + b, 0);
    const vote = [next, ...order.filter((s) => s !== next).slice(0, 3)].map((s, i) => ({ s, p: Math.round((w[i] / tot) * 100) }));
    const fundShare = [60, 70, 75, 80][(r() * 4) | 0];
    const C = 2 * Math.PI * 64;
    out.innerHTML = `
      <div class="cf-art"><img src="${art}" alt="" ><span class="cf-tag">${known ? 'Example coin · simulated' : 'Simulated file'}</span>
        <div class="cf-id"><img class="cf-logo" src="${logo}" alt="${known ? known.name + ' logo' : 'Stand-in coin art'}" width="72" height="72"><div><p class="cf-tick">${c.ticker}</p><p class="cf-name">${known ? known.name + ' · mcap ' + known.mcap + ' · ' + known.holders + ' holders' : 'Stand-in art: the coin’s own image loads from pump.fun at launch'}</p></div></div></div>
      <div class="cf-body">
        <div class="ring"><svg viewBox="0 0 150 150"><circle class="rb" cx="75" cy="75" r="64"/><circle class="rf" cx="75" cy="75" r="64" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg><p><b>${Math.round(pct * 100)}%</b>funded</p></div>
        <div class="cf-rows">
          <div class="cf-row">Coin<b>${c.label}</b></div>
          <div class="cf-row">Next stunt<b>${next.title}</b></div>
          <div class="cf-row">Stunt fund<b>${fmt(raised)} of ${fmt(next.cost)}</b></div>
          <div class="cf-row">At this week's volume<b>~${days} day${days > 1 ? 's' : ''} to go</b></div>
        </div>
        <div class="cf-votes">${vote.map((v) => `<div class="cf-vote"><span>${v.s.title}</span><i style="--w:0%" data-w="${v.p}%"></i><span>${v.p}%</span></div>`).join('')}</div>
        <div class="cf-split" title="Creator fee split"><span class="s1" style="flex:${fundShare}">Stunt fund ${fundShare}%</span><span class="s2" style="flex:${95 - fundShare}">Creator ${95 - fundShare}%</span><span class="s3" style="flex:5">STUNT 5%</span></div>
      </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      out.querySelector('.rf').style.strokeDashoffset = C * (1 - pct);
      $$('.cf-vote i', out).forEach((i) => i.style.setProperty('--w', i.dataset.w));
    }));
    if (!reduce) gsap.from(out.children, { y: 30, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: 'expo.out' });
    STAGE.mascot = known ? known.logo.replace('logo-', 'cut-') : null;
    STAGE.ticker = c.ticker.slice(0, 8); STAGE.tickerRev++;
    msg.textContent = `Simulated from ${c.mint ? 'the address' : 'the ticker'}: live coin data arrives at launch. The swarm and the banner up top now fly ${c.ticker}.`;
  }
  $('#pasteform').addEventListener('submit', (e) => { e.preventDefault(); openFile($('#coin').value); });
  $$('.paste-try button').forEach((b) => b.addEventListener('click', () => { $('#coin').value = b.dataset.t; openFile(b.dataset.t); }));

  /* ---------- how: progress lines ---------- */
  if (!reduce) {
    $$('.step').forEach((s, i) => gsap.fromTo(s, { '--prog': '0%' }, { '--prog': '100%', ease: 'none', scrollTrigger: { trigger: '.steps', start: `top ${80 - i * 8}%`, end: `top ${50 - i * 8}%`, scrub: 0.5 } }));
    gsap.from('.step-n', { yPercent: 40, autoAlpha: 0, stagger: 0.1, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: '.steps', start: 'top 80%', once: true } });
    gsap.fromTo('.credits-roll', { y: 160 }, { y: 0, ease: 'none', scrollTrigger: { trigger: '.credits', start: 'top bottom', end: 'top 20%', scrub: 0.5 } });
    gsap.fromTo('.wordmark', { yPercent: 30, letterSpacing: '0.12em' }, { yPercent: 0, letterSpacing: '-0.01em', ease: 'none', scrollTrigger: { trigger: '.credits', start: 'top 60%', end: 'bottom bottom', scrub: 0.5 } });
  }

  /* ---------- scene slates: a clapper marks each new scene ---------- */
  if (!reduce) {
    const slate = $('#slate'), sn = $('#slate-n'), stt = $('#slate-t'), clap = $('.slate-clap');
    let cur = null;
    const play = (sec) => {
      if (cur === sec) return; cur = sec;
      sn.textContent = sec.dataset.scene; stt.textContent = sec.dataset.title;
      dispatchEvent(new Event('stunt:slate'));
      gsap.killTweensOf([slate, clap]);
      gsap.timeline()
        .set(slate, { visibility: 'visible' })
        .fromTo(slate, { xPercent: 130, rotate: 6 }, { xPercent: 0, rotate: 0, duration: 0.5, ease: 'expo.out' })
        .fromTo(clap, { rotate: -24 }, { rotate: 0, duration: 0.16, ease: 'power4.in' }, 0.42)
        .fromTo(slate, { y: 0 }, { y: 3, duration: 0.05, yoyo: true, repeat: 1 }, 0.58)
        .to(slate, { xPercent: 130, duration: 0.45, ease: 'power3.in' }, 1.9)
        .set(slate, { visibility: 'hidden' });
    };
    $$('[data-scene]').forEach((sec) => ScrollTrigger.create({ trigger: sec, start: () => (mobile() ? 'top 25%' : 'top 55%'), end: 'bottom 45%', onEnter: () => play(sec), onEnterBack: () => play(sec) }));
  }

  addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
