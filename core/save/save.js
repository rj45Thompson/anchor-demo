// A save that cannot stop a game or lose a player's progress: get/set never throw, a version with step-by-step upgrades, one bad entry never takes the rest with it, old keys are read and never deleted.
//   import { createStore } from '../../core/save/save.js';
//   const store = createStore({ ns: 'gembrawl', version: 2, upgrades: { 1: (all) => ({ ...all, cfg: { ...all.cfg, lv: 2 } }) }, legacy: [{ key: 'old-best', entry: 'best' }] });
//   store.get('cfg', { hu: 1 })   store.set('cfg', v) -> bool   store.update('rec', (r) => ..., {})   store.remove(name)   store.names()   store.broken (entries that could not be read)   store.dispose()
// No game words, no family or account data in here. Storage is injected (default window.localStorage); if it is missing or throws, the game keeps playing and remembers until the page closes.
const PREFIX = 'sv1';   // keys: <PREFIX>:<ns>:v (the version) and <PREFIX>:<ns>:e:<entry> (one JSON value each); one key per entry is what keeps one bad entry from hurting the others

function memoryStorage() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => Array.from(m.keys())[i] ?? null, get length() { return m.size; } }; }

// legacy: [{ key, entry, read?(raw) -> value }]: an old key a game used to write. Read when the new entry does not exist yet; the old key is never changed or deleted, so an older copy of the game still finds its progress.
export function createStore(o = {}) {
  const ns = String(o.ns || 'game'), version = Number.isInteger(o.version) && o.version >= 1 ? o.version : 1, upgrades = o.upgrades || {}, legacy = o.legacy || [];
  let st = o.storage; if (st === undefined) { try { st = globalThis.localStorage; } catch (e) { st = null; } }
  let usable = false; if (st) { try { st.getItem(PREFIX + ':probe'); usable = true; } catch (e) { usable = false; } }
  const mem = memoryStorage(), disk = usable ? st : null;
  const kv = PREFIX + ':' + ns + ':v', ke = (n) => PREFIX + ':' + ns + ':e:' + n;
  const cache = new Map(), self = { broken: [], error: null, version, storedVersion: 0, ahead: false, persistent: usable };
  const fail = (e) => { self.error = e && e.message ? String(e.message) : String(e); };
  const rawGet = (k) => { try { return disk ? disk.getItem(k) : mem.getItem(k); } catch (e) { fail(e); return null; } };
  const rawSet = (k, v) => { try { (disk || mem).setItem(k, v); return true; } catch (e) { fail(e); try { mem.setItem(k, v); } catch (e2) { /* nothing more to try */ } return false; } };
  const nameOk = (n) => typeof n === 'string' && /^[A-Za-z0-9_.\-]{1,60}$/.test(n);

  function entryNames() { const out = [], pre = PREFIX + ':' + ns + ':e:'; try { const s = disk || mem; for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(pre)) out.push(k.slice(pre.length)); } } catch (e) { fail(e); } return out; }
  function readEntry(n) { const raw = rawGet(ke(n)); if (raw === null) return { has: false }; try { return { has: true, value: JSON.parse(raw) }; } catch (e) { if (!self.broken.includes(n)) self.broken.push(n); return { has: true, bad: true, raw }; } }

  // open: read the version, upgrade step by step, fold in old keys
  function open() {
    const names = entryNames(); let v = parseInt(rawGet(kv), 10); if (!Number.isInteger(v) || v < 0) v = names.length ? 0 : version;   // entries without a version = made before versions existed: start at step 0
    self.storedVersion = v; if (v > version) { self.ahead = true; return; }   // a newer copy of the game wrote this: read what we can, change nothing about the version
    for (let step = v; step < version; step++) {
      const fn = upgrades[step]; if (typeof fn === 'function') {
        const all = {}; for (const n of entryNames()) { const r = readEntry(n); if (r.has && !r.bad) all[n] = r.value; }
        let next = null; try { next = fn(JSON.parse(JSON.stringify(all))); } catch (e) { fail(e); }
        if (!next || typeof next !== 'object') {   // the step failed as a whole: try each entry alone so one bad entry costs only itself
          next = {}; for (const n of Object.keys(all)) { try { const one = fn(JSON.parse(JSON.stringify({ [n]: all[n] }))); if (one && typeof one === 'object') Object.assign(next, one); else next[n] = all[n]; } catch (e) { fail(e); next[n] = all[n]; } }
        }
        for (const n of Object.keys(all)) if (!(n in next)) { rawSet(ke(n) + '.pre' + step, JSON.stringify(all[n])); try { (disk || mem).removeItem(ke(n)); } catch (e) { fail(e); } }   // an entry the step dropped is kept under another name, not lost
        for (const n of Object.keys(next)) if (nameOk(n)) rawSet(ke(n), JSON.stringify(next[n]));
      }
      rawSet(kv, String(step + 1));
    }
    if (v < version || rawGet(kv) === null) rawSet(kv, String(version));
  }
  try { open(); } catch (e) { fail(e); }

  function fromLegacy(n) { for (const l of legacy) { if (!l || l.entry !== n) continue; const raw = rawGetPlain(l.key); if (raw === null) continue; try { return { has: true, value: typeof l.read === 'function' ? l.read(raw) : JSON.parse(raw) }; } catch (e) { fail(e); } } return { has: false }; }
  function rawGetPlain(k) { try { return (disk || mem).getItem(k); } catch (e) { fail(e); return null; } }

  self.has = (n) => { if (!nameOk(n)) return false; return cache.has(n) || readEntry(n).has || fromLegacy(n).has; };
  self.get = (n, fb) => { try { if (!nameOk(n)) return fb; if (cache.has(n)) return cache.get(n); let r = readEntry(n); if (!r.has) r = fromLegacy(n); if (r.has && !r.bad) { cache.set(n, r.value); return r.value; } return fb; } catch (e) { fail(e); return fb; } };
  self.set = (n, value) => { try { if (!nameOk(n)) return false; const s = JSON.stringify(value); if (s === undefined) return false;
    if (self.broken.includes(n)) { const raw = rawGet(ke(n)); if (raw !== null) rawSet(ke(n) + '.bad', raw); self.broken = self.broken.filter((b) => b !== n); }   // a broken entry is kept under .bad before it is replaced
    cache.set(n, JSON.parse(s)); return rawSet(ke(n), s); } catch (e) { fail(e); return false; } };
  self.update = (n, fn, fb) => { try { return self.set(n, fn(self.get(n, fb))); } catch (e) { fail(e); return false; } };
  self.remove = (n) => { try { cache.delete(n); (disk || mem).removeItem(ke(n)); return true; } catch (e) { fail(e); return false; } };
  self.names = () => entryNames().filter((n) => !/\.(bad|pre\d+)$/.test(n));
  self.dispose = () => { cache.clear(); };
  return self;
}
