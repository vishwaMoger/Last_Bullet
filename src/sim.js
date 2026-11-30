/* Ricochet Rangers — core simulation (no DOM). Runs in the browser and in Node (solver). */
(function (global) {
  'use strict';
  const M = global.Matter;
  const { Engine, Bodies, Body, Composite, Constraint, Events, Sleeping } = M;

  const W = 1280, H = 720, DT = 1000 / 60, Sim_SHOULDER = 82;
  const CFG = {
    bulletSpeed: 19,      // px per step
    maxBounces: 14,
    bulletLife: 480,      // steps
    crush: 3.6,           // relative px/step needed for a falling block to squash an enemy
    fallKill: 9,          // enemy hitting static ground this fast dies
    blastR: 175,
    enemyW: 42, enemyH: 84,
    portalLen: 96,
  };

  const MAT = {
    ground: { density: 0.004, friction: 1, restitution: 0, stat: true, ric: 'stone' },
    stone: { density: 0.0024, friction: 0.9, restitution: 0.02, stat: true, ric: 'stone' },
    metal: { density: 0.004, friction: 0.45, restitution: 0.05, stat: true, ric: 'metal' },
    wood: { density: 0.0011, friction: 0.8, restitution: 0.04, stat: false, ric: 'wood' },
    glass: { density: 0.0014, friction: 0.35, restitution: 0.02, stat: false, ric: 'glass' },
    tnt: { density: 0.0011, friction: 0.7, restitution: 0.02, stat: false, ric: 'wood' },
    prism: { density: 0.002, friction: 0.5, restitution: 0, stat: true, ric: 'glass' },
  };

  function segT(px, py, rx, ry, qx, qy, sx, sy) {
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-9) return -1;
    const qpx = qx - px, qpy = qy - py;
    const t = (qpx * sy - qpy * sx) / den;
    const u = (qpx * ry - qpy * rx) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return -1;
    return t;
  }

  let uid = 1;

  class Sim {
    constructor(level, opts) {
      opts = opts || {};
      this.L = level;
      this.recordPaths = !!opts.recordPaths;
      this.t = 0;
      this.events = [];
      this.ents = [];
      this.ropes = [];
      this.portals = [];
      this.bullets = [];
      this._spawned = [];
      this.pendingBooms = [];
      this.shotsLeft = level.shots;
      this.shotsUsed = 0;
      this.state = 'ready';
      this.civDead = false;
      this.wonTimer = -1; this.lostTimer = -1; this.loseReason = '';
      this.quietSteps = 0;
      this.stepsSinceShot = 0;
      this.shotKills = 0;
      const engine = this.engine = Engine.create({ enableSleeping: true });
      engine.gravity.y = 1;
      engine.positionIterations = 10;
      engine.velocityIterations = 8;
      this.world = engine.world;
      this.hero = { x: level.hero[0], y: level.hero[1], face: 1, aim: -0.15 };
      this._build(level);
      this._collisions = [];
      Events.on(engine, 'collisionStart', (e) => {
        // snapshot velocities now: by the end of Engine.update the solver has already absorbed the impact
        for (const p of e.pairs) {
          const A = p.bodyA.parent, B = p.bodyB.parent, sup = p.collision.supports && p.collision.supports[0];
          this._collisions.push({ A, B, n: { x: p.collision.normal.x, y: p.collision.normal.y }, vA: { x: A.velocity.x, y: A.velocity.y }, vB: { x: B.velocity.x, y: B.velocity.y }, sx: sup ? sup.x : A.position.x, sy: sup ? sup.y : A.position.y });
        }
      });
      // let stacks settle before the player sees the level
      const warm = opts.warm == null ? 45 : opts.warm;
      for (let i = 0; i < warm; i++) { Engine.update(engine, DT); this._collisions.length = 0; }
      this.events.length = 0;
      this.t = 0;
    }

    _add(ent) { ent.id = uid++; ent.body.plugin.ent = ent; this.ents.push(ent); Composite.add(this.world, ent.body); return ent; }

    _build(L) {
      for (const g of (L.ground || [])) {
        const [x, y, w, h] = g;
        const body = Bodies.rectangle(x + w / 2, y + h / 2, w, h, { isStatic: true, friction: 1, label: 'ground' });
        this._add({ kind: 'ground', mat: 'ground', shape: 'rect', w, h, body, deco: g[4] || 0 });
      }
      (L.blocks || []).forEach((b, i) => {
        const mat = MAT[b.m];
        const isStatic = b.s != null ? !!b.s : mat.stat;
        const shape = b.shape || 'rect';
        const o = { isStatic, density: mat.density, friction: b.f != null ? b.f : mat.friction, restitution: mat.restitution, frictionAir: 0.004, label: b.m, chamfer: shape === 'rect' && !isStatic ? { radius: 2 } : undefined };
        let body, off = { x: 0, y: 0 };
        const w = b.w || 70, h = b.h || 70;
        if (shape === 'circle') body = Bodies.circle(b.x, b.y, w / 2, o, 24);
        else if (shape === 'tri') {
          // right triangle inside the w*h box; right angle bottom-left (fx flips it to bottom-right)
          const vs = b.fx ? [{ x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }] : [{ x: 0, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
          const cx = b.fx ? 2 * w / 3 : w / 3, cy = 2 * h / 3;
          off = { x: w / 2 - cx, y: h / 2 - cy }; // from centroid to box centre (unrotated)
          body = Bodies.fromVertices(b.x - off.x, b.y - off.y, [vs], o);
          Body.setPosition(body, { x: b.x - off.x, y: b.y - off.y });
        } else body = Bodies.rectangle(b.x, b.y, w, h, o);
        if (b.a) Body.setAngle(body, b.a * Math.PI / 180);
        if (b.f != null && !isStatic) body.sleepThreshold = Infinity; // slick rollers (boulders) never doze off mid-slope
        this._add({ kind: 'block', mat: b.m, shape, w, h, fx: !!b.fx, off, body, idx: i, isStatic, hp: 1 });
      });
      for (const e of (L.enemies || [])) {
        const [t, x, y] = e;
        const big = t === 'b', ew = big ? 70 : CFG.enemyW, eh = big ? 136 : CFG.enemyH;
        const body = Bodies.rectangle(x, y - eh / 2, ew, eh, {
          density: t === 'r' ? 0.003 : big ? 0.0025 : 0.0018, friction: 0.9, frictionStatic: 1, restitution: 0, chamfer: { radius: big ? 18 : 12 }, label: 'enemy', frictionAir: 0.01,
        });
        const ent = this._add({ kind: 'enemy', t, alive: true, body, w: ew, h: eh, hp: big ? 3 : 1, maxHp: big ? 3 : 1, face: x < this.hero.x ? 1 : -1, seed: Math.random() * 10 });
        ent.inertia = body.inertia;
        Body.setInertia(body, Infinity);
      }
      for (const r of (L.ropes || [])) {
        const ent = this.ents.find((e) => e.kind === 'block' && e.idx === r[2]);
        const pb = r[3] ? { x: r[3][0], y: r[3][1] } : { x: 0, y: -ent.h / 2 };
        const c = Constraint.create({ pointA: { x: r[0], y: r[1] }, bodyB: ent.body, pointB: pb, stiffness: 0.95, damping: 0.02 });
        Composite.add(this.world, c);
        this.ropes.push({ c, alive: true, ent });
      }
      for (const p of (L.portals || [])) {
        const mk = (x, y, a) => { const r = a * Math.PI / 180; return { x, y, nx: Math.cos(r), ny: Math.sin(r), tx: -Math.sin(r), ty: Math.cos(r), ang: r }; };
        const A = mk(p[0], p[1], p[2]), B = mk(p[3], p[4], p[5]);
        A.other = B; B.other = A; A.color = B.color = p[6] || 0;
        this.portals.push(A, B);
      }
    }

    // rewarded continue: one more bullet after running dry (never after a civilian was hit)
    revive() {
      if (this.state !== 'lost' || this.loseReason === 'civ') return false;
      this.state = 'ready'; this.shotsLeft += 1; this.lostTimer = -1; this.loseReason = ''; this.quietSteps = 0; this.stepsSinceShot = 0;
      return true;
    }

    enemies() { return this.ents.filter((e) => e.kind === 'enemy'); }
    aliveTargets() { return this.ents.filter((e) => e.kind === 'enemy' && e.alive && e.t !== 'c').length; }

    muzzle(angle) {
      const px = this.hero.x, py = this.hero.y - Sim_SHOULDER;
      return { x: px + Math.cos(angle) * 44, y: py + Math.sin(angle) * 44, px, py };
    }

    canFire() { return this.state === 'ready' && this.shotsLeft > 0 && this.bullets.length === 0; }

    fire(angle) {
      if (!this.canFire()) return false;
      this.hero.aim = angle;
      this.hero.face = Math.cos(angle) >= 0 ? 1 : -1;
      const m = this.muzzle(angle);
      this.bullets.push({ x: m.x, y: m.y, dx: Math.cos(angle), dy: Math.sin(angle), bounces: 0, life: 0, pierced: new Set(), trail: [{ x: m.x, y: m.y }], alive: true, portals: 0, skip: 0, skipT: 0, path: this.recordPaths ? [{ x: m.x, y: m.y }] : null });
      this.shotsLeft--; this.shotsUsed++;
      this.state = 'flying';
      this.stepsSinceShot = 0; this.shotKills = 0; this.shotBooms = 0;
      this.events.push({ type: 'shot', x: m.x, y: m.y, a: angle });
      return true;
    }

    /** First-segment preview for the aim line: returns points until first hit. */
    preview(angle, maxLen) {
      const m = this.muzzle(angle);
      const hit = this._cast(m.x, m.y, Math.cos(angle), Math.sin(angle), maxLen || 2000, null);
      const len = hit ? hit.t * (maxLen || 2000) : (maxLen || 2000);
      const out = { x0: m.x, y0: m.y, x1: m.x + Math.cos(angle) * len, y1: m.y + Math.sin(angle) * len, hit };
      // the first ricochet (walls, wood, metal, stone): where a bank shot goes next, so it can be aimed on purpose
      if (hit && hit.kind === 'body' && hit.ent.kind !== 'enemy' && !['glass', 'tnt', 'prism'].includes(hit.ent.mat)) {
        let dx = Math.cos(angle), dy = Math.sin(angle); const d = dx * hit.nx + dy * hit.ny; dx -= 2 * d * hit.nx; dy -= 2 * d * hit.ny;
        const L2 = 420, sx = out.x1 + hit.nx * 0.6, sy = out.y1 + hit.ny * 0.6, h2 = this._cast(sx, sy, dx, dy, L2, null);
        const l2 = h2 ? h2.t * L2 : L2; out.bounce = { x0: sx, y0: sy, x1: sx + dx * l2, y1: sy + dy * l2, full: !h2 };
      }
      return out;
    }

    // ---------- raycast against bodies, ropes and portals ----------
    _cast(x, y, dx, dy, len, bullet) {
      const rx = dx * len, ry = dy * len;
      const minx = Math.min(x, x + rx) - 2, maxx = Math.max(x, x + rx) + 2, miny = Math.min(y, y + ry) - 2, maxy = Math.max(y, y + ry) + 2;
      let best = null;
      for (const ent of this.ents) {
        if (ent.removed) continue;
        if (ent.kind === 'enemy' && (!ent.alive || (bullet && bullet.pierced.has(ent.id)))) continue;
        if (bullet && bullet.skipT > 0 && bullet.skip === ent.id) continue;
        const body = ent.body, bb = body.bounds;
        if (bb.max.x < minx || bb.min.x > maxx || bb.max.y < miny || bb.min.y > maxy) continue;
        const parts = body.parts.length > 1 ? body.parts.slice(1) : [body];
        for (const part of parts) {
          const vs = part.vertices, n = vs.length, cx = part.position.x, cy = part.position.y;
          for (let i = 0; i < n; i++) {
            const a = vs[i], b = vs[(i + 1) % n];
            const ex = b.x - a.x, ey = b.y - a.y;
            let nx = ey, ny = -ex; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
            if ((a.x + b.x) / 2 * nx - cx * nx + (a.y + b.y) / 2 * ny - cy * ny < 0) { nx = -nx; ny = -ny; }
            if (dx * nx + dy * ny >= 0) continue; // only entering faces
            const t = segT(x, y, rx, ry, a.x, a.y, ex, ey);
            if (t >= 0 && t > 1e-7 && (!best || t < best.t)) best = { t, ent, nx, ny, kind: 'body' };
          }
        }
      }
      for (const r of this.ropes) {
        if (!r.alive) continue;
        const c = r.c, bx = c.bodyB.position.x + c.pointB.x, by = c.bodyB.position.y + c.pointB.y;
        const t = segT(x, y, rx, ry, c.pointA.x, c.pointA.y, bx - c.pointA.x, by - c.pointA.y);
        if (t > 1e-7 && (!best || t < best.t)) best = { t, rope: r, kind: 'rope' };
      }
      for (const p of this.portals) {
        if (dx * p.nx + dy * p.ny >= 0) continue;
        const hl = CFG.portalLen / 2;
        const t = segT(x, y, rx, ry, p.x - p.tx * hl, p.y - p.ty * hl, p.tx * CFG.portalLen, p.ty * CFG.portalLen);
        if (t > 1e-7 && (!best || t < best.t)) best = { t, portal: p, kind: 'portal' };
      }
      return best;
    }

    _wake(body) { if (body.isSleeping) Sleeping.set(body, false); }
    // when something is removed, whatever was resting on or against it must not stay frozen in mid-air
    _wakeNear(body, pad) {
      // wake sleepers near the removed body, then spread through whatever they touch (a stack or a queue wakes as one)
      const near = (a, q, p) => q.max.x > a.min.x - p && q.min.x < a.max.x + p && q.max.y > a.min.y - p && q.min.y < a.max.y + p;
      const queue = [{ b: body.bounds, p: pad || 40 }];
      const seen = new Set([body]);
      for (let n = 0; n < queue.length && n < 60; n++) {
        const { b, p } = queue[n];
        for (const o of this.ents) {
          if (o.removed || seen.has(o.body) || o.body.isStatic) continue;
          if (near(b, o.body.bounds, p)) { seen.add(o.body); this._wake(o.body); queue.push({ b: o.body.bounds, p: 4 }); }
        }
      }
    }

    _impulse(body, px, py, jx, jy) {
      if (body.isStatic) return;
      this._wake(body);
      const m = body.mass;
      Body.setVelocity(body, { x: body.velocity.x + jx / m, y: body.velocity.y + jy / m });
      if (body.inertia !== Infinity) {
        const rx = px - body.position.x, ry = py - body.position.y;
        Body.setAngularVelocity(body, body.angularVelocity + (rx * jy - ry * jx) / body.inertia);
      }
    }

    kill(ent, cause, dx, dy, bl) {
      if (!ent.alive) return;
      ent.hp = 0;
      ent.alive = false; ent.cause = cause; ent.deadAt = this.t;
      const b = ent.body;
      // the enemy shatters: its body leaves the physics world (the renderer flings the fragments)
      ent.removed = true; Composite.remove(this.world, b); this._wakeNear(b);
      if (ent.t === 'c') { this.civDead = true; }
      else this.shotKills++;
      this.events.push({ type: 'kill', ent, cause, x: b.position.x, y: b.position.y, dx: dx || 0, dy: dy || 0, vx: b.velocity.x, vy: b.velocity.y, n: this.shotKills, bounces: bl ? bl.bounces : 0, portals: bl ? bl.portals : 0 });
    }

    shatter(ent) {
      if (ent.removed) return;
      ent.removed = true;
      Composite.remove(this.world, ent.body);
      this._wakeNear(ent.body);
      this._dropRopes(ent);
      this.events.push({ type: 'glass', ent, x: ent.body.position.x, y: ent.body.position.y, w: ent.w, h: ent.h, a: ent.body.angle });
    }

    _dropRopes(ent) {
      for (const r of this.ropes) if (r.alive && r.ent === ent) { r.alive = false; Composite.remove(this.world, r.c); }
    }

    explode(ent, delay) {
      if (ent.removed || ent.fused) return;
      ent.fused = true;
      this.pendingBooms.push({ ent, at: this.t + (delay || 0) });
    }

    _boom(ent) {
      if (ent.removed) return;
      ent.removed = true;
      const cx = ent.body.position.x, cy = ent.body.position.y;
      Composite.remove(this.world, ent.body);
      this._wakeNear(ent.body);
      this._dropRopes(ent);
      this.shotBooms++;
      this.events.push({ type: 'boom', x: cx, y: cy, n: this.shotBooms });
      const R = CFG.blastR;
      for (const o of this.ents) {
        if (o.removed || o === ent) continue;
        const b = o.body;
        const dx = b.position.x - cx, dy = b.position.y - cy, d = Math.hypot(dx, dy) || 1;
        if (d > R + Math.max(o.w || 0, o.h || 0) / 2) continue;
        const f = Math.max(0, 1 - d / (R + 40));
        const ux = dx / d, uy = dy / d;
        if (o.kind === 'enemy') {
          if (d < R * 0.95 && o.alive) {
            if (o.t === 'b' && o.hp > 2) { o.hp -= 2; o.hitAt = this.t; this.events.push({ type: 'bosshit', ent: o, x: b.position.x, y: b.position.y - 40, hp: o.hp }); }
            else this.kill(o, 'boom', ux * 1.5, uy * 1.5 - 0.5);
          }
          this._impulse(b, b.position.x, b.position.y, ux * f * 14 * b.mass, (uy - 0.5) * f * 14 * b.mass);
        } else if (o.mat === 'tnt') this.explode(o, 7);
        else if (o.mat === 'glass' && d < R * 0.8) this.shatter(o);
        else if (!b.isStatic) {
          const dv = 15 * f / Math.sqrt(Math.max(1, b.mass / 6));
          this._impulse(b, b.position.x - ux * 6, b.position.y - uy * 6, ux * dv * b.mass, (uy - 0.35) * dv * b.mass);
        }
      }
    }

    _stepBullet(bl) {
      let remaining = CFG.bulletSpeed;
      let guard = 0;
      while (remaining > 1e-4 && bl.alive && guard++ < 12) {
        const hit = this._cast(bl.x, bl.y, bl.dx, bl.dy, remaining, bl);
        if (!hit) { bl.x += bl.dx * remaining; bl.y += bl.dy * remaining; break; }
        const d = hit.t * remaining;
        const hx = bl.x + bl.dx * d, hy = bl.y + bl.dy * d;
        remaining -= d;
        bl.x = hx; bl.y = hy;
        if (hit.kind === 'rope') {
          hit.rope.alive = false; Composite.remove(this.world, hit.rope.c); this._wake(hit.rope.ent.body);
          this.events.push({ type: 'rope', x: hx, y: hy });
          bl.x += bl.dx * 0.5; bl.y += bl.dy * 0.5;
          continue;
        }
        if (hit.kind === 'portal') {
          const A = hit.portal, B = A.other;
          const s = (hx - A.x) * A.tx + (hy - A.y) * A.ty;
          const a = -(bl.dx * A.nx + bl.dy * A.ny), b = bl.dx * A.tx + bl.dy * A.ty;
          bl.trail.push({ x: hx, y: hy, cut: true });
          if (bl.path) bl.path.push({ x: hx, y: hy }, { x: B.x - B.tx * s, y: B.y - B.ty * s, jump: true });
          bl.x = B.x - B.tx * s + B.nx * 2; bl.y = B.y - B.ty * s + B.ny * 2;
          bl.dx = a * B.nx - b * B.tx; bl.dy = a * B.ny - b * B.ty;
          bl.trail.push({ x: bl.x, y: bl.y });
          bl.portals++;
          this.events.push({ type: 'portal', x: hx, y: hy, x2: bl.x, y2: bl.y });
          continue;
        }
        const ent = hit.ent;
        if (ent.kind === 'enemy' && ent.t !== 'r' && ent.t !== 'b') {
          bl.pierced.add(ent.id);
          this._impulse(ent.body, hx, hy, bl.dx * 2, bl.dy * 2);
          this.kill(ent, 'bullet', bl.dx, bl.dy, bl);
          continue;
        }
        if (ent.kind === 'enemy' && ent.t === 'b') {
          ent.hp--; ent.hitAt = this.t;
          this.events.push({ type: 'bosshit', ent, x: hx, y: hy, hp: ent.hp });
          if (ent.hp <= 0) { bl.pierced.add(ent.id); this.kill(ent, 'bullet', bl.dx, bl.dy, bl); continue; }
        }
        if (ent.mat === 'prism') {
          // split into three
          bl.alive = false;
          const a0 = Math.atan2(bl.dy, bl.dx);
          for (const da of [-0.4, 0, 0.4]) {
            if (this.bullets.length + this._spawned.length > 14) break;
            const nb = { x: ent.body.position.x, y: ent.body.position.y, dx: Math.cos(a0 + da), dy: Math.sin(a0 + da), bounces: bl.bounces, life: bl.life, pierced: new Set(bl.pierced), trail: [{ x: hx, y: hy }, { x: ent.body.position.x, y: ent.body.position.y }], alive: true, portals: bl.portals, skip: ent.id, skipT: 6, path: bl.path ? [{ x: ent.body.position.x, y: ent.body.position.y }] : null };
            this._spawned.push(nb);
          }
          if (bl.path) bl.path.push({ x: hx, y: hy });
          this.events.push({ type: 'split', x: ent.body.position.x, y: ent.body.position.y });
          break;
        }
        if (ent.mat === 'glass') { this.shatter(ent); continue; }
        if (ent.mat === 'tnt') { this.explode(ent, 0); bl.alive = false; this.events.push({ type: 'hit', x: hx, y: hy, mat: 'tnt' }); break; }
        // ricochet
        const dot = bl.dx * hit.nx + bl.dy * hit.ny;
        bl.dx -= 2 * dot * hit.nx; bl.dy -= 2 * dot * hit.ny;
        const l = Math.hypot(bl.dx, bl.dy); bl.dx /= l; bl.dy /= l;
        bl.x += hit.nx * 0.6; bl.y += hit.ny * 0.6;
        bl.bounces++;
        bl.trail.push({ x: hx, y: hy });
        if (bl.path) bl.path.push({ x: hx, y: hy });
        if (!ent.body.isStatic) {
          // sentries "shrug off bullets": they barely budge, so a stray shot can't shove one out of its trap
          const j = ent.kind === 'enemy' ? (ent.t === 'r' ? 4 : 30) : 34;
          this._impulse(ent.body, hx, hy, -hit.nx * j * Math.abs(dot) + bl.dx * 4, -hit.ny * j * Math.abs(dot) + bl.dy * 4);
        }
        this.events.push({ type: 'bounce', x: hx, y: hy, nx: hit.nx, ny: hit.ny, mat: ent.kind === 'enemy' ? 'robot' : (MAT[ent.mat] || MAT.stone).ric });
        if (bl.bounces > CFG.maxBounces) { bl.alive = false; this.events.push({ type: 'fizzle', x: bl.x, y: bl.y }); }
      }
      bl.life++;
      if (bl.skipT > 0) bl.skipT--;
      bl.trail.push({ x: bl.x, y: bl.y });
      if (bl.trail.length > 90) bl.trail.splice(0, bl.trail.length - 90);
      if (bl.life > CFG.bulletLife) { bl.alive = false; this.events.push({ type: 'fizzle', x: bl.x, y: bl.y }); }
      if (bl.x < -80 || bl.x > W + 80 || bl.y < -300 || bl.y > H + 80) bl.alive = false;
    }

    _handleCollisions() {
      for (const p of this._collisions) {
        const { A, B, n } = p;
        for (const [me, other, vm, vo] of [[A, B, p.vA, p.vB], [B, A, p.vB, p.vA]]) {
          const e = me.plugin.ent;
          if (!e || e.kind !== 'enemy' || !e.alive) continue;
          const o = other.plugin.ent;
          const rel = Math.abs((vm.x - vo.x) * n.x + (vm.y - vo.y) * n.y);
          if (other.isStatic) {
            if (rel > CFG.fallKill * (e.t === 'b' ? 1.3 : 1)) this.kill(e, 'fall', 0, -0.3);
          } else if (o && o.kind === 'enemy') {
            if (rel > CFG.fallKill) this.kill(e, 'fall', 0, -0.3);
          } else {
            const os = Math.hypot(vo.x, vo.y);
            if (rel > CFG.crush * (e.t === 'b' ? 1.6 : 1) && os > 2.2 && other.mass > (e.t === 'b' ? 6 : 1.2)) this.kill(e, 'crush', vo.x * 0.2, vo.y * 0.2);
          }
        }
        const sp = Math.hypot(p.vA.x - p.vB.x, p.vA.y - p.vB.y);
        if (sp > 3.5) {
          const ea = A.plugin.ent, eb = B.plugin.ent;
          const mat = (ea && ea.kind === 'block' && !A.isStatic) ? ea.mat : (eb && eb.kind === 'block' ? eb.mat : 'ground');
          this.events.push({ type: 'thud', mat, v: sp, x: p.sx, y: p.sy });
          for (const ent of [ea, eb]) {
            if (ent && ent.mat === 'glass' && sp > 7) this.shatter(ent);
            if (ent && ent.mat === 'tnt' && sp > 8) this.explode(ent, 2);
          }
        }
      }
      this._collisions.length = 0;
    }

    settled() {
      for (const e of this.ents) {
        if (e.removed || e.body.isStatic || e.body.isSleeping) continue;
        if (e.body.position.y > H + 150) continue;
        if (e.body.speed > 0.3 || Math.abs(e.body.angularVelocity) > 0.01) return false;
      }
      return true;
    }

    step() {
      this.t++;
      this.stepsSinceShot++;
      Engine.update(this.engine, DT);
      this._handleCollisions();
      this._spawned = [];
      for (const bl of this.bullets) this._stepBullet(bl);
      if (this._spawned.length) this.bullets.push(...this._spawned);
      this._handleCollisions();
      for (const b of this.bullets) if (!b.alive && b.path) { b.path.push({ x: b.x, y: b.y }); (this.paths || (this.paths = [])).push(b.path); }
      this.bullets = this.bullets.filter((b) => b.alive);
      for (let i = this.pendingBooms.length - 1; i >= 0; i--) {
        const pb = this.pendingBooms[i];
        if (this.t >= pb.at) { this.pendingBooms.splice(i, 1); this._boom(pb.ent); }
      }
      // fell out of world
      for (const e of this.ents) {
        if (e.removed || e.body.isStatic) continue;
        if (e.body.position.y > H + 200 || e.body.position.x < -300 || e.body.position.x > W + 300) {
          if (e.kind === 'enemy' && e.alive) this.kill(e, 'fall', 0, 0);
          if (e.body.position.y > H + 600) { e.removed = true; Composite.remove(this.world, e.body); this._dropRopes(e); }
        }
      }
      if (this.state === 'flying' && this.bullets.length === 0) {
        this.state = 'ready';
        this.events.push({ type: 'shotend', kills: this.shotKills, booms: this.shotBooms });
        if (this.shotKills >= 2) this.events.push({ type: 'combo', n: this.shotKills });
      }
      const busy = this.bullets.length > 0 || this.pendingBooms.length > 0;
      if (!busy && this.settled()) this.quietSteps++; else this.quietSteps = 0;

      if (this.state === 'won' || this.state === 'lost') return;
      if (this.civDead && this.lostTimer < 0) { this.lostTimer = 70; this.loseReason = 'civ'; }
      if (this.lostTimer >= 0) { if (--this.lostTimer <= 0) { this.state = 'lost'; this.events.push({ type: 'lost', reason: this.loseReason }); } return; }
      if (this.aliveTargets() === 0 && this.wonTimer < 0) { this.wonTimer = 50; this.events.push({ type: 'lastkill' }); }
      if (this.wonTimer >= 0) {
        if (--this.wonTimer <= 0 && !this.civDead) { this.state = 'won'; this.events.push({ type: 'won', stars: this.stars() }); }
        return;
      }
      if (this.shotsLeft === 0 && !busy && (this.quietSteps > 75 || this.stepsSinceShot > 600)) {
        this.state = 'lost'; this.loseReason = 'ammo'; this.events.push({ type: 'lost', reason: 'ammo' });
      }
    }

    stars() {
      const p = this.L.par || 1;
      return this.shotsUsed <= p ? 3 : this.shotsUsed <= p + 1 ? 2 : 1;
    }
  }

  Sim.W = W; Sim.H = H; Sim.SHOULDER = Sim_SHOULDER; Sim.CFG = CFG; Sim.MAT = MAT;
  global.RRSim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
