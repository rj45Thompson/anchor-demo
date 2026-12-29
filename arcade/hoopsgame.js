// the hoops window (BURNDOWN 28c), same pattern as clawgame.js: a 2D overlay; the rules live in hoops.js. The hoop and the ball are the Tripo models,
// drawn from their renders (decor/basketball-hoop.png, decor/basketball.png). AIM slider, hold SHOOT to swing the power meter, let go to throw.
import {COST, BALLS, WIN_P, meter, idealAim, begin, shoot, best} from './hoops.js';
import {balance} from './coins.js';
const W = 360, H = 480, RIMX = 180, RIMY = 181, HOOP = {x: 30, y: 10, s: 300}, FLOORY = 410;
const MSG = {swish: 'SWISH! 3 points.', make: 'Good! 2 points.', 'rim-in': 'Rattled in off the rim! 2 points.', short: 'Short. Hold SHOOT longer.', long: 'Long. Let go sooner.', left: 'Off to the left. Aim right.', right: 'Off to the right. Aim left.'};
const img = (f, then) => { const im = new Image(); im.src = new URL('./decor/' + f, import.meta.url).href; im.onload = () => { im.ok = true; then(); }; return im; };
export function createHoops({sfx, onClose = () => {}, onFree = null}) {
  let box, cv, g, game = null, aim = 0, hold = null, raf = 0, busy = false, fly = null, last = null, hoopIm, ballIm;
  const css = '#hoopCard{position:fixed;inset:0;z-index:60;background:rgba(5,3,12,.9);display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;color:#f1e3b8}#hoopCard[hidden]{display:none}'
    + '#hoopCard .cc{display:flex;gap:20px;align-items:center;max-width:96vw;max-height:96vh}#hoopCard canvas{width:min(46vw,46vh,420px);aspect-ratio:3/4;background:#0d0a18;border:3px solid #6b5420;touch-action:none}'
    + '#hoopCard .pl{width:min(44vw,340px);border:3px solid #8a6a28;background:#1b1408;padding:12px 14px}#hoopCard h2{margin:0 0 6px;font-size:clamp(15px,2.4vw,22px);letter-spacing:.06em;color:#ff9a4a}#hoopCard p{margin:4px 0;font-size:clamp(11px,1.7vw,15px);line-height:1.3}'
    + '#hoopCard .row{display:flex;gap:8px}#hoopCard button{flex:1;min-height:54px;margin-top:8px;border:3px solid #ff9a4a;background:#2a1405;color:#ffd9b0;font:700 clamp(14px,2.4vw,19px) Georgia,serif;letter-spacing:.06em;cursor:pointer;touch-action:manipulation;user-select:none}#hoopCard button:disabled{opacity:.45}'
    + '#hoopCard button#hoopShoot{min-height:72px;background:#4a2208;touch-action:none}#hoopCard input[type=range]{width:100%;height:44px;margin:4px 0;accent-color:#ff9a4a}#hoopCard .ct{margin:6px 0;color:#ffe3c4}#hoopCard #hoopSay{min-height:2.6em;font-weight:700;color:#ffe3c4}'
    + '#hoopCard .mt{position:relative;height:26px;margin:6px 0;border:2px solid #8a6a28;background:#0d0a18}#hoopCard .mt i{position:absolute;top:0;bottom:0;background:rgba(80,220,100,.45)}#hoopCard .mt b{position:absolute;top:0;bottom:0;width:6px;margin-left:-3px;background:#ffd9b0}'
    + '@media (max-width:760px){#hoopCard .cc{flex-direction:column;gap:6px}#hoopCard canvas{width:min(30vh,56vw)}#hoopCard .pl{width:min(92vw,420px);padding:6px 10px}#hoopCard p.x{display:none}#hoopCard button{min-height:46px;margin-top:5px}#hoopCard button#hoopShoot{min-height:58px}#hoopCard input[type=range]{height:34px}}'
    + '@media (max-height:520px) and (orientation:landscape){#hoopCard .cc{flex-direction:row}#hoopCard canvas{width:min(46vh,30vw)}#hoopCard .pl{width:min(56vw,420px)}#hoopCard p.x{display:none}#hoopCard input[type=range]{height:30px}#hoopCard button{min-height:42px;margin-top:4px}#hoopCard button#hoopShoot{min-height:50px}#hoopCard .mt{height:20px;margin:3px 0}#hoopCard .ct{margin:3px 0}}';
  const $ = (q) => box.querySelector(q);
  function build() {
    const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); const redraw = () => { if (box && !box.hidden && !busy) draw(); }; hoopIm = img('basketball-hoop.png', redraw); ballIm = img('basketball.png', redraw);
    box = document.createElement('div'); box.id = 'hoopCard'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Hoops');
    box.innerHTML = '<div class="cc"><canvas width="' + W + '" height="' + H + '"></canvas><div class="pl"><h2>HOOPS: 5 BALLS</h2><p class="x">Slide AIM toward the hoop, then HOLD shoot: the power swings up and down. Let go inside the green band. Three in a row pays a token back, all five pays three.</p>'
      + '<div class="ct">TOKENS: <span id="hoopN">0</span> <small>(fake, ' + COST + ' a round)</small> &nbsp; BEST: <span id="hoopB">0</span></div>'
      + '<label for="hoopA">AIM: <span id="hoopAv">centre</span></label><input id="hoopA" type="range" min="-100" max="100" value="0"><div class="mt" aria-label="Power"><i></i><b></b></div><div id="hoopSay"></div>'
      + '<div class="row"><button id="hoopShoot" type="button" disabled>HOLD TO SHOOT</button></div><div class="row"><button id="hoopGo" type="button">START (' + COST + ')</button><button id="hoopOut" type="button">STEP AWAY</button></div>' + (onFree ? '<div class="row"><button id="hoopFree" type="button">PLAY THE FREE 3D HOOPS</button></div>' : '') + '</div></div>';
    document.body.appendChild(box); cv = box.querySelector('canvas'); g = cv.getContext('2d');
    $('#hoopGo').onclick = start; $('#hoopOut').onclick = close; if (onFree) $('#hoopFree').onclick = () => { close(); onFree(); };
    $('#hoopA').oninput = (e) => { aim = e.target.value / 100; $('#hoopAv').textContent = Math.abs(aim) < 0.05 ? 'centre' : aim < 0 ? 'left ' + Math.round(-aim * 100) : 'right ' + Math.round(aim * 100); if (!busy) draw(); };
    const sb = $('#hoopShoot'); sb.addEventListener('pointerdown', (e) => { e.preventDefault(); try { sb.setPointerCapture(e.pointerId); } catch (x) {} press(); }); sb.addEventListener('pointerup', release); sb.addEventListener('pointercancel', release);
    box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
    addEventListener('keydown', (e) => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.code === 'Escape') close(); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') nudge(-8); else if (e.code === 'ArrowRight' || e.code === 'KeyD') nudge(8); else if (SHOOT.includes(e.code)) { e.preventDefault(); if (!e.repeat) hold_(); } }, true);
    addEventListener('keyup', (e) => { if (!box.hidden && SHOOT.includes(e.code)) release(); }, true);
  }
  // the keys that start a round and shoot (E and Enter open the machine, so they must also let the ball go), and what the gamepad's A does: the same, down and up
  const SHOOT = ['Space', 'Enter', 'KeyE'], hold_ = () => { if (!game || game.over) start(); else press(); };
  const nudge = (d) => { const a = $('#hoopA'); a.value = Math.max(-100, Math.min(100, +a.value + d)); a.oninput({target: a}); };
  function say(t) { $('#hoopSay').textContent = t; }
  function ballAt(sp) { return {x: RIMX + sp.x * 150, y: FLOORY, r: 36 - 20 * (sp.power - 0.4)}; }
  function draw() {
    g.clearRect(0, 0, W, H); g.fillStyle = '#0d0a18'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a2036'; g.fillRect(10, 10, W - 20, H - 20);
    g.fillStyle = '#7a4a22'; g.fillRect(10, FLOORY - 18, W - 20, H - FLOORY + 8); g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 6; i++) g.fillRect(10, FLOORY - 4 + i * 14, W - 20, 2);
    if (hoopIm && hoopIm.ok) g.drawImage(hoopIm, HOOP.x, HOOP.y, HOOP.s, HOOP.s);
    const sp = game && !game.over ? game.spots[game.i] : null;
    if (sp && !fly) { const b = ballAt(sp); if (ballIm.ok) g.drawImage(ballIm, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); g.fillStyle = '#ffd9b0'; g.font = '700 12px Georgia'; g.textAlign = 'center'; g.fillText('BALL ' + (game.i + 1) + ' OF ' + BALLS, W / 2, H - 22); }
    if (fly && ballIm.ok) { g.drawImage(ballIm, fly.x - fly.r, fly.y - fly.r, fly.r * 2, fly.r * 2); }
    g.fillStyle = '#ffd9b0'; g.font = '700 20px Georgia'; g.textAlign = 'left'; g.fillText('SCORE ' + (game ? game.score : 0), 22, 36); g.textAlign = 'right'; g.fillText('STREAK ' + (game ? game.streak : 0), W - 22, 36);
    if (game) { for (let i = 0; i < BALLS; i++) { g.fillStyle = i < game.log.length ? (game.log[i] === 'short' || game.log[i] === 'long' || game.log[i] === 'left' || game.log[i] === 'right' ? '#c0392b' : '#4cd964') : '#55607a'; g.beginPath(); g.arc(W / 2 - 40 + i * 20, 30, 7, 0, 7); g.fill(); } }
    if (game && game.over) { g.fillStyle = 'rgba(0,0,0,.68)'; g.fillRect(30, 230, W - 60, 110); g.fillStyle = '#fff3c4'; g.textAlign = 'center'; g.font = '700 24px Georgia'; g.fillText(game.score + ' POINTS' + (game.newBest ? '  NEW BEST' : ''), W / 2, 270); g.font = '700 16px Georgia'; g.fillText(game.paid ? '+' + game.paid + ' tokens back (fake)' : 'no tokens back', W / 2, 298); g.fillText('best ' + best(), W / 2, 322); }
  }
  function setMeter(v, band) { const m = $('.mt'); if (band) { const i = m.querySelector('i'); i.style.left = Math.max(0, (band - WIN_P) * 100) + '%'; i.style.width = Math.min(100, 2 * WIN_P * 100) + '%'; } m.querySelector('b').style.left = (v * 100) + '%'; }
  function start() {
    if (busy || hold) return; const r = begin();
    if (!r.ok) { say('No tokens. Feed the change machine on the back wall, it pays 3 fake ones.'); sfx.play('ui_back'); return; }
    game = r.game; fly = null; $('#hoopN').textContent = String(balance()); $('#hoopGo').disabled = true; $('#hoopShoot').disabled = false; sfx.play('ui_confirm'); next(); draw();
  }
  function next() { const sp = game.spots[game.i]; $('#hoopA').value = 0; aim = 0; $('#hoopAv').textContent = 'centre'; setMeter(0, sp.power); say('Ball ' + (game.i + 1) + ' of ' + BALLS + '. Aim at the hoop, then hold SHOOT.'); }
  function press() { if (!game || game.over || busy || hold) return; hold = performance.now(); sfx.play('reel_tick'); const tick = () => { if (!hold) return; setMeter(meter((performance.now() - hold) / 1000)); raf = requestAnimationFrame(tick); }; tick(); }
  function release() {
    if (!hold || !game) return; const power = meter((performance.now() - hold) / 1000); hold = null; cancelAnimationFrame(raf); setMeter(power);
    const sp = game.spots[game.i], r = shoot(game, aim, power); busy = true; $('#hoopShoot').disabled = true; sfx.play('reel_stop');
    const b = ballAt(sp), inn = r.result === 'swish' || r.result === 'make' || r.result === 'rim-in';
    const tx = RIMX + Math.max(-3, Math.min(3, r.ex)) * 26 + (inn ? 0 : Math.sign(r.ex || 1) * 6), ty = RIMY + (inn ? 0 : Math.max(-3, Math.min(3, r.ep)) * 24), t0 = performance.now(), T = 0.95;
    const tk = (now) => {
      const t = Math.min(1, (now - t0) / 1000 / T), x = b.x + (tx - b.x) * t, lin = b.y + (ty - b.y) * t, y = lin - Math.sin(Math.PI * t) * 150, rr = b.r * (1 - 0.55 * t);
      fly = {x, y: t < 1 ? y : ty, r: rr}; draw();
      if (t < 1) { raf = requestAnimationFrame(tk); return; }
      const t2 = performance.now(), fall = (n) => { const u = Math.min(1, (n - t2) / 1000 / 0.35); fly = {x: tx, y: ty + (inn ? 46 * u : 60 * u), r: rr * (1 - 0.15 * u)}; draw(); if (u < 1) raf = requestAnimationFrame(fall); else done(r, inn); };
      sfx.play(inn ? 'coin' : 'ui_back'); raf = requestAnimationFrame(fall);
    };
    raf = requestAnimationFrame(tk);
  }
  function done(r, inn) {
    fly = null; busy = false; const gm = r.game; $('#hoopN').textContent = String(balance()); $('#hoopB').textContent = String(best());
    if (gm.over) { $('#hoopGo').disabled = false; $('#hoopGo').textContent = 'AGAIN (' + COST + ')'; $('#hoopShoot').disabled = true; say(MSG[r.result] + (gm.paid ? ' Streak of ' + gm.maxStreak + ': ' + gm.paid + ' fake tokens back.' : ' No streak this time.')); game = gm; if (gm.paid) sfx.play('coin'); }
    else { $('#hoopShoot').disabled = false; next(); say(MSG[r.result] + ' Ball ' + (gm.i + 1) + ' of ' + BALLS + '.'); }
    draw();
  }
  function open() { if (!box) build(); box.hidden = false; game = null; busy = false; hold = null; fly = null; $('#hoopN').textContent = String(balance()); $('#hoopB').textContent = String(best()); $('#hoopGo').disabled = false; $('#hoopGo').textContent = 'START (' + COST + ')'; $('#hoopShoot').disabled = true; setMeter(0, 0.6); say(balance() < COST ? 'No tokens. Feed the change machine on the back wall, it pays 3 fake ones.' : 'Press START: 5 balls for 1 fake token.'); draw(); }
  function close() { if (!box || box.hidden) return; cancelAnimationFrame(raf); busy = false; hold = null; box.hidden = true; onClose(); }
  return {open, close, hold: hold_, release, say, get running() { return !!game && !game.over; }, get isOpen() { return !!box && !box.hidden; }};
}
