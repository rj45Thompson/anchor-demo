// A tiny stand-in for a full Quake, made from nothing by this file: one room, plain drawn pictures, a 15-function program. It lets the checks
// run the engine, a mod and the hook without one byte of id's game. Also a tiny mod for it: its own program and its own level.
//   node fixture.mjs <folder>   writes PAK0.PAK, PAK1.PAK, tinymod.zip and the broken ones. Test files only: never served, never committed.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {makePak} from '../files.js';

const ENGINE = new URL('../../quake/engine/', import.meta.url), src = (n) => readFileSync(new URL(n + '.js', ENGINE), 'utf8');
const enc = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
class Out { constructor() { this.b = []; } u8(...v) { for (const x of v) this.b.push(x & 255); return this; } u16(...v) { for (const x of v) this.u8(x, x >> 8); return this; } u32(...v) { for (const x of v) this.u8(x, x >> 8, x >> 16, x >> 24); return this; }
  f32(...v) { for (const x of v) this.b.push(...new Uint8Array(new Float32Array([x]).buffer)); return this; } str(s, n) { for (let i = 0; i < n; i++) this.b.push(s.charCodeAt(i) || 0); return this; } bytes(a) { for (const x of a) this.b.push(x); return this; } get done() { return Uint8Array.from(this.b); } }

// ---------- a program (progs.dat, version 6): written as calls and field sets, no compiler needed ----------
function progs({greet, health, jump}) {
  const pr = src('PR'), num = (block) => Object.fromEntries([...pr.match(new RegExp('PR\\.' + block + ' = \\{([\\s\\S]*?)\\n\\};'))[1].matchAll(/(\w+): (\d+)(?:[^\n]*\/\/ (\w+))?/g)].map((m) => [m[1], {at: +m[2], type: m[3]}]));
  const G = num('globalvars'), F = num('entvars'), OP = Object.fromEntries([...pr.match(/PR\.op = \{([\s\S]*?)\n\};/)[1].matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], +m[2]]));
  const strings = [0], globals = new Int32Array(2000), st = [[0, 0, 0, 0]], fns = [{first: 0, name: 0}], fbits = (x) => new Int32Array(new Float32Array([x]).buffer)[0];
  let top = 100; const S = (s) => { const at = strings.length; strings.push(...enc(s), 0); return at; };
  const c = {f: (x) => { globals[top] = fbits(x); return top++; }, s: (x) => { globals[top] = S(x); return top++; }, i: (x) => { globals[top] = x; return top++; }, v: (x) => { const at = top; x.forEach((n) => { globals[top++] = fbits(n); }); return at; }};
  const tmp = top; top += 3;
  const TYPE = {float: 'f', string: 's', vec3: 'v', edict: 'ent', func: 'fnc'};
  const builtin = (n) => { fns.push({first: -n, name: 0}); return c.i(fns.length - 1); };
  const B = {setorigin: builtin(2), setsize: builtin(4), sprint: builtin(24), bprint: builtin(23), precache: builtin(20), lightstyle: builtin(35), centerprint: builtin(73)};
  const fn = (name, body = () => {}) => {
    fns.push({first: st.length, name: S(name)}); const me = fns.length - 1;
    body({set: (field, val) => { const t = F[field].type; st.push([OP.address, G.self.at, c.i(F[field].at), tmp], [OP['storep_' + TYPE[t]], typeof val === 'number' ? c.f(val) : typeof val === 'string' ? c.s(val) : c.v(val), tmp, 0]); },
      call: (b, ...args) => { args.forEach((a, i) => st.push([OP.store_v, a, 4 + i * 3, 0])); st.push([OP['call' + args.length], B[b], 0, 0]); }});
    st.push([OP.done, 0, 0, 0]); if (G[name]) globals[G[name].at] = me; return me;
  };
  fn('main'); fn('StartFrame'); fn('PlayerPreThink'); fn('PlayerPostThink'); fn('ClientKill'); fn('ClientConnect', (q) => q.call('bprint', c.s(greet + '\n')));
  fn('ClientDisconnect'); fn('SetNewParms'); fn('SetChangeParms'); fn('info_player_start');
  fn('worldspawn', (q) => { q.call('lightstyle', c.f(0), c.s('m')); q.call('precache', c.s('progs/player.mdl')); });
  fn('PutClientInServer', (q) => {
    q.set('classname', 'player'); q.set('health', health); q.set('max_health', 100); q.set('takedamage', 2); q.set('solid', 3); q.set('movetype', 3); q.set('flags', 8); q.set('view_ofs', [0, 0, 22]);
    q.call('setsize', G.self.at, c.v([-16, -16, -24]), c.v([16, 16, 32])); q.call('setorigin', G.self.at, c.v([-700, 0, 40])); q.set('velocity', [0, 0, jump]);
    q.call('centerprint', G.self.at, c.s(greet));
  });
  const fdefs = Object.entries(F).filter(([, d]) => d.type).map(([n, d]) => [{float: 2, string: 1, vec3: 3, edict: 4, func: 6}[d.type], d.at, S(n)]);
  const o = new Out(), size = {st: st.length * 8, fd: fdefs.length * 8, fn: fns.length * 36, s: strings.length, g: top * 4}; let at = 60;
  const sec = (n, count) => { const r = [at, count]; at += (n + 3) & ~3; return r; };
  o.u32(6, 5927, ...sec(size.st, st.length), ...sec(0, 0), ...sec(size.fd, fdefs.length), ...sec(size.fn, fns.length), ...sec(size.s, strings.length), ...sec(size.g, top), 105);
  for (const s of st) o.u16(...s); for (const d of fdefs) o.u16(d[0], d[1]).u32(d[2]);
  for (const f of fns) o.u32(f.first, 0, 0, 0, f.name, 0, 0, 0, 0);
  o.bytes(strings); while (o.b.length % 4) o.u8(0); for (let i = 0; i < top; i++) o.u32(globals[i]);
  return o.done;
}

