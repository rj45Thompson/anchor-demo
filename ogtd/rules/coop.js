// Co-op: one to four players on ONE shared map. Pure, like sim.js; the page (mp/coop.js) owns the clock.
// Shared on purpose: one castle, so one coin pool, one set of lives, one set of elements, one wave clock.
// What is per player: the cursor and hands (mp/pilot.js), who built which tower, and a few counts for the end screen.
// SOLO is one seat and nothing else: there are no computer players, now or in a bigger game.
import * as S from './sim.js';

export const MAX_SEATS = 4;
// Ours, not the source's: each extra player brings some gold and an element pick, so nobody opens with nothing to do. It arrives when that seat FIRST BUILDS,
// upgrades or sells (the first seat to act brings nothing, it is the solo game): a seat that only sits there adds no gold and no picks, so nobody can open
// four seats, leave three idle and play the one that builds with a bigger purse than a solo player.
export const EXTRA = { gold: 75, picks: 1 };

const fail = (why) => ({ ok: false, why });

export function newCoop(opts = {}) {
  const n = Math.max(1, Math.min(MAX_SEATS, Math.floor(Number(opts.players) || 1)));
  const o = { mode: 'classic', diff: 'normal', express: false, seed: 1, ...opts, players: n };
  const g = S.newGame({ mode: o.mode, diff: o.diff, express: o.express, seed: o.seed, players: n, source: !!o.source, waves: o.waves, short: !!o.short });
  return { v: 1, kind: 'coop', opts: o, n, g, t: 0, over: null, owner: {}, acted: [], last: Array.from({ length: n }, () => 0), stat: Array.from({ length: n }, () => ({ built: 0, upgraded: 0, sold: 0 })) };
}

// A seat that has not built, upgraded, sold or picked for ACTIVE_FOR seconds does not make the next wave bigger: an idle player never sinks the group.
// (Its gold and picks stay in the shared pool; everyone counts as active for the first minute.)
export const ACTIVE_FOR = 60;
export const activeSeats = (c) => Math.max(1, c.last.filter((t) => c.t - t < ACTIVE_FOR).length);
export function stepCoop(c) {
  if (c.over) return c;
  c.t += S.DT;
  c.g.activeSeats = activeSeats(c);
  S.step(c.g);
  if (c.g.phase === 'lost') c.over = { won: false, wave: c.g.completed };
  else if (c.g.won) c.over = { won: true, wave: c.g.completed };
  return c;
}

// One command from one seat, on the shared map. The result is the sim's own ({ ok, why }).
export function coopCommand(c, seat, cmd) {
  if (!Number.isInteger(seat) || seat < 0 || seat >= c.n) return fail('seat');
  if (c.over) return fail('over');
  const r = S.command(c.g, cmd);
  if (!r.ok) return r;
  if (cmd.c === 'build' || cmd.c === 'upgrade' || cmd.c === 'sell' || cmd.c === 'pick' || cmd.c === 'swap' || cmd.c === 'call') c.last[seat] = c.t;
  if ((cmd.c === 'build' || cmd.c === 'upgrade' || cmd.c === 'sell') && !c.acted.includes(seat)) {      // this seat's first real action: its share of gold and picks joins the pool
    c.acted.push(seat);
    if (c.acted.length > 1) { S.addGold(c.g, EXTRA.gold); c.g.picks += EXTRA.picks; }
  }
  const st = c.stat[seat];
  if (cmd.c === 'build') { c.owner[r.id] = seat; st.built++; }
  else if (cmd.c === 'upgrade') st.upgraded++;
  else if (cmd.c === 'sell') { delete c.owner[cmd.id]; st.sold++; }
  else if (cmd.c === 'cancel') delete c.owner[cmd.id];
  return r;
}

export const ownerOf = (c, id) => (c.owner[id] === undefined ? -1 : c.owner[id]);
// Enemies beaten by the towers a seat built (sold towers take their count with them).
export function seatKills(c, seat) {
  return c.g.towers.reduce((a, t) => a + (c.owner[t.id] === seat ? t.kills : 0), 0);
}
