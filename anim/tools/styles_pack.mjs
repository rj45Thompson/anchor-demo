// The small clip files of the walking styles, cut from animlib/clips/ (100STYLE and ACCAD, see anim/CREDITS.md).
//   node anim/tools/styles_pack.mjs      writes anim/clips/styles/<name>.json, one small file per style or gesture, so a game fetches only what is on the screen
// Walks stay at 30 frames a second; standing and gestures move slowly, 10 and 15 are enough (the player blends between frames).
import fs from 'node:fs';
const ROOT = new URL('../../', import.meta.url), read = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT)));
const all = {}; let bones = null;
for (const f of fs.readdirSync(new URL('animlib/clips/', ROOT)).filter((f) => /^style-|^accad-moments/.test(f))) { const j = read('animlib/clips/' + f); bones ||= j.bones; if (JSON.stringify(bones) !== JSON.stringify(j.bones)) throw new Error('other bones in ' + f); Object.assign(all, j.clips); }
function thin(c, fps) {
  if (!fps || fps >= c.fps) return c;
  const raw = Buffer.from(c.data, 'base64'), size = raw.length / c.frames, n = Math.round(c.frames * fps / c.fps), out = [];
  for (let i = 0; i < n; i++) { const f = c.loop ? Math.round(i * c.frames / n) % c.frames : Math.round(i * (c.frames - 1) / (n - 1)); out.push(raw.subarray(f * size, (f + 1) * size)); }
  return {...c, fps: c.loop ? n / c.duration : (n - 1) / c.duration, frames: n, data: Buffer.concat(out).toString('base64')};
}
const LICENCE = {s: '100STYLE, Ian Mason and others, CC BY 4.0', h: 'ACCAD Open Motion Project, The Ohio State University, CC BY 3.0'};
const STYLES = ['neutral', 'crouched', 'heavyset', 'proud', 'swat', 'swing_shoulders', 'punch', 'march', 'lean_back', 'hands_in_pockets', 'akimbo', 'arms_folded', 'strutting', 'elated', 'depressed'];
const MOMENTS = ['h_watch', 'h_sass', 'h_shrug', 'h_hips', 'h_stretch'];
const DIR = new URL('anim/clips/styles/', ROOT); fs.rmSync(DIR, {recursive: true, force: true}); fs.mkdirSync(DIR, {recursive: true}); let sum = 0;
const write = (name, clips, licence) => { for (const [k, c] of Object.entries(clips)) if (!c) throw new Error('no clip ' + k); const t = JSON.stringify({format: 'anim-clips/1', bones, licence: licence + '; see anim/CREDITS.md', clips}); fs.writeFileSync(new URL(name + '.json', DIR), t); sum += t.length; };
for (const s of STYLES) write(s, {[`s_${s}_walk`]: all[`s_${s}_walk`], [`s_${s}_idle`]: thin(all[`s_${s}_idle`], 10)}, LICENCE.s);
for (const m of MOMENTS) write(m, {[m]: thin(all[m], 15)}, LICENCE.h);
// what the styles are laid over where a game has no movement of its own: the CMU walk, and one upright standing pose (the first frame of an ACCAD gesture)
{ const w = read('anim/clips/move.json').clips.walk, c = all.h_shrug, raw = Buffer.from(c.data, 'base64'), {data, ...meta} = c;
  write('plain', {walk: w, stand: {...meta, loop: true, frames: 1, duration: 1 / c.fps, data: raw.subarray(0, raw.length / c.frames).toString('base64')}}, 'walk: CMU Graphics Lab Motion Capture Database, NSF EIA-0196217; stand: ' + LICENCE.h); }
console.log(STYLES.length + MOMENTS.length, 'files,', Math.round(sum / 1024), 'KB in all; one style is about', Math.round(sum / 1024 / (STYLES.length + MOMENTS.length)), 'KB');
