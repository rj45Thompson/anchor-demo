// review 1228 finding 3: nobody walks through posts, sacks or barrels, and no two buildings share ground. node town.test.mjs
import {readFileSync} from 'node:fs';
import {STATIONS, GAP, POST_Z, POST_R, HERO_R, POSTS_X, outOfPosts} from './hubstations.js';
import {STREET} from './server/lobby.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL town:', m); } };
const src = (f) => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
// 1. the posts: walking a grid over the whole street, nobody ends inside a post
{ let worst = 9, n = 0; for (let x = -STREET.x; x <= STREET.x; x += 0.07) for (let z = STREET.z0; z <= STREET.z1; z += 0.07) { const o = outOfPosts(x, z); n++; for (const px of POSTS_X) worst = Math.min(worst, Math.hypot(o.x - px, o.z - POST_Z)); }
  ok(worst >= POST_R + HERO_R - 1e-6, 'a hero is never inside a lamp post (closest ' + worst.toFixed(3) + ' of ' + (POST_R + HERO_R) + ', ' + n + ' places)');
  const o = outOfPosts(POSTS_X[3] + 0.05, POST_Z); ok(Math.hypot(o.x - POSTS_X[3], o.z - POST_Z) >= POST_R + HERO_R - 1e-6, 'walking straight at a post slides round it');
  ok(outOfPosts(0.0, 3).x === 0 && outOfPosts(0.0, 3).z === 3, 'open ground is left alone'); }
// 2. street furniture stands behind the walk area (barrels, sacks, crates at the shop fronts)
{ const t = src('town3d.js'); const zs = [];
  for (const re of [/barrel\([^,]+, (-?[\d.]+)/g, /sack\([^,]+, (-?[\d.]+)/g, /crate\([^,]+, [^,]+, (-?[\d.]+)/g]) for (const m of t.matchAll(re)) zs.push(+m[1]);
  ok(zs.length >= 8, 'found the furniture calls (' + zs.length + ')');
  ok(zs.every((z) => z <= STREET.z0 - HERO_R - 0.3), 'every barrel, sack and crate is at least 0.6 m behind where a hero can stand (z <= ' + (STREET.z0 - HERO_R - 0.3).toFixed(2) + '): ' + zs.join(' ')); }
// 3. no two station buildings overlap along the row (widths: the hub tables; the gate's arch is 4.26 wide, measured)
{ const hub = src('hub3d.js'), gi = STATIONS.findIndex((s) => s.id === 'gate'), W = {};
  for (const m of hub.matchAll(/^  (\w+): \{scene: '[^']+'[^\n]*?\bw: ([\d.]+)/gm)) W[m[1]] = +m[2];
  W.gate = 4.26; W.armory = +/export const P = \{w: ([\d.]+)/.exec(hub)[1];
  const boxes = STATIONS.filter((s) => W[s.id]).map((s) => ({id: s.id, l: (STATIONS.indexOf(s) - gi) * GAP - W[s.id] / 2, r: (STATIONS.indexOf(s) - gi) * GAP + W[s.id] / 2})).sort((a, b) => a.l - b.l);
  ok(boxes.length >= 8, 'found the station widths (' + boxes.length + ')');
  for (let i = 1; i < boxes.length; i++) ok(boxes[i].l >= boxes[i - 1].r - 1e-9, boxes[i - 1].id + ' and ' + boxes[i].id + ' do not overlap (' + boxes[i - 1].r.toFixed(2) + ' vs ' + boxes[i].l.toFixed(2) + ')'); }
if (!fails) console.log('PASS town: posts, furniture and buildings keep apart');
if (fails) process.exit(1);
