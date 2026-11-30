// DUNGEON DIVE - the rules of the Blarglike test game (Kaggle Generalist Gaming Agent public set), ported from the
// game's compiled GameMaker scripts (Blarglike.js: scr_init_game, scr_reset_map, scr_generate_map, scr_dig_room,
// scr_connect_rooms, scr_place_entities, scr_render_map, scr_move_player, scr_move_enemies, shuffleArray) and the
// GameMaker HTML5 runtime's own random generator (WELL512 variant, seeded by random_set_seed), copied verbatim so
// every dungeon and every butterfly step comes out the same as the original for the same daily seed.
// Plain original graphics live in the renderer; this file is rules only. Checked press for press against the real
// game's own state (blarg_truth.py in the toolkit).
(function (root) {
  'use strict';
  const W = 30, H = 20, ROOMS = 6, ENEMIES = 3, FOOD = 3, RECHARGE = 5, NUT_RECHARGE = 1, NUT_MAX = 999;
  const WALL = '#', FLOOR = '.', EXIT = 'X', PLAYER = '@', ENEMY = 'E', FOODC = 'A';

  // ---- GameMaker HTML5 runtime RNG (random_set_seed -> _hP, draws -> _mP), verbatim ----
  function GMRandom(seed) { this.state = []; this.f = 0; this.mask = 0xDA442D24; this.seed(seed); }
  GMRandom.prototype.seed = function (s) {
    let c = s | 0;
    for (let i = 0; i < 16; i++) { c = (((c * 214013 + 2531011) >> 16) & 0x7fffffff) | 0; this.state[i] = ~~c; }
    this.f = 0;
  };
  GMRandom.prototype.next = function () {
    const st = this.state; let a, b, c, z;
    a = st[this.f]; c = st[(this.f + 13) & 15]; b = a ^ c ^ (a << 16) ^ (c << 15);
    c = st[(this.f + 9) & 15]; c ^= (c >> 11); a = st[this.f] = b ^ c; z = a ^ ((a << 5) & this.mask);
    this.f = (this.f + 15) & 15; a = st[this.f]; st[this.f] = a ^ b ^ z ^ (a << 2) ^ (b << 18) ^ (c << 28);
    return ((st[this.f] & 0x7fffffff) / 2147483647.0);
  };
  GMRandom.prototype.random = function (n) { return this.next() * n; };
  GMRandom.prototype.irandom = function (n) { n = n | 0; const sign = n < 0 ? -1 : 1; const v = this.next() * (n + sign); this.next(); return ~~v; };

  function Game(date) {
    this.date = date;
    this.rng = new GMRandom(0);
    this.highScore = 0;
    this.restart();
  }

  // a new run: the controller's Create (scr_init_game) and first Step (scr_reset_map(true))
  Game.prototype.restart = function () {
    this.score = 0; this.moves = 0; this.batteryTotal = 0; this.batteryGrabbed = 0;
    this.rng.seed(this.date);
    this.resetMap(true);
  };

  Game.prototype.resetMap = function (fresh) {
    this.map = []; this.ent = []; this.rooms = [];
    if (fresh) {
      this.rng.seed(this.date);
      this.health = 50; this.healthMax = 50; this.nutrients = 1; this.floor = 1;
    } else {
      this.rng.seed(this.date + this.floor * 26);
    }
    this.generate(); this.place(); this.render();
  };

  Game.prototype.generate = function () {
    for (let h = 0; h < H; h++) { this.map[h] = []; this.ent[h] = []; for (let w = 0; w < W; w++) { this.map[h][w] = WALL; this.ent[h][w] = FLOOR; } }
    for (let i = 0; i < ROOMS; i++) {
      const w = Math.floor(this.rng.random(5)) + 4, h = Math.floor(this.rng.random(4)) + 3;
      const x = Math.floor(this.rng.random(W - w - 1) + 1), y = Math.floor(this.rng.random(H - h - 1) + 1);
      this.rooms.push([x, y, w, h]);
      for (let c = x; c < x + w; c++) for (let r = y; r < y + h; r++) if (c >= 0 && c < W && r >= 0 && r < H) this.map[r][c] = FLOOR;
    }
    for (let j = 1; j < this.rooms.length; j++) {
      const a = this.rooms[j - 1], b = this.rooms[j];
      let x1 = a[0] + Math.floor(a[2] / 2), y1 = a[1] + Math.floor(a[3] / 2);
      const x2 = b[0] + Math.floor(b[2] / 2), y2 = b[1] + Math.floor(b[3] / 2);
      while (x1 !== x2 || y1 !== y2) {
        if (x1 !== x2) x1 += Math.sign(x2 - x1); else if (y1 !== y2) y1 += Math.sign(y2 - y1);
        this.map[y1][x1] = FLOOR;
      }
    }
    const last = this.rooms[this.rooms.length - 1];
    this.exit = [last[0] + Math.floor(last[2] / 2), last[1] + Math.floor(last[3] / 2)];
    this.map[this.exit[1]][this.exit[0]] = EXIT;
  };

  Game.prototype.place = function () {
    const empty = [];
    for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) if (this.map[r][c] === FLOOR) empty.push([c, r]);
    const take = (icon) => {
      const i = Math.floor(this.rng.random(empty.length)); const t = empty[i]; empty.splice(i, 1);
      this.ent[t[1]][t[0]] = icon; return t;
    };
    take(PLAYER);
    for (let i = 0; i < ENEMIES; i++) take(ENEMY);
    for (let i = 0; i < FOOD; i++) take(FOODC);
  };

  // scr_render_map: every wall and floor tile it creates draws once from the generator (obj_wall / obj_floor
  // Create pick a random sprite frame) - column by column - and the butterflies are listed in that same order
  Game.prototype.render = function () {
    for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) { const t = this.map[r][c]; if (t === WALL || t === FLOOR) this.rng.next(); }
    this.enemies = [];
    for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) {
      const e = this.ent[r][c];
      if (e === PLAYER) { this.px = c; this.py = r; }
      else if (e === ENEMY) this.enemies.push({ x: c, y: r, status: 'free' });
    }
  };

  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  // one key press (scr_move_player): dir in 'up' | 'down' | 'left' | 'right'. -> an event name for the renderer
  Game.prototype.step = function (dir) {
    if (!(this.health > 0)) return 'over';
    let gotBattery = false, event = 'move';
    const [dx, dy] = DIRS[dir];
    const tile = this.map[this.py + dy][this.px + dx], tileEnt = this.ent[this.py + dy][this.px + dx];
    this.moves += 1;
    if (tileEnt === FLOOR) {
      if (tile === EXIT) {
        this.floor += 1; event = 'exit';
        this.resetMap(false);
      } else if (tile === FLOOR) {
        this.ent[this.py][this.px] = FLOOR; this.px += dx; this.py += dy; this.ent[this.py][this.px] = PLAYER;
      } else if (tile === WALL) {
        event = 'wall';
      }
    } else if (tileEnt === FOODC) {
      this.ent[this.py][this.px] = FLOOR; this.px += dx; this.py += dy;
      if (this.health + RECHARGE >= this.healthMax) this.health = this.healthMax; else this.health += RECHARGE + 1;
      this.batteryTotal += RECHARGE; this.batteryGrabbed += 1; gotBattery = true;
      this.ent[this.py][this.px] = PLAYER; event = 'battery';
    } else if (tileEnt === ENEMY) {
      for (const e of this.enemies) if (e.y === this.py + dy && e.x === this.px + dx) e.status = 'dead';
      if (this.nutrients + NUT_RECHARGE < NUT_MAX) this.nutrients += NUT_RECHARGE; else this.nutrients = NUT_MAX;
      if (this.health + RECHARGE * 2 >= this.healthMax) this.health = this.healthMax; else this.health += RECHARGE * 2 + 1;
      this.batteryTotal += RECHARGE * 2; event = 'catch';
    }
    this.health -= 1;
    if (!gotBattery && this.health <= 0) {
      this.highScore = Math.max(this.highScore, this.score); event = 'over';
      // the death bloom: for i in 1..nutrients the original creates 8 obj_grass around the player, and each
      // Create draws once from the generator - before the butterflies' last move, so it is simulated
      for (let i = 1; i < this.nutrients + 1; i++) for (let k = 0; k < 8; k++) this.rng.next();
    }
    this.score = this.floor * this.nutrients;
    this.moveEnemies();
    for (const e of this.enemies) e.status = 'free';
    return event;
  };

  Game.prototype.moveEnemies = function () {
    const m = this.map, en = this.ent;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.status === 'free') {
        let dirs = [];
        if (m[e.y - 1][e.x] === FLOOR && e.y > 0 && en[e.y - 1][e.x] === FLOOR) dirs.push('up');
        if (m[e.y + 1][e.x] === FLOOR && e.y < H && en[e.y + 1][e.x] === FLOOR) dirs.push('down');
        if (m[e.y][e.x - 1] === FLOOR && e.x > 0 && en[e.y][e.x - 1] === FLOOR) dirs.push('left');
        if (m[e.y][e.x + 1] === FLOOR && e.y < W && en[e.y][e.x + 1] === FLOOR) dirs.push('right');   // (sic: the original tests y < map_width)
        for (let k = dirs.length - 1; k > 0; k--) { const j = this.rng.irandom(k); const t = dirs[k]; dirs[k] = dirs[j]; dirs[j] = t; }
        if (dirs.length > 0) {
          const [dx, dy] = DIRS[dirs[0]];
          en[e.y + dy][e.x + dx] = ENEMY; en[e.y][e.x] = FLOOR; e.x += dx; e.y += dy;
        }
      }
      if (e.status === 'dead') { en[e.y][e.x] = FLOOR; this.enemies[i] = null; }
    }
    this.enemies = this.enemies.filter(Boolean);
  };

  root.BlargRules = { Game, GMRandom, W, H };
  if (typeof module !== 'undefined') module.exports = root.BlargRules;
})(typeof window !== 'undefined' ? window : globalThis);
