// LINE RUNNER - the rules of the Off Line test game (Kaggle Generalist Gaming Agent public set), ported line for
// line from offline_sim.py, which was itself read from the game's script.js + Ga plugins.js and matched the live game
// square for square (ledger G61). Plain original graphics live in the renderer; this file is rules only.
//  60 ticks/s; speed starts 4 and x1.0001 per tick; the player moves 4 px/tick sideways only, 32x32 at y = 448 in a
//  512 field; 5 squares + 2 potions placed by mulberry32 (seed 20260927, the same course every attempt); a tick with
//  any square overlapping costs 1 health, off the 5 px centre line 0.2; a potion restores 8 (cap 32); health 32;
//  score +1 per tick on the line, shown floor(score / 10).
(function (root) {
  'use strict';
  const W = 512, H = 512, PW = 32, LINE_X = W / 2 - 5 / 2, LINE_W = 5;
  const DAMAGE = 1, LINE_DAMAGE = 0.2, POTION = 8;

  function Rng(seed) { this.s = seed === undefined ? 20260927 : seed; }
  Rng.prototype.int = function (lo, hi) {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let s = this.s;
    let v = Math.imul(s ^ (s >>> 15), s | 1) >>> 0;
    v = (v ^ ((v + Math.imul(v ^ (v >>> 7), v | 61)) >>> 0)) >>> 0;
    return Math.floor((((v ^ (v >>> 14)) >>> 0) / 4294967296) * (hi - lo + 1)) + lo;
  };

  function hit(ax, ay, aw, ah, bx, by, bw, bh) {
    return Math.abs((ax + aw / 2) - (bx + bw / 2)) < (aw + bw) / 2 && Math.abs((ay + ah / 2) - (by + bh / 2)) < (ah + bh) / 2;
  }

  function Game() {
    this.rng = new Rng();
    this.speed = 4.0;
    this.obs = [];
    for (let i = 0; i < 5; i++) this.obs.push({ w: 32, h: 32 });
    this.pots = [{ w: 16, h: 16 }, { w: 16, h: 16 }];
    for (const o of this.obs) {                    // layCourse: width, height, y, x in this order
      o.w = this.rng.int(16, 32);
      o.h = this.rng.int(16, 32);
      o.y = this.rng.int(-o.h / 2 * 20, -o.h / 2);
      o.x = this.rng.int(W / 2.5, W - W / 2.5);
      o.vy = this.speed;
    }
    for (const p of this.pots) {
      p.y = this.rng.int(-p.h / 2 * 20, -p.h / 2);
      p.x = this.rng.int(W / 4, W - W / 4);
      p.vy = this.speed;
      p.vis = true;
    }
    this.px = W / 2 - PW / 2;
    this.py = H - 2 * PW;
    this.health = 32.0;
    this.score = 0;
    this.t = 0;
    this.over = false;
  }

  // dx in (-1, 0, 1): left, none, right
  Game.prototype.step = function (dx) {
    if (this.over) return this;
    this.t += 1;
    this.speed *= 1.0001;
    this.px = Math.min(Math.max(this.px + 4 * dx, 0), W - PW);
    let flag = false;
    for (const o of this.obs) {
      if (o.y > H + o.h) {
        o.x = this.rng.int(W / 4, W - W / 4);
        o.y = this.rng.int(-o.h / 2 * 20, -o.h / 2);
      }
      o.y += Math.trunc(o.vy);                     // Ga internal_move: y += vy | 0
      if (hit(this.px, this.py, PW, PW, o.x, o.y, o.w, o.h)) flag = true;
      o.vy = this.speed;
    }
    for (const p of this.pots) {
      if (p.y > H + p.h) {
        p.x = this.rng.int(W / 4, W - W / 4);
        p.y = this.rng.int(-p.h / 2 * 20, -p.h / 2);
        p.vis = true;
      }
      p.y += Math.trunc(p.vy);
      if (p.vis && hit(this.px, this.py, PW, PW, p.x, p.y, p.w, p.h)) {
        this.health = Math.min(32.0, this.health + POTION);
        p.vis = false;
      }
      p.vy = this.speed;
    }
    if (flag) this.health -= DAMAGE;
    if (!hit(this.px, this.py, PW, PW, LINE_X, 0, LINE_W, H)) this.health -= LINE_DAMAGE;
    else this.score += 1;
    if (this.health <= 0) this.over = true;
    return this;
  };

  Game.prototype.onLine = function () { return hit(this.px, this.py, PW, PW, LINE_X, 0, LINE_W, H); };

  root.OffLineRules = { Game, Rng, hit, W, H, PW, LINE_X, LINE_W };
  if (typeof module !== 'undefined') module.exports = root.OffLineRules;
})(typeof window !== 'undefined' ? window : globalThis);
