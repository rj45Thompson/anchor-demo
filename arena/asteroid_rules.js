// SPACE BOUNTY - the rules of the Asteroid Capitalist test game (Kaggle Generalist Gaming Agent public set), ported
// from the game's own bundle (app.js: the level1 wave table, Enemy, Boss, Bullet, Player, the powerups, the hasHealth
// and hasCollision components, the quadtree, the EnemyFactory and the main loop) and from the Matter.js 0.14.2 code
// it uses for hit tests (Bodies.circle -> a regular polygon, SAT.collides). Plain original graphics live in the
// renderer; this file is rules only. Kept from the original on purpose, because they change play:
//  - the clock: delta = 1000 / (frames in the last second), so the first second runs fast; deltaScale = delta / 16.67
//  - each collider only tests entities whose CENTRES lie within its vision radius (35 px; boss 150), found through
//    the original's quadtree (capacity 1, depth 8) over the 1920 x 1080 screen, in the quadtree's own order
//  - entities are updated with forEach over a list they splice themselves out of; destroying one twice removes the
//    LAST entity in the list (findIndex -1 -> splice(-1, 1)), as in the original
//  - Math.random is drawn in the original's order (level table at load, background tiles, meteor timers, every
//    enemy's rate of fire) from an injectable generator, so a seeded run can be compared draw for draw
(function (root) {
  'use strict';
  const VW = 1920, VH = 1080;
  const COLL = { default: 1, bullet: 2, player: 3, enemy: 4, powerup: 5, enemyBullet: 6 };

  // ---------------- the original's Vector (class C), trimmed to what the rules use ----------------
  class V {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    zero() { this.x = 0; this.y = 0; this.z = 0; }
    getLength() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); }
    setLength(t) { return this.copy(this.getUnit().multiply(t)); }
    squaredLength() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    limit(t) { const e = this.squaredLength(); if (e > t * t) this.divide(Math.sqrt(e)).multiply(t); return this; }
    inverse() { return this.multiply(-1); }
    getUnit() { const t = this.getLength(); let e = this; if (t > 0) e = new V(this.x / t, this.y / t, this.z / t); return e; }
    angle() { return Math.atan2(this.x, -this.y); }
    copy(t) { this.x = t.x || 0; this.y = t.y || 0; this.z = t.z || 0; return this; }
    clone() { return (new V()).copy(this); }
    add(t, e, i) {
      if (t instanceof V) { this.x += t.x || 0; this.y += t.y || 0; this.z += t.z || 0; return this; }
      this.x += t || 0; this.y += e || 0; this.z += i || 0; return this;
    }
    sub(t, e, i) {
      if (t instanceof V) { this.x -= t.x || 0; this.y -= t.y || 0; this.z -= t.z || 0; return this; }
      this.x -= t || 0; this.y -= e || 0; this.z -= i || 0; return this;
    }
    divide(t) { if (typeof t === 'number' && Number.isFinite(t) && t !== 0) { this.x /= t; this.y /= t; this.z /= t; } return this; }
    multiply(t) { if (typeof t === 'number' && Number.isFinite(t)) { this.x *= t; this.y *= t; this.z *= t; } return this; }
    static inverse(t) { return t.clone().inverse(); }
    static sub(t, e) { return t.clone().sub(e); }
  }
  const clamp = (t, e, i) => Math.max(e, Math.min(i, t));
  const remap = (t, e, i, n, s) => (t - e) * (s - n) / (i - e) + n;

  // ---------------- Matter.js 0.14.2: Bodies.circle as a polygon, Body.setPosition, SAT.collides ----------------
  function circleBody(x, y, r) {
    let sides = Math.ceil(Math.max(10, Math.min(25, r))); if (sides % 2 === 1) sides += 1;
    const theta = 2 * Math.PI / sides, offset = 0.5 * theta; let path = '';
    for (let i = 0; i < sides; i += 1) { const a = offset + i * theta; path += 'L ' + (Math.cos(a) * r).toFixed(3) + ' ' + (Math.sin(a) * r).toFixed(3) + ' '; }
    const verts = []; path.replace(/L?\s*([-\d.e]+)[\s,]*([-\d.e]+)*/gi, (m, a, b) => { verts.push({ x: parseFloat(a), y: parseFloat(b) }); });
    // Vertices.area (signed) and Vertices.centre, then translate by -centre and +position (Body.setVertices)
    let area = 0; for (let i = 0, j = verts.length - 1; i < verts.length; i++) { area += (verts[j].x - verts[i].x) * (verts[j].y + verts[i].y); j = i; }
    area = area / 2;
    let cx = 0, cy = 0;
    for (let h = 0; h < verts.length; h++) { const r2 = (h + 1) % verts.length, cr = verts[h].x * verts[r2].y - verts[h].y * verts[r2].x;
      cx += (verts[h].x + verts[r2].x) * cr; cy += (verts[h].y + verts[r2].y) * cr; }
    cx /= 6 * area; cy /= 6 * area;
    for (const v of verts) { v.x += cx * -1; v.y += cy * -1; }
    for (const v of verts) { v.x += x; v.y += y; }
    const axes = [];
    const seen = new Set();
    for (let i = 0; i < verts.length; i++) {
      const n = (i + 1) % verts.length; let ax = verts[n].y - verts[i].y, ay = verts[i].x - verts[n].x;
      const m = Math.sqrt(ax * ax + ay * ay); if (m !== 0) { ax /= m; ay /= m; } else { ax = 0; ay = 0; }
      const g = (ay === 0 ? Infinity : ax / ay).toFixed(3).toString();
      if (!seen.has(g)) { seen.add(g); axes.push({ x: ax, y: ay }); }
    }
    return { position: { x, y }, vertices: verts, axes, circleRadius: r };
  }
  function setBodyPosition(b, p) {
    const dx = p.x - b.position.x, dy = p.y - b.position.y;
    b.position.x += dx; b.position.y += dy;
    for (const v of b.vertices) { v.x += dx; v.y += dy; }
  }
  function project(verts, ax) {
    let mn = verts[0].x * ax.x + verts[0].y * ax.y, mx = mn;
    for (let o = 1; o < verts.length; o += 1) { const a = verts[o].x * ax.x + verts[o].y * ax.y; if (a > mx) mx = a; else if (a < mn) mn = a; }
    return [mn, mx];
  }
  function overlapAxes(va, vb, axes) {
    for (const ax of axes) { const a = project(va, ax), b = project(vb, ax); if (Math.min(a[1] - b[0], b[1] - a[0]) <= 0) return false; }
    return true;
  }
  const satCollides = (a, b) => overlapAxes(a.vertices, b.vertices, a.axes) && overlapAxes(b.vertices, a.vertices, b.axes);

  // ---------------- the original's quadtree (k), verbatim in behaviour ----------------
  class Rect { constructor(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; }
    contains(t) { return t.x >= this.x && t.x < this.x + this.w && t.y >= this.y && t.y < this.y + this.h; }
    intersects(c) { const e = clamp(c.x, this.x, this.x + this.w), i = clamp(c.y, this.y, this.y + this.h); return new V(c.x - e, c.y - i).squaredLength() < c.r2; } }
  class Circle { constructor(x, y, r) { this.x = x; this.y = y; this.r = r; this.r2 = r * r; }
    contains(t) { return new V(t.x - this.x, t.y - this.y).squaredLength() < this.r2; } }
  function QuadTree(rect, cap, maxDepth, depth) {
    const r = { isDivided: false }; let c = [], d = [];
    function subdivide() {
      r.isDivided = true;
      const t = rect.w / 2, e = rect.h / 2, cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
      d.push(QuadTree(new Rect(cx, cy - e, t, e), cap, maxDepth, depth + 1)); d.push(QuadTree(new Rect(rect.x, cy - e, t, e), cap, maxDepth, depth + 1));
      d.push(QuadTree(new Rect(cx, cy, t, e), cap, maxDepth, depth + 1)); d.push(QuadTree(new Rect(rect.x, cy, t, e), cap, maxDepth, depth + 1));
      for (let k = c.length; k > 0; k -= 1) { const x = c.pop(); d.every(s => !s.insert(x)); }
    }
    r.insert = function (t) {
      const p = t.getPosition();
      if (!rect.contains(p)) return false;
      if (!(r.isDivided || depth + 1 > maxDepth || !(c.length + 1 > cap))) subdivide();
      if (r.isDivided) d.every(s => !s.insert(t)); else c.push(t);
      return true;
    };
    r.insertAll = list => list.forEach(t => r.insert(t));
    r.query = function (circ) {
      let out = [];
      if (!rect.intersects(circ)) return out;
      if (r.isDivided) out = d.reduce((acc, s) => acc.concat(...s.query(circ)), []);
      else c.forEach(e => { if (circ.contains(e.getPosition())) out.push(e); });
      return out;
    };
    r.clear = () => { c = []; d = []; r.isDivided = false; };
    return r;
  }

  // ---------------- the level: level1 waves and powerups, read from the bundle ----------------
  const MOVE = {
    sine: t => ({ x: t.x, y: 250 * Math.sin(t.x / 150) + VH / 2 }),
    cosine: t => ({ x: t.x, y: 250 * Math.cos(t.x / 150) + VH / 2 }),
    sigmoidDown: t => { const e = remap(t.x, 0, VW, -10, 10), i = 1 / (1 + Math.E ** e); return { x: t.x, y: clamp(VH * i, 75, VH - 75) }; },
    sigmoidUp: t => { const e = remap(t.x, 0, VW, -10, 10), i = 1 / (1 + Math.E ** e); return { x: t.x, y: clamp(VH + VH * -i, 75, VH - 75) }; }
  };
  function level1(U) {
    const W = (x, y, n, sx, sy, cfg, mv, t) => ({ config: { location: new V(x, y), enemyCount: n, enemySpacing: new V(sx, sy), enemyConfig: cfg, movement: mv }, spawnTime: t });
    const ct = (t, e) => [W(2e3, e, 1, 0, 80, { type: 'shooting', health: 1 }, undefined, t), W(2e3, e - 40, 2, 0, 80, { type: 'shooting', health: 1 }, undefined, t + 400),
      W(2e3, e - 160, 2, 0, 160, { type: 'shooting', health: 1 }, undefined, t + 800), W(2e3, e - 280, 2, 0, 240, { type: 'shooting', health: 1 }, undefined, t + 1200)];
    const dt = (t, e) => [W(2e3, e, 2, 0, 80, { type: 'standard', health: 4 }, undefined, t), W(2e3, e + 40, 1, 0, 80, { type: 'shooting', health: 2, rateOfFire: 20 }, undefined, t + 400),
      W(2e3, e - 120, 2, 0, 160, { type: 'standard', health: 4 }, undefined, t + 400), W(2e3, e, 2, 0, 80, { type: 'standard', health: 4 }, undefined, t + 800)];
    const ft = (t, e) => [W(2e3, 0, e, 150, 0, { type: 'standard', health: 2 }, MOVE.sine, t), W(2e3, 0, e, 150, 0, { type: 'shooting', health: 1 }, MOVE.sine, t + 450)];
    // the two U(-25, 25) below are drawn when the level table is built (module load), in this order
    const waves = [
      W(1700, 0, 12, 75, 0, { type: 'boss', health: 325 }, undefined, 245e3),
      W(2e3, 0, 12, 75, 0, { type: 'standard', health: 2 }, MOVE.sine, 1e3),
      W(2e3, 75, 10, 75, 75, { type: 'standard', health: 3 }, undefined, 9e3),
      W(2e3, 75, 6, 0, 130, { type: 'shooting', health: 4 }, undefined, 24e3),
      W(2e3, 0, 12, 75, 0, { type: 'standard' }, MOVE.cosine, 15e3),
      W(2e3, 0, 12, 75, 0, { type: 'standard' }, MOVE.sigmoidDown, 3e4),
      W(2e3, 0, 12, 75, 0, { type: 'standard' }, MOVE.sigmoidUp, 3e4),
      W(2e3, 0, 8, 75, 0, { type: 'standard' }, MOVE.sigmoidDown, 4e4),
      W(2e3, 0, 8, 75, 0, { type: 'standard' }, MOVE.sigmoidDown, 44e3),
      W(2e3, 220, 4, 0, 130, { type: 'shooting', health: 4 }, undefined, 5e4),
      W(2e3, 220, 4, 0, 130, { type: 'shooting', health: 3 }, undefined, 54e3),
      W(2e3, 75, 10, 75, 75, { type: 'standard', health: 2 }, undefined, 6e4),
      W(2e3, VH - 75, 10, 75, -75, { type: 'standard', health: 2 }, undefined, 65e3),
      W(2e3, 75, 6, 0, 130, { type: 'shooting', health: 2 }, undefined, 75e3),
      W(2e3, 75, 6, 0, 130, { type: 'shooting', health: 2 }, undefined, 77e3),
      W(2e3, 0, 12, 75, 0, { type: 'standard', health: 2 }, MOVE.cosine, 86e3),
      W(2e3, 0, 24, 75, 0, { type: 'standard' }, MOVE.sine, 95e3),
      W(2e3, 350, 10, 100, U(-25, 25), { type: 'standard', health: 3 }, undefined, 105e3),
      W(2e3, VH - 350, 10, 100, U(-25, 25), { type: 'standard', health: 3 }, undefined, 105e3),
      W(2e3, 0, 15, 75, 0, { type: 'standard' }, MOVE.sigmoidDown, 115e3),
      W(2e3, 0, 15, 75, 0, { type: 'standard' }, MOVE.sigmoidUp, 12e4),
      W(2e3, VH / 2, 1, 0, 0, { type: 'shooting', health: 2 }, undefined, 13e4),
      W(2e3, VH / 2 - 225, 2, 0, 150, { type: 'shooting', health: 2 }, undefined, 130500),
      W(2e3, VH / 2 - 375, 2, 0, 250, { type: 'shooting', health: 2 }, undefined, 131e3),
      W(2e3, VH / 2 - 525, 2, 0, 350, { type: 'shooting', health: 2 }, undefined, 131500),
      W(2e3, VH / 2 - 675, 2, 0, 450, { type: 'shooting', health: 2 }, undefined, 132e3),
      W(2e3, 0, 15, 75, 0, { type: 'standard', health: 2 }, MOVE.cosine, 14e4),
      W(2e3, 0, 15, 75, 0, { type: 'standard', health: 2 }, MOVE.sine, 14e4),
      ...ft(15e4, 12),
      W(2e3, 240, 6, 0, 80, { type: 'standard', health: 3 }, undefined, 165e3),
      W(2e3, 280, 5, 0, 80, { type: 'shooting', health: 1 }, undefined, 166e3),
      W(2e3, 0, 12, 75, 0, { type: 'standard', health: 2 }, MOVE.sigmoidUp, 178e3),
      W(2e3, 0, 12, 75, 0, { type: 'standard', health: 2 }, MOVE.sigmoidDown, 183e3),
      ...dt(19e4, 240),
      W(2e3, 200, 8, 0, 80, { type: 'standard', health: 2 }, undefined, 199e3),
      W(2e3, 200, 5, 0, 125, { type: 'shooting', health: 3 }, undefined, 199900),
      W(2e3, 0, 8, 125, 0, { type: 'shooting', health: 1 }, MOVE.sine, 210500),
      W(2e3, 0, 8, 165, 0, { type: 'shooting', health: 1 }, MOVE.sigmoidUp, 217e3),
      W(2e3, 0, 8, 165, 0, { type: 'standard', health: 1 }, MOVE.sigmoidDown, 222e3),
      ...ct(232e3, 240), ...ct(233e3, 620)];
    const P = (x, y, type, t) => ({ config: { location: new V(x, y), type }, spawnTime: t });
    const powerups = [P(VW / 2, 200, 'shield', 2e4), P(VW / 2 - 200, 200, 'shield', 72500), P(VW / 2 - 400, 200, 'double_ROF', 65e3),
      P(VW / 2, 800, 'double_ROF', 11e4), P(VW / 2 - 200, 800, 'shield', 15e4), P(VW / 2 + 300, 800, 'double_ROF', 185e3),
      P(VW / 2 - 200, 200, 'shield', 25e4), P(VW / 2 - 200, 800, 'double_ROF', 27e4)];
    return { waves, powerups };
  }

  function mulberry32(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ======================================================================================================
  function Game(opts) {
    opts = opts || {};
    const G = this;
    G.random = opts.random || mulberry32(opts.seed === undefined ? 1 : opts.seed);
    G.U = (t, e) => Math.floor(G.random() * (e - t + 1)) + t;
    G.frameMs = opts.frameMs || 1000 / 60;
    G.now = opts.startMs || 0;
    G.timers = []; G.timerSeq = 0;
    G.Mt = [];
    G.score = 0; G.entities = []; G.nextId = 1; G.events = [];
    // load order of the original page's Math.random draws: core-js's Symbol polyfill, the level table's two
    // U(-25, 25), Phaser's random seed (measured with a logging generator: 4 draws before the first frame)
    G.random();
    G.level = level1(G.U);
    G.random();
    G.bg = null;
    if (!opts.deferBackground) G.createBackground();
    G.world = null; G.input = { up: false, down: false, left: false, right: false, mx: VW / 2, my: VH / 2, fire: false };
    G.started = 0; G.ended = 0;
  }

  // ParallaxBackground's constructor: its meteor timer, then 5 x 9 tile turns
  Game.prototype.createBackground = function () { this.bg = { n: this.U(1e3, 6e3), o: 0 }; for (let i = 0; i < 45; i++) this.U(0, 3); };
  Game.prototype.setTimeout = function (fn, ms) { this.timers.push({ due: this.now + ms, seq: this.timerSeq++, fn }); };
  Game.prototype.addEntity = function (e) { this.entities.push(e); this.tree.insert(e); };
  Game.prototype.removeEntity = function (e) { const i = this.entities.findIndex(x => x.id === e.id); this.entities.splice(i, 1); };   // (sic) -1 removes the last
  Game.prototype.emitScore = function (v) { this.score += v; this.events.push({ t: this.now, ev: 'score', v }); };

  // ---------------- entity building blocks ----------------
  function base(G, type) {
    const e = { id: G.nextId++, type, x: 0, y: 0, collider: null, cat: null, collidesWith: [], vision: 35, contacts: [], startListeners: [] };
    e.getPosition = () => ({ x: e.x, y: e.y });
    e.setPosition = p => { e.x = p.x; e.y = p.y; if (e.visionCircle) { e.visionCircle.x = p.x; e.visionCircle.y = p.y; } if (e.collider) setBodyPosition(e.collider, { x: e.x, y: e.y }); return p; };
    e.visionCircle = new Circle(0, 0, 35);
    e.setVision = r => { e.vision = r; e.visionCircle = new Circle(e.x, e.y, r); };
    // hasCollision.update: query by vision radius, SAT on the colliders, emit START to both for NEW contacts only
    e.collide = function () {
      if (!e.collider) return;
      const found = [];
      G.tree.query(e.visionCircle).filter(o => o !== e && o.collider !== undefined && o.getCollider() && e.collidesWith.indexOf(o.cat) !== -1).forEach(o => {
        if (satCollides(e.collider, o.getCollider())) found.push(o);
      });
      const fresh = found.filter(o => !e.contacts.find(c => c.id === o.id));
      e.contacts = found;
      fresh.forEach(o => { o.onStart(e); e.onStart(o); });
    };
    e.getCollider = () => e.collider;
    // destroy(), as the original composes it: removeEntity, then the entity's event emitter is torn down
    // (canEmit.destroy), so a destroyed entity hit again in the same frame hears nothing (G131 trace, frame 2916)
    e.dead = false;
    e.destroy = () => { G.removeEntity(e); e.dead = true; };
    e.onStart = other => { if (e.dead) return; for (const f of e.startListeners.slice()) f(other); };
    return e;
  }
  function withHealth(G, e, cfg) {
    const maxH = cfg.health || 1; let hp = cfg.health || 1, lives = cfg.lives || 1;
    const respawnPos = cfg.respawnPosition || { x: 0, y: 0 }, respawnTime = cfg.respawnTime || 0, invul = cfg.invulnerabilityPeriod || 0;
    let lastDeath = -Infinity, immune = false;
    e.waitingForRespawn = false;
    e.isInvulnerable = () => G.now - lastDeath < invul;
    e.getMaxHealth = () => maxH; e.getHealth = () => hp; e.getLives = () => lives; e.setImmune = v => { immune = v; };
    e.dieListeners = []; e.damageListeners = [];
    e.takeDamage = function () {
      if (e.isInvulnerable()) return;
      hp -= 1; for (const f of e.damageListeners) f(hp);
      if (hp <= 0) e.die();
    };
    e.die = function () {
      lives -= 1; hp = maxH; lastDeath = G.now;
      if (lives > 0) { e.waitingForRespawn = true; G.setTimeout(() => { e.setPosition(respawnPos); e.waitingForRespawn = false; }, respawnTime); }
      for (const f of e.dieListeners.slice()) f(lives);
    };
    e.healthStartListener = other => { if (!(immune || e.isInvulnerable()) && other.type !== 'powerup') e.takeDamage(1); };
    return e;
  }

  function bullet(G, pos, dir, owner) {
    const e = base(G, 'bullet'); const vel = dir.clone().setLength(15); let born;
    e.vx = vel.x; e.vy = vel.y;                              // read-only, for agents and the renderer
    born = G.now;
    e.setPosition(pos);
    e.collider = circleBody(e.x, e.y, 5);
    if (owner === 'enemy') { e.collidesWith = [COLL.player]; e.cat = COLL.enemyBullet; } else { e.cat = COLL.bullet; e.collidesWith = [COLL.enemy]; }
    e.owner = owner;
    e.startListeners.push(() => e.destroy());
    G.addEntity(e);
    e.update = function (t) {
      e.setPosition({ x: e.x + vel.x * t.deltaScale, y: e.y + vel.y * t.deltaScale });
      if (G.now - born > 3e3) e.destroy();
      e.collide();
    };
    return e;
  }

  function enemy(G, pos, cfg, movement) {
    const e = base(G, '');                                  // (sic) the original never sets an ordinary enemy's type: it stays ''
    const vel = new V(-3, 0); let rof = cfg.rateOfFire || G.U(5, 10) / 10, lastShot = 0;
    e.kind = cfg.type; e.move = movement;                    // read-only, for agents and the renderer
    e.setPosition(pos);
    e.collider = circleBody(e.x, e.y, 35);
    e.cat = COLL.enemy; e.collidesWith = [COLL.bullet, COLL.player];
    withHealth(G, e, cfg);
    e.dieListeners.push(lives => { if (lives <= 0) { G.emitScore(10 * e.getMaxHealth()); e.destroy(); } });
    e.startListeners.push(o => e.healthStartListener(o));
    e.update = function (t) {
      vel.setLength(3);
      let p = new V(e.x + vel.x * t.deltaScale, e.y + vel.y * t.deltaScale);
      if (movement) p = movement(p);
      e.setPosition(p);
      if (e.kind === 'shooting' && p.x < VW - 50 && p.x > 0 && G.now - lastShot > 1e3 / rof) {
        const from = new V(e.x, e.y), to = G.player.getPosition(), dir = new V(to.x, to.y).sub(from).getUnit();
        bullet(G, from.add(dir.clone().multiply(40)), dir, 'enemy'); lastShot = G.now;
      }
      if (e.x < -200) e.destroy();
      e.collide();
    };
    return e;
  }

  function boss(G, loc, cfg) {
    const e = base(G, 'boss'); let s = 0, lastShot = 0;
    e.setPosition(loc.clone().add(800));
    e.collider = circleBody(e.x, e.y, 100); e.setVision(150);
    e.cat = COLL.enemy; e.collidesWith = [COLL.bullet, COLL.player];
    withHealth(G, e, { health: cfg.health });
    e.dieListeners.push(lives => { if (lives <= 0) { G.emitScore(10 * e.getMaxHealth()); e.destroy(); G.setTimeout(() => G.gameEnded(), 1500); } });
    e.startListeners.push(o => e.healthStartListener(o));
    e.update = function (t) {
      s += 0.01 * t.deltaScale;
      const y = remap(Math.sin(s), -1, 1, 200, VH - 200); let x = e.x;
      if (x > loc.x) x -= 3 * t.deltaScale;
      e.setPosition({ x, y });
      if (x < VW - 150 && G.now - lastShot > 500) {
        const to = G.player.getPosition();
        const a = new V(e.x - 90, e.y - 40); bullet(G, a, new V(to.x, to.y).sub(a).getUnit(), 'enemy');
        const b = new V(e.x - 90, e.y + 40); bullet(G, b, new V(to.x, to.y).sub(b).getUnit(), 'enemy');
        lastShot = G.now;
      }
      e.collide();
    };
    return e;
  }

  function powerup(G, loc, kind) {
    const e = base(G, 'powerup'); let active = false;
    e.kind = kind; e.lifeTime = 0; e.duration = kind === 'shield' ? 7500 : 1e4;
    e.setPosition(loc);
    e.collider = circleBody(e.x, e.y, 25); e.cat = COLL.powerup; e.collidesWith = [COLL.player];
    e.startListeners.push(o => { if (o.type === 'player') { e.holder = o; e.activate(); } });
    G.addEntity(e);
    e.activate = function () {
      G.removeEntity(e); e.collider = undefined; e.collidesWith = []; e.holder.powerups.push(e); active = true;
      if (kind === 'shield') e.holder.setImmune(true); else e.holder.rofMod = 2;
    };
    e.deactivate = function () { if (kind === 'shield') e.holder.setImmune(false); else e.holder.rofMod = 1; active = false; };
    e.isActive = () => active;
    e.tickPowerup = function (t) { if (active) { e.lifeTime += t.delta; if (e.lifeTime > e.duration) e.deactivate(); } };
    e.update = function () { e.collide(); };
    return e;
  }

  function player(G) {
    const e = base(G, 'player'); const vel = new V(), acc = new V(); let aim = new V(), lastShot = 0;
    const a = 1.5, maxSpeed = 7.5, rof = 5, air = 0.05;
    e.powerups = []; e.rofMod = 1;
    G.score = 0;
    e.setPosition({ x: VW / 2, y: VH / 2 });
    e.collider = circleBody(e.x, e.y, 35); e.cat = COLL.player; e.collidesWith = [COLL.enemy];
    withHealth(G, e, { health: 1, respawnTime: 1e3, respawnPosition: { x: 100, y: 300 }, lives: 8, invulnerabilityPeriod: 4e3 });
    e.dieListeners.push(lives => { G.events.push({ t: G.now, ev: 'death', lives }); e.setPosition({ x: -500, y: -500 }); if (lives <= 0) G.gameEnded(); });
    e.startListeners.push(o => e.healthStartListener(o));
    const bound = p => { const q = p; if (p.x < 50) q.x = 50; if (p.x > VW - 50) q.x = VW - 50; if (p.y < 50) q.y = 50; if (p.y > VH - 50) q.y = VH - 50; return q; };
    e.crosshair = { x: VW / 2, y: VH / 2 };
    e.update = function (t) {
      if (!e.waitingForRespawn) {
        e.powerups = e.powerups.filter(p => p.isActive()); e.powerups.forEach(p => p.tickPowerup(t));
        // S: keys -> acceleration, quadratic drag, scaled, limited, snapped to rest, moved, kept 50 px inside
        acc.zero();
        const k = G.input, n = new V();
        if (k.up || k.down || k.left || k.right) { if (k.up) n.add(0, -a); if (k.down) n.add(0, a); if (k.left) n.add(-a, 0); if (k.right) n.add(a, 0); acc.add(n); }
        const len = vel.getLength(), s = 0.1 * air * len * len, d = V.inverse(vel).getUnit(); d.multiply(s); acc.add(d);
        acc.multiply(t.deltaScale); vel.add(acc); vel.limit(maxSpeed);
        if (vel.squaredLength() < 0.5 * t.deltaScale) vel.zero();
        let p = { x: e.x + vel.x * t.deltaScale, y: e.y + vel.y * t.deltaScale }; p = bound(p); e.setPosition(p);
        e.crosshair = bound({ x: k.mx, y: k.my });
        aim = V.sub(new V(e.crosshair.x, e.crosshair.y), new V(e.x, e.y)).getUnit();
        if (k.fire && G.now - lastShot > 1e3 / (rof * e.rofMod)) {
          lastShot = G.now; bullet(G, new V(e.x, e.y).add(aim.clone().multiply(35)), aim, 'player');
        }
      }
      e.collide();
    };
    e.getAim = () => aim; e.getVel = () => vel;
    return e;
  }

  // ---------------- the world: EnemyFactory + Player (WorldScene), PLAY and the end ----------------
  Game.prototype.play = function () {
    const G = this;
    const waves = G.level.waves.slice(), pows = G.level.powerups.slice();
    waves.sort((t, e) => e.spawnTime - t.spawnTime); pows.sort((t, e) => e.spawnTime - t.spawnTime);
    G.world = { l: 0, waves, pows, nextWave: waves.pop(), nextPow: pows.pop(), spawned: [] };
    G.player = player(G); G.addEntity(G.player);
    G.started += 1; G.events.push({ t: G.now, ev: 'play' });
  };
  Game.prototype.gameEnded = function () {
    const G = this; if (!G.world) return;
    G.removeEntity(G.player);                            // WorldScene.destroy: the player first,
    G.world.spawned.forEach(x => x.destroy());           // then EnemyFactory.reset destroys what it spawned (the -1 splice included)
    G.world = null; G.ended += 1; G.events.push({ t: G.now, ev: 'ended', score: G.score });
  };
  Game.prototype.spawnWave = function (cfg) {
    const G = this, c = cfg.config;
    if (c.enemyConfig.type === 'boss') { const b = boss(G, c.location, c.enemyConfig); G.world.spawned.push(b); G.addEntity(b); return; }
    const o = c.location.clone();
    for (let i = 0; i < c.enemyCount; i += 1) { const e = enemy(G, o.add(c.enemySpacing), c.enemyConfig, c.movement); G.world.spawned.push(e); G.addEntity(e); }
  };

  // one browser frame: timers due, then the main loop's Et.update with the frame-counted delta
  // clock: {now, delta} replays a recorded frame's own clock (the check); omitted, a steady frameMs clock
  Game.prototype.frame = function (clock) {
    const G = this;
    G.now = clock ? clock.now : G.now + G.frameMs;
    G.timers.sort((a, b) => a.due - b.due || a.seq - b.seq);
    while (G.timers.length && G.timers[0].due <= G.now) G.timers.shift().fn();
    G.Mt.push(G.now); G.Mt = G.Mt.filter(t => G.now - 1e3 < t);
    const delta = clock ? clock.delta : 1e3 / G.Mt.length, t = { delta, deltaScale: delta / (1e3 / 60) };
    G.tree = QuadTree(new Rect(0, 0, VW, VH), 1, 8, 0); G.tree.insertAll(G.entities);
    // background: meteor timer (its draws only; meteors never touch play)
    const bg = G.bg;
    if (bg) { bg.o += t.delta; if (bg.o > bg.n) { bg.n = G.U(1e3, 6e3); bg.o = 0; G.U(-300, VH + 300); G.U(0, VH); G.U(1, 3); G.random(); G.U(0, 7); } }
    if (G.world) {
      const w = G.world; w.l += t.delta;
      if (w.nextWave && w.l > w.nextWave.spawnTime) { G.spawnWave(w.nextWave); w.nextWave = w.waves.pop(); }
      if (G.world && w.nextPow && w.l > w.nextPow.spawnTime) { powerup(G, w.nextPow.config.location, w.nextPow.config.type); w.nextPow = w.pows.pop(); }
    }
    G.entities.forEach(e => e.update(t));
    return t;
  };

  root.AsteroidRules = { Game, V, VW, VH, circleBody, satCollides, mulberry32 };
  if (typeof module !== 'undefined') module.exports = root.AsteroidRules;
})(typeof window !== 'undefined' ? window : globalThis);
