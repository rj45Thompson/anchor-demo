/* rules.js - what the BossRipperPro mod relay allows, and what it tells Claude.
 *
 * Pure functions only: no network, no storage, no clock unless one is passed in. worker.js does the I/O and calls these, so
 * test/rules.test.mjs holds every rule with `node --test` and no Cloudflare account.
 *
 * Use case "a player makes a mod by chatting" (../MODS.md), and which step each rule serves:
 *   2 the request reaches the relay        allowedOrigins, allowedOrigin, corsHeaders, readMake
 *   3 the relay checks the caps            readLimits, decide, dayOf
 *   4 Claude writes a mod                   buildSystem, firstTurn
 *   5 the mod is checked                    readModReply (+ validateMod from ../../mods.js), repairTurn: one second try with the reasons
 *   alternates: refused, over a cap, down   decide, readModReply, sayForStatus
 * and "a player shares a mod" / "a player plays a shared mod": readShare, newId, isId.
 */
import {SCHEMA, validateMod, HERO_NAMES, MOD_FORMAT, MOD_VERSION} from '../../mods.js';
import {ROSTER, BOSSES, BOSS_ATTACKS} from '../../sim.js';

export const LIMITS = Object.freeze({promptChars: 600, listMax: 30});

/* ----------------------------------------------------------------------------------------------- step 2: who may ask */
export function allowedOrigins(list) {
  const out = new Set(String(list || '').split(',').map((s) => s.trim()).filter(Boolean));
  if (!out.size) throw new Error('ALLOWED_ORIGINS is empty: the relay would answer no page at all');
  return out;
}
export function allowedOrigin(origin, allowed) { return typeof origin === 'string' && allowed.has(origin); }
export function corsHeaders(origin) {
  return {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin'};
}

/* --------------------------------------------------------------------------------------- step 2: what a request holds */
/* POST /make body: {prompt, base?}. prompt: what the player typed. base: the mod they are editing, which must itself pass. */
export function readMake(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {ok: false, why: 'The request is not an object.'};
  const p = body.prompt;
  if (typeof p !== 'string' || !p.trim()) return {ok: false, why: 'Say what the mod should do.'};
  if (p.length > LIMITS.promptChars) return {ok: false, why: 'That is ' + p.length + ' characters; a request may be at most ' + LIMITS.promptChars + '.'};
  for (const k of Object.keys(body)) if (k !== 'prompt' && k !== 'base') return {ok: false, why: 'The request has a field the relay does not know: ' + k};
  if (body.base === undefined || body.base === null) return {ok: true, prompt: p.trim(), base: null};
  const v = validateMod(body.base);
  if (!v.ok) return {ok: false, why: 'The mod being edited does not pass the checks: ' + v.errors.slice(0, 3).join('; ') + (v.errors.length > 3 ? ' (and ' + (v.errors.length - 3) + ' more)' : '')};
  return {ok: true, prompt: p.trim(), base: v.mod};
}
/* POST /share body: {mod}. The mod must pass, the same check the game runs. */
export function readShare(body) {
  if (!body || typeof body !== 'object' || !('mod' in body)) return {ok: false, why: 'The request has no mod.'};
  const v = validateMod(body.mod);
  return v.ok ? {ok: true, mod: v.mod} : {ok: false, why: 'The mod does not pass the checks.', errors: v.errors};
}
/* a shared mod's id: 8 characters from an alphabet with no look-alikes (no 0/O, 1/I/L), from 6 random bytes */
const ID_ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
export function newId(bytes) {
  if (!bytes || bytes.length < 8) throw new Error('newId needs 8 random bytes');
  let s = ''; for (let i = 0; i < 8; i++) s += ID_ABC[bytes[i] % ID_ABC.length]; return s;
}
export const isId = (s) => typeof s === 'string' && /^[a-hj-km-np-z2-9]{8}$/.test(s);

/* ------------------------------------------------------------------------------------------------ step 3: the caps */
export function readLimits(env) {
  const num = (name) => {
    const v = env[name];
    if (!/^[1-9]\d*$/.test(String(v))) throw new Error(name + ' must be a whole number above 0 (wrangler.jsonc vars), got ' + JSON.stringify(v));
    return Number(v);
  };
  return {make: {visitorPerMinute: num('MAKE_PER_VISITOR_PER_MINUTE'), visitorPerDay: num('MAKE_PER_VISITOR_PER_DAY'), sitePerDay: num('MAKE_SITE_PER_DAY')},
    share: {visitorPerMinute: num('SHARE_PER_VISITOR_PER_MINUTE'), visitorPerDay: num('SHARE_PER_VISITOR_PER_DAY'), sitePerDay: num('SHARE_SITE_PER_DAY')},
    suggest: {visitorPerMinute: num('SUGGEST_PER_VISITOR_PER_MINUTE'), visitorPerDay: num('SUGGEST_PER_VISITOR_PER_DAY'), sitePerDay: num('SUGGEST_SITE_PER_DAY')}};
}
export function dayOf(ms) { return new Date(ms).toISOString().slice(0, 10); }   // UTC: one day boundary for every player
/* counts are what was used BEFORE this request; the site cap is checked first so its message wins when both are full */
export function decide(c, L, what) {
  const W = {make: ['The mod builder has made', 'mods'], share: ['The mod builder has shared', 'shares'], suggest: ['The suggestion box has taken', 'suggestions']}[what] || ['The mod builder has made', 'mods'];
  if (c.siteToday >= L.sitePerDay) return {ok: false, why: 'site', say: W[0] + ' all it can today (' + L.sitePerDay + '). It will be back tomorrow (UTC).'};
  if (c.visitorToday >= L.visitorPerDay) return {ok: false, why: 'day', say: 'That is all the ' + W[1] + ' one player gets today (' + L.visitorPerDay + '). Come back tomorrow (UTC).'};
  if (c.minute >= L.visitorPerMinute) return {ok: false, why: 'minute', say: 'That was a lot at once (' + L.visitorPerMinute + ' a minute). Try again in a minute.'};
  return {ok: true};
}

/* ----------------------------------------------------------------------------------------- step 4: what Claude is told */
/* The basic attacks have no display name in sim.js (BOSS_ATTACKS n falls back to the id); what each does is READ from the attack's
   own code in sim.js ATTACKS. The signature attacks carry their names in sim.js SIG. */
const BASIC_NOTES = {
  sweep: 'a laser sweeps the walkway from one side to the other; jump it',
  volley: 'bolts fired at heroes one after another',
  shock: 'a hand slam on the walkway that sends shock rings out both ways',
  starfall: 'shards fall across the arena',
  brood: 'spits a wave of minions (grunts and shield-bearers) onto the walkway',
  grab: 'a hand grabs a hero; allies hit the hand to free them',
  nova: 'SUPER: charges, then a beam covers one half of the arena; get to the other side',
  blackhole: 'SUPER: pulls every hero toward the middle; run against the pull',
};
export function catalog() {
  const L = [];
  L.push('HEROES (hero: role - abilities as "<Hero>.<slot>": name [cooldown s] what it does):');
  for (const r of ROSTER) L.push('- ' + r.n + ': ' + r.role + ' - ' + r.ab.map((a, s) => r.n + '.' + s + ' ' + a.n + ' [' + a.cd + '] ' + a.d).join('; '));
  L.push('', 'BOSSES (boss id: name, stars, attacks, supers):');
  for (const b of BOSSES) L.push('- ' + b.id + ': ' + b.n + ', ' + b.stars + ' stars, attacks ' + b.atk.join(', ') + '; supers ' + (b.sups.join(', ') || 'none') + (b.mega ? '; the MEGA BOSS, last of a run' : ''));
  L.push('', 'ATTACKS (id: what it is):');
  for (const [k, a] of Object.entries(BOSS_ATTACKS)) L.push('- ' + k + ': ' + (BASIC_NOTES[k] || (a.n + (a.sig ? ', the signature attack of ' + a.sig : ''))));
  return L.join('\n');
}
export function buildSystem() {
  return [
    'You design mods for BossRipperPro, a side-on boss raid: up to five heroes on a walkway fight one giant boss. Players describe a mod in',
    'their own words; you turn it into ONE mod written as JSON that follows the schema below exactly. The game checks every mod against',
    'the schema and refuses anything else, so: use only the fields the schema names, keep every number inside its range, and pick every',
    'hero, boss, attack and ability from the lists below. Leave out every field the player did not ask to change.',
    '',
    'A mod cannot add new art, new moves or code. When the player asks for something the format cannot express, build the closest mod it',
    'can and say in "description" what you left out and why. "description" tells the player, in one or two plain sentences, what is',
    'different when they play it. Give the mod a short catchy "name". Set "author" to "Claude".',
    '',
    'Reply with the JSON object only: no prose before or after it, no code fence.',
    '',
    'SCHEMA (JSON Schema; "uniqueBy" means no two entries may name the same value of that field):',
    JSON.stringify(SCHEMA),
    '',
    catalog(),
  ].join('\n');
}
export function firstTurn(prompt, base) {
  return base
    ? 'Change this mod as the player asks, and reply with the whole changed mod.\n\nThe mod:\n' + JSON.stringify(base) + '\n\nThe player asks: ' + prompt
    : 'The player asks for: ' + prompt;
}
export function repairTurn(errors) {
  return 'The game refused that mod. Its checks said:\n- ' + errors.slice(0, 20).join('\n- ') + '\nReply with the corrected mod, the JSON object only.';
}

/* --------------------------------------------------------------------------------------- step 5: reading Claude's reply */
/* Returns {ok:true, mod} or {ok:false, kind, say, errors?}. kind 'invalid' (JSON that fails the schema) is the only one worth a repair turn. */
export function readModReply(msg) {
  if (!msg || !Array.isArray(msg.content)) throw new Error('the Messages API returned no content list');
  if (msg.stop_reason === 'refusal') return {ok: false, kind: 'declined', say: 'Claude declined to make that mod. Try describing it another way.'};
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (msg.stop_reason === 'max_tokens') return {ok: false, kind: 'cut', say: 'Claude\'s mod was cut off before it was finished (it ran past the reply limit). Ask for a smaller mod.'};
  if (!text) return {ok: false, kind: 'empty', say: 'Claude sent back no mod that time (stop reason: ' + msg.stop_reason + '). Ask again.'};
  const a = text.indexOf('{'), z = text.lastIndexOf('}');
  if (a < 0 || z < a) return {ok: false, kind: 'invalid', say: 'Claude answered in words instead of a mod.', errors: ['the reply holds no JSON object: ' + text.slice(0, 160)]};
  let obj;
  try { obj = JSON.parse(text.slice(a, z + 1)); } catch (e) { return {ok: false, kind: 'invalid', say: 'Claude\'s mod was not valid JSON.', errors: ['the reply is not valid JSON: ' + e.message]}; }
  const v = validateMod(obj);
  return v.ok ? {ok: true, mod: v.mod} : {ok: false, kind: 'invalid', say: 'Claude\'s mod did not pass the game\'s checks.', errors: v.errors};
}

/* the assistant turn to send back with a repair turn: the reply's blocks unchanged (thinking blocks included, as the API requires), except
   that after a fallback (a `fallback` block marks where one model declined and another went on) the thinking, redacted_thinking and
   tool_use blocks BEFORE the last fallback block are left out and the fallback block stays where it was, as the API documents for
   echoing a fallback turn back (claude-api skill, model-migration.md "Echoing fallback turns back"). */
export function echoContent(content) {
  let cut = -1;
  content.forEach((b, i) => { if (b.type === 'fallback') cut = i; });
  if (cut < 0) return content;
  return content.filter((b, i) => i >= cut || !['thinking', 'redacted_thinking', 'tool_use'].includes(b.type));
}

/* the API's own words are kept: they are what tells the owner to add credit or fix the key */
export function sayForStatus(status, apiWords, model) {
  const more = apiWords ? ' Anthropic said: "' + String(apiWords).slice(0, 300) + '"' : '';
  if (status === 401) return {kind: 'key', say: 'The relay\'s Claude key was refused (401). The game\'s owner needs to replace it.' + more};
  if (status === 403) return {kind: 'key', say: 'The relay\'s Claude key is not allowed to do this (403).' + more};
  if (status === 404) return {kind: 'model', say: 'Anthropic has no model called ' + model + ' (404).' + more};
  if (status === 429) return {kind: 'busy', say: 'Claude is busy right now (429). Try again in a moment.' + more};
  if (status === 400 || status === 413) return {kind: 'request', say: 'Anthropic refused the request (' + status + ').' + more};
  if (status >= 500) return {kind: 'down', say: 'Anthropic\'s service had a problem (' + status + '). Try again shortly.' + more};
  return {kind: 'other', say: 'Anthropic answered with status ' + status + '.' + more};
}

export {HERO_NAMES, MOD_FORMAT, MOD_VERSION};
