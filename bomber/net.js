// Online play, no server: Trystero (0.26) finds the other browsers over public relays and connects them by WebRTC (the same thing House
// of Cars uses). The host's browser runs the game; guests send their keys and draw what the host sends. Import it only when someone
// opens the Online menu, so the game never waits on the CDN.
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.26.0/+esm';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % ABC.length]).join('');

export async function openRoom(code, host, h) {
  const { joinRoom, selfId } = await import(TRYSTERO);
  const room = joinRoom({ appId: 'anchor-demo-bakudan-bash' }, 'bb-' + code, { onJoinError: (d) => h.onError?.(d) });
  const act = (name, on) => { const a = room.makeAction(name); a.onMessage = (data, meta) => on?.(data, meta.peerId); return a; };
  const send = (a, data, target) => a.send(data, target ? { target } : undefined).catch(() => {});
  const slots = new Map();   // peerId -> slot (host only)
  let mySlot = host ? 0 : -1, hostId = null;   // guests are connected to each other too; only the peer that dealt our seat is the host
  const hi = act('hi', host ? null : (d, id) => { if (d.full) h.onFull?.(); else if (d.slot != null) { hostId = id; mySlot = d.slot; h.onWelcome?.(d.slot); } });
  const inp = act('inp', host ? (d, id) => { const s = slots.get(id); if (s != null) h.onInput?.(s, d); } : null);
  const snap = act('snap', host ? null : (d) => h.onSnap?.(d));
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
    leave: () => room.leave(),
  };
}
