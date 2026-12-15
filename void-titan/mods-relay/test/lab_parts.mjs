// The local stand-ins the relay's end-to-end test (test/e2e.mjs) and the game's mod lab (../mods_lab.mjs) run on:
//   startStandin  a stand-in for the Messages API on :8832. It checks the key, records every request, and answers by the player's words.
//   startRelay    the real worker under `wrangler dev` on :8831: the real ModHub Durable Object and the real SDK.
// The stand-in key is a dummy only the stand-in accepts; no request leaves 127.0.0.1.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdirSync, readdirSync, rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const UP = 8832, HOOK = 8833, RELAY = 8831, PAGE = 'http://127.0.0.1:8840', DUMMY = 'standin-not-a-real-key';
/* the Durable Object's local state: a fresh folder per process, so a run never starts on counts or mods a previous one left */
const STATES = fileURLToPath(new URL('../.e2e-state/', import.meta.url));
mkdirSync(STATES, {recursive: true});
for (const old of readdirSync(STATES)) {
  try { rmSync(STATES + old, {recursive: true, force: true}); }
  catch (e) { console.log('  note  ' + STATES + old + ' is still locked (' + e.code + '); it is cleared on a later run'); }
}
const STATE = STATES + process.pid + '-' + Date.now() + '/';
let runs = 0;

/* The mod the stand-in writes: a real mod in the real format, named after the request so a test can tell replies apart. */
export const standinMod = (words) => ({format: 'bossripper-mod', version: 1, name: 'Stand-in mod', author: 'Claude',
  description: 'Stand-in reply to: ' + words.replace(/[<>{}`\\]/g, '').slice(0, 200),
  rules: {gravity: 0.4, bossRush: true}, minions: {count: 2}});

/* Answers by the player's words, so a test can ask for each outcome:
   CREDIT (400, empty balance), REFUSE (stop_reason refusal), BADTWICE (a mod that fails the checks every time),
   BADONCE (fails, then passes on the repair turn), anything else (a good mod). */
export async function startStandin(seen) {
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw);
      seen.push({headers: req.headers, body, path: req.url});
      const reply = (status, obj) => { res.writeHead(status, {'Content-Type': 'application/json', 'request-id': 'req_standin'}); res.end(JSON.stringify(obj)); };
      const key = req.headers['x-api-key'] || String(req.headers.authorization || '').replace(/^Bearer /, '');
      if (key !== DUMMY) return reply(401, {type: 'error', error: {type: 'authentication_error', message: 'invalid x-api-key'}});
      const first = body.messages[0].content, last = body.messages[body.messages.length - 1].content;
      if (typeof body.system === 'string' && /screen player suggestions/.test(body.system))   // the SUGGEST box's screen (suggest.js): SPAM is dropped
        return reply(200, {id: 'msg_t', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn', usage: {input_tokens: 300, output_tokens: 30},
          content: [{type: 'text', text: JSON.stringify({keep: !/SPAM/.test(first), summary: 'stand-in summary', reason: 'stand-in reason'})}]});
      const usage = {input_tokens: 40, output_tokens: 300, cache_read_input_tokens: 5000, cache_creation_input_tokens: 0};
      const say = (text) => reply(200, {id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content: [{type: 'thinking', thinking: '', signature: 'x'}, {type: 'text', text}], stop_reason: 'end_turn', usage});
      if (/CREDIT/.test(first)) return reply(400, {type: 'error', error: {type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.'}});
      if (/REFUSE/.test(first)) return reply(200, {id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: 'refusal', usage});
      const bad = {...standinMod(first), rules: {gravity: 9}};
      if (/BADTWICE/.test(first)) return say(JSON.stringify(bad));
      if (/BADONCE/.test(first) && !/The game refused/.test(last)) return say('Here you go:\n' + JSON.stringify(bad));
      return say(JSON.stringify(standinMod(first)));
    });
  });
  await new Promise((r) => server.listen(UP, '127.0.0.1', r));
  return server;
}

/* a stand-in for the two Discord webhooks on :8833: /review and /deploy, every post recorded */
export async function startHook(posts) {
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => { posts.push({path: req.url, body: JSON.parse(raw || '{}')}); res.writeHead(204); res.end(); });
  });
  await new Promise((r) => server.listen(HOOK, '127.0.0.1', r));
  return server;
}

export function startRelay(vars) {
  const persist = STATE + 'run' + (++runs); mkdirSync(persist, {recursive: true});
  const args = ['wrangler', 'dev', '--port', String(RELAY), '--ip', '127.0.0.1', '--persist-to', persist, '--show-interactive-dev-session=false'];
  for (const [k, v] of Object.entries(vars)) args.push('--var', k + ':' + v);
  const p = spawn('npx', args, {cwd: new URL('..', import.meta.url), shell: true, env: {...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1'}});
  let out = '';
  const ready = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('wrangler dev was not ready in 90 s:\n' + out.slice(-2000))), 90000);
    const on = (d) => { out += d; if (/Ready on/.test(out)) { clearTimeout(t); resolve(); } };
    p.stdout.on('data', on); p.stderr.on('data', on);
    p.on('exit', (c) => { clearTimeout(t); reject(new Error('wrangler dev exited ' + c + ':\n' + out.slice(-2000))); });
  });
  const stop = () => new Promise((r) => {
    p.removeAllListeners('exit'); p.on('exit', r);
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F']); else p.kill('SIGTERM');
  });
  return {ready, stop, log: () => out};
}

export const COMMON_VARS = {ALLOWED_ORIGINS: PAGE, ANTHROPIC_BASE_URL: 'http://127.0.0.1:' + UP, MODEL: 'claude-opus-5-5',
  MAKE_PER_VISITOR_PER_MINUTE: '7', MAKE_PER_VISITOR_PER_DAY: '60', MAKE_SITE_PER_DAY: '1000',
  SHARE_PER_VISITOR_PER_MINUTE: '20', SHARE_PER_VISITOR_PER_DAY: '60', SHARE_SITE_PER_DAY: '1000',
  SUGGEST_PER_VISITOR_PER_MINUTE: '20', SUGGEST_PER_VISITOR_PER_DAY: '60', SUGGEST_SITE_PER_DAY: '1000', TRIAGE_MODEL: 'claude-haiku-5-5',
  ADMIN_KEY: 'standin-admin-key', REVIEW_WEBHOOK: 'http://127.0.0.1:' + HOOK + '/review', DEPLOY_WEBHOOK: 'http://127.0.0.1:' + HOOK + '/deploy'};
