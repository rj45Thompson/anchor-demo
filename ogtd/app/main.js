// The page: title, HUD, build and tower sheets, input. All game changes go through command().
import * as S from '../rules/sim.js';
import { ELS, multiplier, CANNON_BOOST, fxState, FX_MARK, FX_TEXT, fxNum } from '../rules/elements.js';
import { View } from '../render/scene.js';
import { RELEASE } from './build.js';
import { PERKS } from '../rules/guide.js';
import { testWave, testStart, testSet, testElem } from '../rules/testsetup.js';
import { BOSSES, TUNE } from '../rules/threat.js';
import { fillCardPicture, safeIcon } from './cardpic.js';
import { bottomHintHidden, callButtonHtml, waveSign, behindRects } from './hintbar.js';
import { mazeRoute } from '../rules/maze.js';
import * as T from './text.js';
import * as snd from './sound.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const view = new View($('#gl'), $('#fx'));
const SAVE = 'ogtd-save-v1';
let g = null, speed = 1, paused = false, acc = 0, last = performance.now();
let sel = null;          // {kind:'cell', cx, cy, type:null|id} or {kind:'tower', id}
let aiming = null;       // {kind:'ground'|'support', id} while the player picks a spot or a tower
let armed = null;        // PC: a tower type armed with a number key
let adv = null, advKey = 0, hurrying = false;   // adv: what the next wave brings (rules/guide.js); hurrying: the last enemies are on the road and the game runs faster
let modal = null, sheetSig = '', hudSig = '', lastType = null, route = null, routeKey = '';
const DEMO = new URLSearchParams(location.search).get('demo') === 'newbie';   // ?demo=newbie: a scripted new player plays the first minutes at normal speed through the real taps
const TEST_WAVE = testWave(location.search);       // ?test=1&wave=N: the grader's start at wave N with a fair set of towers (null without test=1)
const SHORT = new URLSearchParams(location.search).get('short') === '1';   // ?short=1: no menus, a 5-wave game that ends in under a minute
const FIRST_MAP = 24;       // the first map: 24 waves, two boss fights (10, 20) and three elite packs; a careful newcomer wins it 60-80% of the time (tools/careful_sim.mjs)
const opts = { mode: 'classic', diff: 'normal', len: 'first', chaos: false, rush: false, random: false };

const store = {
  get() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } },
  set(v) { try { if (v) localStorage.setItem(SAVE, JSON.stringify(v)); else localStorage.removeItem(SAVE); } catch { /* private mode */ } },
};

function btn(label, fn, cls = '') {
  const b = el('button', 'btn ' + cls, label);
  b.addEventListener('click', (e) => { e.stopPropagation(); snd.unlock(); snd.play('tap'); fn(); });
  return b;
}
let moreTimer = 0;
let toastWait = null, toastPoll = null;
function toast(msg) {         // a message never covers a wave plate: it waits until the plate is gone (4 s at most), then shows
  if (document.querySelector('.wbanner')) {
    toastWait = { msg, at: performance.now() };
    if (!toastPoll) toastPoll = setInterval(() => {
      if (document.querySelector('.wbanner') && toastWait && performance.now() - toastWait.at < 4000) return;
      clearInterval(toastPoll); toastPoll = null; const w = toastWait; toastWait = null; if (w && performance.now() - w.at < 4500) showToast(w.msg);
    }, 150);
    return;
  }
  showToast(msg);
}
function showToast(msg) {
  const t = $('#toast'); t.textContent = msg;
  t.classList.toggle('edge', !!view.wide); let slot = null; if (view.wide) { t.style.setProperty('--el', '0px'); slot = view.edgeLeft(t.offsetWidth, t.offsetHeight, t); const ap = (s) => { t.style.setProperty('--el', s.left + 'px'); t.style.setProperty('--et', s.top + 'px'); }; if (slot) { ap(slot); view.edgeFollow(t, ap, 2300); } }      // sideways a toast sits under the LIVES plate too
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}
const WHY = { gold: 'Not enough gold', element: 'You need that element first', essence: 'You need an essence', lane: 'That is the road', taken: 'Something is already there', outside: 'Outside the field', blocks: 'That would block the road', reserved: 'That spot has to stay open', creep: 'An enemy is standing there', sealed: 'That would trap enemies', range: 'Out of range', max: 'That element is already on its way', picks: 'No element picks left' };
function cmd(c) {
  const r = S.command(g, c);
  if (!r.ok) toast(WHY[r.why] || 'Not now');
  drainEvents();
  sheetSig = ''; hudSig = '';
  return r;
}

// ------------------------------------------------------------------ title
function title() {
  g = null; sel = null; aiming = null; armed = null;
  view.reset();
  $('#hud').hidden = true; closeSheet();
  layout();
  const m = openModal('title');
  arcadeLink(modal.wrap);
  m.append(el('h1', 'logo', '<span>OG</span> Tower Defense'));
  m.append(el('p', 'sub', RELEASE.waves ? `First playable: ${RELEASE.waves} waves, the Watchtower line.` : 'Build, combine the six elements, hold the castle for 55 waves.'));
  const box = el('div', 'opts');
  const adv = el('details', 'advopts');
  adv.append(el('summary', '', 'More options'));
  const advBox = el('div', 'opts');
  adv.append(advBox);
  const group = (name, items, get, set, into = box) => {
    const row = el('div', 'row');
    row.append(el('label', '', name));
    const wrap = el('div', 'choices');
    for (const [v, label] of items) {
      const b = btn(label, () => { set(v); for (const x of wrap.children) x.classList.toggle('on', x.dataset.v === String(get())); }, 'small');
      b.dataset.v = String(v); b.classList.toggle('on', String(get()) === String(v));
      wrap.append(b);
    }
    row.append(wrap); into.append(row);
  };
  if (RELEASE.maze) group('Field', [['classic', 'Road'], ['maze', 'Maze: build the road yourself']], () => opts.mode, (v) => { opts.mode = v; }, advBox);
  group('Difficulty', Object.entries(S.DIFF).map(([k, d]) => [k, d.name]), () => opts.diff, (v) => { opts.diff = v; });
  if (!RELEASE.waves) {
    group('Length', [['first', `First map, ${FIRST_MAP} waves`], ['full', '55 waves'], ['express', '30 waves, fast']], () => opts.len, (v) => { opts.len = v; }, advBox);
    const extra = el('details', 'extra');
    extra.append(el('summary', '', 'Extra rules'));
    const flags = el('div', 'choices');
    for (const [k, label] of [['chaos', 'Shuffled waves'], ['rush', 'Rush, +25% gold'], ['random', 'Random elements']]) {
      const b = btn(label, () => { opts[k] = !opts[k]; b.classList.toggle('on', opts[k]); }, 'small');
      b.classList.toggle('on', opts[k]); flags.append(b);
    }
    extra.append(flags); advBox.append(extra);
  }
  const go = el('div', 'go');
  const saved = store.get();
  if (saved && saved.v === 1 && saved.phase !== 'lost' && (!!saved.opts.waves === !!RELEASE.waves || saved.opts.guide)) go.append(btn(`Continue, wave ${saved.wave + 1}`, () => start(saved), 'big'));
  go.append(btn('Play solo', () => start(null), 'big huge'));
  const co = el('a', 'btn small', 'Co-op, 1 to 4 players'); co.href = 'coop.html'; co.id = 'bCoop';
  const two = el('a', 'btn small', 'Race or versus for 2'); two.href = 'together.html'; two.id = 'bTogether';
  go.append(co, two);
  m.append(go);
  m.append(box);
  if (advBox.children.length) m.append(adv);
  const cr = el('details', 'creditsfold'); cr.append(el('summary', '', 'Credits'));
  cr.append(el('p', 'credits', 'Models: Tripo, Meshy; motion capture: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217); Kenney Nature Kit (CC0); "Medieval Tower" by farooq.smurf, "Oak Tree" by mapletree, "Low Poly Trees &amp; Nature Pack" by anastasita.3d, "Free Pack - Rocks Stylized" by polyone, "Round Bomb" by rectus, "Old wooden Barrel" by aarav.sharma2310, "FREE Low Poly Medieval Village" by wErTT (all <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, Sketchfab). Sound: CC0. Font: Cinzel (OFL).'));
  m.append(cr);
}

