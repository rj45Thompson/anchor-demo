// What a player picked from their own device: which files are a Quake base game, which are a mod, and what this engine can do with them.
// Pure (bytes in, answers out): node checks it, tests/files.mjs. Nothing here sends anything anywhere. SPDX-License-Identifier: GPL-2.0-only
import {unzip} from '../dos/unzip.js';

const str = (u8, at, n) => { let s = ''; for (let i = 0; i < n && u8[at + i]; i++) s += String.fromCharCode(u8[at + i]); return s; };
const norm = (p) => p.replace(/\\/g, '/').replace(/^\.?\/+/, '').toLowerCase();

/** the files in a pak: [{name, at, size}], or null when it is not a pak (or is cut short) */
export function pakList(u8) {
  if (u8.length < 12 || str(u8, 0, 4) !== 'PACK') return null;
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dir = v.getUint32(4, true), len = v.getUint32(8, true), out = [];
  if (dir + len > u8.length || len % 64) return null;
  for (let p = dir; p < dir + len; p += 64) {
    const f = {name: norm(str(u8, p, 56)), at: v.getUint32(p + 56, true), size: v.getUint32(p + 60, true)};
    if (f.at + f.size > u8.length) return null;
    out.push(f);
  }
  return out;
}
/** loose files -> one pak. files: [{name, bytes}] */
export function makePak(files) {
  const total = files.reduce((n, f) => n + f.bytes.length, 12), u8 = new Uint8Array(total + files.length * 64), v = new DataView(u8.buffer);
  u8.set([80, 65, 67, 75]); v.setUint32(4, total, true); v.setUint32(8, files.length * 64, true);
  let at = 12, d = total;
  for (const f of files) {
    if (f.name.length > 55) throw new Error('a file name is too long: ' + f.name);
    u8.set(f.bytes, at); for (let i = 0; i < f.name.length; i++) u8[d + i] = f.name.charCodeAt(i);
    v.setUint32(d + 56, at, true); v.setUint32(d + 60, f.bytes.length, true); at += f.bytes.length; d += 64;
  }
  return u8;
}

/** zips opened (one inside another too), every path in small letters. picked: [{path, bytes}] */
export async function expand(picked, depth = 0) {
  const out = [];
  for (const f of picked) {
    const path = norm(f.path);
    if (/\.zip$/.test(path) && depth < 2) {
      let inside; try { inside = await unzip(f.bytes); } catch (e) { throw new Error(/method/.test(e.message) ? path + ' is packed in an old way this page cannot open. Unpack it on a computer and pick the files.' : path + ' is not a zip this page can read.'); }
      out.push(...await expand(inside.map((g) => ({path: g.path, bytes: g.contents})), depth + 1));
    } else out.push({path, bytes: f.bytes});
  }
  return out;
}
const dirOf = (p) => p.slice(0, p.lastIndexOf('/') + 1), base = (p) => p.slice(p.lastIndexOf('/') + 1);
const PAK = /^pak(\d+)\.pak$/, GAME_DIR = /^(maps|progs|sound|gfx|textures)\//;

// the paks and loose files of one game folder -> [{list, bytes}] in the order the engine reads them (later wins, as in Quake: loose files lie under the paks)
function layers(files, root) {
  const mine = files.filter((f) => f.path.startsWith(root)).map((f) => ({name: f.path.slice(root.length), bytes: f.bytes})), paks = [], loose = [];
  for (const f of mine) {
    const m = PAK.exec(f.name);
    if (m) { const list = pakList(f.bytes); if (!list) throw new Error(f.name + ' is damaged or not a Quake pak.'); paks.push({n: +m[1], list, bytes: f.bytes}); }
    else if (/^(progs\.dat|[\w-]+\.(cfg|rc|lmp|wad))$/.test(f.name) || GAME_DIR.test(f.name)) loose.push(f);
  }
  paks.sort((a, b) => a.n - b.n);
  if (loose.length) { const bytes = makePak(loose); paks.unshift({n: -1, list: pakList(bytes), bytes}); }
  return paks;
}
const has = (ls, name) => ls.some((l) => l.list.some((f) => f.name === name));
/** a file as the engine would find it */
export function read(ls, name) {
  for (let i = ls.length - 1; i >= 0; i--) { const f = ls[i].list.find((g) => g.name === name); if (f) return ls[i].bytes.subarray(f.at, f.at + f.size); }
  return null;
}

