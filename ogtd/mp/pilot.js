// One player's hands and panel: a cursor on their lane, what the buttons do, and the words their side of the screen shows.
// Buttons are the standard gamepad numbers, so a phone on the PhonePad relay and a real gamepad are the same thing.
import * as S from '../rules/sim.js';
import { ELS } from '../rules/elements.js';
import * as T from '../app/text.js';
import { LADDER, sentAlive, VERSUS } from '../rules/match.js';

export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9 };
export const COLORS = ['#4aa3ff', '#ff9d2e', '#5fd45a', '#e66bff'];   // blue, orange, green, magenta: players 1 to 4 (the couch match uses the first two)
export const WHY = { gold: 'Not enough gold', element: 'You need that element first', essence: 'You need an essence', lane: 'That is the road', taken: 'Something is already there', outside: 'Outside the field', blocks: 'That would block the road', reserved: 'That spot has to stay open', creep: 'An enemy is standing there', sealed: 'That would trap enemies', max: 'That element is already on its way', picks: 'No element picks left', tower: 'Wait for it to finish building', phase: 'The wave is already here', lost: 'Your castle has fallen', over: 'The game is over', stock: 'None of those to send yet', crowd: `${VERSUS.maxAlive} of yours are out already` };

export function choices(g) {
  return S.buildable(g).filter((d) => d.id === 'PRISM' ? ELS.every((e) => g.elem[e] >= 1) : S.meets(g, d));
}
export function ups(g, t) {
  if (t.clone) return [];
  return S.TOWER[t.type].up.slice().sort((a, b) => S.meets(g, S.TOWER[b]) - S.meets(g, S.TOWER[a]));
}
export function towerAt(g, cx, cy) {
  if (g.board.kind !== 'maze') return g.towers.find((t) => t.cx === cx && t.cy === cy) || null;
  return g.towers.find((t) => cx >= t.cx && cx <= t.cx + 1 && cy >= t.cy && cy <= t.cy + 1) || null;
}
export function cellCenter(g, cx, cy) {
  const b = g.board;
  return b.kind === 'maze' ? [(cx + 1) * b.cell, (cy + 1) * b.cell] : [(cx + 0.5) * b.tile, (cy + 0.5) * b.tile];
}

export class Pilot {
  constructor(seat) { this.seat = seat; this.reset(null); }
  reset(g) {
    const maze = g && g.board.kind === 'maze';
    [this.cx, this.cy] = maze ? [6, 6] : [2, 5];
    this.choice = 0; this.up = 0; this.menu = g && g.picks > 0 ? 'elements' : null; this.el = 0;
    this.sellArm = 0; this.msg = ''; this.msgAt = 0; this.held = null; this.next = 0; this.send = 0;
  }
  say(text) { this.msg = text; this.msgAt = performance.now(); }

  // The stick: one step when it is pushed, then steps while it is held. `wide` = the lane is drawn lying on its side.
  stick(g, ax, ay, now, wide) {
    let dx = 0, dy = 0;
    if (Math.max(Math.abs(ax), Math.abs(ay)) > 0.45) { if (Math.abs(ax) > Math.abs(ay)) dx = Math.sign(ax); else dy = Math.sign(ay); }
    if (!dx && !dy) { this.held = null; return; }
    const key = dx + ',' + dy;
    if (this.held === key && now < this.next) return;
    this.next = now + (this.held === key ? (g.board.kind === 'maze' ? 95 : 140) : 300);
    this.held = key;
    if (this.menu === 'elements') { this.el = (this.el + (dx || dy * 3) + 6) % 6; return; }
    if (wide) [dx, dy] = [-dy, dx];
    const b = g.board, mx = b.kind === 'maze' ? b.gw - 2 : b.cols - 1, my = b.kind === 'maze' ? b.gh - 2 : b.rows - 1;
    const was = towerAt(g, this.cx, this.cy);
    let x = this.cx + dx, y = this.cy + dy;
    if (was && b.kind === 'maze') while (x >= 0 && y >= 0 && x <= mx && y <= my && towerAt(g, x, y) === was) { x += dx; y += dy; }
    x = Math.max(0, Math.min(mx, x)); y = Math.max(0, Math.min(my, y));
    if (x !== this.cx || y !== this.cy) { this.cx = x; this.cy = y; this.sellArm = 0; this.up = 0; }
  }

