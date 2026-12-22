// Online co-op for up to four, no server of our own (the same way brawler/ does it): Trystero finds the other browsers
// over public relays and connects them by WebRTC. The host's browser runs the show; guests send their sticks and draw what comes back.
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.26.0/+esm';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % ABC.length]).join('');

// two tabs on one machine, for tests: the same messages over a BroadcastChannel
function localRoom(code) {
  const ch = new BroadcastChannel('smashed-' + code), me = Math.random().toString(36).slice(2), on = {}, seen = new Set();
  const room = {selfId: me, onPeerJoin: null, onPeerLeave: null,
    makeAction(name) { return {set onMessage(fn) { on[name] = fn; }, send(data, opt) { ch.postMessage({kind: 'msg', name, data, from: me, to: opt?.target}); return Promise.resolve(); }}; }};
  ch.onmessage = ({data: m}) => {
    if (m.to && m.to !== me) return;
    if (!seen.has(m.from)) { seen.add(m.from); ch.postMessage({kind: 'here', from: me, to: m.from}); room.onPeerJoin?.(m.from); }
    if (m.kind === 'msg') on[m.name]?.(m.data, {peerId: m.from});
  };
  setTimeout(() => ch.postMessage({kind: 'here', from: me}), 50);
  return room;
}

export async function openRoom(code, host) {
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && new URLSearchParams(location.search).get('net') === 'local';
  let room, selfId;
  if (local) { room = localRoom(code); selfId = room.selfId; }
  else room = (await import(TRYSTERO).then((m) => { selfId = m.selfId; return m; })).joinRoom({appId: 'anchor-demo-smashed-tv'}, 'tv-' + code);
  const peers = new Map();   // host: guest id -> {input, at}
  let hostId = null, snap = null;
  const hi = room.makeAction('hi'), inp = room.makeAction('inp'), sn = room.makeAction('snap');
  let warned = false;   // one quiet note, not a line per snapshot when the relay or the other browser drops out
  const send = (a, data, target) => a.send(data, target ? {target} : undefined).catch((e) => { if (!warned) { warned = true; console.debug('Smashed TV online: a message was not sent', e); } });
  hi.onMessage = (d, meta) => { if (!host) hostId = meta.peerId; };
  inp.onMessage = (d, meta) => { if (host && peers.has(meta.peerId)) peers.set(meta.peerId, {input: d, at: performance.now()}); };
  sn.onMessage = (d, meta) => { if (!host && meta.peerId === hostId) snap = d; };
  room.onPeerJoin = (id) => { if (host && peers.size < 3) { peers.set(id, {input: null, at: 0}); send(hi, {}, id); } };
  room.onPeerLeave = (id) => { peers.delete(id); if (id === hostId) { hostId = null; snap = {gone: true}; } };
  return {host, peers, selfId, get hostId() { return hostId; }, take() { const s = snap; snap = null; return s; },
    sendInput(d) { if (hostId) send(inp, d, hostId); }, sendSnap(d) { for (const id of peers.keys()) send(sn, d, id); }};
}
