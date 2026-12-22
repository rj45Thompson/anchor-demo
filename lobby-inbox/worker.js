/* worker.js - the lobby greeter's inbox. One route that takes a short message from the arcade page and keeps it for 30 days in a KV list.
 *
 *   POST /chat  {text, history?} AI helper (ai.js); falls back to {mode:'lines'}
 *   POST /msg   {text, name?, game?, dev?, scr?, website?}  -> {ok:true} | {ok:false, kind:'invalid'|'cap'|'origin'|'route', say}
 *   GET  /health                         -> {ok:true}
 *
 * Nothing here posts anywhere or runs anything: the words are cleaned (rules.js), stored as data, and read later by a person with
 * `node games-polish/lobby-inbox.mjs` (wrangler kv, the Cloudflare login already on the PC). No IP address or email is stored: the
 * caps count a visitor by a hash of the address with a salt that is thrown away after two days, and the counters expire on their own.
 * It is a separate Worker from the Community Game Builder relay on purpose: that one talks to Claude and Discord, this one does neither.
 */
import * as R from './rules.js';
import * as A from './ai.js';

const json = (status, body, cors) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(cors || {})}});
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/* a random salt per UTC day, kept two days: the visitor hash cannot be undone once it is gone */
async function saltOf(kv, day) {
  const k = 'salt:' + day;
  let s = await kv.get(k);
  if (!s) { s = hex(crypto.getRandomValues(new Uint8Array(16))); await kv.put(k, s, {expirationTtl: 2 * 86400}); }
  return s;
}
async function visitorOf(req, kv, day) {
  const ip = req.headers.get('CF-Connecting-IP') || 'no-ip';
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lobby-inbox|' + (await saltOf(kv, day)) + '|' + ip)));
  return hex(d.slice(0, 12));
}
const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };

export async function take(kv, who, day, lim) {
  const mk = 'rl:m:' + who, vk = 'rl:d:' + day + ':' + who, sk = 'rl:s:' + day;
  const [m, v, s] = await Promise.all([kv.get(mk), kv.get(vk), kv.get(sk)]);
  const verdict = R.decide({minute: num(m), visitorToday: num(v), siteToday: num(s)}, lim);
  if (!verdict.ok) return verdict;
  await Promise.all([kv.put(mk, String(num(m) + 1), {expirationTtl: 60}), kv.put(vk, String(num(v) + 1), {expirationTtl: 2 * 86400}), kv.put(sk, String(num(s) + 1), {expirationTtl: 2 * 86400})]);
  return verdict;
}

export function limitsOf(env) {
  const n = (v, d) => { const x = parseInt(v, 10); return x > 0 ? x : d; };
  return {...R.LIMITS, perMinute: n(env.PER_VISITOR_PER_MINUTE, R.LIMITS.perMinute), perDay: n(env.PER_VISITOR_PER_DAY, R.LIMITS.perDay), siteDay: n(env.SITE_PER_DAY, R.LIMITS.siteDay)};
}

export async function receive(req, env, cors, now = Date.now()) {
  const lim = limitsOf(env);
  const len = parseInt(req.headers.get('Content-Length') || '0', 10);
  if (len > lim.bodyMax) return json(413, {ok: false, kind: 'invalid', say: 'That is too big.'}, cors);
  let raw = '';
  try { raw = await req.text(); } catch (e) { return json(400, {ok: false, kind: 'invalid', say: 'The request could not be read.'}, cors); }
  if (raw.length > lim.bodyMax) return json(413, {ok: false, kind: 'invalid', say: 'That is too big.'}, cors);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json(400, {ok: false, kind: 'invalid', say: 'The request was not JSON.'}, cors); }
  const r = R.readMessage(body);
  if (!r.ok && r.kind === 'spam') return json(200, {ok: true}, cors);   // the honeypot: thanked, nothing kept
  if (!r.ok) return json(400, {ok: false, kind: 'invalid', say: r.why}, cors);
  const day = R.dayOf(now), who = await visitorOf(req, env.INBOX, day);
  const verdict = await take(env.INBOX, who, day, lim);
  if (!verdict.ok) return json(429, {ok: false, kind: 'cap', why: verdict.why, say: verdict.say}, cors);
  const rec = {t: now, n: r.name, x: r.text, g: r.game, d: r.dev, s: r.scr}, rand = hex(crypto.getRandomValues(new Uint8Array(3)));
  await env.INBOX.put(R.messageKey(now, rand), JSON.stringify(rec), {expirationTtl: lim.keepDays * 86400, metadata: rec});
  return json(200, {ok: true}, cors);
}

