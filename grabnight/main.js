import { plate } from '../gameui/camsetup.js';
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'], fr = $('fr');
// Turns on the lobby's claw machine: the machine runs in the frame, this page keeps who is up, counts each grab's prizes, and rotates.
let n = 0, per = 3, cur = 0, grab = 0, score = [], busy = false, left = 0, startWon = 0, seen = false, settle = 0, over = true;
const cw = () => { try { return fr.contentWindow.__claw; } catch (e) { return null; } };
function bar() { $('bar').innerHTML = Array.from({ length: n }, (_, i) => `<div class="pc${i === cur && !over ? ' on' : ''}" style="--c:${P[i]}"><b>${score[i]}</b><i>P${i + 1} &middot; ${Math.max(0, per - grab - (i < cur ? 1 : 0))} LEFT</i></div>`).join(''); }
function toast(html, ms = 1700) { const t = $('turn'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); }
function begin(count) {
  n = count; per = n === 1 ? 5 : 3; cur = 0; grab = 0; score = Array(n).fill(0); over = false; seen = false; busy = false; $('menu').hidden = true; $('res').hidden = true;
  fr.onload = () => { fr.onload = null; const w = setInterval(() => { if (cw()?.api) { clearInterval(w); mark(); } }, 200); };
  fr.src = '../arcade/play3d/claw/index.html?round=' + Date.now(); bar();   // a fresh machine every game, and its 30 s aim clock starts only now
  toast(n > 1 ? `<span style="color:${P[0]}">PLAYER 1</span><small>YOUR GRAB</small>` : 'GRAB ONE', 2200);
  window.__turns = { get cur() { return cur; }, get grab() { return grab; }, score, get over() { return over; }, per, n };
}
function mark() { const c = cw(); startWon = c ? c.won || 0 : 0; }
function turnEnd() {
  const c = cw(), gain = (c.won || 0) - startWon; startWon = c.won || 0; score[cur] += gain; busy = false; seen = false;
  toast(gain ? `<span style="color:${P[cur]}">+${gain} PRIZE${gain > 1 ? 'S' : ''}</span>` : '<span style="color:#cdbf9d">EMPTY CLAW</span>', 1200);
  cur++; if (cur >= n) { cur = 0; grab++; }
  if (grab >= per) { over = true; setTimeout(finish, 1300); bar(); return; }
  bar(); if (n > 1) setTimeout(() => toast(`<span style="color:${P[cur]}">PLAYER ${cur + 1}</span><small>YOUR GRAB &middot; ${per - grab} LEFT</small>`, 2000), 1300);
}
function finish() {
  const b = Math.max(...score), w = score.map((s, i) => (s === b ? i + 1 : 0)).filter(Boolean);
  $('rt').textContent = n === 1 ? `${b} PRIZE${b === 1 ? '' : 'S'}` : w.length > 1 ? 'A TIE' : `PLAYER ${w[0]} WINS`;
  $('rl').innerHTML = score.map((s, i) => `<div style="color:${P[i]}">P${i + 1}: ${s}</div>`).join(''); $('res').hidden = false;
}
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); const dt = (now - last) / 1000; last = now; if (over) return; const c = cw(); if (!c || !c.api) return;
  // a grab is under way once the claw leaves aim; it is over when the claw is back at aim and the prizes have stopped falling
  const st = c.state || 'aim';
  if (st !== 'aim') { seen = true; settle = 0; } else if (seen) { settle += dt; if (settle > 0.9) turnEnd(); }
}
requestAnimationFrame(tick);
document.querySelectorAll('#cnt .btn').forEach((b) => { b.onclick = () => begin(+b.dataset.n); });
$('again').onclick = () => begin(n); $('chg').onclick = () => { over = true; $('res').hidden = true; $('menu').hidden = false; };
if (+q.get('n')) begin(+q.get('n'));
