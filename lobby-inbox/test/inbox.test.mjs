// the lobby inbox: node lobby-inbox/test/inbox.test.mjs
import * as R from '../rules.js';
import worker, {receive, take} from '../worker.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const kv = () => { const m = new Map(); return {m, async get(k) { return m.has(k) ? m.get(k).v : null; }, async put(k, v, o) { m.set(k, {v, o}); }}; };
const ORIGIN = 'https://rj45thompson.github.io';
const mk = (body, ip = '1.2.3.4', origin = ORIGIN, raw) => new Request('https://x.test/msg', {method: 'POST', headers: {Origin: origin, 'CF-Connecting-IP': ip, 'Content-Type': 'application/json'}, body: raw ?? JSON.stringify(body)});
const env = (k) => ({INBOX: k, ALLOWED_ORIGINS: ORIGIN});
const go = async (k, body, ip, now, origin) => { const res = await worker.fetch(mk(body, ip, origin), env(k)); return {status: res.status, j: await res.json()}; };

// ---- the rules
const ok = (b) => R.readMessage(b);
check(ok({text: 'I loved the claw machine'}).ok, 'a plain message passes');
check(ok({text: 'a'.repeat(300)}).ok && !ok({text: 'a'.repeat(301)}).ok, 'the cap is 300 characters');
check(ok({text: 'b'.repeat(301)}).why.includes('300'), 'too long says the limit');
check(!ok({text: ''}).ok && !ok({text: '   \n  '}).ok && !ok({}).ok && !ok(null).ok && !ok([]).ok && !ok({text: 5}).ok, 'empty, blank, missing, null and non-text are refused');
check(!ok({text: 'hi'}).ok, 'too short is refused');
check(!ok({text: 'see https://evil.example/x'}).ok && !ok({text: 'go to www.evil.com now'}).ok && !ok({text: 'visit evil.io please'}).ok, 'links are refused');
check(!ok({text: 'mail me bob@example.org'}).ok && !ok({text: 'call 555 123 4567 now'}).ok, 'email and phone numbers are refused');
check(ok({text: 'mail me bob@example.org'}).why.includes('personal details'), 'the refusal says not to send personal details');
const cleaned = ok({text: 'hello <script>alert(1)</script> `x` ${y} {z} [a] \\ | ^ ~ world'});
check(cleaned.ok && !/[<>`${}\[\]\\|^~]/.test(cleaned.text), 'markup and code characters are removed: ' + JSON.stringify(cleaned.text));
check(ok({text: 'hid‮den​ text\u0007 here'}).text === 'hidden text here', 'hidden and control characters are removed');
check(ok({text: 'line one\nline two\r\nline three'}).text === 'line one line two line three', 'one line');
check(!ok({text: 'hello there', extra: 1}).ok, 'unknown fields are refused');
check(ok({text: 'hello there', name: "Sam_J-1's"}).name === "Sam_J-1's", 'a plain nickname is kept');
check(ok({text: 'hello there', name: '<b>Sam</b> 😀 ' + 'x'.repeat(40)}).name.length <= 20 && !/[<>😀]/.test(ok({text: 'hello there', name: '<b>Sam</b> 😀'}).name), 'a nickname is stripped and capped at 20');
check(ok({text: 'hello there', name: 'a@b.com'}).name === '', 'a nickname that is an email is dropped');
check(ok({text: 'hello there', website: 'x'}).kind === 'spam', 'a filled honeypot is spam');
check(!ok({text: '😀'.repeat(300)}).ok, 'a message that is small in characters but big in bytes is refused');

check(ok({text: 'hello there', game: 'ringroll', dev: 'phone', scr: '390x844'}).game === 'ringroll' && ok({text: 'hello there', game: 'ringroll', dev: 'phone', scr: '390x844'}).scr === '390x844', 'game, device and screen size are kept');
{ const r = ok({text: 'hello there', game: '<script>', dev: 'toaster', scr: 'big'}); check(r.ok && r.game === '' && r.dev === '' && r.scr === '', 'a bad game, device or screen value is dropped, not stored'); }

// ---- the limits
const L = R.LIMITS;
check(R.decide({minute: 0, visitorToday: 0, siteToday: 0}).ok, 'the first message is allowed');
check(R.decide({minute: 1, visitorToday: 1, siteToday: 1}).why === 'minute', 'a second within a minute is held');
check(R.decide({minute: 0, visitorToday: L.perDay, siteToday: 1}).why === 'day', 'the daily cap per visitor holds');
check(R.decide({minute: 0, visitorToday: 0, siteToday: L.siteDay}).why === 'site', 'the daily cap for the whole site holds');

// ---- the worker, end to end on a fake KV
{
  const k = kv();
  const a = await go(k, {text: 'Great arcade, more party games please', name: 'Sam'});
  check(a.status === 200 && a.j.ok === true, 'a good message is accepted');
  const keys = [...k.m.keys()].filter((x) => x.startsWith('msg:'));
  check(keys.length === 1 && /^msg:\d{13}-[0-9a-f]{6}$/.test(keys[0]), 'it is stored under a time-ordered key');
  const stored = k.m.get(keys[0]);
  check(JSON.parse(stored.v).x === 'Great arcade, more party games please' && JSON.parse(stored.v).n === 'Sam', 'the text and nickname are stored');
  check(stored.o.expirationTtl === 30 * 86400 && stored.o.metadata.x === JSON.parse(stored.v).x, 'it keeps 30 days and carries the text in the list metadata');
  const all = JSON.stringify([...k.m.entries()]);
  check(!all.includes('1.2.3.4'), 'no IP address is stored anywhere');
  check(!/@/.test(all), 'no email is stored');
  const b = await go(k, {text: 'second one right away'});
  check(b.status === 429 && b.j.kind === 'cap', 'a second message from the same visitor in a minute is refused');
  const c = await go(k, {text: 'a different visitor here'}, '9.9.9.9');
  check(c.status === 200, 'another visitor is not held by the first');
  const bad1 = await go(k, {text: 'x'}, '8.8.8.8'); check(bad1.status === 400 && bad1.j.say.length > 5, 'a too-short message gets a sentence back');
  const bad2 = await go(k, {text: 'http://evil.example'}, '8.8.8.8'); check(bad2.status === 400, 'a link gets a 400');
  const n0 = [...k.m.keys()].filter((x) => x.startsWith('msg:')).length;
  const h = await go(k, {text: 'buy my stuff please now', website: 'http://x'}, '7.7.7.7');
  check(h.status === 200 && h.j.ok && [...k.m.keys()].filter((x) => x.startsWith('msg:')).length === n0, 'the honeypot is thanked and nothing is stored');
  const o = await go(k, {text: 'from another site entirely'}, '6.6.6.6', 0, 'https://evil.example');
  check(o.status === 403 && o.j.kind === 'origin', 'another origin is refused');
  const none = await worker.fetch(new Request('https://x.test/msg', {method: 'POST', body: '{}'}), env(k)); check(none.status === 403, 'no Origin at all is refused');
  const pre = await worker.fetch(new Request('https://x.test/msg', {method: 'OPTIONS', headers: {Origin: ORIGIN}}), env(k)); check(pre.status === 204 && pre.headers.get('Access-Control-Allow-Origin') === ORIGIN, 'the preflight answers the arcade page');
  const get = await worker.fetch(new Request('https://x.test/msg', {headers: {Origin: ORIGIN}}), env(k)); check(get.status === 405, 'GET /msg is refused');
  const big = await worker.fetch(mk(null, '5.5.5.5', ORIGIN, JSON.stringify({text: 'x'.repeat(9000)})), env(k)); check(big.status === 413, 'a huge body is refused before it is read');
  const junk = await worker.fetch(mk(null, '5.5.5.5', ORIGIN, '{nope'), env(k)); check(junk.status === 400, 'a body that is not JSON is refused');
  const res = await worker.fetch(mk({text: 'echo test message here'}, '4.4.4.4'), env(k)); const txt = await res.text(); check(!txt.includes('echo test'), 'the reply never echoes the visitor text');
}
{ // the daily cap for one visitor: five pass, the sixth is held, across minutes
  const k = kv(); const ip = '3.3.3.3'; let okN = 0, last;
  for (let i = 0; i < 7; i++) { k.m.delete('rl:m:' + [...k.m.keys()].find((x) => x.startsWith('rl:m:'))?.slice(5)); last = await go(k, {text: 'message number ' + i + ' here'}, ip); if (last.status === 200) okN++; }
  check(okN === 5 && last.status === 429 && last.j.why === 'day', 'five a day per visitor, then held (' + okN + ')');
}
{ // the site cap
  const k = kv(); let okN = 0;
  const e = {...env(k), SITE_PER_DAY: '3'};
  for (let i = 0; i < 5; i++) { const res = await worker.fetch(mk({text: 'visitor message ' + i}, '10.0.0.' + i), e); if (res.status === 200) okN++; }
  check(okN === 3, 'the site cap holds (' + okN + ' of 5 with a cap of 3)');
}
{ // escaping: stored text is plain, and the admin script prints it quoted (see games-polish/lobby-inbox.mjs); here, that a payload cannot survive the rules
  const k = kv();
  const r = await go(k, {text: '"><img src=x onerror=alert(1)> ok then ${process.exit()}'}, '2.2.2.2');
  const m = [...k.m.entries()].find(([x]) => x.startsWith('msg:'));
  check(r.status === 200 && m && !/[<>${}]/.test(JSON.parse(m[1].v).x), 'a markup payload is stored with its markup removed');
}
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
