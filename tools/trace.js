#!/usr/bin/env node
/* Trace one level with given angles: node tools/trace.js <levelNumber> <deg,deg,...> */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ctx = { console, Math, Set, Map, Array, Object, JSON, Infinity }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['vendor/matter.min.js', 'src/sim.js', 'src/levels.js']) {
  let code = fs.readFileSync(path.join(ROOT, f), 'utf8');
  if (f.includes('matter')) code = 'var module=undefined,exports=undefined,define=undefined;\n' + code;
  vm.runInContext(code, ctx, { filename: f });
}
const li = +process.argv[2] - 1, angles = (process.argv[3] || '').split(',').filter(Boolean).map(Number);
const L = ctx.RRLevels.LEVELS[li];
const sim = new ctx.RRSim(L, { recordPaths: true });
let i = 0;
for (let t = 0; t < 2500 && sim.state !== 'won' && sim.state !== 'lost'; t++) {
  if (i < angles.length && sim.canFire() && (sim.quietSteps > 8 || i === 0)) { sim.fire(angles[i] * Math.PI / 180); console.log(`t=${sim.t} FIRE ${angles[i]}`); i++; }
  sim.step();
  for (const ev of sim.events) {
    if (ev.type === 'thud' && ev.v < 5) continue;
    const e = ev.ent ? ` ${ev.ent.kind}/${ev.ent.t || ev.ent.mat}` : '';
    console.log(`t=${sim.t} ${ev.type}${e} ${ev.cause || ev.mat || ev.reason || ''} ${ev.x != null ? `(${ev.x.toFixed(0)},${ev.y.toFixed(0)})` : ''} ${ev.v ? 'v=' + ev.v.toFixed(1) : ''}`);
  }
  sim.events.length = 0;
}
console.log('state', sim.state, 'alive', sim.enemies().filter((e) => e.alive).map((e) => `${e.t}@${e.body.position.x.toFixed(0)},${e.body.position.y.toFixed(0)}`).join(' '));
for (const e of sim.ents) if (e.kind === 'block' && !e.body.isStatic) console.log(' block', e.mat, e.removed ? 'removed' : `${e.body.position.x.toFixed(0)},${e.body.position.y.toFixed(0)} a=${(e.body.angle * 180 / Math.PI).toFixed(0)}`);
console.log('paths', JSON.stringify((sim.paths || []).map((p) => p.map((q) => [q.x | 0, q.y | 0]))));
