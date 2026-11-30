#!/usr/bin/env node
/* Level generator. Builds candidate levels for one world from that world's set-piece templates, then keeps only
   the good ones:
   - stable: nothing falls, slides or dies before the first shot;
   - fair: the widest winning aim window is at least MINW degrees (1- or 2-shot plans);
   - not trivial: at most MAXF of all first-shot angles win outright.
   Usage: node tools/gen.js <world> <count> [seed] > out.json   (candidates evaluated on 4 worker threads) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const ROOT = path.join(__dirname, '..');
const W = 1280, H = 720, FLOOR = [0, 640, 1280, 80];
const MINW = 2.5, MAXF = 0.16;

// ---------------- building blocks (same shapes as src/levels.js) ----------------
const S = (x, y, w, h, o) => Object.assign({ m: 'stone', x, y, w, h }, o || {});
const Mt = (x, y, w, h, o) => Object.assign({ m: 'metal', x, y, w, h }, o || {});
const Wd = (x, y, w, h, o) => Object.assign({ m: 'wood', x, y, w, h }, o || {});
const Gl = (x, y, w, h, o) => Object.assign({ m: 'glass', x, y, w, h }, o || {});
const T = (x, y, w, h, o) => Object.assign({ m: 'tnt', x, y, w: w || 60, h: h || 60 }, o || {});
const P = (x, y) => ({ m: 'prism', x, y, w: 56, h: 56, shape: 'circle' });

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------- templates ----------------
// each returns { tpl, hero, ground, blocks, enemies, ropes?, portals? } in world coordinates (feet y for enemies)
function base(r, world, raised) {
  const L = { ground: [FLOOR], blocks: [], enemies: [], ropes: [], portals: [], hero: [130, 640] };
  if (raised) { const hy = 400 + Math.round(r() * 5) * 30; L.ground.push([0, hy, 220, 640 - hy]); L.hero = [110, hy]; }
  return L;
}
const pick = (r, a) => a[(r() * a.length) | 0], rint = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const solid = (world) => (world === 'wild' ? S : (world === 'grave' || world === 'red') ? Mt : S);
const ceiling = (world, x0, x1, y) => (world === 'wild' ? null : Mt((x0 + x1) / 2, y || 30, x1 - x0, 28));

// set-piece modules: each fills a horizontal region [x0, x1] of the arena; a level combines two of them
const MOD = {
  // skeletons on ledges or mesas at different heights, glass in front of some
  ledges(r, world, L, x0, x1) {
    const n = Math.max(1, Math.min(3, Math.floor((x1 - x0) / 150)));
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * ((x1 - x0) / n) + rint(r, -15, 15), top = rint(r, 260, 540), w = rint(r, 100, 140);
      if (world === 'wild' && r() < 0.6) L.ground.push([x - w / 2, top, w, 640 - top]); else L.blocks.push(S(x, top + 15, w, 30));
      L.enemies.push(['z', x, top]);
      if (r() < 0.3 && world !== 'wild') L.blocks.push(Gl(x - w / 2 + 8, top - 45, 16, 90, { s: 1 }));
    }
  },
  // a wooden tower that topples onto skeletons standing behind it
  stack(r, world, L, x0, x1) {
    const cx = x0 + 40, hgt = rint(r, 3, 5);
    for (let k = 0; k < hgt; k++) L.blocks.push(Wd(cx, 608 - k * 64, 50, 64));
    for (let x = cx + 110; x < x1 - 20; x += rint(r, 70, 100)) L.enemies.push(['z', x, 640]);
  },
  // bulletproof sentries around a barrel
  camp(r, world, L, x0, x1) {
    const cx = (x0 + x1) / 2 + rint(r, -20, 20);
    L.blocks.push(T(cx, 610));
    L.enemies.push(['r', cx - rint(r, 64, 78), 640], [world === 'red' && r() < 0.4 ? 'b' : 'r', cx + rint(r, 68, 82), 640]);
  },
  // stones or barrels on ropes over the targets
  drop(r, world, L, x0, x1) {
    const n = Math.max(1, Math.min(2, Math.floor((x1 - x0) / 180)));
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * ((x1 - x0) / n), tnt = r() < 0.35;
      L.blocks.push(tnt ? T(x, 470) : S(x, rint(r, 320, 440), rint(r, 80, 110), rint(r, 60, 90), { s: 0 }));
      L.ropes.push([x, L.top + 10, L.blocks.length - 1]);
      L.enemies.push([r() < 0.7 ? 'r' : 'z', x, 640]);
    }
    L.needTop = true;
  },
  // skeletons on pillars of different heights: a pierce line or a bank shot
  pillars(r, world, L, x0, x1) {
    const n = Math.max(2, Math.min(3, Math.floor((x1 - x0) / 120)));
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * ((x1 - x0) / n), top = rint(r, 420, 560);
      if (world === 'wild') L.ground.push([x - 28, top, 56, 640 - top]); else L.blocks.push(S(x, (top + 640) / 2, 56, 640 - top));
      L.enemies.push(['z', x, top]);
    }
  },
  // civilians mixed into the crowd
  crowd(r, world, L, x0, x1) {
    let k = 0; for (let x = x0 + 30; x < x1 - 10; x += rint(r, 110, 150)) L.enemies.push([k++ % 2 ? 'c' : 'z', x, 640]);
    L.raise = true;
  },
  // a sealed vault (walls and a lid) reached only through a portal
  vault(r, world, L, x0, x1) {
    const top = rint(r, 320, 400);
    L.blocks.push(Mt(x0, (top + 640) / 2, 26, 640 - top), Mt(x1, (top + 640) / 2, 26, 640 - top), Mt((x0 + x1) / 2, top, x1 - x0 + 26, 26));
    for (let x = x0 + 60; x < x1 - 30; x += rint(r, 70, 100)) L.enemies.push([world === 'red' && r() < 0.25 ? 'b' : 'z', x, 640]);
    L.portals.push([rint(r, 380, 560), rint(r, 220, 400), 180, rint(r, x0 + 50, x1 - 50), top + 50, 90, rint(r, 0, 1)]);
  },
  // a prism splits the shot three ways
  prism(r, world, L, x0, x1) {
    L.blocks.push(P(x0 + 40, rint(r, 320, 520)));
    for (let x = x0 + 150; x < x1 - 10; x += rint(r, 90, 130)) { const top = r() < 0.5 ? 640 : rint(r, 300, 520); if (top < 640) L.blocks.push(S(x, top + 15, 90, 30)); L.enemies.push(['z', x, top]); }
  },
  // a slope with a heavy ball waiting at the top (needs the left region)
  ramp(r, world, L, x0, x1) {
    const h = rint(r, 160, 240), top = 640 - h, w = x1 - x0 - 60;
    L.ground.push([x0 - 90, top, 90, h]);
    L.blocks.push({ m: 'stone', shape: 'tri', x: x0 + w / 2, y: 640 - h / 2, w, h, f: 0.05 });
    L.blocks.push(world === 'town' ? Wd(x0 - 45, top - 30, 60, 60, { shape: 'circle', f: 0.02 }) : S(x0 - 45, top - 35, 70, 70, { shape: 'circle', s: 0, f: 0.05 }));
    L.rampFoot = x0 + w;
  },
};
const WORLD_MODS = {
  neon: [['stack', 'ledges'], ['ledges', 'camp'], ['pillars', 'drop'], ['drop', 'ledges'], ['stack', 'camp'], ['pillars', 'ledges'], ['ledges', 'drop']],
  wild: [['ramp', 'ledges'], ['ledges', 'pillars'], ['stack', 'ledges'], ['ramp', 'camp'], ['pillars', 'camp'], ['ledges', 'stack'], ['drop', 'pillars']],
  town: [['stack', 'camp'], ['ramp', 'camp'], ['crowd', 'drop'], ['stack', 'ledges'], ['ledges', 'camp'], ['pillars', 'drop'], ['crowd', 'stack']],
  grave: [['ledges', 'vault'], ['crowd', 'vault'], ['pillars', 'vault'], ['crowd', 'camp'], ['drop', 'ledges'], ['ledges', 'camp'], ['crowd', 'drop']],
  red: [['prism', 'camp'], ['prism', 'vault'], ['ledges', 'camp'], ['drop', 'camp'], ['crowd', 'vault'], ['prism', 'drop'], ['pillars', 'camp']],
};
const THEMES = { wild: ['forest', 'coast', 'sunset'] }, MOODS = { neon: ['night'], wild: ['day', 'dusk'], town: ['day', 'dusk', 'night'], grave: ['night', 'dusk', 'day'], red: ['dusk', 'night'] };

function candidate(world, seed) {
  const r = mulberry(seed), combo = pick(r, WORLD_MODS[world]);
  const L = { ground: [FLOOR], blocks: [], enemies: [], ropes: [], portals: [], hero: [130, 640], top: 30 };
  const split = rint(r, 780, 860);
  MOD[combo[0]](r, world, L, combo[0] === 'ramp' ? 420 : 440, split - 20);
  MOD[combo[1]](r, world, L, split + 20, 1230);
  if (L.raise || r() < 0.35) { const hy = 400 + rint(r, 0, 4) * 30; L.ground.push([0, hy, 220, 640 - hy]); L.hero = [110, hy]; }
  // a ceiling or overhang to bank shots off (and to hang ropes from)
  if (L.needTop || r() < 0.55) { if (world === 'wild') L.ground.push([380, 0, 900, 44]); else L.blocks.push(Mt(830, 20, 900, 28)); }
  if (r() < 0.35 && combo[0] !== 'ramp' && combo[0] !== 'stack') { const wh = rint(r, 120, 260); L.blocks.push(Mt(400, 640 - wh / 2, 28, wh)); }
  // keep enemies apart (no two standing in each other)
  L.enemies.sort((a, b) => a[2] - b[2] || a[1] - b[1]);
  L.enemies = L.enemies.filter((e, i, a) => !a.slice(0, i).some((o) => o[2] === e[2] && Math.abs(o[1] - e[1]) < 56));
  L.world = world; L.tpl = combo.join('+'); L.seed = seed; L.mood = pick(r, MOODS[world]);
  if (THEMES[world]) L.theme = pick(r, THEMES[world]);
  L.blocks = L.blocks.filter(Boolean); if (!L.ropes.length) delete L.ropes; if (!L.portals.length) delete L.portals;
  delete L.top; delete L.needTop; delete L.raise; delete L.rampFoot;
  L.shots = 3; L.par = 1; L.name = L.tpl + '-' + seed;
  return L;
}


// ---------------- evaluation (worker) ----------------
function core() {
  const ctx = { console, Math, Set, Map, Array, Object, JSON, Infinity }; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['vendor/matter.min.js', 'src/sim.js']) { let c = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (f.includes('matter')) c = 'var module=undefined,exports=undefined,define=undefined;\n' + c; vm.runInContext(c, ctx); }
  return ctx;
}
function evaluate(L) {
  const ctx = core(), Sim = ctx.RRSim;
  // stability: let it settle without a shot
  { const s = new Sim(L); const e0 = s.ents.filter((e) => e.kind === 'enemy').map((e) => [e.body.position.x, e.body.position.y]);
    for (let i = 0; i < 150; i++) { s.step(); s.events.length = 0; }
    const en = s.ents.filter((e) => e.kind === 'enemy');
    if (en.some((e) => !e.alive)) return { ok: false, why: 'enemy dies at rest' };
    if (en.some((e, i) => Math.hypot(e.body.position.x - e0[i][0], e.body.position.y - e0[i][1]) > 14)) return { ok: false, why: 'unstable' };
    if (s.ents.some((e) => e.kind === 'block' && !e.isStatic && !e.removed && e.body.speed > 0.6 && !(e.body.sleepThreshold === Infinity))) return { ok: false, why: 'blocks still moving' };
    if (s.state !== 'ready') return { ok: false, why: 'state ' + s.state }; }
  const play = (plan) => { const sim = new Sim(L); let i = 0, g = 0;
    while (g++ < 7000 && sim.state !== 'won' && sim.state !== 'lost') { if (i < plan.length && sim.canFire() && sim.t >= 90 && (i === 0 || sim.quietSteps > 8 || sim.stepsSinceShot > 300)) { sim.fire(plan[i] * Math.PI / 180); i++; } if (i >= plan.length && sim.canFire() && sim.quietSteps > 90) break; sim.step(); sim.events.length = 0; }
    const dead = sim.ents.filter((e) => e.kind === 'enemy' && e.t !== 'c').map((e, k) => (e.alive ? '' : k)).filter((k) => k !== '').join(',');
    return { won: sim.state === 'won', lost: sim.state === 'lost', dead, kills: dead ? dead.split(',').length : 0 }; };
  const STEP = 1, ANG = []; for (let a = -88; a <= 88; a += STEP) ANG.push(a);
  const widest = (res) => { let best = [0, null], run = 0; res.forEach((r, i) => { if (r.won) { run++; if (run > best[0]) best = [run, ANG[i - ((run - 1) >> 1)]]; } else run = 0; }); return [best[0] * STEP, best[1]]; };
  const r1 = ANG.map((a) => play([a])), wins1 = r1.filter((x) => x.won).length;
  if (wins1 / ANG.length > MAXF) return { ok: false, why: 'trivial', wins1 };
  const [w1, c1] = widest(r1);
  let best = { width: w1, plan: c1 == null ? null : [c1], par: 1 };
  if (w1 < MINW) {
    const runs = []; let s = 0;
    for (let i = 1; i <= ANG.length; i++) if (i === ANG.length || r1[i].dead !== r1[s].dead || r1[i].lost !== r1[s].lost) { if (!r1[s].lost && !r1[s].won && r1[s].kills > 0 && (i - s) * STEP >= MINW) runs.push({ w: (i - s) * STEP, mid: ANG[(s + i - 1) >> 1], kills: r1[s].kills }); s = i; }
    runs.sort((a, b) => b.kills - a.kills || b.w - a.w);
    for (const run of runs.slice(0, 4)) {
      const r2 = ANG.map((a) => play([run.mid, a])), [w2, c2] = widest(r2), width = Math.min(run.w, w2);
      if (c2 != null && width > best.width) best = { width, plan: [run.mid, c2], par: 2 };
      if (best.width >= 4) break;
    }
  }
  if (best.width < MINW) return { ok: false, why: 'too tight', width: best.width };
  return { ok: true, wins1, ...best, enemies: L.enemies.length };
}

if (!isMainThread) { parentPort.on('message', (L) => parentPort.postMessage({ L, r: evaluate(L) })); }
else {
  const world = process.argv[2], count = +process.argv[3] || 40, seed0 = +(process.argv[4] || 1000);
  const todo = []; for (let i = 0; i < count; i++) todo.push(candidate(world, seed0 + i));
  const out = [], why = {}; let done = 0;
  const workers = [0, 1, 2, 3].map(() => new Worker(__filename));
  const feed = (w) => { const L = todo.shift(); if (!L) { w.terminate(); return; } w.postMessage(L); };
  workers.forEach((w) => { w.on('message', ({ L, r }) => { done++; if (r.ok) { L.metrics = r; out.push(L); } else why[r.why] = (why[r.why] || 0) + 1; process.stderr.write(`\r${world}: ${done}/${count} kept ${out.length}   `); feed(w); }); feed(w); });
  const wait = setInterval(() => { if (done >= count) { clearInterval(wait); process.stderr.write('\nrejected: ' + JSON.stringify(why) + '\n'); process.stdout.write(JSON.stringify(out)); process.exit(0); } }, 500);
}
