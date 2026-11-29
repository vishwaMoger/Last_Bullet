#!/usr/bin/env node
/* Brute-force level solver. Verifies each level can be cleared within par.
   Usage: node tools/solve.js [levelIndex|all] [--step=0.5] [--json=out.json]
*/
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const ROOT = path.join(__dirname, '..');
function loadCore() {
  const ctx = { console, Math, Set, Map, Array, Object, JSON, Infinity };
  ctx.globalThis = ctx; ctx.window = undefined;
  vm.createContext(ctx);
  for (const f of ['vendor/matter.min.js', 'src/sim.js', 'src/levels.js']) {
    let code = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (f.includes('matter')) code = code.replace(/^/, 'var module=undefined,exports=undefined,define=undefined;\n');
    vm.runInContext(code, ctx, { filename: f });
  }
  if (!ctx.Matter) ctx.Matter = ctx.window && ctx.window.Matter;
  return ctx;
}

function play(core, level, angles, opts) {
  const Sim = core.RRSim;
  const sim = new Sim(level, { recordPaths: true });
  let i = 0, guard = 0;
  while (guard++ < 4000) {
    if (sim.state === 'won' || sim.state === 'lost') break;
    if (i < angles.length && sim.canFire() && (sim.quietSteps > 8 || sim.stepsSinceShot > 300 || i === 0)) { sim.fire(angles[i] * Math.PI / 180); i++; }
    if (i >= angles.length && sim.state === 'ready' && opts && opts.early && sim.quietSteps > 60 && sim.wonTimer < 0 && sim.lostTimer < 0) break;
    sim.step();
  }
  const en = sim.enemies();
  return {
    state: sim.state, kills: en.filter((e) => !e.alive && e.t !== 'c').length, total: en.filter((e) => e.t !== 'c').length,
    civDead: sim.civDead, paths: sim.paths || [], angles,
  };
}

function sweep(core, level, prefix, step, from, to) {
  const out = [];
  for (let a = from; a < to; a += step) {
    const r = play(core, level, prefix.concat([+a.toFixed(3)]), { early: true });
    out.push({ a: +a.toFixed(3), kills: r.kills, civ: r.civDead, won: r.state === 'won' });
  }
  return out;
}

if (!isMainThread) {
  const core = loadCore();
  const { li, prefix, step, from, to } = workerData;
  parentPort.postMessage(sweep(core, core.RRLevels.LEVELS[li], prefix, step, from, to));
  return;
}

function parSweep(li, prefix, step, lo = -180, hi = 180) {
  const N = 4, span = (hi - lo) / N;
  return Promise.all([...Array(N)].map((_, k) => new Promise((res, rej) => {
    const w = new Worker(__filename, { workerData: { li, prefix, step, from: lo + k * span, to: lo + (k + 1) * span } });
    w.on('message', res); w.on('error', rej);
  }))).then((parts) => parts.flat());
}

function clusters(rows, minKills) {
  // pick distinct promising angles: local maxima of kills, no civ deaths
  const good = rows.filter((r) => !r.civ && r.kills >= minKills);
  const out = [];
  for (const r of good) if (!out.some((o) => Math.abs(o.a - r.a) < 2.5 && o.kills >= r.kills)) out.push(r);
  return out.sort((a, b) => b.kills - a.kills);
}

async function solveLevel(core, li, step) {
  const L = core.RRLevels.LEVELS[li];
  const t0 = Date.now();
  const res = { li, name: L.name, par: L.par, shots: L.shots, oneShotWins: 0, best: null, minShots: null };
  const maxDepth = Math.min(L.shots, L.par + 1);
  // iterative deepening beam search over shot sequences
  let beam = [{ prefix: [], kills: 0 }];
  for (let depth = 1; depth <= maxDepth && !res.best; depth++) {
    const next = [];
    for (const node of beam) {
      const rows = await parSweep(li, node.prefix, depth === 1 ? step : step * 2);
      const wins = rows.filter((r) => r.won && !r.civ);
      if (depth === 1) { res.oneShotWins = wins.length; res.firstCandidates = clusters(rows, 1).slice(0, 6).map((f) => `${f.a}:${f.kills}`); }
      if (wins.length) { res.minShots = depth; res.best = node.prefix.concat([wins[(wins.length / 2) | 0].a]); res.winCount = wins.length; break; }
      for (const c of clusters(rows, node.kills + 1).slice(0, depth === 1 ? 6 : 3)) next.push({ prefix: node.prefix.concat([c.a]), kills: c.kills });
    }
    beam = next.sort((x, y) => y.kills - x.kills).slice(0, 6);
  }
  res.secs = ((Date.now() - t0) / 1000).toFixed(1);
  res.verdict = res.minShots == null ? 'UNSOLVED' : res.minShots < L.par ? 'EASIER' : res.minShots === L.par ? 'OK' : 'HARDER';
  if (res.best) res.paths = play(core, L, res.best).paths;
  return res;
}

(async () => {
  const core = loadCore();
  const arg = process.argv[2] || 'all';
  const step = +((process.argv.find((a) => a.startsWith('--step=')) || '--step=0.5').split('=')[1]);
  const jsonOut = (process.argv.find((a) => a.startsWith('--json=')) || '').split('=')[1];
  const ids = arg === 'all' ? core.RRLevels.LEVELS.map((_, i) => i) : arg.split(',').map(Number);
  const all = {};
  for (const li of ids) {
    const r = await solveLevel(core, li, step);
    all[li] = r;
    console.log(`${String(li + 1).padStart(2)} ${r.name.padEnd(18)} par ${r.par}/${r.shots}  min=${r.minShots}  ${r.verdict.padEnd(8)} 1-shot wins:${r.oneShotWins}  best=${JSON.stringify(r.best)}  ${r.firstCandidates ? 'cands=' + r.firstCandidates.join(',') : ''} (${r.secs}s)`);
  }
  if (jsonOut) {
    let prev = {}; try { prev = JSON.parse(fs.readFileSync(jsonOut, 'utf8')); } catch (e) { /* fresh */ }
    fs.writeFileSync(jsonOut, JSON.stringify(Object.assign(prev, all), null, 1));
  }
})();
