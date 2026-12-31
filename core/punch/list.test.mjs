// Every action game calls core/punch for its hits (a hit without a freeze, a shake, a number and a buzz feels like paper).   node core/punch/list.test.mjs
// It fails when: a game of the arcade is in none of the lists below; an action game does not load core/punch; a game still stands in WAITING although it loads it (take it out: the list only gets shorter).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), { GAME_AREA } = await import('../../arcade/floor.js');
/** action game (its name in arcade/floor.js) -> its folder */
export const ACTION = { coconuts: 'coconuts', beachkeeper: 'beachkeeper', partygames: 'party', hurdle: 'party', coinrain: 'party', volley: 'volley', hockey: 'hockey', bomber: 'bomber', brawler: 'brawler', swarmbreak: 'swarmbreak', bossripper: 'void-titan', dday: 'dday', minebot: 'minebot', undertow: 'undertow', tidewall: 'tidewall',
  sumo: 'kitgames/sumo3d', airhockey: 'air-hockey', whomp: 'whomp', rimriot: 'rimriot', ringroll: 'ringroll', dragrace: 'dragrace', severance: 'severance', hoops: 'arcade/play3d', skee: 'arcade/play3d', whack: 'arcade/play3d' };
/** action games that still use their own hits, or none: the next ones to do */
export const WAITING = new Set(['bomber', 'brawler', 'swarmbreak', 'bossripper', 'dday', 'undertow', 'tidewall', 'sumo', 'airhockey', 'whomp', 'rimriot', 'ringroll', 'dragrace', 'severance', 'hoops', 'skee', 'whack']);
/** no hits in them (puzzles, building, music, lessons), or somebody else's program that we only show */
export const CALM = new Set(['popstack', 'gembrawl', 'wordwheel', 'cairn', '2048', 'ogtd', 'wobbletower', 'claw', 'grabnight', 'jukebox', 'guitar', 'blueprint', 'headhunt', 'gatefly', 'vecscope', 'priorgpt', 'engine', 'arena', 'fly', 'snipershot', 'breakout', 'hellfall', 'doom', 'doommods', 'quake', 'tyrian', 'jazz', 'omf', 'starfighter', 'emberreach']);
const files = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (/^(vendor|node_modules|tests?|models|sfx|tools)$/.test(e.name) ? [] : files(path.join(dir, e.name))) : /\.(m?js|html)$/.test(e.name) && !/\.test\./.test(e.name) ? [path.join(dir, e.name)] : [])) : [];
/** loads it AND calls it: an import alone is not a hit */
export const uses = (dir) => { const T = files(path.join(ROOT, dir)).map((f) => fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '')); return T.some((t) => /(from|import\()\s*['"][./\w-]*core\/punch\/punch\.js['"]/.test(t) && /createPunch\s*\(/.test(t)); };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let bad = 0; const fail = (m) => { bad++; console.log('FAIL ' + m); };
  for (const id of Object.keys(GAME_AREA)) if (!ACTION[id] && !CALM.has(id)) fail(`${id}: a new game: put it into ACTION or CALM in core/punch/list.test.mjs`);
  for (const [id, dir] of Object.entries(ACTION)) { if (!fs.existsSync(path.join(ROOT, dir))) { fail(`${id}: no folder ${dir}`); continue; } const u = uses(dir); if (!u && !WAITING.has(id)) fail(`${id} (${dir}/) does not call core/punch`); if (u && WAITING.has(id)) fail(`${id} calls core/punch now: take it out of WAITING`); }
  for (const id of WAITING) if (!ACTION[id]) fail(`${id} is in WAITING but no action game`);
  const done = Object.keys(ACTION).filter((id) => !WAITING.has(id)); console.log(`core/punch: ${done.length} of ${Object.keys(ACTION).length} action games (${done.join(', ')}); still to do: ${[...WAITING].join(', ')}`); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
}
