/* Renderer: parallax backgrounds, world, characters, effects */
(function (global) {
  'use strict';
  const W = 1280, H = 720;
  const IMG = global.RRAssets.IMG;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // deterministic RNG for scenery
  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const THEMES = {
    meadow: {
      bg: 'backgroundColorGrass', top: 'grass', fill: 'fill_grass',
      far: ['castleSmall', 'house1', 'houseAlt1', 'houseSmall1', 'tree', 'treeLong', 'treePine', 'treeSmall_green1', 'tree', 'treeLong'],
      near: ['tree', 'treeLong', 'treePine', 'treeSmall_green2', 'fence'],
      fg: ['bush1', 'bush2', 'bush3', 'bushAlt1', 'bushAlt2'], sun: 'sun', haze: '#cfeef2', tint: null,
    },
    desert: {
      bg: 'backgroundColorDesert', top: 'sand', fill: 'fill_sand',
      far: ['pyramid', 'pyramidMayan', 'cactus1', 'cactus3', 'treePalm', 'pyramid'],
      near: ['cactus1', 'cactus2', 'cactus3', 'treePalm'],
      fg: ['bushOrange1', 'cactus2', 'bush3'], sun: 'sun', haze: '#f5ead2', tint: null,
    },
    frost: {
      bg: 'backgroundCastles', top: 'snow', fill: 'fill_snow',
      far: ['castleSmallAlt', 'tower', 'towerAlt', 'castleWall', 'treePineSnow', 'treeFrozen', 'treePineFrozen'],
      near: ['treePineSnow', 'treeSnow', 'treeLongFrozen', 'fenceIron', 'treePineFrozen'],
      fg: ['treeSnow', 'bushAlt2', 'bush2'], sun: 'moon', haze: '#d9eef8', tint: null, bgHaze: 0, grade: 'rgba(70,120,190,0.16)',
    },
    spooky: {
      bg: 'backgroundColorFall', top: 'grass', fill: 'fill_grass',
      far: ['treeOrange', 'treePineOrange', 'treeDead', 'castleSmall', 'tower', 'houseSmallAlt1', 'treeDead'],
      near: ['treeDead', 'treeOrange', 'treePineOrange', 'fence'],
      fg: ['bushOrange1', 'bush3', 'bushAlt1'], sun: 'moon', haze: '#3d3566', bgHaze: 0.18, grade: 'rgba(70,50,140,0.42)', tileTint: 'rgba(40,20,90,0.35)', amb: 'fireflies',
    },
  };
  THEMES.meadow.amb = 'pollen'; THEMES.desert.amb = 'dust'; THEMES.frost.amb = 'snow';

  const tintCache = new Map();
  function tinted(img, color, amt) {
    const key = img.src + color + amt;
    if (tintCache.has(key)) return tintCache.get(key);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.globalAlpha = amt; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    tintCache.set(key, c); return c;
  }
  function topColor(img) {
    try { const c = document.createElement('canvas'); c.width = 4; c.height = 4; const x = c.getContext('2d'); x.drawImage(img, 0, 0, img.width, 8, 0, 0, 4, 4); const d = x.getImageData(1, 1, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; } catch (e) { return '#cdeffa'; }
  }

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.cam = { x: W / 2, y: H / 2, z: 1 }; this.camT = { x: W / 2, y: H / 2, z: 1 };
      this.shake = 0; this.flash = 0; this.time = 0;
      this.fx = []; this.decals = []; this.popups = [];
      this.debris = [];
      this.resize();
    }

    resize() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const r = this.cv.getBoundingClientRect();
      this.cw = Math.max(1, r.width); this.ch = Math.max(1, r.height);
      this.cv.width = Math.round(this.cw * dpr); this.cv.height = Math.round(this.ch * dpr);
      this.dpr = dpr;
      this.base = Math.min(this.cw / W, this.ch / H);
    }

    setTheme(name, seed) {
      const th = this.theme = THEMES[name] || THEMES.meadow;
      th.sky = th.sky || topColor(IMG[th.bg]);
      const r = mulberry(seed || 7);
      // far props (parallax .35), near props (.6), clouds (.15), fg bushes (1.25)
      this.far = []; this.near = []; this.clouds = []; this.fgs = [];
      for (let x = -900; x < W + 900; x += 120 + r() * 160) this.far.push({ k: th.far[(r() * th.far.length) | 0], x, s: 0.3 + r() * 0.2, fl: r() < 0.5 });
      for (let x = -700; x < W + 700; x += 300 + r() * 380) this.near.push({ k: th.near[(r() * th.near.length) | 0], x, s: 0.34 + r() * 0.16, fl: r() < 0.5 });
      for (let i = 0; i < 9; i++) this.clouds.push({ k: 'cloud' + (1 + ((r() * 8) | 0)), x: -800 + r() * (W + 1600), y: 40 + r() * 220, s: 0.5 + r() * 0.6, v: 4 + r() * 10 });
      for (let x = -900; x < W + 900; x += 110 + r() * 170) this.fgs.push({ k: th.fg[(r() * th.fg.length) | 0], x, s: 0.32 + r() * 0.2, fl: r() < 0.5 });
      this.fx.length = 0; this.decals.length = 0; this.popups.length = 0; this.debris.length = 0;
      this.amb = [];
      const n = { pollen: 26, dust: 22, snow: 70, fireflies: 34 }[th.amb] || 0;
      for (let i = 0; i < n; i++) this.amb.push(this._ambP(true));
    }
    _ambP(anywhere) {
      const t = this.theme.amb;
      const p = { x: rnd(-300, W + 300), y: anywhere ? rnd(-50, H) : -30, s: rnd(0.5, 1.2), ph: rnd(0, 6.28) };
      if (t === 'snow') { p.vx = rnd(-14, 6); p.vy = rnd(30, 70); p.img = 'fx_circle_05'; p.size = rnd(4, 9); p.a = rnd(0.5, 0.95); }
      else if (t === 'dust') { p.vx = rnd(25, 60); p.vy = rnd(-6, 6); p.img = 'fx_smoke_04'; p.size = rnd(30, 70); p.a = rnd(0.06, 0.14); if (!anywhere) { p.x = -60; p.y = rnd(200, 700); } }
      else if (t === 'fireflies') { p.vx = rnd(-12, 12); p.vy = rnd(-10, 10); p.img = 'fx_light_01'; p.size = rnd(14, 26); p.a = 1; p.add = true; p.y = anywhere ? rnd(120, 680) : rnd(200, 680); }
      else { p.vx = rnd(6, 18); p.vy = rnd(-8, 8); p.img = 'fx_light_01'; p.size = rnd(6, 12); p.a = rnd(0.35, 0.7); p.add = true; }
      return p;
    }
    drawAmbient(dt) {
      if (!this.amb || !this.amb.length) return;
      const ctx = this.ctx, t = this.theme.amb;
      for (let i = 0; i < this.amb.length; i++) {
        const p = this.amb[i];
        p.ph += dt;
        p.x += (p.vx + Math.sin(p.ph * 1.3) * (t === 'snow' ? 12 : 8)) * dt; p.y += (p.vy + Math.cos(p.ph) * 6) * dt;
        if (p.y > H + 40 || p.x > W + 340 || p.x < -340 || p.y < -80) { this.amb[i] = this._ambP(false); if (t !== 'snow' && t !== 'dust') this.amb[i].x = rnd(-200, W + 200), this.amb[i].y = rnd(150, 690); continue; }
        let a = p.a;
        if (t === 'fireflies') a = 0.25 + 0.75 * Math.max(0, Math.sin(p.ph * 2.2));
        ctx.globalAlpha = a; ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
        const im = IMG[p.img]; const sz = p.size * p.s;
        if (t === 'fireflies') { ctx.drawImage(tinted(im, '#d8ff6a', 0.8), p.x - sz, p.y - sz, sz * 2, sz * 2); ctx.globalAlpha = a; ctx.drawImage(IMG.fx_circle_05, p.x - 2, p.y - 2, 4, 4); }
        else ctx.drawImage(im, p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }

    // ---------- camera ----------
    focus(x, y, z, snap) { this.camT.x = x; this.camT.y = y; this.camT.z = z; if (snap) Object.assign(this.cam, this.camT); }
    updateCam(dt) {
      const k = 1 - Math.pow(0.0025, dt);
      this.cam.x += (this.camT.x - this.cam.x) * k; this.cam.y += (this.camT.y - this.cam.y) * k; this.cam.z += (this.camT.z - this.cam.z) * k;
      // keep the world filling the screen
      const k2 = this.base * this.cam.z, vw = this.cw / k2, vh = this.ch / k2;
      const minX = Math.min(W / 2, vw / 2 - 160), maxX = Math.max(W / 2, W - vw / 2 + 160);
      this.cam.x = Math.max(minX, Math.min(maxX, this.cam.x));
      const maxY = Math.max(H / 2, H - vh / 2 + 40);
      this.cam.y = Math.min(maxY, Math.max(Math.min(H / 2, vh / 2 - 200), this.cam.y));
      this.shake *= Math.pow(0.02, dt); this.flash *= Math.pow(0.01, dt);
    }
    toWorld(sx, sy) { const k = this.base * this.cam.z; return { x: (sx - this.cw / 2) / k + this.cam.x, y: (sy - this.ch / 2) / k + this.cam.y }; }
    _layer(f) {
      // parallax transform: factor f=1 moves with world
      const ctx = this.ctx, z = 1 + (this.cam.z - 1) * f, k = this.base * z * this.dpr;
      const sx = (Math.random() - 0.5) * this.shake * f, sy = (Math.random() - 0.5) * this.shake * f;
      const cx = W / 2 + (this.cam.x - W / 2) * f, cy = H / 2 + (this.cam.y - H / 2) * f;
      ctx.setTransform(k, 0, 0, k, this.cw / 2 * this.dpr - cx * k + sx * k, this.ch / 2 * this.dpr - cy * k + sy * k);
      return { k, cx, cy, vw: this.cw / (this.base * z), vh: this.ch / (this.base * z) };
    }

    // ---------- background ----------
    drawBackground(dt) {
      const ctx = this.ctx, th = this.theme;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = th.sky; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
      // sun / moon
      let L = this._layer(0.05);
      const sun = IMG['el_' + th.sun];
      if (sun) ctx.drawImage(sun, 980 - sun.width * 0.6, 40, sun.width * 1.2, sun.height * 1.2);
      // big painted backdrop
      L = this._layer(0.18);
      const bg = IMG[th.bg];
      if (bg) {
        const bw = Math.max(1500, L.vw * 1.2), bh = bw * bg.height / bg.width;
        const y0 = (th.horizon || 600) - bh * 0.62;
        ctx.drawImage(tinted(bg, th.haze, th.bgHaze == null ? 0.22 : th.bgHaze), L.cx - bw / 2, y0, bw, bh);
        if (L.cy - L.vh / 2 < y0) { ctx.fillStyle = th.sky; }
      }
      // clouds
      L = this._layer(0.25);
      for (const c of this.clouds) {
        c.x += c.v * dt; if (c.x > W + 900) c.x = -900;
        const im = IMG['el_' + c.k]; if (!im) continue;
        ctx.globalAlpha = 0.92; ctx.drawImage(im, c.x, c.y, im.width * c.s, im.height * c.s);
      }
      ctx.globalAlpha = 1;
      // far props with haze
      L = this._layer(0.38);
      for (const p of this.far) {
        const im = IMG['el_' + p.k]; if (!im) continue;
        const t = tinted(im, th.haze, 0.55), w = im.width * p.s, h = im.height * p.s;
        this._img(t, p.x, 648 - h, w, h, p.fl);
      }
      if (th.grade) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = th.grade; ctx.fillRect(0, 0, this.cv.width, this.cv.height); ctx.restore(); }
      L = this._layer(0.62);
      for (const p of this.near) {
        const im = IMG['el_' + p.k]; if (!im) continue;
        const t = tinted(im, th.haze, 0.32), w = im.width * p.s, h = im.height * p.s;
        this._img(t, p.x, 650 - h, w, h, p.fl);
      }
    }
    _img(im, x, y, w, h, flip) {
      const ctx = this.ctx;
      if (!flip) return ctx.drawImage(im, x, y, w, h);
      ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, w, h); ctx.restore();
    }
    drawForeground() {
      const ctx = this.ctx, L = this._layer(1.22);
      for (const p of this.fgs) {
        const im = IMG['el_' + p.k]; if (!im) continue;
        const t = tinted(im, '#1b2a22', 0.35), w = im.width * p.s, h = im.height * p.s;
        this._img(t, p.x, 748 - h * 0.45, w, h, p.fl);
      }
    }

    // ---------- world ----------
    worldTransform() { return this._layer(1); }

    drawGround(ent) {
      const ctx = this.ctx, b = ent.body, th = this.theme;
      let x0 = b.bounds.min.x, y0 = b.bounds.min.y, x1 = b.bounds.max.x, y1 = b.bounds.max.y;
      if (x0 <= 1) x0 = -1600; if (x1 >= W - 1) x1 = W + 1600; if (y1 >= H - 1) y1 = H + 900;
      if (!this._pat || this._patTheme !== th) {
        this._patTheme = th;
        this._pat = { top: ctx.createPattern(IMG['tile_' + th.top], 'repeat-x'), fill: ctx.createPattern(IMG['tile_' + th.fill], 'repeat') };
      }
      const T = 70;
      ctx.save();
      // patterns are anchored to world space, so neighbouring terrain lines up
      ctx.translate(0, y0); ctx.fillStyle = this._pat.top; ctx.fillRect(x0, 0, x1 - x0, Math.min(T, y1 - y0));
      ctx.translate(0, T); ctx.fillStyle = this._pat.fill; if (y1 - y0 > T) ctx.fillRect(x0, 0, x1 - x0, y1 - y0 - T);
      ctx.fillStyle = 'rgba(0,0,0,0.07)'; if (y1 - y0 > T) ctx.fillRect(x0, 0, x1 - x0, 10);
      if (th.tileTint) { ctx.fillStyle = th.tileTint; ctx.fillRect(x0, -T, x1 - x0, y1 - y0); }
      ctx.restore();
    }

    _spriteFor(mat, w, h) {
      const m = mat === 'tnt' ? 'explosive' : mat;
      const opts = [['s', 1], ['w2', 2], ['w3', 220 / 70], ['t2', 0.5], ['b2', 1], ['b3', 220 / 140], ['t3', 70 / 220], ['b4', 140 / 220]];
      const ar = w / h; let best = null, bd = 1e9;
      for (const [k, a] of opts) {
        const im = IMG[m + '_' + k]; if (!im) continue;
        const sizeErr = Math.abs(Math.log(im.width / Math.max(w, 1))) * 0.25;
        const d = Math.abs(Math.log(a / ar)) + sizeErr;
        if (d < bd) { bd = d; best = im; }
      }
      return best;
    }
    _nine(im, x, y, w, h, bsrc) {
      const ctx = this.ctx, s = bsrc || 12, d = Math.min(s, w / 3, h / 3), iw = im.width, ih = im.height;
      const sx = [0, s, iw - s, iw], sy = [0, s, ih - s, ih], dx = [x, x + d, x + w - d, x + w], dy = [y, y + d, y + h - d, y + h];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const sw = sx[i + 1] - sx[i], sh = sy[j + 1] - sy[j], dw = dx[i + 1] - dx[i], dh = dy[j + 1] - dy[j];
        if (sw > 0 && sh > 0 && dw > 0 && dh > 0) ctx.drawImage(im, sx[i], sy[j], sw, sh, dx[i], dy[j], dw + 0.4, dh + 0.4);
      }
    }
    drawBlock(ent) {
      const ctx = this.ctx, b = ent.body, m = ent.mat === 'tnt' ? 'explosive' : ent.mat;
      ctx.save();
      ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
      if (ent.mat === 'glass') ctx.globalAlpha = 0.88;
      if (ent.mat === 'prism') {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(this.time * 3);
        ctx.save(); ctx.rotate(this.time * 0.8); ctx.drawImage(IMG.fx_magic_02, -ent.w * 1.1, -ent.h * 1.1, ent.w * 2.2, ent.h * 2.2); ctx.restore();
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.save(); ctx.rotate(Math.PI / 4 + Math.sin(this.time) * 0.1); ctx.drawImage(IMG.glass_s, -ent.w * 0.42, -ent.h * 0.42, ent.w * 0.84, ent.h * 0.84); ctx.restore();
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; ctx.drawImage(IMG.fx_star_06, -ent.w * 0.5, -ent.h * 0.5, ent.w, ent.h);
      } else if (ent.shape === 'circle') ctx.drawImage(IMG[m + '_circle'], -ent.w / 2, -ent.h / 2, ent.w, ent.h);
      else if (ent.shape === 'tri') {
        ctx.translate(ent.off.x, ent.off.y);
        if (ent.fx) ctx.scale(-1, 1);
        ctx.drawImage(IMG[m + '_tri'], -ent.w / 2, -ent.h / 2, ent.w, ent.h);
      } else {
        const im = this._spriteFor(ent.mat, ent.w, ent.h);
        this._nine(im, -ent.w / 2, -ent.h / 2, ent.w, ent.h, 14);
      }
      if (ent.mat === 'tnt' && ent.fused) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 60); ctx.drawImage(IMG.fx_light_01, -ent.w, -ent.h, ent.w * 2, ent.h * 2); }
      ctx.restore();
    }

    drawRope(r, sim) {
      const ctx = this.ctx, c = r.c, ax = c.pointA.x, ay = c.pointA.y, bx = c.bodyB.position.x + c.pointB.x, by = c.bodyB.position.y + c.pointB.y;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#5b3b1d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#b07a3e'; ctx.lineWidth = 3.4; ctx.setLineDash([7, 5]); ctx.lineDashOffset = 0; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.setLineDash([]);
      // anchor bolt
      const bolt = IMG.metal_circle; ctx.drawImage(bolt, ax - 11, ay - 11, 22, 22);
      ctx.restore();
    }

    drawPortal(p) {
      const ctx = this.ctx, L = 96, t = this.time;
      const col = p.color ? ['rgba(255,140,40,', 'rgba(255,220,120,'] : ['rgba(60,170,255,', 'rgba(170,240,255,'];
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
      // glow behind
      ctx.globalCompositeOperation = 'lighter';
      const g = IMG.fx_light_01;
      ctx.globalAlpha = 0.5; ctx.drawImage(g, -60, -70, 120, 140);
      const tw = IMG['fx_twirl_0' + (1 + (((t * 8) | 0) % 3))];
      ctx.save(); ctx.scale(0.42, 1); ctx.rotate(t * 3 * (p.color ? -1 : 1)); ctx.globalAlpha = 0.95;
      ctx.drawImage(tw, -60, -60, 120, 120); ctx.restore();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      // rim
      ctx.strokeStyle = col[1] + '0.95)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, 13, L / 2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = col[0] + '0.9)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 0, 18, L / 2 + 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    drawEnemy(e, sim, mood) {
      const ctx = this.ctx, b = e.body, kind = (e.t === 'z' || e.t === 'b') ? 'zombie' : e.t === 'r' ? 'robot' : 'civ';
      let key;
      const tt = this.time + e.seed;
      if (!e.alive) key = (sim.t - e.deadAt < 10) ? kind + '_hurt' : kind + '_fallDown';
      else if (mood === 'lost' && e.t !== 'c') key = kind + (((tt * 5) | 0) % 2 ? '_cheer0' : '_cheer1');
      else if (mood === 'won' && e.t === 'c') key = kind + (((tt * 5) | 0) % 2 ? '_cheer0' : '_cheer1');
      else if (sim.bullets.some((bl) => Math.abs(bl.x - b.position.x) < 170 && Math.abs(bl.y - b.position.y) < 150)) key = kind + '_hold';
      else if (e.t === 'c') key = (tt % 4) < 2.6 ? 'civ_idle' : 'civ_think';
      else if (e.t === 'z' || e.t === 'b') key = (tt % 3.2) < 0.5 ? 'zombie_talk' : ((tt % 7) < 1.2 ? 'zombie_hold' : 'zombie_idle');
      else key = (tt % 3.6) < 0.4 ? 'robot_talk' : 'robot_idle';
      let im = IMG[key]; if (!im) return;
      const big = e.t === 'b';
      if (big) im = tinted(im, (e.hitAt && sim.t - e.hitAt < 6) ? '#ffffff' : '#7a1f5c', (e.hitAt && sim.t - e.hitAt < 6) ? 0.7 : 0.28);
      const S = 0.74 * (big ? 1.62 : 1), w = im.width * S, h = im.height * S;
      ctx.save();
      ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
      if (e.face < 0) ctx.scale(-1, 1);
      let sy = 1, sx = 1;
      if (e.alive) { sy = 1 + Math.sin(tt * 3.1) * 0.022; sx = 1 - Math.sin(tt * 3.1) * 0.015; }
      ctx.scale(sx, sy);
      if (!e.alive) ctx.drawImage(im, -w / 2, -h / 2 - 8, w, h);
      else ctx.drawImage(im, -w / 2, e.h / 2 - h + 3, w, h);
      ctx.restore();
      if (big && e.alive) {
        const bx = b.position.x, by = b.position.y - e.h / 2 - 22;
        for (let k = 0; k < e.maxHp; k++) {
          const on = k < e.hp, x = bx - (e.maxHp * 26) / 2 + k * 26;
          ctx.globalAlpha = on ? 1 : 0.35; ctx.drawImage(on ? IMG.ui_red_square_flat : IMG.ui_grey_square_flat, x, by, 22, 16);
        }
        ctx.globalAlpha = 1;
      }
      if (e.t === 'c' && e.alive) {
        // little heart badge so players know: don't shoot
        const bob = Math.sin(tt * 4) * 3;
        ctx.save(); ctx.globalAlpha = 0.9; ctx.drawImage(IMG.ui_star, b.position.x - 11, b.position.y - 78 + bob, 22, 22); ctx.restore();
      }
    }

    drawHero(sim, aiming, mood) {
      const ctx = this.ctx, h = sim.hero, S = 0.74;
      const face = h.face;
      ctx.save(); ctx.translate(h.x, h.y);
      if (mood === 'won' || mood === 'lost') {
        const hk = 'h_' + (this.heroKey || 'ranger') + '_';
        const key = mood === 'won' ? hk + ((((this.time * 5) | 0) % 2) ? 'cheer0' : 'cheer1') : hk + 'hurt';
        const im = IMG[key]; ctx.scale(face, 1);
        ctx.drawImage(im, -im.width * S / 2, -im.height * S + 3, im.width * S, im.height * S);
        ctx.restore(); return;
      }
      ctx.scale(face, 1);
      const a = h.aim, la = face > 0 ? a : Math.PI - a; // local aim angle (facing right)
      const breathe = Math.sin(this.time * 2.4) * 1.2;
      const P = (k) => IMG['h_' + (this.heroKey || 'ranger') + '_part_' + k];
      const leg = P('leg'), body = P('body'), head = P(aiming ? 'headFocus' : 'head'), arm = P('arm'), hand = P('hand');
      // back leg, front leg
      ctx.drawImage(leg, -16 * S, -leg.height * S, leg.width * S, leg.height * S);
      ctx.drawImage(leg, 2 * S, -leg.height * S, leg.width * S, leg.height * S);
      // back arm (rests)
      ctx.save(); ctx.translate(-14 * S, -70 * S + breathe); ctx.rotate(0.25); ctx.drawImage(arm, -arm.width * S / 2, 0, arm.width * S, arm.height * S); ctx.restore();
      // body
      ctx.drawImage(body, -body.width * S / 2, -77 * S + breathe, body.width * S, body.height * S);
      // head
      const hy = -77 * S - head.height * S + 14 * S + breathe;
      ctx.save(); ctx.translate(0, hy + head.height * S * 0.75); ctx.rotate(Math.max(-0.25, Math.min(0.25, la * 0.25)));
      ctx.drawImage(head, -head.width * S / 2 + 2, -head.height * S * 0.75, head.width * S, head.height * S); ctx.restore();
      // gun arm from shoulder (Sim.SHOULDER px above feet)
      ctx.save(); ctx.translate(4, -window.RRSim.SHOULDER + breathe * 0.5); ctx.rotate(la);
      const rifle = IMG.ui_rifle;
      // rifle drawn along +x
      ctx.save(); ctx.rotate(Math.PI / 2 + 0.38); const rw = rifle.width * 0.3, rh = rifle.height * 0.3;
      ctx.drawImage(rifle, -rw / 2 - 2, -rh * 0.82, rw, rh); ctx.restore();
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(arm, -arm.width * S / 2, -4, arm.width * S, arm.height * S);
      ctx.drawImage(hand, -hand.width * S / 2, arm.height * S - 9, hand.width * S, hand.height * S);
      ctx.restore();
      ctx.restore();
    }

    drawAim(sim, angle, t) {
      const ctx = this.ctx, pv = sim.preview(angle, 1600);
      const dx = pv.x1 - pv.x0, dy = pv.y1 - pv.y0, len = Math.hypot(dx, dy);
      const dot = IMG.fx_circle_05;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const step = 22, off = (t * 60) % step;
      for (let d = off; d < len; d += step) {
        const k = d / len, a = 0.9 * (1 - k * 0.55);
        ctx.globalAlpha = a; const s = 10 - k * 4;
        ctx.drawImage(dot, pv.x0 + dx * k - s / 2, pv.y0 + dy * k - s / 2, s, s);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      // reflected stub at the first surface
      if (pv.hit && pv.hit.kind === 'body') {
        const ent = pv.hit.ent;
        const ux = dx / len, uy = dy / len, n = pv.hit;
        if (ent.kind !== 'enemy' && ent.mat !== 'glass' && ent.mat !== 'tnt') {
          const dd = ux * n.nx + uy * n.ny, rx = ux - 2 * dd * n.nx, ry = uy - 2 * dd * n.ny;
          ctx.globalCompositeOperation = 'lighter';
          for (let d = 8; d < 90; d += 16) { ctx.globalAlpha = 0.5 * (1 - d / 90); ctx.drawImage(dot, pv.x1 + rx * d - 4, pv.y1 + ry * d - 4, 8, 8); }
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.globalAlpha = 1;
        const ring = IMG.fx_circle_05; ctx.globalAlpha = 0.85; ctx.drawImage(ring, pv.x1 - 9, pv.y1 - 9, 18, 18);
      }
      ctx.restore();
    }

    drawBullets(sim) {
      const ctx = this.ctx;
      for (const bl of sim.bullets) {
        const tr = bl.trail;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const n = tr.length, start = Math.max(0, n - 26);
        for (let pass = 0; pass < 2; pass++) {
          for (let i = start + 1; i < n; i++) {
            if (tr[i - 1].cut) continue;
            const k = (i - start) / (n - start);
            ctx.strokeStyle = pass ? `rgba(255,250,220,${k})` : `rgba(255,160,40,${k * 0.55})`;
            ctx.lineWidth = pass ? 2.5 * k + 0.5 : 9 * k;
            ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
          }
        }
        const g = IMG.fx_light_01; ctx.globalAlpha = 0.9; ctx.drawImage(g, bl.x - 22, bl.y - 22, 44, 44);
        ctx.globalAlpha = 1; ctx.drawImage(IMG.fx_flare_01, bl.x - 14, bl.y - 14, 28, 28);
        ctx.restore();
      }
    }

    // ---------- fx ----------
    spawn(p) { this.fx.push(Object.assign({ t: 0, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, s0: 1, s1: 1, a0: 1, a1: 0, add: false, drag: 0 }, p)); }
    burst(ev, theme) {
      switch (ev.type) {
        case 'shot': {
          this.spawn({ img: 'fx_muzzle_0' + (1 + ((Math.random() * 3) | 0)), x: ev.x + Math.cos(ev.a) * 14, y: ev.y + Math.sin(ev.a) * 14, rot: ev.a, life: 0.09, w: 70, h: 46, add: true, a0: 1, a1: 0.2 });
          this.spawn({ img: 'fx_smoke_04', x: ev.x, y: ev.y, vx: Math.cos(ev.a) * 30, vy: Math.sin(ev.a) * 30 - 20, life: 0.6, w: 40, h: 40, s1: 2.2, a0: 0.5, a1: 0 });
          this.shake = Math.max(this.shake, 6); break;
        }
        case 'bounce': {
          const ang = Math.atan2(ev.ny, ev.nx);
          for (let i = 0; i < 7; i++) { const a = ang + rnd(-1.1, 1.1), sp = rnd(160, 420); this.spawn({ img: 'fx_spark_0' + pick([1, 2, 4]), x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 600, life: rnd(0.15, 0.35), w: 14, h: 14, add: true, a0: 1, rot: a, drag: 2 }); }
          this.spawn({ img: 'fx_star_04', x: ev.x, y: ev.y, life: 0.16, w: 46, h: 46, add: true, s0: 0.6, s1: 1.3, a0: 1 });
          if (ev.mat === 'wood') for (let i = 0; i < 3; i++) this.spawn({ img: 'debrisWood' + (1 + (i % 3)), x: ev.x, y: ev.y, vx: ev.nx * rnd(60, 200) + rnd(-80, 80), vy: ev.ny * rnd(60, 200) - 120, g: 1200, life: 0.7, w: 12, h: 12, vr: rnd(-12, 12), a0: 1, a1: 0.6 });
          else this.spawn({ img: 'fx_dirt_01', x: ev.x, y: ev.y, vx: ev.nx * 40, vy: ev.ny * 40, life: 0.4, w: 30, h: 30, s1: 1.8, a0: 0.35, a1: 0 });
          this.shake = Math.max(this.shake, 3); break;
        }
        case 'kill': {
          const x = ev.x, y = ev.y;
          for (let i = 0; i < 2; i++) this.spawn({ img: 'puff' + ((Math.random() * 3) | 0), x: x + rnd(-10, 10), y: y + rnd(-20, 10), vx: rnd(-40, 40), vy: rnd(-60, -10), life: 0.55, w: 70, h: 64, s0: 0.5, s1: 1.4, a0: 0.9, a1: 0 });
          for (let i = 0; i < 6; i++) { const a = rnd(0, Math.PI * 2); this.spawn({ img: 'fx_star_0' + pick([1, 4, 6]), x, y: y - 10, vx: Math.cos(a) * rnd(120, 300), vy: Math.sin(a) * rnd(120, 300) - 120, g: 500, life: rnd(0.4, 0.7), w: 22, h: 22, add: true, vr: rnd(-6, 6), a0: 1 }); }
          this.shake = Math.max(this.shake, ev.cause === 'bullet' ? 8 : 6);
          if (ev.ent.t !== 'c' && ev.n >= 2) this.popup(ev.n === 2 ? 'DOUBLE!' : ev.n === 3 ? 'TRIPLE!' : ev.n === 4 ? 'QUAD!' : 'RAMPAGE!', x, y - 80, '#ffd23f');
          if (ev.cause === 'crush') this.popup('SQUASH!', x, y - 70, '#ff8a3d');
          else if (ev.ent.t !== 'c' && ev.bounces >= 2 && ev.n < 2) this.popup(`${ev.bounces}x BANK!`, x, y - 80, '#7fe0ff', 0.85);
          if (ev.portals > 0 && ev.n < 2) this.popup('WORMHOLE!', x + 40, y - 120, '#c9a7ff', 0.7);
          if (ev.ent.t === 'c') this.popup('NOOO!', x, y - 70, '#ff4d4d');
          break;
        }
        case 'glass': {
          for (let i = 0; i < 12; i++) this.spawn({ img: 'debrisGlass' + (1 + (i % 3)), x: ev.x + rnd(-ev.w / 2, ev.w / 2) * 0.8, y: ev.y + rnd(-ev.h / 2, ev.h / 2) * 0.8, vx: rnd(-220, 220), vy: rnd(-300, 0), g: 1400, life: rnd(0.6, 1.1), w: rnd(10, 22), h: rnd(10, 22), vr: rnd(-14, 14), a0: 0.95, a1: 0.5 });
          this.spawn({ img: 'fx_star_06', x: ev.x, y: ev.y, life: 0.2, w: 90, h: 90, add: true, s0: 0.5, s1: 1.5, a0: 0.8 });
          break;
        }
        case 'boom': {
          this.spawn({ anim: 'explosion', frames: 9, x: ev.x, y: ev.y - 20, life: 0.55, w: 300, h: 276, a0: 1, a1: 1 });
          this.spawn({ img: 'fx_light_01', x: ev.x, y: ev.y, life: 0.35, w: 520, h: 520, add: true, a0: 0.9, a1: 0 });
          for (let i = 0; i < 6; i++) this.spawn({ img: 'bsmoke' + ((Math.random() * 7) | 0), x: ev.x + rnd(-40, 40), y: ev.y + rnd(-30, 20), vx: rnd(-60, 60), vy: rnd(-90, -20), life: rnd(1.1, 1.8), w: 120, h: 120, s0: 0.6, s1: 1.8, a0: 0.55, a1: 0, delay: 0.12 });
          for (let i = 0; i < 18; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(250, 700); this.spawn({ img: 'fx_spark_0' + pick([4, 5, 6]), x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 900, life: rnd(0.3, 0.7), w: 20, h: 20, add: true, rot: a, drag: 1.5 }); }
          this.decals.push({ img: 'fx_scorch_0' + pick([1, 2]), x: ev.x, y: ev.y, w: 160, h: 160, a: 0.35 });
          this.shake = 26; this.flash = 0.55;
          this.popup('KABOOM!', ev.x, ev.y - 110, '#ff7a2e');
          break;
        }
        case 'rope': this.spawn({ img: 'fx_star_04', x: ev.x, y: ev.y, life: 0.25, w: 40, h: 40, add: true, s1: 1.6 }); this.popup('SNAP!', ev.x, ev.y - 30, '#fff3c4', 0.75); break;
        case 'portal': {
          for (const [x, y] of [[ev.x, ev.y], [ev.x2, ev.y2]]) { this.spawn({ img: 'fx_magic_0' + pick([1, 2, 3, 4, 5]), x, y, life: 0.4, w: 90, h: 90, add: true, s0: 0.4, s1: 1.4, vr: 6 }); }
          break;
        }
        case 'split': {
          this.spawn({ img: 'fx_star_06', x: ev.x, y: ev.y, life: 0.3, w: 140, h: 140, add: true, s0: 0.4, s1: 1.6, a0: 1 });
          this.spawn({ img: 'fx_magic_04', x: ev.x, y: ev.y, life: 0.45, w: 120, h: 120, add: true, s0: 0.5, s1: 1.4, vr: 8 });
          this.shake = Math.max(this.shake, 8); this.popup('SPLIT!', ev.x, ev.y - 60, '#c9a7ff', 0.8); break;
        }
        case 'bosshit': {
          for (let i = 0; i < 8; i++) { const a = rnd(0, Math.PI * 2); this.spawn({ img: 'fx_star_0' + pick([1, 4]), x: ev.x, y: ev.y, vx: Math.cos(a) * rnd(150, 320), vy: Math.sin(a) * rnd(150, 320) - 100, g: 600, life: 0.5, w: 20, h: 20, add: true }); }
          this.shake = Math.max(this.shake, 14); if (ev.hp > 0) this.popup(ev.hp === 1 ? 'ONE MORE!' : 'OOF!', ev.x, ev.y - 90, '#ff9ad0', 0.8); break;
        }
        case 'fizzle': this.spawn({ img: 'fx_smoke_04', x: ev.x, y: ev.y, life: 0.5, w: 30, h: 30, s1: 2, a0: 0.5 }); break;
        case 'thud': if (ev.v > 4) this.spawn({ img: 'puff' + ((Math.random() * 4) | 0), x: ev.x, y: ev.y, vx: rnd(-30, 30), vy: -20, life: 0.5, w: 46, h: 42, s0: 0.5, s1: 1.2, a0: 0.45 }); break;
      }
    }
    popup(text, x, y, color, scale) { this.popups.push({ text, x, y, color, t: 0, life: 1.1, s: scale || 1 }); }

    updateFx(dt) {
      for (const p of this.fx) {
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.t += dt; p.vy += p.g * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      }
      this.fx = this.fx.filter((p) => p.t < p.life);
      for (const p of this.popups) p.t += dt;
      this.popups = this.popups.filter((p) => p.t < p.life);
    }
    drawDecals() {
      const ctx = this.ctx;
      for (const d of this.decals) { ctx.globalAlpha = d.a; ctx.drawImage(IMG[d.img], d.x - d.w / 2, d.y - d.h / 2, d.w, d.h); }
      ctx.globalAlpha = 1;
    }
    drawFx() {
      const ctx = this.ctx;
      for (const p of this.fx) {
        if (p.delay > 0) continue;
        const k = p.t / p.life;
        const im = p.anim ? IMG[p.anim + Math.min(p.frames - 1, (k * p.frames) | 0)] : IMG[p.img];
        if (!im) continue;
        const s = p.s0 + (p.s1 - p.s0) * k;
        ctx.globalAlpha = Math.max(0, p.a0 + (p.a1 - p.a0) * k);
        ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
        if (p.rot) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(im, -p.w * s / 2, -p.h * s / 2, p.w * s, p.h * s); ctx.restore(); }
        else ctx.drawImage(im, p.x - p.w * s / 2, p.y - p.h * s / 2, p.w * s, p.h * s);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      for (const p of this.popups) {
        const k = p.t / p.life, pop = k < 0.15 ? k / 0.15 : 1;
        const s = (0.6 + 0.55 * Math.sin(pop * Math.PI / 2) - (k < 0.15 ? 0 : 0.1 * (k - 0.15))) * p.s;
        ctx.save(); ctx.translate(p.x, p.y - k * 40); ctx.scale(s, s); ctx.rotate(-0.06);
        ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.font = '46px "Lilita One", "Arial Black", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = '#3a1d0e'; ctx.strokeText(p.text, 0, 3);
        ctx.strokeText(p.text, 0, 0); ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0);
        ctx.restore();
      }
    }
    drawFlash() {
      if (this.flash < 0.02) return;
      const ctx = this.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = this.flash * 0.6; ctx.fillStyle = '#fff6d8'; ctx.fillRect(0, 0, this.cv.width, this.cv.height); ctx.globalAlpha = 1;
    }
    vignette() {
      const ctx = this.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0);
      const w = this.cv.width, h = this.cv.height;
      if (!this._vg || this._vgw !== w || this._vgh !== h) {
        const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,20,40,0.28)'); this._vg = g; this._vgw = w; this._vgh = h;
      }
      ctx.fillStyle = this._vg; ctx.fillRect(0, 0, w, h);
    }

    // ---------- full frame ----------
    frame(sim, dt, opts) {
      opts = opts || {};
      this.time += dt;
      this.updateCam(dt); this.updateFx(dt);
      this.drawBackground(dt);
      if (!sim) { this.worldTransform(); this.drawAmbient(dt); this.drawForeground(); this.vignette(); return; }
      this.worldTransform();
      const ctx = this.ctx;
      for (const e of sim.ents) if (e.kind === 'ground') this.drawGround(e);
      this.drawDecals();
      for (const r of sim.ropes) if (r.alive) this.drawRope(r, sim);
      for (const p of sim.portals) this.drawPortal(p);
      // shadows under characters
      for (const e of sim.ents) if (e.kind === 'enemy' && e.alive && !e.removed) { ctx.globalAlpha = 0.18; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(e.body.position.x, e.body.position.y + 42, 26, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      for (const e of sim.ents) if (e.kind === 'enemy' && !e.removed && !e.alive) this.drawEnemy(e, sim, opts.mood);
      for (const e of sim.ents) if (e.kind === 'block' && !e.removed && e.mat !== 'glass') this.drawBlock(e);
      for (const e of sim.ents) if (e.kind === 'enemy' && !e.removed && e.alive) this.drawEnemy(e, sim, opts.mood);
      for (const e of sim.ents) if (e.kind === 'block' && !e.removed && e.mat === 'glass') this.drawBlock(e);
      if (!opts.hideHero) this.drawHero(sim, opts.aiming, opts.mood);
      if (opts.aiming && opts.aimAngle != null) this.drawAim(sim, opts.aimAngle, this.time);
      this.drawBullets(sim);
      this.drawFx();
      this.drawAmbient(dt);
      if (opts.debugPath) this._debugPath(opts.debugPath);
      this.drawForeground();
      this.drawFlash();
      this.vignette();
    }
    _debugPath(paths) {
      const ctx = this.ctx; this.worldTransform();
      const cols = ['#ff2d55', '#2d7dff', '#20c060', '#ff9500'];
      paths.forEach((pts, i) => { ctx.strokeStyle = cols[i % 4]; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.beginPath(); pts.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); });
      ctx.setLineDash([]);
    }
  }
  global.RRRenderer = Renderer;
  global.RRThemes = THEMES;
})(window);