// On the title only, and not when the arcade is showing this page in its own frame (it has its own close button).
function arcadeLink(wrap) {
  try { if (window.parent !== window && !window.top.__arcShell) return; } catch { return; }
  const a = el('a', 'btn arcade', 'Arcade'); a.href = '../arcade/';
  wrap.append(a);
}

function start(saved) {
  closeModal(); route = null; routeKey = ''; lastType = null;
  g = saved || S.newGame({ ...opts, mode: RELEASE.maze ? opts.mode : 'classic', express: RELEASE.waves ? false : opts.len === 'express', waves: SHORT ? 5 : RELEASE.waves || (opts.len === 'first' && !DEMO ? FIRST_MAP : 0), guide: !SHORT && !DEMO, short: SHORT, seed: SHORT ? 7 : (Math.random() * 1e9) | 0 });
  g.events = [];
  if (TEST_WAVE && !saved) { testStart(S, g, TEST_WAVE, testSet(location.search), testElem(location.search)); g.events = g.events.filter((e) => e.e !== 'incoming'); view.setBoard(g.board); }
  speed = SHORT ? 3 : 1; paused = false; acc = 0; sel = null; aiming = null; armed = null;
  view.reset(); view.setBoard(g.board); adv = null; advKey = 0; hurrying = false;
  if (g.opts.guide) for (const p of PERKS) safeIcon(view, p.pic);       // start loading the upgrade pictures
  $('#hud').hidden = false; hudSig = ''; sheetSig = '';
  snd.unlock(); snd.setMusic('musicBuild');
  layout();
  if (!saved && !g.opts.random) { S.autoPick(g, 'fire'); if (!TEST_WAVE) toast(`${T.EL_NAME.fire} is your first element. Change it any time before your first tower.`); }
}

// ------------------------------------------------------------------ modals
function openModal(kind) {
  closeModal();
  const wrap = el('div', 'modal ' + kind), m = el('div', 'panel');
  wrap.append(m); document.body.append(wrap);
  modal = { kind, wrap };
  return m;
}
function closeModal() { if (modal) { modal.wrap.remove(); modal = null; } }

function elementPicker() {
  const m = openModal('pick');
  const swap = !!g.auto && !g.towers.length && g.picks === 0, free = g.opts.express || g.picksUsed === 0 || swap;
  m.append(el('h2', '', swap ? `Your first element <small>${T.EL_NAME[g.auto]} was picked for you</small>` : `Choose an element <small>${g.picks} pick${g.picks === 1 ? '' : 's'}</small>`));
  m.append(el('p', 'sub', free ? 'This one is yours at once. It unlocks upgrades of that colour.' : 'A guardian of that element walks the road. Kill it to gain the level. If it gets through you lose 3 lives.'));
  const grid = el('div', 'elgrid');
  const BEATS = { light: 'dark', dark: 'water', water: 'fire', fire: 'nature', nature: 'earth', earth: 'light' };
  for (const e of ELS) {
    const lv = g.elem[e], pending = g.creeps.some((c) => c.kind === 'guardian' && c.element === e);
    const b = el('button', 'card elcard', `<b style="color:${T.EL_COLOR[e]}">${T.EL_MARK[e]}</b><span>${T.EL_NAME[e]}</span><i>${pending ? 'guardian out' : lv >= 3 ? 'complete' : 'level ' + lv + ' → ' + (lv + 1)}</i><em>double vs ${T.EL_MARK[BEATS[e]]} ${T.EL_NAME[BEATS[e]]}</em>`);
    b.disabled = swap ? e === g.auto : lv >= 3 || pending || g.picks <= 0;
    b.addEventListener('click', () => {
      snd.unlock(); snd.play('tap');
      const r = cmd({ c: swap ? 'swap' : 'pick', el: e });
      if (!r.ok) return;
      if (swap) { closeModal(); toast(`${T.EL_NAME[e]} it is`); return; }
      toast(r.instant ? `${T.EL_NAME[e]} level ${g.elem[e]}` : `A ${T.EL_NAME[e]} guardian is coming`);
      if (g.picks > 0 && r.instant) elementPicker(); else closeModal();
    });
    grid.append(b);
  }
  m.append(grid);
  const row = el('div', 'go');
  if (!RELEASE.waves && (ELS.some((e) => g.elem[e] >= 3) || ELS.every((e) => g.elem[e] >= 1)) && g.picks > 0) row.append(btn('Take 1 essence instead', () => { if (cmd({ c: 'essence' }).ok) { closeModal(); toast('+1 essence'); } }));
  row.append(btn(swap ? `Keep ${T.EL_NAME[g.auto]}` : 'Later', closeModal));
  m.append(row);
}

// The choice between two real upgrades (rules/guide.js), offered after waves 1, 3, 5, ... The game waits while it is open.
function perkPicker() {
  if (!g || !g.choice) return;
  const m = openModal('perk');
  m.append(el('h2', '', `Choose an upgrade <small>one of two, it lasts the whole game</small>`));
  const grid = el('div', 'perkgrid');
  for (const id of g.choice.opts) {
    const p = PERKS.find((x) => x.id === id), lv = g.perks[id];
    const b = el('button', 'card perkcard', `<img alt="" class="perkimg"><b>${p.name}</b><span>${p.text}</span><i>${lv ? 'level ' + lv + ' to ' + (lv + 1) : 'new'}</i>`);
    b.dataset.perk = id;
    fillCardPicture(() => view.icon(p.pic), b.querySelector('img'), { alive: () => b.isConnected !== false });   // the picture may still be arriving, or never come: the card works without it
    b.addEventListener('click', () => { snd.unlock(); snd.play('build'); if (cmd({ c: 'perk', id }).ok) { closeModal(); toast(`${p.name}: ${p.text}`); } });
    grid.append(b);
  }
  m.append(grid);
  const row = el('div', 'go'); row.append(btn('Later', closeModal)); m.append(row);
}

function menu() {
  paused = true; snd.warn('break', 99, 1, 1);        // a pause is silent: no ticks, no heartbeat
  const m = openModal('menu');
  m.append(el('h2', '', 'Paused'));
  const help = (el('div', 'help', `<p>Tap grass to build. Tap a tower to upgrade or sell it.</p><p>${T.elementHelp(!!(g && g.opts.guide))}<br>${['light', 'dark', 'water', 'fire', 'nature', 'earth', 'light'].map((e) => `<span style="color:${T.EL_COLOR[e]}">${T.EL_MARK[e]} ${T.EL_NAME[e]}</span>`).join(' › ')}</p>${armourTable()}<p>You earn 2% interest on your gold every 15 s. A leak stops it until that wave is dead.</p><p class="keys">Keys: 1-9 pick a tower, click to place, Q W E R upgrades, S sell, T targeting, N next wave, Space pause, F speed.</p>`));
  const row = el('div', 'go menurow');
  row.append(btn('Resume', () => { closeModal(); paused = false; }, 'big'));          // always goes on (it used to put back the pause it found, so a pause made by leaving the app stuck for good)
  row.append(btn(snd.muted ? 'Sound: off' : 'Sound: on', () => { const off = snd.toggleMute(); row.children[1].textContent = off ? 'Sound: off' : 'Sound: on'; }));
  row.append(btn('Quit to title', () => { paused = false; title(); }));
  m.append(row, help);
}

