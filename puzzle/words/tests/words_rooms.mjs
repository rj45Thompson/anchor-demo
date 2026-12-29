// Word Wheel rooms: (a) after a friend wins or a tie the host's next round is a NEW crossword; (b) a friend's wrong word or bonus does not shake or
// cheer on the HOST's wheel; (c) a friend whose host leaves is told and gets the menu, and REPLAY / Enter do not start a board nobody answers.
// Usage: node words_rooms.mjs host | guest | net     (the shipped main.js and net.js run in node with a stand-in for the graphics card)
const part = process.argv[2]; const out = [];
const ok = (c, t) => { out.push((c ? 'PASS ' : 'FAIL ') + t); };
if (part === 'net') {
  const { url, settle } = await import('./fakenet.mjs'); const W = await import(url('puzzle/words/net.js')); let left = 0, cfgs = 0;
  const host = await W.openRoom('ZZZZ', true, { onJoin() {}, onLeave() {}, onWord() {}, onHint() {} }); await settle();
  const a = await W.openRoom('ZZZZ', false, { onCfg() { cfgs++; }, onState() {}, onRes() {}, onHostLeft() { left++; } }); await settle();
  const b = await W.openRoom('ZZZZ', false, { onCfg() {}, onState() {}, onRes() {}, onHostLeft() { left += 100; } }); await settle();
  host.sendCfg({ n: 3, levelNo: 1, ai: 0 }); await settle();
  b.leave(); await settle(); ok(left === 0, 'a friend leaving does not tell the other friend the host left (' + left + ')');
  host.leave(); await settle(); ok(left === 1, 'the host leaving tells the friend once (' + left + ')');
  { let gone = 0, cf = 0; const h2 = await W.openRoom('YYYY', true, { onJoin() {}, onLeave() {}, onWord() {}, onHint() {} }); await settle(); const g = await W.openRoom('YYYY', false, { onCfg() { cf++; }, onState() {}, onRes() {}, onHostLeft() { gone++; } }); await settle();
    h2.leave(); await settle(); ok(gone === 1 && cf === 0, 'the host leaving before it ever pressed PLAY still tells the friend (' + gone + ' told, ' + cf + ' levels received)'); }
  out.forEach(l => console.log(l)); process.exit(out.some(l => l.startsWith('FAIL')) ? 1 : 0);
}
const { hooks, dom, run, settle, key, ptr, $, classic, url } = await import('./lib.mjs');
const STUB = 'export const newCode = () => "ABCD"; export async function openRoom(code, host, h) { globalThis.__h = h; globalThis.__sent = []; globalThis.__res = []; globalThis.__left = 0; return { seats: new Map(), sendWord: (w) => __sent.push(w), sendHint: () => {}, sendCfg() {}, sendState() {}, sendRes: (r, s) => __res.push([r.kind, s]), leave() { __left++; } }; }';
hooks({ 'world3d.js': 'export const createWorld = () => new Proxy({}, { get: () => () => {} });', './net.js': STUB });
const D = dom({ html: 'puzzle/words/index.html', coarse: true }); globalThis.WordCore = classic('puzzle/words/core.js'); globalThis.__prompt = 'ABCD';
await import(url('puzzle/words/main.js')); await run(.5); const W = window.__word; const btn = (t) => $('menu').querySelectorAll('button').find((b) => b.textContent === t);
if (part === 'host') {
  btn('HOST FRIENDS ON PHONES').click(); await settle(); await run(.2); __h.onJoin(1); $('menu').querySelector('.plate.big').click(); await run(1);
  const lv1 = W.level, words1 = W.G.lv.words.map(p => p.w).join();
  // (b) the friend (seat 1) sends a wrong word and finds a bonus word: the host's wheel shows nothing
  W.bubble.label = ''; W.bubble.shake = 0; __h.onWord(1, 'qzx'); await run(.1); ok(W.bubble.label === '' && W.bubble.shake === 0 && __res.at(-1)[0] === 'bad', 'a friend\'s wrong word does not shake the host\'s wheel (label "' + W.bubble.label + '", shake ' + W.bubble.shake + ', friend told ' + __res.at(-1)[0] + ')');
  const bw = W.G.lv.bonus[0]; const n0 = W.pops.length; __h.onWord(1, bw); await run(.1); ok(W.G.bonusFound[bw] === 1 && !W.pops.some(p => /BONUS/.test(p.text || '')), 'a friend\'s bonus word is scored for the friend and does not show BONUS +5 on the host\'s wheel');
  // (a) the friend wins: the next round is a new crossword
  for (const p of W.G.lv.words) __h.onWord(1, p.w); await run(3); ok(W.G.over && W.G.winner === 1, 'friend found every word and won (winner ' + W.G.winner + ')');
  $('next').click(); await run(1); ok(W.level === lv1 + 1 && W.G.lv.words.map(p => p.w).join() !== words1, 'after the friend won, NEXT is a new crossword (level ' + lv1 + ' -> ' + W.level + ')');
}
if (part === 'guest') {
  btn('JOIN A FRIEND').click(); await settle(); await run(.2); __h.onCfg({ n: 2, levelNo: 1, ai: 0, seat: 1 }); await run(1);
  const G0 = W.G; $('again').click(); await run(.3); ok(W.G === G0 && W.mode === 'guest', 'a friend\'s REPLAY button does not start a board of its own');
  key(D.win, 'Enter'); await run(.3); ok(W.G === G0, 'Enter does not either');
  __h.onHostLeft(); await run(.3); ok(__left === 1 && W.mode === 'solo' && $('menu').hidden === false && /host left/i.test($('roominfo') ? $('roominfo').textContent : ''), 'the host left: the friend leaves the room and gets the menu with a message (mode ' + W.mode + ', menu hidden ' + $('menu').hidden + ')');
  $('menu').querySelector('.plate.big').click(); await run(1); ok(W.G && W.G !== G0 && W.G.n === 1, 'and can play a game of their own from there');
}
out.forEach(l => console.log(l)); console.log('errors', (globalThis.__errs || []).slice(0, 3)); process.exit(out.some(l => l.startsWith('FAIL')) ? 1 : 0);
