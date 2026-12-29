import { plate } from '../gameui/camsetup.js';
import { friend } from '../gameui/friend.js';
import { helpLine } from '../gameui/helpline.js';
import { leaving } from '../core/leave/leave.js';
import { Sound } from '../audio/sound.js';
import { cue, music } from '../audio/arcade/api.js';
import { lanesFor, nameOf, wobble, rivalButton } from '../gameui/cpu.js';
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'], fr = $('fr');
// Turns on the lobby's claw machine: the machine runs in the frame, this page keeps who is up, counts each grab's prizes, and rotates.
let humans = 1, bot = null, n = 0, per = 3, cur = 0, grab = 0, score = [], busy = false, left = 0, startWon = 0, seen = false, settle = 0, over = true;
const cw = () => { try { return fr.contentWindow.__claw; } catch (e) { return null; } };
function bar() { $('bar').innerHTML = Array.from({ length: n }, (_, i) => `<div class="pc${i === cur && !over ? ' on' : ''}" style="--c:${P[i]}"><b>${score[i]}</b><i>${nameOf(i, humans)} &middot; ${Math.max(0, per - grab - (i < cur ? 1 : 0))} LEFT</i></div>`).join(''); }
function toast(html, ms = 1700) { const t = $('turn'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); }
const WK = 'anchor-arcade-tokens-v1', SK = 'grabnight-wallet-stash';   // a CPU turn must not spend the player's tokens: the wallet is set aside for that turn and put back after
const stashWallet = () => { try { if (localStorage.getItem(SK) === null) localStorage.setItem(SK, localStorage.getItem(WK) ?? ''); localStorage.setItem(WK, '0'); } catch (e) {} };
const restoreWallet = () => { try { const v = localStorage.getItem(SK); if (v !== null) { const now = Math.max(0, parseInt(localStorage.getItem(WK), 10) || 0); if (v === '' && !now) localStorage.removeItem(WK); else localStorage.setItem(WK, String((parseInt(v, 10) || 0) + now)); localStorage.removeItem(SK); } } catch (e) {} };
restoreWallet();
// left during a rival's turn: the tokens go back at once; what was earned in between is added, not overwritten. Back again (the browser kept the page): the rival's turn goes on, set aside as before
const out = leaving({ renderer: () => fr.contentWindow.__view, sounds: [() => Sound.all] });   // the machine in the frame looks after its own graphics; named here so that this page is loaded afresh together with it if they were lost
addEventListener('pagehide', restoreWallet); addEventListener('pageshow', (e) => { if (e.persisted && bot) stashWallet(); });
const cin = (() => { let tm = null; return (go) => { const e = $('cin'), skip = q.has('fake') || q.has('seed') || q.has('demo'); if (skip) { e.hidden = true; clearInterval(tm); go(); return; } let k = 3; e.hidden = false; e.textContent = k; cue('ui'); clearInterval(tm); tm = setInterval(() => { k--; if (k > 0) { e.textContent = k; cue('ui'); } else if (k === 0) { e.textContent = 'GO!'; cue('gold'); go(); } else { clearInterval(tm); e.hidden = true; } }, 800); }; })();
function holdScreen() { const e = $('cin'); if (!(q.has('fake') || q.has('seed') || q.has('demo'))) { e.hidden = false; e.textContent = ''; } }   // the machine is loading: block input, no digits yet
// the menu stands in front of the machine itself: the same page in the frame, its plates and buttons hidden, the claw drifting over the toys
let showT = null;
function attract() {
  document.body.classList.add('atmenu'); document.body.classList.remove('live'); clearInterval(showT); showT = null;
  fr.onload = () => { fr.onload = null; const d = fr.contentDocument, st = d.createElement('style'); st.textContent = 'body>*:not(canvas),body>*:not(canvas) *{visibility:hidden!important}'; d.head.append(st);
    let t = 0; showT = setInterval(() => { const a = cw()?.api; if (!a || !d.body.classList.contains('ready')) return; for (const m of (fr.contentWindow.__hall?.signs || []).slice(0, 2)) m.visible = false; document.body.classList.add('live'); t += 0.033; a.set(0.1 + Math.sin(t * 0.55) * 0.17, Math.sin(t * 0.8) * 0.14); }, 33); };
  fr.src = '../arcade/play3d/claw/index.html?hold=1&seed=7&round=menu' + Date.now();
}
function leaveMenu() { try { for (const k of ['error', 'unhandledrejection']) fr.contentWindow.addEventListener(k, (e) => e.preventDefault()); } catch (e) {}   // tapped before the menu's machine was loaded: its cut-off downloads are not an error
  clearInterval(showT); showT = null; document.body.classList.remove('atmenu', 'live'); }
