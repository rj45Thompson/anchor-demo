// Suds & Thunder: online co-op for two, no server of our own. Trystero finds the other browser over public relays and connects the two by WebRTC.
// The host's browser runs the game. The guest sends what they are pressing and draws what the host sends back.
// Imported only when someone opens the Online menu, so the game never waits on the CDN.
import {mustClear} from './core.js';
import { inApp, goLive } from '../core/rooms/live.js';   // in our downloads online opens the live page
import { checked } from '../core/rooms/version.js';   // everyone in a room has the same rules, or a friendly PLEASE UPDATE
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.26.0/+esm';
// three busy public relays instead of the library's long default list (one dead relay used to leave the host waiting for ever)
const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'];
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % ABC.length]).join('');

// two tabs on one machine, for tests/online.py: the same messages over a BroadcastChannel
function localRoom(code) {
  const ch = new BroadcastChannel('suds-' + code), me = Math.random().toString(36).slice(2), on = {}, seen = new Set();
  const room = {onPeerJoin: null, onPeerLeave: null, leave() { ch.postMessage({kind: 'bye', from: me}); ch.close(); },
    makeAction(name) { return {set onMessage(fn) { on[name] = fn; }, send(data, opt) { ch.postMessage({kind: 'msg', name, data, from: me, to: opt?.target}); return Promise.resolve(); }}; }};
  ch.onmessage = ({data: m}) => {
    if (m.to && m.to !== me) return;
    if (m.kind === 'bye') { seen.delete(m.from); room.onPeerLeave?.(m.from); return; }
    if (!seen.has(m.from)) { seen.add(m.from); ch.postMessage({kind: 'here', from: me, to: m.from}); room.onPeerJoin?.(m.from); }
    if (m.kind === 'msg') on[m.name]?.(m.data, {peerId: m.from});
  };
  setTimeout(() => ch.postMessage({kind: 'here', from: me}), 50);
  return room;
}

// h: onGuest() / onGuestGone() / onInput(input) / onAsk(request) for the host; onWelcome() / onSnap(snapshot) / onFull() / onHostGone() for the guest
export async function openRoom(code, host, h) {
  if (inApp()) return goLive();
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && new URLSearchParams(location.search).get('net') === 'local';
  let T = null;
  if (!local) T = await import(TRYSTERO);
  const room = await checked(import.meta.url, ['core.js', 'net.js'], () => local ? localRoom(code)
    : T.joinRoom({appId: 'anchor-demo-suds-and-thunder', relayConfig: {urls: RELAYS, redundancy: 3}, relayUrls: RELAYS, relayRedundancy: 3}, 'st-' + code));
  const act = (name, on) => { const a = room.makeAction(name); a.onMessage = (data, meta) => on?.(data, meta.peerId); return a; };
  const send = (a, data, target) => a.send(data, target ? {target} : undefined).catch((e) => console.warn('Suds & Thunder online: a message was not sent', e));
  let peer = null;   // host: the guest. guest: the host.
  const hi = act('hi', host ? null : (d, id) => { if (d.full) { h.onFull?.(); return; } peer = id; h.onWelcome?.(); });
  const inp = act('inp', host ? (d, id) => { if (id === peer) h.onInput?.(d); } : null);
  const ask = act('ask', host ? (d, id) => { if (id === peer) h.onAsk?.(d); } : null);
  const snap = act('snap', host ? null : (d, id) => { if (id === peer) h.onSnap?.(d); });
  room.onPeerJoin = (id) => {
    if (!host) return;
    if (peer && peer !== id) { send(hi, {full: true}, id); return; }
    peer = id; send(hi, {}, id); h.onGuest?.();
  };
  room.onPeerLeave = (id) => {
    if (id !== peer) return;
    peer = null;
    if (host) h.onGuestGone?.(); else h.onHostGone?.();
  };
  return {
    get joined() { return !!peer; },
    relayOk: () => !T || Object.values(T.getRelaySockets?.() || {}).some((w) => w.readyState === 1),
    sendInput: (d) => { if (!host && peer) send(inp, d, peer); },
    ask: (d) => { if (!host && peer) send(ask, d, peer); },
    sendSnap: (d) => { if (host && peer) send(snap, d, peer); },
    leave: () => room.leave(),
  };
}

// what the guest needs to draw the game
export function encode(g, events, mode) {
  return {a: g.area, m: g.money, b: g.beaten, sb: mustClear(g) ? 1 : 0, vs: g.versus || null, lk: g.lock, md: mode, ev: events,
    f: g.fighters.map((f) => ({id: f.id, kind: f.kind, look: f.look, team: f.team, player: f.player, x: f.x, y: f.y, z: f.z, vx: f.vx, face: f.face, state: f.state, t: f.t, move: f.move,
      hp: f.hp, grey: f.grey, away: f.away, max: f.max, flash: f.flash, inv: f.inv, way: f.way, open: f.open, stagger: f.stagger, mash: f.mash || 0, rise: f.rise || 0, tech: f.tech || 0, rung: f.rung || 0, hold: f.hold, held: f.held, limbs: f.limbs, struck: f.struck, stats: f.stats, moves: f.moves, special: f.special})),
    o: g.objects, fl: g.flying, c: g.coins};
}
// puts a snapshot into the guest's copy of the game. Fighters already on screen keep their place and are eased to the new one by ease().
export function decode(g, s) {
  const had = new Map(g.area === s.a ? g.fighters.map((f) => [f.id, f]) : []);
  g.area = s.a; g.money = s.m; g.beaten = s.b; g.shutBy = !!s.sb; g.versus = s.vs; g.lock = s.lk;
  g.fighters = s.f.map((n) => {
    const f = had.get(n.id);
    if (!f) return {...n, to: {x: n.x, y: n.y, z: n.z}};
    const {x, y, z, ...rest} = n;
    return Object.assign(f, rest, {to: {x, y, z}});
  });
  g.players = g.fighters.filter((f) => f.player >= 0).sort((a, b) => a.player - b.player);
  g.objects = s.o; g.flying = s.fl; g.coins = s.c;
  return g;
}
export function ease(g, dt) {
  const k = 1 - Math.exp(-18 * dt);
  for (const f of g.fighters) {
    f.x += (f.to.x - f.x) * k; f.y += (f.to.y - f.y) * k; f.z += (f.to.z - f.z) * k;
    f.t += dt; f.flash = Math.max(0, f.flash - dt);
  }
}
