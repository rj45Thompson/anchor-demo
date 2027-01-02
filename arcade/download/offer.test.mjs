// node offer.test.mjs : device, browser and the right line for each, with real user agent strings
import assert from 'node:assert/strict'; import fs from 'node:fs'; import {device, browserLine, offer} from './offer.js'; import {tipsFor} from '../tip.js';
const W = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ', K = 'AppleWebKit/537.36 (KHTML, like Gecko) ', A = 'Mozilla/5.0 (Linux; Android 10; K) ', I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ', M = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ', S = 'AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const UA = { // user agent, kind, name, good
  'Chrome on Windows': [W + K + 'Chrome/143.0.0.0 Safari/537.36', 'windows', 'Chrome', true], 'Edge on Windows': [W + K + 'Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', 'windows', 'Edge', true], 'old Chrome': [W + K + 'Chrome/109.0.0.0 Safari/537.36', 'windows', 'Chrome', false],
  'Firefox on Windows': ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0', 'windows', 'Firefox', false], 'Opera': [W + K + 'Chrome/142.0.0.0 Safari/537.36 OPR/126.0.0.0', 'windows', 'Opera', false],
  'Chrome on Android': [A + K + 'Chrome/143.0.0.0 Mobile Safari/537.36', 'android', 'Chrome', true], 'Edge on Android': [A + K + 'Chrome/143.0.0.0 Mobile Safari/537.36 EdgA/143.0.0.0', 'android', 'Edge', true], 'Samsung': [A + K + 'SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36', 'android', 'Samsung Internet', false], 'Firefox on Android': ['Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', 'android', 'Firefox', false],
  'a link opened in Instagram': ['Mozilla/5.0 (Linux; Android 15; SM-S921B; wv) ' + K + 'Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0', 'android', 'inapp', false],
  'Chromebook': ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ' + K + 'Chrome/143.0.0.0 Safari/537.36', 'chromebook', 'Chrome', true],
  'Safari 26 on an iPhone': [I + 'Version/26.1 Mobile/15E148 Safari/604.1', 'iphone', 'Safari', true], 'Safari 18 on an iPhone': [I + 'Version/18.7 Mobile/15E148 Safari/604.1', 'iphone', 'Safari', false], 'Chrome on an iPhone': [I + 'CriOS/143.0.0.0 Mobile/15E148 Safari/604.1', 'iphone', 'Chrome', false],
  'Safari on an iPad': [M + S + 'Version/26.1 Safari/605.1.15', 'iphone', 'Safari', true, {platform: 'MacIntel', maxTouchPoints: 5}], 'Safari on a Mac': [M + S + 'Version/26.1 Safari/605.1.15', 'mac', 'Safari', false, {platform: 'MacIntel', maxTouchPoints: 0}], 'Chrome on a Mac': [M + K + 'Chrome/143.0.0.0 Safari/537.36', 'mac', 'Chrome', true],
  'Chrome on Linux': ['Mozilla/5.0 (X11; Linux x86_64) ' + K + 'Chrome/143.0.0.0 Safari/537.36', 'other', 'Chrome', true]};
const nav = (k) => ({userAgent: UA[k][0], platform: '', maxTouchPoints: 0, ...UA[k][4]});
for (const [k, [, kind, name, good]] of Object.entries(UA)) { const d = device(nav(k)); assert.deepEqual([d.kind, d.name, d.good], [kind, name, good], k); assert.equal(!browserLine(d), good, k + ': a line exactly when the browser is not one we recommend'); assert.ok(browserLine(d).length < 110, k); }
assert.match(browserLine(device(nav('Chrome on an iPhone'))), /Safari/); assert.match(browserLine(device(nav('Firefox on Windows'))), /should work, we do not test it/); assert.match(browserLine(device(nav('old Chrome'))), /old version/);

