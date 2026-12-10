/* worker.js - the BossRipperPro mod relay: the one place the Claude key lives, and where shared mods are kept.
 *
 * WHY IT EXISTS
 * The game is a public page, so anything in its files is readable by every player; a key there could be copied and spent by anyone.
 * The page talks to this Worker instead. The key is a Worker SECRET (`npx wrangler secret put ANTHROPIC_API_KEY`) and never leaves
 * Cloudflare. Shared mods live in the same Durable Object that keeps the caps, in its SQLite storage.
 *
 * ROUTES
 *   GET  /health        {ok, ready, model}    ready = a key is set; the game shows "not switched on yet" when it is not
 *   POST /make          {prompt, base?}       -> {ok:true, mod, tries} | {ok:false, kind, say, errors?}
 *   POST /share         {mod}                 -> {ok:true, id} | {ok:false, kind, say, errors?}
 *   GET  /mod/<id>                            -> {ok:true, id, mod, created} | {ok:false, kind:'missing', say}
 *   GET  /mods                                -> {ok:true, mods:[{id,name,description,author,created}], shown, total}
 *
 * WHAT GUARDS THE MONEY, in order of how much it matters
 *   1 the caps in ModHub (one Durable Object, so every count is exact): per player per minute and per day, and the whole site per day,
 *     separately for making and for sharing (wrangler.jsonc vars). A player is a salted hash of their IP for the day; the IP is never stored.
 *   2 bounded input (rules.LIMITS, the mod's own size cap) and a bounded reply (MAX_TOKENS).
 *   3 the Origin check. A browser cannot fake it, a script can, which is why it is third.
 * Every failure is a sentence for the game to show. Nothing here invents a mod: a mod comes from Claude and passes the game's checks,
 * or the player is told why there is none.
 */
import Anthropic from '@anthropic-ai/sdk';
import {DurableObject} from 'cloudflare:workers';
import * as R from './rules.js';

const SYSTEM = R.buildSystem();   // once per isolate, byte-stable, so the cached prefix keeps hitting
const MAX_TOKENS = 16000;         // a mod is ~2-4K characters; the rest is room for adaptive thinking
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/* ------------------------------------------------------------------------------- step 3 + sharing: one object, exact counts */
export class ModHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.recent = new Map();   // kind|player -> this minute's call times. Memory only: an evicted object forgets them (looser, never stricter)
    const sql = ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS used (day TEXT NOT NULL, kind TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, who))');
    sql.exec('CREATE TABLE IF NOT EXISTS mods (id TEXT PRIMARY KEY, json TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL, author TEXT NOT NULL, created INTEGER NOT NULL)');
  }
  /* one call per request, before Claude is asked or a mod is stored; refused requests are not counted */
  take(kind, who, limits) {
    const now = Date.now(), day = R.dayOf(now), sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM used WHERE day <> ?', day);
    const count = (w) => { const row = sql.exec('SELECT n FROM used WHERE day = ? AND kind = ? AND who = ?', day, kind, w).toArray()[0]; return row ? row.n : 0; };
    const key = kind + '|' + who, times = (this.recent.get(key) || []).filter((t) => now - t < 60000);
    const verdict = R.decide({minute: times.length, visitorToday: count(who), siteToday: count('*')}, limits, kind);
    if (verdict.ok) {
      times.push(now);
      for (const w of [who, '*']) sql.exec('INSERT INTO used (day, kind, who, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, who) DO UPDATE SET n = n + 1', day, kind, w);
    }
    this.recent.set(key, times);
    if (this.recent.size > 5000) for (const [k, v] of this.recent) if (!v.length || now - v[v.length - 1] >= 60000) this.recent.delete(k);
    return verdict;
  }
  put(id, mod) {
    this.ctx.storage.sql.exec('INSERT INTO mods (id, json, name, description, author, created) VALUES (?, ?, ?, ?, ?, ?)',
      id, JSON.stringify(mod), mod.name, mod.description || '', mod.author || '', Date.now());
  }
  get(id) { const row = this.ctx.storage.sql.exec('SELECT json, created FROM mods WHERE id = ?', id).toArray()[0]; return row ? {mod: JSON.parse(row.json), created: row.created} : null; }
  list(n) {
    const sql = this.ctx.storage.sql;
    const mods = sql.exec('SELECT id, name, description, author, created FROM mods ORDER BY created DESC LIMIT ?', n).toArray();
    const total = sql.exec('SELECT COUNT(*) AS c FROM mods').toArray()[0].c;
    return {mods, shown: mods.length, total};
  }
}

