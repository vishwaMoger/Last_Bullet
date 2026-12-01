/* LAST BULLET renderer: pixel-art parallax worlds, sprites, and a dynamic 2D lighting engine
   with real-time shadow casting (bullets, muzzle flashes, explosions). */
(function (global) {
  'use strict';
  const W = 1280, H = 720;
  const IMG = global.RRAssets.IMG;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------------- worlds ----------------
  // layers: [image, scale, parallax, bottomY, alpha]
  const THEMES = {
    neon: {
      sky: ['#0d0a2a', '#3b1d5e', '#a33a6a'], ambient: 'rgb(118,104,172)',
      layers: [['neon_skyline-a', 3, 0.04, 720], ['neon_buildings-bg', 3.2, 0.16, 690], ['neon_near-buildings-bg', 2.6, 0.38, 720, 0.95]],
      terrain: { img: 'cyber_tiles', top: [64, 16, 48, 48], fill: [0, 64, 96, 48] },
      props: [['prop_banner-neon', 4, 0.38, 1.6, '#ff3ad6'], ['prop_banner-sushi', 3, 0.38, 1.6, '#3affd8'], ['prop_banner-coke', 3, 0.38, 1.6, '#ff4040'], ['prop_banner-scroll', 4, 0.38, 1.6, '#4fc3ff'], ['prop_banner-side', 4, 0.38, 1.6, '#ffd23a'], ['prop_monitorface', 4, 0.38, 1.6, '#57ffa0']],
      cars: true, amb: 'rain', fog: 'rgba(255,60,170,0.10)', music: 'music_neon', dim: 0.4, accent: '#ff3ad6', accent2: '#35e6ff',
    },
    town: {
      sky: ['#1b1433', '#4a3060', '#a2606e'], ambient: 'rgb(150,128,172)',
      layers: [['town_background', 2.6, 0.04, 740], ['town_middleground', 2.6, 0.22, 740]],
      terrain: { img: 'ttile_ground', top: [0, 0, 16, 48], fillImg: 'stone_tile', fill: [0, 0, 16, 16] },
      nearProps: [['tprop_house-a', 2, 0.6], ['tprop_street-lamp', 2, 0.6, 'lamp'], ['tprop_house-b', 2, 0.6], ['tprop_well', 2, 0.6], ['tprop_street-lamp', 2, 0.6, 'lamp'], ['tprop_house-c', 2, 0.6], ['tprop_wagon', 2, 0.6]],
      amb: 'embers', fog: 'rgba(170,120,200,0.10)', music: 'music_town', dim: 0.3, accent: '#ffb347', accent2: '#ffd98a',
    },
    grave: {
      sky: ['#14051a', '#3a0b35', '#7a1650'], ambient: 'rgb(116,94,150)',
      layers: [['cem_background', 3.4, 0.03, 760], ['cem_mountains', 3, 0.14, 700], ['cem_graveyard', 3, 0.36, 730]],
      terrain: { img: 'cem_tileset', top: [16, 56, 32, 56], fill: [300, 100, 64, 28] },
      nearProps: [['cprop_tree-1', 2, 0.62], ['cprop_stone-1', 2, 0.62], ['cprop_statue', 2, 0.62, 'candle'], ['cprop_tree-3', 2, 0.62], ['cprop_stone-3', 2, 0.62], ['cprop_tree-2', 2, 0.62], ['cprop_bush-large', 2, 0.62]],
      amb: 'wisps', fog: 'rgba(120,255,170,0.07)', music: 'music_grave', dim: 0.28, accent: '#7dffb0', accent2: '#ff5fa2', moon: true,
    },
    red: {
      sky: ['#1a0610', '#5e0f2b', '#ff3a4f'], ambient: 'rgb(140,94,122)',
      layers: [['red_back', 4.5, 0.04, 720], ['red_middle', 4.5, 0.18, 720], ['red_front', 3.0, 0.3, 800, 0.5]],
      terrain: { img: 'cyber_tiles', top: [64, 16, 48, 48], fill: [0, 64, 96, 48] },
      props: [['rprop_banner-a', 4, 0.42, 1.4, '#ff3a4f'], ['rprop_banner-b', 4, 0.42, 1.4, '#ff7a2f'], ['rprop_banner-c', 4, 0.42, 1.4, '#ff3ad6'], ['rprop_banner-d', 4, 0.42, 1.4, '#ffcc40'], ['rprop_banner-e', 4, 0.42, 1.4, '#35e6ff']],
      cars: true, amb: 'ash', fog: 'rgba(255,40,70,0.10)', music: 'music_red', dim: 0.45, accent: '#ff3a4f', accent2: '#ffcc40',
    },
  };

  // Wildwood: bright nature backdrops (Ansimuz CC0). light: additive glows are swapped for solid colour on pale skies
  const NAT_GROUND = { img: 'nat_forest_tiles', top: [32, 6, 64, 50], fill: [40, 64, 48, 24] };
  Object.assign(THEMES, {
    forest: {
      light: true, sky: ['#4f63d8', '#7f93ee', '#c4d2ff'], ambient: 'rgb(236,236,244)',
      layers: [['nat_forest_back', 3, 0.04, 720], ['nat_forest_middle', 3, 0.22, 706]],
      nearProps: [['nat_tree', 2.3, 0.5], ['nat_tree', 1.9, 0.5], ['nat_tree', 2.6, 0.5]],
      terrain: NAT_GROUND, amb: 'motes', fog: 'rgba(255,255,240,0.05)', music: 'music_game', dim: 0, accent: '#ff3d6e', accent2: '#ff8a1f',
    },
    coast: {
      light: true, sky: ['#2bd1ff', '#7fe6ff', '#dff8ff'], ambient: 'rgb(240,240,246)',
      layers: [['nat_sunny_back', 3, 0.04, 724], ['nat_far', 2.4, 0.16, 706]],
      terrain: { img: 'nat_sunny_tiles', top: [16, 16, 16, 16], fill: [16, 48, 16, 16] },
      amb: 'motes', fog: 'rgba(255,255,255,0.05)', music: 'music_game', dim: 0, accent: '#ff3d6e', accent2: '#ff7a00',
    },
    sunset: {
      light: true, sky: ['#3a2a5a', '#8a5a86', '#e8a07a'], ambient: 'rgb(226,206,214)',
      layers: [['nat_mtn_bg', 4.6, 0.03, 720], ['nat_mtn_far', 4.6, 0.08, 690], ['nat_mtn_mountains', 4.6, 0.14, 706], ['nat_mtn_trees', 4.6, 0.24, 712], ['nat_mtn_fg', 4.6, 0.36, 730]],
      terrain: NAT_GROUND, amb: 'motes', fog: 'rgba(255,170,120,0.08)', music: 'music_game', dim: 0, accent: '#ff3d6e', accent2: '#ffd23a',
    },
  });

  // time of day: night keeps each world's own palette; dusk and day brighten it
  const MOODS = {
    night: {},
    dusk: { ambientMix: [255, 170, 150, 0.45], wash: 'rgba(255,150,100,0.16)', dim: 0.1, lightning: false, fog: 'rgba(255,150,110,0.12)' },
    day: { ambientMix: [255, 250, 244, 0.88], wash: 'rgba(255,236,214,0.2)', dim: 0, lightning: false, sun: true, amb: 'motes', fog: 'rgba(255,236,210,0.12)', sky: ['#7fb6e6', '#c9b6e0', '#ffd6b0'] },
  };
  function mixRgb(rgb, m) { const c = rgb.match(/\d+/g).map(Number); return `rgb(${c.map((v, i) => Math.round(v + (m[i] - v) * m[3])).join(',')})`; }

  // ---------------- helpers ----------------
  const tintCache = new Map();
  function tinted(img, color, amt) {
    const key = (img.src || img._id) + color + amt;
    if (tintCache.has(key)) return tintCache.get(key);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = amt; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    c._id = key; tintCache.set(key, c); return c;
  }
  function crop(img, r, scale) {
    const c = document.createElement('canvas'); c.width = r[2] * scale; c.height = r[3] * scale;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(img, r[0], r[1], r[2], r[3], 0, 0, c.width, c.height); return c;
  }
  let glowSprite = null;
  function glow() {
    if (glowSprite) return glowSprite;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    // the soft-disc sprite stacked at five sizes gives a long, smooth falloff for lights and glows
    for (const [sz, a] of [[270, 0.1], [200, 0.18], [140, 0.3], [84, 0.5], [40, 0.8]]) { x.globalAlpha = a; x.drawImage(IMG.fx_circle_05, 64 - sz / 2, 64 - sz / 2, sz, sz); }
    x.globalAlpha = 1; glowSprite = c; return c;
  }
  // the same sprites pre-shrunk once to the size they are drawn at, for particles drawn by the hundred
  const smallCache = new Map();
  function small(src, w, h, id) {
    if (smallCache.has(id)) return smallCache.get(id);
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    smallCache.set(id, c); return c;
  }
  // a white Particle Pack sprite recoloured (cached per colour)
  const fxCache = new Map();
  function fxTint(key, color) {
    const id = key + color; if (fxCache.has(id)) return fxCache.get(id);
    const im = IMG['fx_' + key]; const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d');
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.55; x.drawImage(im, 0, 0);
    fxCache.set(id, c); return c;
  }
  // a shaded sprite multiplied by a colour (keeps its shading)
  function fxMul(key, color) {
    const id = 'm' + key + color; if (fxCache.has(id)) return fxCache.get(id);
    const im = IMG[key]; const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d');
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
    fxCache.set(id, c); return c;
  }
  // visible streak area of the trace sprites inside their 128px canvas (x, y, w, h)
  const TRACE = { trace_01: [60, 19, 8, 66], trace_02: [59, 19, 9, 66], trace_06: [53, 27, 22, 74], trace_07: [55, 24, 18, 80] };
  const glowCache = new Map();
  function glowColor(color) {
    if (glowCache.has(color)) return glowCache.get(color);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.drawImage(glow(), 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, 128, 128);
    glowCache.set(color, c); return c;
  }
  function frameOf(img, n, i) { const fw = img.width / n; return [((Math.floor(i) % n + n) % n) * fw, 0, fw, img.height]; }

  // ---------------- shadows: visibility polygon ----------------
  function visibility(cx, cy, R, segs) {
    const pts = [], angs = [];
    const box = [[cx - R, cy - R], [cx + R, cy - R], [cx + R, cy + R], [cx - R, cy + R]];
    const all = segs.concat([[box[0], box[1]], [box[1], box[2]], [box[2], box[3]], [box[3], box[0]]]);
    for (const s of all) for (const p of s) { const a = Math.atan2(p[1] - cy, p[0] - cx); angs.push(a - 0.0002, a, a + 0.0002); }
    angs.sort((a, b) => a - b);
    for (const a of angs) {
      const dx = Math.cos(a), dy = Math.sin(a); let best = R * 1.5;
      for (const s of all) {
        const x1 = s[0][0], y1 = s[0][1], x2 = s[1][0], y2 = s[1][1];
        const ex = x2 - x1, ey = y2 - y1, den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((x1 - cx) * ey - (y1 - cy) * ex) / den, u = ((x1 - cx) * dy - (y1 - cy) * dx) / den;
        if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
      }
      pts.push(cx + dx * best, cy + dy * best);
    }
    return pts;
  }

  let META = {};

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.lc = document.createElement('canvas'); this.lx = this.lc.getContext('2d');
      this.cam = { x: W / 2, y: H / 2, z: 1 }; this.camT = { x: W / 2, y: H / 2, z: 1 };
      this.shake = 0; this.flash = 0; this.time = 0; this.kick = { x: 0, y: 0, vx: 0, vy: 0 }; this.zk = 0; this.roll = 0;
      this.fx = []; this.popups = []; this.flashes = []; this.decals = [];
      this.heroKey = 'vex';
      // phones and tablets: phone-friendly lighting from the start (see _lightingFast)
      this.fastLight = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
      this.resize();
    }
    resize() {
      // render resolution adapts to the device: starts at up to 1.5x and drops if frames run slow
      this.q = this.q || 1;
      const r = this.cv.getBoundingClientRect();
      this.cw = Math.max(1, r.width); this.ch = Math.max(1, r.height);
      // big monitors: keep the backing store near 2.4 MP so fill rate (lightmap, glows) never chokes the GPU
      const coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches; // phones and tablets run hot: 1.25x is plenty
      const dpr = Math.min(global.devicePixelRatio || 1, coarse ? 1.25 : 1.5, Math.sqrt(2.4e6 / (this.cw * this.ch))) * this.q;
      this.cv.width = Math.round(this.cw * dpr); this.cv.height = Math.round(this.ch * dpr);
      // (no CSS 'pixelated' upscaling at low resolution: it only ever switched on in the lightest tiers and is a
      // suspect in the GPU slowdown seen on a PC, so the canvas is always scaled the browser's default way)
      this.cv.style.imageRendering = '';
      this.portrait = this.ch > this.cw;
      // portrait phones: fill the width (cropping 50 world units per side) instead of letterboxing
      this.dpr = dpr; this._applyFit();
      const ls = this.lite ? 0.22 : 0.28; this.lc.width = Math.max(1, Math.round(this.cv.width * ls)); this.lc.height = Math.max(1, Math.round(this.cv.height * ls)); this.ls = ls;
      this.ctx.imageSmoothingEnabled = false;
      this._vg = null; this._scan = null; this._overlay = null;
    }

    // frame a level's content as large as the screen allows, leaving room for the HUD
    setFit(b) { this.fitB = b; this._applyFit(); }
    // nearest view centre at zoom z that keeps the view inside the level (or the level inside the view)
    clampView(cx, cy, z) {
      const b = this.fitB; if (!b) return { x: cx, y: cy };
      const k = this.base * z, vw = this.cw / k, vh = this.ch / k, hudT = (this.noHud ? 4 : this.ch < 500 ? 56 : 70) / k, padB = (this.portrait && !this.noHud ? Math.max(64, this.ch * 0.13) : 4) / k, m = 8 / k;
      const lim = (v, a, c) => Math.max(Math.min(a, c), Math.min(Math.max(a, c), v));
      return { x: lim(cx, b.x1 + m - vw / 2, b.x0 - m + vw / 2), y: lim(cy, b.y1 + padB - vh / 2, b.y0 - hudT + vh / 2) };
    }
    _applyFit() {
      const b = this.fitB;
      if (!b) { this.base = this.portrait ? this.cw / 1150 : Math.min(this.cw / W, this.ch / H); this.rest = { x: W / 2, y: H / 2 }; return; }
      const hudT = this.noHud ? 4 : this.ch < 500 ? 56 : 70, hudB = this.noHud ? 4 : this.portrait ? 64 : 12;
      const aw = Math.max(100, this.cw - 16), ah = Math.max(100, this.ch - hudT - hudB);
      const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      if (this.portrait && !this.noHud) {
        // portrait: sit the arena low on the screen (thumb side) with the skyline rising above it,
        // rather than floating mid-screen over a wall of ground fill
        const padB = Math.max(hudB, this.ch * 0.13);
        this.base = Math.min(aw / bw, (this.ch - hudT - padB) / bh);
        this.rest = { x: (b.x0 + b.x1) / 2, y: b.y1 - (this.ch / 2 - padB) / this.base };
        return;
      }
      this.base = Math.min(aw / bw, ah / bh);
      this.rest = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 - (hudT - hudB) / 2 / this.base };
    }
    setTheme(name, seed, mood) {
      const base = THEMES[name] || THEMES.neon, md = MOODS[mood] || MOODS.night;
      this.mood = mood || 'night';
      const th = this.theme = Object.assign({}, base, {
        ambient: md.ambientMix ? mixRgb(base.ambient, md.ambientMix) : base.ambient,
        dim: md.dim != null ? md.dim : base.dim, fog: md.fog || base.fog, amb: md.amb || base.amb,
        sky: md.sky || base.sky, wash: md.wash, sun: md.sun, noLightning: md.lightning === false, moon: md.sun ? false : base.moon,
      });
      this.themeName = name;
      const r = mulberry(seed || 7);
      const tr = th.terrain, ti = IMG[tr.img];
      this.pat = {
        top: this.ctx.createPattern(crop(ti, tr.top, 2), 'repeat-x'),
        fill: this.ctx.createPattern(crop(IMG[tr.fillImg || tr.img], tr.fill, 2), 'repeat'),
        topH: tr.top[3] * 2,
      };
      this.bgProps = []; this.nearProps = []; this.cars = []; this.amb = [];
      if (th.props) for (let x = -600; x < W + 600; x += 150 + r() * 260) { const p = th.props[(r() * th.props.length) | 0]; this.bgProps.push({ k: p[0], n: p[1], f: p[2], s: p[3] * (0.8 + r() * 0.5), col: p[4], x, y: 180 + r() * 300, ph: r() * 10 }); }
      if (th.nearProps) { let x = -500, i = (r() * 5) | 0; while (x < W + 500) { const p = th.nearProps[i++ % th.nearProps.length]; const im = IMG[p[0]]; this.nearProps.push({ k: p[0], s: p[1], f: p[2], x, light: p[3] }); x += im.width * p[1] + 40 + r() * 160; } }
      if (th.cars) for (let i = 0; i < 5; i++) this.cars.push({ k: pick(['car_v-red', 'car_v-yellow', 'car_v-police', 'car_v-truck']), x: r() * 2400 - 600, y: 50 + r() * 170, v: (40 + r() * 90) * (r() < 0.5 ? -1 : 1), s: 0.55 + r() * 0.5 });
      const n = { rain: 140, embers: 40, wisps: 30, ash: 70, motes: 40 }[th.amb] || 0;
      for (let i = 0; i < n; i++) this.amb.push(this._ambP(true));
      this.fx.length = 0; this.popups.length = 0; this.flashes.length = 0; this.decals.length = 0;
      this.nat = th.light ? this._natKit() : null;
      // build this world's tinted sprites now, during the level banner, instead of mid-shot
      for (const c of [th.accent, th.accent2, '#ffffff', '#e9fdff']) { glowColor(c); this._beam('trace_06', c, 0, 0, 0, 1, 1); fxTint('circle_02', c); fxTint('trace_01', c); }
      this._beam('trace_07', '#ffffff', 0, 0, 0, 1, 1);
      for (const k of ['smoke_01', 'smoke_04', 'smoke_07', 'smoke_08']) fxTint(k, '#ffffff');
    }
    _ambP(any) {
      const t = this.theme.amb;
      const p = { x: rnd(-400, W + 400), y: any ? rnd(-60, H) : -40, ph: rnd(0, 6.28) };
      if (t === 'rain') { p.vx = -120; p.vy = rnd(700, 950); p.len = rnd(10, 22); p.col = 'rgba(150,200,255,0.45)'; }
      else if (t === 'embers') { p.vx = rnd(-10, 20); p.vy = rnd(-40, -15); p.y = any ? rnd(0, H) : H + 20; p.col = pick(['#ffb347', '#ffd98a', '#ff7a2f']); p.sz = pick([2, 2, 3]); }
      else if (t === 'wisps') { p.vx = rnd(-12, 12); p.vy = rnd(-12, 6); p.y = any ? rnd(200, 700) : rnd(300, 700); p.col = pick(['#7dffb0', '#b6ff8a']); p.sz = 3; }
      else if (t === 'motes') { p.vx = rnd(4, 16); p.vy = rnd(-8, 8); p.y = any ? rnd(80, 700) : rnd(80, 700); p.x = any ? p.x : -40; p.col = pick(['#fff6d8', '#ffe8b0']); p.sz = 2; }
      else { p.vx = rnd(10, 40); p.vy = rnd(-30, -8); p.y = any ? rnd(0, H) : H + 20; p.col = pick(['#ff3a4f', '#ff7a2f', '#ffcc40']); p.sz = 2; }
      return p;
    }

    // ---------------- camera ----------------
    focus(x, y, z, snap) { this.camT.x = x; this.camT.y = y; this.camT.z = z; if (snap) { Object.assign(this.cam, this.camT); this.camV = { x: 0, y: 0, z: 0 }; } }
    // camera impulses: recoil / blast push (world px per second) and a brief zoom punch
    kickCam(vx, vy) { const k = this.kick; k.vx += vx; k.vy += vy; }
    punchZoom(a) { this.zk = Math.max(this.zk, a); }
    updateCam(dt) {
      // critically damped spring (ease in and out, no overshoot); smoothTime is set by the game per situation
      const V = this.camV = this.camV || { x: 0, y: 0, z: 0 }, st = this.camST || 0.3, om = 2 / st, xx = om * dt, ex = 1 / (1 + xx + 0.48 * xx * xx + 0.235 * xx * xx * xx);
      for (const a of ['x', 'y', 'z']) { const ch = this.cam[a] - this.camT[a], tmp = (V[a] + om * ch) * dt; V[a] = (V[a] - om * tmp) * ex; this.cam[a] = this.camT[a] + (ch + tmp) * ex; }
      // kick: a critically damped spring back to centre (no wobble)
      const kk = this.kick; kk.vx += (-150 * kk.x - 24.5 * kk.vx) * dt; kk.vy += (-150 * kk.y - 24.5 * kk.vy) * dt; kk.x += kk.vx * dt; kk.y += kk.vy * dt;
      this.zk *= Math.pow(0.0015, dt);
      const k2 = this.base * this.cam.z, vw = this.cw / k2, vh = this.ch / k2;
      if (!this.fitB) this.cam.x = Math.max(Math.min(W / 2, vw / 2 - 160), Math.min(Math.max(W / 2, W - vw / 2 + 160), this.cam.x));
      if (!this.fitB) this.cam.y = Math.min(Math.max(H / 2, H - vh / 2 + 40), Math.max(Math.min(H / 2, vh / 2 - 200), this.cam.y));
      this.shake *= Math.pow(0.02, dt); this.flash *= Math.pow(0.01, dt);
    }
    toWorld(sx, sy) { const k = this.base * this.cam.z; return { x: (sx - this.cw / 2) / k + this.cam.x, y: (sy - this.ch / 2) / k + this.cam.y }; }
    _layer(f) {
      const ctx = this.ctx;
      const z = 1 + (this.cam.z * (1 + this.zk) - 1) * f, k = this.base * z * this.dpr;
      const sx = ((this._shx || 0) + this.kick.x) * f, sy = ((this._shy || 0) + this.kick.y) * f;
      const cx = W / 2 + (this.cam.x - W / 2) * f, cy = H / 2 + (this.cam.y - H / 2) * f;
      const ox = this.cw / 2 * this.dpr, oy = this.ch / 2 * this.dpr, r = this.roll * f;
      if (Math.abs(r) > 1e-4) {
        // shake roll: rotate the whole layer about the screen centre
        const c = Math.cos(r), sn = Math.sin(r), tx = -cx * k + sx * k, ty = -cy * k + sy * k;
        ctx.setTransform(k * c, k * sn, -k * sn, k * c, ox + tx * c - ty * sn, oy + tx * sn + ty * c);
      } else ctx.setTransform(k, 0, 0, k, Math.round(ox - cx * k + sx * k), Math.round(oy - cy * k + sy * k)); // whole device pixels: sprites don't shimmer as the view glides
      return { k, cx, cy, vw: this.cw / (this.base * z), vh: this.ch / (this.base * z) };
    }
    worldTransform() { return this._layer(1); }

    // ---------------- background ----------------
    // The backdrop (sky, skyline layers, scenery) only changes when the camera moves, yet it is the biggest single
    // cost of a frame on phones that draw canvases in software. While the camera is still it is drawn once into two
    // caches (the sky, then the layers in front of it) and each frame just copies them, with the moving cars flown
    // in between and the animated signs on top, so the layering is unchanged. Camera motion, shake or lightning
    // draw it directly as before.
    drawBackground(dt) {
      // quarter-pixel tolerance: the camera spring keeps creeping by invisible amounts long after it has settled
      const key = [this.cam.x * 4, this.cam.y * 4, this.cam.z * 600, this.zk * 600, (this._shx || 0) * 4, (this._shy || 0) * 4, this.kick.x * 4, this.kick.y * 4, this.roll * 2000].map(Math.round).join() + '|' + this.cv.width + 'x' + this.cv.height + this.themeName + this.mood;
      const still = key === this._bgLast; this._bgLast = key;
      if (!still || this.lightning > 0 || global.NOBGCACHE) { this._bgDraw(dt, 'all'); return; }
      const w = this.cv.width, h = this.cv.height;
      if (this._bgKey !== key) {
        const mk = (c) => { c = c || document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
        this._bgSky = mk(this._bgSky); this._bgRest = mk(this._bgRest);
        const real = this.ctx;
        for (const [cv, part] of [[this._bgSky, 'sky'], [this._bgRest, 'rest']]) {
          const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.imageSmoothingEnabled = false;
          this.ctx = c; try { this._bgDraw(0, part); } finally { this.ctx = real; }
        }
        this._bgKey = key;
      }
      const ctx = this.ctx, th = this.theme, fade = th.dim ? 1 - th.dim * 0.8 : 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this._bgSky, 0, 0);
      if (this.cars.length) {
        this._layer(0.12); ctx.globalAlpha = fade;
        for (const c of this.cars) {
          c.x += c.v * dt; if (c.x > W + 900) c.x = -900; if (c.x < -900) c.x = W + 900;
          const ci = IMG[c.k]; if (!ci) continue;
          ctx.save(); ctx.translate(c.x, c.y); if (c.v < 0) ctx.scale(-1, 1);
          ctx.drawImage(ci, -ci.width * c.s / 2, -ci.height * c.s / 2, ci.width * c.s, ci.height * c.s); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this._bgRest, 0, 0);
      if (this.bgProps.length) {
        this._layer(this.bgProps[0].f); ctx.globalAlpha = fade;
        for (const p of this.bgProps) { const im2 = IMG[p.k]; if (!im2) continue; const fr = frameOf(im2, p.n, this.time * 6 + p.ph); ctx.drawImage(im2, fr[0], fr[1], fr[2], fr[3], p.x, p.y, fr[2] * p.s, fr[3] * p.s); }
        ctx.globalAlpha = 1;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    _bgDraw(dt, part) {
      const ctx = this.ctx, th = this.theme, all = part === 'all';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!this._skyG || this._skyK !== th.sky.join() + this.cv.height) { this._skyG = ctx.createLinearGradient(0, 0, 0, this.cv.height); this._skyG.addColorStop(0, th.sky[0]); this._skyG.addColorStop(0.6, th.sky[1]); this._skyG.addColorStop(1, th.sky[2]); this._skyK = th.sky.join() + this.cv.height; }
      if (part !== 'rest') { ctx.fillStyle = this._skyG; ctx.fillRect(0, 0, this.cv.width, this.cv.height); }
      th.layers.forEach((ly, i) => {
        const [k, s, f, bottom, a] = ly, im = IMG[k]; if (!im) return;
        if ((part === 'sky' && i > 0) || (part === 'rest' && i === 0)) return;
        // tall screens see far more sky than the art was drawn for: grow every layer from its base line so the
        // skyline fills the view instead of stopping halfway up
        const L = this._layer(f), need = bottom - (L.cy - L.vh / 2), g = Math.max(1, need / 760);
        let sc = s * g, bot = bottom;
        // the farthest layer is the sky itself: it always spans the whole view, top to bottom
        if (i === 0) { bot = Math.max(bottom, L.cy + L.vh / 2 + 10); sc = Math.max(sc, (bot - (L.cy - L.vh / 2) + 20) / im.height); }
        const w = im.width * sc, h = im.height * sc;

        ctx.globalAlpha = a || 1;
        const x0 = Math.floor((L.cx - L.vw / 2 - 40) / w) * w;
        if (all && i === 1 && this._bolt && this.lightning > 0) {
          // the lightning bolt itself, between the sky and the skyline
          const bl = this._bolt; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, this.lightning * 2);
          ctx.translate(L.cx - L.vw / 2 + (bl.x / W) * L.vw, L.cy - L.vh / 2 - 20); if (bl.flip) ctx.scale(-1, 1);
          const bh = L.vh * 0.62; ctx.drawImage(fxTint(bl.key, '#dfe8ff'), -bh * 0.3, 0, bh * 0.6, bh);
          ctx.restore(); ctx.globalAlpha = a || 1;
        }
        for (let x = x0; x < L.cx + L.vw / 2 + 40; x += w) ctx.drawImage(im, x, bot - h, w + 0.5, h);
        ctx.globalAlpha = 1;
        if (all && i === 0 && this.cars.length) {
          this._layer(0.12);
          for (const c of this.cars) {
            c.x += c.v * dt; if (c.x > W + 900) c.x = -900; if (c.x < -900) c.x = W + 900;
            const ci = IMG[c.k]; if (!ci) continue;
            ctx.save(); ctx.translate(c.x, c.y); if (c.v < 0) ctx.scale(-1, 1);
            ctx.drawImage(ci, -ci.width * c.s / 2, -ci.height * c.s / 2, ci.width * c.s, ci.height * c.s); ctx.restore();
          }
        }
        if (all && i === th.layers.length - 1 && this.bgProps.length) {
          this._layer(this.bgProps[0].f);
          for (const p of this.bgProps) {
            const im2 = IMG[p.k]; if (!im2) continue;
            const fr = frameOf(im2, p.n, this.time * 6 + p.ph);
            ctx.drawImage(im2, fr[0], fr[1], fr[2], fr[3], p.x, p.y, fr[2] * p.s, fr[3] * p.s);
          }
        }
      });
      if (part !== 'sky' && this.nearProps.length) {
        this._layer(this.nearProps[0].f);
        for (const p of this.nearProps) {
          const im = IMG[p.k]; if (!im) continue;
          ctx.drawImage(this.theme.light ? im : tinted(im, '#1a1030', 0.45), p.x, 650 - im.height * p.s, im.width * p.s, im.height * p.s);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const atop = part === 'rest'; // on the transparent layer cache, only darken / wash what is drawn
      if (th.wash && !th.dim) { ctx.globalCompositeOperation = atop ? 'source-atop' : 'screen'; ctx.fillStyle = th.wash; ctx.fillRect(0, 0, this.cv.width, this.cv.height); ctx.globalCompositeOperation = 'source-over'; }
      // atmospheric depth: push the backdrop back so the playfield pops
      if (th.dim) { if (atop) ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = `rgba(8,3,22,${th.dim})`; ctx.fillRect(0, 0, this.cv.width, this.cv.height); ctx.globalCompositeOperation = 'source-over'; }
    }

    // ---------------- world pieces ----------------
    drawGround(ent) {
      const ctx = this.ctx, b = ent.body;
      let x0 = b.bounds.min.x, y0 = b.bounds.min.y, x1 = b.bounds.max.x, y1 = b.bounds.max.y;
      if (x0 <= 1) x0 = -1600; if (x1 >= W - 1) x1 = W + 1600; if (y1 >= H - 1) y1 = H + 3200;
      const T = this.pat.topH;
      if (this._tileKit()) return; // drawn by drawTerrain as one tilemapped mass
      ctx.save();
      ctx.translate(0, y0); ctx.fillStyle = this.pat.fill; ctx.fillRect(x0, 0, x1 - x0, y1 - y0);
      ctx.fillStyle = this.pat.top; ctx.fillRect(x0, 0, x1 - x0, Math.min(T, y1 - y0));
      ctx.restore();
      // the ground's body sinks into shadow below its lit top so the arena reads first
      if (y1 - y0 > T) {
        ctx.fillStyle = 'rgba(6,2,16,0.35)'; ctx.fillRect(x0, y0 + T, x1 - x0, Math.min(60, y1 - y0 - T));
        if (y1 - y0 > T + 60) { ctx.fillStyle = 'rgba(6,2,16,0.72)'; ctx.fillRect(x0, y0 + T + 60, x1 - x0, y1 - y0 - T - 60); }
      }
    }

    // ---- Wildwood terrain: hand-drawn cliffs (Magic Cliffs, Ansimuz CC0) instead of flat tiled dirt ----
    _natKit() {
      if (this._nk) return this._nk;
      const C = IMG.nat_cliff, B = IMG.nat_bridge, S = 2, ctx = this.ctx;
      const mirror = (cv) => { const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height; const x = m.getContext('2d'); x.imageSmoothingEnabled = false; x.scale(-1, 1); x.drawImage(cv, -cv.width, 0); return m; };
      const tl = crop(C, [0, 0, 32, 40], S), lip = crop(C, [32, 0, 64, 40], S), edge = crop(C, [0, 40, 40, 80], S), face = crop(C, [44, 40, 52, 80], S);
      const cap = crop(B, [6, 3, 12, 11], S), plank = crop(B, [16, 4, 8, 9], S), leg = crop(B, [26, 13, 6, 21], S);
      // the rock edge alone (dark face pixels knocked out) at source scale: narrow columns stack these whole
      const rock = crop(C, [0, 40, 40, 80], 1), rx = rock.getContext('2d'), id = rx.getImageData(0, 0, 40, 80);
      { const fc = crop(C, [70, 70, 1, 1], 1).getContext('2d').getImageData(0, 0, 1, 1).data, d = id.data;
        for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - fc[0]) + Math.abs(d[i + 1] - fc[1]) + Math.abs(d[i + 2] - fc[2]) < 26) d[i + 3] = 0;
        rx.putImageData(id, 0, 0); }
      const tl1 = crop(C, [0, 0, 32, 40], 1);
      return (this._nk = { S, tl, tr: mirror(tl), rock, rockR: mirror(rock), tl1, tr1: mirror(tl1), lip1: crop(C, [32, 0, 64, 40], 1), edge, edgeR: mirror(edge), cap, capR: mirror(cap), leg,
        lip: ctx.createPattern(lip, 'repeat-x'), face: ctx.createPattern(face, 'repeat'), edgeP: ctx.createPattern(edge, 'repeat-y'), edgeRP: ctx.createPattern(mirror(edge), 'repeat-y'), plank: ctx.createPattern(plank, 'repeat-x') });
    }
    // a cliff block: grass lip on top, rocky edges on both sides, dark vine-covered face (any size)
    drawCliff(x0, y0, w, h, open) {
      if (w < 160 && (!open || (open.l !== false && open.r !== false))) { this._rockColumn(x0, y0, w, h); return; }
      const ctx = this.ctx, K = this._natKit(), ew = Math.min(80, w / 2), lipTop = y0 - 30;
      ctx.save(); ctx.translate(x0, y0);
      ctx.fillStyle = K.face; ctx.fillRect(0, 30, w, h - 30);
      if (!open || open.l !== false) { ctx.fillStyle = K.edgeP; ctx.save(); ctx.beginPath(); ctx.rect(0, 30, ew, h - 30); ctx.clip(); ctx.fillRect(0, 0, 80, h); ctx.restore(); }
      if (!open || open.r !== false) { ctx.fillStyle = K.edgeRP; ctx.save(); ctx.beginPath(); ctx.rect(w - ew, 30, ew, h - 30); ctx.clip(); ctx.translate(w - 80, 80); ctx.fillRect(0, -80, 80, h); ctx.restore(); } // half a tile lower than the left edge: no mirror-image look
      ctx.restore();
      // grass lip across the top, with tufted caps hanging over both ends
      ctx.save(); ctx.translate(x0, lipTop); ctx.fillStyle = K.lip; ctx.fillRect(0, 0, w, 80); ctx.restore();
      if (!open || open.l !== false) ctx.drawImage(K.tl, x0 - 14, lipTop, 64, 80);
      if (!open || open.r !== false) ctx.drawImage(K.tr, x0 + w - 50, lipTop, 64, 80);
    }
    // ---- Wildwood terrain as ONE mass: every fixed rock piece (ground, cliffs, slopes, posts) is filled with a
    // world-anchored face, then rock edges and grass are drawn only along the OUTER outline. Where pieces touch or
    // overlap there is no seam, no buried rock column and no doubled grass lip.
    _terrain(sim) {
      if (sim._terr) return sim._terr;
      const polys = [];
      for (const e of sim.ents) {
        if (e.removed || !e.body) continue;
        const isG = e.kind === 'ground', isRock = !!this.theme.light && e.kind === 'block' && e.isStatic && e.mat === 'stone' && (e.shape === 'tri' || (e.shape === 'rect' && !this._isLedge(e)));
        if (!isG && !isRock) continue;
        let v = e.body.vertices.map((p) => ({ x: p.x, y: p.y }));
        if (isG) v = v.map((p) => ({ x: p.x <= 1 ? -1600 : p.x >= W - 1 ? W + 1600 : p.x, y: p.y >= H - 1 ? H + 3200 : p.y }));
        const xs = v.map((p) => p.x), b = { x0: Math.min(...xs), x1: Math.max(...xs) };
        e._terr = true; polys.push({ v, w: b.x1 - b.x0, e });
      }
      const inPoly = (v, x, y) => { let c = false; for (let i = 0, j = v.length - 1; i < v.length; j = i++) { const a = v[i], b = v[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
      const inside = (x, y, skip) => polys.some((q) => q !== skip && inPoly(q.v, x, y));
      const inAny = (x, y) => polys.some((q) => inPoly(q.v, x, y));
      // outer-outline runs for every edge, classified as top (grass), side (rock) or underside
      for (const P of polys) {
        P.edges = [];
        const v = P.v;
        for (let i = 0; i < v.length; i++) {
          const a = v[i], b = v[(i + 1) % v.length], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 2) continue;
          let nx = dy / L, ny = -dx / L; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          if (inPoly(v, mx + nx * 2, my + ny * 2)) { nx = -nx; ny = -ny; }
          const kind = ny < -0.7 ? 'top' : ny > 0.7 ? 'under' : 'side';
          const runs = []; let st = null; const step = 6, n = Math.max(2, Math.ceil(L / step));
          for (let k = 0; k <= n; k++) {
            const t = k / n, x = a.x + dx * t, y = a.y + dy * t;
            const open = x > -1500 && x < W + 1500 && y < H + 3000 && !inside(x + nx * 3, y + ny * 3, P);
            if (open && st == null) st = t; if (!open && st != null) { runs.push([st, (k - 1) / n]); st = null; }
          }
          if (st != null) runs.push([st, 1]);
          if (runs.length) P.edges.push({ a, b, L, nx, ny, kind, runs });
        }
      }
      return (sim._terr = { polys, inAny });
    }
    drawTerrain(sim) {
      const T = this._terrain(sim); if (!T.polys.length) return;
      const C = sim._tmap || (sim._tmap = this._buildTilemap(T, this._tileKit()));
      const ctx = this.ctx; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(C.cv, C.x0, C.y0, C.cv.width * 2, C.cv.height * 2);
    }
    // tilemap kits per world: where the surface columns come from, what fills the mass, edge colours
    _tileKit() {
      const tn = this.themeName;
      if (this.theme.light) return { img: 'nat_sunny_tiles',
        col: (x, h) => { const v = [[16, 16], [48, 16], [80, 16]][(h(Math.floor(x / 16), 7) * 3) | 0]; return { sx: v[0] + (x & 15), sy: v[1], n: 16, surf: 0, grass: 6 }; },
        fill: (x, y, h) => { const r = h(Math.floor(x / 16), Math.floor(y / 16)); const t = r < 0.14 ? [[80, 112], [112, 112], [80, 112]][(r * 100 | 0) % 3] : [48, 48]; return [t[0] + (x & 15), t[1] + (y & 15)]; },
        edge: [52, 30, 48], soft: [78, 46, 68], tufts: [[16, 112], [48, 112]] };
      if (tn === 'grave') return { img: 'cem_tileset',
        // the 64 px grass-and-skull strip: grass tips rise 9 px above the surface, skull dirt runs down to its end
        col: (x) => ({ sx: 64 + (x & 63), sy: 55, n: 41, surf: 9, grass: 22 }),
        fill: (x, y, h) => { const gx = Math.floor(x / 16), gy = Math.floor(y / 16); return h(gx, gy) < 0.05 ? [16 + (x & 15), 96 + (y & 15)] : [36, 100]; },
        edge: [71, 34, 45], soft: [30, 12, 40], tufts: null };
      return null;
    }
    // the open top nearest to row y in column x (for slope estimates)
    _topAt(M, cw, ch, x, y) {
      if (x < 0 || x >= cw) return y;
      for (let d = 0; d < 24; d++) for (const yy of [y - d, y + d]) if (yy > 0 && yy < ch && M[yy * cw + x] && !M[(yy - 1) * cw + x]) return yy;
      return y + 24;
    }
    // Wildwood ground as a real tilemap (Sunny Land tiles, Ansimuz CC0), baked once per level at art resolution
    // (1 canvas px = 1 art px = 2 world px): plain dirt with scattered rock tiles inside the rock mass, grass tiles
    // laid column by column along every open top (so slopes of any angle get proper grass, never rotated art),
    // a dark tile outline down open sides and under overhangs, and tufts and pebbles along flat ground.
    _buildTilemap(T, K) {
      const X0 = -800, Y0 = -320, X1 = W + 800, Y1 = H + 640, cw = (X1 - X0) / 2, ch = (Y1 - Y0) / 2;
      const TS = IMG[K.img], tc = document.createElement('canvas'); tc.width = TS.width; tc.height = TS.height;
      const tx = tc.getContext('2d'); tx.drawImage(TS, 0, 0); const tp = tx.getImageData(0, 0, TS.width, TS.height).data, tw = TS.width;
      // 1) binary mask of the merged mass
      const mc = document.createElement('canvas'); mc.width = cw; mc.height = ch; const mx = mc.getContext('2d');
      mx.setTransform(0.5, 0, 0, 0.5, -X0 / 2, -Y0 / 2); mx.fillStyle = '#fff'; mx.beginPath();
      for (const P of T.polys) { const v = P.v; mx.moveTo(v[0].x, v[0].y); for (let i = 1; i < v.length; i++) mx.lineTo(v[i].x, v[i].y); mx.closePath(); }
      mx.fill('nonzero');
      const md = mx.getImageData(0, 0, cw, ch).data, M = new Uint8Array(cw * ch);
      for (let i = 0; i < M.length; i++) M[i] = md[i * 4 + 3] > 127 ? 1 : 0;
      const at = (x, y) => (x < 0 || y < 0 || x >= cw || y >= ch) ? (y >= ch ? 1 : 0) : M[y * cw + x];
      const out = new ImageData(cw, ch), o = out.data;
      const put = (x, y, sx, sy) => { if (x < 0 || y < 0 || x >= cw || y >= ch) return false; const si = (sy * tw + sx) * 4; if (tp[si + 3] < 8) return false; const di = (y * cw + x) * 4; o[di] = tp[si]; o[di + 1] = tp[si + 1]; o[di + 2] = tp[si + 2]; o[di + 3] = 255; return true; };
      const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
      // 2) fill (world-anchored, so it never shifts between pieces)
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { if (!M[y * cw + x]) continue; const f = K.fill(x, y, hash); put(x, y, f[0], f[1]); }
      // 3) surface: every open top pixel gets one column of the surface art, stretched a little on slopes
      const tops = [];
      for (let x = 0; x < cw; x++) for (let y = 1; y < ch; y++) {
        if (!M[y * cw + x] || M[(y - 1) * cw + x]) continue;
        tops.push([x, y]);
        const c = K.col(x, hash), sl = Math.min(1.4, Math.abs(this._topAt(M, cw, ch, x + 2, y) - this._topAt(M, cw, ch, x - 2, y)) / 4), st = 1 + sl, gz = Math.round(c.grass * st);
        // tips above the surface (only into open air), then the body down into the mass
        for (let k = 1; k <= c.surf; k++) if (!at(x, y - k)) put(x, y - k, c.sx, c.sy + c.surf - k);
        for (let k = 0; k < c.n - c.surf + gz - c.grass && y + k < ch && M[(y + k) * cw + x]; k++) put(x, y + k, c.sx, c.sy + c.surf + (k < gz ? Math.floor(k / st) : k - gz + c.grass));
      }
      // 4) outline: open sides and undersides get the world's edge colour, one art pixel, and a softer second row
      const edge = K.edge, soft = K.soft;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        if (!M[y * cw + x] || !at(x, y - 1)) continue;
        const open1 = !at(x - 1, y) || !at(x + 1, y) || !at(x, y + 1), open2 = !open1 && (!at(x - 2, y) || !at(x + 2, y) || !at(x, y + 2));
        if (!open1 && !open2) continue;
        const c = open1 ? edge : soft, di = (y * cw + x) * 4; o[di] = c[0]; o[di + 1] = c[1]; o[di + 2] = c[2];
      }
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const cx = cv.getContext('2d'); cx.putImageData(out, 0, 0);
      // 5) tufts and pebbles on flat stretches of grass (a pixel-art surface needs life on it)
      cx.imageSmoothingEnabled = false;
      if (K.tufts) for (const [x, y] of tops) {
        if ((x & 7) || hash(x, y) > 0.2) continue;
        if (!M[y * cw + x + 6] || M[(y - 1) * cw + x + 6] || !M[y * cw + x - 6] || M[(y - 1) * cw + x - 6]) continue; // flat only
        const t = K.tufts[hash(y, x) < 0.5 ? 0 : 1];
        cx.drawImage(TS, t[0], t[1], 16, 16, x - 8, y - 12, 16, 16);
      }
      return { cv, x0: X0, y0: Y0 };
    }
    // a narrow stone column / post: whole stones from both rock edges interleaved (never half-cut or mirrored
    // in step), the dark vine face between them, and a grass cap scaled to the column
    _rockColumn(x0, y0, w, h) {
      const ctx = this.ctx, K = this._natKit(), s = Math.min(2, Math.max(1, w * 0.62 / 38)), rw = 40 * s, th = 80 * s;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
      ctx.fillStyle = K.face; ctx.save(); ctx.translate(x0, y0); ctx.fillRect(0, 0, w, h); ctx.restore();
      // left edge from the top; right edge (mirrored) half a tile lower so the two sides never line up
      const ph = ((x0 * 7 + y0 * 3) % th + th) % th;
      for (let y = y0 - ph; y < y0 + h; y += th) ctx.drawImage(K.rock, x0, y, rw, th);
      for (let y = y0 - ((ph + th / 2) % th); y < y0 + h; y += th) ctx.drawImage(K.rockR, x0 + w - rw, y, rw, th);
      // depth: the column darkens toward its base and keeps a soft shadow under the cap
      const g = ctx.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, 'rgba(4,10,12,0.35)'); g.addColorStop(0.12, 'rgba(4,10,12,0)'); g.addColorStop(0.7, 'rgba(4,10,12,0)'); g.addColorStop(1, 'rgba(4,10,12,0.4)');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
      ctx.restore();
      // grass cap: the lip across the top and a tufted end on each side, all at the column's scale
      const cs = Math.min(2, Math.max(1, w / 56)), lh = 40 * cs, top = y0 - 15 * cs, cw = 32 * cs;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 + cw * 0.5, top, Math.max(0, w - cw), lh); ctx.clip();
      for (let x = x0; x < x0 + w; x += 64 * cs) ctx.drawImage(K.lip1, x, top, 64 * cs, lh);
      ctx.restore();
      const half = Math.min(cw, w / 2 + 7 * cs);
      ctx.drawImage(K.tl1, 0, 0, half / cs, 40, x0 - 7 * cs, top, half, lh);
      ctx.drawImage(K.tr1, 32 - half / cs, 0, half / cs, 40, x0 + w + 7 * cs - half, top, half, lh);
    }
    // Sunny Land wood pieces (cut once): a log (rounded end + repeating middle) and a 3x3 plank frame
    _woodKit() {
      if (this._wk) return this._wk;
      const TS = IMG.nat_sunny_tiles, mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; f(x); return c; };
      const logL = mk(8, 8, (x) => x.drawImage(TS, 144, 16, 8, 8, 0, 0, 8, 8));
      const logR = mk(8, 8, (x) => { x.scale(-1, 1); x.drawImage(TS, 144, 16, 8, 8, -8, 0, 8, 8); });
      const logM = mk(16, 8, (x) => x.drawImage(TS, 152, 16, 16, 8, 0, 0, 16, 8));
      const frame = mk(48, 48, (x) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) x.drawImage(TS, 240 + i * 32, 112 + j * 32, 16, 16, i * 16, j * 16, 16, 16); });
      return (this._wk = { logL, logR, logM, frame });
    }
    // a plank frame of any size: corners kept, edges and middle tiled (never stretched)
    _woodFrame(x, y, w, h) {
      const ctx = this.ctx, F = this._woodKit().frame, s = Math.max(1, Math.min(2, Math.floor(Math.min(w, h) / 16))), b = 16 * s;
      const bw = Math.min(b, w / 2), bh = Math.min(b, h / 2);
      const tile = (sx, sy, dx, dy, dw, dh) => { for (let yy = 0; yy < dh; yy += b) for (let xx = 0; xx < dw; xx += b) { const cw = Math.min(b, dw - xx), chh = Math.min(b, dh - yy); ctx.drawImage(F, sx, sy, 16 * cw / b, 16 * chh / b, dx + xx, dy + yy, cw, chh); } };
      tile(16, 16, x + bw, y + bh, w - 2 * bw, h - 2 * bh);
      tile(16, 0, x + bw, y, w - 2 * bw, bh); tile(16, 32 + 16 - 16 * bh / b, x + bw, y + h - bh, w - 2 * bw, bh);
      tile(0, 16, x, y + bh, bw, h - 2 * bh); tile(32 + 16 - 16 * bw / b, 16, x + w - bw, y + bh, bw, h - 2 * bh);
      ctx.drawImage(F, 0, 0, 16 * bw / b, 16 * bh / b, x, y, bw, bh); ctx.drawImage(F, 48 - 16 * bw / b, 0, 16 * bw / b, 16 * bh / b, x + w - bw, y, bw, bh);
      ctx.drawImage(F, 0, 48 - 16 * bh / b, 16 * bw / b, 16 * bh / b, x, y + h - bh, bw, bh); ctx.drawImage(F, 48 - 16 * bw / b, 48 - 16 * bh / b, 16 * bw / b, 16 * bh / b, x + w - bw, y + h - bh, bw, bh);
    }
    // a log bridge (thin ledges in the wild): rounded log ends, repeating bark, a second log under thick ledges,
    // and short plank posts under each end unless the ledge hangs on ropes
    drawBridge(x0, y0, w, h) {
      const ctx = this.ctx, K = this._woodKit(), s = 2.5, lh = 8 * s;
      if (!this._noLegs) for (const lx of [x0 + 16, x0 + w - 32]) this._woodFrame(lx, y0 + lh - 4, 16, Math.max(28, h + 10));
      const log = (y) => {
        ctx.drawImage(K.logL, x0, y, 8 * s, lh); ctx.drawImage(K.logR, x0 + w - 8 * s, y, 8 * s, lh);
        for (let x = x0 + 8 * s; x < x0 + w - 8 * s; x += 16 * s) { const cw = Math.min(16 * s, x0 + w - 8 * s - x); ctx.drawImage(K.logM, 0, 0, cw / s, 8, x, y, cw, lh); }
      };
      if (h > lh + 4) log(y0 + h - lh);
      log(y0);
    }

    // a riveted steel pillar: the cyber block's banded face tiled down its length, with a lit cap and a bright edge
    _pillar(x, y, w, h) {
      const ctx = this.ctx, im = IMG.cyber_tiles, seg = Math.max(24, w * 1.8);
      if (ctx.globalAlpha > 0.9) { ctx.globalAlpha = 0.55; ctx.drawImage(glowColor('#05010c'), x - w * 1.4, y - 20, w * 3.8, h + 40); ctx.globalAlpha = 1; }
      for (let yy = y + 10; yy < y + h; yy += seg) ctx.drawImage(im, 376, 36, 36, 64, x, yy, w, Math.min(seg, y + h - yy) + 0.5);
      ctx.drawImage(im, 362, 18, 72, 16, x - 3, y, w + 6, 12);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55;
      ctx.drawImage(im, 376, 36, 4, 64, x, y + 10, 3, h - 10); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // a steel girder for thin horizontal metal pieces
    _girder(x, y, w, h) {
      const ctx = this.ctx, im = IMG.cyber_tiles, seg = Math.max(40, h * 2.6);
      if (ctx.globalAlpha > 0.9) { ctx.globalAlpha = 0.5; ctx.drawImage(glowColor('#05010c'), x - 20, y - h * 1.2, w + 40, h * 3.4); ctx.globalAlpha = 1; }
      for (let xx = x; xx < x + w; xx += seg) ctx.drawImage(im, 480, 36, 96, 30, xx, y, Math.min(seg, x + w - xx) + 0.5, h);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(im, 480, 18, 96, 6, x, y, w, 3); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }

    _pattern(key, r, scale) {
      this._pats = this._pats || {};
      const id = key + r.join(',');
      if (!this._pats[id]) this._pats[id] = this.ctx.createPattern(crop(IMG[key], r, scale || 2), 'repeat');
      return this._pats[id];
    }
    _nine(img, src, x, y, w, h, b, scale) {
      const ctx = this.ctx, s = b, d = Math.min(s * scale, w / 2, h / 2);
      const sx = [src[0], src[0] + s, src[0] + src[2] - s, src[0] + src[2]], sy = [src[1], src[1] + s, src[1] + src[3] - s, src[1] + src[3]];
      const dx = [x, x + d, x + w - d, x + w], dy = [y, y + d, y + h - d, y + h];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const sw = sx[i + 1] - sx[i], sh = sy[j + 1] - sy[j], dw = dx[i + 1] - dx[i], dh = dy[j + 1] - dy[j];
        if (sw > 0 && sh > 0 && dw > 0.5 && dh > 0.5) ctx.drawImage(img, sx[i], sy[j], sw, sh, dx[i], dy[j], dw + 0.3, dh + 0.3);
      }
    }
    // stretch a streak sprite between two points
    _beam(key, color, x0, y0, x1, y1, w) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 0.5) return;
      // the streak, cropped to its visible area and shrunk once per colour, then stretched along the segment
      const id = 'b' + key + color; let im = smallCache.get(id);
      if (!im) { const v = TRACE[key]; im = document.createElement('canvas'); im.width = 12; im.height = 48; const x = im.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(fxTint(key, color), v[0], v[1], v[2], v[3], 0, 0, 12, 48); smallCache.set(id, im); }
      const ctx = this.ctx, a = Math.atan2(dy, dx) - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), T = ctx.getTransform();
      ctx.transform(c, s, -s, c, (x0 + x1) / 2, (y0 + y1) / 2); ctx.drawImage(im, -w / 2, -L / 2, w, L); ctx.setTransform(T);
    }
    _bevel(x, y, w, h) {
      // stone block edge: a lit lip from the stone tile itself, no drawn outline
      const ctx = this.ctx, im = IMG.stone_tile;
      ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(im, 0, 0, 16, 2, x, y, w, 4); ctx.drawImage(im, 0, 0, 2, 16, x, y, 4, h);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    drawBlock(ent) {
      if (ent._terr && this.theme.light) return;
      const ctx = this.ctx, b = ent.body, m = ent.mat, w = ent.w, h = ent.h;
      ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
      if (m === 'prism') {
        const pulse = 0.9 + 0.1 * Math.sin(this.time * 4);
        ctx.drawImage(IMG.warped_tiles, 228, 180, 40, 56, -w * 0.5 * pulse, -h * 0.7 * pulse, w * pulse, h * 1.4 * pulse);
      } else if (ent.shape === 'circle') {
        if (m === 'wood') ctx.drawImage(IMG.tprop_barrel, -w / 2, -h / 2, w, h);
        else if (m === 'tnt') ctx.drawImage(tinted(IMG.tprop_barrel, '#ff2a2a', 0.38), -w / 2, -h / 2, w, h);
        else if (m === 'stone' && this.theme.light && IMG.nat_boulder) ctx.drawImage(IMG.nat_boulder, -w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
        else {
          ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
          ctx.fillStyle = m === 'metal' ? this._pattern('cyber_tiles', [368, 48, 32, 32]) : this._stonePat(); ctx.fill();
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.drawImage(glow(), -w * 0.42, -h * 0.42, w * 0.5, h * 0.5);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
      } else if (ent.shape === 'tri') {
        ctx.translate(ent.off.x, ent.off.y); if (ent.fx) ctx.scale(-1, 1);
        ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath();
        if (m !== 'metal' && this.theme.light) {
          // a rocky slope: cliff face inside the triangle, rocky edge down the back, grass lip along the slope
          const K = this._natKit();
          ctx.save(); ctx.clip(); ctx.fillStyle = K.face; ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.fillStyle = K.edgeP; ctx.fillRect(-w / 2, -h / 2, Math.min(80, w / 2), h); ctx.restore();
          const a = Math.atan2(h, w), L = Math.hypot(w, h);
          ctx.save(); ctx.translate(-w / 2, -h / 2); ctx.rotate(a); ctx.translate(0, -30); ctx.fillStyle = K.lip; ctx.fillRect(0, 0, L, 80); ctx.restore();
          ctx.drawImage(K.tl, -w / 2 - 14, -h / 2 - 30, 64, 80);
        } else { ctx.fillStyle = m === 'metal' ? this._pattern('cyber_tiles', [368, 48, 32, 32]) : this._stonePat(); ctx.fill(); }

      } else if (this._isLedge(ent)) {
        this._ledge(ent, w, h);
      } else if (m === 'metal' && this.theme.light) {
        // iron-shod timber post / beam
        const K = this._natKit();
        if (h >= w) this._woodFrame(-w / 2, -h / 2, w, h);
        else { this._noLegs = !!ent._hang; this.drawBridge(-w / 2, -h / 2, w, h); this._noLegs = false; }
      } else if (m === 'wood' && this.theme.light && w >= h * 2.5) {
        // a hewn log: plank grain with rounded ends
        this._noLegs = true; this.drawBridge(-w / 2, -h / 2, w, h); this._noLegs = false;
      } else if (m === 'metal') {
        const im = IMG.cyber_tiles;
        if (w < 56 && h >= w * 2) this._pillar(-w / 2, -h / 2, w, h);
        else if (h < 56 && w >= h * 2) { if (this.themeName === 'town') this._ledge(ent, w, h); else this._girder(-w / 2, -h / 2, w, h); }
        else if (w >= h * 1.3) this._nine(im, [464, 16, 144, 96], -w / 2, -h / 2, w, h, 10, 2);
        else this._nine(im, [352, 16, 96, 96], -w / 2, -h / 2, w, h, 10, 2);
      } else if (m === 'stone') {
        if (this.theme.light) { this.drawCliff(-w / 2, -h / 2, w, h); ctx.restore(); return; }
        ctx.fillStyle = this._stonePat(); ctx.fillRect(-w / 2, -h / 2, w, h);
        this._bevel(-w / 2, -h / 2, w, h);
      } else if (m === 'wood') {
        const im = IMG.tprop_crate;
        if (Math.abs(w - h) < Math.min(w, h) * 0.4) ctx.drawImage(im, -w / 2, -h / 2, w, h);
        else this._nine(im, [0, 0, im.width, im.height], -w / 2, -h / 2, w, h, 3, 2);
      } else if (m === 'glass') {
        // glass: tinted pane with bright frame and a diagonal shine
        ctx.globalAlpha = 0.85; this._nine(IMG.warped_tiles, [226, 18, 44, 60], -w / 2, -h / 2, w, h, 5, 2);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
        ctx.drawImage(fxTint('window_03', '#9ffff0'), -w / 2 - w * 0.25, -h / 2 - h * 0.25, w * 1.5, h * 1.5);
        ctx.globalAlpha = 0.6; this._beam('trace_06', '#e8fffb', -w * 0.25, -h * 0.45, -w * 0.05, h * 0.45, Math.min(w, h) * 0.35);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      } else if (m === 'tnt') {
        ctx.drawImage(tinted(IMG.tprop_barrel, '#ff2a2a', 0.38), -w / 2, -h / 2, w, h);
        const ws = Math.min(w, h) * 0.5; ctx.drawImage(fxMul('ui_ic_warning', '#ffd23a'), -ws / 2, -ws / 2, ws, ws);
      }
      ctx.restore();
    }

    // stone: city brick at night, the scene's own earth and rock in the wild
    _stonePat() { return this.theme.light ? this.pat.fill : this._pattern('stone_tile', [0, 0, 16, 16]); }
    _isLedge(e) { return e.isStatic && e.kind === 'block' && (e.mat === 'stone' || e.mat === 'metal') && e.shape === 'rect' && e.h <= 44 && e.w >= e.h * 2.4 && Math.abs(e.body.angle) < 0.01; }
    _ledge(ent, w, h) {
      const ctx = this.ctx, tn = this.themeName, x0 = -w / 2, y0 = -h / 2;
      if (this.theme.light) {
        this._noLegs = !!ent._hang; this.drawBridge(x0, y0, w, h); this._noLegs = false;
      } else if (tn === 'town') {
        // wooden balcony: plank deck on carved brackets
        const deck = this._pattern('ttile_top-wood', [0, 0, 16, 16], 2), dh = Math.max(h, 26);
        // shadow under the balcony, the plank deck, then warm lamp-light on the grain and a bright top edge
        ctx.globalAlpha = 0.5; ctx.drawImage(glowColor('#05010c'), x0 - 16, y0 + dh - 14, w + 32, 40); ctx.globalAlpha = 1;
        ctx.save(); ctx.translate(x0, y0); ctx.fillStyle = deck; ctx.fillRect(0, 0, w, dh);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.28; ctx.fillRect(0, 0, w, dh);
        ctx.globalAlpha = 0.7; ctx.drawImage(fxTint('trace_07', '#ffcf8a'), 0, 0, 128, 128, -10, -10, w + 20, 22);
        ctx.restore(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x0, y0 + dh - 4, w, 4);
        const br = IMG['ttile_wood-legs'];
        for (const bx of [x0 + 10, x0 + w - 42]) ctx.drawImage(br, 0, 0, br.width, br.height, bx, y0 + Math.max(h, 26) - 2, 32, 24);

      } else if (tn === 'grave') {
        // mossy tomb slab with grass lip and hanging roots
        ctx.fillStyle = this._pattern('stone_tile', [0, 0, 16, 16], 2); ctx.fillRect(x0, y0, w, h + 6);
        const top = this._pattern('cem_tileset', [16, 56, 32, 20], 2);
        ctx.save(); ctx.translate(x0, y0 - 18); ctx.fillStyle = top; ctx.fillRect(0, 0, w, 34); ctx.restore();
        const bush = IMG['cprop_bush-small'];
        if (bush) for (let i = 14; i < w - 30; i += 70) { const bs = 1.4 + ((i * 7) % 5) * 0.1; ctx.drawImage(bush, x0 + i, y0 - bush.height * bs + 6, bush.width * bs, bush.height * bs); }
      } else {
        // hover platform: cyber slab with thrusters underneath
        const im = IMG.cyber_tiles, S = 1.25, sh = 32 * S, cap = 12;
        ctx.drawImage(im, 176, 80, cap, 32, x0, y0, cap * S, sh);
        ctx.drawImage(im, 272 - cap, 80, cap, 32, x0 + w - cap * S, y0, cap * S, sh);
        for (let x = x0 + cap * S; x < x0 + w - cap * S; x += 64 * S) { const ww = Math.min(64 * S, x0 + w - cap * S - x); ctx.drawImage(im, 192, 80, ww / S, 32, x, y0, ww, sh); }
        const t = this.time;
        const fl = fxTint('flame_05', tn === 'red' ? '#ff5a6a' : '#5af0ff');
        ctx.globalCompositeOperation = 'lighter';
        for (const tx of [x0 + 24, x0 + w - 24]) { const f = 1 + 0.25 * Math.sin(t * 30 + tx); ctx.globalAlpha = 0.85; ctx.save(); ctx.translate(tx, y0 + sh + 2); ctx.scale(1, -f); ctx.drawImage(fl, -14, -30, 28, 34); ctx.restore(); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
    }
    // free-floating overhead slabs hang from cables (steel) or ropes (wild) running up out of view,
    // so nothing in the arena looks pasted in mid-air
    _hangs(sim) {
      if (sim._hangs) return sim._hangs;
      const out = [], st = sim.ents.filter((e) => !e.removed && e.body && e.body.isStatic && e.shape !== 'circle');
      for (const e of st) {
        if (e.kind !== 'block' || e.w < e.h * 2.2 || Math.abs(e.body.angle) > 0.05) continue;
        const B = e.body.bounds; if (B.min.y > 330 || B.min.y < -20) continue;
        const held = (px) => st.some((o) => o !== e && o.body.bounds.min.x <= px && o.body.bounds.max.x >= px && o.body.bounds.min.y >= B.max.y - 4 && o.body.bounds.min.y < B.max.y + 140);
        // a slab whose end sits against a solid wall is bracketed to it, not hung
        const cy = (B.min.y + B.max.y) / 2, wall = (px) => st.some((o) => o !== e && o.body.bounds.min.x <= px && o.body.bounds.max.x >= px && o.body.bounds.min.y <= cy && o.body.bounds.max.y >= cy);
        if (wall(B.min.x - 4) || wall(B.max.x + 4)) continue;
        const xa = B.min.x + (B.max.x - B.min.x) * 0.14, xb = B.max.x - (B.max.x - B.min.x) * 0.14;
        if (!held(xa) && !held(xb)) { out.push({ e, xs: [xa, xb], y: B.min.y }); e._hang = true; }
      }
      return (sim._hangs = out);
    }
    // Static scenery never moves, yet it was rebuilt tile by tile every frame (50-100 image draws). It is baked
    // once per level into one image, together with the hanging cables, and drawn with a single call.
    _isBaked(e) { return !global.NOSTATIC && !!(e._baked && this.sim && this.sim._static); }
    drawStaticLayer(sim) {
      if (global.NOSTATIC) { this.drawHangers(sim); return; }
      if (!sim._static || sim._static.key !== this._staticKey()) this._bakeStatic(sim);
      const S = sim._static; if (!S.cv) return;
      this.ctx.drawImage(S.cv, S.x0, S.y0, S.cv.width / S.s, S.cv.height / S.s);
    }
    _staticKey() { return this.themeName + this.mood + Math.min(2, Math.max(1, Math.round(this.base * this.dpr * 2) / 2)); }
    _bakeStatic(sim) {
      const list = sim.ents.filter((e) => e.kind === 'block' && !e.removed && e.isStatic && !['glass', 'prism', 'tnt'].includes(e.mat) && !(e._terr && this._tileKit()));
      for (const e of sim.ents) e._baked = false;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const e of list) { const b = e.body.bounds; x0 = Math.min(x0, b.min.x - 40); y0 = Math.min(y0, b.min.y - 40); x1 = Math.max(x1, b.max.x + 40); y1 = Math.max(y1, b.max.y + 40); }
      const hangs = this._hangs(sim); if (hangs.length) y0 = Math.min(y0, -320);
      for (const hg of hangs) for (const x of hg.xs) { x0 = Math.min(x0, x - 20); x1 = Math.max(x1, x + 20); }
      x0 = Math.max(-900, Math.floor(x0)); x1 = Math.min(W + 900, Math.ceil(x1)); y0 = Math.max(-320, Math.floor(y0)); y1 = Math.min(H + 400, Math.ceil(y1));
      const s = Math.min(2, Math.max(1, Math.round(this.base * this.dpr * 2) / 2));
      sim._static = { key: this._staticKey(), cv: null, x0, y0, s };
      if (!list.length && !hangs.length) return;
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil((x1 - x0) * s)); cv.height = Math.max(1, Math.ceil((y1 - y0) * s));
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
      const real = this.ctx; this.ctx = c;
      try { this.drawHangers(sim); for (const e of list) { c.save(); this.drawBlock(e); c.restore(); c.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); e._baked = true; } }
      finally { this.ctx = real; }
      sim._static.cv = cv;
    }
    drawHangers(sim) {
      const ctx = this.ctx, wild = !!this.theme.light, top = -900;
      for (const hg of this._hangs(sim)) for (const x of hg.xs) {
        if (wild) {
          if (!this._ropePat) this._ropePat = ctx.createPattern(IMG.fx_rope, 'repeat-y');
          ctx.save(); ctx.translate(x, top); ctx.fillStyle = this._ropePat; ctx.fillRect(-3, 0, 6, hg.y - top + 4); ctx.restore();
        } else {
          // steel cable: dark core with a lit edge, and a clamp where it grips the slab
          ctx.fillStyle = '#1a1530'; ctx.fillRect(x - 3, top, 7, hg.y - top);
          ctx.fillStyle = 'rgba(170,190,255,0.8)'; ctx.fillRect(x - 2, top, 2, hg.y - top);
          ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 2, top, 2, hg.y - top);
          ctx.drawImage(IMG.cyber_tiles, 368, 48, 32, 32, x - 9, hg.y - 12, 18, 14);
        }
      }
    }
    drawRope(r) {
      const ctx = this.ctx, c = r.c, ax = c.pointA.x, ay = c.pointA.y, bx = c.bodyB.position.x + c.pointB.x, by = c.bodyB.position.y + c.pointB.y;
      const len = Math.hypot(bx - ax, by - ay), rp = IMG.fx_rope;
      if (!this._ropePat) this._ropePat = ctx.createPattern(rp, 'repeat-y');
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(by - ay, bx - ax) - Math.PI / 2);
      ctx.fillStyle = this._ropePat; ctx.fillRect(-3, 0, 6, len); ctx.restore();
      const ci = IMG.cyber_tiles; ctx.drawImage(ci, 368, 48, 32, 32, ax - 10, ay - 12, 20, 14);
    }

    drawPortal(p) {
      const ctx = this.ctx, t = this.time;
      const cols = p.color ? ['#ff8a2f', '#ffd23a', '#ff3a4f'] : ['#35e6ff', '#9a7bff', '#d7f9ff'];
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
      ctx.scale(0.32, 1); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5; ctx.drawImage(glowColor(cols[0]), -80, -80, 160, 160);
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.rotate(t * (p.color ? -2.4 : 2.4) * (1 + i * 0.4) + i); ctx.globalAlpha = 0.9 - i * 0.2;
        ctx.drawImage(fxTint(['twirl_01', 'twirl_02', 'twirl_03'][i], cols[i]), -60, -60, 120, 120); ctx.restore();
      }
      ctx.globalAlpha = 0.9; ctx.drawImage(fxTint('circle_03', cols[2]), -62, -62, 124, 124);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.restore();
    }

    _rim(im, fr, x, y, w, h, color, a) {
      const ctx = this.ctx, sil = tinted(im, color, 1), o = 2;
      ctx.globalAlpha = a;
      for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o]]) ctx.drawImage(sil, fr[0], fr[1], fr[2], fr[3], x + dx, y + dy, w, h);
      ctx.globalAlpha = 1;
    }
    _enemyBake(im, fr, w, h, rimCol, rimA, hi) {
      const key = (im._id || im.src) + '|' + fr.join(',') + '|' + Math.round(w) + 'x' + Math.round(h) + rimCol + rimA + hi;
      const C = (this._eb = this._eb || new Map()); let c = C.get(key); if (c) return c;
      if (C.size > 400) C.clear();
      const S = 2, cw = Math.ceil((w + 8) * S), ch = Math.ceil((h + 8) * S);
      c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.scale(S, S);
      const sil = tinted(im, '#05010c', 1), rim = tinted(im, rimCol, 1);
      x.globalAlpha = 0.85; for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) x.drawImage(sil, fr[0], fr[1], fr[2], fr[3], 4 + dx, 4 + dy, w, h);
      x.globalAlpha = rimA; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) x.drawImage(rim, fr[0], fr[1], fr[2], fr[3], 4 + dx, 4 + dy, w, h);
      x.globalAlpha = 1; x.drawImage(im, fr[0], fr[1], fr[2], fr[3], 4, 4, w, h);
      if (hi) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.22; x.drawImage(tinted(im, '#fff4e8', 1), fr[0], fr[1], fr[2], fr[3], 4, 4, w, h); }
      C.set(key, c); return c;
    }
    _civKind(e) { return ['woman', 'oldman', 'bearded', 'hat-man'][e.id % 4]; }
    drawEnemy(e, sim, mood) {
      const ctx = this.ctx, b = e.body, tt = this.time + e.seed;
      let im, fr, S, flip = e.face < 0;
      if (e.t === 'z' || e.t === 'b') {
        const big = e.t === 'b';
        const rising = this.introT != null && this.introT > 0.15 && e.alive;
        if (rising) { im = IMG[big ? 'risec' : 'rise']; fr = frameOf(im, 6, Math.min(5, Math.max(0, (1.1 - this.introT) / 0.8) * 6)); }
        else { im = IMG[big ? 'skelc' : 'skel']; const sp = mood === 'lost' ? 14 : 3; fr = frameOf(im, 8, e.alive ? (tt * sp) : 3); }
        // the skeleton's visible pixels (rows 15-52 of the 52px frame) are scaled to exactly the physics body,
        // so a bullet aimed at the skull hits the skull
        S = e.h / 37; flip = !flip; // skeleton art faces left
        if (big) im = tinted(im, (e.hitAt && sim.t - e.hitAt < 6) ? '#ffffff' : '#ff1e3c', (e.hitAt && sim.t - e.hitAt < 6) ? 0.8 : 0.18);
      } else if (e.t === 'r') {
        im = IMG.egg_idle; fr = frameOf(im, 2, tt * 2.5); S = 1.45;
      } else {
        const k = this._civKind(e); im = IMG['civ_' + k]; const n = { woman: 7, oldman: 8, bearded: 5, 'hat-man': 4 }[k];
        fr = frameOf(im, n, tt * (mood === 'won' ? 16 : 7)); S = 2;
      }
      // no screen-size boost for enemies: what you see must be exactly what the bullet can hit
      const w = fr[2] * S, h = fr[3] * S;
      e._spr = { im, fr, S, flip, x: b.position.x, y: b.position.y, top: e.h / 2 - h + 2, w, h };
      ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
      if (!e.alive) ctx.globalAlpha = Math.max(0, Math.min(1, 1 - (sim.t - e.deadAt - 50) / 60));
      if (flip) ctx.scale(-1, 1);
      if (e.alive) {
        ctx.globalAlpha = 0.6; const hr = Math.max(w, h) * 0.75; ctx.drawImage(glowColor('#05010c'), -hr, e.h / 2 - h * 0.55 - hr, hr * 2, hr * 2); ctx.globalAlpha = 1;
        // dark outline + coloured rim + sprite + highlight, baked once per animation frame (was 11 draws a frame)
        const B = this._enemyBake(im, fr, w, h, e.t === 'c' ? '#ffe08a' : e.t === 'r' ? '#ff6060' : e.t === 'b' ? '#ff6a5a' : '#cfe9ff', e.t === 'z' ? 0.55 : 1, e.t !== 'r');
        ctx.drawImage(B, -w / 2 - 4, e.h / 2 - h + 2 - 4, w + 8, h + 8);
      } else ctx.drawImage(im, fr[0], fr[1], fr[2], fr[3], -w / 2, e.h / 2 - h + 2, w, h);
      if (false) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22; ctx.drawImage(tinted(im, '#fff4e8', 1), fr[0], fr[1], fr[2], fr[3], -w / 2, e.h / 2 - h + 2, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore(); ctx.globalAlpha = 1;
      if (e.t === 'b' && e.alive) {
        const bx = b.position.x, by = b.position.y - e.h / 2 - 26;
        for (let k = 0; k < e.maxHp; k++) { const x = bx - e.maxHp * 15 + k * 30; ctx.drawImage(IMG[k < e.hp ? 'ui_pip_red' : 'ui_pip_grey'], x, by - 2, 28, 14); }
      }
    }

    drawHero(sim, aiming, mood) {
      const ctx = this.ctx, h = sim.hero, key = this.heroKey || 'vex', M = META[key];
      if (!M) return;
      // drawn so the shoulder sits exactly at the physics pivot (82 above the feet): the gun then lies on the aim line
      const S = this._heroScale(), face = h.face;
      ctx.save(); ctx.translate(Math.round(h.x), Math.round(h.y)); ctx.scale(face, 1);
      if (mood === 'won' || mood === 'lost') {
        const won = mood === 'won', im = won ? IMG[key + '_jump'] : IMG[key + '_hurt'];
        const n = won ? (key === 'vex' ? 4 : 7) : 1, fr = frameOf(im, n, won ? this.time * 8 : 0);
        const hop = won ? Math.abs(Math.sin(this.time * 6)) * 18 : 0;
        ctx.drawImage(im, fr[0], 0, fr[2], fr[3], -M.shoulder[0] * S, -fr[3] * S - hop, fr[2] * S, fr[3] * S);
        ctx.restore(); return;
      }
      const body = IMG[key + '_body'], arm = IMG[key + '_arm'];
      const bob = Math.round(Math.sin(this.time * 2.2)) * 2;
      this._rim(body, [0, 0, body.width, body.height], -M.shoulder[0] * S, -body.height * S + 2 + bob * 0.5, body.width * S, body.height * S, '#35e6ff', 0.6);
      ctx.drawImage(body, -M.shoulder[0] * S, -body.height * S + 2 + bob * 0.5, body.width * S, body.height * S);
      const la = face > 0 ? h.aim : Math.PI - h.aim;
      ctx.translate(0, -(body.height - M.shoulder[1]) * S); ctx.rotate(la);
      ctx.drawImage(arm, -M.armPivot[0] * S, -M.armPivot[1] * S, arm.width * S, arm.height * S);
      ctx.restore();
    }

    _heroScale() { const M = META[this.heroKey || 'vex'], b = IMG[(this.heroKey || 'vex') + '_body']; return M && b ? 82 / (b.height - M.shoulder[1]) : 2; }
    // distance from the shoulder pivot to the drawn gun tip (barrel end column minus pivot column, in sprite px)
    _tipDist() { return ({ vex: 18, kade: 28 }[this.heroKey || 'vex'] || 22) * this._heroScale(); }
    // rewarded hint: the verified winning shot as a golden ghost path with beads flowing along it
    drawHint(sim, h) {
      const ctx = this.ctx, bead = glowColor('#ffd23a'), core = glowColor('#fff4c8'), t = this.time;
      ctx.globalCompositeOperation = 'lighter';
      for (const path of h.paths) {
        // the first few legs in full, later ricochets fade out so the hint reads as one clear shot
        for (let i = 1, seg = 0; i < path.length && seg < 6; i++) {
          const a = path[i - 1], b = path[i]; if (b.jump) continue;
          const len = Math.hypot(b.x - a.x, b.y - a.y); if (len < 1) continue;
          const fade = seg < 4 ? 1 : seg === 4 ? 0.45 : 0.18; seg++;
          ctx.globalAlpha = 0.28 * fade; this._beam('trace_06', '#ffd23a', a.x, a.y, b.x, b.y, 10);
          const step = 34, off = (t * 120) % step;
          for (let d = off; d < len; d += step) { const k = d / len, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; ctx.globalAlpha = 0.85 * fade; ctx.drawImage(bead, x - 7, y - 7, 14, 14); ctx.drawImage(core, x - 3, y - 3, 6, 6); }
        }
      }
      // where to aim: a pulsing gold ring a little way along the first segment
      const m = sim.muzzle(h.angle), r = 15 + Math.sin(t * 6) * 3, px = m.x + Math.cos(h.angle) * 150, py = m.y + Math.sin(h.angle) * 150;
      ctx.globalAlpha = 0.9; ctx.drawImage(fxTint('circle_02', '#ffd23a'), px - r * 1.4, py - r * 1.4, r * 2.8, r * 2.8);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    drawAim(sim, angle) {
      const ctx = this.ctx, pv = sim.preview(angle, 1600);
      // start the beam at the drawn barrel: same line as the bullet's path, only the start point moves
      { const t = this._tipDist() - 44; pv.x0 += Math.cos(angle) * t; pv.y0 += Math.sin(angle) * t; }
      const dx = pv.x1 - pv.x0, dy = pv.y1 - pv.y0, len = Math.hypot(dx, dy);
      const col = this.skin ? this.skin.laser : this.theme.accent2;
      this._aim = { x0: pv.x0, y0: pv.y0, x1: pv.x1, y1: pv.y1 };
      const lit = !this.theme.light; ctx.globalCompositeOperation = lit ? 'lighter' : 'source-over';
      ctx.globalAlpha = lit ? 0.45 : 0.55; this._beam('trace_06', col, pv.x0, pv.y0, pv.x1, pv.y1, lit ? 16 : 10);
      ctx.globalAlpha = 0.9; this._beam('trace_07', lit ? '#ffffff' : '#fff6e0', pv.x0, pv.y0, pv.x1, pv.y1, 4);
      const step = 26, off = (this.time * 160) % step, bead = glowColor('#ffffff');
      ctx.globalCompositeOperation = 'lighter';
      for (let d = off; d < len; d += step) { const k = d / len; ctx.globalAlpha = 0.9 * (1 - k * 0.7); ctx.drawImage(bead, pv.x0 + dx * k - 5, pv.y0 + dy * k - 5, 10, 10); }
      if (pv.bounce) {
        // first ricochet: a thinner dotted continuation that fades out, so bank shots can be lined up
        const b = pv.bounce, bx = b.x1 - b.x0, by = b.y1 - b.y0, bl = Math.hypot(bx, by);
        ctx.globalCompositeOperation = lit ? 'lighter' : 'source-over'; ctx.globalAlpha = lit ? 0.22 : 0.3; this._beam('trace_06', col, b.x0, b.y0, b.x1, b.y1, lit ? 9 : 6);
        ctx.globalCompositeOperation = 'lighter';
        for (let d = off; d < bl; d += step) { const k = d / bl; ctx.globalAlpha = 0.75 * (1 - k); ctx.drawImage(bead, b.x0 + bx * k - 4, b.y0 + by * k - 4, 8, 8); }
        ctx.globalAlpha = 0.9; ctx.drawImage(bead, b.x0 - 8, b.y0 - 8, 16, 16);
      }
      ctx.globalCompositeOperation = 'source-over';
      if (pv.hit && pv.hit.kind === 'body') {
        const ent = pv.hit.ent, ux = dx / len, uy = dy / len, n = pv.hit;
        if (ent.kind !== 'enemy' && ent.mat !== 'glass' && ent.mat !== 'tnt' && ent.mat !== 'prism') {
          const dd = ux * n.nx + uy * n.ny, rx = ux - 2 * dd * n.nx, ry = uy - 2 * dd * n.ny;
          const bd = glowColor(this.theme.accent); ctx.globalCompositeOperation = 'lighter';
          for (let d = 10; d < 100; d += 14) { ctx.globalAlpha = 0.9 * (1 - d / 100); ctx.drawImage(bd, pv.x1 + rx * d - 5, pv.y1 + ry * d - 5, 10, 10); }
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.globalAlpha = 1; const r = 15 + Math.sin(this.time * 8) * 2, xh = IMG[ent.kind === 'enemy' ? 'ui_crosshair_red' : 'ui_crosshair'];
        ctx.save(); ctx.translate(pv.x1, pv.y1); ctx.rotate(this.time * 1.5); ctx.drawImage(xh, -r, -r, r * 2, r * 2); ctx.restore();
      }
      ctx.globalAlpha = 1;
      this._aimLight = { x: pv.x1, y: pv.y1 };
    }

    // ---------------- gun styles: what each gun's round looks like, trails behind it and does on impact ----------------
    _gunHead(bl) {
      const ctx = this.ctx, sk = this.skin, st = sk.id, t = this.time, a = Math.atan2(bl.dy, bl.dx);
      ctx.save(); ctx.translate(bl.x, bl.y); ctx.globalCompositeOperation = 'lighter';
      const glow = (col, r, al) => { ctx.globalAlpha = al; ctx.drawImage(glowColor(col), -r, -r, r * 2, r * 2); };
      if (st === 'gold') {
        glow(sk.t1, 26, 0.8); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        const c = IMG.ui_coin, w = 20 * Math.max(0.18, Math.abs(Math.cos(t * 18))); ctx.drawImage(c, -w / 2, -10, w, 20);
      } else if (st === 'plasma') {
        glow(sk.t1, 34, 0.9); glow(sk.t2, 18, 1); glow('#ffffff', 7, 1);
        ctx.rotate(t * 9); ctx.globalAlpha = 0.9; ctx.drawImage(fxTint('circle_03', sk.t2), -20, -20, 40, 40);
      } else if (st === 'inferno') {
        glow('#ff6a10', 30, 0.9); glow('#ffd27a', 12, 1);
        ctx.rotate(a + Math.PI / 2); ctx.globalAlpha = 0.95; ctx.drawImage(fxTint('flame_05', '#ff8a2f'), -16, -6, 32, 40);
      } else if (st === 'toxic') {
        glow(sk.t1, 26, 0.85); glow(sk.t2, 12, 1);
        const wob = 1 + Math.sin(t * 30) * 0.18; ctx.scale(wob, 2 - wob); glow('#f2ffe0', 5, 1);
      } else if (st === 'phantom') {
        glow(sk.t1, 30, 0.6); glow('#ffffff', 9, 0.9);
        ctx.rotate(-t * 7); ctx.globalAlpha = 0.8; ctx.drawImage(fxTint('twirl_02', sk.laser), -22, -22, 44, 44);
      }
      ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // particles left behind a flying round, by distance travelled
    _gunTrail(sim, dt) {
      const sk = this.skin; if (!sk || !sk.id || !sim) return;
      for (const bl of sim.bullets) {
        const d = Math.hypot(bl.x - (bl._ex || bl.x), bl.y - (bl._ey || bl.y)); bl._ex = bl.x; bl._ey = bl.y;
        bl._acc = (bl._acc || 0) + d; const step = sk.id === 'phantom' ? 26 : 18;
        while (bl._acc > step) {
          bl._acc -= step;
          const x = bl.x - bl.dx * bl._acc, y = bl.y - bl.dy * bl._acc;
          if (sk.id === 'gold') { if (Math.random() < 0.5) this.glint(x + rnd(-6, 6), y + rnd(-6, 6), rnd(14, 26), pick(['#ffe680', '#ffffff']), 0.35); }
          else if (sk.id === 'plasma') { if (Math.random() < 0.6) this.spawn({ kind: 'arc', x, y, life: 0.12, rot: rnd(0, 6.28), sz: rnd(26, 44), col: pick([sk.t2, '#ffffff', sk.t1]) }); }
          else if (sk.id === 'inferno') { this.spawn({ kind: 'flame', x: x + rnd(-4, 4), y, vx: rnd(-20, 20), vy: rnd(-90, -40), life: rnd(0.35, 0.6), sz: rnd(18, 30), col: pick(['#ff8a2f', '#ffb347', '#ff4a1a']) }); if (Math.random() < 0.4) this.embers(x, y, 1, ['#ffd23a', '#ff8a2f'], 120, 0.8); }
          else if (sk.id === 'toxic') { if (Math.random() < 0.55) this.spawn({ kind: 'drip', x, y, vx: rnd(-30, 30), vy: rnd(-40, 20), g: 900, life: rnd(0.6, 1.0), sz: rnd(4, 7), col: pick([sk.t1, sk.t2]) }); }
          else if (sk.id === 'phantom') this.spawn({ kind: 'ghost', x, y, life: 0.45, sz: 26, col: sk.t1 });
        }
      }
    }
    // the gun's own muzzle, impact and kill flourishes (on top of the shared effects)
    _gunBurst(ev) {
      const sk = this.skin; if (!sk || !sk.id) return;
      const st = sk.id, x = ev.x, y = ev.y;
      const coins = (n, up) => { for (let i = 0; i < n; i++) this.spawn({ kind: 'coin', x, y: y - 10, vx: rnd(-260, 260), vy: rnd(-up, -up * 0.4), g: 1400, life: rnd(1.6, 2.4), sz: rnd(12, 18), rot: rnd(0, 6), ph: rnd(0, 6) }); };
      const arcs = (n, r) => { for (let i = 0; i < n; i++) this.spawn({ kind: 'arc', x: x + rnd(-r, r), y: y + rnd(-r, r), life: rnd(0.1, 0.22), rot: rnd(0, 6.28), sz: rnd(30, 70), col: pick([sk.t2, '#ffffff', sk.t1]), delay: rnd(0, 0.15) }); };
      const flames = (n, s) => { for (let i = 0; i < n; i++) this.spawn({ kind: 'flame', x: x + rnd(-s, s) * 0.4, y: y + rnd(-s, s) * 0.3, vx: rnd(-80, 80), vy: rnd(-200, -60), life: rnd(0.4, 0.8), sz: rnd(s * 0.5, s), col: pick(['#ff8a2f', '#ffb347', '#ff4a1a', '#ffd23a']) }); };
      const drips = (n, v) => { for (let i = 0; i < n; i++) this.spawn({ kind: 'drip', x, y, vx: rnd(-v, v), vy: rnd(-v * 1.3, -v * 0.2), g: 1100, life: rnd(0.7, 1.2), sz: rnd(4, 9), col: pick([sk.t1, sk.t2, '#a8ff60']) }); };
      const souls = (n) => { for (let i = 0; i < n; i++) this.spawn({ kind: 'wisp', x: x + rnd(-14, 14), y: y - 10, vx: rnd(-30, 30), vy: rnd(-110, -60), life: rnd(1.2, 1.8), col: pick([sk.t1, sk.laser, '#ffffff']) }); };
      if (ev.type === 'shot') {
        if (st === 'gold') { this.glint(x, y, 70, '#fff3b0', 0.3); coins(2, 300); }
        else if (st === 'plasma') { this.ring(x, y, 70, sk.t2, 0.25, 5); arcs(3, 10); this.light(x, y, 420, sk.t2, 1.6, 0.2); }
        else if (st === 'inferno') { flames(6, 34); this.light(x, y, 480, '#ff7a20', 1.8, 0.25); }
        else if (st === 'toxic') { drips(6, 160); this.smoke(x, y, 2, '#5aff7a', 26, 0.8); }
        else if (st === 'phantom') { souls(2); this.ring(x, y, 60, sk.laser, 0.3, 3); }
      } else if (ev.type === 'bounce') {
        if (st === 'gold') { coins(3, 360); this.glint(x, y, 60, '#ffe680', 0.3); }
        else if (st === 'plasma') { this.ring(x, y, 90, sk.t2, 0.3, 6); arcs(4, 16); this.light(x, y, 300, sk.t2, 1.5, 0.22); }
        else if (st === 'inferno') { flames(7, 30); this.embers(x, y, 6, ['#ffd23a', '#ff8a2f'], 260, 1); this.decals.push({ x, y: y - 20, r: 26 }); if (this.decals.length > 24) this.decals.shift(); }
        else if (st === 'toxic') { drips(9, 220); this.smoke(x, y, 3, '#3adf6a', 28, 1); }
        else if (st === 'phantom') { souls(2); this.spawn({ kind: 'ghost', x, y, life: 0.6, sz: 60, col: sk.laser }); }
      } else if (ev.type === 'kill') {
        if (st === 'gold') { coins(10, 520); this.glint(x, y - 30, 120, '#fff3b0', 0.35); }
        else if (st === 'plasma') { arcs(9, 34); this.ring(x, y - 20, 140, sk.t2, 0.4, 7); this.light(x, y, 520, sk.t2, 2, 0.35); }
        else if (st === 'inferno') { flames(14, 44); this.embers(x, y - 20, 16, ['#ffd23a', '#ff8a2f', '#ff3a1a'], 360, 1.6); this.smoke(x, y - 30, 6, '#1a1014', 60, 1.8); }
        else if (st === 'toxic') { drips(16, 300); this.smoke(x, y - 20, 7, '#3adf6a', 54, 1.6); }
        else if (st === 'phantom') { souls(5); this.spawn({ kind: 'ghost', x, y: y - 30, life: 0.8, sz: 110, col: sk.laser }); }
      }
    }

    drawBullets(sim) {
      const ctx = this.ctx, shot = IMG.fx_shot;
      for (const bl of sim.bullets) {
        const tr = bl.trail, n = tr.length, start = Math.max(0, n - 30);
        // one streak sprite per two trail points; a portal jump (cut) starts a new streak
        let pi = start;
        for (let i = start + 1; i < n; i++) {
          if (tr[i - 1].cut) { pi = i; continue; }
          if (i < n - 1 && (i - pi) < 2 && !tr[i].cut) continue;
          const k = (i - start) / (n - start), x0 = tr[pi].x, y0 = tr[pi].y, x1 = tr[i].x, y1 = tr[i].y; pi = i;
          ctx.globalCompositeOperation = this.theme.light ? 'source-over' : 'lighter'; ctx.globalAlpha = Math.min(1, k * 1.2);
          { const sk = this.skin, st = sk && sk.id, wm = st === 'plasma' ? 1.9 : st === 'inferno' ? 1.5 : st === 'phantom' ? 1.2 : 1;
            if (st === 'phantom') ctx.globalAlpha *= 0.6;
            this._beam('trace_06', k > 0.7 ? (sk ? sk.core : '#e9fdff') : k > 0.35 ? (sk ? sk.t2 : this.theme.accent2) : (sk ? sk.t1 : this.theme.accent), x0, y0, x1, y1, (4 + k * 9) * wm); }
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.globalAlpha = 1;
        if (this.skin && this.skin.id) { this._gunHead(bl); continue; }
        const fr = frameOf(shot, 3, this.time * 20);
        ctx.save(); ctx.translate(bl.x, bl.y); ctx.rotate(Math.atan2(bl.dy, bl.dx));
        ctx.drawImage(shot, fr[0], 0, fr[2], fr[3], -fr[2] * 2.2 + 6, -fr[3] * 1.1, fr[2] * 2.2, fr[3] * 2.2); ctx.restore();
      }
    }

    // ---------------- lighting ----------------
    _segments(sim) {
      const segs = [];
      for (const e of sim.ents) {
        if (e.removed || e.kind === 'enemy' || e.mat === 'glass' || e.mat === 'prism') continue;
        const parts = e.body.parts.length > 1 ? e.body.parts.slice(1) : [e.body];
        for (const p of parts) { const v = p.vertices; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; segs.push([[a.x, a.y], [b.x, b.y]]); } }
      }
      return segs;
    }
    collectLights(sim, opts) {
      const L = [], th = this.theme, t = this.time;
      const add = (x, y, r, color, a, shadow) => L.push({ x, y, r, color, a, shadow });
      if (th.moon) add(1020, -60, 900, '#ff6fb5', 0.5);
      // background lights live in parallax space: convert to world space for the light map
      const f = this.bgProps.length ? this.bgProps[0].f : 0, ox = (this.cam.x - W / 2) * (1 - f), oy = (this.cam.y - H / 2) * (1 - f);
      for (const p of this.bgProps) { const flick = Math.sin(t * 1.3 + p.ph) > 0.93 ? 0.2 : 1; add(p.x + 40 + ox, p.y + 30 + oy, 240, p.col, 0.4 * flick); }
      const f2 = this.nearProps.length ? this.nearProps[0].f : 0, ox2 = (this.cam.x - W / 2) * (1 - f2), oy2 = (this.cam.y - H / 2) * (1 - f2);
      for (const p of this.nearProps) if (p.light) { const fl = 0.85 + Math.sin(t * 13 + p.x) * 0.08 + Math.sin(t * 31 + p.x) * 0.05; add(p.x + 22 + ox2, 650 - IMG[p.k].height * p.s + 24 + oy2, 340, p.light === 'lamp' ? '#ffb347' : '#ff8a5a', 0.85 * fl); }
      if (this.lightning > 0) add(W / 2, -300, 2600, '#c8d8ff', this.lightning * 1.4);
      if (th.sun) add(140, -260, 1500, '#fff1cc', 0.55);
      if (!sim) return L;
      add(sim.hero.x, sim.hero.y - 60, 240, '#c8b8ff', 0.45);
      for (const e of sim.ents) {
        if (e.removed) continue;
        if (e.kind === 'enemy' && e.alive) {
          const p = e.body.position;
          if (e.t === 'z') add(p.x, p.y - 20, 150, '#f4efe2', 0.55);
          else if (e.t === 'b') add(p.x, p.y - 40, 240, '#ff1e3c', 0.65);
          else if (e.t === 'r') add(p.x, p.y - 10, 120, '#ff2020', 0.5 + 0.2 * Math.sin(t * 6));
          else add(p.x, p.y - 30, 140, '#ffe9b0', 0.5);
        }
        if (e.mat === 'tnt') add(e.body.position.x, e.body.position.y, 120, '#ff3020', 0.35 + 0.3 * Math.abs(Math.sin(t * (e.fused ? 30 : 3))));
        if (e.mat === 'prism') add(e.body.position.x, e.body.position.y, 240, '#7dffb0', 0.8 + 0.2 * Math.sin(t * 4));
        if (e.mat === 'glass') add(e.body.position.x, e.body.position.y, 130, '#5affc8', 0.3);
        if ((this.themeName === 'neon' || this.themeName === 'red') && this._isLedge(e)) { const p = e.body.position, c = this.themeName === 'red' ? '#ff5a6a' : '#5af0ff'; add(p.x - e.w / 2 + 24, p.y + 26, 120, c, 0.55); add(p.x + e.w / 2 - 24, p.y + 26, 120, c, 0.55); }
      }
      for (const p of sim.portals) add(p.x, p.y, 220, p.color ? '#ff8a2f' : '#35e6ff', 0.8);
      for (const bl of sim.bullets) { add(bl.x, bl.y, 480, this.skin ? this.skin.core : '#d8fbff', 1.7, true); add(bl.x, bl.y, 200, this.skin ? this.skin.t1 : th.accent, 0.7); }
      // the laser sight lights up everything along its path
      if (opts && opts.aiming && this._aim) {
        const a = this._aim, dx = a.x1 - a.x0, dy = a.y1 - a.y0, len = Math.hypot(dx, dy);
        for (let d = 30; d < len; d += 70) add(a.x0 + dx * d / len, a.y0 + dy * d / len, 90, th.accent2, 0.32);
        add(a.x1, a.y1, 150, th.accent2, 1);
        add(a.x0, a.y0, 90, '#ffffff', 0.5);
      }
      for (const fl of this.flashes) { const k = 1 - fl.t / fl.life; add(fl.x, fl.y, fl.r * (0.7 + 0.3 * k), fl.color, fl.a * k * (0.85 + Math.random() * 0.3), fl.shadow); }
      return L;
    }
    // Phone-friendly lighting: the same light layout, but as a small darkness layer with the lights cut out
    // (destination-out), laid over the scene with plain alpha blending. Full-screen 'multiply' is not accelerated
    // in many mobile browsers and cost more than everything else together; this path costs almost nothing.
    _lightingFast(sim, opts) {
      const lx = this.lx, lw = this.lc.width, lh = this.lc.height, th = this.theme;
      if (!this._dark || this._darkKey !== th.ambient) {
        const c = (th.ambient.match(/\d+/g) || [80, 80, 80]).map(Number), lum = (c[0] + c[1] + c[2]) / 765;
        this._dark = { a: Math.min(0.82, Math.max(0, 1 - lum) * 0.95), col: `rgb(${(c[0] * 0.18) | 0},${(c[1] * 0.18) | 0},${(c[2] * 0.22) | 0})` }; this._darkKey = th.ambient;
      }
      let lights = this.collectLights(sim, opts);
      { const k0 = this.base * this.cam.z, hw = this.cw / k0 / 2 + 60, hh = this.ch / k0 / 2 + 60, cx = this.cam.x, cy = this.cam.y;
        lights = lights.filter((l) => l.r > 800 || (l.x + l.r > cx - hw && l.x - l.r < cx + hw && l.y + l.r > cy - hh && l.y - l.r < cy + hh));
        if (lights.length > 12) { lights.sort((a, b) => b.r * b.a - a.r * a.a); lights.length = 12; } }
      lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1;
      lx.clearRect(0, 0, lw, lh); lx.fillStyle = this._dark.col; lx.fillRect(0, 0, lw, lh);
      const k = this.base * this.cam.z * (1 + this.zk) * this.dpr * this.ls;
      lx.setTransform(k, 0, 0, k, lw / 2 - (this.cam.x - (this._shx || 0) - this.kick.x) * k, lh / 2 - (this.cam.y - (this._shy || 0) - this.kick.y) * k);
      lx.globalCompositeOperation = 'destination-out';
      const g = glow();
      for (const l of lights) { lx.globalAlpha = Math.min(1, l.a * 1.1); lx.drawImage(g, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
      lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1;
      // nearest-pixel stretch: half the cost of a smoothed upscale when the browser draws in software, and the
      // soft light shapes look the same at phone size
      const ctx = this.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = this._dark.a; ctx.drawImage(this.lc, 0, 0, this.cv.width, this.cv.height); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
      return lights;
    }
    applyLighting(sim, opts) {
      if (this.lite || this.fastLight) return this._lightingFast(sim, opts);
      const lx = this.lx, lw = this.lc.width, lh = this.lc.height;
      lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1;
      lx.fillStyle = this.theme.ambient; lx.fillRect(0, 0, lw, lh);
      const k = this.base * this.cam.z * (1 + this.zk) * this.dpr * this.ls;
      lx.setTransform(k, 0, 0, k, lw / 2 - (this.cam.x - (this._shx || 0) - this.kick.x) * k, lh / 2 - (this.cam.y - (this._shy || 0) - this.kick.y) * k);
      lx.globalCompositeOperation = 'lighter';
      let lights = this.collectLights(sim, opts);
      // budget: drop lights outside the view, then keep only the strongest (the Red District stacks 25+ lamps)
      { const k0 = this.base * this.cam.z, hw = this.cw / k0 / 2 + 60, hh = this.ch / k0 / 2 + 60, cx = this.cam.x, cy = this.cam.y;
        lights = lights.filter((l) => l.r > 800 || (l.x + l.r > cx - hw && l.x - l.r < cx + hw && l.y + l.r > cy - hh && l.y - l.r < cy + hh));
        const cap = this.lite ? 10 : 18; if (lights.length > cap) { lights.sort((a, b) => (b.shadow ? 1e9 : b.r * b.a) - (a.shadow ? 1e9 : a.r * a.a)); lights.length = cap; } }
      // real shadows (a visibility polygon per light) only for the three strongest shadow casters this frame
      if (this.lite) for (const l of lights) l.shadow = false; // light mode: soft lights, no shadow geometry
      const sh = lights.filter((l) => l.shadow); if (sh.length > 3) { sh.sort((a, b) => b.r * b.a - a.r * a.a); for (let i = 3; i < sh.length; i++) sh[i].shadow = false; }
      let segs = null;
      for (const l of lights) {
        const im = glowColor(l.color);
        lx.globalAlpha = Math.min(1, l.a);
        if (l.shadow && sim) {
          segs = segs || this._segments(sim);
          const near = segs.filter((s) => Math.min(s[0][0], s[1][0]) < l.x + l.r && Math.max(s[0][0], s[1][0]) > l.x - l.r && Math.min(s[0][1], s[1][1]) < l.y + l.r && Math.max(s[0][1], s[1][1]) > l.y - l.r);
          const poly = visibility(l.x, l.y, l.r, near);
          lx.save(); lx.beginPath(); lx.moveTo(poly[0], poly[1]); for (let i = 2; i < poly.length; i += 2) lx.lineTo(poly[i], poly[i + 1]); lx.closePath(); lx.clip();
          lx.drawImage(im, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
          if (l.a > 1) { lx.globalAlpha = Math.min(1, l.a - 1); lx.drawImage(im, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
          lx.restore();
        } else lx.drawImage(im, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      }
      this._cones(lx);
      lx.globalAlpha = 1;
      const ctx = this.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(this.lc, 0, 0, this.cv.width, this.cv.height);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
      return lights;
    }
    _cones(lx) {
      const t = this.time, th = this.theme;
      const cone = (x, y, len, spread, col, a, sway) => {
        const ang = Math.PI / 2 + Math.sin(t * 0.7 + x) * (sway || 0);
        lx.save(); lx.translate(x, y); lx.rotate(ang - Math.PI / 2); lx.globalAlpha = a;
        lx.drawImage(glowColor(col), -spread, -len * 0.12, spread * 2, len * 1.1); lx.restore();
      };
      const f2 = this.nearProps.length ? this.nearProps[0].f : 0, ox2 = (this.cam.x - W / 2) * (1 - f2), oy2 = (this.cam.y - H / 2) * (1 - f2);
      for (const p of this.nearProps) if (p.light === 'lamp') { const fl = 0.8 + Math.sin(t * 13 + p.x) * 0.1; cone(p.x + 22 + ox2, 650 - IMG[p.k].height * p.s + 24 + oy2, 420, 150, '#ffb347', 0.45 * fl); }
      const f = this.bgProps.length ? this.bgProps[0].f : 0, ox = (this.cam.x - W / 2) * (1 - f), oy = (this.cam.y - H / 2) * (1 - f);
      for (const p of this.bgProps) if ((p.ph * 10 | 0) % 3 === 0) cone(p.x + 40 + ox, p.y + 40 + oy, 380, 110, p.col, 0.22, 0.05);
      if (th.sun) for (let i = 0; i < 5; i++) { const sx = 60 + i * 150; cone(sx, -120, 1100, 70 + i * 12, '#fff0c8', 0.16 + 0.05 * Math.sin(t * 0.4 + i), 0.05); }
      if (th.moon) for (let i = 0; i < 4; i++) cone(860 + i * 110, -80, 900, 60 + i * 16, '#ff7fc0', 0.13 + 0.05 * Math.sin(t * 0.5 + i), 0.12);
      lx.globalAlpha = 1;
    }
    // soft contact shadows ground the characters (Particle Pack soft disc, tinted near-black)
    drawContactShadows(sim, opts) {
      if (!sim) return;
      const ctx = this.ctx, sh = glowColor('#05010c'), a = this.theme.light ? 0.38 : 0.55;
      const blob = (x, y, w) => { ctx.globalAlpha = a; ctx.drawImage(sh, x - w / 2, y - w * 0.09, w, w * 0.2); };
      if (!opts.hideHero && opts.mood !== 'won') blob(sim.hero.x, sim.hero.y + 2, 96);
      for (const e of sim.ents) if (e.kind === 'enemy' && e.alive && !e.removed) blob(e.body.position.x, e.body.bounds.max.y + 2, e.w * 2.1);
      ctx.globalAlpha = 1;
    }
    // daylight and dusk: slow, soft sunbeams slanting through the scene (streak sprites, additive)
    drawSunShafts() {
      const th = this.theme; if (!(th.light || this.mood === 'day' || this.mood === 'dusk')) return;
      const ctx = this.ctx, t = this.time, col = this.mood === 'dusk' ? '#ffc79a' : '#fff4d6';
      this._layer(0.3); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = -80 + i * 300 + Math.sin(t * 0.15 + i * 1.7) * 40, w = 150 + (i % 3) * 70;
        ctx.globalAlpha = (th.light ? 0.07 : 0.05) + 0.03 * Math.sin(t * 0.4 + i * 2.1);
        this._beam('trace_06', col, x, -260, x + 420, 1040, w);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    drawGlows(lights) {
      const ctx = this.ctx; this.worldTransform();
      ctx.globalCompositeOperation = 'lighter';
      if (this.lite || this.fastLight) { ctx.globalCompositeOperation = 'source-over'; return; } // light / phone mode: the lightmap alone carries the lighting
      for (const l of lights) { if (l.r > 600 || l.a < 0.35) continue; ctx.globalAlpha = Math.min(0.5, l.a * 0.28); const r = l.r * 0.35; ctx.drawImage(glowColor(l.color), l.x - r, l.y - r, r * 2, r * 2); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }

    // ---------------- fx ----------------
    // particle kinds: spark (glowing streak), ember (glow dot), smoke (soft puff), ring (shockwave), flare (anamorphic streak),
    // frag (shattered sprite piece with floor bounces), shard (spinning glass), wisp (rising soul light), anim (sprite animation)
    // particle budget: big chain reactions used to pile up 600+ additive sprites (the main fill-rate cost);
    // past the budget the oldest particles (faded smoke, settled debris) make room. Lower on reduced quality.
    spawn(p) {
      const cap = this.lite ? 110 : this.q < 1 ? 160 : 260;
      if (this.fx.length >= cap) this.fx.splice(0, this.fx.length - cap + 24);
      this.fx.push(Object.assign({ t: 0, vx: 0, vy: 0, g: 0, drag: 0 }, p));
    }
    sparks(x, y, n, colors, sp, life, g, dir, spread) {
      for (let i = 0; i < n; i++) {
        const a = dir == null ? rnd(0, Math.PI * 2) : dir + rnd(-(spread || 1), spread || 1), v = rnd(sp * 0.35, sp);
        this.spawn({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: g == null ? 900 : g, life: rnd(life * 0.5, life), col: pick(colors), w: rnd(1.5, 3.2), drag: 1.2 });
      }
    }
    embers(x, y, n, colors, sp, life) {
      for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(sp * 0.2, sp); this.spawn({ kind: 'ember', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, g: -40, life: rnd(life * 0.5, life), col: pick(colors), r: rnd(2, 4.5), drag: 1.6, ph: rnd(0, 6) }); }
    }
    smoke(x, y, n, col, size, life) {
      for (let i = 0; i < n; i++) this.spawn({ kind: 'smoke', x: x + rnd(-size * 0.3, size * 0.3), y: y + rnd(-size * 0.3, size * 0.2), vx: rnd(-40, 40), vy: rnd(-70, -15), life: rnd(life * 0.6, life), col, r0: size * rnd(0.3, 0.6), r1: size * rnd(1, 1.6), a: rnd(0.35, 0.6), drag: 1.2, sm: pick(['smoke_01', 'smoke_04', 'smoke_07', 'smoke_08']), ph: rnd(0, 6.28) });
    }
    ring(x, y, r, col, life, w) { this.spawn({ kind: 'ring', x, y, r1: r, col, life, w: w || 6 }); }
    // star glint (Particle Pack star sprites / lens flare), additive, pops in and fades
    glint(x, y, size, col, life, key) { this.spawn({ kind: 'glint', x, y, size, col, life, key: key || pick(['star_04', 'star_06']), rot: rnd(-0.3, 0.3) }); }
    // dust cloud (Particle Pack dirt), lit by the scene
    dust(x, y, n, col, size) { for (let i = 0; i < n; i++) this.spawn({ kind: 'dust', x: x + rnd(-size * 0.3, size * 0.3), y: y + rnd(-size * 0.15, 0), vx: rnd(-90, 90), vy: rnd(-60, -10), life: rnd(0.7, 1.2), col, r0: size * 0.35, r1: size * rnd(0.7, 1.1), rot: rnd(0, 6.28), drag: 2 }); }
    flare(x, y, len, col, life) { this.spawn({ kind: 'flare', x, y, len, col, life }); }
    px(x, y, n, colors, sp, life, g) { this.sparks(x, y, n, colors, sp, life, g); }
    light(x, y, r, color, a, life, shadow) { this.flashes.push({ x, y, r, color, a, life, t: 0, shadow }); }
    _floorAt(x, y) {
      let best = H + 3000;
      if (!this.sim) return 640;
      for (const e of this.sim.ents) {
        if (e.removed || e.kind === 'enemy') continue;
        const b = e.body.bounds;
        if (x >= b.min.x && x <= b.max.x && b.min.y >= y - 6 && b.min.y < best) best = b.min.y;
      }
      return best;
    }
    shatter(ev) {
      const e = ev.ent, sp = e._spr; if (!sp) return;
      const cols = e.t === 'b' ? 3 : 2, rows = e.t === 'b' ? 4 : 3, fw = sp.fr[2] / cols, fh = sp.fr[3] / rows;
      const ux = ev.dx || 0, uy = ev.dy || 0, force = ev.cause === 'bullet' ? 1 : 0.6;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        // each piece draws its own part of the sprite sheet (used to create a canvas per piece on every kill)
        const src = [sp.fr[0] + i * fw, sp.fr[1] + j * fh, fw, fh];
        const lx = (i + 0.5) * fw * sp.S - sp.w / 2, ly = sp.top + (j + 0.5) * fh * sp.S;
        const wx = sp.x + (sp.flip ? -lx : lx), wy = sp.y + ly;
        const out = Math.atan2(ly - (sp.top + sp.h * 0.5), sp.flip ? -lx : lx);
        const v = rnd(90, 220);
        this.spawn({ kind: 'frag', img: sp.im, src, x: wx, y: wy, w: fw * sp.S, h: fh * sp.S, flip: sp.flip,
          vx: (ux * rnd(160, 360) * force) + Math.cos(out) * v + rnd(-50, 50), vy: (uy * rnd(120, 260) * force) + Math.sin(out) * v * 0.5 - rnd(260, 460),
          rot: 0, vr: rnd(-9, 9), g: 1500, life: rnd(3.2, 4.2), bounces: 0, glow: e.t === 'c' ? '#ff4040' : e.t === 'r' ? '#ff3030' : '#ff8a2f' });
        // small bone splinters
        for (let q = 0; q < 2; q++) this.spawn({ kind: 'bit', x: wx, y: wy, vx: ux * rnd(200, 500) + rnd(-160, 160), vy: rnd(-520, -180), g: 1500, life: rnd(1.4, 2.4), sz: rnd(3, 6), rot: rnd(0, 6), vr: rnd(-20, 20), col: e.t === 'r' ? '#cfc6e8' : '#efe6d2' });
      }
      // bone dust, hot sparks along the shot, and the soul escaping
      this.smoke(sp.x, sp.y - 10, 5, e.t === 'r' ? '#3a3448' : '#d8ccb8', 46, 1.1);
      this.sparks(sp.x, sp.y - 10, 12, e.t === 'r' ? ['#ffffff', '#ff4040', '#ffd23a'] : ['#fff3c4', '#ffb347', '#ff6a2a', '#ffffff'], 760, 0.55, 700, Math.atan2(uy, ux || 0.0001), 0.9);
      this.embers(sp.x, sp.y - 10, 6, ['#ff8a2f', '#ffd23a', '#ff3a4f'], 220, 1.2);
      if (e.t !== 'r') this.spawn({ kind: 'wisp', x: sp.x, y: sp.y - 20, vx: rnd(-20, 20), vy: -90, life: 1.6, col: e.t === 'c' ? '#ffd98a' : this.theme.accent2 });
      this.ring(sp.x, sp.y - 10, e.t === 'b' ? 160 : 80, e.t === 'c' ? '#ff4040' : '#ffb347', 0.35, 5);
    }
    burst(ev) {
      const th = this.theme;
      switch (ev.type) {
        case 'shot': {
          { const t = this._tipDist() - 44; ev = Object.assign({}, ev, { x: ev.x + Math.cos(ev.a) * t, y: ev.y + Math.sin(ev.a) * t }); }
          this._gunBurst(ev);
          this.spawn({ kind: 'anim', img: 'fx_muzzle', n: 4, x: ev.x, y: ev.y, rot: ev.a, life: 0.12, s: 2.6 });
          this.light(ev.x, ev.y, 520, '#ffe6a0', 1.5, 0.14);
          const mc = this.skin ? this.skin.laser : th.accent2;
          this.flare(ev.x, ev.y, 160, mc, 0.14);
          this.sparks(ev.x, ev.y, 10, ['#fff3c4', '#ffd23a', mc], 520, 0.25, 300, ev.a, 0.35);
          this.smoke(ev.x + Math.cos(ev.a) * 10, ev.y + Math.sin(ev.a) * 10, 2, '#9a8ab8', 22, 0.8);
          this.shake = Math.max(this.shake, 5); this.kickCam(-Math.cos(ev.a) * 160, -Math.sin(ev.a) * 160); break;
        }
        case 'bounce': {
          this._gunBurst(ev);
          this.spawn({ kind: 'anim', img: 'fx_hit', n: 3, x: ev.x, y: ev.y, life: 0.2, s: 3.2 });
          this.light(ev.x, ev.y, 260, ev.mat === 'wood' ? '#ffb347' : th.accent2, 1.3, 0.18);
          this.ring(ev.x, ev.y, 40, ev.mat === 'wood' ? '#ffb347' : th.accent2, 0.2, 2);
          const cols = ev.mat === 'wood' ? ['#ffd28a', '#ffb347', '#c98a4a'] : ev.mat === 'robot' ? ['#ffffff', '#ff4040', '#ffd23a'] : ['#ffffff', th.accent2, '#ffd23a'];
          this.sparks(ev.x, ev.y, 8, cols, 520, 0.32, 900, Math.atan2(ev.ny, ev.nx), 1.1);
          if (ev.mat === 'wood') this.smoke(ev.x, ev.y, 2, '#8a6a4a', 18, 0.6);
          this.glint(ev.x, ev.y, 46, ev.mat === 'wood' ? '#ffd28a' : '#ffffff', 0.22);
          this.shake = Math.max(this.shake, 4); break;
        }
        case 'kill': {
          const civ = ev.ent.t === 'c';
          if (!civ && ev.ent.t !== 'r') this._gunBurst(ev);
          this.shatter(ev);
          this.light(ev.x, ev.y, 360, civ ? '#ff4040' : '#ff8a2f', 1.4, 0.45);
          
          this.shake = Math.max(this.shake, ev.cause === 'bullet' ? 6 : 4);
          if (!civ) { this.punchZoom(0.025 + Math.min(0.03, (ev.n || 1) * 0.008)); this.kickCam((ev.dx || 0) * 90, (ev.dy || 0) * 90); this.glint(ev.x, ev.y - 30, 90, '#ffe6f0', 0.3); }
          if (!civ && ev.n >= 2) {
            // one combo callout per shot that upgrades in place
            const txt = ev.n === 2 ? 'DOUBLE!' : ev.n === 3 ? 'TRIPLE!' : ev.n === 4 ? 'QUAD!' : 'RAMPAGE!';
            const c = this.popups.find((p) => p.combo && p.t < p.life);
            if (c) { c.text = txt; c.t = 0.12; } else { this.popup(txt, W / 2, 150, '#ffd23a'); this.popups[this.popups.length - 1].combo = true; }
          } else if (ev.cause === 'crush') this.popup('CRUSHED!', ev.x, ev.y - 70, '#ff8a3d', 0.8);
          else if (!civ && ev.cause === 'bullet' && ev.bounces >= 2) this.popup(`${ev.bounces}x BANK!`, ev.x, ev.y - 80, th.accent2, 0.8);
          else if (ev.portals > 0) this.popup('WORMHOLE!', ev.x, ev.y - 90, '#c9a7ff', 0.7);
          if (civ) this.popup('NOOO!', ev.x, ev.y - 70, '#ff4d4d');
          break;
        }
        case 'glass': {
          for (let i = 0; i < 18; i++) this.spawn({ kind: 'shard', x: ev.x + rnd(-ev.w / 2, ev.w / 2) * 0.8, y: ev.y + rnd(-ev.h / 2, ev.h / 2) * 0.8, vx: rnd(-320, 320), vy: rnd(-420, -40), g: 1500, life: rnd(0.8, 1.4), sz: rnd(5, 13), rot: rnd(0, 6), vr: rnd(-16, 16), col: pick(['#b6fff0', '#5affc8', '#e8fffb']) });
          this.sparks(ev.x, ev.y, 12, ['#e8fffb', '#5affc8'], 500, 0.4, 600);
          this.light(ev.x, ev.y, 320, '#5affc8', 1.3, 0.35); this.ring(ev.x, ev.y, 90, '#5affc8', 0.3, 3); break;
        }
        case 'boom': {
          this.spawn({ kind: 'anim', img: 'fx_boom', n: 8, x: ev.x, y: ev.y - 10, life: 0.6, s: 7 });
          this.spawn({ kind: 'anim', img: 'fx_boom2', n: 6, x: ev.x + 30, y: ev.y - 50, life: 0.5, s: 4, delay: 0.06 });
          this.spawn({ kind: 'anim', img: 'fx_boom2', n: 6, x: ev.x - 40, y: ev.y - 20, life: 0.5, s: 3, delay: 0.12 });
          this.light(ev.x, ev.y, 900, '#ffa040', 2, 0.7, true);
          this.ring(ev.x, ev.y, 300, '#ffd28a', 0.45, 8);
          this.flare(ev.x, ev.y, 420, '#ffb347', 0.3);
          this.glint(ev.x, ev.y - 10, 260, '#fff1d0', 0.35, 'flare_01'); this.dust(ev.x, ev.y + 10, 3, '#5a4030', 200);
          this.punchZoom(0.06);
          { const dx = this.cam.x - ev.x, dy = this.cam.y - ev.y, d = Math.hypot(dx, dy) || 1; this.kickCam(dx / d * 420, dy / d * 420); }
          this.sparks(ev.x, ev.y, 26, ['#ffd23a', '#ff8a2f', '#ff3a1f', '#fff3c4'], 900, 0.8, 1200);
          this.embers(ev.x, ev.y, 14, ['#ff8a2f', '#ffd23a', '#ff3a1f'], 420, 2.2);
          this.smoke(ev.x, ev.y - 20, 9, '#2a1a2a', 110, 2.2);
          this.decals.push({ x: ev.x, y: ev.y, r: 80 }); if (this.decals.length > 24) this.decals.shift();
          this.shake = 20; this.flash = 0.3; this.punch = 0.2;
          this.popup('KABOOM!', ev.x, ev.y - 130, '#ff7a2e'); break;
        }
        case 'rope': this.sparks(ev.x, ev.y, 10, ['#ffffff', '#c8b8d8', '#ffd23a'], 400, 0.35, 900); this.light(ev.x, ev.y, 160, '#ffffff', 1, 0.15); this.popup('SNAP!', ev.x, ev.y - 30, '#fff3c4', 0.7); break;
        case 'portal': for (const [x, y] of [[ev.x, ev.y], [ev.x2, ev.y2]]) { this.sparks(x, y, 14, ['#35e6ff', '#9a7bff', '#ffffff'], 420, 0.4, 0); this.light(x, y, 320, '#9a7bff', 1.4, 0.3); this.ring(x, y, 80, '#9a7bff', 0.3, 4); } break;
        case 'split': this.sparks(ev.x, ev.y, 30, ['#7dffb0', '#ffffff', '#c9ffdf'], 700, 0.55, 200); this.light(ev.x, ev.y, 520, '#7dffb0', 1.8, 0.35); this.ring(ev.x, ev.y, 160, '#7dffb0', 0.35, 6); this.flare(ev.x, ev.y, 320, '#7dffb0', 0.25); this.shake = Math.max(this.shake, 10); this.popup('SPLIT!', ev.x, ev.y - 60, '#7dffb0', 0.8); break;
        case 'bosshit': this.sparks(ev.x, ev.y, 22, ['#ffffff', '#ff3a4f', '#e9e2cf'], 700, 0.5, 700); this.light(ev.x, ev.y, 380, '#ff3a4f', 1.6, 0.3); this.ring(ev.x, ev.y, 130, '#ff3a4f', 0.3, 6); this.shake = Math.max(this.shake, 16); this.punch = Math.max(this.punch || 0, 0.15); if (ev.hp > 0) this.popup(ev.hp === 1 ? 'ONE MORE!' : 'CRACK!', ev.x, ev.y - 100, '#ff9ad0', 0.8); break;
        case 'fizzle': this.smoke(ev.x, ev.y, 2, '#6a5a8a', 16, 0.6); this.sparks(ev.x, ev.y, 5, ['#8a7aa0'], 120, 0.3, 100); break;
        case 'thud': if (ev.v > 4) this.smoke(ev.x, ev.y, 2, '#5a4a6a', 22, 0.7); break;
      }
    }
    popup(text, x, y, color, scale) {
      // stack callouts instead of piling them on top of each other
      for (let i = 0; i < 6; i++) { if (!this.popups.some((p) => p.t < 0.8 && Math.abs(p.x - x) < 200 && Math.abs(p.y - y) < 44)) break; y -= 46; }
      this.popups.push({ text, x, y, color, t: 0, life: 1.15, s: scale || 1 });
    }
    updateFx(dt) {
      for (const p of this.fx) {
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.t += dt; p.vy += p.g * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
        p.px = p.x; p.py = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt;
        if (p.kind === 'frag' || p.kind === 'shard' || p.kind === 'bit' || p.kind === 'coin' || p.kind === 'drip') {
          const fl = this._floorAt(p.x, p.py - 2);
          if (p.y + (p.h || p.sz) * 0.3 > fl && p.vy > 0) {
            if (p.kind === 'drip') { p.t = Math.max(p.t, p.life * 0.8); p.vy = 0; p.g = 0; p.vx = 0; p.y = fl - 1; continue; }
            p.y = fl - (p.h || p.sz) * 0.3; p.vy *= -0.32; p.vx *= 0.6; p.vr *= 0.55; p.bounces = (p.bounces || 0) + 1;
            if (Math.abs(p.vy) < 60) { p.vy = 0; p.g = 0; p.vx *= 0.8; }
            if (p.bounces === 1 && p.kind === 'frag') this.sparks(p.x, fl, 3, ['#ffd28a', '#c8b8a0'], 180, 0.25, 600, -Math.PI / 2, 1);
          }
        }
        if (p.kind === 'wisp') { p.vx += Math.sin(p.t * 6) * 10; }
      }
      this.fx = this.fx.filter((p) => p.t < p.life);
      for (const f of this.flashes) f.t += dt; this.flashes = this.flashes.filter((f) => f.t < f.life);
      for (const p of this.popups) p.t += dt; this.popups = this.popups.filter((p) => p.t < p.life);
      if (this.punch > 0) this.punch -= dt;
    }
    // lit pass: physical stuff (fragments, glass, smoke) receives scene lighting
    drawFxLit() {
      const ctx = this.ctx;
      for (const p of this.fx) {
        if (p.delay > 0) continue;
        const k = p.t / p.life;
        if (p.kind === 'smoke') {
          ctx.globalAlpha = p.a * (1 - k); const r = p.r0 + (p.r1 - p.r0) * Math.sqrt(k);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ph || 0); ctx.drawImage(fxTint(p.sm || 'smoke_04', p.col), -r * 1.2, -r * 1.2, r * 2.4, r * 2.4); ctx.restore();
        } else if (p.kind === 'dust') {
          ctx.globalAlpha = 0.55 * (1 - k); const r = p.r0 + (p.r1 - p.r0) * Math.sqrt(k);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(fxMul('fx_dirt_01', p.col), -r, -r, r * 2, r * 2); ctx.restore();
        } else if (p.kind === 'shard') {
          ctx.globalAlpha = Math.min(1, (1 - k) * 2); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          const gi = IMG['fx_debrisGlass_' + (1 + (p.sz | 0) % 3)]; ctx.drawImage(gi, -p.sz / 2, -p.sz / 2, p.sz, p.sz); ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }
    // glow pass: emissive particles, drawn after lighting (and again into the bloom buffer)
    drawFx() {
      const ctx = this.ctx;
      for (const p of this.fx) {
        if (p.delay > 0) continue;
        const k = p.t / p.life;
        if (p.kind === 'spark') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, (1 - k) * 1.6);
          this._beam('trace_01', p.col, p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.x, p.y, p.w * 3 * (1 - k * 0.5));
        } else if (p.kind === 'arc') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.random() < 0.3 ? 0.4 : 1 - k * 0.5;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(fxTint(p.sz > 50 ? 'spark_06' : 'spark_05', p.col), -p.sz * 0.3, -p.sz / 2, p.sz * 0.6, p.sz); ctx.restore();
        } else if (p.kind === 'flame') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * 0.9; const sz = p.sz * (1 - k * 0.4);
          ctx.drawImage(fxTint('flame_05', p.col), p.x - sz / 2, p.y - sz * 0.8, sz, sz * 1.1);
        } else if (p.kind === 'drip') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k * k; const r = p.sz;
          ctx.drawImage(glowColor(p.col), p.x - r * 1.6, p.y - r * 1.6, r * 3.2, r * 3.2); ctx.drawImage(glowColor('#f2ffe0'), p.x - r * 0.4, p.y - r * 0.4, r * 0.8, r * 0.8);
        } else if (p.kind === 'ghost') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * 0.55; const r = p.sz * (1 + k * 0.6);
          ctx.drawImage(glowColor(p.col), p.x - r, p.y - r, r * 2, r * 2); ctx.drawImage(glowColor('#ffffff'), p.x - r * 0.25, p.y - r * 0.25, r * 0.5, r * 0.5);
        } else if (p.kind === 'coin') {
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, (1 - k) * 3);
          const w = p.sz * Math.max(0.15, Math.abs(Math.cos(p.t * 14 + p.ph))); ctx.drawImage(IMG.ui_coin, p.x - w / 2, p.y - p.sz / 2, w, p.sz);
        } else if (p.kind === 'glint') {
          ctx.globalCompositeOperation = 'lighter'; const sz = p.size * (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) * 0.6);
          ctx.globalAlpha = 1 - k * k; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + k * 0.6);
          ctx.drawImage(fxTint(p.key, p.col), -sz / 2, -sz / 2, sz, sz); ctx.restore();
        } else if (p.kind === 'ember') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * (0.6 + 0.4 * Math.sin(p.t * 20 + p.ph));
          const r = p.r * 3; ctx.drawImage(glowColor(p.col), p.x - r, p.y - r, r * 2, r * 2);
          ctx.drawImage(glowColor('#ffffff'), p.x - 2, p.y - 2, 4, 4);
        } else if (p.kind === 'ring') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * 0.9;
          const rr = p.r1 * (0.15 + 0.85 * Math.sqrt(k)) * 1.42; ctx.drawImage(fxTint('circle_02', p.col), p.x - rr, p.y - rr, rr * 2, rr * 2);
        } else if (p.kind === 'flare') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k);
          const g = glowColor(p.col), L = p.len * (0.6 + 0.4 * (1 - k));
          ctx.drawImage(g, p.x - L, p.y - 7, L * 2, 14); ctx.drawImage(glowColor('#ffffff'), p.x - L * 0.4, p.y - 3, L * 0.8, 6);
        } else if (p.kind === 'wisp') {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * 0.9;
          ctx.drawImage(glowColor(p.col), p.x - 26, p.y - 26, 52, 52); ctx.drawImage(glowColor('#ffffff'), p.x - 8, p.y - 8, 16, 16);
        } else if (p.kind === 'frag' || p.kind === 'bit') {
          ctx.globalCompositeOperation = 'source-over';
          const fade = k > 0.82 ? (1 - k) / 0.18 : 1, hot = Math.max(0, 1 - p.t / 0.9);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          if (p.kind === 'bit') { ctx.globalAlpha = fade; ctx.drawImage(fxMul('fx_debrisStone_' + (1 + (p.sz | 0) % 3), p.col), -p.sz / 2, -p.sz / 2, p.sz, p.sz); ctx.restore(); continue; }
          if (p.flip) ctx.scale(-1, 1);
          if (hot > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = hot * fade * 0.8; const r = Math.max(p.w, p.h); ctx.drawImage(glowColor(p.glow), -r, -r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; }
          ctx.globalAlpha = fade; if (p.src) ctx.drawImage(p.img, p.src[0], p.src[1], p.src[2], p.src[3], -p.w / 2, -p.h / 2, p.w, p.h); else ctx.drawImage(p.img, -p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore(); ctx.globalCompositeOperation = 'source-over';
        } else if (p.kind === 'anim') {
          const im = IMG[p.img]; if (!im) continue;
          const fr = frameOf(im, p.n, Math.min(p.n - 1, k * p.n)), w = fr[2] * p.s, h = fr[3] * p.s;
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
          if (p.rot != null) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(im, fr[0], 0, fr[2], fr[3], 0, -h / 2, w, h); ctx.restore(); }
          else ctx.drawImage(im, fr[0], 0, fr[2], fr[3], p.x - w / 2, p.y - h / 2, w, h);
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    drawPopups() {
      const ctx = this.ctx;
      for (const p of this.popups) {
        const k = p.t / p.life, pop = k < 0.12 ? k / 0.12 : 1;
        const s = (0.5 + 0.6 * Math.sin(pop * Math.PI / 2)) * p.s;
        ctx.save(); ctx.translate(p.x, p.y - k * 40); ctx.scale(s, s);
        ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.font = '900 34px Orbitron, "Rajdhani", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0a0614'; for (const [ox, oy] of [[-3, 0], [3, 0], [0, -3], [0, 4], [3, 4], [-3, 4]]) ctx.fillText(p.text, ox, oy);
        ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0);
        ctx.restore();
      }
    }
    drawAmbient(dt) {
      const ctx = this.ctx, t = this.theme.amb; this._rain = [];
      for (let i = 0; i < this.amb.length; i++) {
        const p = this.amb[i]; p.ph += dt;
        p.x += (p.vx + (t === 'wisps' ? Math.sin(p.ph) * 14 : 0)) * dt; p.y += p.vy * dt;
        if (p.y > H + 60 || p.y < -80 || p.x < -500 || p.x > W + 500) { this.amb[i] = this._ambP(false); if (t === 'wisps') { this.amb[i].x = rnd(-200, W + 200); this.amb[i].y = rnd(250, 700); } continue; }
        if (t === 'rain') { (this._rain = this._rain || []).push(p); continue; }
        (this._dots = this._dots || {}); (this._dots[p.col] = this._dots[p.col] || []).push(p);
      }
      // every ember / mote / wisp of one colour in a single fill (was one image draw per particle)
      if (this._dots) {
        for (const col in this._dots) {
          const list = this._dots[col]; if (!list.length) continue;
          ctx.globalAlpha = t === 'wisps' ? 0.6 : 0.8; ctx.fillStyle = col; ctx.beginPath();
          for (const p of list) { const r = p.sz * (t === 'wisps' ? 0.5 + 0.5 * Math.max(0, Math.sin(p.ph * 2)) : 0.8); ctx.rect(p.x - r, p.y - r, r * 2, r * 2); }
          ctx.fill(); list.length = 0;
        }
      }
      ctx.globalAlpha = 1;
      if (this._rain.length) {
        // one rain-streak sprite, cropped to its visible streak and shrunk once
        const v = TRACE.trace_07;
        if (!this._drop) { const c = document.createElement('canvas'); c.width = 4; c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(fxTint('trace_07', '#a8d4ff'), v[0], v[1], v[2], v[3], 0, 0, 4, 32); this._drop = c; }
        // all raindrops as one stroked path: one draw call instead of ~140
        ctx.globalAlpha = 0.4; ctx.strokeStyle = '#a8d4ff'; ctx.lineWidth = 1.6; ctx.beginPath();
        for (const p of this._rain) { const L = p.len * 1.4; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx / p.vy * L, p.y + L); }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    drawFog() {
      const ctx = this.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0);
      const h = this.cv.height, g = ctx.createLinearGradient(0, h * 0.55, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, this.theme.fog);
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, h * 0.55, this.cv.width, h * 0.45); ctx.globalCompositeOperation = 'source-over';
    }
    vignette() {
      const ctx = this.ctx, w = this.cv.width, h = this.cv.height; ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!this._overlay || this._overlayKey !== this.theme.fog + w + 'x' + h) {
        const c = this._overlay = document.createElement('canvas'); c.width = w; c.height = h; this._overlayKey = this.theme.fog + w + 'x' + h;
        const x = c.getContext('2d');
        const f = x.createLinearGradient(0, h * 0.55, 0, h); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, this.theme.fog);
        x.fillStyle = f; x.fillRect(0, h * 0.55, w, h * 0.45);
        const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.72);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(5,0,15,0.5)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      }
      ctx.drawImage(this._overlay, 0, 0);
      if (this.flash > 0.02) { ctx.globalAlpha = this.flash * 0.6; ctx.fillStyle = '#fff1d0'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
    }

    // ---------------- frame ----------------
    _emissive(sim, opts) {
      this.worldTransform();
      if (sim && this.base * this.cam.z < 0.8 && !opts.mood) {
        const ctx = this.ctx, bob = Math.sin(this.time * 5) * 4, sc = 1 / Math.max(0.35, this.base * this.cam.z);
        for (const e of sim.ents) {
          if (e.kind !== 'enemy' || !e.alive || e.removed) continue;
          const x = e.body.position.x, y = e.body.position.y - e.h / 2 - (e.t === 'b' ? 30 : 16) - 6 * sc + bob, s = 6 * sc;
          ctx.drawImage(IMG[e.t === 'c' ? 'ui_marker_gold' : 'ui_marker_red'], x - s * 1.3, y - s * 1.6, s * 2.6, s * 2.6);
        }
      }
      if (sim) {
        for (const e of sim.ents) if (e.kind === 'block' && !e.removed && e.mat === 'prism') this.drawBlock(e);
        for (const p of sim.portals) this.drawPortal(p);
        if (opts.hint) this.drawHint(sim, opts.hint);
        if (opts.aiming && opts.aimAngle != null) this.drawAim(sim, opts.aimAngle);
        this.drawBullets(sim);
      }
      this.drawFx();
    }
    frame(sim, dt, opts) {
      opts = opts || {};
      this.sim = sim;
      const rdt = dt; dt *= opts.fxScale || 1;
      this.time += dt; this.introT = opts.introT;
      this.updateCam(rdt); this.updateFx(dt); this._gunTrail(sim, dt);
      // lightning storms over the city and the graveyard
      this._lt = (this._lt == null ? 4 + Math.random() * 6 : this._lt) - dt;
      if (this._lt < 0 && this.themeName !== 'town' && !this.theme.noLightning) { this._lt = 14 + Math.random() * 14; this._strike = 0.45; this._bolt = { x: 120 + Math.random() * (W - 240), key: Math.random() < 0.5 ? 'spark_05' : 'spark_06', flip: Math.random() < 0.5 }; }
      if (this._strike > 0) { this._strike -= dt; const k = this._strike; this.lightning = (k > 0.38 || (k > 0.18 && k < 0.26)) ? 0.5 : Math.max(0, (this.lightning || 0) - dt * 4); } else this.lightning = 0;
      // smooth shake: layered sines instead of per-frame noise, plus a little roll
      { const t = this.time, n = (a, p) => (Math.sin(a * t + p) + 0.6 * Math.sin(a * 1.71 * t + p * 2.3) + 0.3 * Math.sin(a * 2.93 * t + p * 0.7)) / 1.9, A = this.shake * 0.75;
        this._shx = A * n(22, 0.3); this._shy = A * n(19, 1.9); this.roll = this.shake * 0.0007 * n(13, 4.1);
        if (this.lite >= 2) { this._shx = this._shy = this.roll = 0; this.kick.x = this.kick.y = 0; this.zk = 0; } } // slowest devices: no shake
      const ctx = this.ctx; ctx.imageSmoothingEnabled = false;
      const P = (this.prof = this.prof || {}); let T = performance.now(); const mark = (k) => { if (global.RRSYNC) ctx.getImageData(0, 0, 1, 1); const n = performance.now(); P[k] = (P[k] || 0) * 0.9 + (n - T) * 0.1; P[k + '^'] = Math.max((P[k + '^'] || 0) * 0.998, n - T); T = n; };
      this.drawBackground(dt); mark('bg');
      this.worldTransform();
      if (sim) {
        for (const e of sim.ents) if (e.kind === 'ground') this.drawGround(e);
        if (this._tileKit()) this.drawTerrain(sim);
        for (const d of this.decals) { ctx.globalAlpha = 0.75; ctx.drawImage(fxMul('fx_scorch_01', '#140810'), d.x - d.r, d.y + 20 - d.r * 0.4, d.r * 2, d.r * 0.8); ctx.globalAlpha = 1; }
        this.drawContactShadows(sim, opts);
        this.drawStaticLayer(sim);
        for (const r of sim.ropes) if (r.alive) this.drawRope(r);
        for (const e of sim.ents) if (e.kind === 'block' && !e.removed && e.mat !== 'glass' && e.mat !== 'prism' && !this._isBaked(e)) this.drawBlock(e);
        for (const e of sim.ents) if (e.kind === 'enemy' && !e.removed && e.alive) this.drawEnemy(e, sim, opts.mood);
        if (!opts.hideHero) this.drawHero(sim, opts.aiming, opts.mood);
        for (const e of sim.ents) if (e.kind === 'block' && !e.removed && e.mat === 'glass') this.drawBlock(e);
      }
      mark('world');
      this.worldTransform(); this.drawFxLit(); if ((this.lite || 0) < 2) this.drawAmbient(dt); mark('amb');
      const lights = global.NOLIGHT ? [] : this.applyLighting(sim, opts); mark('light');
      if (sim && !this.theme.light) {
        // lift the solid gameplay pieces out of the night so walls and posts never vanish into the backdrop
        this.worldTransform(); ctx.globalAlpha = 0.32;
        if (sim._static && sim._static.cv && !global.NOSTATIC) { this.worldTransform(); ctx.drawImage(sim._static.cv, sim._static.x0, sim._static.y0, sim._static.cv.width / sim._static.s, sim._static.cv.height / sim._static.s); }
        for (const e of sim.ents) if (e.kind === 'block' && !e.removed && e.mat !== 'glass' && e.mat !== 'prism' && !this._isBaked(e)) { ctx.save(); this.drawBlock(e); ctx.restore(); ctx.globalAlpha = 0.32; }
        ctx.globalAlpha = 1;
      }
      if (!this.lite) this.drawSunShafts();
      this.drawGlows(lights);
      this._emissive(sim, opts); mark('emissive');
      mark('bloom');
      this.worldTransform(); this.drawPopups();
      if (opts.debugPath) this._debugPath(opts.debugPath);
      // impact punch: a quick warm bloom over the screen on explosions and giant hits. (It used to copy the whole
      // canvas onto itself as a zoom blur, which forced a GPU flush and cost ~30 ms a frame during chain reactions.)
      if (this.punch > 0) {
        const w = this.cv.width, h = this.cv.height, k = this.punch;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.22, k * 0.7); ctx.drawImage(glowColor('#ffd9a0'), -w * 0.2, -h * 0.35, w * 1.4, h * 1.7);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      if (this.lightning > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = this.lightning * 0.18; ctx.fillStyle = '#dfe8ff'; ctx.fillRect(0, 0, this.cv.width, this.cv.height); ctx.globalAlpha = 1; }
      this.vignette(); mark('post');
    }
    _debugPath(paths) {
      const ctx = this.ctx; this.worldTransform();
      const cols = ['#ff2d55', '#2d7dff', '#20c060', '#ff9500'];
      paths.forEach((pts, i) => { ctx.strokeStyle = cols[i % 4]; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.beginPath(); pts.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); });
      ctx.setLineDash([]);
    }
  }
  Renderer.setMeta = (m) => { META = m; };
  global.RRRenderer = Renderer;
  global.RRThemes = THEMES;
})(window);
