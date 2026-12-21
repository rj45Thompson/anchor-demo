// Word Wheel on several phones: the host runs the race, each friend plays the same board on their own phone. Peer to peer (Trystero), no server of ours.
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.26.0/+esm', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => ABC[b % ABC.length]).join('');
export async function openRoom(code, host, h) { const { joinRoom } = await import(TRYSTERO), room = joinRoom({ appId: 'anchor-demo-word-wheel' }, 'ww-' + code);
  const mk = (n, cb) => { const a = room.makeAction(n), f0 = cb || (() => { }), f = (d, m) => f0(d, m && typeof m === 'object' ? m.peerId : m); if (Array.isArray(a)) { a[1](f); return { send: a[0] }; } if (typeof a.onMessage === 'function') a.onMessage(f); else a.onMessage = f; return { send: a.send }; }; const seats = new Map();
  const cfg = mk('cfg', host ? null : (d) => h.onCfg(d)), word = mk('word', host ? (d, id) => h.onWord(seats.get(id), d) : null), hint = mk('hint', host ? (d, id) => h.onHint(seats.get(id)) : null), state = mk('state', host ? null : (d) => h.onState(d)), res = mk('res', host ? null : (d) => h.onRes(d));
  room.onPeerJoin = (id => { if (host) { const seat = [1, 2, 3].find(s => ![...seats.values()].includes(s)); if (seat) { seats.set(id, seat); h.onJoin && h.onJoin(seats.size); } } });
  room.onPeerLeave = (id => { seats.delete(id); h.onLeave && h.onLeave(seats.size); });
  return { room, seats, count: () => seats.size, sendCfg: (c) => { for (const [id, seat] of seats) cfg.send({ ...c, seat }, id); }, sendWord: (w) => word.send(w), sendHint: () => hint.send(1), sendState: (s) => state.send(s), sendRes: (r, seat) => { for (const [id, s] of seats) if (s === seat) res.send(r, id); }, leave: () => room.leave() }; }
