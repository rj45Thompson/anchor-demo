// REPAIR camera: every square of the cut (where the pieces go) of every island's home ring lies inside the FREE rect (not under the bar, buttons, plate or cards), and the ring plus
// three squares of margin fills the free width (upright: the ring is the picture, the rest is water). Run with the import hook: node --import <hook> tidewall/tests/camera.test.mjs
// (the hook points 'three' at a local copy; the page loads it from the CDN). Free rects (CSS px) are the ones the real page reports (freecap.mjs).
import * as THREE from 'three/webgpu';
import { CameraRig } from '../render/camera.js';
import { wallHoles } from '../core/rules/WallGap.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, Occupant } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { breakRing, ringWithGap } from '../core/fixtures.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default());
const SIZES = JSON.parse(process.env.CAM_SIZES || '[{"W":390,"H":844,"free":{"x0":0,"y0":166,"x1":390,"y1":555}},{"W":390,"H":844,"free":{"x0":0,"y0":60,"x1":390,"y1":555}},{"W":844,"H":390,"free":{"x0":156,"y0":79,"x1":656,"y1":310}},{"W":360,"H":740,"free":{"x0":0,"y0":185,"x1":360,"y1":477}}]');
const SEEDS = +process.argv[2] || 3; let bad = 0, boards = 0, fill = [];
const HOME_WALLS = 7;
for (const isl of CAMPAIGN_ISLANDS) for (let seed = 1; seed <= SEEDS; seed++) for (const broken of [0, 2, 5]) {
  const options = new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Medium }), names = campaignNames(isl.name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  let m; try { m = MatchModel.startOn(GridModel.fromAscii(src.byName(isl.name)), options, 1, seed, (k) => new SeededRandom(k), levels); } catch (e) { console.log('skip', isl.name, e.message.slice(0,80)); continue; }
  const bot = new CastleBot(0); let prev = m.phase, ok = false;
  for (let t = 0; t < 30 * 60 * 60 && !m.ended; t++) { m.step([...bot.think(m, m.tick)]); if (m.phase === Phase.Repair && prev !== Phase.Repair) { ok = true; break; } prev = m.phase; }
  if (!ok) { console.log('skip no repair', isl.name, seed); continue; }
  const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle); if (!home) { console.log('no home', isl.name); continue; }
  ringWithGap(m, 0, ['top', 'bottom', 'left', 'right'][(seed + broken) % 4], 1 + (seed % 2), 0); if (broken) breakRing(m, 0, broken, seed);
  const wh = wallHoles(g, home); if (!wh.cut.length) { if (process.env.DBG) console.log('no cut', isl.name, seed, broken); continue; }
  // the director's points for a ring with a hole: the castle, the player's walls near it, the cut
  const cx = home.cells.reduce((a, c) => a + c.x + 0.5, 0) / home.cells.length, cz = home.cells.reduce((a, c) => a + c.y + 0.5, 0) / home.cells.length, pts = [];
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (g.occupantAt(x, y) === Occupant.Wall && g.ownerAt(x, y) === 0 && Math.max(Math.abs(x + 0.5 - cx), Math.abs(y + 0.5 - cz)) <= HOME_WALLS) pts.push({ x: x + 0.5, z: y + 0.5 });
  const ring = pts.slice(); pts.push(...wh.cut.map((c) => ({ x: c.x + 0.5, z: c.y + 0.5 })), ...home.cells.map((c) => ({ x: c.x + 0.5, z: c.y + 0.5 })));
  let lx0 = 1e9, ly0 = 1e9, lx1 = -1, ly1 = -1; for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (g.terrainAt(x, y) === 1) { lx0 = Math.min(lx0, x); lx1 = Math.max(lx1, x + 1); ly0 = Math.min(ly0, y); ly1 = Math.max(ly1, y + 1); }
  for (const S of SIZES) {
    const rig = new CameraRig(S.W / S.H); rig.free = S.free; boards++;
    for (let i = 0; i < 400; i++) rig.update(1 / 30, { x0: lx0, y0: ly0, x1: lx1, y1: ly1 }, true, { points: pts, extra: [], dropped: 0, land: null, away: [], repair: true }, false, S.W, S.H, false);
    const cam = rig.camera, v = new THREE.Vector3(), f = S.free; let out = null, xmin = 1e9, xmax = -1e9;
    for (const c of wh.cut) for (const [dx, dy] of [[0.5, 0.5]]) { v.set(c.x + dx, 0, c.y + dy).project(cam); const px = (v.x + 1) / 2 * S.W, py = (1 - v.y) / 2 * S.H; if (px < f.x0 || px > f.x1 || py < f.y0 || py > f.y1) out = out || { c, px: Math.round(px), py: Math.round(py) }; }
    for (const q of ring) { v.set(q.x, 0, q.z).project(cam); const px = (v.x + 1) / 2 * S.W; xmin = Math.min(xmin, px); xmax = Math.max(xmax, px); }
    if (process.env.DBG) console.log(isl.name, S.W, 'turn', rig.turn, 'across', rig.last.across.toFixed(1), 'needed', rig.last.needed.toFixed(1), 'state', rig.state, 'pts', pts.length, 'xr', Math.round(xmin), Math.round(xmax));
    if (out) { bad++; console.log(`FAIL ${isl.name} seed ${seed} broken ${broken} ${S.W}x${S.H}: cut square ${out.c.x},${out.c.y} at ${out.px},${out.py} is outside the free rect ${JSON.stringify(f)}`); }
    const rx = Math.max(...ring.map((q) => q.x)) - Math.min(...ring.map((q) => q.x)) + 1, rz = Math.max(...ring.map((q) => q.z)) - Math.min(...ring.map((q) => q.z)) + 1;
    const cutX = [...ring, ...wh.cut.map((c) => ({ x: c.x + 0.5, z: c.y + 0.5 }))], bx = Math.max(...cutX.map((q) => q.x)) - Math.min(...cutX.map((q) => q.x)) + 1, bz = Math.max(...cutX.map((q) => q.z)) - Math.min(...cutX.map((q) => q.z)) + 1;
    const want = Math.max(9, Math.max(bx, bz) + 6);   // the ring and the cut plus three squares each side (never fewer than 9 across)
    if (f.y1 - f.y0 > f.x1 - f.x0 && rig.last.across > want + 1.5) { bad++; console.log(`FAIL ${isl.name} seed ${seed} ${S.W}x${S.H}: the camera shows ${rig.last.across.toFixed(1)} squares across, ring + 3 margin is ${want.toFixed(1)}`); }
    if (f.y1 - f.y0 > f.x1 - f.x0) fill.push(rig.last.across / want);
  }
}
fill.sort((a, b) => a - b);
console.log(`${bad ? 'FAIL' : 'ok  '} ${boards} board x size checks, every cut square inside the free rect; squares across / (ring + 3 margin): min ${fill[0].toFixed(2)} median ${fill[fill.length >> 1].toFixed(2)} max ${fill[fill.length - 1].toFixed(2)}`);
process.exit(bad ? 1 : 0);