function armourTable() {
  const k = ['composite', ...ELS], mark = (e) => `<th style="color:${T.EL_COLOR[e]}" title="${T.EL_NAME[e]}">${T.EL_MARK[e]}</th>`;
  return `<table class="armour"><caption>Damage dealt: tower (down) against armour (across)</caption><tr><th></th>${k.map(mark).join('')}</tr>${k.map((a) => `<tr>${mark(a)}${k.map((b) => { const gd = !!(g && g.opts.guide), m = multiplier(a, b, gd), s = fxState(m); return gd ? `<td class="fx-${s}" title="${FX_TEXT[s]}">${FX_MARK[s]}${fxNum(m)}</td>` : `<td class="${m > 1 ? 'good' : m < 0.9 ? 'bad' : ''}">${m}</td>`; }).join('')}</tr>`).join('')}</table>`;
}

function endScreen(won) {
  const m = openModal('end');
  m.append(el('h2', '', won ? 'The castle stands!' : 'The castle has fallen'));
  m.append(el('p', 'stats', `Waves cleared <b>${g.completed}</b><br>Enemies beaten <b>${T.fmt(g.kills)}</b><br>Lives left <b>${g.lives}</b><br>Difficulty <b>${S.DIFF[g.opts.diff].name}</b>`));
  const row = el('div', 'go col');
  if (won && !g.opts.waves) row.append(btn('Keep going: boss waves', closeModal, 'big'));
  if (won && g.opts.waves && !g.opts.short) row.append(el('p', 'sub', g.opts.guide ? 'You held the first map! The full game runs 55 waves: try it under Length.' : 'That is all of the first playable. The other 45 waves are coming.'));
  row.append(btn('Play again', () => { store.set(null); start(null); }, 'big'));
  row.append(btn('Title', () => { store.set(null); title(); }));
  m.append(row);
  snd.setMusic(null); snd.play(won ? 'win' : 'lose');
}

// ------------------------------------------------------------------ ?demo=newbie
// A new player, played by a script: reads the how-to for about 8 s, then builds a Watchtower, a Drum Cannon and a Watchtower at about 8 s, 35 s and 70 s of game time,
// by tapping the tile and the cards on the real screen (the same pointer events a finger sends). Normal speed, nothing else is touched; after that the game just runs.
function demoNewbie() {
  const mark = el('div', 'demomark', 'demo'); document.body.append(mark);
  const b = g.board, pts = []; for (const l of b.legs) for (let d = 0; d < l.len; d += 40) { const k = d / l.len; pts.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); }
  const tiles = []; for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) { if (S.canPlace(g, cx, cy)) continue; const x = (cx + 0.5) * b.tile, y = (cy + 0.5) * b.tile; let n = 0; for (const [px, py] of pts) if ((px - x) ** 2 + (py - y) ** 2 < 560 * 560) n++; tiles.push([n, cx, cy]); }
  tiles.sort((p, q) => q[0] - p[0] || p[1] - q[1] || p[2] - q[2]);
  const spots = []; for (const t of tiles) if (spots.every((s) => Math.abs(s[0] - t[1]) + Math.abs(s[1] - t[2]) >= 3)) spots.push([t[1], t[2]]);
  const plan = [[8, 0], [35, 1], [70, 0]];     // [game seconds, card index]
  let step = 0, busy = false;
  const tap = (cx, cy) => { const [x, y] = view.screen((cx + 0.5) * b.tile, (cy + 0.5) * b.tile); const ev = new PointerEvent('pointerdown', { clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }); $('#fx').dispatchEvent(ev); };
  const timer = setInterval(() => {
    if (!g || g.phase === 'lost' || step >= plan.length) { if (step >= plan.length || (g && g.phase === 'lost')) clearInterval(timer); return; }
    if (busy || modal || g.t < plan[step][0]) return;
    busy = true;
    const [cx, cy] = spots[step], card = plan[step][1];
    tap(cx, cy);
    setTimeout(() => { const cards = document.querySelectorAll('#sheet .card.tower'); if (cards[card]) cards[card].click(); }, 700);
    setTimeout(() => { const go = document.getElementById('bBuild'); if (go && !go.disabled) go.click(); step++; busy = false; }, 1500);
  }, 400);
}

// ------------------------------------------------------------------ HUD
function buildHud() {
  const h = $('#hud');
  h.innerHTML = `
  <div id="top">
    <div class="stat gold"><i>Gold</i><b id="gold"></b><s id="interest"><u></u><span></span></s></div>
    <div class="stat lives"><i>Lives</i><b id="lives"></b></div>
    <div class="stat wave"><i>Wave</i><b id="wave"></b></div>
    <button class="btn icon" id="bMenu" aria-label="Menu"><span>II</span></button>
  </div>
  <div id="next"><div id="nextInfo" role="button" tabindex="0"></div><div id="nextMore" hidden></div><button class="btn" id="bCall">Send</button></div>
  <div id="bar">
    <button class="btn" id="bElems"></button>
    <button class="btn" id="bPerk" hidden>Upgrade</button>
    <button class="btn" id="bSpeed"></button>
  </div>
  <div id="hint" hidden>${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} the grass to build a tower</div>`;
  $('#nextInfo').onclick = () => { snd.unlock(); snd.play('tap'); const m = $('#nextMore'); m.hidden = !m.hidden; clearTimeout(moreTimer); if (!m.hidden) moreTimer = setTimeout(() => { m.hidden = true; }, 8000); };          // the details of the wave, only on a tap
  $('#bMenu').onclick = () => { snd.unlock(); menu(); };
  $('#bCall').onclick = () => { snd.unlock(); snd.play('tap'); cmd({ c: 'call' }); };
  $('#bElems').onclick = () => { snd.unlock(); snd.play('tap'); elementPicker(); };
  $('#bSpeed').onclick = () => { snd.unlock(); snd.play('tap'); speed = speed % 3 + 1; hudSig = ''; };
  $('#bPerk').onclick = () => { snd.unlock(); snd.play('tap'); perkPicker(); };
}

