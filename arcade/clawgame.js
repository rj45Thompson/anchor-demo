// the claw tension window (BURNDOWN 28e), same pattern as coins.js: a 2D overlay; the rules live in claw.js, the prizes in clawprizes.js.
// A prize with a model gets its picture from decor/<same name>.png|webp when there is one (else the plain token); null = plain coloured token with its name.
import {PRIZES} from './clawprizes.js';
import {COST, SLOTS, slotX, slotAt, attempt} from './claw.js';
import {balance} from './coins.js';
const W = 360, H = 480, TOP = 170, FLOOR = 410, STEP = 1 / SLOTS;
const MSG = {slip: 'It SLIPPED out. Too loose.', fail: 'The claw would not close on it. Too tight.', miss: 'You grabbed air.', win: 'GOT IT!'};
const pics = new Map();
function pic(p) { if (!p.model) return null; if (!pics.has(p.id)) { const base = new URL('./decor/' + p.model.replace(/\.glb$/, ''), import.meta.url).href, im = new Image(); im.onload = () => pics.set(p.id, im); im.src = base + '.png'; pics.set(p.id, null); } return pics.get(p.id); }
export function createClaw({sfx, onClose = () => {}, onFree = null}) {
  let box, cv, g, x = 0.5, ten = 0.5, raf = 0, busy = false, shown = null, res = null, st = {y: 0, closed: 0, held: null};
  const css = '#clawCard{position:fixed;inset:0;z-index:60;background:rgba(5,3,12,.9);display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;color:#f1e3b8}#clawCard[hidden]{display:none}'
    + '#clawCard .cc{display:flex;gap:20px;align-items:center;max-width:96vw;max-height:96vh}#clawCard canvas{width:min(46vw,46vh,420px);aspect-ratio:3/4;background:#0d0a18;border:3px solid #6b5420}'
    + '#clawCard .pl{width:min(44vw,340px);border:3px solid #8a6a28;background:#1b1408;padding:12px 14px}#clawCard h2{margin:0 0 6px;font-size:clamp(15px,2.4vw,22px);letter-spacing:.06em;color:#e8c766}#clawCard p{margin:4px 0;font-size:clamp(11px,1.7vw,15px);line-height:1.3}'
    + '#clawCard .row{display:flex;gap:8px}#clawCard button{flex:1;min-height:54px;margin-top:8px;border:3px solid #e8c766;background:#2a1d05;color:#ffe9a8;font:700 clamp(14px,2.4vw,19px) Georgia,serif;letter-spacing:.06em;cursor:pointer;touch-action:manipulation}#clawCard button:disabled{opacity:.45}'
    + '#clawCard input[type=range]{width:100%;height:44px;margin:4px 0;accent-color:#e8c766}#clawCard .ct{margin:6px 0;color:#fff3c4}#clawCard #clawSay{min-height:2.6em;font-weight:700;color:#fff3c4}'
    + '@media (max-width:760px){#clawCard .cc{flex-direction:column;gap:6px}#clawCard canvas{width:min(32vh,58vw)}#clawCard .pl{width:min(92vw,420px);padding:6px 10px}#clawCard p.x{display:none}}'
    + '@media (max-height:520px) and (orientation:landscape){#clawCard .cc{flex-direction:row}#clawCard canvas{width:min(46vh,30vw)}#clawCard .pl{width:min(56vw,420px)}#clawCard p.x{display:none}#clawCard input[type=range]{height:34px}#clawCard button{min-height:46px;margin-top:5px}}';
  const $ = (q) => box.querySelector(q);
  function build() {
    const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    box = document.createElement('div'); box.id = 'clawCard'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Claw machine');
    box.innerHTML = '<div class="cc"><canvas width="' + W + '" height="' + H + '"></canvas><div class="pl"><h2>CLAW: GRIP IT RIGHT</h2><p class="x">Move the claw over a prize, set the GRIP, then DROP. Too loose and it slips, too tight and the claw will not close. Heavier prizes need a tighter grip.</p>'
      + '<div class="ct">TOKENS: <span id="clawN">0</span> <small>(fake, ' + COST + ' a try)</small></div><div class="row"><button id="clawL" type="button" aria-label="Move left">&#9664; LEFT</button><button id="clawR" type="button" aria-label="Move right">RIGHT &#9654;</button></div>'
      + '<label for="clawT">GRIP: <span id="clawTv">50</span></label><input id="clawT" type="range" min="0" max="100" value="50"><div id="clawSay"></div><div class="row"><button id="clawGo" type="button">DROP (' + COST + ')</button><button id="clawOut" type="button">STEP AWAY</button></div>' + (onFree ? '<div class="row"><button id="clawFree" type="button">PLAY THE FREE 3D CLAW</button></div>' : '') + '</div></div>';
    document.body.appendChild(box); cv = box.querySelector('canvas'); g = cv.getContext('2d');
    $('#clawL').onclick = () => nudge(-1); $('#clawR').onclick = () => nudge(1); $('#clawGo').onclick = drop; $('#clawOut').onclick = close;
    if (onFree) $('#clawFree').onclick = () => { close(); onFree(); };
    $('#clawT').oninput = (e) => { ten = e.target.value / 100; $('#clawTv').textContent = e.target.value; draw(); };
    box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
    addEventListener('keydown', (e) => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.code === 'Escape') close(); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') nudge(-1); else if (e.code === 'ArrowRight' || e.code === 'KeyD') nudge(1); else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { const v = Math.max(0, Math.min(100, +$('#clawT').value + (e.code === 'ArrowUp' ? 5 : -5))); $('#clawT').value = v; $('#clawT').oninput({target: $('#clawT')}); } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') drop(); }, true);
  }
  const nudge = (d) => { if (busy) return; x = Math.max(slotX(0), Math.min(slotX(SLOTS - 1), x + d * STEP)); sfx.play('ui_click'); draw(); };
  function token(p, cx, cy, r) {
    const im = pic(p); if (im) { g.drawImage(im, cx - r * 1.15, cy - r * 1.3, r * 2.3, r * 2.3); return; }
    g.fillStyle = p.color; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = p.shiny ? '#ffe680' : 'rgba(0,0,0,.45)'; g.stroke();
    g.fillStyle = p.shiny ? '#c89a10' : 'rgba(0,0,0,.55)'; g.font = '700 ' + Math.round(r * 0.55) + 'px Georgia'; g.textAlign = 'center'; g.fillText(p.shiny ? '*' : p.name[0], cx, cy + r * 0.2);
  }
  function draw() {
    g.clearRect(0, 0, W, H); g.fillStyle = '#0d0a18'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#34415a'; g.fillRect(10, 10, W - 20, H - 20); g.fillStyle = '#ff5ad0'; g.fillRect(20, 24, W - 40, 70); g.fillStyle = '#2a0a22'; g.fillRect(26, 30, W - 52, 58); g.fillStyle = '#ffe9a8'; g.font = '700 34px Georgia'; g.textAlign = 'center'; g.fillText('CLAW', W / 2, 72); g.fillStyle = '#10182a'; g.fillRect(20, TOP - 34, W - 40, FLOOR - TOP + 44);
    const sw = (W - 40) / SLOTS, hl = slotAt(x);
    PRIZES.forEach((p, i) => { const cx = 20 + sw * (i + 0.5); if (!(st.held && st.held.id === p.id && st.closed > 0.9 && st.y < 0.2 && res && res.result === 'win')) token(p, cx, FLOOR - 30, Math.min(21, sw * 0.5)); g.fillStyle = i === hl ? '#ffe9a8' : '#8a93a8'; g.font = '700 ' + (i === hl ? 10 : 9) + 'px Georgia'; g.textAlign = 'center'; g.fillText(p.name, cx, FLOOR + 8); });
    // the claw on its cable: y 0 = parked at the top, 1 = at the prizes
    const cx = 20 + (W - 40) * x, cy = TOP + st.y * (FLOOR - 44 - TOP), open = 11 * (1 - st.closed * 0.8);
    g.strokeStyle = '#aab'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, TOP - 34); g.lineTo(cx, cy); g.stroke(); g.fillStyle = '#e8c766'; g.fillRect(cx - 12, cy - 6, 24, 12);
    g.strokeStyle = '#e8c766'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 8, cy + 4); g.lineTo(cx - open, cy + 22); g.moveTo(cx + 8, cy + 4); g.lineTo(cx + open, cy + 22); g.stroke();
    if (st.held && st.closed > 0.9 && st.y > 0.02) token(st.held, cx, cy + 30, 17);
    if (res && res.result === 'win') { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(40, 230, W - 80, 90); g.fillStyle = res.secret ? '#ffe680' : '#fff3c4'; g.font = '700 22px Georgia'; g.textAlign = 'center'; g.fillText(res.secret ? 'UNLOCKED!' : 'YOU WON', W / 2, 264); g.font = '700 16px Georgia'; g.fillText(res.prize.name, W / 2, 292); }
    const p = hl >= 0 ? PRIZES[hl] : null; g.fillStyle = '#c9b48a'; g.font = '700 12px Georgia'; g.textAlign = 'left'; g.fillText(p ? p.name + '  (weight ' + p.weight + ')' : '', 26, 122);
  }
  function say(t) { $('#clawSay').textContent = t; }
  const ease = (a) => a * a * (3 - 2 * a);
  function drop() {
    if (busy || box.hidden) return;
    const r = attempt(x, ten);
    if (!r.ok) { say('No tokens. Feed the change machine on the back wall, it pays 3 fake ones.'); sfx.play('ui_back'); return; }
    res = null; busy = true; shown = r; $('#clawGo').disabled = true; $('#clawN').textContent = String(balance()); say('');
    st = {y: 0, closed: 0, held: r.prize}; sfx.play('reel_tick'); const t0 = performance.now(), T = [0.7, 0.45, 0.7];
    let played = false;
    const tick = (now) => {
      const t = (now - t0) / 1000;
      if (t < T[0]) st.y = ease(t / T[0]);
      else if (t < T[0] + T[1]) { st.y = 1; st.closed = ease((t - T[0]) / T[1]); if (!played) { played = true; sfx.play('reel_stop'); } }
      else if (t < T[0] + T[1] + T[2]) { st.closed = 1; const u = ease((t - T[0] - T[1]) / T[2]); st.y = 1 - u; if (r.result !== 'win' && r.result !== 'miss' && u > 0.5) { st.held = null; if (played === true) { played = 2; sfx.play('ui_back'); } } if (r.result === 'miss') st.held = null; }
      else { st = {y: 0, closed: 0, held: r.prize}; res = r; busy = false; $('#clawGo').disabled = false; say(MSG[r.result] + (r.unlocked ? ' UNLOCKED: a star now sits by your name, kept on this device.' : r.result === 'win' ? ' ' + r.prize.name + ' is yours (a fake one).' : '')); if (r.result === 'win') sfx.play(r.unlocked ? 'reel_stop' : 'coin'); if (r.unlocked) dispatchEvent(new Event('arcade-unlock')); draw(); return; }
      draw(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function open() { if (!box) build(); box.hidden = false; res = null; busy = false; st = {y: 0, closed: 0, held: null}; $('#clawN').textContent = String(balance()); $('#clawGo').disabled = false; say(balance() < COST ? 'No tokens. Feed the change machine on the back wall, it pays 3 fake ones.' : ''); draw(); }
  function close() { if (!box || box.hidden) return; cancelAnimationFrame(raf); busy = false; box.hidden = true; onClose(); }
  return {open, close, get isOpen() { return !!box && !box.hidden; }};
}