/** the base game: {paks: [Uint8Array], full, maps} or throws with a sentence for the player */
export async function readBase(picked) {
  const files = await expand(picked);
  const roots = [...new Set(files.filter((f) => PAK.test(base(f.path))).map((f) => dirOf(f.path)))];
  if (!roots.length) throw new Error(files.some((f) => /\.pk3$/.test(f.path)) ? 'Those are Quake 3 files. This cabinet plays the first Quake.' : 'No pak file in there. Pick PAK0.PAK and PAK1.PAK from the ID1 folder of your Quake.');
  for (const r of roots) {
    const ls = layers(files, r);
    if (!has(ls, 'gfx.wad') || !has(ls, 'gfx/palette.lmp') || !has(ls, 'progs.dat')) continue;
    return {paks: ls.map((l) => l.bytes), full: has(ls, 'gfx/pop.lmp'), start: has(ls, 'maps/start.bsp')};
  }
  if (roots.some((r) => { const l = layers(files, r); return has(l, 'gfx/pop.lmp') || has(l, 'maps/e2m1.bsp'); })) throw new Error('That is PAK1.PAK alone. Pick PAK0.PAK with it (hold Ctrl, or tap both).');
  throw new Error('Those pak files are not the main Quake game. Pick PAK0.PAK and PAK1.PAK from its ID1 folder.');
}

/** a mod: {name, paks, flag, maps, own} or throws with a sentence for the player */
export async function readMod(picked) {
  const files = await expand(picked), names = files.map((f) => base(f.path));
  if (!files.length) throw new Error('There is nothing in that file.');
  // the mod's folder: the one with a pak or a progs.dat; else the one that holds maps/ or progs/. The shortest path wins (a zip may carry a source folder too)
  const roots = [...new Set(files.flatMap((f) => PAK.test(base(f.path)) || base(f.path) === 'progs.dat' ? [dirOf(f.path)] : []))].sort((a, b) => a.length - b.length);
  if (!roots.length) for (const f of files) { const m = /^(.*?)(maps|progs|sound)\/[^/]+$/.exec(f.path); if (m) roots.push(m[1]); }
  const maps = files.filter((f) => /\.bsp$/.test(f.path) && !/(^|\/)maps\//.test(f.path));
  if (!roots.length && maps.length) { const bytes = makePak(maps.map((f) => ({name: 'maps/' + base(f.path), bytes: f.bytes}))); return {name: base(maps[0].path).replace(/\.bsp$/, ''), paks: [bytes], flag: '', maps: maps.map((f) => base(f.path).slice(0, -4)), code: false}; }
  const qw = names.includes('qwprogs.dat');
  if (!roots.length) throw new Error(qw ? QW : names.some((n) => /^(gamex86|game.*)\.(dll|so)$/.test(n)) ? 'That is a Quake 2 mod. This cabinet plays mods for the first Quake.' : names.some((n) => /\.pk3$|\.qvm$/.test(n)) ? 'That is a Quake 3 mod. This cabinet plays mods for the first Quake.' : 'No Quake mod in there. A mod is a zip or a folder with progs.dat or pak0.pak in it.');
  const root = roots[0], ls = layers(files, root), progs = read(ls, 'progs.dat');
  if (!progs && (qw || has(ls, 'qwprogs.dat'))) throw new Error(QW);
  if (progs) {
    const v = new DataView(progs.buffer, progs.byteOffset, progs.byteLength);
    if (progs.length < 60 || v.getUint32(0, true) !== 6 || v.getUint32(4, true) !== 5927) throw new Error('This mod was made for a newer Quake engine than ours, so it cannot run here.');
  }
  if (!ls.length) throw new Error('No Quake mod in there. A mod is a zip or a folder with progs.dat or pak0.pak in it.');
  const list = ls.flatMap((l) => l.list.map((f) => f.name)), own = list.flatMap((n) => /^maps\/([\w-]+)\.bsp$/.exec(n)?.[1] || []).filter((n) => !/^b_/.test(n));
  const folder = root.split('/').filter(Boolean).pop() || (picked.length === 1 ? base(norm(picked[0].path)).replace(/\.\w+$/, '') : '') || 'mod';
  return {name: folder, paks: ls.map((l) => l.bytes), flag: folder === 'hipnotic' ? '-hipnotic' : folder === 'rogue' ? '-rogue' : '', maps: [...new Set(own)].sort(), code: !!progs};
}
const QW = 'This is a QuakeWorld mod: it needs a QuakeWorld server with other people on it. Look for the plain Quake version of the mod.';