// ---------- a level (bsp 29): one box you stand in, 1600 x 800 x 512 ----------
function room(message, tint) {
  const X = 800, Y = 400, Z = 512, planes = [], clip = [], nodes = [], sides = [[0, 1, -1], [0, -1, -1], [1, 1, -1], [1, -1, -1], [2, 1, 0], [2, -1, -1]];
  const lim = {'0': X, '1': Y}, hull = (w, d, up) => { const first = clip.length; sides.forEach(([ax, sg], i) => { const n = [0, 0, 0]; n[ax] = sg; planes.push([n, ax === 2 ? sg > 0 ? d : -(Z - up) : -(lim[ax] - w), sg > 0 ? ax : ax + 3]); clip.push([planes.length - 1, i < 5 ? first + i + 1 : -1, -2]); }); return first; };
  sides.forEach(([ax, sg], i) => { const n = [0, 0, 0]; n[ax] = sg; planes.push([n, ax === 2 ? sg > 0 ? 0 : -Z : -lim[ax], sg > 0 ? ax : ax + 3]); nodes.push([i, i < 5 ? i + 1 : -2, -1]); });
  const h1 = hull(16, 24, 32), h2 = hull(32, 24, 64);
  const V = []; for (const z of [0, Z]) for (const y of [-Y, Y]) for (const x of [-X, X]) V.push([x, y, z]);
  const quads = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]], edges = [[0, 0]], se = [];
  for (const q of quads) q.forEach((v, i) => { edges.push([v, q[(i + 1) % 4]]); se.push(edges.length - 1); });
  const tex = new Out(), W = 64, pic = (k) => { for (let y = 0; y < W / k; y++) for (let x = 0; x < W / k; x++) { const Yy = y * k, Xx = x * k + (Yy >> 4) % 2 * 16; tex.u8(Yy % 16 < 1 || Xx % 32 < 1 ? tint : tint + 5 + ((Xx * 7 + Yy * 3) % 3)); } };
  tex.u32(1, 8).str('brick', 16).u32(W, W, 40, 40 + W * W, 40 + W * W * 5 / 4, 40 + W * W * 21 / 16); [1, 2, 4, 8].forEach(pic);
  const ti = new Out(); [[[0, .125, 0], [0, 0, -.125]], [[.125, 0, 0], [0, 0, -.125]], [[.125, 0, 0], [0, -.125, 0]]].forEach((t) => { t.forEach((v) => ti.f32(...v, 0)); ti.u32(0, 0); });
  const light = new Uint8Array(6 * 40 * 40).map((_, i) => 110 + (i % 1600) / 20), L = {
    entities: enc(`{\n"classname" "worldspawn"\n"message" "${message}"\n}\n{\n"classname" "info_player_start"\n"origin" "-700 0 40"\n}\n\0`),
    planes: planes.reduce((o, [n, d, t]) => o.f32(...n, d).u32(t), new Out()).done, textures: tex.done, vertexes: V.reduce((o, v) => o.f32(...v), new Out()).done, visibility: Uint8Array.of(255, 255),
    nodes: nodes.reduce((o, [p, a, b]) => o.u32(p).u16(a, b, -X, -Y, 0, X, Y, Z, p, 1), new Out()).done, texinfo: ti.done,
    faces: quads.reduce((o, _, i) => o.u16(i, 0).u16(i * 4, 0).u16(4, i >> 1).u8(0, 255, 255, 255).u32(i * 1600), new Out()).done, lighting: light,
    clipnodes: clip.reduce((o, [p, a, b]) => o.u32(p).u16(a, b), new Out()).done,
    leafs: new Out().u32(-2, -1).u16(0, 0, 0, 0, 0, 0, 0, 0).u8(0, 0, 0, 0).u32(-1, 0).u16(-X, -Y, 0, X, Y, Z, 0, 6).u8(0, 0, 0, 0).done,
    marksurfaces: new Out().u16(0, 1, 2, 3, 4, 5).done, edges: edges.reduce((o, e) => o.u16(...e), new Out()).done, surfedges: new Out().u32(...se).done,
    models: new Out().f32(-X, -Y, 0, X, Y, Z, 0, 0, 0).u32(0, h1, h2, 0, 1, 0, 6).done};
  const names = Object.keys(L), o = new Out().u32(29); let at = 4 + 15 * 8;
  for (const n of names) { o.u32(at, L[n].length); at += (L[n].length + 3) & ~3; }
  for (const n of names) { o.bytes(L[n]); while (o.b.length % 4) o.u8(0); }
  return o.done;
}