function hud() {
  if (!g) return;
  const hide = bottomHintHidden(g, { sel, modal, armed, leakHint: !!view.hintSpot });
  if ($('#hint').hidden !== hide) $('#hint').hidden = hide;
  const nextN = g.phase === 'break' ? g.wave + 1 : g.wave;
  const info = S.waveInfo(g, Math.max(1, nextN));
  const left = g.phase === 'wave' ? g.creeps.filter((c) => c.kind !== 'guardian').length + Object.values(g.live).reduce((s, w) => s + w.left, 0) : 0;
  const it = g.interest;
  const boss = g.creeps.find((c) => (c.rank === 'boss' || c.kind === 'boss') && c.hp > 0 && !c.dead) || null, bossBar = boss ? Math.ceil(boss.hp / boss.max * 60) : 0;
  const bonus = g.opts.guide ? S.callBonus(g) : 0;
  const sig = [bossBar, bonus, g.gold, g.lives, g.wave, g.phase, Math.ceil(g.timer), left, g.picks, g.essence, speed, Math.ceil(it.t), it.leaked.length, it.on, hurrying, !!g.choice, JSON.stringify(g.elem)].join('|');
  if (sig === hudSig) return;
  hudSig = sig;
  snd.warn(g.phase, g.timer, g.lives, g.startLives);
  $('#gold').textContent = T.fmt(g.gold);
  $('#lives').textContent = g.lives;
  $('#wave').textContent = nextN > g.last && !g.opts.waves ? 'Boss ' + (nextN - g.last) : `${Math.min(g.last, Math.max(1, nextN))}/${g.last}`;
  const s = $('#interest');
  s.classList.toggle('locked', it.leaked.length > 0);
  s.querySelector('span').textContent = g.completed >= 55 ? '' : it.leaked.length ? 'interest locked' : !it.on ? '2% interest' : `+${Math.floor(g.gold * 0.02)} in ${Math.ceil(it.t)}s`;
  s.querySelector('u').style.width = (it.on ? (1 - it.t / 15) * 100 : 0) + '%';
  const ab = info.ability ? T.ABILITY[info.ability] : null;
  const head = g.phase === 'break' ? `Next in <b>${Math.ceil(g.timer)}s</b>` : g.phase === 'wave' ? `<b>${left}</b> to go` : g.phase === 'done' ? 'All clear' : '';
  $('#nextInfo').innerHTML = `${head} <span class="chip" style="color:${T.EL_COLOR[info.armor]}">${T.EL_MARK[info.armor]} ${T.EL_NAME[info.armor]}</span>${ab ? ` <span class="chip ab">${ab[0]}</span><small>${ab[1]}</small>` : ''}${info.fly ? ' <span class="chip ab">Flying</span>' : ''}`;
  if (g.opts.guide && nextN <= g.last) {
    if (advKey !== Math.max(1, nextN)) { adv = S.adviseWave(g, Math.max(1, nextN)); advKey = Math.max(1, nextN); }
    const be = adv.beat ? ` <span class="chip" style="color:${T.EL_COLOR[adv.beat]}">${T.EL_MARK[adv.beat]} ${T.EL_NAME[adv.beat]}</span>` : '';
    const more = `${$('#nextInfo').innerHTML}<span class="inc"><b>Coming</b> ${adv.text}</span><span class="inc"><b>Best</b> ${(adv.towers || [adv.tower]).join(' + ')}${be}</span><span class="inc">${adv.tip}</span>`;
    const sign = waveSign(adv, Math.max(1, nextN)), cnt = g.phase === 'break' ? `${Math.ceil(g.timer)}s` : g.phase === 'wave' ? String(left) : '';
    // the sign: at most 5 words in big type and one picture of the foe; everything else sits behind a tap on the panel
    drawSign(sign, cnt);
    $('#nextMore').innerHTML = more;
  }
  $('#bPerk').hidden = !g.choice; $('#bar').classList.toggle('three', !!g.choice);
  $('#bSpeed').classList.toggle('hurry', hurrying);
  $('#bCall').hidden = g.phase !== 'break';
  $('#bCall').innerHTML = callButtonHtml(bonus, S.callPenalty(g)); view.styleCoins($('#bCall'));
  $('#bCall').classList.toggle('pays', bonus > 0);
  if (boss) {                                    // a boss on the road: its name and health take the top panel
    const nm = (BOSSES.find((b) => b.id === boss.type) || {}).name || 'Boss';
    $('#nextInfo').innerHTML = `<span class="bossrow"><b>${nm}</b><span class="bbar"><i style="width:${Math.max(1, Math.round(boss.hp / boss.max * 100))}%"></i></span></span>`;
  }
  $('#bElems').innerHTML = ELS.map((e) => `<span class="pip${g.elem[e] ? '' : ' off'}" style="color:${T.EL_COLOR[e]}"><i class="g">${T.EL_MARK[e]}</i><b>${g.elem[e]}</b></span>`).join('') + (g.essence ? `<span class="pip ess">❖︎<b>${g.essence}</b></span>` : '') + (g.picks ? `<span class="badge">${g.picks}</span>` : '');
  $('#bElems').classList.toggle('glow', g.picks > 0 && !g.opts.random);
  $('#bSpeed').innerHTML = `Fast <b>${hurrying ? 'x3' : speed + 'x'}</b>`;
}