async function playerOf(req) {
  const ip = req.headers.get('CF-Connecting-IP') || 'no-ip';
  const bytes = new TextEncoder().encode('brp-mods|' + R.dayOf(Date.now()) + '|' + ip);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const json = (status, body, cors) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json', ...(cors || {})}});
const hubOf = (env) => env.HUB.get(env.HUB.idFromName('site'));

/* step 4: one Messages call. Server-side fallbacks are on ("default" routes a declined request by category), so a request one model
   declines can still be answered by the fallback model in the same call. */
async function ask(client, env, messages) {
  return client.beta.messages.create({
    model: env.MODEL, max_tokens: MAX_TOKENS, betas: [FALLBACK_BETA], fallbacks: 'default',
    system: [{type: 'text', text: SYSTEM, cache_control: {type: 'ephemeral'}}],
    output_config: {effort: 'medium'},
    messages,
  });
}

async function make(req, env, cors) {
  if (!env.ANTHROPIC_API_KEY) return json(503, {ok: false, kind: 'not_ready', say: 'The mod builder is not switched on yet: the relay has no Claude key.'}, cors);
  let body;
  try { body = await req.json(); } catch (e) { return json(400, {ok: false, kind: 'request', say: 'The request was not JSON: ' + e.message}, cors); }
  const r = R.readMake(body);
  if (!r.ok) return json(400, {ok: false, kind: 'request', say: r.why}, cors);
  const verdict = await hubOf(env).take('make', await playerOf(req), R.readLimits(env).make);
  if (!verdict.ok) return json(429, {ok: false, kind: 'cap', why: verdict.why, say: verdict.say}, cors);

  const client = new Anthropic({apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1, timeout: 120000});
  const messages = [{role: 'user', content: R.firstTurn(r.prompt, r.base)}];
  const t0 = Date.now();
  let got = null, tries = 0;
  try {
    // step 5: a mod that fails the checks gets ONE second try with the checks' own reasons; a second failure goes to the player as is
    for (tries = 1; tries <= 2; tries++) {
      const msg = await ask(client, env, messages);
      got = R.readModReply(msg);
      const u = msg.usage || {};
      console.log(JSON.stringify({event: 'make', try: tries, outcome: got.ok ? 'ok' : got.kind, stop: msg.stop_reason, model: msg.model, ms: Date.now() - t0,
        in: u.input_tokens, cache_read: u.cache_read_input_tokens, cache_write: u.cache_creation_input_tokens, out: u.output_tokens}));
      if (got.ok || got.kind !== 'invalid' || tries === 2) break;
      messages.push({role: 'assistant', content: R.echoContent(msg.content)}, {role: 'user', content: R.repairTurn(got.errors)});
    }
  } catch (e) {
    if (e instanceof Anthropic.APIConnectionError) {
      console.log(JSON.stringify({event: 'make', outcome: 'unreachable', ms: Date.now() - t0}));
      return json(502, {ok: false, kind: 'unreachable', say: 'The relay could not reach Anthropic just now. Try again shortly.'}, cors);
    }
    if (e instanceof Anthropic.APIError) {
      const p = R.sayForStatus(e.status, e.error && e.error.error && e.error.error.message, env.MODEL);
      console.log(JSON.stringify({event: 'make', outcome: p.kind, status: e.status, ms: Date.now() - t0}));
      return json(502, {ok: false, kind: p.kind, status: e.status, say: p.say}, cors);
    }
    throw e;
  }
  if (got.ok) return json(200, {ok: true, mod: got.mod, tries}, cors);
  return json(got.kind === 'invalid' ? 422 : 200, {ok: false, kind: got.kind, say: got.kind === 'invalid' ? got.say.replace(/\.$/, '') + ' after ' + tries + ' tries.' : got.say, ...(got.errors ? {errors: got.errors} : {})}, cors);
}

async function share(req, env, cors) {
  let body;
  try { body = await req.json(); } catch (e) { return json(400, {ok: false, kind: 'request', say: 'The request was not JSON: ' + e.message}, cors); }
  const r = R.readShare(body);
  if (!r.ok) return json(400, {ok: false, kind: 'invalid', say: r.why, ...(r.errors ? {errors: r.errors} : {})}, cors);
  const hub = hubOf(env);
  const verdict = await hub.take('share', await playerOf(req), R.readLimits(env).share);
  if (!verdict.ok) return json(429, {ok: false, kind: 'cap', why: verdict.why, say: verdict.say}, cors);
  for (let k = 0; k < 4; k++) {   // an id that is already taken (one in ~10^12 per pair) is drawn again; four collisions in a row is a fault, said below
    const id = R.newId(crypto.getRandomValues(new Uint8Array(8)));
    if (await hub.get(id)) continue;
    await hub.put(id, r.mod);
    return json(200, {ok: true, id}, cors);
  }
  return json(500, {ok: false, kind: 'store', say: 'The relay could not find a free id for the mod in 4 tries. Try again.'}, cors);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const allowed = R.allowedOrigins(env.ALLOWED_ORIGINS);
    const origin = req.headers.get('Origin');
    const cors = R.allowedOrigin(origin, allowed) ? R.corsHeaders(origin) : null;

    if (req.method === 'OPTIONS') return cors ? new Response(null, {status: 204, headers: cors}) : new Response(null, {status: 403});
    if (url.pathname === '/health' && req.method === 'GET') return json(200, {ok: true, ready: !!env.ANTHROPIC_API_KEY, model: env.MODEL}, cors);
    // step 2: only the game's own origins, for every route that reads or writes
    if (!cors) return json(403, {ok: false, kind: 'origin', say: 'This relay only answers the BossRipperPro game page.'});
    if (url.pathname === '/make') return req.method === 'POST' ? make(req, env, cors) : json(405, {ok: false, kind: 'route', say: 'Send /make as a POST.'}, cors);
    if (url.pathname === '/share') return req.method === 'POST' ? share(req, env, cors) : json(405, {ok: false, kind: 'route', say: 'Send /share as a POST.'}, cors);
    if (req.method !== 'GET') return json(405, {ok: false, kind: 'route', say: 'Use GET for ' + url.pathname + '.'}, cors);
    if (url.pathname === '/mods') return json(200, {ok: true, ...(await hubOf(env).list(R.LIMITS.listMax))}, cors);
    const m = url.pathname.match(/^\/mod\/([^/]+)$/);
    if (m) {
      if (!R.isId(m[1])) return json(400, {ok: false, kind: 'request', say: '"' + m[1].slice(0, 20) + '" is not a mod id (8 letters and digits).'}, cors);
      const got = await hubOf(env).get(m[1]);
      return got ? json(200, {ok: true, id: m[1], ...got}, cors) : json(404, {ok: false, kind: 'missing', say: 'No shared mod has the id ' + m[1] + '.'}, cors);
    }
    return json(404, {ok: false, kind: 'route', say: 'No such address on the relay.'}, cors);
  },
};