// a model (mdl 6): a box as big as a player; the engine will not start a level without progs/player.mdl
function boxModel() {
  const o = new Out().str('IDPO', 4).u32(6).f32(.125, .125, .22, -16, -16, -24, 50, 0, 0, 0).u32(1, 16, 16, 8, 12, 1, 0, 0).f32(4).u32(0).bytes(new Uint8Array(256).fill(26));
  for (let i = 0; i < 8; i++) o.u32(0, i & 1 ? 15 : 0, i & 2 ? 15 : 0);
  for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) o.u32(1, a, b, c, 1, a, c, d);
  o.u32(0).u8(0, 0, 0, 0, 255, 255, 255, 0).str('stand', 16); for (let i = 0; i < 8; i++) o.u8(i & 1 ? 255 : 0, i & 2 ? 255 : 0, i & 4 ? 255 : 0, 5);
  return o.done;
}
// ---------- the pictures the engine asks for by name: plain blocks ----------
const pal = () => { const o = new Out(); for (let i = 0; i < 256; i++) { const r = i >> 4, k = (i & 15) * 17; o.u8(...[[k, k, k], [k, k * .75, k * .5], [k * .6, k * .7, k], [k * .5, k, k * .5], [k, k * .5, k * .4], [k, k * .9, k * .4]][r % 6].map(Math.round)); } o.b.splice(0, 3, 0, 0, 0); return o.done; };
const picture = (w, h, c = 22) => new Out().u32(w, h).bytes(new Uint8Array(w * h).fill(c)).done;
function wad() {
  const all = [...new Set([...(src('Sbar') + src('SCR') + src('Draw')).matchAll(/PicFromWad\('(\w+)'\)/g)].map((m) => m[1]))].filter((n) => !/_$/.test(n));
  for (let i = 0; i < 10; i++) all.push('NUM_' + i, 'ANUM_' + i); for (let i = 1; i <= 5; i++) { all.push('FACE' + i, 'FACE_P' + i); for (const w of ['SHOTGUN', 'SSHOTGUN', 'NAILGUN', 'SNAILGUN', 'RLAUNCH', 'SRLAUNCH', 'LIGHTNG']) all.push(`INVA${i}_${w}`); }
  const chars = new Uint8Array(16384); for (let i = 33; i < 256; i++) for (let y = 1; y < 7; y++) for (let x = 1; x < 6; x++) if ((i * 37 + y * 11 + x * 5) % 3) chars[(i >> 4) * 1024 + (i & 15) * 8 + y * 128 + x] = 14;
  const L = [['CONCHARS', chars], ...[...new Set(all)].map((n) => [n, /^SBAR$|SCOREBAR|IBAR/.test(n) ? picture(320, 24, 18) : /BACKTILE/.test(n) ? picture(64, 64, 17) : picture(24, 24, 26)])], o = new Out(); let at = 12;
  for (const l of L) { l.at = at; at += l[1].length; } o.str('WAD2', 4).u32(L.length, at); for (const l of L) o.bytes(l[1]); for (const l of L) o.u32(l.at, l[1].length, l[1].length).u8(66, 0, 0, 0).str(l[0], 16);
  return o.done;
}
export function build() {
  const f = (name, bytes) => ({name, bytes}), pop = enc('').constructor.from(src('COM').match(/var pop =\s*\[([\s\S]*?)\]/)[1].match(/0x\w+/g).map(Number));
  const pics = [...new Set([...['M', 'Sbar', 'SCR', 'Draw'].map(src).join('').matchAll(/CachePic\('([\w]+)'\)/g)].map((m) => m[1]))].map((n) => f(`gfx/${n}.lmp`, picture(n === 'menuplyr' ? 48 : 64, n === 'menuplyr' ? 56 : 24)));
  const cm = new Uint8Array(16385).map((_, i) => i & 255), base = [f('gfx.wad', wad()), f('gfx/palette.lmp', pal()), f('gfx/colormap.lmp', cm), f('gfx/conback.lmp', picture(320, 200, 17)), ...pics, f('progs/player.mdl', boxModel()), f('progs.dat', progs({greet: 'BASE GAME', health: 100, jump: 0})), f('maps/start.bsp', room('The test room', 16))];
  const mod = [f('progs.dat', progs({greet: 'TINY MOD', health: 77, jump: 270})), f('maps/tiny1.bsp', room('The tiny mod', 64))];
  return {pak0: makePak(base), pak1: makePak([f('gfx/pop.lmp', pop)]), mod};
}
/** a stored (not packed) zip */
export function zip(files) {
  const o = new Out(), dir = new Out(), parts = []; let at = 0;
  const T = Array.from({length: 256}, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  for (const {name, bytes} of files) { const k = crc(bytes), h = new Out().u32(0x04034b50).u16(20, 0, 0, 0, 0).u32(k, bytes.length, bytes.length).u16(name.length, 0).str(name, name.length).done; parts.push(h, bytes);
    dir.u32(0x02014b50).u16(20, 20, 0, 0, 0, 0).u32(k, bytes.length, bytes.length).u16(name.length, 0, 0, 0, 0).u32(0, at).str(name, name.length); at += h.length + bytes.length; }
  o.u32(0x06054b50).u16(0, 0, files.length, files.length).u32(dir.b.length, at).u16(0);
  return Uint8Array.from(Buffer.concat([...parts, dir.done, o.done].map((x) => Buffer.from(x))));
}
if (process.argv[1]?.endsWith('fixture.mjs')) {
  const D = process.argv[2]; if (!D) throw new Error('usage: node fixture.mjs <folder>'); mkdirSync(D, {recursive: true});
  const {pak0, pak1, mod} = build(), w = (n, b) => writeFileSync(D + '/' + n, b);
  w('PAK0.PAK', pak0); w('PAK1.PAK', pak1); w('tinymod.zip', zip(mod.map((f) => ({...f, name: 'tiny/' + f.name})))); w('qwmod.zip', zip([{name: 'arena/qwprogs.dat', bytes: Uint8Array.of(1, 2, 3)}])); w('notes.txt', enc('hello'));
}
