/* Game controller: screens, input, loop, camera direction, progress */
(function () {
  'use strict';
  const A = window.RRAudio, Sim = window.RRSim, { LEVELS, WORLDS } = window.RRLevels;
  const $ = (id) => document.getElementById(id);
  const cv = $('game');
  const params = new URLSearchParams(location.search);
  const W = 1280, H = 720, STEP = 1 / 60;

  // saves go through the platform layer (Playgama storage on portals, localStorage elsewhere)
  const PF = window.RRPlatform;
  const store = {
    get(k, d) { try { const v = PF.get(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { PF.set(k, JSON.stringify(v)); },
  };
  const progress = store.get('hx_progress', { stars: {} });
  
  const starsOf = (i) => (LEVELS[i] && progress.stars[LEVELS[i].key]) || 0;
  const inWorld = (wi) => LEVELS.map((l, i) => i).filter((i) => LEVELS[i].wi === wi);
  // open if it is the first, the previous one is cleared, or it was cleared before (keeps old saves open when worlds are added)
  // a hunt opens once 12 levels of the hunt before it are cleared (no need to finish all 26 first)
  const huntOpen = (wi) => wi === 0 || LEVELS.filter((l, k) => l.wi === wi - 1 && starsOf(k) > 0).length >= 12;
  const unlocked = (i) => i === 0 || params.has('unlock') || starsOf(i) > 0 || (LEVELS[i].num === 1 && huntOpen(LEVELS[i].wi)) || (LEVELS[i].num > 1 && starsOf(i - 1) > 0) || !!(progress.skipped && LEVELS[i - 1] && LEVELS[i].num > 1 && progress.skipped[LEVELS[i - 1].key]);

  progress.stats = progress.stats || { kills: 0, robots: 0, crush: 0, bosses: 0, ones: 0, booms: 0 };
  progress.ach = progress.ach || {};
  const HEROES = [{ id: 'vex', name: 'Vex', need: 0, price: 0 }, { id: 'kade', name: 'Kade', need: 20, price: 400 }];
  // gun skins: cosmetic only (laser sight, tracer, muzzle flash); the bullet itself never changes
  const SKINS = [
    { id: 'std', name: 'Standard', price: 0 },
    { id: 'gold', name: 'Gold Rush', price: 150, laser: '#ffd23a', t1: '#ff9d00', t2: '#ffe680', core: '#fff6d0' },
    { id: 'plasma', name: 'Plasma', price: 250, laser: '#ff3ad6', t1: '#7a3aff', t2: '#35e6ff', core: '#eefcff' },
    { id: 'inferno', name: 'Inferno', price: 350, laser: '#ff5a1f', t1: '#ff2a10', t2: '#ffb347', core: '#fff0c0' },
    { id: 'toxic', name: 'Toxic', price: 450, laser: '#7dff3a', t1: '#18d878', t2: '#d8ff5a', core: '#f2ffe0' },
    { id: 'phantom', name: 'Phantom', price: 600, laser: '#c9a7ff', t1: '#8a6aff', t2: '#f4eaff', core: '#ffffff' },
  ];
  const totalStars = () => LEVELS.reduce((s, _, i) => s + starsOf(i), 0);
  progress.coins = progress.coins || 0; progress.owned = progress.owned || { std: 1, vex: 1 }; progress.skin = progress.skin || 'std';
  function addCoins(n) { progress.coins += n; store.set('hx_progress', progress); const c = $('coin-total'); if (c) c.textContent = progress.coins; }
  function applySkin() { const sk = SKINS.find((x) => x.id === (G.trySkin || progress.skin)); if (R) R.skin = sk && sk.laser ? sk : null; }
  const heroOpen = (h) => totalStars() >= h.need || !!progress.owned[h.id];
  const ACH = [
    { id: 'first', name: 'First Pop', desc: 'Drop your first skeleton.' },
    { id: 'kebab', name: 'Shish Kebab', desc: 'Three kills with a single bullet.' },
    { id: 'rampage', name: 'Rampage', desc: 'Five kills with a single bullet.' },
    { id: 'trick', name: 'Trick Shot', desc: 'Kill after 4 or more bounces.' },
    { id: 'pinball', name: 'Pinball Wizard', desc: 'Kill after 9 or more bounces.' },
    { id: 'worm', name: 'Wormhole Wrangler', desc: 'Kill with a bullet that went through a portal.' },
    { id: 'chain', name: 'Chain Gang', desc: 'Set off three TNT blasts with one bullet.' },
    { id: 'gravity', name: 'Gravity Works', desc: 'Squash 10 enemies with falling things.' },
    { id: 'scrap', name: 'Scrap Collector', desc: 'Destroy 10 sentries.' },
    { id: 'giant', name: 'Giant Slayer', desc: 'Defeat a bone brute.' },
    { id: 'sharp', name: 'Sharpshooter', desc: 'Clear 10 levels with a single shot.' },
    { id: 'stars30', name: 'Star Collector', desc: 'Earn 30 stars.' },
    { id: 'stars60', name: 'Star Hoarder', desc: 'Earn 60 stars.' },
    { id: 'perfect', name: 'Legend of the Range', desc: 'Earn every star in the game.' },
    { id: 'world4', name: 'Red Alert', desc: 'Clear every level in the Red District.' },
  ];

  let R;
  const G = {
    screen: 'loading', sim: null, li: 0, aiming: false, hover: false, aimAngle: -0.2, acc: 0, slowT: 0, slowFocus: null,
    fails: {}, adOpen: false, mood: null, introT: 0, paused: false, worldSel: 0, demo: null, demoT: 0, lastKill: null, autoAngles: null, hintT: 0,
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
    R.setFit(null); R.setTheme('neon', 11, 'dusk');
    R.focus(W / 2 + 40, H / 2 + 10, 1.04, true);
  }

  function goLevels(wi) {
    show('levels');
    G.sim = null; G.demo = null;
    if (wi != null) G.worldSel = wi;
    else { let next = LEVELS.findIndex((_, i) => unlocked(i) && !starsOf(i)); if (next < 0) next = 0; G.worldSel = LEVELS[next].wi; }
    buildLevels();
    A.playMusic('music_menu');
  }

  function buildLevels() {
    const total = LEVELS.reduce((s, _, i) => s + starsOf(i), 0);
    $('star-total').textContent = `${total}/${LEVELS.length * 3}`; $('coin-total').textContent = progress.coins;
    const ws = $('worlds'); ws.innerHTML = '';
    const bgs = { wild: 'nat_card', neon: 'neon_near-buildings-bg', town: 'town_middleground', grave: 'cem_background', red: 'red_front' };
    WORLDS.forEach((w, wi) => {
      const ids = inWorld(wi), first = ids[0], open = unlocked(first);
      const st = ids.reduce((s, i) => s + starsOf(i), 0);
      const b = document.createElement('button');
      b.className = 'world' + (wi === G.worldSel ? ' sel' : '') + (open ? '' : ' locked');
      b.style.backgroundImage = `url(assets/env/${bgs[w.id]}.png)`;
      b.innerHTML = `<span class="w-stars">${RRIcons.star(true)}${st}/${ids.length * 3}</span>${open ? '' : `<span class="w-lock">${RRIcons.icon('lock')}</span>`}<span class="w-name">${wi + 1}. ${w.name}</span><span class="w-blurb">${w.blurb}</span>`;
      b.setAttribute('aria-label', `${w.name}${open ? '' : ' (locked)'}`);
      b.onclick = () => { if (!open) { A.play('error'); shake(b); return; } A.play('select'); G.worldSel = wi; buildLevels(); };
      ws.appendChild(b);
    });
    R.setFit(null); R.setTheme(WORLDS[G.worldSel].theme || WORLDS[G.worldSel].id, 5 + G.worldSel, WORLDS[G.worldSel].theme ? 'day' : 'dusk');
    R.focus(W / 2, H / 2, 1, true);
    const grid = $('grid'); grid.innerHTML = '';
    const nextOpen = LEVELS.findIndex((_, i) => unlocked(i) && !starsOf(i));
    const ids = inWorld(G.worldSel);
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k], open = unlocked(i), s = starsOf(i);
      const t = document.createElement('button');
      t.className = 'tile' + (open ? '' : ' locked') + (i === nextOpen ? ' next' : '') + (s ? ' done' : '');
      t.setAttribute('aria-label', open ? `Level ${G.worldSel + 1}-${k + 1}: ${LEVELS[i].name}, ${s} stars` : 'Locked level');
      if (open) {
        t.innerHTML = `<span>${k + 1}</span><span class="mini">${[1, 2, 3].map((n) => RRIcons.star(n <= s)).join('')}</span>`;
        t.onclick = () => { A.play('click'); startLevel(i); };
      } else {
        t.innerHTML = RRIcons.icon('lock', 'lock');
        t.onclick = () => { A.play('error'); shake(t); };
      }
      grid.appendChild(t);
    }
  }
  function shake(el) { el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 260 }); }

  // ---------------- levels ----------------
  // the box the camera must keep in view: hero, enemies, blocks, ropes, portals and the floor line
  function levelBounds(sim) {
    let x0 = sim.hero.x - 80, x1 = sim.hero.x + 90, y0 = sim.hero.y - 140, y1 = sim.hero.y + 30;
    const inc = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
    for (const e of sim.ents) {
      const b = e.body.bounds;
      if (e.kind === 'ground') { if (b.max.x - b.min.x >= W - 2) y1 = Math.max(y1, b.min.y + 44); else inc(b.min.x, b.min.y, b.max.x, b.min.y + 60); }
      else if (e.kind === 'enemy') inc(b.min.x - 10, b.min.y - (e.t === 'b' ? 40 : 24), b.max.x + 10, b.max.y);
      else if (b.max.x - b.min.x < W - 20) inc(b.min.x, b.min.y, b.max.x, b.max.y);
      else inc(0, b.min.y, W, b.max.y);
    }
    for (const r of sim.ropes) inc(r.c.pointA.x - 10, r.c.pointA.y - 10, r.c.pointA.x + 10, r.c.pointA.y);
    for (const p of sim.portals) inc(p.x - 50, p.y - 56, p.x + 50, p.y + 56);
    const m = 28; x0 = Math.max(-40, x0 - m); x1 = Math.min(W + 40, x1 + m); y0 = Math.max(-60, y0 - m); y1 = Math.min(H + 40, y1 + m);
    // never zoom in so far that the level feels cramped
    const minW = 760, minH = 420;
    if (x1 - x0 < minW) { const c = (x0 + x1) / 2; x0 = c - minW / 2; x1 = c + minW / 2; }
    if (y1 - y0 < minH) { y0 = y1 - minH; }
    return { x0, y0, x1, y1 };
  }
  function startLevel(i) {
    const L = LEVELS[i];
    closeModal(); clearTimeout(G.modalTO);
    G.li = i; G.sim = new Sim(L); G.demo = null;
    G.mood = null; G.aiming = false; G.slowT = 0; G.acc = 0; G.paused = false; G.lastKill = null; G.freeze = 0;
    G.shotLog = []; G.replay = null; G.queued = false; $('letterbox').hidden = true;
    G.uc = { z: 1, x: 0, y: 0 }; G.pinch = null; G.revived = false; G.coinsDoubled = false; setTimeout(() => lvMsg('level_started'), 0);
    G.trySkin = G.trySkinFor && G.trySkinFor.li === i ? G.trySkinFor.id : null; if (!G.trySkin) G.trySkinFor = null; applySkin();
    G.hint = G.hintFor === i && window.RRHints && RRHints[L.key] ? { angles: RRHints[L.key], cache: {} } : null; G.hintFor = null;
    if (R.portrait && !progress.zoomTip) { progress.zoomTip = 1; store.set('hx_progress', progress); setTimeout(() => tip('Pinch to zoom', 'Two fingers zoom and pan. One finger aims.'), 2600); }
    show('game');
    R.setTheme(L.theme || L.world, i * 7 + 3, L.mood); R.setFit(levelBounds(G.sim));
    // bake the tilemap terrain now, while the level loads, not in the middle of the first frames
    { const kit = R._tileKit(); if (kit) G.sim._tmap = R._buildTilemap(R._terrain(G.sim), kit); }
    // intro: start framed on the enemies, then pull back to the full arena
    const en = G.sim.enemies().filter((e) => e.t !== 'c');
    const cx = en.reduce((s, e) => s + e.body.position.x, 0) / Math.max(1, en.length);
    const cy = en.reduce((s, e) => s + e.body.position.y, 0) / Math.max(1, en.length);
    R.focus(cx, cy, 1.25, true);
    G.introT = 1.25; A.play('rise', { vol: 0.5 });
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
    const htxt = G.hint ? 'Follow the golden path. That shot wins.' : L.hint;
    if (htxt) { hint.innerHTML = htxt; hint.hidden = false; G.hintT = 0; } else hint.hidden = true;
    A.playMusic((window.RRThemes[L.theme || L.world] || {}).music || 'music_neon'); A.duck(false);
    A.play('select');
  }

  function updateAmmo() {
    const s = G.sim; if (!s) return;
    const el = $('ammo');
    const n = s.L.shots;
    if (el.children.length !== n) { el.innerHTML = ''; for (let i = 0; i < n; i++) { const sp = document.createElement('span'); sp.className = 'blw'; el.appendChild(sp); } }
    [...el.children].forEach((im, i) => {
      const spent = i >= s.shotsLeft;
      if (im.dataset.s !== String(spent)) { im.innerHTML = RRIcons.bullet(!spent); im.dataset.s = String(spent); }
      im.classList.toggle('spent', spent);
    });
    el.setAttribute('aria-label', `${s.shotsLeft} bullets left`);
  }

  function fire() {
    const s = G.sim;
    if (!s || G.paused || G.mood) return;
    if (G.introT > 0.35 && !G.replay) return; // the level is still settling while the camera flies in
    const t0 = s.t;
    if (s.fire(G.aimAngle)) {
      G.shotLog.push({ t: t0, a: G.aimAngle });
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
      if (ev.type === 'kill' && ev.ent.t !== 'c') {
        G.lastKill = { x: ev.x, y: ev.y };
        if (ev.cause === 'bullet') G.freeze = Math.max(G.freeze || 0, ev.ent.t === 'b' ? 0.12 : 0.05);
        if (!G.replay) trackKill(ev);
      }
      if (ev.type === 'bosshit') G.freeze = Math.max(G.freeze || 0, 0.07);
      if (ev.type === 'shotend' && !G.replay) { if (ev.kills >= 3) unlock('kebab'); if (ev.kills >= 5) unlock('rampage'); if (ev.booms >= 3) unlock('chain'); }
      if (ev.type === 'lastkill') { G.slowT = 0.95; G.slowFocus = G.lastKill || { x: W / 2, y: H / 2 }; }
      if (ev.type === 'won') onWin(ev.stars);
      if (ev.type === 'lost') onLose(ev.reason);
    }
    sim.events.length = 0;
  }
  // each gun adds its own voice on top of the shared shot / hit sounds
  function skinSound(ev, sk) {
    const id = sk && sk.id; if (!id) return;
    if (ev.type === 'shot') ({ gold: () => A.play('star1', { vol: 0.35, rate: 1.5 }), plasma: () => A.play('portal', { vol: 0.4, rate: 2 }), inferno: () => A.play('boomlow', { vol: 0.4, rate: 1.3 }),
      toxic: () => A.pick('splat', 2, { vol: 0.3, rate: 1.7 }), phantom: () => A.play('rise', { vol: 0.3, rate: 1.9 }) })[id]?.();
    else if (ev.type === 'bounce') ({ gold: () => A.play('star2', { vol: 0.2, rate: 1.8 }), plasma: () => A.play('split', { vol: 0.25, rate: 1.8 }) })[id]?.();
    else if (ev.type === 'kill' && ev.ent.t !== 'c') ({ gold: () => A.play('star3', { vol: 0.3, rate: 1.3 }), plasma: () => A.play('portal', { vol: 0.35, rate: 1.5 }), inferno: () => A.pick('boom', 2, { vol: 0.35, rate: 1.4 }),
      toxic: () => A.pick('splat', 2, { vol: 0.5, rate: 0.7 }), phantom: () => A.play('rise', { vol: 0.4, rate: 1.3 }) })[id]?.();
  }
  function sound(ev, sk) {
    skinSound(ev, sk === undefined ? R && R.skin : sk);
    switch (ev.type) {
      case 'shot': A.play('shot', { vol: 0.55, rate: 1.15 }); break;
      case 'bounce':
        if (ev.mat === 'metal') A.pick('ric_metal', 3, { vol: 0.5 });
        else if (ev.mat === 'wood') A.pick('wood', 2, { vol: 0.7 });
        else if (ev.mat === 'robot') A.play('robot', { vol: 0.45, rate: 1.3 });
        else A.pick('ric_stone', 2, { vol: 0.55, rate: 1.4 });
        break;
      case 'kill': if (ev.ent.t === 'r') { A.play('robot', { vol: 0.6, rate: 0.8 }); A.pick('thud', 2); } else { A.pick('splat', 2, { vol: 0.8, rate: ev.ent.t === 'c' ? 1.4 : 1 }); if (ev.ent.t !== 'c') A.play('bones', { vol: 0.55 }); } break;
      case 'glass': A.pick('glass', 2, { vol: 0.6 }); break;
      case 'boom': A.pick('boom', 2, { vol: 0.85 }); A.play('boomlow', { vol: 0.9 }); break;
      case 'rope': A.play('rope', { vol: 0.8, rate: 1.3 }); break;
      case 'portal': A.play('portal', { vol: 0.5, rate: 1.4 }); break;
      case 'split': A.play('split', { vol: 0.6 }); break;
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
    if (G.replay) { setTimeout(() => { if (G.replay) endReplay(); }, 900); return; }
    const prev = starsOf(i);
    const earned = Math.max(0, stars - prev) * 10 + 3; addCoins(earned); lvMsg('level_completed');
    progress.stars[LEVELS[i].key] = Math.max(prev, stars);
    if (G.sim.shotsUsed === 1) progress.stats.ones++;
    store.set('hx_progress', progress);
    checkMeta();
    A.duck(true); A.play('win', { vol: 0.7, jitter: 0 });
    const L = LEVELS[i], last = i === LEVELS.length - 1;
    clearTimeout(G.modalTO); G.modalTO = setTimeout(() => {
      if (G.screen !== 'game' || G.li !== i || G.mood !== 'won') return;
      const used = G.sim.shotsUsed;
      const sub = stars === 3 ? `Perfect! Cleared in <b>${used} shot${used > 1 ? 's' : ''}</b>.` : `Cleared in <b>${used}</b> shots. Do it in <b>${L.par}</b> for 3 stars.`;
      const coinTxt = `<br><span class="coin-line"><img src="assets/ui/coin.png" alt="">+${earned}</span>`;
      const ads = Ads.rewardedSupported ? [{ text: `Double coins (+${earned})`, on: () => { if (G.coinsDoubled) return; watchFor('double_coins', () => { G.coinsDoubled = true; addCoins(earned); toastCoins(earned); const b = document.querySelector('.m-ads'); if (b) b.remove(); }); } }] : [];
      openModal({
        ads, title: last ? 'Kingdom saved!' : 'Level clear!', cls: 'good', stars, sub: (last ? sub + '<br>Every zombie in the land is popped. Legend.' : sub) + coinTxt,
        buttons: [
          { icon: 'grid', cls: 'blue', label: 'Levels', on: () => breakThen(i, () => goLevels(L.wi)) },
          { icon: 'restart', cls: 'yellow', label: 'Retry', on: () => startLevel(i) },
          { icon: 'film', cls: 'red', label: 'Watch instant replay', on: startReplay },
          last ? { text: 'Title', cls: 'green', on: () => breakThen(i, goTitle) } : { text: 'Next', icon2: 'play', cls: 'green', big: true, on: () => breakThen(i, () => startLevel(i + 1)) },
        ],
      });
    }, 650);
  }
  function onLose(reason) {
    if (G.replay) { endReplay(); return; }
    G.mood = 'lost'; lvMsg('level_failed');
    A.duck(true); A.play('lose', { vol: 0.7, jitter: 0 });
    const i = G.li;
    clearTimeout(G.modalTO); G.modalTO = setTimeout(() => {
      if (G.screen !== 'game' || G.li !== i || G.mood !== 'lost') return;
      const tips = ['Look for surfaces you can bounce off.', 'A bullet keeps flying after it pops a zombie.', 'Ropes, planks and TNT do the heavy lifting.', 'Watch where the aim line meets a wall. That is your first bounce.'];
      const L = LEVELS[i], fails = (G.fails[i] = (G.fails[i] || 0) + 1), ads = [];
      if (Ads.rewardedSupported) {
        if (reason === 'ammo' && !G.revived) ads.push({ text: '+1 Bullet', on: () => watchFor('revive', () => {
          if (!G.sim || !G.sim.revive()) return;
          G.revived = true; G.mood = null; closeModal(); A.duck(false); updateAmmo(); toastMsg('One more bullet', 'Make it count.');
        }) });
        if (fails >= 2 && window.RRHints && RRHints[L.key] && !G.hint) ads.push({ text: 'Show me the shot', on: () => watchFor('hint', () => { G.hintFor = i; startLevel(i); }) });
        if (fails >= 3 && i < LEVELS.length - 1 && !starsOf(i)) ads.push({ text: 'Skip level', on: () => watchFor('skip', () => {
          (progress.skipped = progress.skipped || {})[L.key] = 1; store.set('hx_progress', progress); startLevel(i + 1);
        }) });
      }
      openModal({
        title: reason === 'civ' ? 'Civilian down!' : 'Out of bullets!', cls: '', ads,
        sub: reason === 'civ' ? 'Rangers protect people. Keep shots away from the townsfolk.' : tips[(Math.random() * tips.length) | 0],
        buttons: [
          { icon: 'grid', cls: 'blue', label: 'Levels', on: () => goLevels(LEVELS[i].wi) },
          { text: 'Retry', icon2: 'restart', cls: 'yellow', big: true, on: () => startLevel(i) },
        ],
      });
    }, 900);
  }

  // ---------------- instant replay ----------------
  function startReplay() {
    const L = LEVELS[G.li];
    closeModal();
    G.replay = { log: G.shotLog.slice(), i: 0, done: G.sim.stars ? G.sim.stars() : 3, saved: G.sim };
    G.sim = new Sim(L);
    G.mood = null; G.slowT = 0; G.acc = 0; G.freeze = 0;
    R.setTheme(L.theme || L.world, G.li * 7 + 3, L.mood); R.setFit(levelBounds(G.sim));
    R.focus(R.rest.x, R.rest.y, 1, true);
    $('letterbox').hidden = false; $('hint').hidden = true; $('banner').hidden = true;
    A.duck(false);
  }
  function endReplay() {
    if (!G.replay) return;
    const r = G.replay; G.replay = null;
    $('letterbox').hidden = true;
    G.sim = r.saved; G.mood = 'won';
    const L = LEVELS[G.li], last = G.li === LEVELS.length - 1, i = G.li;
    openModal({
      title: 'What a shot!', cls: 'good', stars: starsOf(i), sub: 'Run it back, or keep the streak going.',
      buttons: [
        { icon: 'grid', cls: 'blue', label: 'Levels', on: () => goLevels(L.wi) },
        { icon: 'restart', cls: 'yellow', label: 'Retry', on: () => startLevel(i) },
        { icon: 'film', cls: 'red', label: 'Watch again', on: () => { G.sim = r.saved; G.shotLog = r.log; startReplay(); } },
        last ? { text: 'Title', cls: 'green', on: goTitle } : { text: 'Next', icon2: 'play', cls: 'green', big: true, on: () => startLevel(i + 1) },
      ],
    });
    G.shotLog = r.log;
  }

  function tip(title, text) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `${RRIcons.icon('zoom')}<div><b>${title}</b><span>${text}</span></div>`;
    $('toasts').appendChild(t); setTimeout(() => t.remove(), 3800);
  }

  // ---------------- ads ----------------
  const Ads = window.RRAds; Ads.init();
  const syncHold = () => A.suspend(!!(G.adOpen || G.hostPause || !PF.audioEnabled));
  Ads.setHooks({
    pause: () => { G.adOpen = true; syncHold(); },
    resume: () => {
      G.adOpen = false; syncHold();
      // some hosts send their "unpause" late or not at all after an ad: once the page is visible again, let go
      setTimeout(() => { if (!G.adOpen && G.hostPause && document.visibilityState === 'visible') { G.hostPause = false; syncHold(); } }, 900);
    },
  });
  PF.onHost((paused) => { G.hostPause = paused; syncHold(); }, () => syncHold());
  const lvMsg = (m) => { const L = LEVELS[G.li]; if (L) PF.message(m, { world: L.world, level: String(L.num) }); };
  const AD_FREE_LEVELS = 4; // no interruptions while players are still learning
  // between levels only, after a win, never in the first levels; the SDK decides how often
  function breakThen(i, go) {
    if (i < AD_FREE_LEVELS || !Ads.interstitialSupported) { go(); return; }
    Ads.interstitial('level_completed').then(go);
  }
  function watchFor(placement, grant) { A.play('click'); Ads.rewarded(placement).then((ok) => { if (ok) grant(); else toastMsg('No reward', 'The ad did not finish.'); }); }
  function toastCoins(n) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `<img src="assets/ui/coin.png" alt=""><div><b>+${n} coins</b><span>You now have ${progress.coins}.</span></div>`;
    $('toasts').appendChild(t); setTimeout(() => t.remove(), 3200);
  }
  function toastMsg(title, text) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `${RRIcons.icon('film')}<div><b>${title}</b><span>${text}</span></div>`;
    $('toasts').appendChild(t); setTimeout(() => t.remove(), 3200);
  }
  // ghost path of the verified winning shot for the shot about to be fired
  function hintPaths() {
    const h = G.hint, s = G.sim; if (!h || !s) return null;
    const k = s.shotsUsed; if (k >= h.angles.length) return null;
    if (h.cache[k]) return h.cache[k];
    const L = LEVELS[G.li], t = new Sim(L, { recordPaths: true }); let guard = 0;
    for (let j = 0; j < k; j++) { t.fire(h.angles[j] * Math.PI / 180); while (guard++ < 3000 && !(t.canFire() && t.quietSteps > 8) && t.state !== 'won' && t.state !== 'lost') t.step(); }
    const before = (t.paths || []).length;
    t.fire(h.angles[k] * Math.PI / 180);
    for (let n = 0; n < 1500 && (t.bullets.length || n < 2); n++) t.step();
    return (h.cache[k] = { angle: h.angles[k] * Math.PI / 180, paths: (t.paths || []).slice(before) });
  }

  // ---------------- achievements ----------------
  function unlock(id) {
    if (progress.ach[id]) return;
    const a = ACH.find((x) => x.id === id); if (!a) return;
    progress.ach[id] = Date.now(); store.set('hx_progress', progress);
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `${RRIcons.star(true)}<div><b>${a.name}</b><span>${a.desc}</span></div>`;
    $('toasts').appendChild(t); setTimeout(() => t.remove(), 3800);
    A.play('star3', { vol: 0.5, jitter: 0 });
  }
  function trackKill(ev) {
    const st = progress.stats;
    st.kills++; unlock('first');
    if (ev.ent.t === 'r') { st.robots++; if (st.robots >= 10) unlock('scrap'); }
    if (ev.ent.t === 'b') { st.bosses++; unlock('giant'); }
    if (ev.cause === 'crush' || ev.cause === 'fall') { st.crush++; if (st.crush >= 10) unlock('gravity'); }
    if (ev.bounces >= 4) unlock('trick');
    if (ev.bounces >= 9) unlock('pinball');
    if (ev.portals > 0) unlock('worm');
    store.set('hx_progress', progress);
  }
  function checkMeta() {
    const ts = totalStars();
    if (ts >= 30) unlock('stars30'); if (ts >= 60) unlock('stars60'); if (ts >= LEVELS.length * 3) unlock('perfect');
    if (progress.stats.ones >= 10) unlock('sharp');
    if (LEVELS.every((l, i) => l.wi !== 3 || starsOf(i) > 0)) unlock('world4');
    const newly = HEROES.filter((h) => h.need > 0 && ts >= h.need && !(progress.heroesSeen || {})[h.id]);
    if (newly.length) {
      progress.heroesSeen = progress.heroesSeen || {};
      for (const h of newly) {
        progress.heroesSeen[h.id] = 1;
        const t = document.createElement('div'); t.className = 'toast';
        t.innerHTML = `<img src="assets/px/${h.id}_card.png" alt=""><div><b>New hunter: ${h.name}</b><span>Pick them from the title screen.</span></div>`;
        $('toasts').appendChild(t); setTimeout(() => t.remove(), 3800);
      }
      store.set('hx_progress', progress);
    }
  }
  function openTrophies() {
    A.play('click');
    const got = ACH.filter((a) => progress.ach[a.id]).length;
    openModal({
      title: 'Trophies', cls: 'neutral', sub: `${got} of ${ACH.length} unlocked`,
      html: '<div class="trophies">' + ACH.map((a) => `<div class="trophy ${progress.ach[a.id] ? '' : 'locked'}">${progress.ach[a.id] ? RRIcons.star(true) : RRIcons.icon('lock')}<div><b>${a.name}</b><span>${a.desc}</span></div></div>`).join('') + '</div>',
      buttons: [{ text: 'Close', cls: 'green', big: true, on: closeModal }],
    });
  }
  // ---------------- armory: a live test range + hunters and guns ----------------
  const GUN_INFO = {
    std: 'Clean cyan tracer. Reliable, no frills.',
    gold: 'A spinning gold coin. Every ricochet sprays sparks of gold and every kill bursts into coins.',
    plasma: 'A crackling energy orb. Lightning arcs jump off every wall it touches.',
    inferno: 'A fireball with a burning trail. Kills go up in flames.',
    toxic: 'A wobbling acid glob that drips poison. Kills melt in a green splash.',
    phantom: 'A ghost round with a trail of souls. Every kill sets a spirit free.',
  };
  const HERO_INFO = { vex: 'Fast, sharp and fearless. The first hunter in town.', kade: 'Veteran gunslinger with a long coat and a longer reach.' };
  // small icon of each gun's round, built from the same particle sprites the game uses
  const gunIcons = {};
  function gunIcon(sk) {
    if (gunIcons[sk.id]) return gunIcons[sk.id];
    const IMG = window.RRAssets.IMG, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const tint = (img, col) => { const t = document.createElement('canvas'); t.width = img.width; t.height = img.height; const y = t.getContext('2d'); y.drawImage(img, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, t.width, t.height); return t; };
    const glow = (col, r, a) => { r *= 1.25; x.globalAlpha = a; x.drawImage(tint(IMG.fx_circle_05, col), 32 - r, 32 - r, r * 2, r * 2); x.drawImage(tint(IMG.fx_circle_05, col), 32 - r * 0.6, 32 - r * 0.6, r * 1.2, r * 1.2); };
    const t1 = sk.t1 || '#ff3ad6', t2 = sk.t2 || '#35e6ff', core = sk.core || '#e9fdff';
    x.globalCompositeOperation = 'lighter';
    if (sk.id === 'gold') { glow(t1, 30, 0.7); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(IMG.ui_coin, 16, 16, 32, 32); }
    else if (sk.id === 'inferno') { glow('#ff6a10', 30, 0.9); glow('#ffd27a', 12, 1); x.globalAlpha = 1; x.drawImage(tint(IMG.fx_flame_05, '#ff8a2f'), 14, 8, 36, 50); }
    else if (sk.id === 'phantom') { glow(t1, 30, 0.8); x.globalAlpha = 0.95; x.drawImage(tint(IMG.fx_twirl_02, t2), 6, 6, 52, 52); glow('#ffffff', 8, 1); }
    else if (sk.id === 'plasma') { glow(t1, 30, 0.9); glow(t2, 16, 1); x.globalAlpha = 0.9; x.drawImage(tint(IMG.fx_circle_03, t2), 10, 10, 44, 44); glow('#ffffff', 6, 1); }
    else if (sk.id === 'toxic') { glow(t1, 28, 0.85); glow(t2, 13, 1); glow(core, 6, 1); }
    else { glow('#35e6ff', 26, 0.8); glow('#e9fdff', 9, 1); }
    return (gunIcons[sk.id] = c.toDataURL());
  }
  // the test range: a small real level drawn by a second renderer, firing the chosen gun on a loop
  const RANGE = { name: 'Range', world: 'neon', mood: 'night', shots: 1, par: 1, hero: [150, 640],
    ground: [[0, 640, 1280, 80]],
    blocks: [{ m: 'glass', x: 470, y: 560, w: 26, h: 160 }, { m: 'metal', x: 1060, y: 470, w: 40, h: 340 }],
    enemies: [['z', 640, 640], ['z', 820, 640], ['z', 930, 640]] };
  function rangeStart(sh) {
    sh.sim = new Sim(RANGE); sh.t = 0; sh.fired = false; sh.done = 0;
    sh.R2.setTheme('neon', 11, 'night'); sh.R2.setFit({ x0: 70, y0: 410, x1: 1100, y1: 690 }); sh.R2.focus(sh.R2.rest.x, sh.R2.rest.y, 1, true);
    const h = sh.sim.hero; h.aim = Math.atan2(612 - (640 - Sim.SHOULDER), 640 - 150) - 0.012; h.face = 1;
  }
  function tickShop(dt) {
    const sh = G.shop; if (!sh.R2) return;
    const s = sh.sim; sh.t += dt; sh.acc = (sh.acc || 0) + dt;
    if (!sh.fired && sh.t > 0.55) { sh.fired = true; s.fire(s.hero.aim); }
    while (sh.acc >= STEP) { snapPrev(s); s.step(); for (const ev of s.events) { sh.R2.burst(ev); if (['shot', 'bounce', 'kill', 'glass'].includes(ev.type)) sound(ev, sh.R2.skin); } s.events.length = 0; sh.acc -= STEP; }
    if (sh.fired && !s.bullets.length) { sh.done += dt; if (sh.done > 1.4) rangeStart(sh); }
    const b = s.bullets[0], R2 = sh.R2;
    if (b) R2.focus(R2.rest.x + (b.x - R2.rest.x) * 0.12, R2.rest.y, 1.04, false); else R2.focus(R2.rest.x, R2.rest.y, 1, false);
    R2.camST = 0.3;
    lerpIn(s, sh.acc / STEP); try { R2.frame(s, dt, {}); } finally { lerpOut(); }
  }
  function openHeroes(onDone) {
    A.play('click');
    const inGame = G.screen === 'game' && G.sim && !G.mood;
    if (inGame && !G.paused) { G.paused = true; A.duck(true); }
    const sh = G.shop = { tab: 'guns', sel: progress.skin || 'std', hsel: progress.hero || 'vex' };
    const own = (sk) => !!progress.owned[sk.id] || sk.price === 0;
    const coinImg = '<img class="coin" src="assets/ui/coin.png" alt="">';
    const html = () => {
      const list = sh.tab === 'guns'
        ? SKINS.map((sk) => `<button class="shop-chip ${sh.sel === sk.id ? 'on' : ''} ${own(sk) ? '' : 'locked'}" data-g="${sk.id}"><img src="${gunIcon(sk)}" alt=""><span>${sk.name}</span><small>${progress.skin === sk.id ? 'Equipped' : own(sk) ? 'Owned' : coinImg + sk.price}</small></button>`).join('')
        : HEROES.map((h) => `<button class="shop-chip hero ${sh.hsel === h.id ? 'on' : ''} ${heroOpen(h) ? '' : 'locked'}" data-h="${h.id}"><img src="assets/px/${h.id}_card.png" alt=""><span>${h.name}</span><small>${(progress.hero || 'vex') === h.id ? 'Equipped' : heroOpen(h) ? 'Owned' : RRIcons.star(true) + h.need + ' or ' + coinImg + h.price}</small></button>`).join('');
      return `<div class="shop">
        <div class="shop-top"><div class="tabs"><button data-tab="guns" class="${sh.tab === 'guns' ? 'on' : ''}">Guns</button><button data-tab="hunters" class="${sh.tab === 'hunters' ? 'on' : ''}">Hunters</button></div>
          <span class="coin-pill">${coinImg}<b>${progress.coins}</b></span></div>
        <div class="shop-main"><div class="range"><canvas id="arm-stage"></canvas><span class="range-tag">Test range</span></div>
          <div class="shop-info" id="shop-info"></div></div>
        <div class="shop-list">${list}</div></div>`;
    };
    const info = () => {
      let name, desc, act = '', tryB = '';
      if (sh.tab === 'guns') {
        const sk = SKINS.find((x) => x.id === sh.sel); name = sk.name; desc = GUN_INFO[sk.id];
        if (progress.skin === sk.id) act = '<button class="btn shop-act" disabled>Equipped</button>';
        else if (own(sk)) act = '<button class="btn primary shop-act" data-act="equip">Equip</button>';
        else { act = `<button class="btn primary shop-act ${progress.coins < sk.price ? 'poor' : ''}" data-act="buy">Buy ${coinImg}${sk.price}</button>`; if (Ads.rewardedSupported) tryB = '<button class="btn ad shop-try" data-act="try"><span>Try it for 1 level</span><i class="ad-tag">AD</i></button>'; }
        desc += '<em>Same aim and physics as every gun. Only the style changes.</em>';
      } else {
        const h = HEROES.find((x) => x.id === sh.hsel); name = h.name; desc = HERO_INFO[h.id] || '';
        if ((progress.hero || 'vex') === h.id) act = '<button class="btn shop-act" disabled>Equipped</button>';
        else if (heroOpen(h)) act = '<button class="btn primary shop-act" data-act="equip">Equip</button>';
        else act = `<button class="btn primary shop-act ${progress.coins < h.price ? 'poor' : ''}" data-act="buy">Buy ${coinImg}${h.price}</button><small class="shop-or">or earn ${RRIcons.star(true)} ${h.need} stars (you have ${totalStars()})</small>`;
      }
      return `<h3>${name}</h3><p>${desc}</p><div class="shop-acts">${act}${tryB}</div>`;
    };
    const stage = () => {
      const R2 = sh.R2 || (sh.R2 = new window.RRRenderer($('arm-stage'))); R2.noHud = true; if (sh.R2.cv !== $('arm-stage')) { sh.R2.cv = $('arm-stage'); sh.R2.ctx = sh.R2.cv.getContext('2d'); }
      R2.resize();
      const sk = SKINS.find((x) => x.id === sh.sel); R2.skin = sk && sk.laser ? sk : null; R2.heroKey = sh.tab === 'hunters' ? sh.hsel : (progress.hero === 'kade' ? 'kade' : 'vex');
      rangeStart(sh);
    };
    const paint = () => { $('m-extra').innerHTML = html(); $('shop-info').innerHTML = info(); stage(); };
    const close = () => { G.shop = null; closeModal(); if (inGame) resume(); if (onDone) onDone(); };
    openModal({ title: 'Armory', cls: 'neutral', wide: true, html: '', buttons: [{ text: 'Done', cls: 'green', big: true, on: close }] });
    $('panel').classList.add('shop-panel');
    paint();
    $('m-extra').onclick = (e) => {
      const tb = e.target.closest('[data-tab]'), gb = e.target.closest('[data-g]'), hb = e.target.closest('[data-h]'), ab = e.target.closest('[data-act]');
      if (tb) { if (sh.tab !== tb.dataset.tab) { sh.tab = tb.dataset.tab; A.play('click'); paint(); } return; }
      if (gb) { sh.sel = gb.dataset.g; A.play('select', { vol: 0.5 }); paint(); return; }
      if (hb) { sh.hsel = hb.dataset.h; A.play('select', { vol: 0.5 }); paint(); return; }
      if (!ab) return;
      const act = ab.dataset.act;
      if (sh.tab === 'guns') {
        const sk = SKINS.find((x) => x.id === sh.sel);
        if (act === 'try') { watchFor('try_gun', () => { const li = inGame ? G.li : Math.max(0, LEVELS.findIndex((_, i) => unlocked(i) && !starsOf(i))); G.trySkinFor = { id: sk.id, li }; G.shop = null; closeModal(); toastMsg(sk.name + ' unlocked', 'Yours for this level.'); startLevel(li); }); return; }
        if (act === 'buy') { if (progress.coins < sk.price) { A.play('error'); shake(ab); return; } progress.coins -= sk.price; progress.owned[sk.id] = 1; A.play('star3'); }
        progress.skin = sk.id; store.set('hx_progress', progress); applySkin(); A.play('select');
      } else {
        const h = HEROES.find((x) => x.id === sh.hsel);
        if (act === 'buy') { if (progress.coins < h.price) { A.play('error'); shake(ab); return; } progress.coins -= h.price; progress.owned[h.id] = 1; A.play('star3'); }
        progress.hero = h.id; store.set('hx_progress', progress); R.heroKey = h.id; A.play('select');
      }
      addCoins(0); paint();
    };
  }

  function pause() {
    if (G.screen !== 'game' || G.mood || G.paused) return;
    G.paused = true; A.play('click'); A.duck(true); lvMsg('level_paused');
    openModal({
      title: 'Paused', cls: 'neutral', sub: `${LEVELS[G.li].wi + 1}-${LEVELS[G.li].num} · ${LEVELS[G.li].name}<br>Par: ${LEVELS[G.li].par} shot${LEVELS[G.li].par > 1 ? 's' : ''} for 3 stars<br><small class="ver">v${VERSION}</small>`,
      toggles: true,
      buttons: [
        { icon: 'grid', cls: 'blue', label: 'Levels', on: () => goLevels(LEVELS[G.li].wi) },
        { icon: 'shop', cls: 'red', label: 'Armory', on: () => openHeroes() },
        { icon: 'restart', cls: 'yellow', label: 'Restart', on: () => startLevel(G.li) },
        { text: 'Resume', icon2: 'play', cls: 'green', big: true, on: resume },
      ],
    });
  }
  function resume() { G.paused = false; closeModal(); A.duck(false); lvMsg('level_resumed'); }

  // ---------------- modal ----------------
  function openModal(o) {
    const m = $('modal'); m.hidden = false; $('panel').classList.toggle('wide', !!o.wide);
    const t = $('m-title'); t.textContent = o.title; t.className = 'ribbon ' + (o.cls || '');
    const st = $('m-stars'); st.innerHTML = '';
    if (o.stars) {
      st.innerHTML = RRIcons.star(false, 'big') + RRIcons.star(false, 'big') + RRIcons.star(false, 'big');
      for (let k = 0; k < o.stars; k++) setTimeout(() => { const im = st.children[k]; if (!im) return; im.src = 'assets/ui/star_img.png'; im.classList.remove('off'); im.classList.add('on', 'pop'); A.play('star' + (k + 1), { vol: 0.6, jitter: 0 }); }, 350 + k * 330);
      st.setAttribute('aria-label', `${o.stars} of 3 stars`);
    }
    $('m-sub').innerHTML = o.sub || '';
    $('m-extra').innerHTML = o.html || ''; $('m-extra').onclick = null;
    const bs = $('m-btns'); bs.innerHTML = '';
    if (o.toggles) {
      const tg = document.createElement('div'); tg.className = 'toggles';
      tg.appendChild(toggleBtn('music')); tg.appendChild(toggleBtn('sfx')); tg.appendChild(gfxBtn());
      bs.appendChild(tg);
    }
    for (const b of o.buttons) {
      const el = document.createElement('button');
      if (b.text) { el.className = `btn ${b.big ? 'primary big' : ''}`; el.innerHTML = (b.icon2 ? RRIcons.icon(b.icon2) : '') + b.text; }
      else { el.className = `btn-icon ${b.cls === 'red' ? 'pink' : ''}`; el.innerHTML = RRIcons.icon(b.icon); el.setAttribute('aria-label', b.label); }
      el.onclick = () => { A.play('click'); b.on(); };
      bs.appendChild(el);
    }
    if (o.ads && o.ads.length) {
      const row = document.createElement('div'); row.className = 'm-ads';
      for (const a of o.ads) {
        const el = document.createElement('button'); el.className = 'btn ad';
        el.innerHTML = `${RRIcons.icon('film')}<span>${a.text}</span><i class="ad-tag">AD</i>`;
        el.onclick = () => a.on(); row.appendChild(el);
      }
      bs.appendChild(row);
    }
    const primary = bs.querySelector('.big'); if (primary) setTimeout(() => primary.focus({ preventScroll: true }), 50);
  }
  function closeModal() { $('modal').hidden = true; G.shop = null; $('panel').classList.remove('shop-panel'); }

  function toggleBtn(kind) {
    const b = document.createElement('button');
    const sync = () => {
      const on = kind === 'music' ? A.musicOn : A.sfxOn;
      b.className = 'btn-icon' + (on ? '' : ' off');
      b.innerHTML = RRIcons.icon(kind === 'music' ? (on ? 'music' : 'musicoff') : (on ? 'sound' : 'mute'));
      b.setAttribute('aria-label', `${kind === 'music' ? 'Music' : 'Sound effects'} ${on ? 'on' : 'off'}`);
    };
    b.onclick = () => { A.unlock(); if (kind === 'music') A.setMusic(!A.musicOn); else A.setSfx(!A.sfxOn); A.play('click'); sync(); syncTitleToggles(); };
    sync();
    return b;
  }
  // Graphics: AUTO adapts to the device; LITE pins the lightest renderer (for weaker phones)
  function applyGfx() { if (progress.gfx === 'lite') { G.perfLock = true; G.perf = null; setPerf(PERF.length - 1); } else { G.perfLock = false; } }
  function gfxBtn() {
    const b = document.createElement('button');
    const sync = () => { const lite = progress.gfx === 'lite'; b.className = 'btn-icon gfx' + (lite ? ' lite' : ''); b.textContent = lite ? 'LITE' : 'AUTO'; b.setAttribute('aria-label', 'Graphics: ' + (lite ? 'lite, fastest' : 'auto')); };
    b.onclick = () => { progress.gfx = progress.gfx === 'lite' ? 'auto' : 'lite'; store.set('hx_progress', progress); if (progress.gfx !== 'lite') setPerf(0); applyGfx(); A.play('click'); sync(); };
    sync(); return b;
  }
  function syncTitleToggles() {
    $('btn-music').classList.toggle('off', !A.musicOn); $('btn-music').innerHTML = RRIcons.icon(A.musicOn ? 'music' : 'musicoff');
    $('btn-sfx').classList.toggle('off', !A.sfxOn); $('btn-sfx').innerHTML = RRIcons.icon(A.sfxOn ? 'sound' : 'mute');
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
  // ---- player camera: pinch / wheel zoom (1x-2.6x) and two-finger pan, kept inside the level ----
  const touches = new Map();
  const ZMAX = 2.6;
  function camCenter(uc) { return { x: R.rest.x + uc.x, y: R.rest.y + uc.y }; }
  // place the view so world point W sits under screen point (sx, sy) at zoom z, then clamp to the level
  function camPlace(W, sx, sy, z) {
    const k = R.base * z, c = { x: W.x - (sx - R.cw / 2) / k, y: W.y - (sy - R.ch / 2) / k };
    const cl = R.clampView(c.x, c.y, z);
    G.uc = z <= 1.01 ? { z: 1, x: 0, y: 0 } : { z, x: cl.x - R.rest.x, y: cl.y - R.rest.y };
  }
  function worldAt(sx, sy, uc) { const c = camCenter(uc), k = R.base * uc.z; return { x: c.x + (sx - R.cw / 2) / k, y: c.y + (sy - R.ch / 2) / k }; }
  function pinchInfo() { const p = [...touches.values()], r = cv.getBoundingClientRect(); return { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, mx: (p[0].x + p[1].x) / 2 - r.left, my: (p[0].y + p[1].y) / 2 - r.top }; }
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size >= 2 && G.screen === 'game' && G.sim && !G.replay) {
      // a second finger turns the gesture into zoom/pan; the half-made aim is dropped, nothing fires
      G.aiming = false; const pi = pinchInfo();
      G.pinch = { d0: pi.d, z0: G.uc.z, W: worldAt(pi.mx, pi.my, G.uc) };
      e.preventDefault(); return;
    }
    A.unlock();
    if (G.replay) { endReplay(); return; }
    if (G.screen !== 'game' || G.paused || G.mood || !G.sim) return;
    if (G.sim.shotsLeft <= 0) return;
    G.aiming = true; cv.setPointerCapture(e.pointerId);
    aimAt(e.clientX, e.clientY);
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (G.pinch && touches.size >= 2) {
      const pi = pinchInfo(), z = Math.max(1, Math.min(ZMAX, G.pinch.z0 * pi.d / G.pinch.d0));
      camPlace(G.pinch.W, pi.mx, pi.my, z); return;
    }
    if (G.screen !== 'game' || !G.sim) return;
    if (G.aiming) aimAt(e.clientX, e.clientY);
    else if (e.pointerType === 'mouse' && !G.paused && !G.mood) { G.hover = true; aimAt(e.clientX, e.clientY); }
  });
  // release fires; if the last bullet is still flying, the shot is queued and fires as soon as the gun is ready
  const endTouch = (e) => { touches.delete(e.pointerId); if (G.pinch && touches.size < 2) G.pinch = null; };
  cv.addEventListener('pointerup', endTouch); cv.addEventListener('pointercancel', endTouch);
  cv.addEventListener('wheel', (e) => {
    if (G.screen !== 'game' || !G.sim || G.replay) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    const z = Math.max(1, Math.min(ZMAX, G.uc.z * Math.exp(-e.deltaY * 0.0015)));
    camPlace(worldAt(sx, sy, G.uc), sx, sy, z);
  }, { passive: false });
  $('btn-fit').onclick = () => { A.play('click'); G.uc = { z: 1, x: 0, y: 0 }; };
  cv.addEventListener('pointerup', (e) => { if (G.aiming) { G.aiming = false; aimAt(e.clientX, e.clientY); if (G.sim && G.sim.canFire()) fire(); else G.queued = true; } });
  cv.addEventListener('pointercancel', () => { G.aiming = false; });
  cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') G.hover = false; });
  window.addEventListener('keydown', (e) => {
    if (G.screen !== 'game') return;
    if (e.key === 'p' || e.key === 'P') { G.paused ? resume() : pause(); return; } // Esc stays the browser's (exit full screen)
    if (G.paused || G.mood || !G.sim) { if (e.key === 'Enter' && G.mood === 'won' && G.li < LEVELS.length - 1) startLevel(G.li + 1); else if ((e.key === 'r' || e.key === 'Enter') && G.mood) startLevel(G.li); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { G.aimAngle -= 0.012 * (e.shiftKey ? 4 : 1); G.hover = true; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { G.aimAngle += 0.012 * (e.shiftKey ? 4 : 1); G.hover = true; }
    G.sim.hero.aim = G.aimAngle; G.sim.hero.face = Math.cos(G.aimAngle) >= 0 ? 1 : -1;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fire(); }
    if (e.key === 'r') startLevel(G.li);
  });

  // the next level to play: the first unlocked one without stars, else the furthest unlocked
  function nextLevel() { let last = 0; for (let i = 0; i < LEVELS.length; i++) { if (!unlocked(i)) break; last = i; if (!starsOf(i)) return i; } return last; }
  $('btn-play').onclick = () => { A.unlock(); A.play('select'); startLevel(nextLevel()); };
  $('btn-heroes').onclick = () => { A.unlock(); openHeroes(); };
  $('btn-trophies').onclick = () => { A.unlock(); openTrophies(); };
  $('btn-back').onclick = () => { A.play('back'); goTitle(); };
  $('btn-pause').onclick = pause;
  $('btn-shop').onclick = () => { if (G.screen === 'game' && G.sim && !G.mood && !G.sim.bullets.length && !G.shop) { A.unlock(); openHeroes(); } };
  $('btn-restart').onclick = () => { A.play('click'); startLevel(G.li); };
  $('btn-music').onclick = () => { A.unlock(); A.setMusic(!A.musicOn); A.play('click'); syncTitleToggles(); };
  $('btn-sfx').onclick = () => { A.unlock(); A.setSfx(!A.sfxOn); A.play('click'); syncTitleToggles(); };
  $('btn-rotate-ok').onclick = () => { G.rotateOk = true; $('rotate').hidden = true; };
  document.addEventListener('pointerdown', () => A.unlock(), { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); for (const k in A.music) A.music[k].pause(); } else if (A.musicOn && A.current) { const el = A.music[A.current]; if (el) el.play().catch(() => {}); } });

  function checkRotate() {
    const portrait = innerHeight > innerWidth;
    $('rotate').hidden = true; document.body.classList.toggle('portrait', portrait);
  }
  window.addEventListener('resize', () => { R && R.resize(); checkRotate(); });

  // ---------------- diagnostics: FPS meter (tap the level badge 3 times) ----------------
  const VERSION = '1.1.8';
  const fpsEl = document.createElement('div'); fpsEl.id = 'fps'; fpsEl.hidden = !progress.fps; document.getElementById('app').appendChild(fpsEl);
  let fpsN = 0, fpsT = 0, fpsS = 0, fpsD = 0, chipTaps = [];
  function fpsTick(raw) {
    if (fpsEl.hidden) return; fpsN++; fpsT += raw;
    if (fpsT >= 0.5) { fpsEl.textContent = `${Math.round(fpsN / fpsT)} fps · sim ${(fpsS / fpsN).toFixed(1)} · draw ${(fpsD / fpsN).toFixed(1)}ms · q${Math.round(R.q * 100)}${R.lite ? ' lite' + R.lite : ''}${R.fastLight ? ' fl' : ''} · v${VERSION}`; fpsN = 0; fpsT = 0; fpsS = 0; fpsD = 0; }
  }
  function fpsDraw(sim, draw) { if (!fpsEl.hidden) { fpsS += sim; fpsD += draw; } }
  $('lvl-chip').addEventListener('pointerdown', () => {
    const now = performance.now(); chipTaps = chipTaps.filter((t) => now - t < 900); chipTaps.push(now);
    if (chipTaps.length >= 3) { chipTaps = []; fpsEl.hidden = !fpsEl.hidden; progress.fps = !fpsEl.hidden; store.set('hx_progress', progress); }
  });

  // ---------------- render interpolation ----------------
  // physics steps at a fixed 60 Hz; frames land between steps, so bodies are drawn blended between their
  // last two states. Without this, motion judders on 90/120/144 Hz screens, in slow motion and in host iframes.
  function snapPrev(s) {
    for (const e of s.ents) { const b = e.body; if (!b || e.removed) continue; e._px = b.position.x; e._py = b.position.y; e._pa = b.angle; }
    for (const bl of s.bullets) { bl._px = bl.x; bl._py = bl.y; bl._last = bl.trail[bl.trail.length - 1]; }
  }
  let lerped = null; const lerpBuf = []; // reused every frame: no per-frame garbage (GC pauses read as hitches)
  function lerpIn(s, a) {
    if (!s || !s.ents || window.RR_NOLERP) return; lerped = lerpBuf; lerped.length = 0; a = Math.max(0, Math.min(1, a));
    for (const e of s.ents) {
      const b = e.body; if (!b || e.removed || e._px == null || b.isStatic) continue;
      const p = b.position, x = p.x, y = p.y, an = b.angle;
      if (Math.abs(x - e._px) + Math.abs(y - e._py) > 80) continue; // teleport: draw where it is
      lerped.push(b, x, y, an); p.x = e._px + (x - e._px) * a; p.y = e._py + (y - e._py) * a; b.angle = e._pa + (an - e._pa) * a;
    }
    // bullets: walk the exact path of the last step (through any ricochet corner) and cut the trail there
    for (const bl of s.bullets) {
      if (bl._px == null || !bl._last) continue;
      const tr = bl.trail, k0 = tr.lastIndexOf(bl._last); if (k0 < 0) continue;
      const pts = tr.slice(k0); if (pts.some((q) => q.cut)) continue; // portal jump this step: draw where it is
      let tot = 0; for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      let d = tot * a, x = pts[0].x, y = pts[0].y, cut = 1;
      for (let i = 1; i < pts.length; i++) { const sl = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); if (d <= sl || i === pts.length - 1) { const t = sl ? Math.min(1, d / sl) : 1; x = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t; y = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t; cut = i; break; } d -= sl; }
      lerped.push(bl, bl.x, bl.y, tr); bl.x = x; bl.y = y; bl.trail = tr.slice(0, k0 + cut).concat([{ x, y }]);
    }
  }
  function lerpOut() {
    if (!lerped) return;
    for (let i = 0; i < lerped.length; i += 4) { const b = lerped[i]; if (b.position) { b.position.x = lerped[i + 1]; b.position.y = lerped[i + 2]; b.angle = lerped[i + 3]; } else { b.x = lerped[i + 1]; b.y = lerped[i + 2]; b.trail = lerped[i + 3]; } }
    lerped = null;
  }

  // ---------------- loop ----------------
  let last = performance.now();
  // ---- performance governor ----
  // Draw at most ~60 frames a second: 90/120 Hz phones otherwise render twice the frames for no visible gain, heat up
  // and throttle (the lag that appears suddenly and never leaves). Interpolation keeps motion smooth at 60.
  // When frames stay slow, step down: lower resolution first, then a lighter renderer; step back up once it recovers.
  const PERF = [{ q: 1, lite: 0 }, { q: 0.85, lite: 0 }, { q: 0.72, lite: 0 }, { q: 0.72, lite: 1 }, { q: 0.6, lite: 1 }, { q: 0.6, lite: 2 }, { q: 0.45, lite: 2 }];
  // Start where this device settled last visit (remembered), else phones at 72% resolution with fast lighting.
  function initPerf() {
    if (G.perf != null || !R || G.perfLock) return;
    const saved = progress.perfTier2;
    if (saved != null && saved >= 0 && saved < PERF.length) { setPerf(saved | 0); }
    else if (R.fastLight) setPerf(2);
  }
  function setPerf(level) {
    level = Math.max(0, Math.min(PERF.length - 1, level)); if (level === G.perf) return;
    G.perf = level; G.govSkip = 1; const p = PERF[level], lc = R.lite !== p.lite; R.lite = p.lite; if (R.q !== p.q || lc) { R.q = p.q; R.resize(); }
  }
  // Judge the device by DROPPED FRAMES over 1.5 s windows, only during actual play, and MEASURE what each quality
  // tier really costs on this device instead of assuming that lower quality is always faster. On some PCs with
  // a real GPU the light tiers turned out several times SLOWER than full quality (telemetry: 60 fps at full
  // quality, 15 fps at the lowest), so a single slow moment dropped the game into its slowest mode and kept it
  // there. Now every step down is checked: if it does not clearly help, the game goes back, and when frames are
  // slow it switches to whichever tier has actually measured fastest here.
  const govWin = [], tierFails = [], tierMs = [], tierMiss = [];
  const govSlow = (share, mean) => share > 0.1 || mean > 0.0195;
  function governor(raw) {
    if (!R || G.perfLock) return;
    const playing = G.screen === 'game' && !document.hidden && !G.adOpen && !G.hostPause && !G.paused && $('modal').hidden && !(G.introT > 0);
    if (!playing || raw > 0.5) { govWin.length = 0; G.govSum = 0; G.govSkip = 1; return; }
    govWin.push(raw); G.govSum = (G.govSum || 0) + raw;
    if (G.govSum < 1.5 || govWin.length < 12) return; // a 1.5 s window, however many frames that is
    G.govSum = 0;
    let miss = 0, sum = 0; for (const t of govWin) { if (t > 0.021) miss++; sum += Math.min(t, 0.1); }
    const share = miss / govWin.length, mean = sum / govWin.length; govWin.length = 0;
    if (G.govSkip) { G.govSkip--; return; } // first window after a load, a menu or a tier change is not representative
    if (G.perf == null) G.perf = 0;
    const cur = G.perf; G.ft = mean; G.miss = share;
    tierMs[cur] = tierMs[cur] == null ? mean : tierMs[cur] * 0.6 + mean * 0.4;
    tierMiss[cur] = tierMiss[cur] == null ? share : tierMiss[cur] * 0.6 + share * 0.4;
    // a step down being verified: keep it only if it clearly helped
    if (G.govTry) {
      const t = G.govTry; if (--t.n > 0) return; G.govTry = null;
      if (!(tierMs[cur] < tierMs[t.from] * 0.95 || tierMiss[cur] < tierMiss[t.from] * 0.6)) { if (cur > t.from) G.govNoGain = t.from; G.slowChecks = 0; G.fastChecks = 0; setPerf(t.from); savePerf(); return; }
      if (cur < t.from) G.govNoGain = null; // a better-quality tier was faster: lighter ones are worth nothing here
    }
    const slow = govSlow(share, mean);
    G.slowChecks = slow ? (G.slowChecks || 0) + 1 : 0;
    G.fastChecks = share < 0.02 && mean < 0.0176 ? (G.fastChecks || 0) + 1 : 0;
    if (slow && (G.slowChecks >= 2 || share > 0.35 || mean > 0.04)) {
      G.slowChecks = 0; G.fastChecks = 0;
      // a tier already measured clearly faster than this one wins (the highest quality among them)
      let best = -1; for (let t = 0; t < PERF.length; t++) if (t !== cur && tierMs[t] != null && tierMs[t] < tierMs[cur] * 0.8 && (best < 0 || tierMs[t] < tierMs[best] * 0.9)) best = t;
      if (best >= 0) { if (best > cur) tierFails[cur] = (tierFails[cur] || 0) + 1; setPerf(best); savePerf(); return; }
      // otherwise try one lighter tier (two when badly slow), unless going lighter already proved useless here;
      // when there is nothing lighter left to try, try the best-quality tier not yet measured on this device
      let to = (G.govNoGain != null && cur >= G.govNoGain) ? cur : Math.min(PERF.length - 1, cur + (mean > 0.04 ? 2 : 1));
      if (to === cur) { to = -1; for (let t = 0; t < cur; t++) if (tierMs[t] == null) { to = t; break; } if (to < 0) return; }
      else tierFails[cur] = (tierFails[cur] || 0) + 1;
      G.govTry = { from: cur, n: 2 }; setPerf(to); savePerf(); return;
    }
    const up = cur - 1, fails = tierFails[up] || 0;
    if (cur > 0 && fails < 2 && G.fastChecks >= 8 * (1 + 3 * fails)) { G.fastChecks = 0; setPerf(up); savePerf(); }
  }
  // remember the settled tier for the next visit (a write only when it changes, which is rare)
  function savePerf() { if (G.perfLock || progress.perfTier2 === G.perf) return; progress.perfTier2 = G.perf; delete progress.perfTier; clearTimeout(G.perfSaveT); G.perfSaveT = setTimeout(() => store.set('hx_progress', progress), 4000); }
  // ---- performance_sample telemetry (Playgama contract) ----
  // Frame intervals are collected only while a level is actually being played and visible; one aggregate goes out
  // about every 30 s. Besides the standard fields it carries where the time goes (physics vs drawing) and the
  // quality tier the governor picked, so a slow device in the field can be told apart from a slow scene.
  const PS = { ft: new Float32Array(8192), n: 0, start: 0, active: 0, sim: 0, draw: 0, drawMax: 0, simMax: 0, lt: 0, ltMs: 0, ltMax: 0, err: 0, rej: 0, prevActive: false };
  try {
    if (window.PerformanceObserver && (PerformanceObserver.supportedEntryTypes || []).includes('longtask')) {
      new PerformanceObserver((l) => { for (const e of l.getEntries()) { PS.lt++; PS.ltMs += e.duration; if (e.duration > PS.ltMax) PS.ltMax = e.duration; } }).observe({ entryTypes: ['longtask'] });
      PS.ltOn = true;
    }
  } catch (e) { /* no long-task timing here */ }
  window.addEventListener('error', () => { PS.err++; });
  window.addEventListener('unhandledrejection', () => { PS.rej++; });
  const pct = (arr, n, q) => arr[Math.min(n - 1, Math.max(0, Math.floor(q * (n - 1) + 0.5)))];
  function psFlush(now) {
    const n = PS.n;
    if (n >= 30 && PS.active >= 5000) {
      const a = Array.from(PS.ft.subarray(0, n)).sort((x, y) => x - y);
      let over = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) { const t = a[i]; if (t > 50) over[0]++; if (t > 100) over[1]++; if (t > 250) over[2]++; if (t > 500) over[3]++; if (t > 1000) over[4]++; }
      const L = LEVELS[G.li] || {}, d = {
        target_fps: 60, window_ms: Math.round(now - PS.start), active_ms: Math.round(PS.active), frame_count: n,
        fps_avg: +(n * 1000 / PS.active).toFixed(1), fps_p10: +(1000 / pct(a, n, 0.9)).toFixed(1),
        frame_time_p50_ms: +pct(a, n, 0.5).toFixed(1), frame_time_p95_ms: +pct(a, n, 0.95).toFixed(1), frame_time_p99_ms: +pct(a, n, 0.99).toFixed(1), frame_time_max_ms: +a[n - 1].toFixed(1),
        frames_over_50ms: over[0], frames_over_100ms: over[1], frames_over_250ms: over[2], frames_over_500ms: over[3], frames_over_1000ms: over[4],
        game_version: VERSION, js_error_count: PS.err, unhandled_rejection_count: PS.rej,
        sim_ms_avg: +(PS.sim / n).toFixed(2), sim_ms_max: +PS.simMax.toFixed(1), draw_ms_avg: +(PS.draw / n).toFixed(2), draw_ms_max: +PS.drawMax.toFixed(1),
        perf_tier: G.perf == null ? 0 : G.perf, gov_no_gain: G.govNoGain == null ? -1 : G.govNoGain, tier0_ms: tierMs[0] == null ? -1 : +(tierMs[0] * 1000).toFixed(1), tier_low_ms: tierMs[PERF.length - 1] == null ? -1 : +(tierMs[PERF.length - 1] * 1000).toFixed(1), other_ms_avg: +Math.max(0, PS.active / n - (PS.sim + PS.draw) / n).toFixed(1), render_q: R ? R.q : 1, render_lite: R ? R.lite || 0 : 0, fast_light: !!(R && R.fastLight), perf_locked: !!G.perfLock,
        canvas_mpx: R ? +(cv.width * cv.height / 1e6).toFixed(2) : 0, device_pixel_ratio: +(window.devicePixelRatio || 1).toFixed(2),
        world: L.world || '', level_index: G.li + 1,
      };
      if (PS.ltOn) { d.long_task_count = PS.lt; d.long_task_total_ms = Math.round(PS.ltMs); d.long_task_max_ms = Math.round(PS.ltMax); }
      if (performance.memory && performance.memory.usedJSHeapSize) { d.memory_used_mb = Math.round(performance.memory.usedJSHeapSize / 1048576); d.memory_measurement_supported = true; d.memory_measurement_type = 'performance.memory'; }
      PF.event('performance_sample', d); PS.last = d;
    }
    PS.n = 0; PS.start = now; PS.active = 0; PS.sim = 0; PS.draw = 0; PS.drawMax = 0; PS.simMax = 0; PS.lt = 0; PS.ltMs = 0; PS.ltMax = 0; PS.err = 0; PS.rej = 0;
  }
  function psTick(now, rawMs, simMs, drawMs) {
    if (!PS.start) PS.start = now;
    const active = G.screen === 'game' && !!G.sim && !document.hidden && !G.adOpen && !G.hostPause && !G.paused && $('modal').hidden && !(G.shop && G.shop.R2);
    // a frame counts only if this frame AND the previous one were in play: a pause, menu or hidden tab never becomes a "frozen frame"
    if (active && PS.prevActive && PS.n < PS.ft.length) {
      PS.ft[PS.n++] = rawMs; PS.active += rawMs; PS.sim += simMs; PS.draw += drawMs;
      if (simMs > PS.simMax) PS.simMax = simMs; if (drawMs > PS.drawMax) PS.drawMax = drawMs;
    }
    PS.prevActive = active;
    if (now - PS.start >= 30000) psFlush(now);
  }
  window.addEventListener('pagehide', () => psFlush(performance.now()));
  document.addEventListener('visibilitychange', () => { if (document.hidden) psFlush(performance.now()); });
  function frame(now) {
    requestAnimationFrame(frame);
    // cap only genuinely extra frames (120/144 Hz screens deliver one every 7-8 ms)
    if (now - last < 10.5 && now - last >= 0) return;
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
    governor(raw); fpsTick(raw);
    if (G.shop && G.shop.R2) { tickShop(dt); return; }
    const t0 = performance.now();
    if (G.screen === 'game' && G.sim) tickGame(dt);
    else if (G.screen === 'title' && G.demo) tickDemo(dt);
    else R.focus(W / 2 + Math.sin(now / 4000) * 60, H / 2, 1.02, false);
    const t1 = performance.now();
    if (G.screen !== 'loading') {
      const s = G.screen === 'game' ? G.sim : G.screen === 'title' ? G.demo : null;
      const canAim = s && G.screen === 'game' && s.canFire() && !G.mood && !G.paused && !G.replay && !(G.introT > 0.35);
      // always draw blended between the last two physics steps; while frozen or paused the blend factor simply
      // holds still, so a hit-stop never snaps bodies forward and back
      if (s) lerpIn(s, G.acc / STEP);
      if (G.screen === 'game' && G.sim) cameraDir(G.sim, dt);
      // the camera always runs on real time; only effects and animation slow down with the slow-motion
      try { R.frame(s, dt, { fxScale: G.slowT > 0 ? 0.35 : 1,
        aiming: canAim && (G.aiming || G.hover), aimAngle: G.aimAngle, mood: G.mood || (G.screen === 'title' ? G.demoMood : null),
        debugPath: window.RR_DEBUG_PATHS, introT: G.screen === 'game' && !G.replay ? G.introT : null,
        hint: canAim && G.hint ? hintPaths() : null,
      }); } finally { lerpOut(); }
    }
    const t2 = performance.now(); fpsDraw(t1 - t0, t2 - t1);
    psTick(now, raw * 1000, t1 - t0, t2 - t1);

  }

  function tickGame(dt) {
    const s = G.sim;
    const held = G.adOpen || G.hostPause;
    if (held) { /* simulation waits; the camera below still settles */ }
    else if (G.freeze > 0) { G.freeze -= dt; }
    else if (!G.paused) {
      let ts = 1;
      if (G.slowT > 0) { G.slowT -= dt; ts = 0.22; }
      else if (G.replay && s.bullets.length) ts = 0.5;
      G.acc += dt * ts;
      let n = 0;
      while (G.acc >= STEP && n < 4) {
        const rp = G.replay;
        if (rp && rp.i < rp.log.length && rp.log[rp.i].t <= s.t && s.canFire()) { s.hero.aim = rp.log[rp.i].a; s.fire(rp.log[rp.i].a); G.aimAngle = rp.log[rp.i].a; rp.i++; }
        snapPrev(s); s.step(); onEvents(s, true); G.acc -= STEP; n++;
        if (G.freeze > 0) break;
      }
      if (n === 4) G.acc = 0;
      if (G.queued && s.canFire() && !G.aiming) { G.queued = false; fire(); }
      if (G.autoAngles && G.autoAngles.length && s.canFire() && s.quietSteps > 8 && !(G.introT > 0.35)) { G.aimAngle = G.autoAngles.shift() * Math.PI / 180; s.hero.aim = G.aimAngle; fire(); }
    }
    const fitB = $('btn-fit'), zoomed = !!(G.uc && G.uc.z > 1.02);
    if (fitB.hidden === zoomed) fitB.hidden = !zoomed;
  }

  // camera direction, run after interpolation so it follows the bullet as drawn (smooth even in slow motion)
  function cameraDir(s, dt) {
    // camera direction (spring time: quick while a bullet flies, gentle otherwise)
    // the level is decided once the last skeleton is down: from then on head straight for the victory framing in
    // one continuous move, instead of swinging back to the arena first and then off to the hunter
    const done = G.mood === 'won' || (!G.replay && s.state !== 'lost' && !s.enemies().some((e) => e.alive && e.t !== 'c'));
    R.camST = G.pinch ? 0.05 : s.bullets.length && !(G.slowT > 0) ? (G.replay ? 0.3 : 0.2) : G.slowT > 0 ? 0.22 : done ? 0.5 : 0.34;
    if (G.introT > 0) { G.introT -= dt; if (G.introT <= 0.35) R.focus(R.rest.x, R.rest.y, 1, false); }
    else if (R.lite >= 2 && !G.replay && !done && (s.bullets.length || G.slowT > 0)) { const uc = G.uc || { z: 1, x: 0, y: 0 }, c = camCenter(uc); R.focus(c.x, c.y, uc.z, false); } // slowest devices: a steady camera keeps the backdrop cached
    else if (G.slowT > 0 && G.slowFocus) R.focus(G.slowFocus.x, G.slowFocus.y - 30, 1.22, false);
    else if (s.bullets.length) {
      const b = s.bullets[0], k = G.replay ? 0.65 : 0.22, uc = G.uc || { z: 1, x: 0, y: 0 };
      if (uc.z > 1.05 && !G.replay) {
        // zoomed in: the view leans toward the bullet so it never flies off screen
        const c = camCenter(uc), v = R.clampView(c.x + (b.x - c.x) * 0.7, c.y + (b.y - c.y) * 0.7, uc.z);
        R.focus(v.x, v.y, uc.z, false);
      } else R.focus(R.rest.x + (b.x + b.dx * 90 - R.rest.x) * k, R.rest.y + (b.y + b.dy * 90 - R.rest.y) * (G.replay ? 0.55 : 0.16), G.replay ? 1.35 : 1.05, false);
    }
    else if (done) R.focus(s.hero.x + 120, s.hero.y - 120, Math.max(1.15, (G.uc || {}).z || 1), false);
    else {
      const uc = G.uc || { z: 1, x: 0, y: 0 }, ax = (G.aiming || G.hover) ? Math.cos(G.aimAngle) * 14 : 0, c = camCenter(uc);
      R.focus(c.x + ax, c.y, uc.z, !!G.pinch);
    }
  }

  function tickDemo(dt) {
    const s = G.demo;
    G.demoT += dt;
    G.acc += dt;
    while (G.acc >= STEP) { snapPrev(s); s.step(); onEvents(s, false); G.acc -= STEP; }
    if (G.demoT > 2.2 && s.canFire() && s.shotsUsed === 0) { s.hero.aim = -16 * Math.PI / 180; s.fire(s.hero.aim); }
    else if (s.shotsUsed === 0) { s.hero.aim = -0.05 + Math.sin(G.demoT * 1.5) * 0.18 - (G.demoT / 2.2) * 0.25; }
    G.demoMood = s.state === 'won' ? 'won' : null;
    if (s.state === 'won' && G.demoT > 7) startDemo();
    R.focus(W / 2 + Math.sin(G.demoT / 3) * 50, H / 2 + 10, 1.04, false);
  }

  // ---------------- boot ----------------
  RRIcons.hydrate();
  window.RRAssets.load((p) => { $('load-bar').style.width = (p * 100).toFixed(0) + '%'; }).then(() => {
    window.RRRenderer.setMeta(window.RRMeta || {});
    R = new window.RRRenderer(cv);
    R.heroKey = (progress.hero === 'kade' ? 'kade' : 'vex'); applySkin(); applyGfx(); initPerf();
    window.RRGame = { G, R, startLevel, goLevels, goTitle, LEVELS };
    const lv = params.get('level');
    if (params.get('auto')) G.autoAngles = params.get('auto').split(',').map(Number);
    if (lv) startLevel(Math.max(0, Math.min(LEVELS.length - 1, (+lv | 0) - 1)));
    else if (params.get('screen') === 'levels') goLevels();
    else if (params.get('screen') === 'title') goTitle();
    else startLevel(nextLevel()); // straight into play: the menu is one tap away (pause → levels)
    syncTitleToggles();
    const ld = $('loading'); ld.classList.add('out'); setTimeout(() => { ld.hidden = true; PF.message('game_ready'); }, 520);
    syncHold();
    checkRotate();
    requestAnimationFrame(frame);
  });
})();
