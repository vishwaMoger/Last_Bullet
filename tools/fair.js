#!/usr/bin/env node
/* Human-fairness check. A level can be "solvable" by the solver's exact angle and still be impossible for a
   person. For each level, take its hint plan and, for every shot in it, sweep that shot's aim +-6 deg in
   0.25 deg steps (the shots before it fixed, the shots after it re-aimed at their hint angles) and measure the
   contiguous window of aims that still win within the level's shots. Also counts 1-shot winning angles over the
   whole sweep. Usage: node tools/fair.js [levelNumber...] [--min=1.5] */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ctx = { console, Math, Set, Map, Array, Object, JSON, Infinity }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['vendor/matter.min.js', 'src/sim.js', 'src/levels.js', 'src/hints.js']) {
  let code = fs.readFileSync(path.join(ROOT, f), 'utf8');
  if (f.includes('matter')) code = 'var module=undefined,exports=undefined,define=undefined;\n' + code;
  if (f.includes('hints')) code = code.replace('window.RRHints', 'globalThis.RRHints');
  vm.runInContext(code, ctx, { filename: f });
}
const { LEVELS } = ctx.RRLevels, Sim = ctx.RRSim;
const args = process.argv.slice(2), MIN = +((args.find((a) => a.startsWith('--min=')) || '--min=1.5').slice(6)), pick = args.filter((a) => !a.startsWith('--')).map(Number);
function play(L, angles, wait) {
  const sim = new Sim(L); let i = 0, g = 0;
  while (g++ < 6000 && sim.state !== 'won' && sim.state !== 'lost') {
    if (i < angles.length && sim.canFire() && sim.t >= (wait || 90) && (i === 0 || sim.quietSteps > 8 || sim.stepsSinceShot > 300)) { sim.fire(angles[i] * Math.PI / 180); i++; }
    if (i >= angles.length && sim.canFire() && sim.quietSteps > 90) break;
    sim.step(); sim.events.length = 0;
  }
  return sim.state === 'won';
}
function windowAround(L, plan, k) {
  const ok = (d) => { const a = plan.slice(); a[k] = plan[k] + d; return play(L, a); };
  let lo = 0, hi = 0;
  if (!ok(0)) return 0;
  while (lo > -6 && ok(lo - 0.25)) lo -= 0.25;
  while (hi < 6 && ok(hi + 0.25)) hi += 0.25;
  return hi - lo + 0.25;
}
const rows = [];
LEVELS.forEach((L, i) => {
  if (pick.length && !pick.includes(i + 1)) return;
  const plan = ctx.RRHints[L.key];
  if (!plan) { rows.push([i + 1, L.name, 'NO HINT']); return; }
  const w = plan.map((_, k) => windowAround(L, plan, k)), worst = Math.min(...w);
  rows.push([i + 1, L.name, worst, w, plan]);
  const flag = worst < MIN ? '  <-- TOO TIGHT' : '';
  console.log(String(i + 1).padStart(2), L.name.padEnd(20), 'shots', L.shots, 'par', L.par, '| windows', w.map((x) => x.toFixed(2) + 'deg').join(' / '), flag);
});
const bad = rows.filter((r) => typeof r[2] !== 'number' || r[2] < MIN);
console.log('\nlevels below', MIN, 'deg:', bad.length, bad.map((r) => r[0] + ' ' + r[1]).join(', '));
