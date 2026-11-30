#!/usr/bin/env node
/* Human-aim simulation: plays a level's plan N times with every shot off by a random error of up to +-J degrees
   (a person never hits the exact angle) and reports the win rate. Plans come from tools/clear.json (widest plan),
   falling back to src/hints.js. Usage: node tools/human.js [levelNumber...] [--j=1] [--n=40] [--plan=a,b,c] */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ctx = { console, Math, Set, Map, Array, Object, JSON, Infinity }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['vendor/matter.min.js', 'src/sim.js', 'src/levels.js', 'src/hints.js']) {
  let c = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (f.includes('matter')) c = 'var module=undefined,exports=undefined,define=undefined;\n' + c;
  if (f.includes('hints')) c = c.replace('window.RRHints', 'globalThis.RRHints'); vm.runInContext(c, ctx, { filename: f });
}
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const J = +opt('j', 1), N = +opt('n', 40), fixed = opt('plan', null), pick = args.filter((a) => !a.startsWith('--')).map(Number);
let clear = {}; try { clear = JSON.parse(fs.readFileSync(path.join(__dirname, 'clear.json'), 'utf8')); } catch (e) {}
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
function play(L, plan) {
  const sim = new ctx.RRSim(L); let i = 0, g = 0;
  while (g++ < 8000 && sim.state !== 'won' && sim.state !== 'lost') {
    if (i < plan.length && sim.canFire() && sim.t >= 90 && (i === 0 || sim.quietSteps > 8 || sim.stepsSinceShot > 300)) { sim.fire(plan[i] * Math.PI / 180); i++; }
    if (i >= plan.length && sim.canFire() && sim.quietSteps > 90) break;
    sim.step(); sim.events.length = 0;
  }
  return sim.state === 'won';
}
// smart player: before every shot, look at the situation (replay the shots so far), sweep every angle, and aim at
// the middle of the widest window that wins outright, or else gains the most kills without losing; then miss by
// a random error. This is what a person does with the aim preview.
const STEP = 0.5, ANG = []; for (let a = -180; a < 180; a += STEP) ANG.push(a);
function outcome(L, plan) {
  const sim = new ctx.RRSim(L); let i = 0, g = 0;
  while (g++ < 8000 && sim.state !== 'won' && sim.state !== 'lost') {
    if (i < plan.length && sim.canFire() && sim.t >= 90 && (i === 0 || sim.quietSteps > 8 || sim.stepsSinceShot > 300)) { sim.fire(plan[i] * Math.PI / 180); i++; }
    if (i >= plan.length && sim.canFire() && sim.quietSteps > 90) break;
    sim.step(); sim.events.length = 0;
  }
  return { won: sim.state === 'won', lost: sim.state === 'lost' || sim.civDead, kills: sim.ents.filter((e) => e.kind === 'enemy' && e.t !== 'c' && !e.alive).length };
}
function smart(L) {
  const done = [];
  for (let k = 0; k < L.shots; k++) {
    const res = ANG.map((a) => outcome(L, done.concat([a])));
    const score = (r) => r.won ? 1000 : r.lost ? -1 : r.kills;
    // widest run among the best-scoring outcomes
    let best = null;
    for (const target of [...new Set(res.map(score))].sort((a, b) => b - a)) {
      if (target <= (k ? outcome(L, done).kills : 0) && target < 1000) break;
      let run = 0, bw = 0, bc = null; for (let i = 0; i < res.length; i++) { if (score(res[i]) === target) { run++; if (run > bw) { bw = run; bc = ANG[i - ((run - 1) >> 1)]; } } else run = 0; }
      if (bw * STEP >= 1.5) { best = bc; break; }
      if (best == null) best = bc;
    }
    if (best == null) return false;
    done.push(best + (rnd() * 2 - 1) * J);
    const r = outcome(L, done); if (process.env.DBG) console.log('  shot', k + 1, 'aim', best, '->', JSON.stringify(r)); if (r.won) return true; if (r.lost) return false;
  }
  return false;
}
if (args.includes('--smart')) {
  const NS = +opt('n', 8);
  ctx.RRLevels.LEVELS.forEach((L, i) => {
    if (pick.length && !pick.includes(i + 1)) return;
    let w = 0; for (let k = 0; k < NS; k++) if (smart(L)) w++;
    console.log(String(i + 1).padStart(2), L.name.padEnd(20), 'smart player, +-' + J + 'deg error:', w + '/' + NS, 'cleared', w / NS < 0.75 ? '  <-- HARD' : '');
  });
  process.exit(0);
}
const out = [];
ctx.RRLevels.LEVELS.forEach((L, i) => {
  if (pick.length && !pick.includes(i + 1)) return;
  const c = clear[L.key], plan = fixed ? fixed.split(',').map(Number) : (c && c.plan && c.width >= 1.5 ? c.plan : ctx.RRHints[L.key]);
  if (!plan) { console.log(i + 1, L.name, 'no plan'); return; }
  let w = 0; for (let k = 0; k < N; k++) if (play(L, plan.map((a) => a + (rnd() * 2 - 1) * J))) w++;
  out.push([i + 1, L.name, w / N]);
  console.log(String(i + 1).padStart(2), L.name.padEnd(20), 'plan', JSON.stringify(plan).padEnd(24), 'win rate at +-' + J + 'deg:', Math.round(100 * w / N) + '%', w / N < 0.6 ? '  <-- HARD' : '');
});
if (out.length > 1) console.log('\nunder 60%:', out.filter((r) => r[2] < 0.6).map((r) => r[0] + ' ' + r[1]).join(', ') || 'none');
