// Two headless Chrome pages play Doom through the relay under `wrangler dev`.  node relay/test.mjs [shots-dir]
// Needs wrangler and playwright-core: set WRANGLER_DIR / PLAYWRIGHT_DIR, or they are taken from the npx cache.
import {spawn, execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {existsSync, readdirSync, mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert';

const here = path.dirname(fileURLToPath(import.meta.url)), games = path.resolve(here, '../..');
const find = (name, env) => {
  if (process.env[env]) return process.env[env];
  const cache = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx');
  for (const d of readdirSync(cache)) { const p = path.join(cache, d, 'node_modules', name); if (existsSync(p)) return p; }
  throw new Error(name + ' not found: set ' + env);
};
const {chromium} = createRequire(import.meta.url)(find('playwright-core', 'PLAYWRIGHT_DIR'));
const PORT = 8787, shots = process.argv[2] || path.join(tmpdir(), 'doom-netplay');
mkdirSync(shots, {recursive: true});

const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm'};
const web = createServer(async (req, res) => {
  const file = path.join(games, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try { const body = await readFile(file); res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'}); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
const dev = spawn(process.execPath, [path.join(find('wrangler', 'WRANGLER_DIR'), 'bin', 'wrangler.js'), 'dev', '--port', String(PORT), '--ip', '127.0.0.1',
  '--persist-to', path.join(shots, 'state')], {cwd: here, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, WRANGLER_SEND_METRICS: 'false'}});
let devLog = '';
for (const s of [dev.stdout, dev.stderr]) s.on('data', (d) => { devLog += d; });
let browser;
try {
  const until = async (what, fn, ms = 60000) => {
    const end = Date.now() + ms;
    for (;;) { if (await fn().catch(() => false)) return; if (Date.now() > end) throw new Error('timed out: ' + what); await new Promise((r) => setTimeout(r, 250)); }
  };
  await until('wrangler dev', async () => (await fetch(`http://127.0.0.1:${PORT}/health`)).ok);
  assert.equal((await fetch(`http://127.0.0.1:${PORT}/room/ABCDE`, {headers: {Origin: 'https://evil.example'}})).status, 403);

  browser = await chromium.launch({channel: 'chrome', headless: true,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required']});
  const url = `http://127.0.0.1:${web.address().port}/doom/index.html`, errors = [];
  const open = async () => {
    const page = await (await browser.newContext({viewport: {width: 800, height: 600}})).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForSelector('#host');
    return page;
  };
  const host = await open(), guest = await open();
  await host.selectOption('#mode', 'deathmatch');
  await host.click('#host');
  await until('room code', async () => /^[A-Z0-9]{5}$/.test(await host.inputValue('#code')));
  await guest.fill('#code', await host.inputValue('#code'));
  await guest.click('#join');
  await until('two players', () => host.isEnabled('#go'));
  await host.click('#go');
  const state = (p) => p.evaluate(() => ({...window.__net(), ...window.__dos.state()}));
  // tics flow both ways only once IPXSETUP has found both players and the game is running
  await until('tics both ways', async () => (await state(host)).got > 300 && (await state(guest)).got > 300, 120000);
  await new Promise((r) => setTimeout(r, 6000));
  const before = [await state(host), await state(guest)];
  await host.screenshot({path: path.join(shots, 'host.png')});
  await guest.screenshot({path: path.join(shots, 'guest.png')});
  await host.keyboard.down('ArrowLeft'); await new Promise((r) => setTimeout(r, 800)); await host.keyboard.up('ArrowLeft');
  await new Promise((r) => setTimeout(r, 2000));
  await host.screenshot({path: path.join(shots, 'host-turned.png')});
  const after = [await state(host), await state(guest)];
  for (const [i, who] of ['host', 'guest'].entries()) {
    assert(after[i].running && !after[i].ended, who + ' is still running');
    assert(after[i].got > before[i].got + 40, who + ' still receives');
    console.log(who, 'player', after[i].id, 'sent', after[i].out, 'got', after[i].got, 'frames', after[i].frames);
  }
  await host.close();
  await until('guest is told the host left', async () => /ended/.test(await guest.textContent('#netnote')), 10000);
  assert.deepEqual(errors, []);
  console.log('PASS, screenshots in', shots);
} catch (e) {
  console.error(devLog.slice(-3000));
  throw e;
} finally {
  await browser?.close();
  web.close();
  // only the process tree started above
  if (process.platform === 'win32') try { execFileSync('taskkill', ['/PID', String(dev.pid), '/T', '/F'], {stdio: 'ignore'}); } catch {}
  else dev.kill();
}
