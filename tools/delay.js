#!/usr/bin/env node
/* Fire-time robustness: does each level's hint still win if the player waits before shooting?
   A real player fires after the intro, never at step 0. Usage: node tools/delay.js [levelNumber...] */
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
const { LEVELS } = ctx.RRLevels, Sim = ctx.RRSim, DELAYS = [60, 75, 90, 105, 120, 150, 200, 300, 400] // the game blocks shots during the ~0.9 s intro;
function run(L, angles, wait) {
  const sim = new Sim(L); let i = 0, g = 0;
  while (g++ < 5000 && sim.state !== 'won' && sim.state !== 'lost') {
    if (i < angles.length && sim.canFire() && sim.t >= wait && (i === 0 || sim.quietSteps > 8 || sim.stepsSinceShot > 300)) { sim.fire(angles[i] * Math.PI / 180); i++; }
    sim.step(); sim.events.length = 0;
  }
  return sim.state === 'won' ? (sim.shotsUsed <= L.par ? 'W' : 'w') : 'x';
}
const pick = process.argv.slice(2).map(Number);
let bad = 0;
LEVELS.forEach((L, i) => {
  if (pick.length && !pick.includes(i + 1)) return;
  const a = ctx.RRHints[L.key]; if (!a) { console.log(i + 1, L.name, 'no hint'); return; }
  const r = DELAYS.map((d) => run(L, a, d)).join('');
  if (r.includes('x')) bad++; // w = won above par (a forgiving hint plan): fine; x = lost
  if (pick.length || r.includes('x')) console.log(String(i + 1).padStart(2), L.name.padEnd(20), 'delays', DELAYS.join('/'), '→', r);
});
console.log('levels that can LOSE depending on fire time:', bad);
