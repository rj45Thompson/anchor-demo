// node hockey/tests/shot.mjs <out folder> <w> <h> <query> "<js steps>" [touch]     steps: a function body with p (page), shot(name), wait(ms), sleepless helpers
import { startServe } from '../../kit/serve.mjs'; import { fileURLToPath } from 'node:url'; import { dirname, join } from 'node:path'; import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = await import(process.env.PW || 'playwright-core');
const [dir, w, h, query = '', body = '', touch] = process.argv.slice(2), root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'); mkdirSync(dir, { recursive: true });
const srv = await startServe({ dir: root, minutes: 20 }), br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
try { const cx = await br.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: touch ? 2 : 1 }), p = await cx.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 600))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('CONSOLE', m.text().slice(0, 500)); });
  const t0 = Date.now(); await p.goto(srv.url + 'hockey/?' + query); await p.waitForFunction(() => window.__hockey && window.__hockey.screen !== 'boot', null, { timeout: 40000 }); console.log('ready after', Date.now() - t0, 'ms');
  const shot = (n) => p.screenshot({ path: join(dir, n + '.png') }), wait = (ms) => p.waitForTimeout(ms), src = body.endsWith('.js') ? readFileSync(body, 'utf8') : body; await new (Object.getPrototypeOf(async () => {}).constructor)('p', 'shot', 'wait', 'cx', src)(p, shot, wait, cx);
} finally { await br.close(); await srv.stop(); }
