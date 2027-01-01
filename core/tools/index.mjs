// core/tools/index.mjs: writes core/INDEX.md, the list of every shared module, from the code itself.
// Run `node core/tools/index.mjs` after adding or changing a shared module; core/tools/index.test.mjs fails while the page is out of date.
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), P = path.posix;
const SHARED = ['core', 'kit', 'gameui', 'anim', 'camkit', 'audio', 'vfx'];
const EXTRA = ['arcade/fit.js', 'arcade/again.js', 'arcade/mutebtn.js', 'arcade/quiet.js', 'arcade/merge.js', 'arcade/clearview.js', 'arcade/overlay.js'];
// "I need ..." -> use this. First name = the one to take. Words in [] only help the search.
export const NEEDS = [
  ['a new small game: menu, seats, count-in, pause, results', 'kit/index.js, kit/game.js, kit/match.js', 'start boot loop rematch players'],
  ['a loading screen with a real percent', 'core/loading/loading.js', 'bar progress wait black screen'],
  ['sound effects, loops, 3D sound, ducking', 'audio/sound.js', 'audio play noise sfx music volume'],
  ['one mute for the whole arcade, silence in a hidden tab', 'audio/mute.js, audio/hidden.js, arcade/mutebtn.js', 'sound off background tab'],
  ['ready recorded sounds for cabinet or puzzle games', 'audio/arcade/api.js, audio/puzzle/api.js', 'beep jingle cue sample'],
  ['movements from the camera: throw, swing, punch, jump, squat, lean, copy a pose', 'core/motion/motion.js', 'gesture body pose slash roll reach block step hold still'],
  ['leaving a game: loop, sound and graphics given back', 'core/leave/leave.js', 'pagehide dispose memory back forward'],
  ['stick and buttons on a phone', 'kit/pad.js, kit/input.js, gameui/touch.js', 'touch thumb joystick controls swipe tap drag'],
  ['body tracking through the phone camera', 'gameui/camsetup.js', 'pose webcam motion wave'],
  ['online rooms: everyone has the same rules, or PLEASE UPDATE', 'core/rooms/version.js, core/rooms/live.js', 'online multiplayer join room version old page trystero'],
  ['phones as controllers: the relay address', 'gameui/relay-url.js', 'online multiplayer room code join network'],
  ['a camera that follows, shakes and fits upright and sideways', 'camkit/camkit.js', 'view zoom portrait landscape frame'],
  ['a wall or thing between camera and player fades', 'arcade/clearview.js', 'occlusion hidden behind transparent'],
  ['the first minute: one hand shows the gesture, more time for a new player, help after failures', 'core/first/first.js', 'tutorial hint onboarding teach finger learn slow motion first visit'],
  ['hits with weight: freeze, shake, sparks, number, buzz', 'core/punch/punch.js, core/punch/shake.js, kit/juice.js, vfx/lib/fx.js', 'impact juice hitstop vibration slow motion combo'],
  ['explosions, fire, dust, sparks in 3D', 'vfx/lib/fx.js, vfx/shuriken.js', 'particles effect burst smoke'],
  ['moving people: clips, blending, ragdoll', 'anim/anim.js, anim/state.js, anim/life.js, kit/charmotion.js', 'animation walk run mocap fall knockout body character'],
  ['a walk and a way to stand with character: heavy, proud, sneaky, hands in pockets', 'anim/style.js', 'personality walking style idle posture gait people'],
  ['feet that stay on the ground, hands on things, turning with steps', 'core/ik/ik.js, core/ik/three.js, core/ik/turn.js, core/ik/stride.js', 'foot slide skating stairs legs'],
  ['capes, flags, nets, hair, ropes', 'core/cloth/cloth.js, core/cloth/strands.js, core/cloth/three.js, core/skeleton/capsules.js', 'fabric dreadlocks physics'],
  ['enemies that stand round the hero and take turns', 'core/crowd/crowd.js', 'ai foes surround attack slots'],
  ['people watching: beach crowd, stands', 'kit/fans.js, gameui/stands.js', 'audience spectators crowd background'],
  ['a world behind a toy style game: sky, sea, street', 'kit/stage3d.js, kit/harbour.js, gameui/toyworld.js, kit/gull.js, kit/backdrop.js', 'scenery background beach'],
  ['rain, a wet street with puddles and mirrored lamps', 'core/gfx/rain.js, core/gfx/wet.js', 'weather night city neon reflection splash webgpu tsl shader'],
  ['beams of light in the air: sun through a window, a lamp in the rain', 'core/gfx/rays.js', 'godrays volumetric fog searchlight shaft webgpu tsl shader'],
  ['water: beach, pool, sea, and its height for things that float', 'core/gfx/water.js', 'ocean waves foam caustics swim boat webgpu tsl shader'],
  ['a heavy scene drawn small and enlarged sharply', 'core/gfx/upscale.js', 'fsr upscaling resolution slow phone fps webgpu tsl shader'],
  ['block shapes merged into one mesh', 'kit/voxel.js, arcade/merge.js', 'cubes minecraft draw calls performance'],
  ['rock that can be cut and broken', 'core/carve/carve.js, core/carve/mesh.js, core/carve/three.js', 'destruction mining voxel'],
  ['picture buttons, panels, results', 'kit/ui.js', 'menu interface hud'],
  ['play again after a round', 'arcade/again.js, gameui/again.js', 'restart rematch'],
  ['title screen, short help, count-in, podium for a cabinet game', 'gameui/title.js, gameui/helpline.js, gameui/countin.js, gameui/endstage.js, gameui/fewer.js', 'intro tutorial 321 winner'],
  ['computer rivals and a ladder of rivals', 'gameui/cpu.js, kit/ladder.js', 'bot opponent level progress difficulty'],
  ['challenge a friend by link', 'gameui/challenge.js, gameui/friend.js', 'share score invite'],
  ['less picture on a weak phone: pixels, shadows, effects stepped by the real frame time and remembered', 'core/quality/quality.js', 'slow phone lag fps resolution pixel ratio graphics settings low high performance adaptive'],
  ['saving that never throws', 'gameui/safestore.js', 'save store keep best high score localstorage progress settings private mode'],
  ['the picture fits every phone, a small ARCADE button', 'arcade/fit.js', 'fullscreen rotate back safe area'],
  ['the same random numbers on every phone', 'kit/rng.js', 'seed random deterministic'],
  ['a game tested by bots without a browser', 'kit/sim.js, kit/short.js', 'simulate balance win rate node'],
];
const sh = (c) => execSync(c, { cwd: ROOT, maxBuffer: 1 << 28 }).toString().replace(/\r/g, '');
const read = (f) => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r/g, ''); } catch { return ''; } };
const cell = (s) => s.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
export function build() {
  const files = [...new Set(sh('git ls-files --cached --others --exclude-standard').split('\n').filter((f) => /\.(m?js|html)$/.test(f)))].sort();
  const isTest = (f) => /(\.test\.|\.browser\.|(^|\/)(tests?|demo|tools)\/|demo\.html$)/.test(f);
  const mods = files.filter((f) => /\.js$/.test(f) && !isTest(f) && !/\/(vendor|sfx|sounds)\//.test(f) && (SHARED.includes(f.split('/')[0]) || EXTRA.includes(f)));
  const users = new Map(mods.map((m) => [m, new Set()])), tests = new Map(mods.map((m) => [m, 0]));
  for (const f of files) { const t = read(f); if (t.length > 3e6) continue; const top = f.split('/'), game = top.length < 2 ? '(home page)' : ['games', 'kitgames'].includes(top[0]) ? top.slice(0, 2).join('/').replace(/\.html$/, '') : top[0];
    const hit = new Set(); for (const m of t.matchAll(/(?:from\s*|import\s*\(\s*|import\s+|src\s*=\s*|importScripts\()["'`]([^"'`\s]+)["'`]/g)) { const s = m[1].split(/[?#]/)[0]; if (s[0] === '.' || /^[\w-]+\/|^[\w-]+\.js$/.test(s)) hit.add(P.normalize(P.join(P.dirname(f), s))); }
    for (const h of hit) if (users.has(h) && h !== f) { if (isTest(f)) tests.set(h, tests.get(h) + 1); else users.get(h).add(SHARED.includes(game) ? `(${game})` : game); } }
  const rows = {}; for (const m of mods) { const t = read(m), L = t.split('\n');
    const i = L.findIndex((l) => /^\s*(\/\/|\/?\*+)\s*\S/.test(l)); let what = i < 0 ? '' : L[i].replace(/^\s*(\/\/|\/?\*+)\s*/, '').replace(/\*\/\s*$/, '');
    what = what.replace(new RegExp('^' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:-]*\\s*'), '').slice(0, 200); if (what.length === 200) what = what.replace(/\s\S*$/, ' ...');
    const api = []; for (const x of t.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(function\*?|class|const|let)\s+(\w+)\s*(\([^)]{0,70}\))?/gm)) api.push(x[2] + (x[1].startsWith('function') ? (x[3] || '()') : ''));
    for (const x of t.matchAll(/^export\s*\{([^}]+)\}/gm)) api.push(...x[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean));
    if (!api.length && t) api.push('plain script, load it with a script tag');
    const u = [...users.get(m)].sort(); (rows[m.split('/')[0]] ||= []).push({ m, what, api: api.slice(0, 9).join(', ') + (api.length > 9 ? ` +${api.length - 9} more` : ''), u, lines: L.length, tests: tests.get(m) }); }
  return { rows, mods }; }
export function page() { const { rows } = build(); const o = ['# Index of the shared game library', '',
  '**Made by `node core/tools/index.mjs`. Do not edit by hand.** Look here before writing anything that is not special to your game; how to start a game: [NEW_GAME.md](NEW_GAME.md). Longer notes: [README.md](README.md).', '',
  '"Games" counts folders that load the module directly; names in (brackets) are other shared folders. "Tests" counts test files that load it.', '',
  '## I need ...', '', '| I need | take | |', '|---|---|---|'];
  for (const [n, t, w] of NEEDS) o.push(`| ${n} | ${t.split(', ').map((x) => '`' + x + '`').join(', ')} | <!-- ${w} --> |`);
  for (const [k, l] of Object.entries(rows)) { o.push('', `## ${k}/`, '', '| module | what it does | what it exports | lines | tests | games |', '|---|---|---|---|---|---|');
    for (const r of l) o.push(`| \`${r.m}\` | ${cell(r.what)} | ${cell(r.api)} | ${r.lines} | ${r.tests || '-'} | ${r.u.length ? `${r.u.length}: ${r.u.join(', ')}` : '**nobody yet**'} |`); }
  return o.join('\n') + '\n'; }
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { fs.writeFileSync(path.join(ROOT, 'core/INDEX.md'), page()); const { rows, mods } = build(); const un = Object.values(rows).flat().filter((r) => !r.u.length).map((r) => r.m); console.log(`core/INDEX.md: ${mods.length} modules, ${un.length} without a user: ${un.join(' ')}`); }
