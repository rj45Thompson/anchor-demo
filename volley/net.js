// Saltwater Slam online: a friend joins by room code. See ONLINE.md. The host runs core.js; the guest sends input and draws snapshots.
// Imported only when someone opens PLAY WITH A FRIEND, so the game never waits on the CDN.
import { inApp, goLive } from '../core/rooms/live.js';   // in our downloads online opens the live page
import { checked } from '../core/rooms/version.js';   // everyone in a room has the same rules, or a friendly PLEASE UPDATE
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.26.0/+esm';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % ABC.length]).join('');

// two tabs on one machine, for tests/online.py: the same messages over a BroadcastChannel
function localRoom(code) {
  const ch = new BroadcastChannel('slam-' + code), me = Math.random().toString(36).slice(2), on = {}, seen = new Set();
  let closed = false;
  const room = {onPeerJoin: null, onPeerLeave: null, leave() { if (closed) return; closed = true; ch.postMessage({kind: 'bye', from: me}); ch.close(); },
    makeAction(name) { return {set onMessage(fn) { on[name] = fn; }, send(data, opt) { if (!closed) ch.postMessage({kind: 'msg', name, data, from: me, to: opt?.target}); return Promise.resolve(); }}; }};
  ch.onmessage = ({data: m}) => {
    if (m.to && m.to !== me) return;
    if (m.kind === 'bye') { seen.delete(m.from); room.onPeerLeave?.(m.from); return; }
    if (!seen.has(m.from)) { seen.add(m.from); ch.postMessage({kind: 'here', from: me, to: m.from}); room.onPeerJoin?.(m.from); }
    if (m.kind === 'msg') on[m.name]?.(m.data, {peerId: m.from});
  };
  addEventListener('pagehide', () => room.leave());
  setTimeout(() => ch.postMessage({kind: 'here', from: me}), 50);
  return room;
}

// seats: the kids friends may take, in the order they are handed out.
// h: onGuest(seat) / onGuestGone(seat) / onInput(seat, input) for the host; onWelcome() / onSnap(snapshot) / onFull() / onHostGone() for a guest
export async function openRoom(code, host, seats, h) {
  if (inApp()) return goLive();
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && new URLSearchParams(location.search).get('net') === 'local';
  const T = local ? null : await import(TRYSTERO);
  const room = await checked(import.meta.url, ['core.js', 'net.js'], () => local ? localRoom(code) : T.joinRoom({appId: 'anchor-demo-saltwater-slam'}, 'ss-' + code));
  const act = (name, on) => { const a = room.makeAction(name); a.onMessage = (data, meta) => on?.(data, meta.peerId); return a; };
  const send = (a, data, target) => a.send(data, target ? {target} : undefined).catch((e) => console.warn('Saltwater Slam online: a message was not sent', e));
  const guests = new Map();   // host: who has which seat
  let hostId = null;          // guest: who is running the game
  const hi = act('hi', host ? null : (d, id) => { if (d.full) { if (!hostId) h.onFull?.(); return; } hostId = id; h.onWelcome?.(); });
  const inp = act('inp', host ? (d, id) => { if (guests.has(id)) h.onInput?.(guests.get(id), d); } : null);
  const snap = act('snap', host ? null : (d, id) => { if (id === hostId) h.onSnap?.(d); });
  room.onPeerJoin = (id) => {
    if (!host || guests.has(id)) return;
    const seat = seats.find((s) => ![...guests.values()].includes(s));
    if (seat === undefined) { send(hi, {full: true}, id); return; }
    guests.set(id, seat); send(hi, {}, id); h.onGuest?.(seat);
  };
  room.onPeerLeave = (id) => {
    if (host && guests.has(id)) { const seat = guests.get(id); guests.delete(id); h.onGuestGone?.(seat); }
    else if (!host && id === hostId) { hostId = null; h.onHostGone?.(); }
  };
  return {
    sendInput: (d) => { if (!host && hostId) send(inp, d, hostId); },
    sendSnap: (d) => { for (const [id, seat] of guests) send(snap, {...d, seat}, id); },
    leave: () => room.leave(),
  };
}

const PLAYER = ['x', 'y', 'z', 'vx', 'vz', 'state', 'st', 'pose', 'poseT', 'human'];
const BALL = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'held', 'tossed', 'perfect', 'sup', 'hot', 'spin'];
const MATCH = ['phase', 'phaseT', 'score', 'touches', 'poss', 'last', 'server', 'winner', 'wonBy', 'rally', 'serving', 'to'];
const take = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
export function encode(m, id, kind, teams, events) {
  return {id, kind, teams, ev: events, m: take(m, MATCH), b: take(m.ball, BALL), p: m.players.map((q) => take(q, PLAYER))};
}
// puts a snapshot into the guest's copy of the match; places are eased to by ease()
export function decode(m, s) {
  Object.assign(m, s.m);
  const {x, y, z, ...ball} = s.b;
  Object.assign(m.ball, ball); m.ball.to = {x, y, z};
  s.p.forEach((n, i) => { const {x, y, z, ...rest} = n; Object.assign(m.players[i], rest); m.players[i].to = {x, y, z}; });
}
export function ease(m, dt) {
  const k = 1 - Math.exp(-20 * dt);
  for (const o of [m.ball, ...m.players]) if (o.to) { o.x += (o.to.x - o.x) * k; o.y += (o.to.y - o.y) * k; o.z += (o.to.z - o.z) * k; }
  for (const q of m.players) { q.st += dt; q.poseT += dt; }
}
