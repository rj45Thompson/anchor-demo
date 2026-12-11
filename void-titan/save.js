// save.js - ONE versioned save for everything a player keeps on this device (RJ 12-10: "make sure that it saves your progress").
//
// THE OBJECT   {v, rev, savedAt, profile, wallet, unlocks, story, picks, settings, name, learn, records}
//   profile   progress.js shape: level, xp, total, wins, fights, team, beaten[] (the bosses ever beaten)
//   wallet    {coins, earned, spent, log[last 20: {why, d, at}]}   coins are whole numbers, never negative
//   unlocks   {heroes: bool (the Mega Boss unlock), owned: [permanent unlock ids]}
//   story     {flags: {name: string}}   the title flight / boss intro "seen" marks (cinema.js)
//   picks     {hero, lobbyHero, boss}   the last hero and boss the player chose
//   settings  the settings screen's record ({gore 0..1, sound, ...}; an old {blood} is migrated to gore); name = lobby name; learn = {tut, mob}
//   records   {fastest: {day, rows}, best: {bossId: seconds}}
//   next      UC-SBF32: what is set up in the lobby for the NEXT boss fight: {slip: null | {boss, bets: [{type, param, stake, mult}]}, loadout: [item ids]}
//             (an older save has no `next`; nextOf() adds the empty one in memory and the next save writes it)
// It lives in localStorage under 'brp-save'. The old scattered keys are READ ONCE into it (migrate) and then left alone.
//
// API (everything else is internal)
//   import {save, wallet} from './save.js'           the device's save (null storage -> errors are reported, play continues in memory)
//   save.data                      the live object; change a field then call save.save('why')
//   save.save(why) -> bool         write now. Unchanged data writes nothing. false = NOT saved: the reason is in save.error and was emitted
//   save.load() / save.reload()    read the stored save (migrating the old keys the first time); reload adopts what another tab wrote
//   save.isFresh()                 true when there is nothing worth continuing (first visit)
//   save.on(type, fn) -> off       types: 'saved' {why, rev} | 'wallet' {coins, d, why} | 'error' {why, message} | 'conflict' {why, mine, theirs} | 'loaded'
//   save.exportCode() -> string    'BRP1.<base64 of the JSON>.<checksum>'      save.importCode(code) -> summary, or THROWS and changes nothing
//   save.toJSON() / save.fromJSON(obj)   the seam for the later Google sign-in sync: fromJSON checks the object like an import
//   wallet.get()                   coins now
//   wallet.add(n, why)             n whole number > 0; saves; returns the new balance
//   wallet.spend(n, why) -> bool   false and NOTHING changes when n > coins; true after saving the spend
//   save.on('wallet', fn)          the HUD and shops refresh from this
// Rules: no silent fallbacks. A stored save that cannot be read sets save.broken and the game never overwrites it; a write that fails
// emits 'error'. Two tabs: every write carries rev; a tab whose rev is behind the stored one does not write (it emits 'conflict').

import {goreFromRecord} from './gorelevel.js';

export const SAVE_KEY = 'brp-save';
export const SCHEMA = 1;
export const OLD_KEYS = {profile: 'brp-profile', settings: 'sbf_settings', unlock: 'sbf_heroes_unlocked', learn: 'brp-learn', name: 'sbf_name', fastest: 'sbf_fastest', seenBoss: 'sbf-intro-seen', seenTitle: 'sbf-title-seen'};
const LOG_MAX = 20;

export function newSave() {
  return {v: SCHEMA, rev: 0, savedAt: 0,
    profile: {v: 1, level: 1, xp: 0, total: 0, wins: 0, fights: 0, team: 0, beaten: []},
    wallet: {coins: 0, earned: 0, spent: 0, log: []},
    unlocks: {heroes: false, owned: []}, story: {flags: {}}, picks: {hero: null, lobbyHero: null, boss: null},
    settings: {}, name: '', learn: {}, records: {fastest: null, best: {}}, next: {slip: null, loadout: []}};
}

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const isInt0 = (x) => Number.isInteger(x) && x >= 0;

