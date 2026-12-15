// The lobby hub's rules: who stands in one lobby shard and where, parties, and the match queue. Pure logic with no Cloudflare API,
// so lobby.test.mjs drives it directly and worker.js's Lobby Durable Object only carries messages in and out.
//   player -> lobby : {t:'hello',name,ch} {t:'pos',x,z,f,m} {t:'hero',ch} {t:'name',name} {t:'emote'} {t:'invite',to} {t:'accept',from}
//                     {t:'leaveParty'} {t:'queue'} {t:'unqueue'} {t:'now'}
//   lobby -> player : {t:'lwelcome',id,shard} {t:'full'} {t:'state',p,pt} {t:'emote',id} {t:'invite',from,name}
//                     {t:'note',msg} {t:'match',room,names}
// Every method takes the time in seconds (now) from the caller, so a test can step time without waiting.
import { cleanChat, mayChat } from '../chatrule.js';
export const SHARD_CAP = 16;     // players in one lobby shard; the next one arrives in the next shard
export const PARTY_MAX = 5;      // = sim.js MAX_HEROES: a party is one fight's worth of heroes
export const STREET = {x: 36, z0: -5.4, z1: 6.5};   // the hub is a shop street (RJ 12-13): walkable half width and depth
export const HUB_R = 12.5;       // the walkway ring's walkable radius (lobby.js draws the hub to this)
export const INVITE_R = 4;       // how close you stand to someone to invite them (a little slack over the client's 3.5)
export const INVITE_TTL = 20;    // an invite nobody answers lapses
export const QUEUE_WAIT = 6;     // a part-filled group waits this long for more players, then fights with who it has
export const NAME_MAX = 14;

const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const matchCode = (rnd = Math.random) => { let s = 'M'; for (let i = 0; i < 4; i++) s += A[Math.floor(rnd() * A.length)]; return s; };
export const cleanName = (n) => String(n == null ? '' : n).replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, NAME_MAX) || 'Hunter';

