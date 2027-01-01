// Online co-op for up to four, no server of our own (the same way brawler/ does it): Trystero finds the other browsers
// over public relays and connects them by WebRTC. The host's browser runs the show; guests send their sticks and draw what comes back.
import { inApp, goLive } from '../core/rooms/live.js';   // in our downloads online opens the live page
import { checked } from '../core/rooms/version.js';   // everyone in a room has the same rules, or a friendly PLEASE UPDATE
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

// What another browser sends is never trusted: words lose the characters that make markup, everything else must be plain data.
// `res` (the results card) is the one piece of markup; the page shows it through safeCard only.
export function clean(v, key = '', deep = 0) {
  if (typeof v === 'string') return key === 'res' && deep === 1 ? v.slice(0, 20000) : v.slice(0, 200).replace(/[<>&"'`]/g, '');
  if (typeof v === 'number' || typeof v === 'boolean' || v == null) return v;
  if (deep > 6 || typeof v !== 'object') return null;
  if (Array.isArray(v)) return v.slice(0, 2000).map((q) => clean(q, '', deep + 1));
  return Object.fromEntries(Object.entries(v).slice(0, 200).map(([k, q]) => [k, clean(q, k, deep + 1)]));
}
// Builds the card anew from its words, line boxes, colours and our own pictures. DOMParser makes a dead document: nothing in it loads or runs.
export function safeCard(text) {
  const from = new DOMParser().parseFromString(String(text), 'text/html').body, out = document.createDocumentFragment();
  const copy = (a, b, deep) => { for (const n of a.childNodes) {
    if (n.nodeType === 3) { b.append(n.data); continue; }
    if (n.nodeType !== 1 || deep > 12 || !/^(DIV|SPAN|B|BR|IMG)$/.test(n.tagName)) continue;
    const e = document.createElement(n.tagName), st = n.getAttribute('style') || '';
    if (/^[\w\s:;,.#%()-]*$/.test(st) && !/url|fixed|absolute/i.test(st)) e.style.cssText = st;
    if (n.tagName === 'IMG') { let u; try { u = new URL(n.getAttribute('src'), location.href); } catch { continue; }
      if (u.origin !== location.origin && !/^data:image\//.test(u.href)) continue;
      e.src = u.href; e.alt = e.title = n.getAttribute('alt') || ''; e.width = e.height = 30; }
    copy(n, e, deep + 1); b.append(e); } };
  copy(from, out, 0); return out;
}

export async function openRoom(code, host) {
  if (inApp()) return goLive(host ? '' : '?join=' + code);
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && new URLSearchParams(location.search).get('net') === 'local';
  const T = local ? null : await import(TRYSTERO); let selfId = T?.selfId;
  const room = await checked(import.meta.url, ['page', 'net.js'], () => { if (!local) return T.joinRoom({appId: 'anchor-demo-smashed-tv'}, 'tv-' + code); const r = localRoom(code); selfId = r.selfId; return r; });   // this game's rules stand in its page
  const peers = new Map();   // host: guest id -> {input, at}
  let hostId = null, snap = null;
  const hi = room.makeAction('hi'), inp = room.makeAction('inp'), sn = room.makeAction('snap');
  let warned = false;   // one quiet note, not a line per snapshot when the relay or the other browser drops out
  const send = (a, data, target) => a.send(data, target ? {target} : undefined).catch((e) => { if (!warned) { warned = true; console.debug('online: a message was not sent', e); } });
  hi.onMessage = (d, meta) => { if (!host && !hostId) hostId = meta.peerId; };   // the first one to answer runs the show; nobody can take it over later
  inp.onMessage = (d, meta) => { if (host && peers.has(meta.peerId)) peers.set(meta.peerId, {input: clean(d), at: performance.now()}); };
  sn.onMessage = (d, meta) => { if (!host && meta.peerId === hostId) snap = clean(d); };
  room.onPeerJoin = (id) => { if (host && peers.size < 3) { peers.set(id, {input: null, at: 0}); send(hi, {}, id); } };
  room.onPeerLeave = (id) => { peers.delete(id); if (id === hostId) { hostId = null; snap = {gone: true}; } };
  return {host, peers, selfId, get hostId() { return hostId; }, take() { const s = snap; snap = null; return s; },
    sendInput(d) { if (hostId) send(inp, d, hostId); }, sendSnap(d) { for (const id of peers.keys()) send(sn, d, id); }};
}