  // One press. `cmd` sends a command for this player and returns (or resolves to) { ok, why }.
  async press(b, g, cmd, now) {
    const run = async (c, done) => {
      const r = await cmd(c);
      if (!r) return;
      if (r.ok) { if (done) done(r); } else this.say(WHY[r.why] || 'Not now');
    };
    if (g.phase === 'lost') return this.say(WHY.lost);
    const t = towerAt(g, this.cx, this.cy);
    if (this.menu === 'elements') {
      if (b === BTN.A) { const e = ELS[this.el]; return run(g.auto && !g.towers.length && !g.picks && e !== g.auto ? { c: 'swap', el: e } : { c: 'pick', el: e }, (r) => { this.say(r.instant ? `${T.EL_NAME[e]} is yours` : `A ${T.EL_NAME[e]} guardian is coming`); this.menu = null; }); }
      if (b === BTN.B) { this.el = (this.el + 1) % 6; return; }
      if (b === BTN.X) { this.menu = null; return; }
      if (b !== BTN.RB && b !== BTN.LT && b !== BTN.RT) return;
    }
    switch (b) {
      case BTN.A: {
        if (t) {
          if (t.busy > 0) return this.say(WHY.tower);
          const u = ups(g, t);
          if (!u.length) return this.say('This one is finished');
          return run({ c: 'upgrade', id: t.id, type: u[this.up % u.length] }, () => { this.up = 0; });
        }
        const list = choices(g);
        return run({ c: 'build', type: list[this.choice % list.length].id, cx: this.cx, cy: this.cy });
      }
      case BTN.B: { const n = t ? ups(g, t).length : choices(g).length; if (n) { if (t) this.up = (this.up + 1) % n; else this.choice = (this.choice + 1) % n; } return; }
      case BTN.X: this.menu = 'elements'; if (!g.picks) this.say('No element picks left'); return;
      case BTN.Y: {
        if (!t) return this.say('Put your square on a tower to sell it');
        if (t.busy > 0) return run({ c: 'cancel', id: t.id }, () => this.say('Cancelled'));
        if (now - this.sellArm > 2500) { this.sellArm = now; return this.say(`Press Y again to sell for ${T.fmt(S.sellValue(g, t))}`); }
        this.sellArm = 0;
        return run({ c: 'sell', id: t.id }, (r) => this.say(`Sold for ${T.fmt(r.gold)}`));
      }
      case BTN.LB: {
        if (!t) return this.say('Put your square on a tower first');
        const mode = S.TARGET_MODES[(S.TARGET_MODES.indexOf(t.mode) + 1) % 6];
        return run({ c: 'mode', id: t.id, mode }, () => this.say(`Aims at: ${T.MODE_NAME[mode]}`));
      }
      case BTN.RB: return g.opts.versus ? undefined : run({ c: 'call' });
      case BTN.LT: if (g.opts.versus) this.send = (this.send + 1) % LADDER.length; return;
      case BTN.RT: if (g.opts.versus) return run({ c: 'send', k: this.send }); return;
    }
  }
}

const gold = (n) => `<i class="coin">${T.fmt(n)}</i>`;
function card(view, def, price, on, why, key) {
  return `<div class="pick${on ? ' on' : ''}${why ? ' no' : ''}"${key != null ? ` data-pick="${key}"` : ''}><img alt="" src="${view.portrait(def.id)}"><span>${T.towerName(def)}${gold(price)}${why ? `<em>${why}</em>` : ''}</span></div>`;
}
export const lack = (g, def) => !S.meets(g, def) ? 'needs ' + T.recipe(def) : g.essence < def.essence ? 'needs an essence' : g.gold < S.priceOf(g, def) ? 'need ' + T.fmt(S.priceOf(g, def) - g.gold) + ' more' : '';

// The part of a player's panel that follows their square.
export function contextHtml(p, g, view) {
  if (g.phase === 'lost') return '<h4>Your castle has fallen</h4>';
  if (p.menu === 'elements') {
    const BEATS = { light: 'dark', dark: 'water', water: 'fire', fire: 'nature', nature: 'earth', earth: 'light' };
    return `<h4>Choose an element <small>${g.picks} pick${g.picks === 1 ? '' : 's'}</small></h4>` + ELS.map((e, i) => `<div class="pick el${i === p.el ? ' on' : ''}${g.elem[e] >= 3 || !g.picks ? ' no' : ''}" data-el="${i}"><b style="color:${T.EL_COLOR[e]}">${T.EL_MARK[e]}</b><span>${T.EL_NAME[e]} ${g.elem[e]}<em>double vs ${T.EL_MARK[BEATS[e]]} ${T.EL_NAME[BEATS[e]]}</em></span></div>`).join('') +
      '<p class="keys"><b>A</b> take it<br><b>B</b> or stick: another<br><b>X</b> close</p>';
  }
  const t = towerAt(g, p.cx, p.cy), room = g.opts.versus ? 2 : 4;
  if (t) {
    const def = S.TOWER[t.type], u = ups(g, t), i = u.length ? p.up % u.length : 0;
    const first = Math.min(Math.max(0, i - 1), Math.max(0, u.length - room));
    return `<h4>${T.towerName(def)} <small>${T.fmt(t.kills)} kills, aims at ${T.MODE_NAME[t.mode].toLowerCase()}</small></h4>` +
      (t.busy > 0 ? '<p>Building...</p>' : u.length ? u.slice(first, first + room).map((id, k) => card(view, S.TOWER[id], S.priceOf(g, S.TOWER[id]), first + k === i, lack(g, S.TOWER[id]), first + k)).join('') + (u.length > room ? `<p class="more">${i + 1} of ${u.length}</p>` : '') : '<p>Fully upgraded.</p>') +
      `<p class="keys">${t.busy > 0 ? '<b>Y</b> cancel' : `${u.length ? '<b>A</b> upgrade' + (u.length > 1 ? '<br><b>B</b> another upgrade' : '') + '<br>' : ''}<b>Y</b> sell for ${T.fmt(S.sellValue(g, t))}<br><b>LB</b> aim at something else`}</p>`;
  }
  const list = choices(g), i = p.choice % list.length;
  const first = Math.min(Math.max(0, i - 1), Math.max(0, list.length - room));
  return `<h4>Build here</h4>` + list.slice(first, first + room).map((d, k) => card(view, d, S.priceOf(g, d), first + k === i, lack(g, d), first + k)).join('') +
    (list.length > room ? `<p class="more">${i + 1} of ${list.length}</p>` : '') +
    `<p class="keys"><b>Stick</b> move your square<br><b>A</b> build${list.length > 1 ? '<br><b>B</b> another tower' : ''}<br><b>X</b> elements</p>`;
}

