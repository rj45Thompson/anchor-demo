// Draws a match: one lane per player, side by side or one at a time, each with its player's panel.
import * as S from '../rules/sim.js';
import { View } from '../render/scene.js';
import { mazeRoute } from '../rules/maze.js';
import * as T from '../app/text.js';
import * as snd from '../app/sound.js';
import { COLORS, choices, ups, towerAt, cellCenter, contextHtml, statsHtml } from './pilot.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// The road a maze lays down, and its numbered checkpoints. `x` keeps the route between frames ({ route, routeKey }).
export function drawRoute(view, c, g, x) {
  if (g.board.kind === 'maze') {
    const key = g.board.ver + '|' + (g.opts.seed || 0);
    if (key !== x.routeKey) { x.routeKey = key; x.route = mazeRoute(g.board); }
    c.beginPath();
    x.route.pts.forEach(([wx, wy], i) => { const [px, py] = view.screen(wx, wy); if (i) c.lineTo(px, py); else c.moveTo(px, py); });
    c.strokeStyle = 'rgba(150,100,45,.5)'; c.lineWidth = 6; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = 'rgba(255,233,168,.75)'; c.lineWidth = 1.2; c.setLineDash([5, 6]); c.stroke(); c.setLineDash([]);
    c.font = '700 10px Cinzel, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    g.board.points.forEach(([wx, wy], i) => {
      if (i === 0) return;
      const [px, py] = view.screen(wx, wy), r = 8;
      c.beginPath(); c.moveTo(px, py - r); c.lineTo(px + r, py); c.lineTo(px, py + r); c.lineTo(px - r, py); c.closePath();
      c.fillStyle = 'rgba(24,17,8,.88)'; c.fill(); c.strokeStyle = '#d9a93a'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#ffe9a8'; c.fillText(String(i), px, py + 1);
    });
  }
}

export class Stage {
  constructor(root, pilots, opts = {}) {
    this.root = root; this.pilots = pilots; this.show = 'split'; this.m = null; this.name = opts.name || ((p) => `Player ${p + 1}`);
    this.note = opts.note || (() => ''); this.context = opts.context || ((p, g, view) => contextHtml(pilots[p], g, view));
    this.panes = [0, 1].map((p) => {
      const box = el('div', `pane p${p}`);
      box.style.setProperty('--me', COLORS[p]);
      const gl = el('canvas', 'gl'), fx = el('canvas', 'fx');
      const side = el('div', 'side', '<div class="who"></div><div class="stats"></div><div class="ctx"></div><div class="msg"></div><div class="note"></div>');
      box.append(gl, fx, side);
      root.append(box);
      const q = (s) => side.querySelector(s);
      return { p, box, gl, fx, side, who: q('.who'), stats: q('.stats'), ctx: q('.ctx'), msg: q('.msg'), noteEl: q('.note'), view: new View(gl, fx), sig: {}, route: null, routeKey: '' };
    });
    addEventListener('resize', () => this.layout());
  }
  async load(onProgress) {
    const [a, b] = this.panes;
    await a.view.load(onProgress);
    b.view.lib = a.view.lib; b.view.mon = a.view.mon;      // the second lane draws the same painted monsters
    const board = S.newGame().board;
    for (const x of this.panes) x.view.setBoard(board);
    this.layout();
  }
  setMatch(m) {
    this.m = m;
    for (const x of this.panes) { x.view.reset(); x.view.setBoard(m.p[x.p].board); x.sig = {}; x.routeKey = ''; m.p[x.p].events = []; }
    this.layout();
  }
  layout() {
    const w = innerWidth, h = innerHeight;
    for (const x of this.panes) {
      const on = this.show === 'split' || this.show === x.p;
      x.box.hidden = !on;
      if (!on) continue;
      const split = this.show === 'split', pw = split ? Math.floor(w / 2) : w;
      x.box.style.left = (split && x.p === 1 ? pw : 0) + 'px';
      x.box.style.width = pw + 'px';
      const sw = Math.round(Math.min(pw * 0.38, Math.max(196, h * 0.34)));
      x.box.style.setProperty('--side', sw + 'px');
      x.box.style.setProperty('--fs', Math.max(10, Math.min(17, sw / 17)) + 'px');
      const right = split && x.p === 1;
      x.box.classList.toggle('right', right);
      x.view.resize(pw, h, { top: 4, bottom: 4, left: right ? 4 : sw, right: right ? sw : 4 });
    }
  }
  cycle() { this.show = this.show === 'split' ? 0 : this.show === 0 ? 1 : 'split'; this.layout(); }