export function createLobby({ cap = SHARD_CAP, partyMax = PARTY_MAX, wait = QUEUE_WAIT, heroes = 22, rnd = Math.random } = {}) {
  const players = new Map(), parties = new Map(), invites = new Map(), out = [];
  let nextId = 1, nextParty = 1, dirty = true;
  const send = (to, m) => out.push({ to, m });
  const note = (to, msg) => send(to, { t: 'note', msg });
  const partyOf = (id) => { const p = players.get(id); return p && parties.get(p.party); };
  function newParty(id) { const pid = nextParty++; parties.set(pid, { id: pid, leader: id, members: [id], queued: null }); players.get(id).party = pid; return pid; }
  // a party's ticket: sent only to its members with a match; showing it on the way back puts them in one party again
  let clock = 0; const tickets = new Map();   // ticket -> { party, until }
  const TICKET_S = 1800;
  function rejoin(id, ticket, now) {
    const tk = typeof ticket === 'string' ? tickets.get(ticket) : null; if (!tk || tk.until < now) return;
    const pt = parties.get(tk.party);
    if (!pt || pt.members.includes(id)) { tk.party = players.get(id).party; return; }   // first one back: theirs is the party now
    if (pt.members.length >= partyMax) return;
    dropFromParty(id); pt.members.push(id); players.get(id).party = pt.id; dirty = true;
  }
  function dropFromParty(id) {
    const pt = partyOf(id); if (!pt) return;
    pt.members = pt.members.filter((m) => m !== id);
    if (!pt.members.length) { parties.delete(pt.id); return; }
    if (pt.leader === id) pt.leader = pt.members[0];
    if (pt.queued != null) { pt.queued = null; for (const m of pt.members) note(m, 'Your party changed, so the search stopped.'); }
  }
  const clampCh = (ch) => Math.max(0, Math.min(heroes - 1, ch | 0));

  function join(id0, { name, ch, party } = {}, now = 0) {
    if (players.size >= cap) return null;
    const id = id0 ?? nextId++, sx = (rnd() * 2 - 1) * 4, sz = 1 + rnd() * 4;
    players.set(id, { id, name: cleanName(name), ch: clampCh(ch), x: sx, z: sz, f: Math.PI, m: 0, party: 0, inMatch: false, joined: now });
    newParty(id); rejoin(id, party, now); dirty = true; return id;
  }
  function leave(id) {
    if (!players.has(id)) return;
    dropFromParty(id); players.delete(id);
    for (const k of [...invites.keys()]) { const [f, t] = k.split('>').map(Number); if (f === id || t === id) invites.delete(k); }
    dirty = true;
  }
  function move(id, { x, z, f, m } = {}) {
    const p = players.get(id); if (!p || ![x, z].every(Number.isFinite)) return;
    p.x = Math.max(-STREET.x, Math.min(STREET.x, x)); p.z = Math.max(STREET.z0, Math.min(STREET.z1, z)); p.f = Number.isFinite(f) ? f : p.f; p.m = m ? 1 : 0; dirty = true;
  }
  function hero(id, ch) { const p = players.get(id); if (p) { p.ch = clampCh(ch); dirty = true; } }
  function rename(id, name) { const p = players.get(id); if (p) { p.name = cleanName(name); dirty = true; } }
  // lobby chat: the rules are chatrule.js; a line goes to everyone in this shard
  const said = new Map();
  function chat(id, text, now = 0) {
    const p = players.get(id); if (!p) return 'no-player';
    const line = cleanChat(text); if (!line) return 'empty';
    let t = said.get(id); if (!t) said.set(id, t = []);
    if (!mayChat(t, now)) { note(id, 'Slow down a moment.'); return 'too-fast'; }
    send('*', { t: 'chat', id, name: p.name, text: line }); return 'ok';
  }
  function emote(id) { if (players.has(id)) send('*', { t: 'emote', id }); }

  function invite(from, to, now = 0) {
    const a = players.get(from), b = players.get(to);
    if (!a || !b || from === to) return 'no-player';
    if (a.party === b.party) { note(from, b.name + ' is already in your party.'); return 'same-party'; }
    if (Math.hypot(a.x - b.x, a.z - b.z) > INVITE_R) { note(from, 'Walk up to ' + b.name + ' to invite them.'); return 'too-far'; }
    if (partyOf(from).members.length >= partyMax) { note(from, 'Your party is full (' + partyMax + ').'); return 'party-full'; }
    invites.set(from + '>' + to, now + INVITE_TTL);
    send(to, { t: 'invite', from, name: a.name }); note(from, 'Invited ' + b.name + '.'); return 'ok';
  }
  function accept(to, from, now = 0) {
    const key = from + '>' + to, exp = invites.get(key); invites.delete(key);
    const a = players.get(from), b = players.get(to);
    if (!a || !b) { if (b) note(to, 'That player has left the lobby.'); return 'no-player'; }
    if (exp == null || exp < now) { note(to, 'That invite has lapsed.'); return 'no-invite'; }
    const pt = partyOf(from);
    if (pt.members.length >= partyMax) { note(to, a.name + "'s party is full."); return 'party-full'; }
    if (a.inMatch || b.inMatch) return 'in-match';
    dropFromParty(to);
    pt.members.push(to); players.get(to).party = pt.id;
    if (pt.queued != null) pt.queued = null;   // a new member stops the search: the leader starts it again for the bigger party
    for (const m of pt.members) note(m, b.name + ' joined ' + players.get(pt.leader).name + "'s party.");
    dirty = true; return 'ok';
  }
  function leaveParty(id) { const pt = partyOf(id); if (!pt || pt.members.length < 2) return; dropFromParty(id); newParty(id); note(id, 'You left the party.'); dirty = true; }

  function queue(id, now = 0) {
    const pt = partyOf(id); if (!pt) return 'no-player';
    if (pt.leader !== id) { note(id, 'Only the party leader can search for a match.'); return 'not-leader'; }
    if (pt.queued == null) { pt.queued = now; dirty = true; } return 'ok';
  }
  function unqueue(id) { const pt = partyOf(id); if (pt && pt.queued != null) { pt.queued = null; dirty = true; } }
  // PLAY NOW: the party goes to a fight at once, alone (solo still starts straight away)
  function now(id) {
    const pt = partyOf(id); if (!pt) return null;
    if (pt.leader !== id) { note(id, 'Only the party leader can start.'); return null; }
    return launch([pt], clock);
  }
  function launch(group, now = 0) {
    const room = matchCode(rnd), ids = group.flatMap((pt) => pt.members), names = ids.map((i) => players.get(i).name);
    for (const pt of group) pt.queued = null;
    for (const pt of group) {
      let ticket = null;
      if (pt.members.length > 1) { ticket = matchCode(rnd) + matchCode(rnd); tickets.set(ticket, { party: pt.id, until: now + TICKET_S }); }
      for (const i of pt.members) { players.get(i).inMatch = true; send(i, ticket ? { t: 'match', room, names, ticket } : { t: 'match', room, names }); }
    }
    dirty = true; return { room, ids };
  }
  // matchmaking: queued parties, oldest first, are packed first-fit into groups of up to partyMax; a group goes when it is full
  // or when its oldest party has waited `wait` seconds. A party is never split.
  function tick(t = 0) {
    clock = t;
    for (const [k, exp] of invites) if (exp < t) invites.delete(k);
    const q = [...parties.values()].filter((pt) => pt.queued != null && pt.members.every((m) => !players.get(m).inMatch)).sort((a, b) => a.queued - b.queued);
    const bins = [];
    for (const pt of q) { const n = pt.members.length, bin = bins.find((b) => b.n + n <= partyMax); if (bin) { bin.list.push(pt); bin.n += n; } else bins.push({ list: [pt], n, oldest: pt.queued }); }
    const launched = [];
    for (const b of bins) if (b.n >= partyMax || t - b.oldest >= wait) launched.push(launch(b.list, t));
    return launched;
  }
  function state(t = 0) {
    dirty = false;
    return { t: 'state', p: [...players.values()].map((p) => [p.id, p.name, p.ch, +p.x.toFixed(2), +p.z.toFixed(2), +p.f.toFixed(2), p.m, p.party]),
      pt: [...parties.values()].map((pt) => [pt.id, pt.leader, pt.members, pt.queued == null ? null : Math.floor(t - pt.queued)]) };
  }
  const drain = () => out.splice(0, out.length);
  return { join, leave, move, hero, rename, emote, chat, invite, accept, leaveParty, queue, unqueue, now, tick, state, drain, players, parties,
    get size() { return players.size; }, get dirty() { return dirty; } };
}
