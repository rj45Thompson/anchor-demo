// Word Wheel, host + 2 friends; friend 1 leaves after level 1; the host presses NEXT. Shipped net.js + core.js; the host handlers (onLeave, onWord) and the
// next level's C.newGame(...) call are cut out of the shipped puzzle/words/main.js text and evaluated.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { AD, url, settle } from './fakenet.mjs';
const C = createRequire(import.meta.url)(AD + 'puzzle/words/core.js'), W = await import(url('puzzle/words/net.js')), L = JSON.parse(fs.readFileSync(AD + 'puzzle/words/wordlist.json', 'utf8')), src = fs.readFileSync(AD + 'puzzle/words/main.js', 'utf8');
const cut = (re) => { const m = src.match(re); if (!m) throw new Error('not found ' + re); return m[1]; };
const handlers = cut(/net = await openRoom\(code, true, (\{ onJoin:.*?\})\); info\.textContent = 'ROOM '/s), newG = cut(/(G = C\.newGame\([^;]*\);)/), aiLoop = cut(/for \(let i = (1 \+ humans); i < G\.n; i\+\+\)/);
async function run(name, leaver, rivals) {
  const env = new Function('C', 'L', 'cfg', `let G = null, over = false, humans = 0, net = null, gp; const info = {}, code = 'X', levelNo = 1; const submit = (s, w) => C.submit(G, s, w), pushState = () => {};
    return { handlers: ${handlers}, set net(v) { net = v; }, next() { const sp = C.spec(levelNo), seed = levelNo * 7919 + 13; ${newG} G.ai = cfg.ai; if (net) net.sendCfg({ n: G.n, levelNo, ai: cfg.ai }); }, get G() { return G; }, get firstRival() { return ${aiLoop}; } };`)(C, L, { ai: rivals, lv: 2 });
  const host = await W.openRoom(name, true, env.handlers); env.net = host; await settle(); const g = [];
  for (let i = 0; i < 2; i++) { g.push(await W.openRoom(name, false, { onCfg() {}, onState() {}, onRes() {} })); await settle(); }
  env.next(); await settle(); if (leaver != null) { g[leaver].leave(); await settle(); env.next(); await settle(); }
  const stay = leaver === 0 ? 1 : 0, words = env.G.lv.words.map((p) => p.w); g[stay].sendWord(words[0]); await settle(); for (const w of words.slice(1)) C.submit(env.G, 0, w);   // the friend finds one word, the host the rest
  const good = env.G.scores.every(Number.isFinite) && env.G.winner === 0, seat = [...host.seats.values()].at(stay === 1 && leaver === 0 ? 0 : stay);
  console.log(`${good && !(rivals && seat >= env.firstRival) ? 'PASS' : 'FAIL'} ${name}: players in the race ${env.G.n}, the friend still playing has seat ${seat}${rivals ? ', the first RIVAL (computer) also plays seat ' + env.firstRival : ''}; scores ${env.G.scores.map(String)}; winner ${env.G.winner} (host found all but one word, so 0 expected)`);
}
await run('control, both friends stay', null, 0); await run('control, friend 2 leaves', 1, 0); await run('friend 1 leaves', 0, 0); await run('friend 1 leaves, one computer rival', 0, 1);
process.exit(0);