function els(g) {
  return `<div class="els">${ELS.map((e) => `<span class="${g.elem[e] ? '' : 'off'}" style="color:${T.EL_COLOR[e]}">${T.EL_MARK[e]}<b>${g.elem[e]}</b></span>`).join('')}${g.essence ? `<span class="ess">❖<b>${g.essence}</b></span>` : ''}</div>
    ${g.picks > 0 ? `<div class="picks">${g.picks} element pick${g.picks === 1 ? '' : 's'} waiting</div>` : ''}`;
}

function versusHtml(p, m) {
  const g = m.p[p.seat], d = LADDER[p.send], s = m.shop[p.seat][p.send];
  const no = s.stock < 1 ? (s.t > 0 ? `ready in ${Math.ceil(s.t)}s` : 'none left') : g.gold < d.cost ? `need ${T.fmt(d.cost - g.gold)} more` : '';
  return `<div class="nums"><div class="n gold"><i>Gold</i><b>${T.fmt(g.gold)}</b><s>+${T.fmt(m.income[p.seat])} in ${Math.ceil(m.payIn)}s</s></div><div class="n lives"><i>Lives</i><b>${g.lives}</b></div></div>
    ${els(g)}
    <div class="wave">Next element pick in ${Math.ceil(m.pickIn)}s<em>${sentAlive(m, p.seat)} of yours out, ${sentAlive(m, 1 - p.seat)} coming at you</em></div>
    <div class="sendbox${no ? ' no' : ''}" data-send><h4>Send an enemy <small>${p.send + 1} of ${LADDER.length}</small></h4>
      <div class="foe"><b style="color:${T.EL_COLOR[d.armor]}">${T.EL_MARK[d.armor]}</b><span>${d.name}${d.fly ? ', flies' : ''}<i>${T.fmt(d.cost)} gold, income +${d.income}</i><em>${no || `${s.stock} ready`}</em></span></div>
      <p class="keys"><b>RT</b> send it <b>LT</b> another</p></div>`;
}

export function statsHtml(g, m, p) {
  if (g.opts.versus) return versusHtml(p, m);
  const nextN = g.phase === 'break' ? g.wave + 1 : Math.max(1, g.wave);
  const info = S.waveInfo(g, nextN), it = g.interest;
  const ab = info.ability ? T.ABILITY[info.ability] : null;
  const interest = g.completed >= 55 ? '' : it.leaked.length ? '<s class="locked">interest locked</s>' : !it.on ? '<s>2% interest</s>' : `<s>+${Math.floor(g.gold * 0.02)} in ${Math.ceil(it.t)}s</s>`;
  return `<div class="nums"><div class="n gold"><i>Gold</i><b>${T.fmt(g.gold)}</b>${interest}</div><div class="n lives"><i>Lives</i><b>${g.lives}</b></div></div>
    <div class="wave">${nextN > g.last ? 'Boss ' + (nextN - g.last) : `Wave ${Math.min(g.last, nextN)}/${g.last}`} <span style="color:${T.EL_COLOR[info.armor]}">${T.EL_MARK[info.armor]} ${T.EL_NAME[info.armor]}</span>${ab ? ` <span class="ab">${ab[0]}</span>` : ''}${info.fly ? ' <span class="ab">Flying</span>' : ''}<em>${g.phase === 'break' ? `starts in ${Math.ceil(g.timer)}s` : g.phase === 'wave' ? 'under attack' : ''}</em></div>
    ${els(g)}`;
}
