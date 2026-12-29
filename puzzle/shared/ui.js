// Shared UI for the puzzle games: bitmap plate buttons (drawn here, used as border-image), 1P-4P icon plates, and synth sound.
function plateImg(body, edge, hi, lo, depth) { const c = document.createElement('canvas'); c.width = c.height = 72; const g = c.getContext('2d'), s = 72; g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a1840'; g.fillRect(0, 0, s, s); g.clearRect(0, 0, 4, 4); g.clearRect(s - 4, 0, 4, 4); g.clearRect(0, s - 4, 4, 4); g.clearRect(s - 4, s - 4, 4, 4);
  g.fillStyle = lo; g.fillRect(3, 3, s - 6, s - 6); g.fillStyle = body; g.fillRect(3, 3, s - 6, s - 6 - depth);
  g.fillStyle = hi; g.fillRect(3, 3, s - 6, 3); g.fillRect(3, 3, 3, s - 6 - depth); g.fillStyle = edge; g.fillRect(s - 6, 6, 3, s - 9 - depth);
  g.fillStyle = 'rgba(42,24,64,.28)'; for (let x = 12; x < s - 12; x += 8) { g.fillRect(x, 10, 4, 2); g.fillRect(x, s - 12 - depth, 4, 2); } for (let y = 12; y < s - 12 - depth; y += 8) { g.fillRect(10, y, 2, 4); g.fillRect(s - 12, y, 2, 4); }
  return c.toDataURL(); }
export function initUI() { const r = document.documentElement.style, u = (d) => 'url(' + d + ')';
  r.setProperty('--plate', u(plateImg('#9a5cc9', '#6a3a94', '#c79aeb', '#6a3a94', 6))); r.setProperty('--plate-down', u(plateImg('#8449b0', '#6a3a94', '#a77bd0', '#6a3a94', 1)));
  r.setProperty('--plate-on', u(plateImg('#ffd24a', '#c9962a', '#fff0a8', '#c9962a', 6))); r.setProperty('--plate-big', u(plateImg('#ff7a8a', '#c94a5c', '#ffb3bd', '#c94a5c', 8))); r.setProperty('--plate-big-down', u(plateImg('#e5667a', '#c94a5c', '#ff9aa6', '#c94a5c', 1))); }
// player-count icon: n little cube faces on a plate-sized bitmap
export function countIcon(n) { const c = document.createElement('canvas'); c.width = 80; c.height = 28; const g = c.getContext('2d'), cols = ['#ff7a8a', '#5fd8a8', '#66b6ff', '#ffd166'];
  for (let i = 0; i < n; i++) { const x = 40 - n * 10 + i * 20 + 1; g.fillStyle = '#2a1840'; g.fillRect(x, 4, 18, 18); g.fillStyle = cols[i]; g.fillRect(x + 2, 6, 14, 14); g.fillStyle = '#2a1840'; g.fillRect(x + 5, 10, 2, 4); g.fillRect(x + 11, 10, 2, 4); g.fillRect(x + 7, 16, 4, 1); } return c.toDataURL(); }
// sound now comes from recordings: see audio/puzzle/api.js (Sfx has the same methods as before, plus music())
import { Sfx, music, toggleMute, isMuted } from '../../audio/puzzle/api.js';
export { Sfx, music };
export function bindUnlock() { for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => Sfx.unlock(), { once: true }); }
// the setup screen shared by all three games: PLAY, 1P-4P plates, Options
export function buildMenu(el, o) { // o: {title, sub, cfg, onStart, options:[{label,key,vals}], players:[1,2,3,4] | null}
  let syncOpt = null; el.innerHTML = ''; const st = document.createElement('div'); st.className = 'stack'; el.appendChild(st);
  const h = document.createElement('h1'); h.className = 'title'; h.textContent = o.title; if (o.title.includes('\n')) h.style.whiteSpace = 'pre-line'; if (o.title.length > 20) { h.style.fontSize = '30px'; h.style.lineHeight = '1.15'; h.style.textAlign = 'center'; } st.appendChild(h); const sub = document.createElement('div'); sub.className = 'lbl'; sub.textContent = o.sub; st.appendChild(sub);
  const play = document.createElement('button'); play.className = 'plate big'; play.textContent = o.play || 'PLAY'; play.style.width = '100%'; play.onclick = () => { Sfx.unlock(); o.onStart(); }; st.appendChild(play);
  if (o.players && !o.lock) { const row = document.createElement('div'); row.className = 'plates'; row.style.gap = '6px'; row.style.flexWrap = 'nowrap'; const draw = () => { row.innerHTML = ''; for (const n of o.players) { const b = document.createElement('button'); b.className = 'plate pc' + (o.cfg.hu === n ? ' on' : ''); b.setAttribute('aria-label', n + ' player'); b.innerHTML = '<img alt="" src="' + countIcon(n) + '" style="display:block;width:64px;height:22px;image-rendering:pixelated;margin:0 auto"><span style="display:block;font-size:24px;line-height:1;text-align:center">' + n + 'P</span>'; b.onclick = () => { o.cfg.hu = n; o.fix && o.fix(); draw(); drawSolo(); syncOpt && syncOpt(); }; row.appendChild(b); } }; draw(); st.appendChild(row);
    // alone, you play a CPU rival: say who, and let the player pick how good it is
    const solo = document.createElement('div'); solo.className = 'stack'; st.appendChild(solo);
    var drawSolo = () => { solo.innerHTML = ''; solo.style.display = o.rival && o.cfg.hu === 1 ? 'flex' : 'none'; if (solo.style.display === 'none') return; const l = document.createElement('div'); l.className = 'lbl'; l.textContent = '1P AGAINST ' + o.rival.toUpperCase() + ' (CPU). SKILL:'; solo.appendChild(l); const r = document.createElement('div'); r.className = 'plates'; for (let v = 1; v <= 5; v++) { const b = document.createElement('button'); b.className = 'plate sm' + (o.cfg.lv === v ? ' on' : ''); b.textContent = v; b.onclick = () => { o.cfg.lv = v; drawSolo(); typeof rebuild === 'function' && rebuild(); }; r.appendChild(b); } solo.appendChild(r); }; drawSolo(); }
  if (o.lock) { const l = document.createElement('div'); l.className = 'lbl'; l.textContent = o.lock; st.appendChild(l); if (o.hint) { const t = document.createElement('div'); t.className = 'lbl'; t.style.cssText = 'opacity:.75;font-size:12px'; t.textContent = o.hint; st.appendChild(t); } return { rebuild() {} }; }
  const opt = document.createElement('button'); opt.className = 'plate sm'; opt.textContent = 'OPTIONS'; st.appendChild(opt); const box = document.createElement('div'); box.style.display = 'none'; box.className = 'stack'; st.appendChild(box);
  const rebuild = () => { box.innerHTML = ''; for (const op of o.options) { const l = document.createElement('div'); l.className = 'lbl'; l.textContent = op.label; box.appendChild(l); const r = document.createElement('div'); r.className = 'plates'; for (const v of op.vals) { const b = document.createElement('button'); b.className = 'plate sm' + (o.cfg[op.key] === v ? ' on' : ''); b.textContent = v; b.onclick = () => { o.cfg[op.key] = v; o.cfg[op.key + 'Set'] = true; o.fix && o.fix(); rebuild(); }; r.appendChild(b); } box.appendChild(r); } }; rebuild();
  opt.onclick = () => { box.style.display = box.style.display === 'none' ? 'flex' : 'none'; };
  syncOpt = () => { const hide = !!o.optsMulti && o.cfg.hu === 1; opt.style.display = hide ? 'none' : ''; if (hide) box.style.display = 'none'; }; syncOpt();
  if (o.hint) { const t = document.createElement('div'); t.className = 'lbl'; t.style.opacity = .75; t.style.fontSize = '12px'; t.textContent = o.hint; st.appendChild(t); }
  return { rebuild }; }