// only what is ready, only on its own device, never inside our own apps
const V = (s) => async () => ({ok: true, json: async () => ({items: {'arcade-pc': {state: s, bytes: 363026529}, 'suds-pc': {state: s, bytes: 955974120}, 'arcade-android': {state: s, bytes: 366367300}}})});
const ask = (k, item, s, win = {}) => offer(item, {nav: nav(k), win, get: V(s)});
assert.equal((await ask('Chrome on Windows', 'arcade-pc', 'ready')).text, '363 MB'); assert.equal(await ask('Chrome on Windows', 'arcade-pc', 'coming'), null); assert.equal(await ask('Chrome on Android', 'suds-pc', 'ready'), null); assert.equal(await ask('Chromebook', 'arcade-pc', 'ready'), null); assert.equal(await ask('Chrome on Windows', 'suds-pc', 'ready', {ARCADE_PC: true}), null);
assert.equal(await offer('suds-pc', {nav: nav('Chrome on Windows'), win: {}, get: async () => { throw new Error('no internet'); }}), null);

const ids = async (k, s, more = {}) => (await tipsFor({d: device(nav(k)), win: {}, ready: (i) => ask(k, i, s), ...more})).map((t) => t[0]).join();
assert.equal(await ids('Chrome on Windows', 'ready'), 'pc'); assert.equal(await ids('Firefox on Windows', 'ready'), 'browser,pc'); assert.equal(await ids('Chrome on Windows', 'coming'), ''); assert.equal(await ids('Chrome on Android', 'ready'), 'android'); assert.equal(await ids('Chrome on Android', 'coming'), '', 'nothing is offered on Android before the app is ready');
assert.equal(await ids('Chromebook', 'ready'), 'chromebook'); assert.equal(await ids('Safari 26 on an iPhone', 'ready'), 'iphone'); assert.equal(await ids('Safari 26 on an iPhone', 'ready', {installed: true}), ''); assert.equal(await ids('Chrome on a Mac', 'ready'), ''); assert.equal(await ids('Chrome on Android', 'ready', {win: {AppHost: {}}}), '');
assert.equal(await ids('Chrome on Windows', 'ready', {win: {navigator: {userAgent: UA['Chrome on Windows'][0] + ' ArcadeApp'}}}), '', 'the live page inside our program');

// the words on the page say the same as the code
const page = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8'), rows = [...page.matchAll(/<tr data-on="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(rows.sort(), ['android', 'chromebook', 'iphone', 'mac', 'windows']);
const DV = JSON.parse(fs.readFileSync(new URL('./versions.json', import.meta.url), 'utf8')); for (const k of ['dday-pc', 'dday-android']) { assert.match(page, new RegExp(`<section[^>]*id="${k}"[^>]* hidden>`), k + ' starts hidden'); assert.ok(['hidden', 'ready'].includes(DV.items[k].state)); }   // D-Day's place waits for the public edition
// the five other rooms load the hall's main.js with their own, shorter page: what main.js reaches for without asking must stand there too
const main = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8'), ASKED = ['noGl', 'amBack', 'amBroken', 'amNet', 'posterCard', 'schoolIntro', 'siTitle', 'siKnown', 'siUnknown', 'siHere', 'siGo', 'siOpen', 'siStart'];   // these sit behind an if of their own
const needs = [...new Set([...main.matchAll(/\$\('#(\w+)[^']*'\)\./g)].map((m) => m[1]))].filter((i) => !ASKED.includes(i)); assert.ok(needs.length > 10);
for (const room of ['arcade', 'camera', 'partyroom', 'puzzle', 'quake', 'school']) { const h = fs.readFileSync(new URL(`../../${room}/index.html`, import.meta.url), 'utf8'); assert.deepEqual(needs.filter((i) => !h.includes(`id="${i}"`)), [], room + ' has what main.js needs'); }
assert.match(fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8'), /#arcMenu\.games :is\([^)]*#amGet[^)]*\)\{display:none\}/, 'the row stays out of the wall of pictures'); assert.match(page, /press G, pick a picture/); assert.match(page, /Android: open it in Chrome/);
console.log('offer: ok');
