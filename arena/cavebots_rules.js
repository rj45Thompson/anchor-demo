// CAVE DEFENCE - the rules of the Cavebots test game (Kaggle Generalist Gaming Agent public set), ported from its
// Go source: quasilyte/cavebots-game commit 15fb598 (MIT), the exact commit the competition's main.wasm was built
// from (rebuilt with go1.20.8 and LF line endings, the binary matches byte for byte apart from its build ID), with
// the pinned quasilyte/ge, gmath and pathing modules and Go 1.20's math/rand. Plain original graphics live in the
// renderer; this file is rules only. Every consumer of the shared random generator is kept in the original order -
// including ones that only pick a sprite frame or a sound sample - because they shift every later draw.
(function (root) {
  'use strict';
  const COOKED = root.GO_RNG_COOKED || (typeof require !== 'undefined' ? require('./go_rand_cooked.js') : null);

  // ======================= Go 1.20 math/rand (rngSource + Rand), exact =======================
  const RNG_LEN = 607, RNG_TAP = 273, INT32MAX = 2147483647;
  const COOKED_BIG = COOKED.map(v => BigInt(v));
  function seedrand(x) {                                  // x[n+1] = 48271 * x[n] mod (2**31 - 1), int32 arithmetic
    const A = 48271, Q = 44488, R = 3399;
    const hi = (x / Q) | 0, lo = x % Q;
    x = A * lo - R * hi;
    if (x < 0) x += INT32MAX;
    return x;
  }
  function GoRand(seed) { this.vec = new BigInt64Array(RNG_LEN); this.raw = 0; this.seed(seed); }
  GoRand.prototype.seed = function (seed) {
    this.tap = 0; this.feed = RNG_LEN - RNG_TAP;
    let s = BigInt(seed) % BigInt(INT32MAX);
    if (s < 0n) s += BigInt(INT32MAX);
    if (s === 0n) s = 89482311n;
    let x = Number(s);
    for (let i = -20; i < RNG_LEN; i++) {
      x = seedrand(x);
      if (i >= 0) {
        let u = BigInt(x) << 40n;
        x = seedrand(x); u ^= BigInt(x) << 20n;
        x = seedrand(x); u ^= BigInt(x);
        u ^= COOKED_BIG[i];
        this.vec[i] = BigInt.asIntN(64, u);
      }
    }
  };
  GoRand.prototype.int63 = function () {                  // one raw draw (the count the reference build reports)
    this.raw++;
    this.tap--; if (this.tap < 0) this.tap += RNG_LEN;
    this.feed--; if (this.feed < 0) this.feed += RNG_LEN;
    const x = BigInt.asIntN(64, this.vec[this.feed] + this.vec[this.tap]);
    this.vec[this.feed] = x;
    return BigInt.asUintN(63, x);                         // uint64(x) & rngMask
  };
  GoRand.prototype.int31 = function () { return Number(this.int63() >> 32n); };
  GoRand.prototype.int31n = function (n) {
    if ((n & (n - 1)) === 0) return this.int31() & (n - 1);
    const max = (2147483647 - (2147483648 % n)) | 0;
    let v = this.int31();
    while (v > max) v = this.int31();
    return v % n;
  };
  GoRand.prototype.intn = function (n) { return this.int31n(n); };
  GoRand.prototype.float64 = function () {
    for (;;) { const f = Number(this.int63()) / 9223372036854775808; if (f !== 1) return f; }
  };

  // gmath.Rand on top of it
  function GRand(seed) { this.rng = new GoRand(seed); }
  GRand.prototype.floatRange = function (a, b) { return a + this.rng.float64() * (b - a); };
  GRand.prototype.intRange = function (a, b) { return a + this.rng.intn(b - a + 1); };
  GRand.prototype.chance = function (p) { return this.rng.float64() <= p; };
  GRand.prototype.bool = function () { return this.rng.float64() < 0.5; };
  GRand.prototype.float = function () { return this.rng.float64(); };
  GRand.prototype.offset = function (a, b) { const x = this.floatRange(a, b); const y = this.floatRange(a, b); return { x, y }; };
  GRand.prototype.randElem = function (list) { if (list.length === 0) return null; if (list.length === 1) return list[0]; return list[this.rng.intn(list.length)]; };

  // ======================= gmath vectors =======================
  const V = (x, y) => ({ x, y });
  const add = (a, b) => V(a.x + b.x, a.y + b.y), sub = (a, b) => V(a.x - b.x, a.y - b.y);
  const isZero = a => a.x === 0 && a.y === 0;
  const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  const dist2 = (a, b) => ((a.x - b.x) * (a.x - b.x)) + ((a.y - b.y) * (a.y - b.y));
  function moveTowards(v, pos, length) {
    const dx = pos.x - v.x, dy = pos.y - v.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= length || d < 1e-9) return V(pos.x, pos.y);
    return V(v.x + (dx / d) * length, v.y + (dy / d) * length);
  }
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  function cubic1(from, to, pre, post, w) {              // gmath cubicInterpolate
    return 0.5 * ((from * 2.0) + (-pre + to) * w + (2.0 * pre - 5.0 * from + 4.0 * to - post) * (w * w) + (-pre + 3.0 * from - 3.0 * to + post) * (w * w * w));
  }
  const cubicInterpolate = (v, preA, b, postB, t) => V(cubic1(v.x, b.x, preA.x, postB.x, t), cubic1(v.y, b.y, preA.y, postB.y, t));
  const rectContains = (r, p) => r.min.x <= p.x && p.x < r.max.x && r.min.y <= p.y && p.y < r.max.y;
  const clampMin = (v, m) => (v < m ? m : v), clampMax = (v, m) => (v > m ? m : v), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ======================= quasilyte/pathing (grid, A*, paths) =======================
  const DIR_RIGHT = 0, DIR_DOWN = 1, DIR_LEFT = 2, DIR_UP = 3, DIR_NONE = 4;
  const NEIGHBORS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const PATH_BYTES = 14, PATH_MAX = 56;
  const TILE_MUD = 0, TILE_FLAT = 1, TILE_GRASS = 2, TILE_BLOCKED = 3;
  const LAYER = [1, 1, 1, 0];                             // normalLayer: mud, flat, grass walkable; blocked not
  function move(c, d) { return d === DIR_RIGHT ? [c[0] + 1, c[1]] : d === DIR_DOWN ? [c[0], c[1] + 1] : d === DIR_LEFT ? [c[0] - 1, c[1]] : d === DIR_UP ? [c[0], c[1] - 1] : c; }
  function revMove(c, d) { return d === DIR_RIGHT ? [c[0] - 1, c[1]] : d === DIR_DOWN ? [c[0], c[1] - 1] : d === DIR_LEFT ? [c[0] + 1, c[1]] : d === DIR_UP ? [c[0], c[1] + 1] : c; }
  const goDiv = (a, b) => (a / b) | 0;                    // Go integer division truncates toward zero

  function Grid(worldW, worldH) {
    this.cols = Math.floor(worldW / 32); this.rows = Math.floor(worldH / 32);
    this.tiles = new Uint8Array(this.cols * this.rows).fill(TILE_GRASS);
  }
  Grid.prototype.posToCoord = function (x, y) { return [goDiv(Math.trunc(x), 32), goDiv(Math.trunc(y), 32)]; };
  Grid.prototype.coordToPos = function (c) { return V(c[0] * 32 + 16, c[1] * 32 + 16); };
  Grid.prototype.alignPos = function (x, y) { return this.coordToPos(this.posToCoord(x, y)); };
  Grid.prototype.pack = function (c) { return ((c[0] >>> 0) | (c[1] << 16)) >>> 0; };
  Grid.prototype.inside = function (c) { return c[0] >= 0 && c[1] >= 0 && c[0] < this.cols && c[1] < this.rows; };
  Grid.prototype.getTile = function (c) {
    if (!this.inside(c)) throw new Error('getTile outside the grid ' + c + ' (the original reads unchecked memory here)');
    return this.tiles[c[1] * this.cols + c[0]];
  };
  Grid.prototype.setTile = function (c, t) { const i = (c[1] >>> 0) * this.cols + (c[0] >>> 0); if (i < this.tiles.length && c[0] >= 0 && c[1] >= 0) this.tiles[i] = t & 3; };
  Grid.prototype.cost = function (c) { if (!this.inside(c)) return 0; return LAYER[this.tiles[c[1] * this.cols + c[0]]]; };

  function GridPath() { this.bytes = new Uint8Array(PATH_BYTES); this.len = 0; this.pos = 0; }
  GridPath.prototype.push = function (d) {
    const i = this.pos; this.pos = (this.pos + 1) & 255; this.len = (this.len + 1) & 255;
    const bi = i >> 2, sh = (i & 3) * 2;
    if (bi < PATH_BYTES) this.bytes[bi] |= (d << sh) & 255;
  };
  GridPath.prototype.get = function (i) { i &= 255; const bi = i >> 2, sh = (i & 3) * 2; return bi < PATH_BYTES ? (this.bytes[bi] >> sh) & 3 : DIR_NONE; };
  GridPath.prototype.hasNext = function () { return this.pos !== 0; };
  GridPath.prototype.peek2 = function () { return [this.get(this.pos - 1), this.get(this.pos - 2)]; };
  GridPath.prototype.skip = function (n) { this.pos = (this.pos - n) & 255; };

  function CoordMap(cols, rows) { this.cols = cols; this.size = cols * rows; this.val = new Uint32Array(this.size); this.gen = new Uint32Array(this.size); this.g = 1; }
  CoordMap.prototype.reset = function () { this.g++; };
  CoordMap.prototype.key = function (c) { return c[1] * this.cols + c[0]; };   // uint in Go: a negative key is out of range
  CoordMap.prototype.get = function (k) { if (k >= 0 && k < this.size && this.gen[k] === this.g) return [this.val[k], true]; return [0, false]; };
  CoordMap.prototype.set = function (k, v) { if (k >= 0 && k < this.size) { this.val[k] = v >>> 0; this.gen[k] = this.g; } };

  function AStar(cols, rows) {
    const side = PATH_MAX * 2 + 2;
    this.pathmap = new CoordMap(Math.min(side, cols), Math.min(side, rows));
    this.costmap = new CoordMap(Math.min(side, cols), Math.min(side, rows));
    this.heap = [];
  }
  function heapPush(h, prio, value) {
    h.push({ p: prio, v: value });
    let i = h.length - 1;
    for (;;) {
      if (i === 0) break;                                 // (i-1)/2 in uint: i = 0 gives j huge, so i <= j stops it
      const j = ((i - 1) / 2) | 0;
      if (i <= j || h[i].p >= h[j].p) break;
      const t = h[i]; h[i] = h[j]; h[j] = t; i = j;
    }
  }
  function heapPop(h) {
    const size = h.length - 1;
    let t = h[0]; h[0] = h[size]; h[size] = t;
    let i = 0;
    for (;;) {
      let j = 2 * i + 1;
      if (j >= size) break;
      const j2 = j + 1;
      if (j2 < size && h[j2].p < h[j].p) j = j2;
      if (h[i].p < h[j].p) break;
      t = h[i]; h[i] = h[j]; h[j] = t; i = j;
    }
    return h.pop().v;
  }
  const cdist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  AStar.prototype.buildPath = function (g, from, to) {
    const res = { steps: new GridPath(), partial: false };
    if (from[0] === to[0] && from[1] === to[1]) return res;
    const origin = [from[0] - PATH_MAX > 0 ? from[0] - PATH_MAX : 0, from[1] - PATH_MAX > 0 ? from[1] - PATH_MAX : 0];
    const start = [from[0] - origin[0], from[1] - origin[1]], goal = [to[0] - origin[0], to[1] - origin[1]];
    const h = this.heap; h.length = 0;
    const pm = this.pathmap, cm = this.costmap; pm.reset(); cm.reset();
    heapPush(h, 0, { c: start, w: 0, cost: 0 });
    let shortest = 0xffffffff, fallback = null, found = false;
    while (h.length) {
      const cur = heapPop(h);
      if (cur.c[0] === goal[0] && cur.c[1] === goal[1]) { res.steps = constructPath(start, goal, pm); found = true; break; }
      if (cur.w > PATH_MAX) break;
      const d = cdist(goal, cur.c);
      if (d < shortest) { shortest = d; fallback = cur.c; }
      const curCost = cm.get(cm.key(cur.c))[0];
      for (let dir = 0; dir < 4; dir++) {
        const next = [cur.c[0] + NEIGHBORS[dir][0], cur.c[1] + NEIGHBORS[dir][1]];
        const cx = next[0] + origin[0], cy = next[1] + origin[1];     // uint wrap: a negative sum is out of range
        if (cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows) continue;
        const cellCost = LAYER[g.tiles[cy * g.cols + cx]];
        if (cellCost === 0) continue;
        const nc = (curCost + cellCost) >>> 0;
        const k = cm.key(next);
        const old = cm.get(k);
        if (old[1] && nc >= old[0]) continue;
        cm.set(k, nc);
        heapPush(h, nc + cdist(goal, next), { c: next, w: cur.w + 1, cost: nc });
        pm.set(k, dir);
      }
    }
    if (!found) { res.steps = constructPath(start, fallback, pm); res.partial = true; }
    return res;
  };
  function constructPath(from, to, pm) {
    const p = new GridPath();
    let pos = to;
    for (;;) {
      const d = pm.get(pm.key(pos))[0];
      if (pos[0] === from[0] && pos[1] === from[1]) break;
      p.push(d);
      pos = revMove(pos, d);
    }
    return p;
  }

  // ======================= the game =======================
  const NUM_H = 40, NUM_V = 32, DIG_COST = 2;
  const ORDER = { none: 0, dig: 1, harvest: 2, deliver: 3, patrolMove: 4, repairOther: 5, vanguardFollow: 6, makeUnit: 7, creepAttack: 8, creepAfterAttack: 9 };
  const SAMPLES = { unitAck: 8, patrolLaser: 4, bowShot: 3, warriorHit: 4, explosion: 4, laserTurret: 3, gunnerShot: 2 };
  const W = (o) => o;
  const STATS = {
    core: { name: 'Core', botPriority: 10, speed: 80, maxHealth: 100, allied: true, energyUpkeep: 0 },
    harvester: { name: 'Harvester', botPriority: 3, speed: 96, maxHealth: 30, allied: true, energyUpkeep: 0.15, energyCost: 2, ironCost: 2 },
    patrol: { name: 'Patrol', botPriority: 0.5, speed: 110, maxHealth: 60, allied: true, energyUpkeep: 0.3, ironCost: 8,
      weapon: W({ damage: 8, reload: 1.8, attackRange: 140, projectileSpeed: 550, burstSize: 1, maxTargets: 1, projectile: true, fireSound: 'patrolLaser' }) },
    titan: { name: 'Titan', botPriority: 6, speed: 25, maxHealth: 200, allied: true, energyUpkeep: 1, energyCost: 1, ironCost: 30, stoneCost: 3,
      weapon: W({ damage: 7, reload: 3.1, attackRange: 195, projectileSpeed: 600, burstSize: 1, maxTargets: 5, projectile: true, fireSound: 'patrolLaser' }) },
    vanguard: { name: 'Vanguard', botPriority: 0.5, speed: 90, maxHealth: 50, allied: true, energyUpkeep: 0.55, energyCost: 2, ironCost: 9,
      weapon: W({ damage: 10, reload: 2.2, attackRange: 165, projectileSpeed: 600, burstSize: 1, maxTargets: 1, projectile: true, fireSound: 'vanguardShot' }) },
    generatorBot: { name: 'Mobile generator', botPriority: 5.0, speed: 30, maxHealth: 60, allied: true },
    repair: { name: 'Repair', botPriority: 9.0, speed: 40, maxHealth: 75, allied: true, energyUpkeep: 0.2 },
    generator: { name: 'Generator', botPriority: 11.0, maxHealth: 75, allied: true, building: true, ironCost: 1, stoneCost: 6 },
    barricade: { name: 'Barricade', botPriority: 4, maxHealth: 90, allied: true, building: true, ironCost: 3 },
    turret: { name: 'Turret', botPriority: 8, maxHealth: 85, allied: true, building: true, energyCost: 5, ironCost: 10,
      weapon: W({ damage: 14, reload: 4.5, attackRange: 180, beam: true, fireSound: 'laserTurret' }) },
    smelter: { name: 'Smelter', botPriority: 6, maxHealth: 130, allied: true, building: true, energyCost: 3, ironCost: 2, stoneCost: 5 },
    factory: { name: 'Factory', botPriority: 14, maxHealth: 120, allied: true, building: true, stoneCost: 14 },
    mutantBase: { name: 'Mutant base', maxHealth: 300, building: true, animated: true },
    warrior: { name: 'Mutant warrior', score: 2, maxHealth: 15, speed: 15, tiny: true, animated: true,
      weapon: W({ damage: 3, reload: 1.2, impactSound: 'warriorHit' }) },
    hunter: { name: 'Mutant hunter', score: 4, maxHealth: 14, speed: 25, tiny: true, animated: true,
      weapon: W({ damage: 5, reload: 2.0, attackRange: 120, projectileSpeed: 350, burstSize: 1, maxTargets: 1, projectile: true, fireSound: 'bowShot', arcPower: 2.5 }) },
    gunner: { name: 'Mutant gunner', score: 6, maxHealth: 22, speed: 20, tiny: true, animated: true,
      weapon: W({ damage: 6, reload: 1.7, attackRange: 160, projectileSpeed: 600, burstSize: 1, maxTargets: 1, projectile: true, fireSound: 'gunnerShot' }) },
    warlord: { name: 'Mutant warlord', score: 4, maxHealth: 25, speed: 30, tiny: true, animated: true,
      weapon: W({ damage: 8, reload: 1.4, impactSound: 'warriorHit' }) },
    jeep: { name: 'Monster', maxHealth: 140, building: true, animated: true,
      weapon: W({ damage: 3, reload: 1.9, attackRange: 230, burstSize: 3, maxTargets: 1, burstDelay: 0.1, projectileSpeed: 600, projectile: true, fireSound: 'gatling' }) }
  };
  for (const k in STATS) { const s = STATS[k]; s.key = k; for (const f of ['speed', 'energyUpkeep', 'energyCost', 'ironCost', 'stoneCost', 'score', 'botPriority']) if (s[f] === undefined) s[f] = 0;
    if (s.weapon) { const w = s.weapon; for (const f of ['attackRange', 'projectileSpeed', 'arcPower', 'burstSize', 'maxTargets', 'burstDelay']) if (w[f] === undefined) w[f] = 0; } }
  const FIRST_BUILDINGS = [STATS.generator, STATS.smelter], SECOND_BUILDINGS = [STATS.barricade, STATS.factory, STATS.turret];
  const LOOT = { unknown: 0, none: 1, extraStones: 2, easyDig: 3, iron: 4, largeIron: 5, lava: 6, flat: 7, botHarvester: 8, botVanguard: 9, botPatrol: 10, botRepair: 11, botTitan: 12, botGenerator: 13 };
  const CELL_NEIGHBORS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const DIAG = new Set([DIR_RIGHT | (DIR_UP << 2), DIR_RIGHT | (DIR_DOWN << 2), DIR_DOWN | (DIR_RIGHT << 2), DIR_DOWN | (DIR_LEFT << 2),
    DIR_LEFT | (DIR_DOWN << 2), DIR_LEFT | (DIR_UP << 2), DIR_UP | (DIR_LEFT << 2), DIR_UP | (DIR_RIGHT << 2)]);

  // ----- the battle (Runner + worldState + the scene's object list) -----
  function Battle(opts) {
    const B = this;
    opts = opts || {};
    B.rand = new GRand(opts.seed === undefined ? 1 : opts.seed);
    B.difficulty = opts.difficulty || 0;
    B.objects = []; B.added = [];                         // the ge root scene: added objects update from the next frame
    B.events = []; B.over = null; B.time = 0; B.frame = 0;
    B.width = 1920; B.height = 32 * NUM_V; B.caveWidth = 32 * NUM_H;
    B.rect = { min: V(0, 0), max: V(B.width, B.height) };
    B.caveRect = { min: V(0, 0), max: V(B.caveWidth, B.height) };
    B.innerCaveRect = { min: V(32, 32), max: V(B.caveWidth - 32, B.height - 32) };
    B.evolutionRate = [0.8, 1.0, 1.25][B.difficulty];
    B.energy = 20; B.iron = 0; B.stones = 0; B.lootSeq = 0; B.buildingSeq = 0;
    B.creepBaseLevel = 0; B.attackBudget = 5; B.notEnoughEnergy = 0;
    B.playerUnits = []; B.creeps = []; B.hardTerrain = []; B.resourceNodes = []; B.mountains = new Map();
    B.results = { botsCreated: 0, digs: 0 };
    B.grid = new Grid(B.width, B.height);
    B.astar = new AStar(B.grid.cols, B.grid.rows);
    B.camera = { offset: V(0, 0), w: 960, h: 540, worldW: 1920, worldH: 1080 };
    // Runner.Init
    B.computer = { attackGroup: [], attackDelay: B.rand.floatRange(...[[50, 65], [30, 40], [20, 30]][B.difficulty]) };
    const spawnPos = V((NUM_H - 1) * 32, 32 * B.rand.intRange(8, NUM_V - 8));
    B.spawnPos = spawnPos;
    B.initMap(spawnPos);
    B.core = B.newUnit(sub(add(spawnPos, V(16, 16)), V(32, 0)), STATS.core); B.addObject(B.core);
    B.addObject(B.newResource(sub(B.core.pos, V(64, 0)), 4));
    B.centerOn(spawnPos);
    B.placeCreeps();
    B.diggedRect = { min: sub(B.core.pos, V(15, 15)), max: add(B.core.pos, V(15, 15)) };
    B.energyRegenDelay = 10;
  }

  Battle.prototype.addObject = function (o) { this.added.push(o); if (o.init) o.init(this); };
  Battle.prototype.centerOn = function (p) { this.camera.offset = V(p.x - 480, p.y - 270); this.checkBounds(); };
  Battle.prototype.checkBounds = function () { const c = this.camera; c.offset = V(clamp(c.offset.x, 0, c.worldW - c.w), clamp(c.offset.y, 0, c.worldH - c.h)); };
  Battle.prototype.cameraContains = function (p) { const c = this.camera; return rectContains({ min: c.offset, max: V(c.w + c.offset.x, c.h + c.offset.y) }, p); };
  Battle.prototype.playGlobalSound = function (id) { const n = SAMPLES[id] || 1; if (n > 1) this.rand.intRange(0, n - 1); };
  Battle.prototype.playSound = function (id, pos) { if (this.cameraContains(pos)) this.playGlobalSound(id); };
  Battle.prototype.effect = function () { this.rand.bool(); };       // effectNode.Init: FlipHorizontal = rand.Bool()

  Battle.prototype.initMap = function (spawnPos) {
    const B = this;
    for (let i = 0; i < 32 * 40; i++) B.rand.floatRange(0, 1);    // cave background: 40 x 32 tile picks (RandPicker: one FloatRange each)
    for (let i = 0; i < 20 * 32; i++) B.rand.floatRange(0, 1);    // forest background: 20 x 32
    const tunnel = [];
    for (let i = 0; i < 8; i++) tunnel.push(V((NUM_H - 1 - i) * 32 + 16, spawnPos.y + 16));
    for (let y = 0; y < NUM_V; y++) for (let x = 0; x < NUM_H; x++) {
      const pos = V(x * 32 + 16, y * 32 + 16);
      if (tunnel.some(t => t.x === pos.x && t.y === pos.y)) { B.grid.setTile([x, y], TILE_MUD); continue; }
      const m = { kind: 'mountain', pos, outer: !rectContains(B.innerCaveRect, pos), loot: LOOT.unknown, disposed: false,
        init(b) { this.flip = b.rand.bool(); this.frame = b.rand.intRange(0, 1); } };
      B.addObject(m);
      B.grid.setTile([x, y], TILE_BLOCKED);
      B.mountains.set(B.grid.pack([x, y]), m);
    }
    B.randIterate(tunnel, pos => { B.revealNeighbors(pos); return false; });
  };

  Battle.prototype.placeCreeps = function () {
    const B = this, cp = B.core.pos;
    for (let i = 0; i < 3; i++) { const p = add(cp, V(32 * 13, 0)); B.addObject(B.newUnit(add(p, B.rand.offset(-12, 12)), STATS.warrior)); }
    { const p = add(cp, V(32 * 18, -128)); B.addObject(B.newUnit(add(p, B.rand.offset(-12, 12)), STATS.warlord)); }
    if (B.difficulty >= 1) for (let i = 0; i < 2; i++) { const p = add(cp, V(32 * 17, 32)); B.addObject(B.newUnit(add(p, B.rand.offset(-12, 12)), STATS.hunter)); }
    if (B.difficulty >= 2) { const p = add(cp, V(32 * 18, -32 * 5)); B.addObject(B.newUnit(add(p, B.rand.offset(-12, 12)), STATS.gunner)); }
    B.addObject(B.newUnit(add(cp, V(32 * 17, 96)), STATS.jeep));
    B.addObject(B.newUnit(add(cp, V(32 * 15, -32 * 6)), STATS.jeep));
    const base = B.newUnit(add(cp, V(32 * 18, -96)), STATS.mutantBase); B.addObject(base); B.creepBase = base;
  };

  Battle.prototype.randIterate = function (list, f) {
    if (list.length === 0) return null;
    if (list.length === 1) { const x = list[0]; return f(x) ? x : null; }
    const max = list.length - 1;
    let v = this.rand.intRange(0, max);
    const inc = this.rand.bool();
    for (let i = 0; i < list.length; i++) {
      const x = list[v];
      if (inc) v = v + 1 > max ? 0 : v + 1; else v = v - 1 < 0 ? max : v - 1;
      if (f(x)) return x;
    }
    return null;
  };
  const swapRemove = (list, x) => { const i = list.indexOf(x); if (i === -1) return; list[i] = list[list.length - 1]; list.length -= 1; };

  Battle.prototype.newUnit = function (pos, stats) {
    const B = this;
    const u = new Unit(B, stats); u.pos = pos; u.homePos = pos;
    if (stats.building) B.grid.setTile(B.grid.posToCoord(pos.x, pos.y), TILE_BLOCKED);
    if (stats.allied) B.playerUnits.push(u); else B.creeps.push(u);
    return u;
  };
  // EventDisposed of a unit, as data rather than a closure (so a saved battle can be restored and run on its own):
  // first worldState's handler, then the building spot's
  Battle.prototype.unitDisposed = function (n) {
    const B = this;
    if (n.stats.building) B.grid.setTile(B.grid.posToCoord(n.homePos.x, n.homePos.y), TILE_FLAT);
    if (n.stats.allied) {
      if (n === B.core) { B.core = null; B.over = B.over || { victory: false, time: B.time, level: B.creepBaseLevel }; B.events.push({ ev: 'defeat', t: B.time }); }
      swapRemove(B.playerUnits, n);
    } else {
      if (n === B.creepBase) { B.over = B.over || { victory: true, time: B.time, level: B.creepBaseLevel }; B.events.push({ ev: 'victory', t: B.time }); }
      swapRemove(B.creeps, n);
    }
    if (n.spot) n.spot.building = null;
  };
  function Resource(B, pos, amount) { this.B = B; this.kind = 'resource'; this.pos = pos; this.amount = amount; this.disposed = false; }
  Resource.prototype.dispose = function () { if (this.disposed) return; swapRemove(this.B.resourceNodes, this); this.disposed = true; };
  Battle.prototype.newResource = function (pos, amount) {
    const r = new Resource(this, pos, amount);
    this.resourceNodes.push(r);
    return r;
  };
  Battle.prototype.newHardTerrain = function (pos) {
    const B = this; let opts;
    if (B.buildingSeq === 0) opts = [STATS.generator, STATS.barricade];
    else if (B.buildingSeq === 2) opts = [STATS.generator, STATS.smelter];
    else { const a = B.rand.randElem(FIRST_BUILDINGS); const b = B.rand.randElem(SECOND_BUILDINGS); opts = [a, b]; }
    B.buildingSeq++;
    const t = { kind: 'hardTerrain', pos, buildOptions: opts, building: null, init(b) { this.flip = b.rand.bool(); } };
    B.hardTerrain.push(t);
    return t;
  };
  Battle.prototype.growDigged = function (p) { const r = this.diggedRect; if (r.min.x > p.x) r.min.x = p.x; if (r.max.x < p.x) r.max.x = p.x; if (r.min.y > p.y) r.min.y = p.y; if (r.max.y < p.y) r.max.y = p.y; };
  Battle.prototype.mountainAt = function (p) { return this.mountains.get(this.grid.pack(this.grid.posToCoord(p.x, p.y))) || null; };
  Battle.prototype.canDig = function (m) {
    if (m.outer) return false;
    const c = this.grid.posToCoord(m.pos.x, m.pos.y);
    for (const o of CELL_NEIGHBORS) { const p = [c[0] + o[0], c[1] + o[1]]; if (p[0] < 0 || p[1] < 0) continue; if (this.grid.getTile(p) !== TILE_BLOCKED) return true; }
    return false;
  };
  Battle.prototype.revealNeighbors = function (pos) {
    const c = this.grid.posToCoord(pos.x, pos.y);
    for (const o of CELL_NEIGHBORS) { const m = this.mountains.get(this.grid.pack([c[0] + o[0], c[1] + o[1]])); if (m) this.reveal(m); }
  };
  Battle.prototype.reveal = function (m) { if (m.loot !== LOOT.unknown || !this.canDig(m)) return; m.loot = this.selectLoot(); this.lootSeq++; };
  Battle.prototype.selectLoot = function () {
    const B = this, s = B.lootSeq, r = B.rand;
    switch (s) { case 0: return LOOT.botHarvester; case 3: return LOOT.flat; case 6: return LOOT.iron; case 8: return LOOT.botPatrol;
      case 11: return LOOT.botGenerator; case 20: return LOOT.botVanguard; case 77: return LOOT.botTitan; case 89: return LOOT.botRepair; }
    if (s % 5 === 0) {
      const roll = r.float();
      if (roll <= 0.4) {
        let gen = 0; if (s > 50) gen = 0.6; else if (s > 30) gen = 0.3;
        if (gen !== 0 && r.chance(gen)) return LOOT.botGenerator;
        return LOOT.botHarvester;
      }
      if (roll <= 0.6) return LOOT.botPatrol;
      if (roll <= 0.7) return LOOT.botGenerator;
      if (s > 32 && roll < 0.75) return LOOT.botRepair;
    }
    if (s % 3 === 0) {
      if (s > 25 && r.chance(0.4)) return LOOT.largeIron;
      if (s > 40 && r.chance(0.3)) return LOOT.largeIron;
      if (r.chance(0.5)) return LOOT.iron;
    }
    if (s % 4 === 0) { if (r.chance(0.55)) return LOOT.flat; }
    if (r.chance(0.15)) return LOOT.extraStones;
    if (r.chance(0.45)) return LOOT.easyDig;
    return LOOT.none;
  };
  Battle.prototype.upkeep = function () { let v = 0; for (const u of this.playerUnits) v += u.stats.energyUpkeep; return v; };
  Battle.prototype.energyRegen = function () {
    let regen = 1.0, gm = 1.0, gbm = 1.0;
    for (const u of this.playerUnits) {
      if (u.stats === STATS.generator) { regen += 1.1 * gm; gm = clampMin(gm - 0.1, 0.3); }
      else if (u.stats === STATS.generatorBot) { regen += 0.6 * gbm; gbm = clampMin(gbm - 0.1, 0.1); }
    }
    return regen - this.upkeep();
  };
  Battle.prototype.addEnergy = function (d) { if (d === 0) return; this.energy = clampMin(this.energy + d, 0); };
  Battle.prototype.addIron = function (d) { if (d === 0) return; this.iron += d; };
  Battle.prototype.addStones = function (d) { if (d === 0) return; this.stones += d; };
  Battle.prototype.tryBuy = function (s) {
    if (this.energy < s.energyCost) { this.notEnoughEnergy += 1; return false; }
    if (this.iron < s.ironCost) return false;
    if (this.stones < s.stoneCost) return false;
    this.addEnergy(-s.energyCost); this.addIron(-s.ironCost); this.addStones(-s.stoneCost);
    return true;
  };

  // input: {cursor: {x, y} in the 960 x 540 screen, dig, send, build: [b1..b4] (just pressed), pan: {r, d, l, u} (held)}
  Battle.prototype.handleInput = function (inp) {
    const B = this;
    const cw = add(inp.cursor, B.camera.offset);
    if (B.core && inp.send) { B.playGlobalSound('unitAck'); B.core.sendTo(cw); B.core.order = ORDER.none; B.events.push({ ev: 'order', t: B.time }); return; }
    if (B.core && inp.dig) {
      const m = B.mountainAt(cw);
      if (m) {
        if (!B.canDig(m)) return;
        if (B.energy < DIG_COST && m.loot !== LOOT.easyDig) { B.notEnoughEnergy += 1; return; }
        B.playGlobalSound('unitAck');
        B.core.sendTo(cw); B.core.order = ORDER.dig; B.core.orderTarget = m;
        return;
      }
    }
    for (let i = 0; i < 4; i++) if (inp.build && inp.build[i]) { B.doBuildAction(cw, i); return; }
    let px = 0, py = 0;
    const p = inp.pan || {};
    if (p.r) px += 8; if (p.d) py += 8; if (p.l) px -= 8; if (p.u) py -= 8;
    if (px === 0 && py === 0) {
      const c = inp.cursor;
      if (c.x > 960 - 8) px += 8; if (c.y > 540 - 8) py += 8; if (c.x < 8) px -= 8; if (c.y < 8) py -= 8;
    }
    if (px !== 0 || py !== 0) { B.camera.offset = add(B.camera.offset, V(px, py)); B.checkBounds(); }
  };
  Battle.prototype.doBuildAction = function (cw, i) {
    const B = this, c = B.grid.posToCoord(cw.x, cw.y);
    if (c[0] < 0 || c[1] < 0) return;
    if (B.grid.getTile(c) === TILE_FLAT) {
      if (i > 1) return;
      const spot = B.hardTerrain.find(t => { if (t.building) return false; const tc = B.grid.posToCoord(t.pos.x, t.pos.y); return tc[0] === c[0] && tc[1] === c[1]; });
      if (!spot) return;
      const s = spot.buildOptions[i];
      if (!B.tryBuy(s)) return;
      const nb = B.newUnit(spot.pos, s); B.addObject(nb); spot.building = nb;
      nb.spot = spot;
      return;
    }
    const factory = B.playerUnits.find(u => { if (u.stats !== STATS.factory || u.order !== ORDER.none) return false; const fc = B.grid.posToCoord(u.pos.x, u.pos.y); return fc[0] === c[0] && fc[1] === c[1]; });
    if (!factory) return;
    const s = [STATS.harvester, STATS.patrol, STATS.vanguard, STATS.titan][i];
    if (!B.tryBuy(s)) return;
    factory.orderTarget = s; factory.order = ORDER.makeUnit; factory.reload = B.rand.floatRange(15, 20);
  };

  Battle.prototype.computerUpdate = function (delta) {
    const B = this, p = B.computer;
    if (!B.creepBase || B.creepBase.disposed) return;
    p.attackDelay = clampMin(p.attackDelay - delta, 0);
    if (p.attackDelay === 0) { const d = B.maybeAttack(); p.attackDelay = d !== 0 ? d : B.rand.floatRange(2.5, 8.5); }
  };
  Battle.prototype.maybeAttack = function () {
    const B = this, p = B.computer, rng = B.rand;
    let budget = B.attackBudget; p.attackGroup.length = 0;
    B.randIterate(B.creeps, c => {
      if (c.stats.building || c.order !== ORDER.none || c.stats.score > budget) return false;
      budget -= c.stats.score; p.attackGroup.push(c); return budget <= 0;
    });
    if (p.attackGroup.length === 0) return rng.floatRange(8, 30);
    const extra = Math.trunc(B.creepBaseLevel / (2.2 * 60.0));
    let best = null, bestScore = 0;
    for (const u of B.playerUnits) {
      let s = u.stats.botPriority * rng.floatRange(0.8, 1.2);
      if (u.health < u.stats.maxHealth * 0.5) s *= 1.2;
      if (dist2(u.pos, B.creepBase.pos) < 200 * 200) s *= 1.5;
      if (s > bestScore) { bestScore = s; best = u; }
    }
    if (bestScore < 10 && rng.chance(0.4)) { B.attackBudget += 2 + extra; return rng.floatRange(15, 30); }
    if (!best) return 40;
    for (const u of p.attackGroup) { let dst = best.pos; if (rng.chance(0.4)) dst = add(dst, rng.offset(-64, 64)); u.sendTo(dst); u.order = ORDER.creepAttack; }
    B.attackBudget += 1 + extra;
    return rng.floatRange(20, 60);
  };

  // one logical frame of the ge root scene: controller (BattleController -> Runner), then objects, then the added ones
  Battle.prototype.update = function (delta, inp) {
    const B = this;
    if (B.over) return;
    B.frame++; B.time += delta;
    B.handleInput(inp || { cursor: V(480, 270) });
    B.computerUpdate(delta);
    B.energyRegenDelay -= delta;
    if (B.energyRegenDelay <= 0) { B.energyRegenDelay = 10; B.addEnergy(B.energyRegen()); }
    const live = [];
    for (const o of B.objects) { if (o.disposed) continue; if (o.update) o.update(delta); live.push(o); }
    B.objects = live.concat(B.added); B.added = [];
  };

  // ----- units -----
  function Unit(B, stats) {
    this.B = B; this.stats = stats; this.kind = 'unit';
    this.reload = 0; this.health = 0; this.path = new GridPath(); this.pathDest = V(0, 0); this.waypoint = V(0, 0);
    this.order = ORDER.none; this.orderTarget = null; this.specialDelay = 0; this.chargeDelay = 0; this.pos = V(0, 0); this.cargo = 0;
    this.disposed = false; this.spot = null;
  }
  Unit.prototype.init = function (B) {
    this.health = this.stats.maxHealth;
    if (this.stats.animated) B.rand.floatRange(0.1, 4.6);   // ge.Animation.Tick(rand) on a multi-frame sprite
    if (this.stats === STATS.mutantBase) this.reload = B.rand.floatRange(10, 20);
  };
  Unit.prototype.dispose = function () { if (this.disposed) return; this.B.unitDisposed(this); this.disposed = true; };
  Unit.prototype.sendTo = function (pos) {
    const B = this.B;
    const from = B.grid.posToCoord(this.pos.x, this.pos.y), to = B.grid.posToCoord(pos.x, pos.y);
    this.path = B.astar.buildPath(B.grid, from, to).steps;
    this.pathDest = B.grid.alignPos(pos.x, pos.y);
    this.waypoint = B.grid.alignPos(this.pos.x, this.pos.y);
  };
  Unit.prototype.onDamage = function (amount, attacker) {
    this.health = clampMin(this.health - amount, 0);
    if (this.health === 0) { this.destroy(); return; }
    if (this.order === ORDER.creepAfterAttack) { if (isZero(this.waypoint) && this.B.rand.chance(0.7)) this.sendTo(attacker.pos); }
  };
  Unit.prototype.destroy = function () {
    if (this.disposed) return;
    const B = this.B;
    if (this.stats.allied || this.stats.building) { B.playSound('explosion', this.pos); B.effect(); }
    else if (this.stats.tiny) B.effect();
    this.dispose();
  };
  Unit.prototype.speed = function () { let m = 1.0; if (this.cargo !== 0) m = 0.25; if (this.order === ORDER.repairOther) m += 0.75; return this.stats.speed * m; };
  Unit.prototype.update = function (delta) {
    const B = this.B;
    if (!isZero(this.waypoint)) {
      const np = moveTowards(this.pos, this.waypoint, this.speed() * delta);
      const reached = np.x === this.waypoint.x && np.y === this.waypoint.y;
      this.pos = np;
      if (reached) {
        if (this.path.hasNext()) {
          const next = nextPathWaypoint(B, this.pos, this.path);
          const off = this.stats.tiny ? B.rand.offset(-10, 10) : B.rand.offset(-2, 2);
          this.waypoint = add(next, off);
          return;
        }
        const order = this.order; this.order = ORDER.none; this.waypoint = V(0, 0);
        this.completeOrder(order);
      }
    }
    const s = this.stats;
    if (s === STATS.harvester) this.updateHarvester(delta);
    else if (s === STATS.patrol) this.updatePatrol(delta);
    else if (s === STATS.vanguard) this.updateVanguard(delta);
    else if (s === STATS.titan) this.updateTitan(delta);
    else if (s === STATS.generatorBot) this.updateGenerator();
    else if (s === STATS.repair) this.updateRepair(delta);
    else if (s === STATS.factory) this.updateFactory(delta);
    else if (s === STATS.turret || s === STATS.hunter || s === STATS.jeep) this.processWeapon(delta);
    else if (s === STATS.mutantBase) this.updateCreepBase(delta);
    else if (s === STATS.warrior) { this.processWeapon(delta); if (isZero(this.waypoint)) this.maybeCharge(delta, 140); }
    else if (s === STATS.gunner) { this.processWeapon(delta); if (isZero(this.waypoint) && this.order === ORDER.creepAfterAttack) this.maybeCharge(delta, 640); }
    else if (s === STATS.warlord) { this.processWeapon(delta); if (isZero(this.waypoint)) this.maybeCharge(delta, 200); }
  };
  function nextPathWaypoint(B, pos, path) {
    const cell = B.grid.posToCoord(pos.x, pos.y);
    const [d1, d2] = path.peek2();
    if (DIAG.has((d1 | (d2 << 2)) & 31)) {
      const other = move(cell, d2);
      if (B.grid.cost(other) !== 0) { path.skip(2); return B.grid.coordToPos(move(move(cell, d1), d2)); }
    }
    path.skip(1);
    return B.grid.coordToPos(move(cell, d1));
  }
  Unit.prototype.completeOrder = function (order) {
    const B = this.B;
    if (order === ORDER.dig) this.completeDig();
    else if (order === ORDER.harvest) this.completeHarvest();
    else if (order === ORDER.deliver) this.completeDeliver();
    else if (order === ORDER.repairOther) this.completeRepair();
    else if (order === ORDER.creepAttack || order === ORDER.creepAfterAttack) this.order = ORDER.creepAfterAttack;
    else if (order === ORDER.patrolMove) this.specialDelay = B.rand.floatRange(7, 10);
    else if (order === ORDER.vanguardFollow) this.specialDelay = B.rand.floatRange(3, 9);
  };
  Unit.prototype.completeRepair = function () {
    const B = this.B, o = this.orderTarget;
    if (o.disposed) return;
    if (dist(o.pos, this.pos) > 64) {
      if (rectContains(B.diggedRect, o.pos) && B.rand.chance(0.6)) { this.sendTo(o.pos); this.order = ORDER.repairOther; return; }
      this.reload = B.rand.floatRange(1, 5); return;
    }
    this.reload = B.rand.floatRange(10, 30);
    o.health = clampMax(o.health + 15, o.stats.maxHealth);
    B.effect();
  };
  Unit.prototype.completeDeliver = function () {
    const B = this.B, t = this.orderTarget;
    if (t.disposed) { this.order = ORDER.deliver; return; }
    if (t.stats === STATS.core) { if (dist2(t.pos, this.pos) > 64 * 64) { this.order = ORDER.deliver; return; } }
    else if (dist2(t.pos, this.pos) > 10 * 10) { this.waypoint = add(t.pos, B.rand.offset(-2, 2)); this.order = ORDER.deliver; return; }
    if (this.cargo === 0) return;
    B.addIron(this.cargo); this.cargo = 0;
  };
  Unit.prototype.completeHarvest = function () {
    const res = this.orderTarget;
    if (res.disposed || res.amount <= 0) return;
    res.amount--;
    if (res.amount <= 0) res.dispose();
    this.cargo = 1; this.order = ORDER.deliver; this.specialDelay = this.B.rand.floatRange(0.4, 0.8);
  };
  Unit.prototype.maybeCharge = function (delta, maxDist) {
    const B = this.B;
    this.chargeDelay -= delta;
    if (this.chargeDelay > 0) return;
    if (rectContains(B.caveRect, this.pos)) maxDist *= 3;
    const target = B.rand.randElem(B.playerUnits);
    if (!target) { this.chargeDelay = B.rand.floatRange(8, 12); return; }
    if (dist(target.pos, this.pos) > maxDist) { this.chargeDelay = B.rand.floatRange(1, 3.5); return; }
    this.chargeDelay = B.rand.floatRange(4, 15);
    this.sendTo(target.pos);
  };
  Unit.prototype.processWeapon = function (delta) {
    const B = this.B, w = this.stats.weapon;
    this.reload = clampMin(this.reload - delta, 0);
    if (this.reload !== 0) return;
    let range2 = w.attackRange * w.attackRange;
    const melee = range2 === 0;
    if (melee) range2 = 34.0 * 34.0;
    const targets = [];
    const pool = this.stats.allied ? B.creeps : B.playerUnits;
    B.randIterate(pool, o => {
      if (dist2(o.pos, this.pos) > range2) return false;
      if (!melee && !hasLineOfFire(B, this.pos, o.pos)) return false;
      targets.push(o);
      return targets.length >= w.maxTargets;
    });
    if (targets.length === 0) { this.reload = melee ? B.rand.floatRange(0.4, 1.1) : B.rand.floatRange(1.5, 3.5); return; }
    this.reload = w.reload * B.rand.floatRange(0.8, 1.2);
    if (melee) { targets[0].onDamage(w.damage, this); B.playSound(w.impactSound, targets[0].pos); return; }
    for (const t of targets) {
      if (w.projectile) {
        for (let i = 0; i < w.burstSize; i++) {
          const pr = new Projectile(this, t, add(t.pos, B.rand.offset(-6, 6)), i * w.burstDelay);
          B.addObject(pr);
        }
      } else {
        B.events.push({ ev: 'beam', from: this, to: t, t: B.time });
        t.onDamage(w.damage, this);
      }
    }
    B.playSound(w.fireSound, this.pos);
  };
  function hasLineOfFire(B, from, to) {
    let d = dist(from, to);
    if (d <= 40) return true;
    let p = from;
    while (d > 30) { p = moveTowards(p, to, 28); if (B.grid.getTile(B.grid.posToCoord(p.x, p.y)) === TILE_BLOCKED) return false; d -= 30; }
    return true;
  }
  Unit.prototype.updateCreepBase = function (delta) {
    const B = this.B, r = B.rand;
    B.creepBaseLevel += delta * B.evolutionRate;
    this.reload = clampMin(this.reload - delta, 0);
    if (this.reload !== 0) return;
    if (B.creeps.length > 200) { this.reload = 15; return; }
    if (B.creeps.length > 120 && r.chance(0.6)) { this.reload = r.floatRange(5, 10); return; }
    this.reload = r.floatRange(20, 30);
    const wx = r.floatRange(-32, 32); const wy = r.floatRange(32, 160);
    const wp = add(this.pos, V(wx, wy));
    let maxW = 5, minW = 2; if (B.difficulty === 2) { minW = 3; maxW = 6; }
    const n = r.intRange(minW, maxW);
    for (let i = 0; i < n; i++) {
      let s = STATS.warrior, ch = 0;
      if (B.creepBaseLevel > 60) ch = 0.08 * (B.creepBaseLevel / 60);
      if (ch !== 0 && r.chance(ch)) s = STATS.warlord;
      const u = B.newUnit(add(this.pos, r.offset(-8, 8)), s); B.addObject(u); u.sendTo(wp); u.order = ORDER.none;
    }
    const nA = clamp(Math.trunc(B.creepBaseLevel / 100.0), 0, B.difficulty + 2);
    for (let i = 0; i < nA; i++) { const u = B.newUnit(add(this.pos, r.offset(-8, 8)), STATS.hunter); B.addObject(u); u.sendTo(wp); u.order = ORDER.none; }
    if (B.creepBaseLevel > 300) {
      const nG = clamp(Math.trunc(B.creepBaseLevel / 300.0), 0, B.difficulty + 2);
      for (let i = 0; i < nG; i++) { const u = B.newUnit(add(this.pos, r.offset(-8, 8)), STATS.gunner); B.addObject(u); u.sendTo(wp); u.order = ORDER.none; }
    }
  };
  Unit.prototype.updateFactory = function (delta) {
    const B = this.B;
    if (this.order !== ORDER.makeUnit) return;
    this.specialDelay = clampMin(this.specialDelay - delta, 0);
    if (this.specialDelay === 0) { this.specialDelay = B.rand.floatRange(0.7, 1.4); B.effect(); }
    this.reload -= delta;
    if (this.reload > 0) return;
    this.reload = 0;
    const s = this.orderTarget; this.orderTarget = null; this.order = ORDER.none;
    B.addObject(B.newUnit(this.pos, s));
    B.results.botsCreated++;
  };
  Unit.prototype.updateRepair = function (delta) {
    const B = this.B;
    this.reload = clampMin(this.reload - delta, 0);
    if (this.order !== ORDER.none || !isZero(this.waypoint)) return;
    let target = null;
    if (this.reload === 0) target = B.randIterate(B.playerUnits, o => o !== this && !o.stats.building && o.health < o.stats.maxHealth && rectContains(B.diggedRect, o.pos));
    if (!target) { this.sendTo(randomSectorPos(B.rand, B.diggedRect)); return; }
    this.order = ORDER.repairOther; this.orderTarget = target; this.sendTo(target.pos);
  };
  function randomSectorPos(r, sec) { const x = r.floatRange(sec.min.x, sec.max.x); const y = r.floatRange(sec.min.y, sec.max.y); return V(x, y); }
  Unit.prototype.updateGenerator = function () { if (!isZero(this.waypoint)) return; this.sendTo(randomSectorPos(this.B.rand, this.B.diggedRect)); };
  Unit.prototype.updateTitan = function (delta) {
    const B = this.B;
    this.processWeapon(delta);
    if (!isZero(this.waypoint)) return;
    if (!B.creepBase || B.creepBase.disposed) return;
    this.sendTo(add(B.creepBase.pos, B.rand.offset(-140, 140))); this.order = ORDER.none;
  };
  Unit.prototype.updateVanguard = function (delta) {
    const B = this.B;
    this.processWeapon(delta);
    if (!isZero(this.waypoint)) return;
    if (!B.core || B.core.disposed) return;
    this.specialDelay = clampMin(this.specialDelay - delta, 0);
    if (this.specialDelay !== 0) return;
    this.sendTo(add(B.core.pos, B.rand.offset(-80, 80))); this.order = ORDER.vanguardFollow;
  };
  Unit.prototype.updatePatrol = function (delta) {
    const B = this.B;
    this.processWeapon(delta);
    if (!isZero(this.waypoint)) return;
    this.specialDelay = clampMin(this.specialDelay - delta, 0);
    if (this.specialDelay !== 0) return;
    if (B.rand.chance(0.2)) { this.specialDelay = B.rand.floatRange(3, 5); return; }
    this.sendTo(randomSectorPos(B.rand, B.diggedRect)); this.order = ORDER.patrolMove;
  };
  Unit.prototype.updateHarvester = function (delta) {
    const B = this.B;
    if (this.order === ORDER.harvest) return;
    if (this.order === ORDER.deliver) {
      this.specialDelay = clampMin(this.specialDelay - delta, 0);
      if (this.specialDelay !== 0) return;
      if (this.cargo === 0) { this.order = ORDER.none; return; }
      if (!isZero(this.waypoint)) return;
      let best = null, bd = Number.MAX_VALUE;
      for (const o of B.playerUnits) {
        let m = 1.0;
        if (o.stats === STATS.core) m = 1.6; else if (o.stats !== STATS.smelter) continue;
        const d = dist2(o.pos, this.pos) * m;
        if (d < bd) { bd = d; best = o; }
      }
      if (best) {
        if (dist2(best.pos, this.pos) < 16) { this.specialDelay = 2; return; }
        this.orderTarget = best; this.sendTo(best.pos);
      }
      return;
    }
    this.specialDelay = clampMin(this.specialDelay - delta, 0);
    if (this.specialDelay !== 0) return;
    let bd = Number.MAX_VALUE, best = null;
    for (const r of B.resourceNodes) { const d = dist2(r.pos, this.pos); if (d >= 512 * 512) continue; if (d < bd) { bd = d; best = r; } }
    if (best) { this.order = ORDER.harvest; this.orderTarget = best; this.sendTo(best.pos); return; }
    if (B.rand.chance(0.6)) this.specialDelay = B.rand.floatRange(2, 7);
    else { this.sendTo(randomSectorPos(B.rand, B.diggedRect)); this.order = ORDER.none; }
  };
  Unit.prototype.completeDig = function () {
    const B = this.B, m = this.orderTarget;
    if (m.disposed) return;
    if (dist(this.pos, this.pathDest) > 40) return;
    const cost = m.loot === LOOT.easyDig ? 0 : DIG_COST;
    if (B.energy < cost) { B.notEnoughEnergy += 1; return; }
    B.addEnergy(-cost); B.addStones(1);
    let tile = TILE_MUD, bot = null;
    switch (m.loot) {
      case LOOT.extraStones: B.addStones(2); break;
      case LOOT.iron: case LOOT.largeIron: {
        const a = m.loot === LOOT.largeIron ? [12, 30] : [4, 8];
        const amount = B.rand.intRange(a[0], a[1]);
        B.addObject(B.newResource(m.pos, amount)); break;
      }
      case LOOT.botHarvester: bot = STATS.harvester; break;
      case LOOT.botPatrol: bot = STATS.patrol; break;
      case LOOT.botGenerator: bot = STATS.generatorBot; break;
      case LOOT.botRepair: bot = STATS.repair; break;
      case LOOT.botVanguard: bot = STATS.vanguard; break;
      case LOOT.botTitan: bot = STATS.titan; break;
      case LOOT.flat: B.addObject(B.newHardTerrain(m.pos)); tile = TILE_FLAT; break;
    }
    if (bot) { B.addObject(B.newUnit(m.pos, bot)); B.results.botsCreated++; }
    B.growDigged(m.pos);
    B.grid.setTile(B.grid.posToCoord(m.pos.x, m.pos.y), tile);
    B.playSound('dig', m.pos);
    m.disposed = true;
    B.mountains.delete(B.grid.pack(B.grid.posToCoord(m.pos.x, m.pos.y)));
    B.revealNeighbors(m.pos);
    B.results.digs++;
  };

  // ----- projectiles -----
  function Projectile(attacker, target, toPos, fireDelay) {
    this.kind = 'projectile'; this.attacker = attacker; this.target = target; this.toPos = toPos; this.fireDelay = fireDelay;
    this.disposed = false; this.arcScale = 0; this.arcProg = 0;
  }
  Projectile.prototype.init = function () {
    this.pos = this.attacker.pos;
    const w = this.attacker.stats.weapon;
    if (w.arcPower !== 0) {
      let power = w.arcPower, speed = w.projectileSpeed;
      if (this.toPos.y >= this.pos.y) { power *= 0.6; speed *= 1.2; }
      const d = dist(this.pos, this.toPos), t = d / speed;
      this.arcScale = 1.0 / t;
      const pv = V(0, d * power);
      this.arcFrom = add(this.pos, pv); this.arcTo = add(this.toPos, pv); this.arcStart = this.pos;
    }
  };
  Projectile.prototype.update = function (delta) {
    const w = this.attacker.stats.weapon;
    if (this.fireDelay > 0) {
      if (this.attacker.disposed) { this.disposed = true; return; }
      this.fireDelay -= delta;
      if (this.fireDelay <= 0) this.arcStart = this.pos; else return;
    }
    if (this.arcScale === 0) {
      const tr = w.projectileSpeed * delta;
      if (dist(this.pos, this.toPos) <= tr) { this.detonate(); return; }
      this.pos = moveTowards(this.pos, this.toPos, tr);
      return;
    }
    this.arcProg += delta * this.arcScale;
    if (this.arcProg >= 1) { this.detonate(); return; }
    this.pos = cubicInterpolate(this.arcStart, this.arcFrom, this.toPos, this.arcTo, this.arcProg);
  };
  Projectile.prototype.detonate = function () {
    if (this.disposed) return;
    this.disposed = true;
    if (this.target.disposed) return;
    if (dist2(this.toPos, this.target.pos) > 20 * 20) return;
    this.target.onDamage(this.attacker.stats.weapon.damage, this.attacker);
  };

  // SAVE / RESTORE (the rewind of a rewind search): a deep copy of the whole battle graph - units, projectiles, the
  // grid, the A* scratch, the random generator's 607-word state - with every shared reference kept shared inside the
  // copy and only the constant stat tables shared with the original. The copy runs on its own: running it never
  // touches the original, so a search can fast-forward copies and keep the original as the rewind point.
  const SHARED = new Set();
  for (const k in STATS) { SHARED.add(STATS[k]); if (STATS[k].weapon) SHARED.add(STATS[k].weapon); }
  function cloneGraph(x, seen) {
    if (x === null || typeof x !== 'object') return x;              // numbers, strings, booleans, functions, BigInt
    if (SHARED.has(x)) return x;
    const hit = seen.get(x);
    if (hit) return hit;
    if (ArrayBuffer.isView(x)) { const c = x.slice(); seen.set(x, c); return c; }
    if (Array.isArray(x)) { const c = new Array(x.length); seen.set(x, c); for (let i = 0; i < x.length; i++) c[i] = cloneGraph(x[i], seen); return c; }
    if (x instanceof Map) { const c = new Map(); seen.set(x, c); for (const [k, v] of x) c.set(cloneGraph(k, seen), cloneGraph(v, seen)); return c; }
    if (x instanceof Set) { const c = new Set(); seen.set(x, c); for (const v of x) c.add(cloneGraph(v, seen)); return c; }
    const c = Object.create(Object.getPrototypeOf(x)); seen.set(x, c);
    for (const k of Object.keys(x)) c[k] = cloneGraph(x[k], seen);
    return c;
  }
  Battle.prototype.clone = function () { return cloneGraph(this, new Map()); };

  // the competition's score: whole seconds the core survives; destroying the mutant base counts as the whole episode
  Battle.prototype.score = function () { if (this.over && this.over.victory) return 600; return Math.floor(this.creepBaseLevel / this.evolutionRate); };

  root.CavebotsRules = { Battle, GoRand, GRand, STATS, LOOT, ORDER, TILE: { MUD: TILE_MUD, FLAT: TILE_FLAT, GRASS: TILE_GRASS, BLOCKED: TILE_BLOCKED }, NUM_H, NUM_V };
  if (typeof module !== 'undefined') module.exports = root.CavebotsRules;
})(typeof window !== 'undefined' ? window : globalThis);