// a save object is checked before it is used; every failure names the field. Returns the object, or throws.
export function validate(o) {
  if (!isObj(o)) throw new Error('save: not an object');
  if (!Number.isInteger(o.v)) throw new Error('save: no version');
  if (o.v > SCHEMA) throw new Error('save: made by a newer version of the game (v' + o.v + ', this one reads up to v' + SCHEMA + ')');
  if (o.v < 1) throw new Error('save: bad version ' + o.v);
  if (!isInt0(o.rev)) throw new Error('save: bad rev');
  if (typeof o.savedAt !== 'number' || o.savedAt < 0) throw new Error('save: bad savedAt');
  const p = o.profile;
  if (!isObj(p)) throw new Error('save: no profile');
  for (const k of ['level', 'xp', 'total', 'wins', 'fights', 'team']) if (typeof p[k] !== 'number' || !(p[k] >= 0)) throw new Error('save: bad profile.' + k);
  if (!Array.isArray(p.beaten) || p.beaten.some((b) => typeof b !== 'string')) throw new Error('save: bad profile.beaten');
  const w = o.wallet;
  if (!isObj(w) || !isInt0(w.coins) || !isInt0(w.earned) || !isInt0(w.spent) || !Array.isArray(w.log)) throw new Error('save: bad wallet');
  if (!isObj(o.unlocks) || typeof o.unlocks.heroes !== 'boolean' || !Array.isArray(o.unlocks.owned)) throw new Error('save: bad unlocks');
  if (!isObj(o.story) || !isObj(o.story.flags)) throw new Error('save: bad story');
  if (!isObj(o.picks)) throw new Error('save: bad picks');
  for (const k of ['hero', 'lobbyHero']) if (o.picks[k] !== null && !isInt0(o.picks[k])) throw new Error('save: bad picks.' + k);
  if (o.picks.boss !== null && typeof o.picks.boss !== 'string') throw new Error('save: bad picks.boss');
  if (!isObj(o.settings)) throw new Error('save: bad settings');
  if (typeof o.name !== 'string') throw new Error('save: bad name');
  if (!isObj(o.learn)) throw new Error('save: bad learn');
  if (!isObj(o.records) || !isObj(o.records.best)) throw new Error('save: bad records');
  for (const [b, s] of Object.entries(o.records.best)) if (typeof s !== 'number' || !(s > 0)) throw new Error('save: bad records.best.' + b);
  const f = o.records.fastest;
  if (f !== null && !(isObj(f) && typeof f.day === 'string' && Array.isArray(f.rows))) throw new Error('save: bad records.fastest');
  if (o.next !== undefined) validateNext(o.next);
  return o;
}

// UC-SBF32: the lobby's set-up for the next fight. A slip's stakes are whole coins above 0 (they already left the wallet); the loadout is item ids
function validateNext(n) {
  if (!isObj(n)) throw new Error('save: bad next');
  if (!Array.isArray(n.loadout) || n.loadout.some((i) => typeof i !== 'string') || new Set(n.loadout).size !== n.loadout.length) throw new Error('save: bad next.loadout');
  const sl = n.slip; if (sl === null) return;
  if (!isObj(sl) || typeof sl.boss !== 'string' || !Array.isArray(sl.bets) || !sl.bets.length) throw new Error('save: bad next.slip');
  for (const b of sl.bets) if (!isObj(b) || typeof b.type !== 'string' || !Number.isInteger(b.stake) || b.stake <= 0 || typeof b.mult !== 'number' || !(b.mult > 0) || !(b.param === null || typeof b.param === 'number')) throw new Error('save: bad next.slip bet');
}
// the next-fight record of a save's data, created empty in memory for a save written before UC-SBF32 (the caller saves when it changes it)
export function nextOf(data) { if (!data.next) data.next = {slip: null, loadout: []}; return data.next; }

