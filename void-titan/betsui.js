// pit-bets screen and pit flavour (the rules are in bets.js, pure and tested). This file is the DOM: the PLACE YOUR BETS card, the active-bets chip and
// crowd-favour meter in the fight HUD, the crowd's throws, the announcer, and the settlement on the results card.
// UC-SBF32 1 (polish/UC_LOBBY_MENUS.md): the card is opened at the Pit in the lobby (openSlip) and bets on the NEXT fight; the slip is kept in the
// save (save.data.next.slip). Nothing pops up before a fight any more: arm() runs as the fight starts and takes the slip when it names that boss.
//
// Online (room) fights: the slip rides the fight when this device makes the pick (alternate 1a); each player settles against their OWN wallet from
// the same snapshots the HUD reads, so bets never touch the sim. The crowd's favour, calls and throws are LOCAL-fight only (a throw that heals would write
// into the sim; online the sim is the server's), so in a room only the bet chip shows.
import {ic} from './icons.js';
import {BET_ORDER, PIT_STAKES, STAKE_STEP, multiplier, defaultParam, paramList, stakeCap, nudgeStake, makeSlip, slipTotal, settle, createTracker, createFavour,
  callLine, rowLabel, threatOf, POUCH_COINS, HEAL_SHARE, COMBOS, xpSegments, heroGain, heroGainText, heroProgressText, noteLevel, gainWords,placeNext, cancelNext, takeNext, rowsFor, slipChip} from './bets.js';
import {XPT} from './moba.js';
import {showBackdrop, hideBackdrop} from './backdrops.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

