// createGame: boot, menu, seats, count-in, loop, pause, results, rematch, hidden tab, test hooks. The game supplies rules (init/step/score/over/ai) and a view (draw).
//   createGame({ id, title, players:{min,max,def}, rules, view:{draw(g,state,ctx)}, controls:{read(seat,io)->input}, audio:{on(ev)}, help:'one line', short:{...}, art })
// io = { keys:Set of KeyboardEvent.code, pointer:{x,y,down,pressed}, pads:[per-seat object from phone pads, set by kit/pads later] }
import { newMatch, stepMatch, scoresOf, winnersOf } from './match.js';
import { startLoop } from './loop.js';
import { readQuery } from './short.js';
import { installStyle, mountRoot, showPanel, hidePanel, btn } from './ui.js';
import { makeCountIn } from './countin.js';
import { helpLine } from './help.js';
import { makeLadder } from './ladder.js';
import { drawBlob } from './blob.js';
import { fromHash, share, outcome, fmt } from '../gameui/challenge.js';

export function createGame(spec) {
  const { id, rules, view, controls, audio } = spec, P = { min: 1, max: 4, def: 2, ...(rules.players || spec.players) };
  const Q = readQuery(), key = 'kit-' + id + '-cfg';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } })();
  const cfg = { humans: Math.max(1, Math.min(P.max, saved.humans ?? 1)), cpu: Math.max(0, Math.min(3, saved.cpu ?? (P.min > 1 ? 1 : 0))), level: saved.level ?? 0 };
  if (Q.players) cfg.humans = Math.min(P.max, Q.players); if (Q.cpu >= 0) cfg.cpu = Q.cpu;
  const minCpu = () => (cfg.humans < P.min ? P.min - cfg.humans : 0), fixCpu = () => { cfg.cpu = Math.max(minCpu(), Math.min(Math.min(3, P.max - cfg.humans), cfg.cpu)); };
  fixCpu();
  const seatsOf = () => { fixCpu(); const n = Math.min(P.max, cfg.humans + cfg.cpu); return Array.from({ length: n }, (_, i) => (i < cfg.humans ? 'human' : 'cpu')); };
  const ladder = spec.ladder ? makeLadder({ id, rungs: spec.ladder.rungs }) : null, laddered = () => ladder && cfg.humans === 1; if (ladder && Q.rung) { ladder.S.r = Math.max(ladder.S.r, Math.min(ladder.rungs.length, Q.rung) - 1); ladder.cur = Math.min(ladder.rungs.length, Q.rung) - 1; }
  installStyle(spec.art); const root = mountRoot();
  const cv = document.createElement('canvas'); cv.id = 'kit-canvas'; document.body.prepend(cv); let ov = null; if (view.mount) { ov = document.createElement('canvas'); ov.id = 'kit-overlay'; ov.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:12'; document.body.appendChild(ov); } const g = view.mount ? null : cv.getContext('2d'), go = ov ? ov.getContext('2d') : null;   // a view with mount() draws in 3D on this canvas itself (WebGL); the game then has no 2D context
  const io = { touches: new Map(), keys: new Set(), pointer: { x: 0, y: 0, down: false, pressed: false }, pads: [] }, ctx = { w: 0, h: 0, t: 0, dpr: 1, phase: 'menu', seat: 0 };
  const ch = fromHash(location.hash); let pending = ch.ok && ch.g === id ? ch : null, hold = 0, slowAcc = 0, pending0c = null;
  let phase = 'menu', m = null, seed = Q.seed || 1, help = null, anyInput = false, count = makeCountIn(Q.short);
  const size = () => { ctx.dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * ctx.dpr; cv.height = innerHeight * ctx.dpr; ctx.w = innerWidth; ctx.h = innerHeight; if (!g) { ov.width = innerWidth * ctx.dpr; ov.height = innerHeight * ctx.dpr; go.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0); view.resize?.(ctx); controls?.fit?.(ctx); return; } g.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0); view.resize?.(ctx); controls?.fit?.(ctx); };
  addEventListener('resize', size); size(); view.mount?.(cv, ctx);
  addEventListener('keydown', (e) => { io.keys.add(e.code); anyInput = true; if ((e.code === 'Escape' || e.code === 'KeyP') && (phase === 'play' || phase === 'paused')) setPhase(phase === 'play' ? 'paused' : 'play'); });
  addEventListener('keyup', (e) => io.keys.delete(e.code));
  cv.addEventListener('pointerdown', (e) => { io.pointer.down = io.pointer.pressed = true; anyInput = true; mv(e); const r = cv.getBoundingClientRect(); io.touches.set(e.pointerId, { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, sx: e.clientX - r.left, sy: e.clientY - r.top }); }); cv.addEventListener('pointermove', (e) => { mv(e); const t = io.touches.get(e.pointerId); if (t) { const r = cv.getBoundingClientRect(); t.x = e.clientX - r.left; t.y = e.clientY - r.top; } });
  addEventListener('pointerup', (e) => { io.touches.delete(e.pointerId); if (!io.touches.size) io.pointer.down = false; }); addEventListener('pointercancel', (e) => { io.touches.delete(e.pointerId); if (!io.touches.size) { if (io.pointer.down) io.pointer.cancelled = true; io.pointer.down = false; } });
  // an app switch, a call or a lock screen can swallow the finger-up or the key-up: nothing may stay held (core/input lost-finger rules)
  const letGo = () => { if (io.pointer.down) io.pointer.cancelled = true; io.pointer.down = false; io.touches.clear(); io.keys.clear(); }; addEventListener('blur', letGo); addEventListener('pagehide', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  function mv(e) { const r = cv.getBoundingClientRect(); io.pointer.x = e.clientX - r.left; io.pointer.y = e.clientY - r.top; }
  const humanInputs = () => { const out = []; for (let i = 0; i < m.seats.length; i++) if (m.seats[i] === 'human') out[i] = window.__kit?.drive ? window.__kit.drive(m.state, i) : controls?.read ? controls.read(i, io, m.state) : null; io.pointer.pressed = false; io.pointer.cancelled = false; return out; };
  function save() { try { localStorage.setItem(key, JSON.stringify(cfg)); } catch {} }
  const menuBest = () => { try { return +localStorage.getItem('kit-' + id + '-best') || 0; } catch { return 0; } };
  function menu() {
    phase = 'menu'; ctx.phase = phase; loop.setPaused(false);
    const hu = btn('', () => { cfg.humans = (cfg.humans % P.max) + 1; if (cfg.humans > 1) cfg.cpu = 0; fixCpu(); menu(); }), cp = btn('', () => { const lo = minCpu(), hi = Math.min(3, P.max - cfg.humans); cfg.cpu = cfg.cpu >= hi ? lo : cfg.cpu + 1; menu(); });
    const lv = btn('', () => { cfg.level = (cfg.level + 1) % 3; menu(); }); lv.textContent = 'LEVEL: ' + ['EASY', 'NORMAL', 'HARD'][cfg.level]; hu.textContent = 'PLAYERS: ' + cfg.humans; cp.textContent = cfg.cpu ? (cfg.humans === 1 ? 'RIVALS: ' : 'CPU RIVALS: ') + cfg.cpu : 'CPU RIVALS: OFF'; save();
    let tiles = null; if (laddered()) { tiles = ladder.rungs.map((R, i) => { const b = btn('', () => { if (ladder.select(i)) menu(); }); b.textContent = ladder.locked(i) ? '?' : ladder.S.c[i] ? 'OK' : String(i + 1); if (R.kind !== undefined) { const lk = ladder.locked(i), cv2 = document.createElement('canvas'); cv2.width = cv2.height = 72; const g2 = cv2.getContext('2d'); drawBlob(g2, 36, 40, 22, { color: R.color || '#3aa8e8', kind: R.kind, face: ladder.S.c[i] ? 'cheer' : lk ? 'dizzy' : 'calm', alpha: lk ? 0.6 : 1, shadow: false }); if (lk) { g2.fillStyle = '#14100c'; g2.fillRect(50, 48, 18, 15); g2.strokeStyle = '#14100c'; g2.lineWidth = 3.5; g2.beginPath(); g2.arc(59, 48, 6, Math.PI, 0); g2.stroke(); g2.fillStyle = '#ffd23a'; g2.fillRect(52, 50, 14, 11); g2.fillStyle = '#14100c'; g2.fillRect(58, 53, 2.4, 5); } if (ladder.S.c[i]) { g2.strokeStyle = '#ffd23a'; g2.lineWidth = 4; g2.beginPath(); g2.arc(36, 38, 31, 0, 6.283); g2.stroke(); } cv2.style.cssText = 'width:32px;height:32px;display:block;margin:0;flex:none;pointer-events:none'; b.textContent = ''; b.appendChild(cv2); b.setAttribute('aria-label', R.name); } b.style.cssText += ';display:flex;align-items:center;justify-content:center;min-width:0;padding:0;border-width:9px;border-image-width:9px;min-height:44px;font-size:clamp(13px,3.8vw,18px)'; b.style.opacity = i === ladder.cur ? 1 : 0.72; if (i === ladder.cur) b.style.outline = '3px solid #fff2a0'; return b; }); const cnt = document.createElement('span'); cnt.textContent = ladder.beaten() + ' / ' + ladder.rungs.length; cnt.style.cssText = 'align-self:center;margin-left:6px;font-weight:700;font-size:clamp(15px,4.2vw,18px);color:#fff2a0;-webkit-text-stroke:3px #14100c;paint-order:stroke fill;white-space:nowrap'; tiles.push(cnt); }
    if (!attracting) startAttract(); showPanel(root, { menu: true, title: spec.title || id.toUpperCase(), sub: tiles ? ladder.nextLine() : (spec.help || '') + (menuBest() ? '   BEST ' + menuBest() : ''), after: tiles ? [tiles, ...(P.max > 1 ? [[hu]] : [])] : P.max > 1 ? [hu, ...(rules.ai ? [cp] : [])].concat(rules.levels && rules.ai && cfg.cpu ? [lv] : []) : (rules.levels && rules.ai && cfg.cpu ? [lv] : []), buttons: [[tiles ? ladder.playLabel() : 'PLAY', () => { const c = pending; pending = null; pending0c = c; start(c ? c.s : seed + 1); }]], rows: pending ? [['BEAT', fmt(pending.p)]] : [] });
  }
  // attract: the game plays itself behind the menu, so the first picture is the game, not a panel on black
  let attractT = 0, attracting = false;
  function startAttract() { attracting = true; if (!rules.ai) { m = null; return; } const n = Math.max(P.min, Math.min(P.max, P.def || 2)); m = newMatch(rules, { seed: seed + 11, seats: Array(n).fill('cpu'), short: false, level: 1, warmup: rules.attractWarmup || 0 }); attractT = 0; }
  function start(s) {
    if (laddered() && !pending) { ladder.advance(); const R = ladder.rung; if (R.level !== undefined) cfg.level = R.level; if (R.rivals !== undefined) cfg.cpu = R.rivals; save(); }
    attracting = false; seed = s; m = newMatch(rules, { seed, seats: seatsOf(), short: Q.short, level: cfg.level, opts: laddered() && !pending0c ? ladder.rung.opts || {} : {} }); m.challenge = pending0c; pending0c = null; m.ladder = laddered() && !m.challenge; hidePanel(root); audio?.on?.({ type: 'start' }); count = makeCountIn(Q.short); count.start(); setPhase('count'); loop.setPaused(false);
    if (!help && spec.help && spec.helpLine !== false) help = helpLine([{ text: spec.help, done: () => anyInput }], () => phase === 'play', 0); if (help) help.style.fontSize = 'clamp(16px,4.6vw,22px)'; if (help) help.style.whiteSpace = 'nowrap'; if (help) help.style.background = 'rgba(20,16,12,.92)'; if (help) help.style.padding = '8px 10px calc(8px + env(safe-area-inset-bottom))';
  }
  function setPhase(p) {
    if (p === 'paused') { phase = p; showPanel(root, { title: 'PAUSED', buttons: [['RESUME', () => setPhase('play')], ['MENU', menu]] }); }
    else { if (phase === 'paused') hidePanel(root); phase = p; }
    ctx.phase = phase;
  }
  function results() {
    phase = 'results'; ctx.phase = phase; const sc = scoresOf(m), w = winnersOf(sc), pending0 = m.challenge || null;
    const bk = 'kit-' + id + '-best'; let best = 0; try { best = +localStorage.getItem(bk) || 0; } catch {} const sc0 = Math.round(sc[0]), prevBest = best; const fresh = m.seats.length < 2 && sc0 > best; if (fresh) { best = sc0; try { localStorage.setItem(bk, String(best)); } catch {} }
    const won = w.length === 1 && w[0] === 0, lr = m.ladder ? ladder.result({ won, me: Math.round(sc[0]), them: Math.round(Math.max(...sc.slice(1), 0)) }) : null;
    if (lr && won) view.event?.({ type: 'celebrate' }, m.state, ctx);
    const show = () => { if (phase !== 'results') return;
    showPanel(root, { burst: fresh && prevBest > 0 && !spec.newBestTitle, dock: true, stars: rules.resultStars ? rules.resultStars(m.state) : undefined, big: (rules.resultBig && rules.resultBig(m.state, sc)) || String(Math.round(Math.max(...sc))), title: spec.newBestTitle && fresh && prevBest > 0 ? 'NEW BEST!' : rules.resultTitle ? rules.resultTitle(m.state, sc, w) : w.length > 1 ? 'A TIE' : (m.seats.length > 1 ? (rules.names ? rules.names[w[0]] : (m.seats[w[0]] === 'cpu' ? 'CPU ' : 'PLAYER ') + (w[0] + 1)) + ' WINS' : 'TIME'), titleColor: rules.colors && m.seats.length > 1 && w.length === 1 ? rules.colors[w[0]] : undefined, rows: spec.noRows && m.seats.length > 1 ? (spec.endNote ? [[spec.endNote(m.state, sc, w), '']] : []) : spec.oneRow && m.seats.length > 1 ? [[sc.map((x, i) => (rules.names ? rules.names[i] : 'P' + (i + 1)) + ' ' + Math.round(x)).join('   '), ''], ...(spec.endNote ? [[spec.endNote(m.state, sc, w), '']] : [])] : m.seats.length < 2 ? [...(rules.resultRows ? rules.resultRows(m.state) : []), ['BEST', best + (fresh ? '  NEW!' : '')]] : sc.map((s, i) => [rules.names ? rules.names[i] + (m.seats[i] === 'cpu' ? ' (CPU)' : '') : (m.seats[i] === 'cpu' ? 'CPU ' : 'P') + (i + 1), String(Math.round(s))]),
      buttons: [[lr ? lr.btn : 'PLAY AGAIN', () => start(seed + 1)], ...(spec.noChallenge ? [] : [['CHALLENGE A FRIEND', async (e) => { const b = e.currentTarget, r = await share({ base: location.href, title: spec.title || id, data: { g: id, s: seed, p: Math.max(0, Math.round(sc[0])), r: '', l: '' } }); b.textContent = r === 'copied' ? 'LINK COPIED' : r === 'shared' ? 'SENT' : 'CHALLENGE A FRIEND'; }]]), ['MENU', menu]], extra: [] });
    if (pending0) { const t = document.createElement('div'); t.className = 'kit-row'; t.textContent = outcome(Math.round(sc[0]), pending0).text; root.firstChild.insertBefore(t, root.firstChild.querySelector('button')); }
    if (lr && !spec.noLadderLine) { const t = document.createElement('div'); t.className = 'kit-row'; t.textContent = lr.line; root.firstChild.insertBefore(t, root.firstChild.querySelector('.kit-btns')); } };
    audio?.on?.({ type: 'results', winners: w }); if (lr && won) setTimeout(show, 1300); else show();
  }
  function step(dt) {
    if (!m) return;
    if (phase === 'menu') { if (m.over) { if ((attractT += dt) > 1.8) startAttract(); return; } stepMatch(m, null, dt); for (const ev of m.state.events) view.event?.(ev, m.state, ctx); m.state.events.length = 0; return; }
    if (phase === 'count') { count.tick(dt); if (!count.on) setPhase('play'); return; }
    if (phase !== 'play') return;
    if (hold > 0) { hold -= dt; return; }
    slowAcc += m.state.slow ?? 1; if (slowAcc < 1) return; slowAcc -= 1;
    const reps = spec.fastWhenOut && m.seats.some((x) => x === 'human') && m.seats.every((x, k) => x !== 'human' || (m.state.blobs?.[k]?.alive === false && (m.state.blobs[k].fall || 0) > 1.5)) ? 4 : 1;   // all humans are out: the rest of the match runs 4x
    for (let r = 0; r < reps && phase === 'play'; r++) {
      stepMatch(m, humanInputs(), dt); ctx.t = m.t;
      if (m.state.events.length) { for (const ev of m.state.events) { audio?.on?.(ev); view.event?.(ev, m.state, ctx); if (ev.freeze) hold = Math.max(hold, ev.freeze); } m.state.events.length = 0; }
      if (m.over) results();
    }
  }
  function draw(dt) {
    ctx.dt = dt; ctx.shift = phase === 'menu' && ctx.w > ctx.h * 1.3 ? 0.27 : 0;
    if (g) g.clearRect(0, 0, ctx.w, ctx.h);
    if (m) view.draw(g, m.state, ctx); else view.idle?.(g, ctx);
    const gg = g || go; if (go) go.clearRect(0, 0, ctx.w, ctx.h);
    if (gg && phase === 'play' && controls?.draw) controls.draw(gg, ctx);
    if (gg && phase === 'count') count.draw(gg, [{ x: 0, y: 0, w: ctx.w, h: ctx.h }]);
  }
  const loop = startLoop({ step, draw, onHidden: () => { if (phase === 'play') setPhase('paused'); } });
  window.__kit = { /** video capture: manual() stops the real-time loop, advance(dt) runs the game logic + one draw for dt seconds; drive(state,seat) supplies human input */ manual() { loop.stop(); }, advance(dt = 1 / 30) { let a = dt; while (a > 1e-9) { const d = Math.min(a, 1 / 60); step(d); a -= d; } draw(dt); }, id, get phase() { return phase; }, get state() { return m?.state; }, get match() { return m; }, cfg, seed: () => seed, start, menu, pause: () => setPhase('paused'), resume: () => setPhase('play'),
    /** advance n fixed steps from a test (skips the count-in) */ tick(n = 1, inputs) { if (phase === 'count') { count.t = 0; setPhase('play'); } for (let i = 0; i < n && phase === 'play'; i++) { stepMatch(m, inputs || humanInputs()); if (m.over) results(); } }, io };
  if (Q.short || Q.attract) start(Q.seed || 1); else menu();
  return window.__kit;
}
