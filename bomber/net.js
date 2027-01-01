// Online play, no server: Trystero (0.26) finds the other browsers over public relays and connects them by WebRTC (the same thing House
// of Cars uses). The host's browser runs the game; guests send their keys and draw what the host sends. Import it only when someone
// opens the Online menu, so the game never waits on the CDN.
import { inApp, goLive } from '../core/rooms/live.js';   // in our downloads online opens the live page
import { checked } from '../core/rooms/version.js';   // everyone in a room has the same rules, or a friendly PLEASE UPDATE
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.26.0/+esm';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % ABC.length]).join('');

// What another browser sends is never trusted: words lose the characters that make markup, everything else must be plain data (the same rule as swarmbreak/net.js).
export function clean(v, deep = 0) {
  if (typeof v === 'string') return v.slice(0, 400).replace(/[<>&"'`]/g, '');   // the longest honest one is the map, 195 tiles
  if (typeof v === 'number' || typeof v === 'boolean' || v == null) return v;
  if (deep > 6 || typeof v !== 'object') return null;
  if (Array.isArray(v)) return v.slice(0, 2000).map((q) => clean(q, deep + 1));
  return Object.fromEntries(Object.entries(v).slice(0, 200).map(([k, q]) => [k, clean(q, deep + 1)]));
}

export async function openRoom(code, host, h) {
  if (inApp()) return goLive(host ? '' : '?join=' + code);
  const { joinRoom, selfId } = await import(TRYSTERO);
  const room = await checked(import.meta.url, ['core.js', 'net.js'], () => joinRoom({ appId: 'anchor-demo-bakudan-bash' }, 'bb-' + code, { onJoinError: (d) => h.onError?.(d) }));
  const act = (name, on) => { const a = room.makeAction(name); a.onMessage = (data, meta) => { const d = clean(data); if (d && typeof d === 'object') on?.(d, meta.peerId); }; return a; };
  const send = (a, data, target) => a.send(data, target ? { target } : undefined).catch(() => {});
  const slots = new Map();   // peerId -> slot (host only)
  let mySlot = host ? 0 : -1, hostId = null;   // guests are connected to each other too; only the peer that dealt our seat is the host, and nobody takes that over later
  const hi = act('hi', host ? null : (d, id) => { if (hostId && id !== hostId) return; if (d.full) h.onFull?.(); else if ([1, 2, 3].includes(d.slot)) { hostId = id; mySlot = d.slot; h.onWelcome?.(d.slot); } });
  const inp = act('inp', host ? (d, id) => { const s = slots.get(id); if (s != null) h.onInput?.(s, d); } : null);
  const snap = act('snap', host ? null : (d, id) => { if (id === hostId) h.onSnap?.(d); });
  const pk = act('pick', host ? (d, id) => { const s = slots.get(id); if (s != null) h.onPick?.(s, d.c); } : null);
  const lob = act('lobby', host ? null : (d, id) => { if (id === hostId) h.onLobby?.(d.cast); });
  if (host) {
    room.onPeerJoin = (id) => {
      const used = new Set(slots.values()); let s = 1; while (used.has(s) && s < 4) s++;
      if (s >= 4) { send(hi, { full: true }, id); return; }
      slots.set(id, s); send(hi, { slot: s }, id); h.onRoster?.([0, ...slots.values()].sort());
    };
    room.onPeerLeave = (id) => { const s = slots.get(id); slots.delete(id); if (s != null) h.onLeave?.(s); h.onRoster?.([0, ...slots.values()].sort()); };
  } else room.onPeerLeave = (id) => { if (id === hostId) h.onHostGone?.(); };
  return {
    selfId, get slot() { return mySlot; }, peers: () => slots.size,
    sendPick: (c) => { if (!host) send(pk, { c }); },
    sendLobby: (cast) => { if (host && slots.size) send(lob, { cast }); },
    sendInput: (d) => { if (!host) send(inp, d); },
    sendSnap: (d) => { if (host && slots.size) send(snap, d); },
    leave: () => Promise.resolve(room.leave()).catch(() => {}),
  };
}
