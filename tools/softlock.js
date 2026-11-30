#!/usr/bin/env node
/* Soft-lock audit: after a wrong first shot, can the level still be won with the bullets left?
   For every first shot (every 2 deg) that does not win:
   - if it left the world unchanged (nothing moved, broke or died) and enough bullets remain for the level's known
     solution (src/hints.js), it is just a wasted bullet, not a dead end;
   - otherwise search the follow-ups: one more shot (1 deg sweep), and with bullets to spare a third shot after
     the five follow-ups that change the level the most.
   Prints the first-shot angles that leave the level unwinnable. Usage: node tools/softlock.js <levelNumber> */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..');
const ctx = { console, Math, Set, Map, Array, Object, JSON, Infinity }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['vendor/matter.min.js', 'src/sim.js', process.env.LEVELS_FILE || 'src/levels.js', 'src/hints.js']) {
  let c = fs.readFileSync(f.startsWith('/') ? f : path.join(ROOT, f), 'utf8'); if (f.includes('matter')) c = 'var module=undefined,exports=undefined,define=undefined;\n' + c;
  if (f.includes('hints')) c = c.replace('window.RRHints', 'globalThis.RRHints'); vm.runInContext(c, ctx);
}
const L = ctx.RRLevels.LEVELS[+process.argv[2] - 1], need = (ctx.RRHints[L.key] || [1, 1, 1]).length;
function run(plan) {
  const sim = new ctx.RRSim(L); let i = 0, g = 0;
  while (g++ < 8000 && sim.state !== 'won' && sim.state !== 'lost') {
    if (i < plan.length && sim.canFire() && sim.t >= 90 && (i === 0 || sim.quietSteps > 8 || sim.stepsSinceShot > 300)) { sim.fire(plan[i] * Math.PI / 180); i++; }
    if (i >= plan.length && sim.canFire() && sim.quietSteps > 90) break;
    sim.step(); sim.events.length = 0;
  }
  const sig = sim.ents.map((e) => e.removed ? 'x' : (e.kind === 'enemy' && !e.alive) ? 'd' : (e.body.isStatic ? '' : Math.round(e.body.position.x / 6) + ',' + Math.round(e.body.position.y / 6))).join('|') + '|r' + sim.ropes.filter((r) => r.alive).length;
  return { won: sim.state === 'won', lost: sim.state === 'lost', sig, kills: sim.ents.filter((e) => e.kind === 'enemy' && e.t !== 'c' && !e.alive).length };
}
const base = run([]).sig, diff = (a, b) => { const x = a.split('|'), y = b.split('|'); let n = 0; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n++; return n; };
// recovery the way a player does it: after the wrong shot, follow the known solution (hint), re-aiming each shot
// within +-4 deg toward whatever works best, then spend any spare bullets on a full sweep
let clearPlans = {}; try { clearPlans = JSON.parse(fs.readFileSync(path.join(__dirname, 'clear.json'), 'utf8')); } catch (e) {}
function recover(a) {
  const plans = [ctx.RRHints[L.key], clearPlans[L.key] && clearPlans[L.key].plan].filter(Boolean);
  for (const plan of plans) {
    const cur = [a]; let prev = run(cur);
    for (const h of plan) {
      if (cur.length >= L.shots) break;
      let best = null;
      for (let d = -4; d <= 4; d += 0.5) { const r = run(cur.concat([h + d])); if (r.won) return true; if (r.lost) continue; const sc = r.kills * 10 + diff(r.sig, prev.sig); if (!best || sc > best[0] || (sc === best[0] && Math.abs(d) < Math.abs(best[1]))) best = [sc, d, r]; }
      if (!best) break; cur.push(h + best[1]); prev = best[2];
    }
    while (cur.length < L.shots) {
      let best = null;
      for (let b = -80; b <= 80; b += 1) { const r = run(cur.concat([b])); if (r.won) return true; if (r.lost) continue; const sc = r.kills * 10 + diff(r.sig, prev.sig); if (!best || sc > best[0]) best = [sc, b, r]; }
      if (!best || best[0] === 0) break; cur.push(best[1]); prev = best[2];
    }
  }
  return false;
}
let wins = 0, wasted = 0, checked = 0; const dead = [];
for (let a = -80; a <= 80; a += 2) {
  const r1 = run([a]); if (r1.won) { wins++; continue; }
  if (r1.lost) { dead.push(a + '(lost)'); continue; }
  if (r1.sig === base && L.shots - 1 >= need) { wasted++; continue; }
  checked++; let ok = recover(a);
  for (let b = -80; b <= 80 && !ok; b += 1) if (run([a, b]).won) ok = true;
  if (!ok && L.shots >= 3) {
    const cand = []; for (let b = -80; b <= 80; b += 2) { const r = run([a, b]); if (!r.lost) cand.push([r.kills * 10 + diff(r.sig, r1.sig), b]); }
    cand.sort((x, y) => y[0] - x[0]);
    for (const [, b] of cand.slice(0, 5)) { for (let c = -80; c <= 80 && !ok; c += 1) if (run([a, b, c]).won) ok = true; if (ok) break; }
  }
  if (!ok) dead.push(a);
}
console.log(process.argv[2] + ' ' + L.name + ': wins ' + wins + ' | wasted (no change) ' + wasted + ' | changed & checked ' + checked + ' | DEAD ENDS ' + dead.length + (dead.length ? ' at ' + dead.join(' ') : ''));
