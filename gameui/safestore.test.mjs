// node gameui/safestore.test.mjs : the stand-in works when storage is blocked, leaves real storage alone, and is the first script of every page that relies on it
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const R = path.resolve(import.meta.dirname, '..') + '/', src = fs.readFileSync(R + 'gameui/safestore.js', 'utf8'); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const shut = () => { const w = {}; for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(w, k, { configurable: true, get() { throw new Error('SecurityError'); } }); w.window = w; return vm.createContext(w); };
{ const w = shut(); let t = 0; try { vm.runInContext('localStorage.getItem("a")', w); } catch (e) { t = 1; } ok(t, 'control: blocked storage throws'); vm.runInContext(src, w);
  ok(vm.runInContext('localStorage.getItem("a") === null && (localStorage.setItem("a", 5), localStorage.getItem("a") === "5") && localStorage.length === 1 && (localStorage.removeItem("a"), localStorage.getItem("a") === null) && sessionStorage.getItem("a") === null', w), 'blocked: reads, writes and removes work for this page'); }
{ const real = { getItem: () => 'kept' }, w = { localStorage: real, sessionStorage: real }; w.window = w; vm.runInContext(src, vm.createContext(w)); ok(w.localStorage === real, 'storage that works is left alone'); }
for (const p of ['ringroll', 'rimriot', 'whomp', 'games/doom', 'games/tyrian', 'games/jazz', 'games/omf', 'games/doommods', 'games/quake']) {
  const first = (fs.readFileSync(R + p + '/index.html', 'utf8').match(/<script[^>]*>/) || [''])[0], src = (first.match(/src="([^"]+)"/) || [])[1]; ok(src && path.resolve(R + p, src) === path.resolve(R, 'gameui/safestore.js'), p + ': first script of the page'); }
console.log(bad ? bad + ' FAILED' : 'safestore ok'); process.exit(bad ? 1 : 0);
