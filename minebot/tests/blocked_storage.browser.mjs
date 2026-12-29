// Storage blocked (private tab, strict setting): Minebot must still load and run. Red on the old code (SecurityError at module load), green now.
// node minebot/tests/blocked_storage.browser.mjs <repo dir> minebot/    (inside a browser turn)
// storage blocked (private tab / strict setting): the page must still load and run. usage: node blocked_ls.mjs <dir> <path> 
import {startServe} from '../../kit/serve.mjs';
const {chromium} = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [dir, path] = process.argv.slice(2), srv = await startServe({dir, minutes: 5}), base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist']});
const page = await (await browser.newContext({viewport: {width: 1000, height: 650}})).newPage(), errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 110)));
await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('denied', 'SecurityError'); }, configurable: true}); });
await page.goto(base + '/' + path); await page.waitForTimeout(9000);
const info = await page.evaluate(() => ({booted: !document.body.classList.contains('booting') && !document.querySelector('#loading:not([hidden])'), run: !!document.querySelector('#rules'), text: document.body.innerText.slice(0, 60)}));
const ok = errs.length === 0 && info.run; console.log(JSON.stringify({errs, info})); console.log(ok ? 'GREEN: loads with storage blocked' : 'RED: errors or no page'); await browser.close(); await srv.stop(); process.exit(ok ? 0 : 1);
