/* worker.js - the lobby greeter's inbox. One route that takes a short message from the arcade page and keeps it for 30 days in a KV list.
 *
 *   POST /msg   {text, name?, game?, dev?, scr?, website?}  -> {ok:true} | {ok:false, kind:'invalid'|'cap'|'origin'|'route', say}
 *   GET  /health                         -> {ok:true}
 *
 * Nothing here posts anywhere or runs anything: the words are cleaned (rules.js), stored as data, and read later by a person with
 * `node games-polish/lobby-inbox.mjs` (wrangler kv, the Cloudflare login already on the PC). No IP address or email is stored: the
 * caps count a visitor by a hash of the address with a salt that is thrown away after two days, and the counters expire on their own.
 * It is a separate Worker from the Community Game Builder relay on purpose: that one talks to Claude and Discord, this one does neither.
 */
import * as R from './rules.js';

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

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin');
    const cors = R.originOk(origin, R.allowedOrigins(env.ALLOWED_ORIGINS)) ? R.corsHeaders(origin) : null;
    if (req.method === 'OPTIONS') return cors ? new Response(null, {status: 204, headers: cors}) : new Response(null, {status: 403});
    if (url.pathname === '/health' && req.method === 'GET') return json(200, {ok: true}, cors);
    if (!cors) return json(403, {ok: false, kind: 'origin', say: 'This box only answers the arcade page.'});
    if (url.pathname === '/msg') return req.method === 'POST' ? receive(req, env, cors) : json(405, {ok: false, kind: 'route', say: 'Send it as a POST.'}, cors);
    return json(404, {ok: false, kind: 'route', say: 'No such address.'}, cors);
  },
};