// ------------------------------------------------------------------ build and tower sheet
function closeSheet() { sel = null; aiming = null; view.setGhost(null); $('#sheet').hidden = true; sheetSig = ''; }
function cellCenter(cx, cy) {
  const b = g.board;
  return b.kind === 'maze' ? [(cx + 1) * b.cell, (cy + 1) * b.cell] : [(cx + 0.5) * b.tile, (cy + 0.5) * b.tile];
}
function choices() {
  const list = S.buildable(g).filter((d) => !RELEASE.towers || RELEASE.towers.includes(d.fam)).filter((d) => d.id === 'PRISM' ? ELS.every((e) => g.elem[e] >= 1) : S.meets(g, d));
  if (!(g.opts.guide && adv)) return list;
  // the guided game: the two plain towers, then the RIGHT element for the next wave (x3), then the wrong ones (x1/2), then the weak one (x1/3), then the rest: the card that matters is never off the edge
  const rank = (d) => { if (d.el === 'composite') return d.id === 'PRISM' ? 9 : 0; const s = fxState(multiplier(d.el, adv.armor, true)); return s === 'good' ? 1 : s === 'half' ? 2 : s === 'weak' ? 3 : 4; };
  return list.map((d, i) => [d, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
}
function setPreview(type) {
  if (!sel || sel.kind !== 'cell') return;                       // a late tap on a card of a sheet that has just closed
  sel.type = type; sheetSig = '';
  const [x, y] = cellCenter(sel.cx, sel.cy);
  view.setGhost(type, x, y);
}
function confirmBuild() {
  if (!sel || sel.kind !== 'cell' || !sel.type) return;
  const r = cmd({ c: 'build', type: sel.type, cx: sel.cx, cy: sel.cy });
  if (r.ok) { lastType = sel.type; snd.play('build'); closeSheet(); }
}

function card(def, price, ok, why, onTap, extra = '') {
  const b = el('button', 'card tower' + (ok ? '' : ' locked'), `<img alt="" src="${view.portrait(def.id)}"><span>${T.towerName(def)}</span><i>${T.fmt(price)}<s> gold${def.essence ? ' + 1 essence' : ''}</s></i>${why ? `<em>${why}</em>` : ''}${extra}`);
  b.dataset.tower = def.id;
  if (adv && def.el !== 'composite' && ELS.includes(def.el)) { const m = multiplier(def.el, adv.armor, true), s = fxState(m); if (s !== 'plain') { b.dataset.fx = s; b.classList.add('fx-' + s); b.title = FX_TEXT[s]; b.insertAdjacentHTML('beforeend', `<u class="fxb fx-${s}">${FX_MARK[s]} ${fxNum(m)}</u>`); } }      // the three states, each with its own shape and word
  if (adv && ((adv.beat && def.el === adv.beat) || (def.tier === 1 && (((adv.towers || [adv.tower]).includes('Watchtower') && def.fam === 'ARCHER') || ((adv.towers || [adv.tower]).includes('Drum Cannon') && def.fam === 'CANNON'))))) { b.classList.add('beat'); b.dataset.beat = '1'; }      // the wave's weakness: the card of the tower that beats it glows
  b.addEventListener('click', (e) => { e.stopPropagation(); snd.unlock(); snd.play('move'); onTap(); });
  return b;
}
// The countdown plate: picture, "Wave 8" over the names, the seconds and the i on the right. The text block never runs under the seconds: it shrinks (names to 9 px, "Wave N" to 10 px),
// and two names that still do not fit become the first name and "+1". Names are never cut with dots.
function drawSign(sign, cnt) {
  const info = $('#nextInfo');
  info.innerHTML = `<span class="foe" data-pic="${sign.pic}"></span><span class="sign" title="${sign.big}"><span class="row1"><b class="l1">${sign.line1}</b><span class="tmr">${cnt}</span></span><b class="l2${sign.hint ? ' hint' : ''}">${sign.hint ? `<span class="elmark" style="color:${T.EL_COLOR[sign.hint.el]}">${T.EL_MARK[sign.hint.el]}</span> Use ${T.EL_NAME[sign.hint.el]}` : sign.line2}</b></span><i class="more">i</i>`;
  view.styleFoe(info.querySelector('.foe'), sign.pic);
  const s = info.querySelector('.sign'), l1 = s.querySelector('.l1'), l2 = s.querySelector('.l2');
  if (!s.clientWidth) return;                                   // plate hidden: nothing to measure
  const over = (e) => e.scrollWidth > e.clientWidth + 0.5;
  const shrink = (e, min) => { let fs = parseFloat(getComputedStyle(e).fontSize); while (over(e) && fs > min) { fs -= 0.5; e.style.fontSize = fs + 'px'; } };
  shrink(l1, 10);
  if (sign.hint) { if (over(l2)) l2.innerHTML = l2.innerHTML.replace(' Use ', ' '); shrink(l2, 14); } else shrink(l2, 9);      // the element line stays 16 px: if "Use Dawn" does not fit, "Dawn" with its big sign does
  if (over(l2) && sign.alt && !sign.hint) { l2.textContent = sign.alt; l2.style.fontSize = ''; shrink(l2, 9); }
}
window.__drawSign = drawSign;
function statLine(def, t) {
  const bits = [];
  if (def.dmg) bits.push(`<b>${T.fmt(def.fam === 'PRISM' ? def.dmg * 6 : def.dmg * (g.opts.guide && def.fam === 'CANNON' ? CANNON_BOOST : 1))}</b> dmg`);
  bits.push(`<b>${t ? +S.intervalOf(g, t).toFixed(2) : def.interval}</b>s`);
  bits.push(`<b>${t ? S.rangeOf(g, t) : def.range}</b> range`);
  bits.push(`<span style="color:${T.EL_COLOR[def.el]}">${T.EL_MARK[def.el]} ${T.EL_NAME[def.el]}</span>`);
  const now = S.waveInfo(g, g.phase === 'break' ? g.wave + 1 : Math.max(1, g.wave)), gd = !!g.opts.guide, m = multiplier(def.el, now.armor, gd);
  if (m !== 1 && !gd) bits.push(`<span class="mul ${m > 1 ? 'good' : 'bad'}">\u00d7${m} vs ${T.EL_NAME[now.armor]}</span>`);
  else if (m !== 1) { const s = fxState(m); bits.push(`<span class="mul fx-${s}" title="${FX_TEXT[s]}">${FX_MARK[s]} ${fxNum(m)} vs ${T.EL_NAME[now.armor]}</span>`); }
  const mulBit = bits.find((x) => x.startsWith('<span class="mul')), rest = bits.filter((x) => x !== mulBit);
  return `<div class="statline">${rest.join('<span class="dot">·</span>')}</div>` + (mulBit ? `<div class="statline mulline">${mulBit}</div>` : '');      // the effect line has a line of its own: it is never cut at the right
}

// The build/upgrade sheet shrinks to icons and sits where it hides the least road: the corner or edge strip with the fewest road points under it,
// never over the tapped square.
let sheetFresh = false;
function placeSheet(sh, px, py) {
  const W = view.w, H = view.h, w = sh.offsetWidth, h = sh.offsetHeight, m = 6, top = view.inset.top + 4;
  const b = g.board, pts = [];
  if (b.legs) for (const l of b.legs) for (let d = 0; d < l.len; d += 24) { const k = d / l.len; pts.push(view.screen(l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k)); }
  else if (route) for (const p of route.points || []) pts.push(view.screen(p[0], p[1]));
  const wideShort = view.wide || H < 520;
  const rects = wideShort
    ? [[m, H - h - 52], [W - w - m, H - h - m], [m, top], [W - w - m, top], [m, (H - h) / 2], [W - w - m, (H - h) / 2]]
    : [[(W - w) / 2, H - h - 56], [(W - w) / 2, top + 54]];
  let best = null;
  for (const [x, y] of rects) {
    let s = 0;
    for (const [qx, qy] of pts) if (qx > x - 10 && qx < x + w + 10 && qy > y - 10 && qy < y + h + 10) s++;
    if (px > x - 24 && px < x + w + 24 && py > y - 24 && py < y + h + 24) s += 500;
    s += y < top ? 400 : 0;
    if (!best || s < best.s) best = { s, x, y };
  }
  sh.style.left = Math.max(2, best.x) + 'px'; sh.style.top = Math.max(2, best.y) + 'px'; sh.style.right = 'auto'; sh.style.bottom = 'auto'; sh.style.width = '';
}
function sheet() {
  sheetFresh = false; sheetBuild();
  const sh = $('#sheet');
  if (sheetFresh && !sh.hidden && sel && g) { const [ox, oy] = sel.kind === 'cell' ? cellCenter(sel.cx, sel.cy) : (S.towerById(g, sel.id) ? [S.towerById(g, sel.id).x, S.towerById(g, sel.id).y] : [0, 0]); const [px, py] = view.screen(ox, oy); placeSheet(sh, px, py); }
}
function sheetBuild() {
  const sh = $('#sheet');
  if (!sel || !g) { if (!sh.hidden) sh.hidden = true; return; }
  let t = null;
  if (sel.kind === 'tower') { t = S.towerById(g, sel.id); if (!t) { closeSheet(); return; } }
  const sig = JSON.stringify([sel, aiming, g.gold, g.essence, g.elem, t && [t.type, t.mode, t.busy > 0, t.kills, t.ground, t.s.pref]]);
  if (sig === sheetSig) return;
  sheetSig = sig; sheetFresh = true;
  const keep = sh.querySelector('.cards'), scroll = keep ? keep.scrollLeft : 0;
  sh.hidden = false; sh.innerHTML = '';
  const [ox, oy] = sel.kind === 'cell' ? cellCenter(sel.cx, sel.cy) : [t.x, t.y];
  const [px, py] = view.screen(ox, oy);
  sh.classList.toggle('up', false); sh.classList.toggle('left', false); sh.classList.toggle('mini', true);
  const close = btn('✕', closeSheet, 'icon close'); close.setAttribute('aria-label', 'Close');
  if (sel.kind === 'cell') {
    const list = choices();
    const def = sel.type ? S.TOWER[sel.type] : null;
    sh.append(close);
    if (def) {
      sh.append(el('h3', '', T.towerName(def)));
      sh.append(el('div', 'info', statLine(def) + `<p>${T.specialText(def)}</p>`));
    } else sh.append(el('h3', '', 'Build here'));
    if (sel.route && route) sh.append(el('div', 'info', `<p class="road">Road length ${T.fmt(route.length)} \u2192 <b>${T.fmt(sel.route.length)}</b></p>`));
    const cards = el('div', 'cards');
    for (const d of list) {
      const ok = g.gold >= d.step && g.essence >= d.essence;
      const c = card(d, d.step, ok, g.essence < d.essence ? 'needs an essence' : g.gold < d.step ? 'need ' + T.fmt(d.step - g.gold) + ' more' : '', () => { if (!sel || sel.kind !== 'cell') return; if (sel.type === d.id) confirmBuild(); else setPreview(d.id); });
      c.classList.toggle('on', sel.type === d.id);
      cards.append(c);
    }
    sh.append(cards);
    if (def) { const b = btn(`Build for ${T.fmt(def.step)}`, confirmBuild, 'big wide'); b.id = 'bBuild'; b.disabled = g.gold < def.step || g.essence < def.essence; sh.append(b); }
  } else {
    const def = S.TOWER[t.type];
    sh.append(close);
    sh.append(el('h3', '', T.towerName(def) + (t.clone ? ' (copy)' : '')));
    sh.append(el('div', 'info', statLine(def, t) + `<p>${T.specialText(def)}</p><p class="kills">${T.fmt(t.kills)} kills</p>`));
    if (aiming) {
      sh.append(el('p', 'aim', aiming.kind === 'ground' ? 'Tap a spot inside the circle.' : 'Tap the tower to help.'));
      sh.append(btn('Cancel', () => { aiming = null; sheetSig = ''; }, 'wide'));
    } else if (t.busy > 0) {
      sh.append(btn(t.prev ? 'Cancel upgrade' : 'Cancel building', () => { cmd({ c: 'cancel', id: t.id }); }, 'wide'));
    } else {
      if (def.up.length && !t.clone) {
        const cards = el('div', 'cards');
        for (const id of def.up) {
          const d = S.TOWER[id], meets = S.meets(g, d);
          const why = !meets ? 'needs ' + T.recipe(d) : g.essence < d.essence ? 'needs an essence' : g.gold < d.step ? 'need ' + T.fmt(d.step - g.gold) + ' more' : '';
          const c = card(d, d.step, !why, why, () => { if (cmd({ c: 'upgrade', id: t.id, type: id }).ok) snd.play('build'); });
          c.dataset.up = id;
          if (!meets) c.classList.add('noelem');
          cards.append(c);
        }
        const open = [...cards.children].sort((a, b) => a.classList.contains('noelem') - b.classList.contains('noelem'));
        cards.append(...open);
        sh.append(cards);
      }
      const row = el('div', 'acts');
      row.append(btn(`Target: ${T.MODE_NAME[t.mode]}`, () => { cmd({ c: 'mode', id: t.id, mode: S.TARGET_MODES[(S.TARGET_MODES.indexOf(t.mode) + 1) % 6] }); }));
      if (['EARTH+DARK', 'NATURE+EARTH+DARK', 'FIRE+WATER+LIGHT'].includes(def.fam)) row.append(btn(t.ground ? 'Stop holding spot' : 'Hold a spot', () => { if (t.ground) cmd({ c: 'ground', id: t.id, at: null }); else { aiming = { kind: 'ground', id: t.id }; sheetSig = ''; } }));
      if (['FIRE+EARTH', 'WATER+NATURE', 'LIGHT+DARK'].includes(def.fam)) row.append(btn(t.s.pref ? 'Helping: your pick' : 'Choose who to help', () => { aiming = { kind: 'support', id: t.id }; sheetSig = ''; }));
      row.append(btn(`Sell +${T.fmt(S.sellValue(g, t))}`, () => { if (cmd({ c: 'sell', id: t.id }).ok) { snd.play('sell'); closeSheet(); } }, 'sell'));
      sh.append(row);
    }
  }
  const c2 = sh.querySelector('.cards'); if (c2) c2.scrollLeft = scroll;
}

// ------------------------------------------------------------------ input
function cellAt(wx, wy) {
  const b = g.board;
  if (b.kind === 'maze') return [Math.round(wx / b.cell) - 1, Math.round(wy / b.cell) - 1];
  return [Math.floor(wx / b.tile), Math.floor(wy / b.tile)];
}
// A finger is wider than a square (a square is about 37 px on a phone held upright): a tap that lands on the road or the border picks the NEAREST free square
// whose centre is within 44 px, and the nearest free square always wins over a refusal.
function nearestFree(px, py, reach = 44) {
  const b = g.board; if (b.kind !== 'classic') return null;
  let best = null, bd = reach * reach;
  for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
    if (S.canPlace(g, cx, cy)) continue;
    const [sx, sy] = view.screen((cx + 0.5) * b.tile, (cy + 0.5) * b.tile), d = (sx - px) ** 2 + (sy - py) ** 2;
    if (d < bd) { bd = d; best = [cx, cy]; }
  }
  return best;
}
function towerAt(wx, wy) {
  let best = null, bd = 90 * 90;
  for (const t of g.towers) {
    const inCell = Math.abs(t.x - wx) <= 80 && Math.abs(t.y - wy) <= 80, d = (t.x - wx) ** 2 + (t.y - wy) ** 2;
    if (inCell && d < bd * 2) { if (!best || d < bd) { best = t; bd = d; } }
  }
  return best;
}
function tapTower(px, py) {
  // a tall model is tapped on its body, so test the screen position of each tower's middle first
  let best = null, bd = 1e9;
  for (const t of g.towers) {
    const [sx, sy] = view.screen(t.x, t.y, 0.45), d = (sx - px) ** 2 + (sy - py) ** 2;
    if (d < bd) { bd = d; best = t; }
  }
  const [ax, ay] = view.screen(0, 0), [bx, by] = view.screen(160, 0);
  const tile = Math.hypot(bx - ax, by - ay);
  return best && bd < (tile * 0.55) ** 2 ? best : null;
}
$('#fx').addEventListener('pointerdown', (e) => {
  if (!g || modal || g.phase === 'lost') return;
  snd.unlock();
  const p = view.pick(e.clientX, e.clientY);
  if (!p) return;
  const [wx, wy] = p;
  if (aiming) {
    if (aiming.kind === 'ground') { if (cmd({ c: 'ground', id: aiming.id, at: [wx, wy] }).ok) aiming = null; }
    else { const t = tapTower(e.clientX, e.clientY) || towerAt(wx, wy); if (t && t.id !== aiming.id) { cmd({ c: 'support', id: aiming.id, target: t.id }); aiming = null; toast('Got it'); } }
    sheetSig = ''; return;
  }
  let [cx, cy] = cellAt(wx, wy);
  if (armed && !S.canPlace(g, cx, cy)) { if (cmd({ c: 'build', type: armed, cx, cy }).ok) { snd.play('build'); closeSheet(); } return; }
  const t = towerAt(wx, wy) || (g.board.kind === 'maze' || S.canPlace(g, cx, cy) ? tapTower(e.clientX, e.clientY) : null);
  if (t) { armed = null; view.setGhost(null); sel = { kind: 'tower', id: t.id }; aiming = null; sheetSig = ''; snd.play('move'); return; }
  let why = S.canPlace(g, cx, cy);
  if (why === 'lane' || why === 'outside') { const n = nearestFree(e.clientX, e.clientY); if (n) { [cx, cy] = n; why = S.canPlace(g, cx, cy); } }
  if (!why || ['blocks', 'creep', 'sealed'].includes(why)) {
    const prev = sel && sel.kind === 'cell' ? sel.type : null;
    sel = { kind: 'cell', cx, cy, type: null, why };
    view.setGhost(null); sheetSig = '';
    const list = choices();
    let want = prev || (g.board.kind === 'maze' ? lastType : null) || (list.length === 1 ? list[0].id : null);
    if (!list.some((d) => d.id === want)) want = null;
    if (want) setPreview(want);
    else if (!why && list.length) { const [gx, gy] = cellCenter(cx, cy); view.setGhost(list[0].id, gx, gy); }          // no tower chosen yet: a see-through one stands on the square so the choice is unmistakable
    if (why) toast(WHY[why]);
    else if (g.board.kind === 'maze') sel.route = mazeRoute(g.board, [cx, cy]);
    snd.play('move');
  } else {
    if (sel) closeSheet();
    if (why === 'lane') toast(WHY.lane);
  }
});
addEventListener('keydown', (e) => {
  if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (modal && modal.kind !== 'end' && modal.kind !== 'title') { closeModal(); paused = false; } else { armed = null; closeSheet(); } return; }
  if (modal) return;
  const t = sel && sel.kind === 'tower' ? S.towerById(g, sel.id) : null;
  if (/^[1-9]$/.test(k)) {
    const d = choices()[+k - 1];
    if (!d) return;
    if (sel && sel.kind === 'cell') setPreview(d.id); else { armed = d.id; toast(`${T.towerName(d)}: click the grass`); }
  }
  else if (k === 'enter' && sel && sel.kind === 'cell' && sel.type) confirmBuild();
  else if (k === ' ') { e.preventDefault(); paused = !paused; toast(paused ? 'Paused' : 'Go'); }
  else if (k === 'f') { speed = speed % 3 + 1; hudSig = ''; }
  else if (k === 'n') cmd({ c: 'call' });
  else if (t && k === 's') { if (cmd({ c: 'sell', id: t.id }).ok) { snd.play('sell'); closeSheet(); } }
  else if (t && k === 't') cmd({ c: 'mode', id: t.id, mode: S.TARGET_MODES[(S.TARGET_MODES.indexOf(t.mode) + 1) % 6] });
  else if (t && 'qwer'.includes(k)) {
    const up = [...document.querySelectorAll('#sheet [data-up]')][('qwer').indexOf(k)];
    if (up) up.click();
  }
});

