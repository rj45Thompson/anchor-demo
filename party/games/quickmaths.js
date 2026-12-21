import { quizCore } from './_quiz.js'; import { label } from '../label.js';
export default { id: 'maths', name: 'QUICK MATHS', rule: 'PICK THE RIGHT SUM. FIRST = 2 POINTS!', controls: 'ARROWS / D-PAD = ANSWER', secs: 30, fit: { w: 13, h: 10.5, cy: 1.8 },
  make(seed) { return quizCore(seed, 30, (r, n) => { const a = 2 + Math.floor(r() * (8 + n)), b = 2 + Math.floor(r() * 9), mul = r() < .35, v = mul ? a * b : a + b, ch = new Set([v]); while (ch.size < 4) ch.add(v + Math.floor(r() * 9) - 4 || v + 5); const arr = [...ch].sort(() => r() - .5); return { p: `${a} ${mul ? 'x' : '+'} ${b}`, ch: arr.map(String), ok: arr.indexOf(v) }; }, .85); },
  build: quizBuild, update: quizUpdate };
export function quizBuild(S, core, COL) { const v = { q: label(S, 6, 2.6), ch: [], pil: [], mk: [] }; v.q.position.set(0, 4.9, 0);
  [[-4.6, 3.2], [4.6, 3.2], [0, 7.3], [0, 1.4]].forEach(([x, y], k) => { const l = label(S, 3.4, 1.7); l.position.set(x, y + 0.3, 0); v.ch.push(l); });
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7; S.box(3, .2, 2.2, COL[i], x, -2.6, 0); const p = S.box(2.4, 1, 1.6, COL[i], x, -2.1, 0); v.pil.push(p); v.mk.push(label(S, 3, 1.2)); v.mk[i].position.set(x, -3.5, 0); } return v; }
export function quizUpdate(S, core, v) { const c = core.cur; v.q.set(c.p, c.ink || '#fff7e0'); c.ch.forEach((t, k) => v.ch[k].set(t, '#20123a', '#fff1c4'));
  for (let i = 0; i < 4; i++) { const h = 1 + core.score[i] * .45; v.pil[i].scale.y = h; v.pil[i].position.y = -2.6 + h / 2; v.mk[i].set(core.lock[i] > 0 ? 'X' : String(Math.floor(core.score[i])), core.lock[i] > 0 ? '#ff5a3c' : '#fff7e0'); v.mk[i].position.y = -3.5; }
  for (const [k, i, d] of core.ev.splice(0)) { const l = v.ch[d]; S.burst(l.position.x, l.position.y, 1, k === 'bad' ? 0xff3322 : k === 'pop' ? 0xffd23a : 0xffffff, k === 'pop' ? 16 : 6, 5); if (k === 'bad') S.shake = .5; else { v.pil[i].scale.x = 1.25; setTimeout(() => (v.pil[i].scale.x = 1), 120); } } }
