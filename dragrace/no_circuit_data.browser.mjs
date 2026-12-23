// The strip drives on a flat plane and hides the circuit, so it must not download or build any of the circuit's data (12-23: 9.1 MB of collision.bin, ground_*.bin,
// ground_holes.*, track.glb, road_spline, track_dress, the circuit's gantry and marker models). Loads the strip, runs to the green and lists every request.
//   PW=<playwright-core folder> URL=http://127.0.0.1:8814/dragrace/ node dragrace/no_circuit_data.browser.mjs
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, 'x.js')).href : import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const CIRCUIT = /collision\.bin|ground_(height|normal|holes)\.(bin|json)|track\.glb|road_spline|track_dress|circuit-(gantry|marker)/i;   // data files and models (ground_holes.js is a module, track_lights.json is the sun's direction: both stay)
let ok = true; const check = (label, good, d = '') => { if (!good) ok = false; console.log(`${good ? 'ok  ' : 'FAIL'} ${label}${d ? ': ' + d : ''}`); };
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
const seen = []; let bytes = 0; page.on('request', (r) => seen.push(r.url()));
page.on('response', async (r) => { try { bytes += (await r.body()).length; } catch (e) { /* redirected or aborted */ } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(process.env.URL || 'http://127.0.0.1:8814/dragrace/');
await page.waitForFunction(() => document.body.classList.contains('inrun'), null, { timeout: 150000 });
await page.locator('#dstart').click({ force: true });
await page.waitForFunction(() => window.HOC.state.run && window.HOC.state.run.tree && window.HOC.state.run.tree.green, null, { timeout: 90000 });
const bad = seen.filter((u) => CIRCUIT.test(u));
check(seen.length + ' requests, none for the circuit\'s data or models', !bad.length, bad.slice(0, 4).join(' | '));
check('first load under 6 MB', bytes < 6e6, (bytes / 1e6).toFixed(2) + ' MB');
check('no page error', !errors.length, errors.slice(0, 2).join(' | '));
await browser.close(); process.exit(ok ? 0 : 1);