export function createBets({app, $, view, sfx, show, loadProfile, wallet, ROSTER, BOSSES, next, onSaved = () => {}}) {   // next(): save.data.next (save.js nextOf); onSaved(why): save it   // every coin goes through `wallet` (wallet.js): get / add / spend
 let rows = [], boss = null, stars = 1, level = 1, purse = 0, closeFn = null, slip = null, tracker = null, favour = null, callN = 0, callT = 0, firstBlood = false, lastEv = 0;
 let startHeroes = null, prevPh = '', prevEl = 0, barsKey = '', hpLow = false, phase60 = false, phase30 = false, near = false, pouch = 0, drops = [], chipT = 0, settledOut = null, timers = [], barTimers = [];
 const total = () => rows.reduce((a, r) => a + r.stake, 0);

 // ---- the crowd: a recorded cheer (sfx/SOURCES.md) that swells and falls, a little higher or lower each time ----
 let cheer = null;
 function roar(vol = 0.5, dur = 1.6) {
  if (!app.settings.sound) return;
  const ac = sfx.ctx(); if (!ac) return;
  cheer = cheer || fetch(new URL('./sfx/crowd_cheer.wav', import.meta.url)).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b))
   .catch(e => { console.error('betsui: crowd_cheer.wav', e); return null; });
  cheer.then(buf => {
   if (!buf || !app.settings.sound) return;
   const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
   src.buffer = buf; src.playbackRate.value = 0.88 + Math.random() * 0.24;
   const d = Math.min(dur, buf.duration / src.playbackRate.value);
   g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.7, t + d * 0.15); g.gain.setValueAtTime(vol * 0.7, t + d * 0.7); g.gain.linearRampToValueAtTime(0, t + d);
   src.connect(g); g.connect(ac.destination); src.start(t); src.stop(t + d);
  });
 }

 // ---- the PLACE YOUR BETS card ----
 function rowHtml(r, i) {
  const def = PIT_STAKES[r.type], list = paramList(r.type), m = multiplier(r.type, r.param, stars, level);
  return `<div class="bprow${r.stake > 0 ? ' on' : ''}" data-i="${i}" data-t="${r.type}"><div class="bn"><b>${def.name}</b><small>${esc(def.text)}</small></div>
   <div class="bq">${list ? `<button data-a="prev" aria-label="smaller">&#8249;</button><span>${r.param}${def.unit}</span><button data-a="next" aria-label="bigger">&#8250;</button>` : ''}</div>
   <div class="bo">x${m.toFixed(2).replace(/0$/, '')}</div>
   <div class="bs"><button data-a="minus" aria-label="less">&minus;</button><span class="bv">${r.stake}</span><button data-a="plus" aria-label="more">+</button><button data-a="max" class="mx">MAX</button></div></div>`;
 }
 function paint() {
  $('#bpRows').innerHTML = rows.map(rowHtml).join('');
  $('#bpPurse').innerHTML = `GOLD <b>${purse - total()}</b> <span class="cn"></span> &middot; ON THE TABLE <b>${total()}</b>`;
  const n = rows.filter(r => r.stake > 0).length;
  $('#bpGo').textContent = n ? `PLACE ${n} BET${n > 1 ? 'S' : ''} · ${total()}` : 'PLACE BETS';
  $('#bpGo').disabled = !n;
  const sl = next().slip; $('#bpCancel').hidden = !sl; if (sl) $('#bpCancel').textContent = 'CANCEL MY SLIP · ' + slipTotal(sl) + ' BACK';
 }
 function enemyHtml() {
  const def = BOSSES.find(b => b.id === boss) || BOSSES[0], m = multiplier('win', null, stars, level);
  return `<div class="bpen" style="--c:${def.laser || '#ff4d5e'}"><div class="bpk">YOUR NEXT BOSS</div><div class="bppick"><button data-a="bprev" aria-label="previous boss">&#8249;</button><b class="bpn">${esc(def.n)}</b><button data-a="bnext" aria-label="next boss">&#8250;</button></div>
   <div class="bps">${'&#9733;'.repeat(stars)}<i>${'&#9733;'.repeat(Math.max(0, 5 - stars))}</i> <em>THREAT ${threatOf(stars)}</em></div>
   <div class="bpt">${esc(def.tip || '')}</div><div class="bpw">A plain win pays x${m.toFixed(2).replace(/0$/, '')}</div></div>`;
 }
 function teamHtml() {   // UC-SBF32 1: what is on the slip now (the card can replace it)
  const sl = next().slip, nm = id => (BOSSES.find(b => b.id === id) || {n: id}).n;
  if (!sl) return `<div class="bpteam"><div class="bpk">YOUR SLIP</div><span class="bpnone">Empty. A slip rides your next fight against its boss.</span></div>`;
  return `<div class="bpteam"><div class="bpk">YOUR SLIP · ${esc(nm(sl.boss).toUpperCase())}</div>${sl.bets.map(b => `<span class="bph"><i>&#9679;</i>${esc(rowLabel(b))}<small>${b.stake} x${b.mult}</small></span>`).join('')}${sl.boss !== boss ? `<span class="bpnone">Placing a slip on ${esc(nm(boss))} replaces it.</span>` : ''}</div>`;
 }
 // UC-SBF32 1: the card at the Pit. It bets on the NEXT fight: pick the boss (its stars set the odds), stake on the five bets, PLACE (the stake leaves
 // the wallet now; a slip already placed is replaced and its stake comes back first), CANCEL MY SLIP (the full stake back), or BACK. onClose: back to the hub.
 const choices = () => BOSSES;   // every boss; a slip on one you do not fight next waits for it (alternate 1b)
 let drafts = {};   // br5-bets-stakes-kept: what is staked but not placed, per boss, while the card is open
 function setBoss(id) {
  if (boss) drafts[boss] = rows;
  const def = BOSSES.find(b => b.id === id); if (!def) throw new Error('bets: no boss ' + id);
  boss = id; stars = def.stars || 1; rows = drafts[id] || rowsFor(next(), id);
  $('#bpEnemy').innerHTML = enemyHtml(); $('#bpTeam').innerHTML = teamHtml(); paint();
  if (!$('#bets').hidden) { hideBackdrop('bets'); showBackdrop('bets'); }   // the betting booth shows this boss beyond its window
 }
 function openSlip({boss: want = null, onClose = () => {}} = {}) {
  const p = loadProfile(); if (!p) return false;   // an unreadable profile is already shown (status line); no wallet, no slip
  level = p.level; const sl = next().slip; purse = wallet.get() + (sl ? slipTotal(sl) : 0); closeFn = onClose;
  $('#bpCall').textContent = callLine('open', callN++);
  show('#bets'); boss = null; drafts = {}; setBoss(want || (sl && sl.boss) || BOSSES[0].id); showBackdrop('bets');
  sfx.play('combo'); roar(0.5, 1.8); return true;
 }
 function closeSlip() { const f = closeFn; closeFn = null; hideBackdrop('bets'); if (f) f(); }   // the backdrop first: it hands the camera back before the hub takes the frame
 // UC-SBF32 1: a fight starts (main.js app.beginFight). No card: the saved slip rides it when it names this boss, then go() makes the real pick.
 function arm(bossId, goFn) {
  const p = loadProfile();
  const sl = p ? takeNext(next(), bossId) : null;   // an unreadable profile: the fight starts unbet (the status line already says why)
  if (sl) onSaved('slip on the fight');
  begin(sl || {bets: []}, true);
  goFn();
  if (app.role === 'local') { app.screen = undefined; app.landScreen(); }   // the fight's phase now shows, in this same call
 }
 function begin(sl, paid = false) {   // the slip is placed (or empty): the stake leaves the wallet (paid: it left at the Pit), the fight's trackers start
  if (sl.bets.length && !paid) {
   wallet.spend(slipTotal(sl), 'pit bet stake');
  }
  startHeroes = null; slip = sl.bets.length ? sl : null; tracker = createTracker(app.myIds); favour = createFavour(); firstBlood = hpLow = phase60 = phase30 = near = false; pouch = 0; settledOut = null;
  clearDrops(); $('#pitcall').textContent = ''; return true;
 }
 document.addEventListener('click', e => {
  if (!closeFn) return;
  const b = e.target.closest('#bets .bpen button, #bpRows button, #bpGo, #bpCancel, #bpBack, #bpX'); if (!b) return;
  if (b.id === 'bpBack' || b.id === 'bpX') { sfx.play('ui_back'); closeSlip(); return; }
  if (b.id === 'bpCancel') { const back = cancelNext(next(), wallet); onSaved('slip cancelled'); sfx.play('ui_back'); closeSlip(); app.note && app.note('Slip cancelled: ' + back + ' gold back.'); return; }
  if (b.id === 'bpGo') { if (!rows.some(r => r.stake > 0)) return; placeNext(next(), wallet, {rows, boss, stars, level}); onSaved('slip placed'); sfx.play('chip'); roar(0.7, 1.4);
   const txt = slipChip(next(), id => (BOSSES.find(x => x.id === id) || {n: id}).n); closeSlip(); app.note && app.note('Slip placed: ' + txt + '. It rides your next fight against that boss.'); return; }
  const a = b.dataset.a;
  if (a === 'bprev' || a === 'bnext') { const L = choices(), i = L.findIndex(x => x.id === boss); setBoss(L[(i + (a === 'bnext' ? 1 : L.length - 1)) % L.length].id); sfx.play('ui_click'); return; }
  const el = b.closest('.bprow'), r = rows[+el.dataset.i], others = total() - r.stake, cap = stakeCap(purse, others);
  if (a === 'minus') r.stake = nudgeStake(r.stake, -1, cap);
  else if (a === 'plus') r.stake = nudgeStake(r.stake, 1, cap);
  else if (a === 'max') r.stake = cap;
  else { const l = paramList(r.type), i = l.indexOf(r.param); r.param = l[Math.max(0, Math.min(l.length - 1, i + (a === 'next' ? 1 : -1)))]; }
  sfx.play(a === 'prev' || a === 'next' ? 'ui_click' : 'chip'); const f = document.activeElement && document.activeElement.closest('.bprow') && `[data-i="${r && rows.indexOf(r)}"] [data-a="${a}"]`;
  paint(); if (f) { const n = $('#bpRows ' + f); if (n) { n.focus({preventScroll: true}); n.classList.add('kf'); } }
 });
 addEventListener('keydown', e => { if (closeFn && !$('#bets').hidden && (e.code === 'Escape' || e.code === 'Backspace') && e.target.tagName !== 'INPUT') { e.preventDefault(); e.stopImmediatePropagation(); closeSlip(); } }, true);

 // ---- the fight: tracker, favour, chip, announcer, throws ----
 const pit = () => $('#pit');
 function say(kind) {
  const now = performance.now(); if (now - callT < 2600) return; callT = now;
  const el = $('#pitcall'); el.textContent = callLine(kind, callN++); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  sfx.play('combo'); if (kind === 'string' || kind === 'throw') roar(0.35, 1.0);
 }
 // juice: a big streak banner at 10 / 25 / 50 / 80 hits (G45-5), over and above the announcer line
 function streakBanner(n) {
  let el = $('#streak');
  if (!el) { el = document.createElement('div'); el.id = 'streak'; document.body.append(el); }
  el.textContent = n + ' HIT STRING'; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  sfx.play('combo'); roar(0.5, 1.4);
 }
 function clearDrops() { for (const d of drops) d.el.remove(); drops = []; }
 function throwIn(kind, s) {
  const me = s.h.filter(h => app.myIds.includes(h.id) && !h.down), tx = (me.length ? me[Math.floor(Math.random() * me.length)].x : 0) + (Math.random() * 6 - 3);
  const el = document.createElement('div'); el.className = 'drop ' + kind; el.textContent = kind === 'heal' ? '+' : '¢';
  $('#pitdrops').appendChild(el); drops.push({kind, el, t: 0, x1: Math.max(-9, Math.min(9, tx)), side: Math.random() < 0.5 ? -1 : 1, life: 0}); say('throw');
 }
 function dropsTick(s, dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
   const d = drops[i]; d.life += dt; d.t = Math.min(1, d.t + dt / 1.0);
   const x = d.side * 22 + (d.x1 - d.side * 22) * d.t, y = 0.7 + Math.sin(Math.PI * d.t) * 5;
   const [px, py] = view.mobScreen(x, y); d.el.style.transform = `translate(${px}px,${py}px) translate(-50%,-50%) rotate(${d.t * 540}deg)`;
   d.el.classList.toggle('fade', d.life > 9);
   let take = null;
   if (d.t >= 1) take = s.h.find(h => app.myIds.includes(h.id) && !h.down && Math.abs(h.x - d.x1) < 1.4 && (h.y || 0) < 2.2);
   if (take || d.life > 11) {
    if (take) {
     if (d.kind === 'pouch') { pouch += POUCH_COINS; sfx.play('levelup'); }
     else { const H = app.S && app.S.heroes.find(h => h.id === take.id); if (H) H.hp = Math.min(H.maxHp, H.hp + H.maxHp * HEAL_SHARE); sfx.play('levelup'); }
     const t = document.createElement('div'); t.className = 'dropgot'; t.textContent = d.kind === 'pouch' ? '+' + POUCH_COINS + ' gold' : '+HEALTH'; t.style.transform = `translate(${px}px,${py}px) translate(-50%,-50%)`; /* upright: the coin spins, its words do not */ $('#pitdrops').appendChild(t); setTimeout(() => t.remove(), 900);
    }
    d.el.remove(); drops.splice(i, 1);
   }
  }
 }
 function chip() {
  const c = $('#betchip');
  if (!slip) { c.hidden = true; return; }
  c.hidden = false;
  const up = slip.bets.reduce((x, b) => x + Math.floor(b.stake * b.mult), 0);
  c.innerHTML = `<span class="bc"><b>${slip.bets.length}</b> BET${slip.bets.length > 1 ? 'S' : ''} &middot; <b>${slipTotal(slip)}</b> STAKED &middot; UP TO <b>${up}</b></span>`;
  c.title = 'Your bets on this fight: ' + slip.bets.map(b => `${rowLabel(b)} ${b.stake} at x${b.mult}`).join(', ');
 }

 function feed(s, dt) {
  // review 31: every client, picker or not, takes its starting levels and XP at the select -> play change (a guest used to keep the last fight's, or none after NEW RUN)
  if (s.ph === 'play' && (prevPh !== 'play' || s.el < prevEl - 0.5)) startHeroes = null; prevPh = s.ph; prevEl = s.el || 0;   // (the clock running backwards is a new fight even if no frame saw the card between)
  if (s.ph === 'play' && !startHeroes) { startHeroes = {}; for (const h of s.h) startHeroes[h.id] = {lv: h.lv, xp: h.xp}; }
  if (!tracker) return;
  if (s.ph !== 'play') { pit().hidden = true; return; }
  if (!startHeroes) { startHeroes = {}; for (const h of s.h) startHeroes[h.id] = {lv: h.lv, xp: h.xp}; }   // each hero's level and XP when the fight began
  for (const h of s.h) if (startHeroes[h.id]) noteLevel(startHeroes[h.id], h);   // end-hero-level-gain
  tracker.feed(s, dt);
  const local = app.role === 'local';
  pit().hidden = false; $('#favour').hidden = !local; $('#pitcall').hidden = !local;
  chipT -= dt; if (chipT <= 0) { chipT = 0.25; chip(); }
  if (!local) return;
  const ev = tracker.ev; favour.event(ev);
  for (const e of ev) {
   if (e === 'hit' && !firstBlood) { firstBlood = true; say('first'); }
   else if (e === 'string' && tracker.combo % 15 === 0) say('string');
   if (e === 'string' && [10, 25, 50, 80].includes(tracker.combo)) streakBanner(tracker.combo);
   else if (e === 'team') say('team');
  }
  const b = s.b, share = b.hp / b.max;
  if (!phase60 && share < 0.6) { phase60 = true; say('phase'); } if (!phase30 && share < 0.3) { phase30 = true; say('phase'); }
  if (!near && share < 0.1 && share > 0) { near = true; say('near'); }
  const mine = s.h.filter(h => app.myIds.includes(h.id)), low = Math.min(...mine.map(h => h.down ? 0 : h.hp / h.maxHp));
  if (low < 0.25) hpLow = true; else if (hpLow && low > 0.6) { hpLow = false; say('comeback'); }
  const t = favour.tick(dt, low);
  if (t) throwIn(t, s);
  $('#favour i').style.transform = `scaleX(${favour.v / 100})`; $('#favour').classList.toggle('hot', favour.v >= 70);
  dropsTick(s, dt);
 }
 function fx(list) {   // counters and juggles come through the local fx stream (the snapshot has no counter), so they feed the crowd here
  if (!favour || app.role !== 'local') return;
  for (const ev of list) {
   if (ev[0] === 'w' && ev[1] === 'COUNTER!') favour.event(['counter']);
   else if (ev[0] === 'tx' && /^JUGGLE/.test(ev[1])) favour.event(['juggle']);
  }
 }

 // ---- the results card: each of your heroes' XP bar fills in turn (a tick per chunk, a LEVEL UP flash per level), then each bet is settled ----
function heroBars(s) {
  const box = $('#endHeroes'), key = s.bid + '|' + s.el;
  if (key === barsKey) return; barsKey = key; for (const t of barTimers) clearTimeout(t); barTimers = []; box.innerHTML = '';
  const mine = s.h.filter(h => app.myIds.includes(h.id)); if (!startHeroes || !mine.length) { box.hidden = true; return; }
  box.hidden = false; const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.innerHTML = mine.map(h => { const r = ROSTER[h.ch]; return `<div class="hb" data-id="${h.id}" style="--c:${r.col}"><span class="hw"><i class="hi">${ic(r.ic)}</i><span class="hn">${esc(h.dn || r.n)}</span><b class="hl">HERO LV ${startHeroes[h.id] ? startHeroes[h.id].lv : h.lv}</b><small class="hx"></small></span><div class="hk"><u></u></div><span class="hr"><em class="lvpill" hidden>LEVEL UP</em><em class="hu"></em></span><small class="hg" hidden></small></div>`; }).join('');
  mine.forEach((h, i) => {
   const from = startHeroes[h.id] || {lv: h.lv, xp: h.xp}, segs = xpSegments(from, {lv: h.lv, xp: h.xp}), el = box.querySelector(`.hb[data-id="${h.id}"]`), fill = el.querySelector('u'), lab = el.querySelector('.hl'), up = el.querySelector('.hu');
   noteLevel(from, h); el.querySelector('.hg').textContent = gainWords(from.hp || 0, from.mana || 0);   // end-hero-level-gain
   const n = heroGain(from, h); up.textContent = heroGainText(n); el.classList.toggle('none', !n);   // end-hero-bar-blank
   const num = el.querySelector('.hx'); num.textContent = heroProgressText(from.lv, from.xp);   // end-hero-xp-numbers
   let at = reduced ? 0 : 300 + i * 650; fill.style.transform = `scaleX(${segs[0].a})`;
   for (const sg of segs) {
    const chunks = reduced ? 1 : Math.max(1, Math.round((sg.b - sg.a) * 10)), dur = reduced ? 0 : 520;
    for (let c = 1; c <= chunks; c++) barTimers.push(setTimeout(() => { fill.style.transform = `scaleX(${sg.a + (sg.b - sg.a) * c / chunks})`; if (c < chunks || !sg.up) sfx.play('ui_click'); }, at + dur * c / chunks));
    at += dur + 40;
    if (sg.up) { const lv = sg.up; barTimers.push(setTimeout(() => { lab.textContent = 'HERO LV ' + lv; num.textContent = heroProgressText(lv, XPT[lv - 1]); el.querySelector('.lvpill').hidden = false; el.querySelector('.hg').hidden = false; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); sfx.play('levelup'); fill.style.transform = 'scaleX(0)'; }, at)); at += reduced ? 0 : 420; }
   }
   barTimers.push(setTimeout(() => { num.textContent = heroProgressText(h.lv, h.xp); el.classList.add('done'); }, at));
   el.dataset.final = JSON.stringify({lv: h.lv, frac: segs[segs.length - 1].b, ups: segs.filter(g => g.up).map(g => g.up)});
  });
 }
 // ---- the results card: each bet settled, the wallet changed by exactly the payout ----
 function settleFight(s) {
  if (settledOut) return settledOut;
  const box = $('#endBets'); box.hidden = true; box.innerHTML = '';
  if (!slip && !pouch) return null;
  const out = slip ? settle(slip, tracker.result(s)) : {rows: [], payout: 0, staked: 0, net: 0};
  const before = wallet.get(), gain = out.payout + pouch;
  if (gain) wallet.add(gain, 'pit bet payout and crowd pouches');
  settledOut = {...out, pouch, before, after: before + gain, result: tracker.result(s)}; slip = null; chip();
  render(settledOut); return settledOut;
 }
 function render(o) {
  const box = $('#endBets'); box.hidden = false; for (const t of timers) clearTimeout(t); timers = [];
  box.innerHTML = o.rows.map((r, i) => `<div class="br" data-won="${r.won ? 1 : 0}" data-payout="${r.payout}" style="--d:${i}"><span class="bl">${esc(rowLabel(r))} <small>${r.stake} at x${r.mult}</small></span><span class="bres">&middot;&middot;&middot;</span></div>`).join('')
   + (o.pouch ? `<div class="br pz" data-payout="${o.pouch}"><span class="bl">CROWD POUCHES</span><span class="bres">+${o.pouch}</span></div>` : '')
   + `<div class="br tot" data-final="${o.after}"><span class="bl">GOLD</span><span class="bres"><b id="bpFin">${o.before}</b></span></div>`;
  const rowsEl = [...box.querySelectorAll('.br:not(.tot):not(.pz)')]; let run = o.before; const fin = $('#bpFin');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  rowsEl.forEach((el, i) => {
   const r = o.rows[i], at = reduced ? 0 : 500 + i * 900;
   timers.push(setTimeout(() => {
    el.classList.add('on');
    if (!r.won) { el.classList.add('lost'); el.querySelector('.bres').innerHTML = `<s>${r.stake}</s> LOST`; sfx.play('casino_lose'); return; }
    const t0 = performance.now(), dur = reduced ? 1 : 600; let last = 0;
    const tick = () => { const u = Math.min(1, (performance.now() - t0) / dur), v = Math.round(r.payout * u);
     el.querySelector('.bres').textContent = '+' + v; if (v - last >= Math.max(1, r.payout / 12)) { last = v; sfx.play('chip'); }
     fin.textContent = run + v; if (u < 1) timers.push(setTimeout(tick, 40)); else { el.classList.add('won'); run += r.payout; sfx.play('casino_win'); } };
    tick();
   }, at));
  });
  timers.push(setTimeout(() => { box.querySelectorAll('.pz').forEach(e => e.classList.add('on')); fin.textContent = o.after; box.classList.add('done'); }, reduced ? 0 : 500 + rowsEl.length * 900 + 400));
 }
 function reset() { startHeroes = null; barsKey = ''; for (const t of barTimers) clearTimeout(t); barTimers = []; $('#endHeroes').hidden = true; slip = null; tracker = null; favour = null; clearDrops(); for (const t of timers) clearTimeout(t); timers = []; $('#endBets').hidden = true; pit().hidden = true; }

 // the HUD part: built once, inside the boss bar's column (top centre), clear of the right edge and the party frames
 const hudEl = document.createElement('div'); hudEl.id = 'pit'; hudEl.hidden = true;
 hudEl.innerHTML = '<div id="betchip" hidden></div><div id="favour" hidden><span>CROWD</span><div class="ftrk"><i></i></div></div><div id="pitcall" hidden></div>';
 $('#bossbar').appendChild(hudEl);
 const dl = document.createElement('div'); dl.id = 'pitdrops'; document.body.appendChild(dl);

 return {openSlip, closeSlip, arm, feed, fx, settleFight, heroBars, reset, roar, get slip() { return slip; }, get favour() { return favour; }, get tracker() { return tracker; }, get drops() { return drops; }, get last() { return settledOut; }, get boss() { return boss; }, chipText: () => slipChip(next(), id => (BOSSES.find(x => x.id === id) || {n: id}).n),
  forceThrow(kind) { if (app.S) throwIn(kind, {h: app.S.heroes.map(h => ({id: h.id, x: h.x, y: h.y, down: h.down}))}); }, _begin: begin};
}