// ------------------------------------------------------------------ events and the loop
function drainEvents() {
  if (!g) return;
  const evs = g.events; g.events = [];
  for (const ev of evs) {
    view.event(ev, g);
    switch (ev.e) {
      case 'shot': snd.play(S.TOWER[S.towerById(g, ev.src)?.type]?.splash ? 'cannon' : 'bow'); break;
      case 'hit': snd.play('hit'); break;
      case 'splash': snd.play('boom'); break;
      case 'die': if (ev.type === 'thief') snd.coinBurst(); else if (ev.gold) snd.play('coin'); break;
      case 'call': toast(`+${ev.bonus} gold for calling the wave early`); break;
      case 'leak': snd.leak(ev); { const l = document.querySelector('.stat.lives'); if (l) { l.classList.remove('hit'); void l.offsetWidth; l.classList.add('hit'); } } break;
      case 'incoming': if (g.opts.guide) view.incoming(ev); break;
      case 'choice': if (!modal) perkPicker(); break;
      case 'wave': snd.play('wave'); snd.setMusic('musicBattle'); break;
      case 'break': snd.setMusic('musicBuild'); store.set({ ...g, events: [] }); break;
      case 'stuck': toast('An enemy was stuck and jumped ahead'); break;
      case 'pick': if (!g.opts.random) toast('New element pick'); break;
      case 'element': toast(`${T.EL_NAME[ev.el]} level ${ev.level}`); break;
      case 'essence': toast('+1 essence'); break;
      case 'win': store.set(null); paused = false; setTimeout(() => { if (g && g.won) endScreen(true); }, 900); break;
      case 'lost': store.set(null); closeSheet(); setTimeout(() => { if (g && g.phase === 'lost') endScreen(false); }, 900); break;
    }
  }
}

