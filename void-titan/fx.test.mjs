// UC-SBF11 step 3: every visual case of the game has a pack effect. Walks fx/fx.json "map" against what the game really emits
// (sim.js fx kinds, burst tags, zone kinds, summons, statuses, boss attacks, projectile kinds in view.js projGeo, every hero element)
// and FAILS on any case with no effect, or a mapping that names an effect or beam fx.json does not have.
//   node void-titan/fx.test.mjs              -> ALL PASS / FAIL lines, exit 1 on any
//   node void-titan/fx.test.mjs --selftest   -> deletes one mapping per category from a copy and proves each is refused
import {readFileSync} from 'fs';
import {ROSTER, BOSS_ATTACKS} from './sim.js';
import {tuneFx} from './fxtune.js';

const here = new URL('.', import.meta.url);
const DOC = JSON.parse(readFileSync(new URL('fx/fx.json', here), 'utf8'));
const MAP = JSON.parse(readFileSync(new URL('polish/tools/fx_map.json', here), 'utf8'));
const SIM = readFileSync(new URL('sim.js', here), 'utf8'), VIEW = readFileSync(new URL('view.js', here), 'utf8');

// what the game emits, read from its source
const used = {
 kinds: [...new Set([...SIM.matchAll(/fx\(S,'([a-z]+)'/g)].map(m => m[1]))],
 tags: [...new Set([...SIM.matchAll(/fx\(S,'b',[^;]*?,'([a-z.]+)'\)/g)].map(m => m[1]))],
 zones: [...new Set([...SIM.matchAll(/(?:zones\.push\(\{k:|bossZone\(S,)'([a-z]+)'/g)].map(m => m[1]))].filter(k => k !== 'cast'),
 sums: [...new Set([...SIM.matchAll(/sums\.push\(\{k:'([a-z]+)'/g)].map(m => m[1]))],
 status: [...JSON.parse(SIM.match(/const STAT_NAMES=(\[[^\]]*\])/)[1].replace(/'/g, '"')), 'mark', 'corrode'],
 projGeo: [...VIEW.match(/const projGeo=\{([\s\S]*?)\};/)[1].matchAll(/(\w+):new THREE/g)].map(m => m[1]),
 elements: [...new Set(ROSTER.map(r => r.el)), 'boss'],
 attacks: Object.keys(BOSS_ATTACKS),
 bossProj: [...new Set([...SIM.matchAll(/k:'([a-z]+)',(?:ai:'([a-z]+)',)?team:'boss'/g)].map(m => m[1] + (m[2] ? ':' + m[2] : '')))]
};

export function check(doc) {
 const M = doc.map, E = doc.effects, B = doc.beams, bad = [];
 const has = (id, where) => {if (!id) {bad.push(where + ': no effect'); return}
  const ids = id.includes('<el>') ? M.elements.map(e => id.replace('<el>', e)) : [id];
  for (const x of ids) if (!E[x] && !B[x]) bad.push(`${where}: '${x}' is not an effect or beam in fx.json`)};
 for (const k of used.kinds) {const m = M.kinds[k];
  if (!m) {bad.push(`fx kind '${k}' (emitted by sim.js) has no mapping`); continue}
  if (m.exempt || m.specials) continue;has(m.effect || m.beam, `fx kind '${k}'`)}
 // UC-SBF12: every special of every hero has its OWN recipe - present, built from real effects, and not identical to another's
 const seen = new Map();
 ROSTER.forEach(r => r.ab.forEach((a, i) => {const key = r.n + '.' + i, rec = (M.specials || {})[key];
  if (!rec || !rec.length) {bad.push(`special ${key} (${a.n}) has no recipe`); return}
  for (const st of rec) {if (!M.motions[st.m]) bad.push(`special ${key}: unknown motion '${st.m}'`);if (!M.anchors[st.at]) bad.push(`special ${key}: unknown anchor '${st.at}'`);
   if (st.to && !M.anchors[st.to]) bad.push(`special ${key}: unknown target '${st.to}'`);has(st.fx, `special ${key} (${a.n})`)}
  if (a.sup) for (const ph of ['windup', 'payoff', 'afterglow']) if (!rec.some(st => st.phase === ph)) bad.push(`super ${key} (${a.n}) has no ${ph}`);
  const sig = JSON.stringify(rec);if (seen.has(sig)) bad.push(`special ${key} (${a.n}) has the identical recipe of ${seen.get(sig)}`);else seen.set(sig, key)}));
 // rj-chain-5: a hero listed in map.finishers has all four enders, each with its own real effects and a follow-through; fx.json carries what fx_map.json says
 if (JSON.stringify(M.finishers) !== JSON.stringify(MAP.finishers)) bad.push('map.finishers differs between fx.json and polish/tools/fx_map.json');
 const fseen = new Map();
 for (const r of ['Storm', 'Blade', 'Frost', 'Ember', 'Aegis', 'Lumen', 'Volt', 'Titan', 'Shade', 'Hawk', 'Echo', 'Rivet', 'Zen', 'Thorn', 'Tempo', 'Star']) if (!(M.finishers || {})[r]) bad.push(`hero ${r} has lost its finishers`);
 for (const [hero, F] of Object.entries(M.finishers || {})) {if (hero === '_about') continue;
  if (!ROSTER.some(r => r.n === hero)) bad.push(`finishers: no hero '${hero}'`);
  for (const k of ['n', 'up', 'mid', 'end']) {const key = hero + ' ' + k, e = F[k];
   if (!e || !e.fx || !e.fx.length || !e.body || !(e.body.d > 0)) {bad.push(`finisher ${key} has no effect or no follow-through`); continue}
   for (const st of e.fx) {if (!M.motions[st.m]) bad.push(`finisher ${key}: unknown motion '${st.m}'`);if (!M.anchors[st.at]) bad.push(`finisher ${key}: unknown anchor '${st.at}'`);
    if (st.to && !M.anchors[st.to]) bad.push(`finisher ${key}: unknown target '${st.to}'`);has(st.fx, `finisher ${key}`);
    // rj-chain-5: fx.js draws these motions with rbeam and every other one with an effect; the wrong kind throws "no effect" in the game
    if (/^(sweep|link|slashes|column|chain)$/.test(st.m) ? !B[st.fx] : !E[st.fx]) bad.push(`finisher ${key}: motion '${st.m}' cannot draw '${st.fx}'`)}
   const sig = JSON.stringify(e.fx);if (fseen.has(sig)) bad.push(`finisher ${key} has the identical effect of ${fseen.get(sig)}`);else fseen.set(sig, key)}}
 for (const [k, list] of Object.entries(M.hitAlso || {})) {if (k !== '_about') {has(k, `hitAlso key '${k}'`);for (const [e2] of list) has(e2, `hitAlso '${k}' plays '${e2}'`)}}
 for (const t of used.tags) has(/\.(hit|big|cast|proj)$/.test(t) ? t : M.tags[t], `burst tag '${t}'`);
 for (const el of used.elements) {if (!M.elements.includes(el)) bad.push(`element '${el}' missing from map.elements`);
  for (const a of Object.keys(M.actions)) has(E[`${el}.${a}`] ? `${el}.${a}` : null, `element ${el} x action ${a}`)}
 for (const k of used.projGeo) {const drawn = M.projGeoKindsDrawnAs[k];
  if (!M.proj['hero:' + k] && !(drawn && M.proj[drawn]) && !M.proj['boss:' + k]) bad.push(`projectile kind '${k}' (view.js projGeo) has no mapping`);
  for (const p of ['hero:' + k, 'boss:' + k]) if (M.proj[p]) has(M.proj[p], 'projectile ' + p)}
 for (const p of used.bossProj) {if (!M.proj['boss:' + p]) bad.push(`boss projectile '${p}' (sim.js) has no mapping`); else has(M.proj['boss:' + p], 'projectile boss:' + p)}
 for (const z of used.zones) has(M.zones[z], `zone '${z}'`);
 for (const s of used.sums) has(M.summons[s], `summon '${s}'`);
 for (const s of used.status) has(M.status[s], `boss status '${s}'`);
 for (const [k, v] of Object.entries(M.boss)) has(v, `boss part '${k}'`);
 for (const k of ['sweepBeam', 'teleLine', 'novaBeam', 'novaZone', 'blackHole', 'shieldWall', 'frostShell']) if (!M.boss[k]) bad.push(`boss part '${k}' has no mapping`);
 for (const [k, v] of Object.entries(M.hero)) has(v, `hero '${k}'`);
 for (const a of used.attacks) {const l = M.attacks[a];if (!l || !l.length) {bad.push(`boss attack '${a}' has no effects`); continue}l.forEach(x => has(x, `attack '${a}'`))}
 for (const [id, e] of Object.entries(E)) {if (!e.layers || !e.layers.length) bad.push(`effect '${id}' has no layers`);
  for (const L of e.layers) for (const f of ['life', 'speed', 'size', 'tex', 'blend']) if (L[f] == null) bad.push(`effect '${id}' layer '${L.emitter}' has no ${f}`)}
 // green-leaf-ovals: every map.tune entry applies to a real layer, fx.json carries what fx_map.json says, and leaves stay leaf sized
 try {const t = tuneFx(JSON.parse(JSON.stringify(doc))), leaf = t.effects['nature.big'].layers.find(L => L.emitter === 'LeafAtlas');
  if (leaf.size[1] > .4 || leaf.nearest || !leaf.colorOverLife) bad.push(`nature.big leaves are not small, smooth and fading (size ${leaf.size}, nearest ${leaf.nearest})`)} catch (e) {bad.push(e.message)}
 // aegis-discs-cover-party: the block shield is drawn from the see-through copy, smooth, and the copy is there
 try {const b = tuneFx(JSON.parse(JSON.stringify(doc))).effects.block.layers.find(L => L.emitter === 'Shield');
  if (b.tex !== 'T_VFX_Shield_01_Mask_hollow.webp' || b.nearest) bad.push(`block shield is not the smooth see-through sprite (${b.tex}, nearest ${b.nearest})`);
  else if (!readFileSync(new URL('fx/' + b.tex, here)).length) bad.push(`texture ${b.tex} is empty`)} catch (e) {bad.push(e.message)}
 // knight-dark-specks: dust is drawn as a soft pale puff. The pack's mask texture is dark brown pinpricks and drew a swarm of black dots.
 try {const d = tuneFx(JSON.parse(JSON.stringify(doc))).effects.dust.layers.find(L => L.emitter === 'Dust');
  if (d.tex !== 'T_VFX_Dust_01_puff.webp' || d.nearest) bad.push(`dust is not the smooth pale puff (${d.tex}, nearest ${d.nearest})`);
  else if (!readFileSync(new URL('fx/' + d.tex, here)).length) bad.push(`texture ${d.tex} is empty`)} catch (e) {bad.push(e.message)}
 // knight-black-specks: a fire hit scatters no black dots. The pack's GlowBlack layer drew hard black points all over a bright sky.
 try {const g = tuneFx(JSON.parse(JSON.stringify(doc))).effects['fire.hit'].layers.find(L => L.emitter === 'GlowBlack');
  if (g.size.some(v => v !== 0)) bad.push(`fire.hit still draws black specks (size ${g.size})`)} catch (e) {bad.push(e.message)}
 // red-flat-teardrop: rock chips from an earth hit are stone coloured. The pack's layer is pure red and read as blobs of blood in the air.
 try {const c = tuneFx(JSON.parse(JSON.stringify(doc))).effects['earth.hit'].layers.find(L => L.emitter === 'Debris').color.color;
  if (!(c[1] > c[0] * .6 && c[2] > c[0] * .35)) bad.push(`earth.hit debris is red (${c.join(', ')})`)} catch (e) {bad.push(e.message)}
  // green-orbs-down-boss-centre: no big hit leaves a standing halo - every still, additive FatDot disc 3 units or more in the pack is small and fades out after tuning
  try {const t = tuneFx(JSON.parse(JSON.stringify(doc)));for (const [id, e] of Object.entries(doc.effects)) if (id.endsWith('.big')) e.layers.forEach((L, i) => {
   if (!String(L.tex).includes('Flare_FatDot') || L.blend !== 'add' || L.speed[1] !== 0 || L.size[0] < 3) return;
   const T = t.effects[id].layers[i], a = T.colorOverLife && T.colorOverLife.alpha;
   if (T.size[1] > 2.5 || !a || a[a.length - 1][1] !== 0 || a[a.length - 1][0] > .5 || Math.max(...a.map(k => k[1])) > .6) bad.push('standing halo on ' + id + ' layer ' + i)})} catch (e) {bad.push('halo tune: ' + e.message)}
 if (JSON.stringify(M.tune) !== JSON.stringify(MAP.tune)) bad.push('map.tune in fx.json differs from polish/tools/fx_map.json');
 // seraph-blue-blobs-at-feet: a boss arrives in dust. An additive layer here hangs as soft glowing blobs on the floor for seconds into idle, and nothing is burning.
 for (const l of doc.effects[doc.map.boss && doc.map.boss.intro]?.layers || []) if (l.blend === 'add') bad.push('boss intro effect ' + doc.map.boss.intro + ' glows (additive layer)');
 return bad}

if (process.argv.includes('--selftest')) {
 // each plant deletes ONE mapping from a copy; the check must refuse every one
 const plants = {
  'tune names no layer': d => {d.map.tune['nature.big'] = {NoSuchLayer: {size: .5}}}, 'leaf tune dropped': d => delete d.map.tune['nature.big'], 'see-through shield dropped': d => delete d.map.tune.block, 'dust puff dropped': d => delete d.map.tune.dust, 'red rock chips': d => delete d.map.tune['earth.hit'],
  'hitAlso effect': d => {d.map.hitAlso['ice.hit'] = [['ice.nope', 1]]}, 'fx kind z': d => delete d.map.kinds.z, 'burst tag hurt': d => delete d.map.tags.hurt, 'element ice x hit': d => delete d.effects['ice.hit'],
  'projectile hero:lance': d => delete d.map.proj['hero:lance'], 'boss projectile shard': d => delete d.map.proj['boss:shard'],
  'zone well': d => delete d.map.zones.well, 'summon treant': d => delete d.map.summons.treant, 'status burn': d => delete d.map.status.burn,
  'boss intro glows': d => {d.map.boss.intro = 'boss.hit'}, 'boss sweepBeam': d => delete d.map.boss.sweepBeam, 'attack halo': d => delete d.map.attacks.halo, 'beam laser.red': d => delete d.beams['laser.red'],
  'finisher Blade up missing': d => delete d.map.finishers.Blade.up, 'finisher beam in an effect motion': d => {d.map.finishers.Thorn.n.fx[0].fx = 'laser.nature'}, 'finisher effect unknown': d => {d.map.finishers.Ember.n.fx[0].fx = 'fire.nope'},
  'special Frost.1 missing': d => delete d.map.specials['Frost.1'], 'duplicate: Volt.0 = Storm.1': d => {d.map.specials['Volt.0'] = JSON.parse(JSON.stringify(d.map.specials['Storm.1']))},
  'super Echo.2 without afterglow': d => {d.map.specials['Echo.2'] = d.map.specials['Echo.2'].filter(s => s.phase !== 'afterglow')}};
 let fails = 0;
 for (const [n, f] of Object.entries(plants)) {const d = JSON.parse(JSON.stringify(DOC));f(d);const b = check(d);
  if (b.length) console.log(`REFUSED plant '${n}': ${b[0]}`);else {fails++;console.log(`FAIL plant '${n}' was NOT refused`)}}
 console.log(fails ? fails + ' plants passed - the check is blind' : 'SELFTEST: all ' + Object.keys(plants).length + ' plants refused');process.exit(fails ? 1 : 0)}

const bad = check(DOC);
console.log(`cases: ${used.kinds.length} fx kinds, ${used.tags.length} burst tags, ${used.elements.length} elements x ${Object.keys(DOC.map.actions).length} actions, ${used.projGeo.length} projectile kinds + ${used.bossProj.length} boss projectiles, ${used.zones.length} zones, ${used.sums.length} summons, ${used.status.length} statuses, ${used.attacks.length} boss attacks, ${ROSTER.reduce((n, r) => n + r.ab.length, 0)} specials; ${Object.keys(DOC.effects).length} effects, ${Object.keys(DOC.beams).length} beams`);
for (const b of bad) console.log('FAIL', b);
console.log(bad.length ? bad.length + ' FAILED' : 'ALL PASS');process.exit(bad.length ? 1 : 0);
