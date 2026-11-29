/* Game controller: screens, input, loop, camera direction, progress */
(function () {
  'use strict';
  const A = window.RRAudio, Sim = window.RRSim, { LEVELS, WORLDS } = window.RRLevels;
  const $ = (id) => document.getElementById(id);
  const cv = $('game');
  const params = new URLSearchParams(location.search);
  const W = 1280, H = 720, STEP = 1 / 60;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked: progress lives for this visit only */ } },
  };
  const progress = store.get('rr_progress', { stars: {} });
  if (params.get('unlock')) LEVELS.forEach((_, i) => { if (!progress.stars[i]) progress.stars[i] = 0; });
  const starsOf = (i) => progress.stars[i] || 0;
  const unlocked = (i) => i === 0 || params.has('unlock') || starsOf(i - 1) > 0;

  let R;
  const G = {
    screen: 'loading', sim: null, li: 0, aiming: false, hover: false, aimAngle: -0.2, acc: 0, slowT: 0, slowFocus: null,
    mood: null, introT: 0, paused: false, worldSel: 0, demo: null, demoT: 0, lastKill: null, autoAngles: null, hintT: 0,
  };

  // ---------------- screens ----------------
  function show(screen) {
    G.screen = screen;
    $('screen-title').hidden = screen !== 'title';
    $('screen-levels').hidden = screen !== 'levels';
    $('hud').hidden = screen !== 'game';
    if (screen !== 'game') closeModal();
  }

  function goTitle() {
    show('title');
    G.sim = null;
    startDemo();
    A.playMusic('music_menu');
  }

  function startDemo() {
    const L = LEVELS[2];
    G.demo = new Sim(L);
    G.demoT = 0;
    R.setTheme('meadow', 11);
    R.focus(W / 2 + 40, H / 2 + 10, 1.04, true);
  }

  function goLevels(wi) {
    show('levels');
    G.sim = null; G.demo = null;
    if (wi != null) G.worldSel = wi;
    else { let next = LEVELS.findIndex((_, i) => unlocked(i) && !starsOf(i)); if (next < 0) next = 0; G.worldSel = (next / 8) | 0; }
    buildLevels();
    A.playMusic('music_menu');
  }

  function buildLevels() {
    const total = LEVELS.reduce((s, _, i) => s + starsOf(i), 0);
    $('star-total').textContent = `${total}/${LEVELS.length * 3}`;
    const ws = $('worlds'); ws.innerHTML = '';
    const bgs = { meadow: 'backgroundColorGrass', desert: 'backgroundColorDesert', frost: 'backgroundCastles' };
    WORLDS.forEach((w, wi) => {
      const first = wi * 8, open = unlocked(first);
      const st = LEVELS.slice(first, first + 8).reduce((s, _, k) => s + starsOf(first + k), 0);
      const b = document.createElement('button');
      b.className = 'world' + (wi === G.worldSel ? ' sel' : '') + (open ? '' : ' locked');
      b.style.backgroundImage = `url(assets/img/bg/${bgs[w.id]}.png)`;
      b.innerHTML = `<span class="w-stars"><img src="assets/img/ui/star.png" alt="">${st}/24</span><span class="w-name">${wi + 1}. ${w.name}</span><span class="w-blurb">${w.blurb}</span>`;
      b.setAttribute('aria-label', `${w.name}${open ? '' : ' (locked)'}`);
      b.onclick = () => { if (!open) { A.play('error'); shake(b); return; } A.play('select'); G.worldSel = wi; buildLevels(); };
      ws.appendChild(b);
    });
    R.setTheme(WORLDS[G.worldSel].id, 5 + G.worldSel);
    R.focus(W / 2, H / 2, 1, true);
    const grid = $('grid'); grid.innerHTML = '';
    const nextOpen = LEVELS.findIndex((_, i) => unlocked(i) && !starsOf(i));
    for (let k = 0; k < 8; k++) {
      const i = G.worldSel * 8 + k, open = unlocked(i), s = starsOf(i);
      const t = document.createElement('button');
      t.className = 'tile' + (open ? '' : ' locked') + (i === nextOpen ? ' next' : '') + (s ? ' done' : '');
      t.setAttribute('aria-label', open ? `Level ${G.worldSel + 1}-${k + 1}: ${LEVELS[i].name}, ${s} stars` : 'Locked level');
      if (open) {
        t.innerHTML = `<span>${k + 1}</span><span class="mini">${[1, 2, 3].map((n) => `<img src="assets/img/ui/star.png" class="${n <= s ? '' : 'off'}" alt="">`).join('')}</span>`;
        t.onclick = () => { A.play('click'); startLevel(i); };
      } else {
        t.innerHTML = '<img class="lock" src="assets/img/ui/i_locked.png" alt="">';
        t.onclick = () => { A.play('error'); shake(t); };
      }
      grid.appendChild(t);
    }
  }
  function shake(el) { el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 260 }); }

  // ---------------- levels ----------------
  function startLevel(i) {
    const L = LEVELS[i];
    G.li = i; G.sim = new Sim(L); G.demo = null;
    G.mood = null; G.aiming = false; G.slowT = 0; G.acc = 0; G.paused = false; G.lastKill = null;
    show('game');
    R.setTheme(L.world, i * 7 + 3);
    // intro: start framed on the enemies, then pull back to the full arena
    const en = G.sim.enemies().filter((e) => e.t !== 'c');
    const cx = en.reduce((s, e) => s + e.body.position.x, 0) / Math.max(1, en.length);
    const cy = en.reduce((s, e) => s + e.body.position.y, 0) / Math.max(1, en.length);
    R.focus(cx, cy, 1.25, true);
    G.introT = 1.0;
    const tgt = en[0] ? en[0].body.position : { x: 900, y: 500 };
    G.aimAngle = Math.atan2(tgt.y - (L.hero[1] - Sim.SHOULDER), tgt.x - L.hero[0]);
    G.sim.hero.aim = G.aimAngle; G.sim.hero.face = Math.cos(G.aimAngle) >= 0 ? 1 : -1;
    $('lvl-num').textContent = `${L.wi + 1}-${L.num}`;
    $('lvl-name').textContent = L.name;
    $('par-txt').textContent = `${L.par} shot${L.par > 1 ? 's' : ''}`;
    $('par').setAttribute('aria-label', `Three stars for clearing in ${L.par} shot${L.par > 1 ? 's' : ''}`);
    const bn = $('banner'); bn.hidden = true; $('b-num').textContent = `${L.wi + 1}-${L.num}`; $('b-name').textContent = L.name;
    void bn.offsetWidth; bn.hidden = false; clearTimeout(G.bannerTO); G.bannerTO = setTimeout(() => { bn.hidden = true; }, 2150);
    updateAmmo();
    const hint = $('hint');
    if (L.hint) { hint.innerHTML = L.hint; hint.hidden = false; G.hintT = 0; } else hint.hidden = true;
    A.playMusic('music_game'); A.duck(false);
    A.play('select');
  }

  function updateAmmo() {
    const s = G.sim; if (!s) return;
    const el = $('ammo');
    const n = s.L.shots;
    if (el.children.length !== n) { el.innerHTML = ''; for (let i = 0; i < n; i++) { const im = document.createElement('img'); im.alt = ''; el.appendChild(im); } }
    [...el.children].forEach((im, i) => {
      const spent = i >= s.shotsLeft;
      im.src = spent ? 'assets/img/ui/bullet_empty_long.png' : 'assets/img/ui/bullet_gold_long.png';
      im.classList.toggle('spent', spent);
    });
    el.setAttribute('aria-label', `${s.shotsLeft} bullets left`);
  }

  function fire() {
    const s = G.sim;
    if (!s || G.paused || G.mood) return;
    if (s.fire(G.aimAngle)) {
      updateAmmo();
      const h = $('hint'); if (!h.hidden) { h.style.transition = 'opacity .4s'; h.style.opacity = '0'; setTimeout(() => { h.hidden = true; h.style.opacity = ''; }, 400); }
    }
  }

  // ---------------- events → fx + sound ----------------
  function onEvents(sim, live) {
    for (const ev of sim.events) {
      R.burst(ev);
      if (!live) continue;
      sound(ev);
      if (ev.type === 'kill' && ev.ent.t !== 'c') G.lastKill = { x: ev.x, y: ev.y };
      if (ev.type === 'lastkill') { G.slowT = 0.95; G.slowFocus = G.lastKill || { x: W / 2, y: H / 2 }; }
      if (ev.type === 'won') onWin(ev.stars);
      if (ev.type === 'lost') onLose(ev.reason);
    }
    sim.events.length = 0;
  }
  function sound(ev) {
    switch (ev.type) {
      case 'shot': A.play('shot', { vol: 0.55, rate: 1.15 }); break;
      case 'bounce':
        if (ev.mat === 'metal') A.pick('ric_metal', 3, { vol: 0.5 });
        else if (ev.mat === 'wood') A.pick('wood', 2, { vol: 0.7 });
        else if (ev.mat === 'robot') A.play('robot', { vol: 0.45, rate: 1.3 });
        else A.pick('ric_stone', 2, { vol: 0.55, rate: 1.4 });
        break;
      case 'kill': if (ev.ent.t === 'r') { A.play('robot', { vol: 0.6, rate: 0.8 }); A.pick('thud', 2); } else A.pick('splat', 2, { vol: 0.8, rate: ev.ent.t === 'c' ? 1.4 : 1 }); break;
      case 'glass': A.pick('glass', 2, { vol: 0.6 }); break;
      case 'boom': A.pick('boom', 2, { vol: 0.85 }); A.play('boomlow', { vol: 0.9 }); break;
      case 'rope': A.play('rope', { vol: 0.8, rate: 1.3 }); break;
      case 'portal': A.play('portal', { vol: 0.5, rate: 1.4 }); break;
      case 'thud': {
        const vol = Math.min(0.7, (ev.v - 3) / 10);
        if (ev.mat === 'wood' || ev.mat === 'tnt') A.pick('wood', 2, { vol }); else if (ev.mat === 'metal') A.pick('ric_metal', 3, { vol: vol * 0.6 }); else A.pick('thud', 2, { vol });
        break;
      }
      case 'combo': A.play('combo', { vol: 0.5 }); break;
    }
  }

  function onWin(stars) {
    const i = G.li;
    G.mood = 'won';
    const prev = starsOf(i);
    progress.stars[i] = Math.max(prev, stars);
    store.set('rr_progress', progress);
    A.duck(true); A.play('win', { vol: 0.7, jitter: 0 });
    const L = LEVELS[i], last = i === LEVELS.length - 1;
    setTimeout(() => {
      if (G.screen !== 'game' || G.li !== i) return;
      const used = G.sim.shotsUsed;
      const sub = stars === 3 ? `Perfect! Cleared in <b>${used} shot${used > 1 ? 's' : ''}</b>.` : `Cleared in <b>${used}</b> shots. Do it in <b>${L.par}</b> for 3 stars.`;
      openModal({
        title: last ? 'Kingdom saved!' : 'Level clear!', cls: 'good', stars, sub: last ? sub + '<br>Every zombie in the land is popped. Legend.' : sub,
        buttons: [
          { icon: 'i_menuGrid', cls: 'blue', label: 'Levels', on: () => goLevels(L.wi) },
          { icon: 'i_return', cls: 'yellow', label: 'Retry', on: () => startLevel(i) },
          last ? { text: 'Title', cls: 'green', on: goTitle } : { text: 'Next', icon2: 'icon_play_dark', cls: 'green', big: true, on: () => startLevel(i + 1) },
        ],
      });
    }, 650);
  }
  function onLose(reason) {
    G.mood = 'lost';
    A.duck(true); A.play('lose', { vol: 0.7, jitter: 0 });
    const i = G.li;
    setTimeout(() => {
      if (G.screen !== 'game' || G.li !== i) return;
      const tips = ['Look for surfaces you can bounce off.', 'A bullet keeps flying after it pops a zombie.', 'Ropes, planks and TNT do the heavy lifting.', 'Watch where the aim line meets a wall. That is your first bounce.'];
      openModal({
        title: reason === 'civ' ? 'Civilian down!' : 'Out of bullets!', cls: '',
        sub: reason === 'civ' ? 'Rangers protect people. Keep shots away from the townsfolk.' : tips[(Math.random() * tips.length) | 0],
        buttons: [
          { icon: 'i_menuGrid', cls: 'blue', label: 'Levels', on: () => goLevels(LEVELS[i].wi) },
          { text: 'Retry', icon2: 'icon_repeat_light', cls: 'yellow', big: true, on: () => startLevel(i) },
        ],
      });
    }, 900);
  }

  function pause() {
    if (G.screen !== 'game' || G.mood || G.paused) return;
    G.paused = true; A.play('click'); A.duck(true);
    openModal({
      title: 'Paused', cls: 'neutral', sub: `${LEVELS[G.li].wi + 1}-${LEVELS[G.li].num} · ${LEVELS[G.li].name}<br>Par: ${LEVELS[G.li].par} shot${LEVELS[G.li].par > 1 ? 's' : ''} for 3 stars`,
      toggles: true,
      buttons: [
        { icon: 'i_menuGrid', cls: 'blue', label: 'Levels', on: () => goLevels(LEVELS[G.li].wi) },
        { icon: 'i_return', cls: 'yellow', label: 'Restart', on: () => startLevel(G.li) },
        { text: 'Resume', icon2: 'icon_play_dark', cls: 'green', big: true, on: resume },
      ],
    });
  }
  function resume() { G.paused = false; closeModal(); A.duck(false); }

  // ---------------- modal ----------------
  function openModal(o) {
    const m = $('modal'); m.hidden = false;
    const t = $('m-title'); t.textContent = o.title; t.className = 'ribbon ' + (o.cls || '');
    const st = $('m-stars'); st.innerHTML = '';
    if (o.stars) {
      for (let k = 0; k < 3; k++) { const im = document.createElement('img'); im.src = 'assets/img/ui/star_outline.png'; im.alt = ''; st.appendChild(im); }
      for (let k = 0; k < o.stars; k++) setTimeout(() => { const im = st.children[k]; if (!im) return; im.src = 'assets/img/ui/star.png'; im.classList.add('pop'); A.play('star' + (k + 1), { vol: 0.6, jitter: 0 }); }, 350 + k * 330);
      st.setAttribute('aria-label', `${o.stars} of 3 stars`);
    }
    $('m-sub').innerHTML = o.sub || '';
    const bs = $('m-btns'); bs.innerHTML = '';
    if (o.toggles) {
      const tg = document.createElement('div'); tg.className = 'toggles';
      tg.appendChild(toggleBtn('music')); tg.appendChild(toggleBtn('sfx'));
      bs.appendChild(tg);
    }
    for (const b of o.buttons) {
      const el = document.createElement('button');
      if (b.text) { el.className = `btn-rect ${b.cls}${b.big ? ' big' : ''}`; el.innerHTML = (b.icon2 ? `<img src="assets/img/ui/${b.icon2}.png" alt="">` : '') + b.text; }
      else { el.className = `btn-round ${b.cls}`; el.innerHTML = `<img src="assets/img/ui/${b.icon}.png" alt="">`; el.setAttribute('aria-label', b.label); }
      el.onclick = () => { A.play('click'); b.on(); };
      bs.appendChild(el);
    }
    const primary = bs.querySelector('.big'); if (primary) setTimeout(() => primary.focus({ preventScroll: true }), 50);
  }
  function closeModal() { $('modal').hidden = true; }

  function toggleBtn(kind) {
    const b = document.createElement('button');
    const sync = () => {
      const on = kind === 'music' ? A.musicOn : A.sfxOn;
      b.className = 'btn-round blue' + (on ? '' : ' off');
      b.innerHTML = `<img src="assets/img/ui/${kind === 'music' ? (on ? 'i_musicOn' : 'i_musicOff') : (on ? 'i_audioOn' : 'i_audioOff')}.png" alt="">`;
      b.setAttribute('aria-label', `${kind === 'music' ? 'Music' : 'Sound effects'} ${on ? 'on' : 'off'}`);
    };
    b.onclick = () => { A.unlock(); if (kind === 'music') A.setMusic(!A.musicOn); else A.setSfx(!A.sfxOn); A.play('click'); sync(); syncTitleToggles(); };
    sync();
    return b;
  }
  function syncTitleToggles() {
    $('btn-music').classList.toggle('off', !A.musicOn); $('btn-music').firstElementChild.src = `assets/img/ui/${A.musicOn ? 'i_musicOn' : 'i_musicOff'}.png`;
    $('btn-sfx').classList.toggle('off', !A.sfxOn); $('btn-sfx').firstElementChild.src = `assets/img/ui/${A.sfxOn ? 'i_audioOn' : 'i_audioOff'}.png`;
  }

  // ---------------- input ----------------
  function aimAt(clientX, clientY) {
    const s = G.sim; if (!s) return;
    const r = cv.getBoundingClientRect();
    const p = R.toWorld(clientX - r.left, clientY - r.top);
    const px = s.hero.x, py = s.hero.y - Sim.SHOULDER;
    if (Math.hypot(p.x - px, p.y - py) < 24) return;
    G.aimAngle = Math.atan2(p.y - py, p.x - px);
    s.hero.aim = G.aimAngle; s.hero.face = Math.cos(G.aimAngle) >= 0 ? 1 : -1;
  }
  cv.addEventListener('pointerdown', (e) => {
    A.unlock();
    if (G.screen !== 'game' || G.paused || G.mood || !G.sim) return;
    if (!G.sim.canFire()) return;
    G.aiming = true; cv.setPointerCapture(e.pointerId);
    aimAt(e.clientX, e.clientY);
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    if (G.screen !== 'game' || !G.sim) return;
    if (G.aiming) aimAt(e.clientX, e.clientY);
    else if (e.pointerType === 'mouse' && !G.paused && !G.mood) { G.hover = true; aimAt(e.clientX, e.clientY); }
  });
  cv.addEventListener('pointerup', (e) => { if (G.aiming) { G.aiming = false; aimAt(e.clientX, e.clientY); fire(); } });
  cv.addEventListener('pointercancel', () => { G.aiming = false; });
  cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') G.hover = false; });
  window.addEventListener('keydown', (e) => {
    if (G.screen !== 'game') return;
    if (e.key === 'Escape' || e.key === 'p') { G.paused ? resume() : pause(); return; }
    if (G.paused || G.mood || !G.sim) { if (e.key === 'Enter' && G.mood === 'won' && G.li < LEVELS.length - 1) startLevel(G.li + 1); else if ((e.key === 'r' || e.key === 'Enter') && G.mood) startLevel(G.li); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { G.aimAngle -= 0.012 * (e.shiftKey ? 4 : 1); G.hover = true; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { G.aimAngle += 0.012 * (e.shiftKey ? 4 : 1); G.hover = true; }
    G.sim.hero.aim = G.aimAngle; G.sim.hero.face = Math.cos(G.aimAngle) >= 0 ? 1 : -1;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fire(); }
    if (e.key === 'r') startLevel(G.li);
  });

  $('btn-play').onclick = () => { A.unlock(); A.play('select'); goLevels(); };
  $('btn-back').onclick = () => { A.play('back'); goTitle(); };
  $('btn-pause').onclick = pause;
  $('btn-restart').onclick = () => { A.play('click'); startLevel(G.li); };
  $('btn-music').onclick = () => { A.unlock(); A.setMusic(!A.musicOn); A.play('click'); syncTitleToggles(); };
  $('btn-sfx').onclick = () => { A.unlock(); A.setSfx(!A.sfxOn); A.play('click'); syncTitleToggles(); };
  $('btn-rotate-ok').onclick = () => { G.rotateOk = true; $('rotate').hidden = true; };
  document.addEventListener('pointerdown', () => A.unlock(), { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); for (const k in A.music) A.music[k].pause(); } else if (A.musicOn && A.current) { const el = A.music[A.current]; if (el) el.play().catch(() => {}); } });

  function checkRotate() {
    const portrait = innerHeight > innerWidth * 1.05 && matchMedia('(pointer: coarse)').matches;
    $('rotate').hidden = !portrait || G.rotateOk || G.screen === 'loading';
  }
  window.addEventListener('resize', () => { R && R.resize(); checkRotate(); });

  // ---------------- loop ----------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (G.screen === 'game' && G.sim) tickGame(dt);
    else if (G.screen === 'title' && G.demo) tickDemo(dt);
    else R.focus(W / 2 + Math.sin(now / 4000) * 60, H / 2, 1.02, false);
    if (G.screen !== 'loading') {
      const s = G.screen === 'game' ? G.sim : G.screen === 'title' ? G.demo : null;
      const canAim = s && G.screen === 'game' && s.canFire() && !G.mood && !G.paused;
      R.frame(s, dt * (G.slowT > 0 ? 0.35 : 1), {
        aiming: canAim && (G.aiming || G.hover), aimAngle: G.aimAngle, mood: G.mood || (G.screen === 'title' ? G.demoMood : null),
        debugPath: window.RR_DEBUG_PATHS,
      });
    }
    requestAnimationFrame(frame);
  }

  function tickGame(dt) {
    const s = G.sim;
    if (!G.paused) {
      let ts = 1;
      if (G.slowT > 0) { G.slowT -= dt; ts = 0.22; }
      G.acc += dt * ts;
      let n = 0;
      while (G.acc >= STEP && n < 4) { s.step(); onEvents(s, true); G.acc -= STEP; n++; }
      if (n === 4) G.acc = 0;
      if (G.autoAngles && G.autoAngles.length && s.canFire() && s.quietSteps > 8) { G.aimAngle = G.autoAngles.shift() * Math.PI / 180; s.hero.aim = G.aimAngle; fire(); }
    }
    // camera direction
    if (G.introT > 0) { G.introT -= dt; if (G.introT <= 0.35) R.focus(W / 2, H / 2, 1, false); }
    else if (G.slowT > 0 && G.slowFocus) R.focus(G.slowFocus.x, G.slowFocus.y - 30, 1.22, false);
    else if (s.bullets.length) { const b = s.bullets[0]; R.focus(W / 2 + (b.x - W / 2) * 0.22, H / 2 + (b.y - H / 2) * 0.16, 1.05, false); }
    else if (G.mood === 'won') R.focus(s.hero.x + 120, s.hero.y - 120, 1.15, false);
    else { const ax = (G.aiming || G.hover) ? Math.cos(G.aimAngle) * 18 : 0; R.focus(W / 2 + ax, H / 2, 1, false); }
  }

  function tickDemo(dt) {
    const s = G.demo;
    G.demoT += dt;
    G.acc += dt;
    while (G.acc >= STEP) { s.step(); onEvents(s, false); G.acc -= STEP; }
    if (G.demoT > 2.2 && s.canFire() && s.shotsUsed === 0) { s.hero.aim = -17.5 * Math.PI / 180; s.fire(s.hero.aim); }
    else if (s.shotsUsed === 0) { s.hero.aim = -0.05 + Math.sin(G.demoT * 1.5) * 0.18 - (G.demoT / 2.2) * 0.25; }
    G.demoMood = s.state === 'won' ? 'won' : null;
    if (s.state === 'won' && G.demoT > 7) startDemo();
    R.focus(W / 2 + Math.sin(G.demoT / 3) * 50, H / 2 + 10, 1.04, false);
  }

  // ---------------- boot ----------------
  window.RRAssets.load((p) => { $('load-bar').style.width = (p * 100).toFixed(0) + '%'; }).then(() => {
    R = new window.RRRenderer(cv);
    window.RRGame = { G, R, startLevel, goLevels, goTitle, LEVELS };
    const lv = params.get('level');
    if (params.get('auto')) G.autoAngles = params.get('auto').split(',').map(Number);
    if (lv) startLevel(Math.max(0, Math.min(LEVELS.length - 1, (+lv | 0) - 1)));
    else if (params.get('screen') === 'levels') goLevels();
    else goTitle();
    syncTitleToggles();
    const ld = $('loading'); ld.classList.add('out'); setTimeout(() => { ld.hidden = true; }, 520);
    checkRotate();
    requestAnimationFrame(frame);
  });
})();