function overlay(x, { ring, quad }) {
  if (sel && sel.kind === 'cell') {
    const [wx, wy] = cellCenter(sel.cx, sel.cy), bad = sel.why;
    quad(wx, wy, 80, bad ? '#ff5b4a' : '#fff3c0', bad ? 'rgba(255,70,50,.25)' : 'rgba(255,233,168,.3)', 4.5 + Math.sin(performance.now() / 160) * 1.5);      // the chosen square: a thick pulsing frame
    if (sel.type) ring(wx, wy, S.TOWER[sel.type].range + S.TOWER_RADIUS, 'rgba(255,233,168,.95)', 'rgba(255,233,168,.10)', 2, [7, 5]);
  } else if (sel && sel.kind === 'tower') {
    const t = S.towerById(g, sel.id);
    if (t) {
      quad(t.x, t.y, 80, '#ffe9a8', null);
      ring(t.x, t.y, S.rangeOf(g, t) + S.TOWER_RADIUS, 'rgba(255,233,168,.95)', 'rgba(255,233,168,.10)', 2, [7, 5]);
      if (t.ground) ring(t.ground[0], t.ground[1], 70, '#ff8a3a', 'rgba(255,138,58,.25)');
    }
  }
  // what is coming, shown at the portal (WAV-12)
  if (g.phase === 'break') {
    const info = S.waveInfo(g, g.wave + 1), [px, py] = view.screen(...portalPoint(), 1.55);
    const s = `${T.EL_MARK[info.armor]} ${T.EL_NAME[info.armor]}`;
    x.font = '700 13px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = x.measureText(s).width + 16, tx = Math.max(w / 2 + 4, Math.min(view.w - w / 2 - 4, px));
    x.fillStyle = 'rgba(24,17,8,.86)'; x.fillRect(tx - w / 2, py - 11, w, 22);
    x.strokeStyle = '#8d6a2c'; x.lineWidth = 1.5; x.strokeRect(tx - w / 2, py - 11, w, 22);
    x.fillStyle = T.EL_COLOR[info.armor]; x.fillText(s, tx, py);
  }
  if (g.board.kind === 'maze') {
    const key = g.board.ver + '|' + g.opts.seed;
    if (key !== routeKey) { routeKey = key; route = mazeRoute(g.board); }
    const line = (pts, color, width, dash) => {
      x.beginPath();
      pts.forEach(([wx, wy], i) => { const [px, py] = view.screen(wx, wy); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
      x.strokeStyle = color; x.lineWidth = width; x.lineJoin = 'round'; x.setLineDash(dash); x.stroke(); x.setLineDash([]);
    };
    line(route.pts, 'rgba(150, 100, 45, .5)', 9, []);
    line(route.pts, 'rgba(255, 233, 168, .75)', 1.5, [5, 6]);
    if (sel && sel.kind === 'cell' && sel.route) line(sel.route.pts, 'rgba(255, 170, 60, .95)', 2.5, []);
    x.font = '700 11px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    g.board.points.forEach(([wx, wy], i) => {
      if (i === 0) return;
      const [px, py] = view.screen(wx, wy), r = 10;
      x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r, py); x.lineTo(px, py + r); x.lineTo(px - r, py); x.closePath();
      x.fillStyle = 'rgba(24, 17, 8, .88)'; x.fill(); x.strokeStyle = '#d9a93a'; x.lineWidth = 1.5; x.stroke();
      x.fillStyle = '#ffe9a8'; x.fillText(String(i), px, py + 1);
    });
  }
}
function portalPoint() {
  const b = g.board;
  return b.kind === 'maze' ? b.points[0] : [(b.portal[0] + 0.5) * b.tile, (b.portal[1] + 0.5) * b.tile];
}

// A gauge with a tower or a foe behind it fades to 35% so nothing disappears under it (a tall tower on the top row, a creep on the road under the panel).
let fadeAt = 0;
function fadeGauges(now) {
  if (now - fadeAt < 120 || !g) return; fadeAt = now;
  const els = [...document.querySelectorAll('#top .stat, #bMenu, #bCall')]      // the countdown plate (#nextInfo) never fades: it is the one thing that says what is coming
    .filter((e) => !e.closest('[hidden]') && e.offsetParent);
  const rects = els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const pts = [];
  for (const t of g.towers) for (const y of [0, 1, 2, TOWER_H(t)]) pts.push(view.screen(t.x, t.y, y));
  for (const c of g.creeps) if (!c.dead && !c.gone && c.hp > 0) pts.push(view.screen(c.x, c.y, 0.4));
  const hit = new Set(behindRects(rects, pts, 8));
  els.forEach((e, i) => e.classList.toggle('faded', hit.has(i)));
}
const TOWER_H = (t) => (S.TOWER[t.type].tier >= 3 ? 3.4 : 2.6);          // roughly how high a tower of that level stands (scene units)
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (g && !paused && !(modal && (modal.kind === 'pick' || modal.kind === 'menu' || modal.kind === 'perk' || modal.kind === 'end'))) {      // 'end': no wave may start behind the win window
    hurrying = S.tailHurry(g);
    acc += dt * (hurrying ? Math.max(speed, S.TAIL_SPEED) : speed);
    let n = 0;
    while (acc >= S.DT && n++ < 12) { S.step(g); acc -= S.DT; }
    if (n >= 12) acc = 0;
    drainEvents();
  }
  if (g) { hud(); sheet(); view.sheetOpen = !$('#sheet').hidden; view.sync(g, paused ? 0 : dt, speed); fadeGauges(now); }
  else view.cam.updateMatrixWorld();
  view.draw(g, { overlay });
}

