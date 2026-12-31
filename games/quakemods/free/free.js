// The free game: LibreQuake's episode 0 (LICENCE.txt here), so anyone can press PLAY. The common part and the level you start on load first, with the bar;
// the other levels come while you play. A door to a level that is not here yet waits for it. SPDX-License-Identifier: GPL-2.0-only
export const LEVELS = [['lq_e0m1', 'Baseless Base Banter'], ['lq_e0m2', 'Cruel Cave Conundrum'], ['lq_e0m3', 'Mountainous Mining Menace'], ['lq_e0m4', 'Feint-Free Funtime'], ['lq_e0m5', 'Adequate Aquatic Adventure'],
  ['lq_e0m6', 'Great Greek Grinder'], ['lq_e0m7', 'Beyond Baneful Boundaries'], ['lq_e0m8', "Satan's Smelly Spawn"], ['start', 'The entrance (pick how hard)']];
export const DIR = 'librequake', NAMES = LEVELS.map((l) => l[0]);
const HERE = new URL('./', import.meta.url).href, got = new Map(), coming = new Map();   // level -> its bytes / the promise of them

async function part(name, seen = () => {}) {
  const r = await fetch(HERE + name + '.gz'); if (!r.ok) throw new Error(name + ' ' + r.status);
  const counted = r.body.pipeThrough(new TransformStream({transform(c, out) { seen(c.length); out.enqueue(c); }}));
  return new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const level = (name, seen) => coming.get(name) || coming.set(name, part(name, seen).then((b) => { got.set(name, b); add(name, b); }, (e) => { coming.delete(name); throw e; })).get(name);

// a level becomes one more pak of the engine's: one file, the whole of it
let shelf = null, memory = null, wait = [];
function add(name, bytes) {
  if (!shelf) { wait.push([name, bytes]); return; }
  memory[`${DIR}/pak${shelf.pack.length}.pak`] = bytes; shelf.pack.push([{name: `maps/${name}.bsp`, filepos: 0, filelen: bytes.byteLength}]);
}

/** the levels that are too hard for bare hands, and the kit: 100 health, the yellow armour, the double shotgun and the nailgun with shells and nails */
export const KIT = NAMES.slice(3, 8);
function kit(p) {   // p: what the engine hands the player at the start of a level (items, health, armour, shells, nails, rockets, cells, weapon, armour kind)
  if (!KIT.includes(SV.server.worldmodel?.name.slice(5, -4)) || p[0] !== 4097 || p[2] || p[3] > 25 || p[4] || p[5]) return;   // 4097 = the axe and the first gun: he brings more himself, so nothing is given
  p[0] = 4097 | 2 | 4 | 16384; p[1] = 100; p[2] = 150; p[3] = 50; p[4] = 100; p[7] = 2; p[8] = 60;
}

// level 4 starts between two walls that close in 9 seconds, and the way out only opens after 6: here the walls go at half their speed
function slowWalls() {
  if (SV.server.worldmodel?.name !== 'maps/lq_e0m4.bsp') return; const speed = ED.FindField('speed')?.ofs, E = PR.entvars;
  for (let i = 1; speed && i < SV.server.num_edicts; i++) { const e = SV.server.edicts[i]; if (!e.free && PR.GetString(e.v_int[E.targetname]) === 'door_squisher1' && PR.GetString(e.v_int[E.classname]) === 'door' && e.v_float[speed] === 20) e.v_float[speed] = 10; }
}

/** before the engine starts: the common part and the first level. seen(percent) shows how far it is */
export async function load(mem, first, bar) {
  memory = mem; const sizes = await (await fetch(HERE + 'sizes.json')).json(), need = NAMES.includes(first) ? first : null, all = sizes['base.gz'] + (need ? sizes[need + '.gz'] : 0); let n = 0;
  const seen = (k) => { n += k; bar(Math.min(99, Math.floor(n / all * 100))); };
  const [base] = await Promise.all([part('base', seen), need && level(need, seen)]); mem[DIR + '/pak0.pak'] = base;
}
/** when the engine has its commands: put the levels on its shelf, fetch the rest, and hold a level change that is too early */
export function join(w, say) {
  const {Cmd, COM} = w; shelf = COM.searchpaths.find((s) => s.filename === DIR); for (const x of wait) add(...x); wait = [];
  (async () => { for (const n of NAMES) await level(n).catch((e) => console.warn('librequake: later', e)); })();
  // ours, not LibreQuake's: whoever jumps in at level 4 or later with only the first gun gets what a player who walked there would have (KIT below)
  const spawn = Cmd.functions.find((f) => f.name === 'spawn'), born = spawn.command;
  spawn.command = () => { if (Cmd.client === true && !Host.client.spawned && !SV.server.loadgame) { kit(Host.client.spawn_parms); slowWalls(); } born(); };
  const has = (n) => COM.searchpaths.some((s) => s.pack.some((p) => p.some((f) => f.name === `maps/${n}.bsp`)));
  for (const f of Cmd.functions) if (['map', 'changelevel', 'load'].includes(f.name)) {
    const run = f.command;
    f.command = () => {
      const argv = [...Cmd.argv]; let to = argv[1];
      // one level names a way out that LibreQuake has not built: go on to the next level instead of nowhere
      if (f.name === 'changelevel' && to && !NAMES.includes(to) && !has(to)) { const here = CL.state.worldmodel?.name.slice(5, -4), i = NAMES.indexOf(here); to = argv[1] = NAMES[i >= 0 && i < 7 ? i + 1 : NAMES.length - 1]; Cmd.argv = argv; }
      const need = f.name === 'load' ? NAMES.filter((n) => !got.has(n)) : NAMES.includes(to) && !got.has(to) ? [to] : [];
      if (!need.length) { run(); return; }
      say('LOADING THE LEVEL');
      Promise.all(need.map((n) => level(n))).then(() => { say(''); Cmd.argv = argv; run(); }, () => say('The level did not load. Check your connection.', 'PLAY AGAIN'));
    };
  }
}