// the old scattered keys -> one save. `get(key)` returns a string or null. A key that is present but broken THROWS (shown, never reset).
export function migrate(get) {
  const s = newSave(), used = [];
  const read = (k, parse) => { const raw = get(OLD_KEYS[k]); if (raw === null || raw === undefined) return undefined; used.push(OLD_KEYS[k]); try { return parse(raw); } catch (e) { throw new Error('old key ' + OLD_KEYS[k] + ' is unreadable: ' + e.message); } };
  const obj = (raw) => { const j = JSON.parse(raw); if (!isObj(j)) throw new Error('not an object'); return j; };
  const prof = read('profile', (raw) => { const p = obj(raw); for (const k of ['level', 'xp', 'total', 'wins', 'fights', 'team']) if (typeof p[k] !== 'number' || p[k] < 0) throw new Error('bad ' + k); if (!Array.isArray(p.beaten)) throw new Error('bad beaten'); return p; });
  if (prof) { s.profile = {...s.profile, ...prof}; if (prof.coins > 0) { const c = Math.floor(prof.coins); s.wallet.coins = c; s.wallet.earned = c; s.wallet.log.push({why: 'migrated from the profile', d: c, at: 0}); } delete s.profile.coins; }   // h-coins' interim profile.coins moves into the wallet once
  const set = read('settings', obj); if (set) { s.settings = set; s.settings.gore = goreFromRecord(set); delete s.settings.blood; }   // an old {blood} becomes the gore level (off 0, normal .5, extra 1)
  const un = read('unlock', (raw) => raw === '1'); if (un) s.unlocks.heroes = true;
  const lr = read('learn', obj); if (lr) s.learn = lr;
  const nm = read('name', (raw) => raw); if (nm) s.name = String(nm).slice(0, 14);
  const fa = read('fastest', obj); if (fa) s.records.fastest = fa;
  const sb = read('seenBoss', (raw) => raw); if (sb !== undefined) s.story.flags[OLD_KEYS.seenBoss] = sb;
  const st = read('seenTitle', (raw) => raw); if (st !== undefined) s.story.flags[OLD_KEYS.seenTitle] = st;
  s.migrated = used;
  return s;
}

