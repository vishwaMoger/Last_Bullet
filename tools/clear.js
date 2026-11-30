#!/usr/bin/env node
/* Human clearability: for every level, the WIDEST way to win, not just any way.
   1-shot: the first shot is swept over -180..180 deg in 0.5 deg steps; the widest contiguous winning window counts.
   2-shot: first shots are grouped into contiguous runs with the same set of kills; for the most stable runs the
   second shot is swept from the run's middle. A plan's width is the narrower of its two windows.
   Prints each level's best width and plan; writes tools/clear.json. Usage: node tools/clear.js [levelNumber...] */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const ROOT = path.join(__dirname, '..');
function core() {
  const ctx = { console, Math, Set, Map, Array, Object, JSON, Infinity }; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['vendor/matter.min.js', 'src/sim.js', 'src/levels.js']) {
    let c = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (f.includes('matter')) c = 'var module=undefined,exports=undefined,define=undefined;\n' + c;
    vm.runInContext(c, ctx, { filename: f });
  }
  return ctx;
}
const STEP = 0.5, ANG = []; for (let a = -180; a < 180; a += STEP) ANG.push(a);
function play(ctx, L, plan) {
  const sim = new ctx.RRSim(L); let i = 0, g = 0;
  while (g++ < 7000 && sim.state !== 'won' && sim.state !== 'lost') {
    if (i < plan.length && sim.canFire() && sim.t >= 90 && (i === 0 || sim.quietSteps > 8 || sim.stepsSinceShot > 300)) { sim.fire(plan[i] * Math.PI / 180); i++; }
    if (i >= plan.length && sim.canFire() && sim.quietSteps > 90) break;
    sim.step(); sim.events.length = 0;
  }
  const dead = sim.ents.filter((e) => e.kind === 'enemy' && e.t !== 'c').map((e, k) => e.alive ? '' : k).filter((k) => k !== '').join(','); // index in the level, not the global id
  return { won: sim.state === 'won', dead, kills: dead ? dead.split(',').length : 0, lost: sim.state === 'lost' };
}
// widest contiguous run (wrapping at +-180) of angles where pred(result) holds; returns [width, centre]
function widest(res, pred) {
  const n = res.length, ok = res.map(pred); if (ok.every(Boolean)) return [360, 0];
  let best = [0, null], start = ok.findIndex((v) => !v);
  for (let k = 1, run = 0; k <= n; k++) { const i = (start + k) % n; if (ok[i]) { run++; if (run * STEP > best[0]) best = [run * STEP, ANG[(i - Math.floor((run - 1) / 2) + n) % n]]; } else run = 0; }
  return best;
}
function level(li) {
  const ctx = core(), L = ctx.RRLevels.LEVELS[li];
  const r1 = ANG.map((a) => play(ctx, L, [a]));
  const [w1, c1] = widest(r1, (r) => r.won);
  let best = { width: w1, plan: c1 == null ? null : [c1], shots: 1 };
  if (L.shots >= 2 && w1 < 3) {
    // stable first shots: contiguous runs with the same kills, not lost
    const runs = []; let s = 0;
    for (let i = 1; i <= ANG.length; i++) if (i === ANG.length || r1[i].dead !== r1[s].dead || r1[i].lost !== r1[s].lost) { if (!r1[s].lost && !r1[s].won && r1[s].kills > 0) runs.push({ w: (i - s) * STEP, mid: ANG[(s + i - 1) >> 1], kills: r1[s].kills }); s = i; }
    runs.sort((a, b) => b.kills - a.kills || b.w - a.w);
    for (const run of runs.slice(0, 6)) {
      if (Math.min(run.w, 360) <= best.width) continue;
      const r2 = ANG.map((a) => play(ctx, L, [run.mid, a]));
      const [w2, c2] = widest(r2, (r) => r.won), width = Math.min(run.w, w2);
      if (c2 != null && width > best.width) best = { width, plan: [run.mid, c2], shots: 2 };
    }
  }
  if (L.shots >= 3 && best.width < 2) {
    // 3-shot plans: two stable shots, then sweep the third (beam of the most productive two-shot states)
    const runsOf = (res) => { const out = []; let s = 0; for (let i = 1; i <= ANG.length; i++) if (i === ANG.length || res[i].dead !== res[s].dead || res[i].lost !== res[s].lost) { if (!res[s].lost && !res[s].won && res[s].kills > 0) out.push({ w: (i - s) * STEP, mid: ANG[(s + i - 1) >> 1], kills: res[s].kills }); s = i; } return out.sort((a, b) => b.kills - a.kills || b.w - a.w); };
    const first = runsOf(r1).filter((r) => r.w >= 2).slice(0, 3);
    for (const f of first) {
      const r2 = ANG.map((a) => play(ctx, L, [f.mid, a]));
      for (const sec of runsOf(r2).filter((r) => r.w >= 2 && r.kills > f.kills).slice(0, 3)) {
        if (Math.min(f.w, sec.w) <= best.width) continue;
        const r3 = ANG.map((a) => play(ctx, L, [f.mid, sec.mid, a]));
        const [w3, c3] = widest(r3, (r) => r.won), width = Math.min(f.w, sec.w, w3);
        if (c3 != null && width > best.width) best = { width, plan: [f.mid, sec.mid, c3], shots: 3 };
      }
      if (best.width >= 3) break;
    }
  }
  return { li, name: L.name, key: L.key, shots: L.shots, par: L.par, planShots: best.shots, ...best, shots: L.shots };
}
if (!isMainThread) { parentPort.postMessage(level(workerData.li)); }
else {
  const pick = process.argv.slice(2).map(Number).filter(Boolean), ctx = core(), N = ctx.RRLevels.LEVELS.length;
  const todo = [...Array(N).keys()].filter((i) => !pick.length || pick.includes(i + 1)), out = [];
  let active = 0;
  const next = () => new Promise((done) => {
    const pump = () => {
      while (active < 4 && todo.length) {
        const li = todo.shift(); active++;
        const w = new Worker(__filename, { workerData: { li } });
        w.on('message', (r) => { out.push(r); console.log(String(r.li + 1).padStart(2), r.name.padEnd(20), 'best width', String(r.width).padStart(5), 'deg', r.planShots + '-shot plan', JSON.stringify(r.plan), r.width < 1.5 ? '  <-- TOO TIGHT' : ''); });
        w.on('exit', () => { active--; if (!todo.length && !active) done(); else pump(); });
      }
    };
    pump();
  });
  next().then(() => {
    out.sort((a, b) => a.li - b.li);
    const file = path.join(__dirname, 'clear.json'); let prev = {}; try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
    for (const r of out) prev[r.key] = r; fs.writeFileSync(file, JSON.stringify(prev, null, 1));
    const bad = out.filter((r) => r.width < 1.5); console.log('\nbelow 1.5 deg:', bad.length, bad.map((r) => (r.li + 1) + ' ' + r.name).join(', '));
  });
}
