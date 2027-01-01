// Online: two browsers find each other by a 4-letter code and talk directly (Trystero over WebRTC, as Saltwater Slam does).
// The host runs the match and sends snapshots; the guest sends commands. No server of ours.
import { inApp, goLive } from '../../core/rooms/live.js';   // in our downloads online opens the live page
import { checked } from '../../core/rooms/version.js';   // everyone in a room has the same rules, or a friendly PLEASE UPDATE
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.26.0/+esm';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % ABC.length]).join('');
export const readCode = (s) => { const c = String(s || '').toUpperCase().replace(/[^A-Z]/g, ''); return /^[A-HJ-NP-Z]{4}$/.test(c) ? c : null; };

// h: onMessage(data) / onLink(up) / onFull()
export async function openRoom(code, host, me, h) {
  if (inApp()) return goLive(host ? '' : '#' + code);
  const { joinRoom } = await import(TRYSTERO);
  const room = await checked(import.meta.url, ['../rules/match.js', '../rules/sim.js', '../rules/elements.js', '../rules/maze.js', 'snap.js', 'net.js'], () => joinRoom({ appId: 'anchor-demo-og-tower-defense' }, 'ogtd-' + code));
  let other = null;            // the peer we are playing with
  let friend = null;           // host: the id of the player who holds seat 2, so they get it back after a drop
  const hello = room.makeAction('hi'), data = room.makeAction('d');
  const send = (a, d, target) => a.send(d, { target }).catch((e) => console.warn('OG Tower Defense online: a message was not sent', e));
  hello.onMessage = (d, meta) => {
    const id = meta.peerId;
    if (host) {
      if (!d || !d.id) return;
      if (friend && friend !== d.id && other) return send(hello, { full: true }, id);
      friend = d.id; other = id; send(hello, { ok: true }, id); h.onLink(true);
    } else if (d && d.ok) { other = id; h.onLink(true); }
    else if (d && d.full && !other) h.onFull?.();
  };
  data.onMessage = (d, meta) => { if (meta.peerId === other) h.onMessage(d); };
  room.onPeerJoin = (id) => { if (!host) send(hello, { id: me }, id); };
  room.onPeerLeave = (id) => { if (id === other) { other = null; h.onLink(false); } };
  return {
    send: (d) => { if (other) send(data, d, other); },
    get up() { return !!other; },
    drop() { other = null; },
    leave: () => room.leave(),
  };
}