// ---- the save code: 'BRP1.' + base64(utf-8 JSON) + '.' + fnv1a-32 checksum of the JSON (hex)
const fnv = (str) => { let h = 0x811c9dc5; const b = new TextEncoder().encode(str); for (const x of b) { h ^= x; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const b64 = (str) => { let bin = ''; for (const x of new TextEncoder().encode(str)) bin += String.fromCharCode(x); return btoa(bin); };
const unb64 = (t) => { const bin = atob(t); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder('utf-8', {fatal: true}).decode(u); };
export function encodeCode(obj) { const j = JSON.stringify(obj); return 'BRP1.' + b64(j) + '.' + fnv(j); }
export function decodeCode(code) {
  const parts = String(code || '').trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'BRP1') throw new Error('That is not a BossRipperPro save code (it should start with BRP1.).');
  let j; try { j = unb64(parts[1]); } catch (e) { throw new Error('The save code is damaged (it could not be decoded). Copy the whole code again.'); }
  if (fnv(j) !== parts[2]) throw new Error('The save code is damaged or was edited (its check did not match). Copy the whole code again.');
  let o; try { o = JSON.parse(j); } catch (e) { throw new Error('The save code is damaged (its contents are not readable).'); }
  try { return validate(o); } catch (e) { throw new Error('The save code decodes but is not a usable save: ' + e.message); }
}

const stable = (o) => JSON.stringify({...o, rev: 0, savedAt: 0});

export class Save {
  constructor(storage, now = () => Date.now()) {
    this.storage = storage; this.now = now; this.data = newSave(); this.error = null; this.broken = null; this.stored = null; this.ls = {};
    this.wallet = new Wallet(this);
  }
  on(type, fn) { (this.ls[type] = this.ls[type] || []).push(fn); return () => { this.ls[type] = this.ls[type].filter((f) => f !== fn); }; }
  emit(type, d) { for (const f of this.ls[type] || []) f(d); }
  fail(why, message) { this.error = message; this.emit('error', {why, message}); return false; }
  get(key) { try { return this.storage ? this.storage.getItem(key) : null; } catch (e) { throw new Error('This browser blocks saved data (' + e.message + ')'); } }
  // read the stored save; the first time (no 'brp-save') the old keys are migrated into one and it is written at once
  load() {
    this.error = null; this.broken = null;
    let raw;
    try { raw = this.get(SAVE_KEY); } catch (e) { this.data = newSave(); this.fail('load', 'Progress cannot be saved or loaded here: ' + e.message + '. You can still play; nothing will be kept.'); this.emit('loaded', this.data); return this.data; }
    if (raw === null || raw === undefined) {
      try { this.data = migrate((k) => this.get(k)); } catch (e) { this.data = newSave(); this.broken = e.message; this.fail('load', 'Your old saved progress could not be read: ' + e.message + '. It was left as it is; nothing will be overwritten.'); this.emit('loaded', this.data); return this.data; }
      this.stored = null; this.ok = true;
      if (this.data.migrated && this.data.migrated.length) this.save('migrated ' + this.data.migrated.length + ' old keys', true);
      delete this.data.migrated;
      this.stored = stable(this.data);
      this.emit('loaded', this.data); return this.data;
    }
    try { this.data = validate(JSON.parse(raw)); this.stored = stable(this.data); } catch (e) { this.data = newSave(); this.broken = e.message; this.fail('load', 'Your save could not be read: ' + e.message + '. It was left as it is; restore a save code from the profile screen to replace it.'); }
    this.emit('loaded', this.data); return this.data;
  }
  reload() { return this.load(); }
  // write now. force skips the "nothing changed" shortcut (migration).
  save(why, force = false) {
    if (this.broken) return this.fail(why, 'Not saved: the stored save is unreadable (' + this.broken + ') and is kept as it is. Restore a save code to replace it.');
    if (!this.storage) return this.fail(why, 'Not saved: this browser has no storage.');
    const body = stable(this.data);
    if (!force && body === this.stored) return true;
    let cur = null;
    try { const raw = this.get(SAVE_KEY); if (raw) cur = JSON.parse(raw); } catch (e) { return this.fail(why, 'Not saved: ' + e.message); }
    if (cur && Number.isInteger(cur.rev) && cur.rev > this.data.rev) { this.emit('conflict', {why, mine: this.data.rev, theirs: cur.rev}); return this.fail(why, 'Not saved: another tab saved newer progress (save ' + cur.rev + ', this tab has ' + this.data.rev + '). Reload this page to continue from it.'); }
    const next = {...this.data, rev: this.data.rev + 1, savedAt: this.now()};
    delete next.migrated;
    try { validate(next); this.storage.setItem(SAVE_KEY, JSON.stringify(next)); } catch (e) { return this.fail(why, 'Not saved: ' + e.message); }
    this.data.rev = next.rev; this.data.savedAt = next.savedAt; this.stored = body; this.error = null;
    this.emit('saved', {why, rev: next.rev, savedAt: next.savedAt}); return true;
  }
  isFresh() { const d = this.data; return d.profile.fights === 0 && d.wallet.earned === 0 && !d.unlocks.heroes && d.unlocks.owned.length === 0 && d.picks.hero === null; }
  toJSON() { return JSON.parse(JSON.stringify(this.data)); }
  // an object from outside (an import, or later the account sync) replaces the save once it passes validate; its rev is moved past ours so the write is newer
  fromJSON(obj, why = 'import') {
    const o = validate(JSON.parse(JSON.stringify(obj)));
    const keep = this.data, prevBroken = this.broken, prevStored = this.stored;
    let top = Math.max(o.rev, keep.rev);
    try { const raw = this.get(SAVE_KEY); if (raw) { const cur = JSON.parse(raw); if (Number.isInteger(cur.rev)) top = Math.max(top, cur.rev); } } catch (_) {}
    this.data = {...o, rev: top}; this.broken = null; this.stored = null;       // save() stamps top + 1, newer than everything seen
    if (!this.save(why, true)) { this.data = keep; this.broken = prevBroken; this.stored = prevStored; throw new Error(this.error); }
    this.emit('wallet', {coins: this.data.wallet.coins, d: 0, why}); this.emit('loaded', this.data);
    return this.summary();
  }
  summary() { const d = this.data; return {level: d.profile.level, coins: d.wallet.coins, beaten: d.profile.beaten.length, heroesUnlocked: d.unlocks.heroes, rev: d.rev}; }
  exportCode() { if (this.broken) throw new Error('Nothing to back up: the stored save is unreadable.'); return encodeCode(this.toJSON()); }
  importCode(code) { return this.fromJSON(decodeCode(code), 'import'); }
}

export class Wallet {
  constructor(sv) { this.sv = sv; }
  get() { return this.sv.data.wallet.coins; }
  add(n, why) {
    if (!Number.isInteger(n) || n <= 0) throw new Error('wallet.add: n must be a whole number above 0, got ' + n);
    if (!why) throw new Error('wallet.add: say why');
    const w = this.sv.data.wallet; w.coins += n; w.earned += n; this.note(why, n);
    this.sv.save('coins: ' + why); this.sv.emit('wallet', {coins: w.coins, d: n, why}); return w.coins;
  }
  spend(n, why) {
    if (!Number.isInteger(n) || n <= 0) throw new Error('wallet.spend: n must be a whole number above 0, got ' + n);
    if (!why) throw new Error('wallet.spend: say why');
    const w = this.sv.data.wallet; if (n > w.coins) return false;
    w.coins -= n; w.spent += n; this.note(why, -n);
    this.sv.save('spent: ' + why); this.sv.emit('wallet', {coins: w.coins, d: -n, why}); return true;
  }
  note(why, d) { const l = this.sv.data.wallet.log; l.push({why: String(why).slice(0, 40), d, at: this.sv.now()}); while (l.length > LOG_MAX) l.shift(); }
}

// the lobby's fastest-kill board speaks getItem/setItem on one key; this lets it keep using save.records.fastest (setItem changes memory; the caller calls save.save)
export function fastestStore(sv) {
  return {getItem: () => (sv.data.records.fastest ? JSON.stringify(sv.data.records.fastest) : null),
    setItem: (k, v) => { sv.data.records.fastest = JSON.parse(v); }};   // the caller saves, at the moment it chooses
}

// the device's save: localStorage when the browser lets us, else storage null (errors shown, play continues)
function deviceStorage() { try { const s = globalThis.localStorage; if (!s) return null; s.getItem(SAVE_KEY); return s; } catch (e) { return null; } }
export const save = new Save(deviceStorage());
export const wallet = save.wallet;
if (!save.storage) save.fail('load', 'This browser blocks saved data, so progress cannot be kept. You can still play.');
else save.load();
if (typeof addEventListener === 'function' && save.storage) addEventListener('storage', (e) => { if (e.key === SAVE_KEY && e.newValue) { try { const o = validate(JSON.parse(e.newValue)); if (o.rev > save.data.rev) { save.data = o; save.stored = stable(o); save.emit('loaded', save.data); save.emit('wallet', {coins: o.wallet.coins, d: 0, why: 'other tab'}); } } catch (err) { console.error('save: another tab wrote an unreadable save', err); } } });