let took = [], got = 0, inCase = new Map();   // which toy each player won: the one missing from the case when the count goes up
function watchCase(c) { const now = new Set(c.api.prizes); for (const [p, id] of inCase) if (!now.has(p)) { inCase.delete(p); if ((c.won || 0) > startWon + got) { took[cur].push(id); got++; } } for (const p of now) if (!inCase.has(p)) inCase.set(p, p.p.id); }
const pal = friend('grabnight', 'Grab Night'); let seed = 1;
function begin(count) {
  music('play'); leaveMenu(); holdScreen(); inCase = new Map(); got = 0; humans = count; n = lanesFor(count); per = n === 1 ? 5 : 3; bot = null; cur = 0; grab = 0; score = Array(n).fill(0); took = score.map(() => []); over = false; seen = false; busy = false; $('menu').hidden = true; $('res').hidden = true;
  fr.onload = () => { fr.onload = null; const st = fr.contentDocument.createElement('style'); st.textContent = '#right{display:none!important}'; fr.contentDocument.head.append(st); const w = setInterval(() => { if (cw()?.api) { clearInterval(w); mark(); cin(() => cw()?.release?.()); } }, 200); };
  seed = pal.seed(1 + ((Math.random() * 1e9) | 0)); fr.src = '../arcade/play3d/claw/index.html?hold=1&seed=' + seed + '&round=' + Date.now(); bar();   // a fresh machine every game, and its 30 s aim clock starts only now
  toast(n > 1 ? `<span style="color:${P[0]}">PLAYER 1</span><small>YOUR GRAB</small>` : 'GRAB ONE', 2200);
  window.__turns = { get cur() { return cur; }, get grab() { return grab; }, score, get over() { return over; }, per, n };
}
function mark() { const c = cw(); startWon = c ? c.won || 0 : 0; }
function turnEnd() {
  const c = cw(), gain = (c.won || 0) - startWon; startWon = c.won || 0; score[cur] += gain; got = 0; busy = false; seen = false; bot = null; restoreWallet();
  cue(gain ? 'gold' : 'wrong'); toast(gain ? `<span style="color:${P[cur]}">+${gain} PRIZE${gain > 1 ? 'S' : ''}</span>` : '<span style="color:#cdbf9d">EMPTY CLAW</span>', 1200);
  cur++; if (cur >= n) { cur = 0; grab++; }
  if (grab >= per) { over = true; setTimeout(finish, 1300); bar(); return; }
  bar(); if (n > 1) setTimeout(() => toast(`<span style="color:${P[cur]}">${nameOf(cur, humans).replace(/^P/, 'PLAYER ')}</span><small>${cur >= humans ? 'ITS GRAB' : 'YOUR GRAB'} &middot; ${per - grab} LEFT</small>`, 2000), 1300);
}
function finish() {
  music('menu'); cue('win');
  const b = Math.max(...score), w = score.map((s, i) => (s === b ? i + 1 : 0)).filter(Boolean);
  $('rt').textContent = n === 1 ? `${b} PRIZE${b === 1 ? '' : 'S'}` : w.length > 1 ? 'A TIE' : `${nameOf(w[0] - 1, humans).replace(/^P/, 'PLAYER ')} WINS`;
  $('rl').innerHTML = score.map((s, i) => `<div class="row" style="color:${P[i]}">${nameOf(i, humans)}: ${s}${took[i].map((id) => `<img alt="${id}" src="../arcade/decor/${id === 'secret-prize' ? id : 'prize-' + id}.png">`).join('')}</div>`).join(''); const v = pal.over($('arow'), { score: Math.max(...score.slice(0, humans)), seed, cam: false, solo: humans === 1 }); if (v) { $('rt').textContent = v.head; $('rl').textContent = v.line; } $('res').hidden = false;
}
let last = performance.now();
let mpos = null, motorAt = 0;
function tick(now) {
  out.raf(tick); const dt = Math.max(0, (now - last) / 1000); last = now; if (over) return; const c = cw(); if (!c || !c.api) return; watchCase(c);
  // a grab is under way once the claw leaves aim; it is over when the claw is back at aim and the prizes have stopped falling
  const st = c.state || 'aim';
  { const k = c.api.claw; if (k) { const sp = mpos && dt > 0 ? Math.hypot(k.x - mpos[0], k.z - mpos[1]) / dt : 0; mpos = [k.x, k.z]; if (sp > 0.05 && now - motorAt > 1300) { motorAt = now; cue('motor'); } } }   // 12-25: the claw's motor was silent; a recorded motor clip (2 takes in audio/arcade) while it travels
  if (cur >= humans && st === 'aim' && !seen && !over) {   // a CPU rival: picks a prize on top of the heap, drifts over with a human's aim error, drops
    if (!bot) { stashWallet(); const top = c.api.prizes.slice().sort((a, b) => b.b.position.y - a.b.position.y).slice(0, 7), pr = top[(Math.random() * top.length) | 0]; bot = { w: 1.3 + Math.random(), x: pr.b.position.x + wobble() * 0.075, z: pr.b.position.z + wobble() * 0.075, ok: 0 }; }
    bot.w -= dt; if (bot.w <= 0) { const k = c.api.claw, dx = bot.x - k.x, dz = bot.z - k.z, d = Math.hypot(dx, dz), sp = Math.min(d, 0.5 * dt); if (d > 0.01) c.api.set(k.x + dx / d * sp, k.z + dz / d * sp); else if ((bot.ok += dt) > 0.4) c.api.drop(); }
  }
  if (st !== 'aim') { seen = true; settle = 0; } else if (seen) { settle += dt; if (settle > 0.9) turnEnd(); }
}
out.raf(tick);
rivalButton($('cnt'));
document.querySelectorAll('#cnt .btn').forEach((b) => { b.onclick = () => begin(+b.dataset.n); });
$('again').onclick = () => begin(humans); $('chg').onclick = () => { over = true; $('res').hidden = true; $('menu').hidden = false; attract(); };
if (+q.get('n')) begin(+q.get('n')); else attract();
let from = null; const moved = () => { const c = cw()?.api?.claw; if (!c) return false; from ||= [c.x, c.z]; return Math.hypot(c.x - from[0], c.z - from[1]) > 0.04; }, dropped = () => !!cw()?.state && cw().state !== 'aim';
helpLine([{ text: 'MOVE THE CLAW OVER A PRIZE', done: () => moved() || dropped() }, { text: 'TAP DROP', done: dropped }], () => $('menu').hidden && $('res').hidden && $('cin').hidden && cur < humans);