/* ------------------------------------------------------------------------------------------------ the AI helper: POST /chat
   {text, history?} -> {ok:true, mode:'ai', text, suggest:[ids]} | {ok:true, mode:'lines'}  ('lines' = the page falls back to its set lines, no error screen).
   Workers AI is reached through the AI binding: no key. The free allowance is 10,000 Neurons a day; we stop at AI_NEURON_CAP (4,000) and at
   AI_SITE_PER_DAY calls, so a day can never reach the allowance. Chats are NOT stored: only the day's counters. AI_ON must be "on". */
export function aiLimits(env) {
  const n = (v, d) => { const x = parseInt(v, 10); return x > 0 ? x : d; };
  return {minute: n(env.AI_PER_VISITOR_PER_MINUTE, 5), day: n(env.AI_PER_VISITOR_PER_DAY, 25), site: n(env.AI_SITE_PER_DAY, 200), neurons: n(env.AI_NEURON_CAP, 4000)};
}
export async function chat(req, env, cors, now = Date.now()) {
  const lines = (why) => json(200, {ok: true, mode: 'lines', why}, cors);
  if (env.AI_ON !== 'on' || !env.AI) return lines('off');
  const len = parseInt(req.headers.get('Content-Length') || '0', 10);
  if (len > 8192) return json(413, {ok: false, kind: 'invalid', say: 'That is too big.'}, cors);
  let body; try { const raw = await req.text(); if (raw.length > 8192) return json(413, {ok: false, kind: 'invalid', say: 'That is too big.'}, cors); body = JSON.parse(raw); } catch (e) { return json(400, {ok: false, kind: 'invalid', say: 'The request was not JSON.'}, cors); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json(400, {ok: false, kind: 'invalid', say: 'The request was not understood.'}, cors);
  const scr = A.screen(body.text);
  const kv = env.INBOX, day = R.dayOf(now), lim = aiLimits(env), who = await visitorOf(req, kv, day);
  const mk = 'ai:m:' + who, vk = 'ai:d:' + day + ':' + who, sk = 'ai:s:' + day, nk = 'ai:n:' + day;
  const [m, v, s, n] = await Promise.all([kv.get(mk), kv.get(vk), kv.get(sk), kv.get(nk)]);
  const bump = (k, by, ttl) => kv.put(k, String(num(k === mk ? m : k === vk ? v : k === sk ? s : n) + by), {expirationTtl: ttl});
  if (num(m) >= lim.minute || num(v) >= lim.day) return lines('visitor');
  if (!scr.ok) { await Promise.all([bump(mk, 1, 60), bump(vk, 1, 2 * 86400)]); return json(200, {ok: true, mode: 'ai', text: scr.say, suggest: [], fixed: scr.kind}, cors); }
  if (num(s) >= lim.site || num(n) >= lim.neurons) return lines('cap');
  const messages = A.buildMessages(body.history, scr.text), cost = A.neurons(messages.reduce((a, x) => a + x.content.length, 0), A.AI_LIMITS.replyChars);
  await Promise.all([bump(mk, 1, 60), bump(vk, 1, 2 * 86400), bump(sk, 1, 2 * 86400), bump(nk, cost, 2 * 86400)]);
  let out;
  try {
    const r = await Promise.race([env.AI.run(env.AI_MODEL || '@cf/meta/llama-3.2-3b-instruct', {messages, max_tokens: A.AI_LIMITS.maxTokens, temperature: 0.4}), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 15000))]);
    out = A.cleanReply(r && (r.response ?? (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content)));
  } catch (e) { return lines('error'); }
  if (!out.ok) return json(200, {ok: true, mode: 'ai', text: out.say, suggest: [], fixed: 'odd'}, cors);
  return json(200, {ok: true, mode: 'ai', text: out.text, suggest: out.suggest}, cors);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin');
    const cors = R.originOk(origin, R.allowedOrigins(env.ALLOWED_ORIGINS)) ? R.corsHeaders(origin) : null;
    if (req.method === 'OPTIONS') return cors ? new Response(null, {status: 204, headers: cors}) : new Response(null, {status: 403});
    if (url.pathname === '/health' && req.method === 'GET') return json(200, {ok: true}, cors);
    if (!cors) return json(403, {ok: false, kind: 'origin', say: 'This box only answers the arcade page.'});
    if (url.pathname === '/chat' && req.method === 'GET') return json(200, {ok: true, on: env.AI_ON === 'on' && !!env.AI}, cors);   // the page asks once whether to show the AI button
    if (url.pathname === '/chat') return req.method === 'POST' ? chat(req, env, cors) : json(405, {ok: false, kind: 'route', say: 'Send it as a POST.'}, cors);
    if (url.pathname === '/msg') return req.method === 'POST' ? receive(req, env, cors) : json(405, {ok: false, kind: 'route', say: 'Send it as a POST.'}, cors);
    return json(404, {ok: false, kind: 'route', say: 'No such address.'}, cors);
  },
};