  drain() {
    if (!this.m) return;
    for (const x of this.panes) {
      const g = this.m.p[x.p], evs = g.events; g.events = [];
      for (const ev of evs) {
        x.view.event(ev, g);
        const who = this.pilots[x.p];
        switch (ev.e) {
          case 'shot': snd.play(S.TOWER[S.towerById(g, ev.src)?.type]?.splash ? 'cannon' : 'bow'); break;
          case 'hit': snd.play('hit'); break;
          case 'splash': snd.play('boom'); break;
          case 'die': if (ev.gold) snd.play('coin'); break;
          case 'leak': snd.leak(ev); if (this.onLeak) this.onLeak(x.p, ev); break;
          case 'wave': snd.play('wave'); snd.setMusic('musicBattle'); break;
          case 'break': snd.setMusic('musicBuild'); break;
          case 'pick': who?.say('New element pick: press X'); break;
          case 'element': who?.say(`${T.EL_NAME[ev.el]} level ${ev.level}`); break;
          case 'essence': who?.say('+1 essence'); break;
          case 'placed': snd.play('build'); break;
          case 'stole': who?.say(ev.n === 1 ? 'You stole a life!' : `You stole ${ev.n} lives!`); snd.play('coin'); break;
        }
      }
    }
  }

  overlay(x, g, c, { ring, quad }) {
    const view = x.view, col = COLORS[x.p];
    drawRoute(view, c, g, x);
    const who = this.pilots[x.p], at = who && who.cursor ? who.cursor(g) : who;
    if (!at || at.cx == null || g.phase === 'lost') return;
    const t = towerAt(g, at.cx, at.cy);
    let wx, wy, range = null, bad = false;
    if (t) { wx = t.x; wy = t.y; range = S.rangeOf(g, t); }
    else {
      [wx, wy] = cellCenter(g, at.cx, at.cy);
      const list = choices(g);
      range = list.length ? list[(at.choice || 0) % list.length].range : null;
      bad = !!S.canPlace(g, at.cx, at.cy);
    }
    if (range && at.menu !== 'elements') ring(wx, wy, range + S.TOWER_RADIUS, col, col + '1c', 1.6, [7, 5]);
    quad(wx, wy, 80, bad ? '#ff5b4a' : col, bad ? 'rgba(255,70,50,.28)' : col + '40');
    quad(wx, wy, 88, col, null);
  }

  frame(dt, playing = true) {
    if (this.m && playing) { const gs = this.m.p, worst = gs.reduce((a, b) => (a.lives / a.startLives <= b.lives / b.startLives ? a : b)); snd.warn(gs[0].phase, gs[0].timer, worst.lives, worst.startLives); }   // build-time ticks and the low-lives heartbeat (the lane in most danger)
    for (const x of this.panes) {
      if (x.box.hidden) continue;
      const g = this.m ? this.m.p[x.p] : null;
      if (g) {
        x.view.sync(g, dt, 1);
        x.view.draw(g, { overlay: (c, f) => this.overlay(x, g, c, f) });
        const who = this.pilots[x.p];
        const set = (k, node, html) => { if (x.sig[k] !== html) { x.sig[k] = html; node.innerHTML = html; } };
        set('who', x.who, this.name(x.p));
        set('stats', x.stats, statsHtml(g, this.m, who));
        set('ctx', x.ctx, this.context(x.p, g, x.view));
        set('msg', x.msg, who && who.msg && performance.now() - who.msgAt < 3000 ? who.msg : '');
        const note = this.note(x.p);
        if (typeof note === 'string') set('note', x.noteEl, note);
        x.box.classList.toggle('out', g.phase === 'lost');
      } else x.view.draw(null, {});
    }
  }
}