// shared board alert: red block telegraph above a board for incoming garbage + danger heartbeat. b: board object, n: blocks incoming
export function alertBoard(b, n, danger, mine, tick, x, y) {
  if (!b.incEl) { b.incEl = document.createElement('div'); b.incEl.className = 'inc'; document.getElementById('hud').appendChild(b.incEl); b.incN = 0; b.incT = 0; }
  if (n !== b.incN) { if (n > b.incN) { b.incT = 60; if (mine && !b.flagged) Sfx.warn(); b.flagged = 0; } else if (n < b.incN && b.p && b.p.alive) { b.shake = 12; Sfx.rocks(); } b.incN = n; }
  if (n > 0) { b.show = n; b.hold = 0; } else if (b.show && !b.hold) b.hold = 150; if (b.hold > 0 && --b.hold === 0) b.show = 0;
  const d = b.show || 0; if (d !== b.incD) { b.incEl.innerHTML = d ? '<span>INCOMING</span>' + '<i></i>'.repeat(Math.min(12, d)) : ''; b.incD = d; }
  const z = mine ? 1.45 : .8; b.incEl.classList.toggle('mine', !!mine); b.incEl.style.zoom = z; b.incEl.style.left = x / z + 'px'; b.incEl.style.top = y / z + 'px'; b.incEl.classList.toggle('new', b.incT > 0); b.incT > 0 && b.incT--;
  b.incEl.style.display = d ? 'flex' : 'none';
  const hot = danger >= .72; b.tag && b.tag.classList.toggle('hot', hot); if (mine && b.p && b.p.alive && hot !== !!b.hotM) { b.hotM = hot; music(hot ? 'danger' : 'play'); }
  if (hot && (mine || tick % 2 === 0) && tick % (danger >= .85 ? 28 : 46) === 0) Sfx.beat(mine);
}

// an attack the board may swallow within one frame (garbage dropping at once): show the plate anyway
export function flagIncoming(b, n, mine) { if (!b) return; b.show = Math.max(b.show || 0, Math.max(1, Math.min(12, n))); b.hold = 150; b.incT = 60; b.flagged = 1; if (mine) Sfx.warn(); }

// first-time help: ONE slim line at the bottom that follows what the player has done. No pop-up, never blocks a touch,
// each step is remembered on the device, so an experienced player sees nothing (a step done early is simply skipped).
export function coach(key, steps) {
  const k = 'coach-' + key; let done = {}, on = false; try { done = JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) {}
  const el = document.createElement('div'); el.className = 'coach'; document.body.appendChild(el);
  const show = () => { const s = steps.find(q => !done[q.id]); el.textContent = s ? s.text : ''; el.style.opacity = s && on ? 1 : 0; };
  return { isDone(id) { return !!done[id]; }, on(v) { on = v; show(); }, did(id) { if (done[id]) return; done[id] = 1; try { localStorage.setItem(k, JSON.stringify(done)); } catch (e) {} show(); }, el };
}

// a sound button that stays on screen during play (portals ask for one); the same switch as the M key
export function muteButton() {
  const b = document.createElement('button'); b.className = 'plate sm hudbtn'; b.id = 'mute'; b.setAttribute('aria-label', 'sound on or off');
  const show = () => { b.textContent = isMuted() ? 'SND OFF' : 'SND ON'; b.classList.toggle('on', !isMuted()); };
  b.onclick = () => { toggleMute(); show(); }; addEventListener('keydown', (e) => { if (e.code === 'KeyM') setTimeout(show, 0); }); addEventListener('au-mute', show); show(); document.body.appendChild(b); return b;
}
