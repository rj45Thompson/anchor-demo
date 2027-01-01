// A stand-in for trystero@0.26.0 (the pinned CDN import), served for that URL by a module hook. Contract copied from how the shipped clients use it
// (bomber, brawler, volley, swarmbreak, ogtd, houseofcars): makeAction(name) -> {send(data, {target}), onMessage = (data, {peerId})}; no {target} = everybody.
import module from 'node:module'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
export const DIR = process.env.BOMBER_DIR || path.join(import.meta.dirname, '..');
export const url = (f) => pathToFileURL(path.join(DIR, f)).href;
const rooms = new Map(); let n = 0; const later = (f) => setTimeout(f, 1);
globalThis.__trystero = { selfId: 'page', joinRoom(cfg, name) {
  const all = rooms.get(name) || rooms.set(name, new Set()).get(name), me = { id: 'peer' + (++n), acts: {}, room: null, gone: false };
  const room = { me, onPeerJoin: null, onPeerLeave: null,
    makeAction(k) { const a = { onMessage: null, send(data, opt) { const t = opt && typeof opt === 'object' ? opt.target : undefined, to = t == null ? null : [].concat(t);
      if (!me.gone) for (const p of all) if (p !== me && (!to || to.includes(p.id))) { const d = structuredClone(data); later(() => p.acts[k]?.onMessage?.(d, { peerId: me.id })); } return Promise.resolve(); } }; me.acts[k] = a; return a; },
    leave() { me.gone = true; all.delete(me); for (const p of all) later(() => p.room.onPeerLeave?.(me.id)); return Promise.resolve(); }, getPeers: () => ({}) };
  me.room = room; for (const p of all) later(() => { p.room.onPeerJoin?.(me.id); room.onPeerJoin?.(p.id); }); all.add(me); return room; } };
module.registerHooks({ resolve(s, c, next) { return s.includes('trystero') ? { url: 'data:text/javascript,export const joinRoom=(...a)=>globalThis.__trystero.joinRoom(...a);export const selfId="page";', shortCircuit: true } : next(s, c); } });
globalThis.location ||= { hostname: 'play.example', search: '', href: 'https://play.example/' };
// the version check at joining (core/rooms/version.js) reads the game's own files: here from the disk
{ const real = globalThis.fetch; globalThis.fetch = async (u, o) => String(u).startsWith('file:') ? new Response(await (await import('node:fs/promises')).readFile(new URL(u))) : real(u, o); }
export const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));