function layout() {
  const w = innerWidth, h = innerHeight, wide = w > h * 1.05;
  document.body.classList.toggle('wide', wide);
  view.resize(w, h, wide ? { top: 62, bottom: 56, left: 8, right: 8 } : { top: 126, bottom: 62, left: 4, right: 4 });
}
addEventListener('resize', layout);
addEventListener('pointerdown', () => { view.touching = true; }, true);                 // the boss camera pull never moves the view under a finger
for (const t of ['pointerup', 'pointercancel', 'blur', 'pagehide', 'orientationchange']) addEventListener(t, () => { view.touching = false; }, true);   // blur etc: a finger lost to an app switch sends no pointerup
// Leaving the app (a call, another app, a locked phone) pauses the game AND shows the Paused card, so coming back there is something to tap; Resume always goes on.
function autoPause() { if (g && g.phase !== 'lost' && g.phase !== 'done' && !modal) menu(); }          // a window that is already open (title, choices, the menu itself) keeps the game still on its own
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
addEventListener('pagehide', autoPause);

buildHud();
layout();
// the frames of the menu come first, or a first visit shows bare black boxes (B138); at most 3 s, a lost picture never stops the game
const frames = Promise.race([Promise.all(['panel', 'btn', 'btn_pressed', 'btn_hover'].map((n) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = new URL(`../assets/ui/${n}.webp`, import.meta.url).href; }))), new Promise((ok) => setTimeout(ok, 3000))]);
view.load((p) => { $('#loadbar').style.width = Math.round(p * 100) + '%'; }).then(() => frames).then(() => {
  $('#loading').remove();
  view.setBoard(S.newGame().board);
  if (SHORT || TEST_WAVE) start(null); else if (DEMO) { start(null); demoNewbie(); } else title();
  requestAnimationFrame(frame);
  // Test hook: where to tap. Every rect is {x, y, w, h} in CSS px: x,y is the CENTRE, w,h the size. See ogtd/TEST_HOOKS.md.
  const box = (r) => ({ x: Math.round((r.left + r.width / 2) * 10) / 10, y: Math.round((r.top + r.height / 2) * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 });
  const domBox = (e) => { const o = box(e.getBoundingClientRect()); o.visible = !!e.offsetParent && !e.closest('[hidden]'); o.disabled = !!e.disabled || e.classList.contains('locked'); o.text = (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40); return o; };
  function tapTargets() {
    const out = { w: innerWidth, h: innerHeight, phase: g && g.phase, cells: [], towers: [], sheet: { open: false } };
    if (!g) return out;
    const b = g.board, fx = $('#fx');
    const pathPts = []; for (const l of b.legs) for (let d = 0; d < l.len; d += 40) { const k = d / l.len; pathPts.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); }
    for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
      if (S.canPlace(g, cx, cy)) continue;                                   // free grass only
      const c = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => view.screen((cx + i) * b.tile, (cy + j) * b.tile));
      const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]), m = view.screen((cx + 0.5) * b.tile, (cy + 0.5) * b.tile);
      const o = { cx, cy, x: Math.round(m[0] * 10) / 10, y: Math.round(m[1] * 10) / 10, w: Math.round((Math.max(...xs) - Math.min(...xs)) * 10) / 10, h: Math.round((Math.max(...ys) - Math.min(...ys)) * 10) / 10 };
      const top = document.elementFromPoint(o.x, o.y); o.hit = !!top && (top === fx || fx.contains(top));   // true when a tap there reaches the board
      const wx = (cx + 0.5) * b.tile, wy = (cy + 0.5) * b.tile; o.score = pathPts.reduce((n, [px, py]) => n + ((px - wx) ** 2 + (py - wy) ** 2 < 480 * 480 ? 1 : 0), 0);   // how much of the road a tower here covers
      out.cells.push(o);
    }
    const [ax, ay] = view.screen(0, 0), [bx, by] = view.screen(160, 0), tile = Math.hypot(bx - ax, by - ay);
    // good[]: the free squares worth building on, best cover first, never two next to each other and none under the bars: pick from here, not from cells[0] (that is a corner of the field)
    out.good = []; for (const c of out.cells.filter((q) => q.hit && q.y > 130 && q.y < innerHeight - 70).sort((p, q) => q.score - p.score)) if (out.good.length < 12 && out.good.every((d) => Math.abs(d.cx - c.cx) > 1 || Math.abs(d.cy - c.cy) > 1)) out.good.push(c);
    for (const t of g.towers) { const [x, y] = view.screen(t.x, t.y, 0.45); out.towers.push({ id: t.id, type: t.type, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w: Math.round(tile * 1.1 * 10) / 10, h: Math.round(tile * 1.1 * 10) / 10 }); }
    out.hud = { speed: domBox($('#bSpeed')), call: domBox($('#bCall')), perk: domBox($('#bPerk')), elements: domBox($('#bElems')), menu: domBox($('#bMenu')) };
    out.modal = modal ? { kind: modal.kind, cards: [...modal.wrap.querySelectorAll('.perkcard')].map((e) => Object.assign({ id: e.dataset.perk }, domBox(e))), buttons: [...modal.wrap.querySelectorAll('.btn')].map(domBox) } : null;
    const sh = $('#sheet');
    if (!sh.hidden && sel) {
      const sg = out.sheet; sg.open = true; sg.kind = sel.kind; sg.rect = box(sh.getBoundingClientRect());
      const cl = sh.querySelector('.close'); if (cl) sg.close = domBox(cl);
      if (sel.kind === 'cell') {
        sg.cell = [sel.cx, sel.cy]; sg.chosen = sel.type || null;
        sg.cards = [...sh.querySelectorAll('.card[data-tower]')].map((e) => Object.assign({ id: e.dataset.tower, beat: e.dataset.beat === '1' }, domBox(e)));   // the tower cards: tap one to preview, tap again (or Build) to buy
        const bb = $('#bBuild'); if (bb) sg.build = domBox(bb);
      } else {
        sg.towerId = sel.id;
        sg.upgrades = [...sh.querySelectorAll('.card[data-up]')].map((e) => Object.assign({ id: e.dataset.up, beat: e.dataset.beat === '1' }, domBox(e)));      // UPGRADE cards: one tap buys
        const by = (re) => [...sh.querySelectorAll('.btn')].filter((e) => re.test(e.textContent)).map(domBox)[0];
        sg.sell = by(/^Sell/); sg.target = by(/^Target/); sg.aim = by(/Hold a spot|Stop holding|Choose who|Helping/); sg.cancel = by(/^Cancel/);
      }
    }
    return out;
  }
  window.__ogtd = { tapTargets, drawSignFor: (a, n, cnt) => drawSign(waveSign(a, n), cnt), sounds: snd.soundLog, get g() { return g; }, get sel() { return sel; }, S, view, cmd, start, opts, setSpeed(v) { speed = v; }, pause(v) { paused = v; }, closeModal, advance(secs) { for (let i = 0; i < secs * S.HZ; i++) { S.step(g); if (i % 30 === 0) drainEvents(); } drainEvents(); } };
}).catch((e) => { $('#loading p').textContent = 'Could not load the game: ' + e.message; console.error(e); });
