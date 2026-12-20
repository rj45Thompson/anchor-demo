// the satire token machine (RJ 12-19, BURNDOWN row 28d): "feeds bills, pushes them back out, gag animation + sound + plaque". Fake tokens only,
// kept on this device, no money anywhere. The bill goes in, the machine thinks, spits it out twice, lights NO REAL MONEY HERE, then pays a few tokens.
// The claw machine will spend the same tokens later (key below). Sounds are the bank's recordings (void-titan/sfx.js): coin, reel_tick, ui_back.
export const KEY = 'anchor-arcade-tokens-v1', PAY = 3, COOLDOWN = 20000, LEN = 5.2;
export const PLAQUE = ['TOKEN CHANGE MACHINE', 'Accepts bills. Returns bills. Keeps opinions.', 'Processing fee: 2.9% + 30 cents + all of your hope.', 'Settlement within 3 to 5 business years.', 'NOT A BANK. NOT YOUR BANK. NOT REAL MONEY.'];
const mem = {};
const get = () => { let v = mem[KEY]; try { const l = globalThis.localStorage.getItem(KEY); if (l !== null && l !== undefined) v = l; } catch (e) {} const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };
const set = (n) => { mem[KEY] = String(n); try { globalThis.localStorage.setItem(KEY, String(n)); } catch (e) {} };
export const balance = () => get();
export function earn(n) { const v = get() + n; set(v); return v; }
export function spend(n) { const b = get(); if (n > b) return false; set(b - n); return true; }
// the gag as a function of time t (seconds): where the bill is (0 = outside, 1 = fully in the slot), the shake, the sign, how many tokens have dropped
export function frame(t) {
  const ease = (x) => x * x * (3 - 2 * x), clamp = (x) => Math.max(0, Math.min(1, x));
  let bill = 0, shake = 0, sign = 0, tokens = 0, ev = '';
  if (t < 0.9) { bill = ease(clamp(t / 0.9)); ev = 'in'; }
  else if (t < 1.9) { bill = 1; shake = Math.sin(t * 60) * (0.4 + 0.6 * (t - 0.9)); ev = 'think'; }
  else if (t < 2.5) { bill = 1 - ease((t - 1.9) / 0.6); ev = 'out'; }
  else if (t < 3.1) { bill = ease((t - 2.5) / 0.6); ev = 'in2'; }
  else if (t < 3.6) { bill = 1; shake = Math.sin(t * 70); ev = 'think2'; }
  else if (t < 4.2) { bill = 1 - ease((t - 3.6) / 0.6); ev = 'out2'; }
  else ev = 'pay';
  if (t >= 1.9) sign = (t < 4.2 ? Math.floor(t * 6) % 2 : 1) ? 1 : 0.35;
  if (t >= 4.2) tokens = Math.min(PAY, 1 + Math.floor((t - 4.2) / 0.3));
  return {bill, shake, sign, tokens, ev, done: t >= LEN};
}
// the overlay: a flat 2D machine drawn from plain shapes, the plaque, the counter, one big button. Returns {open, close}.
export function createCoins({sfx, onClose = () => {}}) {
  let box, cv, g, t0 = 0, raf = 0, paid = 0, last = {}, running = false, lastPay = -1e9;
  const css = '#coinCard{position:fixed;inset:0;z-index:60;background:rgba(5,3,12,.9);display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;color:#f1e3b8}#coinCard[hidden]{display:none}'
    + '#coinCard .cc{display:flex;gap:22px;align-items:center;max-width:96vw;max-height:96vh}#coinCard canvas{width:min(46vw,46vh,420px);aspect-ratio:3/4;background:#0d0a18;border:3px solid #6b5420}'
    + '#coinCard .pl{width:min(40vw,330px);border:3px solid #8a6a28;background:#1b1408;padding:14px 16px}#coinCard h2{margin:0 0 8px;font-size:clamp(15px,2.4vw,22px);letter-spacing:.06em;color:#e8c766}#coinCard p{margin:5px 0;font-size:clamp(11px,1.7vw,15px);line-height:1.3}'
    + '#coinCard .ct{margin:10px 0;font-size:clamp(14px,2.2vw,20px);color:#fff3c4}#coinCard button{display:block;width:100%;min-height:54px;margin-top:8px;border:3px solid #e8c766;background:#2a1d05;color:#ffe9a8;font:700 clamp(14px,2.4vw,19px) Georgia,serif;letter-spacing:.08em;cursor:pointer}#coinCard button:disabled{opacity:.45}'
    + '@media (max-width:760px){#coinCard .cc{flex-direction:column;gap:8px}#coinCard canvas{width:min(34vh,60vw)}#coinCard .pl{width:min(90vw,420px);padding:8px 12px}#coinCard p.x{display:none}}'
    + '@media (max-height:520px) and (orientation:landscape){#coinCard .cc{flex-direction:row}#coinCard canvas{width:min(44vh,34vw)}#coinCard .pl{width:min(52vw,420px)}}';
  function build() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    box = document.createElement('div'); box.id = 'coinCard'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Token change machine');
    box.innerHTML = '<div class="cc"><canvas width="360" height="480"></canvas><div class="pl"><h2>' + PLAQUE[0] + '</h2><p>' + PLAQUE[1] + '</p><p class="x">' + PLAQUE[2] + '</p><p class="x">' + PLAQUE[3] + '</p><p><b>' + PLAQUE[4] + '</b></p><div class="ct">TOKENS: <span id="coinN">0</span> <small>(fake, kept on this device)</small></div><div id="coinSay"></div><button id="coinAgain" type="button">FEED IT A BILL</button><button id="coinOut" type="button">STEP AWAY</button></div></div>';
    document.body.appendChild(box); cv = box.querySelector('canvas'); g = cv.getContext('2d');
    box.querySelector('#coinOut').onclick = close; box.querySelector('#coinAgain').onclick = start;
    box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
    addEventListener('keydown', (e) => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.code === 'Escape') close(); else if ((e.code === 'KeyE' || e.code === 'Enter') && !running) start(); }, true);
  }
  const feeder = new Image(); feeder.onload = () => { if (box && !box.hidden && !running) draw(last.ev ? last : frame(0)); }; feeder.src = new URL('./decor/bill-feeder.png', import.meta.url).href;
  function draw(f) {
    const W = 360, H = 480; g.clearRect(0, 0, W, H); g.fillStyle = '#0d0a18'; g.fillRect(0, 0, W, H);
    const sx = f.shake * 5; g.save(); g.translate(sx, 0);
    if (feeder.complete && feeder.naturalWidth) g.drawImage(feeder, 62, 4, 236, 314);   // the Tripo bill feeder (decor/bill-feeder.png, rendered from bill-feeder.glb)
    else { g.fillStyle = '#34415a'; g.fillRect(62, 4, 236, 314); }
    const tk = running ? balance() + f.tokens - paid : balance();   // the display shows the bill status and the token count
    g.fillStyle = '#0a0d14'; g.fillRect(40, 324, 280, 46); g.strokeStyle = '#2f6b4a'; g.lineWidth = 2; g.strokeRect(40, 324, 280, 46); g.fillStyle = '#7dffb0'; g.textAlign = 'center';
    g.font = '700 14px monospace'; g.fillText(f.ev === 'pay' ? 'THANK YOU' : f.ev.startsWith('think') ? 'THINKING...' : f.ev.startsWith('out') ? 'NOPE' : 'INSERT BILL', 180, 342);
    g.font = '700 20px monospace'; g.fillText('TOKENS ' + tk, 180, 363);
    g.fillStyle = '#140606'; g.fillRect(24, 376, 312, 50); g.strokeStyle = f.sign ? 'rgba(255,80,70,' + (0.4 + 0.6 * f.sign) + ')' : '#5a2a26'; g.lineWidth = 4; g.strokeRect(24, 376, 312, 50);
    g.fillStyle = f.sign > 0.5 ? '#fff4d6' : '#c9b48a'; g.font = '700 22px Georgia'; g.fillText('NO REAL MONEY HERE', 180, 409);
    g.fillStyle = '#0a0d14'; g.fillRect(70, 432, 220, 40); g.strokeStyle = '#c9a23a'; g.lineWidth = 3; g.strokeRect(70, 432, 220, 40); g.fillStyle = '#c9b48a'; g.font = '700 10px Georgia'; g.textAlign = 'left'; g.fillText('TOKEN TRAY', 76, 444); g.textAlign = 'center';   // the tray: tokens land here
    for (let i = 0; i < f.tokens; i++) { const y = 458 - i * 3; g.fillStyle = '#f2c94c'; g.beginPath(); g.ellipse(120 + i * 60, y, 20, 9, 0, 0, 7); g.fill(); g.strokeStyle = '#7a5c0a'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#7a5c0a'; g.font = '700 11px Georgia'; g.fillText('T', 120 + i * 60, y + 4); }
    g.restore();
    // the bill: a flat green card; 0 = hanging out in front of the mouth, 1 = swallowed
    const bw = 76, bh = 34, x = 180 - bw / 2 + sx, y = 66 + f.bill * 34;
    g.save(); g.beginPath(); g.rect(0, 0, W, 102); g.clip();
    g.translate(x + bw / 2, y + bh / 2); g.rotate(-0.08 * (1 - f.bill)); g.fillStyle = '#7fb27a'; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.strokeStyle = '#2e5a33'; g.lineWidth = 3; g.strokeRect(-bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8);
    g.fillStyle = '#1f4724'; g.font = '700 15px Georgia'; g.fillText('1 FAKE', 0, 2); g.font = '700 6px Georgia'; g.fillText('NOT LEGAL TENDER', 0, 12); g.restore();
  }
  function loop(now) {
    const t = (now - t0) / 1000, f = frame(t); draw(f);
    if (f.ev !== last.ev) { const e = f.ev; if (e === 'in' || e === 'in2') sfx.play('coin_flip'); else if (e === 'think' || e === 'think2') sfx.play('reel_tick'); else if (e === 'out' || e === 'out2') sfx.play('ui_back'); }
    if (f.tokens > (last.tokens || 0)) { sfx.play('coin'); box.querySelector('#coinN').textContent = String(balance() + f.tokens - paid); }
    if (f.sign && !last.sign) sfx.play('reel_stop');
    last = f;
    if (f.done) { running = false; earn(PAY - paid); paid = PAY; box.querySelector('#coinN').textContent = String(balance()); box.querySelector('#coinSay').textContent = 'The machine kept the paperwork.'; box.querySelector('#coinAgain').disabled = false; box.querySelector('#coinAgain').textContent = 'FEED IT ANOTHER'; return; }
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (running) return; const now = performance.now(), wait = COOLDOWN - (now - lastPay);
    if (wait > 0) { box.querySelector('#coinSay').textContent = 'The machine is on its break. Go play a game, then come back (' + Math.ceil(wait / 1000) + ' s).'; return; }
    lastPay = now; running = true; paid = 0; last = {}; t0 = now; box.querySelector('#coinSay').textContent = ''; box.querySelector('#coinAgain').disabled = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function open() { if (!box) build(); box.hidden = false; box.querySelector('#coinN').textContent = String(balance()); draw(frame(0)); start(); }
  function close() { if (!box || box.hidden) return; cancelAnimationFrame(raf); if (running) { running = false; earn(PAY - paid); paid = PAY; } box.hidden = true; onClose(); }
  return {open, close, get isOpen() { return !!box && !box.hidden; }};
}
