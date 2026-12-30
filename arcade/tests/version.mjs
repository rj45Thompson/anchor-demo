// the version check: node arcade/tests/version.mjs
import {BUILD, stale, check, watch} from '../version.js'; import fs from 'node:fs';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
ok(JSON.parse(fs.readFileSync(new URL('../version.json', import.meta.url))).build === BUILD, 'version.json names this build (change both on every release)');
ok(!stale(BUILD, BUILD) && stale(BUILD, 'newer') && !stale(BUILD, undefined) && !stale(BUILD, ''), 'stale only when the file names another build');
const ans = (b) => async () => ({ok: true, json: async () => ({build: b})});
ok(await check(ans('newer'), 'x') === true && await check(ans(BUILD), 'x') === false, 'check: a newer build is stale, the same is not');
ok(await check(async () => { throw new Error('offline'); }, 'x') === false && await check(async () => ({ok: false}), 'x') === false, 'check: offline or a missing file keeps the page');
let reloads = 0; const stop = watch({fetchFn: ans('newer'), url: 'u', reload: () => reloads++, every: 20, doc: null}); await new Promise((r) => setTimeout(r, 70)); stop(); ok(reloads >= 2, 'watch reloads an old page (' + reloads + ')');
let r2 = 0; const stop2 = watch({fetchFn: ans(BUILD), url: 'u', reload: () => r2++, every: 20, doc: null}); await new Promise((r) => setTimeout(r, 70)); stop2(); ok(r2 === 0, 'watch leaves a current page alone');
console.log(bad ? bad + ' FAILED' : 'version ok'); process.exit(bad ? 1 : 0);
