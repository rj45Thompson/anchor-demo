// OPENARENA: loads the engine and one arena, starts a match against bots, and gives a phone a stick, a look zone and four buttons.
// Everything goes to the engine as its own console commands (window.quake3, see engine/README.txt): no keys are faked.
'use strict';
const $ = (id) => document.getElementById(id), D = document, Q = new URLSearchParams(location.search);
// flags: an arena for two teams. Its two places are where the flags stand, and data/<arena>.json is its way map (see route.js)
const MAPS = {oa_rpg3dm2: {name: 'THE BASE'}, wrackdm17: {name: 'OVER THE MOON'}, ps9ctf: {name: 'CAPTURE THE FLAG', flags: {red: [-3264, -128, 96], blue: [576, -128, 96]}}};
const BOTS = ['Skelebot', 'Sarge', 'Grunt', 'Metalbot', 'S_Marine', 'Andriy', 'Grism'];
const KILLS = 10, FOES = 3, FLAGS = 3, RIVAL = 1.1;   // on EASY there are six foes, so that somebody is always near, and one of them, the RIVAL, plays a little better and can win
// the flag arena has five fighters to share out: on EASY three better ones are with you against two, else two are with you against three
const teams = () => skill === '1' ? {mates: 3, theirs: '1', ours: '4'} : {mates: 2, theirs: skill, ours: skill};
const keep = {get: (k, d) => { try { return localStorage.getItem('openarena.' + k) || d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('openarena.' + k, v); } catch { /* not kept */ } }};
let map = MAPS[Q.get('arena')] ? Q.get('arena') : keep.get('map', 'oa_rpg3dm2'), skill = keep.get('skill', '1');
if (!MAPS[map]) map = 'oa_rpg3dm2';
if (!['1', '3', '5'].includes(skill)) skill = '1';
let muted = false; try { muted = localStorage.getItem('classics.muted') === '1'; } catch { /* sound on */ }
let loading = false, playing = false, paused = false, over = false, touch = false;
const cmd = (s) => window.quake3.command(s);
const view = () => window.quake3.peek().cl;

// ---------- the first screen ----------
function chosen() {
  for (const b of D.querySelectorAll('.card')) b.setAttribute('aria-pressed', b.dataset.map === map);
  for (const b of D.querySelectorAll('[data-skill]')) b.setAttribute('aria-pressed', b.dataset.skill === skill);
}
for (const b of D.querySelectorAll('.card')) b.addEventListener('click', () => { map = b.dataset.map; keep.set('map', map); chosen(); });
for (const b of D.querySelectorAll('[data-skill]')) b.addEventListener('click', () => { skill = b.dataset.skill; keep.set('skill', skill); chosen(); });
chosen();

// ---------- loading ----------
function say(text, part, bad) { $('status').hidden = !text; $('status').classList.toggle('bad', !!bad); $('status').firstElementChild.textContent = text || ''; if (part !== undefined) $('status').querySelector('i').style.width = Math.round(part * 100) + '%'; }
async function get(file, size, step) {
  const r = await fetch(`data/${file}?v=${size}`);   // the size in the name: an older copy in the browser's store is never taken for the new one
  if (!r.ok) throw new Error(file + ' ' + r.status);
  if (!r.body) { const b = await r.arrayBuffer(); step(b.byteLength); return b; }
  const out = [], reader = r.body.getReader(); let n = 0;
  for (;;) { const {done, value} = await reader.read(); if (done) break; out.push(value); n += value.length; step(value.length); }
  if (n !== size) throw new Error(file + ' is not whole');
  const all = new Uint8Array(n); let at = 0; for (const c of out) { all.set(c, at); at += c.length; }
  return all.buffer;
}
const script = (src) => new Promise((ok, no) => { const s = D.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); D.head.append(s); });
const until = (f, ms) => new Promise((ok, no) => { const t = performance.now(); (function go() { let v; try { v = f(); } catch { /* not yet */ } if (v) ok(v); else if (performance.now() - t > ms) no(new Error('the arena did not start')); else setTimeout(go, 60); })(); });
// what the keys do, and a clear, bright picture. The engine reads it like a player's own settings file
const CONFIG = `unbindall
bind w +forward
bind s +back
bind a +moveleft
bind d +moveright
bind UPARROW +forward
bind DOWNARROW +back
bind LEFTARROW +left
bind RIGHTARROW +right
bind SPACE +moveup
bind c +movedown
bind SHIFT +speed
bind CTRL +attack
bind MOUSE1 +attack
bind MOUSE2 +zoom
bind MWHEELUP weapprev
bind MWHEELDOWN weapnext
bind e weapnext
bind q weapprev
bind TAB +scores
${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `bind ${n} "weapon ${n}"`).join('\n')}
seta com_introPlayed 1
seta name YOU
seta model sarge
seta headmodel sarge
seta cg_autoswitch 1
seta cg_lagometer 0
seta cg_drawCrosshair 6
seta cg_crosshairSize 28
seta cg_drawFPS 0
seta cg_fov 95
seta cg_deferPlayers 0
seta cg_drawAttacker 0
seta cg_drawStatus 0
seta con_notifytime 0
seta cg_drawCrosshairNames 0
seta cg_drawAmmoWarning 0
seta r_mapOverBrightBits 3
seta cg_drawTeamOverlay 0
seta sensitivity 4
seta cl_mouseAccel 0
seta cl_allowDownload 0
seta s_musicvolume 0.35
seta r_picmip 0
seta r_gamma 1.75
seta com_maxfps 0
`;
async function start() {
  if (loading) return; loading = true;
  const name = MAPS[map].name, team = !!MAPS[map].flags; $('intro').hidden = true; say('Loading ' + name, 0);
  try {
    const sizes = await (await fetch('data/sizes.json', {cache: 'no-cache'})).json(), files = ['base.pk3', ...(team ? [] : ['fight.pk3']), map + '.pk3'], total = files.reduce((n, f) => n + sizes[f], 0);
    let got = 0; const step = (n) => { got += n; say(`Loading ${name}: ${(got / 1e6).toFixed(0)} of ${(total / 1e6).toFixed(0)} MB`, got / total); };
    const [, ...data] = await Promise.all([script('engine/quake3.js?v=2'), ...files.map((f) => get(f, sizes[f], step)), team && Flags.load(map, MAPS[map].flags)]);
    // a phone's full pixel count is more than this game needs: at most 1.5 pixels a point
    const dpr = Math.min(devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.5 : 2); try { Object.defineProperty(window, 'devicePixelRatio', {configurable: true, get: () => dpr}); } catch { /* as it is */ }
    say('Starting ' + name, 1);
    await new Promise((r) => setTimeout(r, 60));
    await new Promise((ok) => embedQuake3({container: 'game', gameFiles: files.map((file, i) => ({name: file, data: data[i]})), profileFile: new TextEncoder().encode(CONFIG).buffer, soundEnabled: !muted, soundVolume: 0.7, cbStarted: ok}));
    cmd(`set g_gametype ${team ? 4 : 0};set sv_pure 0;set bot_nochat 1;set g_spSkill ${skill};set sv_maxclients 8;set timelimit 10;set fraglimit ${team ? 0 : KILLS};set capturelimit ${FLAGS};map ${map}`);
    await until(() => view().snap.valid, 60000);
    const names = pick(team ? 5 : skill === '1' ? 6 : FOES), t = teams();
    if (team) cmd('team red');
    // one after the other: all at once they appear inside each other, somebody is crushed, and you may get a point for standing there
    names.forEach((b, i) => cmd(`addbot ${b} ${team ? i < t.mates ? t.ours + ' red' : t.theirs + ' blue' : (skill === '1' && !i ? RIVAL : skill) + ' free'} ${200 + i * 800}`));
    playing = true; say(''); medals();
    // fighters stand out from the walls: their own light is turned up
    window.quake3.set('r_ambientScale', '2.2'); window.quake3.set('r_directedScale', '1.6'); window.quake3.set('con_notifytime', '0');
    $('top').hidden = false; if (matchMedia('(pointer:coarse)').matches) showPad(); else lock();
    window.focus(); requestAnimationFrame(tick);
  } catch (e) { console.error(e); say('The game did not start. Check your connection and load this page again.', 0, true); }
}
function pick(n) { const a = BOTS.filter((b) => !MAPS[map].flags || !/Grunt|Marine/.test(b));   // the marines' red and blue coats are 6 MB: not in the flag arena
  for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }
$('start').addEventListener('click', start);

// ---------- the match ----------
let endAt = 0;
function tick() {
  requestAnimationFrame(tick);
  const s = view().snap, p = s.ps;
  if (!s.valid) return;
  const end = p.pm_type === 5;
  if (end && !over) { over = true; endAt = performance.now(); letGo(); $('pad').hidden = true; if (D.pointerLockElement) D.exitPointerLock(); }
  if (end && $('over').hidden && performance.now() - endAt > 1500) {
    Board.fill($('overTable')); $('overHead').textContent = Board.verdict(p);
    $('other').textContent = MAPS[otherMap()].name; $('over').hidden = false; D.body.classList.add('ended');
  }
  if (!end && over) { over = false; $('over').hidden = true; D.body.classList.remove('ended'); if (touch) $('pad').hidden = false; }
  const now = performance.now();
  if (stickId !== null || looks.size || held.size) lastTouch = now;
  if (!paused && !over) Aim.step(s, p, now, {last: lastTouch, fire: firing, walk: stickId !== null, look: looks.size > 0, nod});
  Board.draw(p, !end); if (MAPS[map].flags) Flags.draw(p, !end && !paused);
  Aim.draw(s, p, !end && !paused, !!MAPS[map].flags);
}
const otherMap = () => { const all = Object.keys(MAPS); return all[(all.indexOf(map) + 1) % all.length]; };   // the next one round
$('again').addEventListener('click', () => { $('over').hidden = true; cmd('map_restart 0'); lock(); });
$('other').addEventListener('click', () => { keep.set('map', otherMap()); location.replace(location.pathname + '?go=1&arena=' + otherMap()); });
$('quit').addEventListener('click', () => location.replace(location.pathname));

// where the living fighters are that the engine is showing. It keeps what it is shown as rows of 52 numbers: 0 number, 1 kind (1 = a fighter), 2 flags (1 = dead), 6 to 8 place
function foes(s, p) {
  const {ints, floats} = view().parseEntities, rows = ints.length / 52, out = [];
  for (let i = 0; i < s.numEntities; i++) { const a = (s.parseEntitiesNum + i) % rows * 52; if (ints[a + 1] === 1 && ints[a] !== p.clientNum && !(ints[a + 2] & 1) && !Board.friend(ints[a], p)) out.push([floats[a + 6], floats[a + 7], floats[a + 8], ints[a]]); }
  return out;
}
const wrap = (a) => ((a + 540) % 360 + 360) % 360 - 180, clamp = (v, m) => Math.max(-m, Math.min(m, v));
const DEG = 1 / (4 * 0.022);   // one degree of turning in mouse steps: sensitivity 4, m_yaw 0.022
let restX = 0, restY = 0;
// the engine turns less in a flat picture and more in a tall one (its own factor for the height of the view): `real` takes that out, so a degree is a degree
const real = () => 1 / Math.max(0.1, view().cgameSensitivity || 1), zooming = () => held.has($('bZoom'));
function turn(left, down) { restX -= left * DEG; restY += down * DEG; const x = Math.trunc(restX), y = Math.trunc(restY); restX -= x; restY -= y; if (x || y) window.quake3.look(x, y); }

// ---------- pause and sound ----------
function lock() { if (touch) return; const c = D.querySelector('#game canvas'); try { const r = c && c.requestPointerLock && c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* the next click does it */ } }
// the engine itself would only take the mouse at the second click
$('game').addEventListener('mousedown', () => { if (playing && !paused && !over && !D.pointerLockElement) lock(); });
function setPaused(on) {
  if (!playing || over || on === paused) return;
  paused = on; letGo(); window.quake3.set('cl_paused', on ? '1' : '0');
  $('paused').hidden = !on; $('pad').hidden = on || !touch;
  if (on) { if (D.pointerLockElement) D.exitPointerLock(); $('resume').focus({preventScroll: true}); } else { D.activeElement?.blur(); lock(); }
}
$('pause').addEventListener('click', (e) => { e.currentTarget.blur(); setPaused(!paused); });
$('resume').addEventListener('click', () => setPaused(false));
D.addEventListener('visibilitychange', () => { if (D.hidden) setPaused(true); });
let locked = false;
D.addEventListener('pointerlockchange', () => { const on = !!D.pointerLockElement; if (locked && !on && !over) setPaused(true); locked = on; });
// the game's own menu and console stay shut: Esc is our pause. This listener is older than the engine's, so it comes first
addEventListener('keydown', (e) => {
  if (!playing) return;
  const esc = e.key === 'Escape';
  if (esc || e.code === 'Backquote' || /^F\d/.test(e.key) || paused || over) { e.stopImmediatePropagation(); if (esc) { e.preventDefault(); if (!e.repeat) setPaused(!paused); } }
}, true);
const soundText = () => { $('mute').textContent = muted ? 'SOUND OFF' : 'SOUND ON'; };
soundText();
$('mute').addEventListener('click', (e) => { e.currentTarget.blur(); muted = !muted; try { localStorage.setItem('classics.muted', muted ? '1' : ''); } catch { /* not kept */ } window.toggleSoundQuake3(); soundText(); });
D.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- touch ----------
let firing = false, stickId = null, ways = '', nod = 0, lastShot = 0, lastTouch = -1e9;
const looks = new Map(), held = new Map();
function showPad() { touch = true; D.body.classList.add('touch'); $('pad').hidden = paused || over; }
// upright the engine's row of medals lies under our plates: it is left out there
const medals = () => { if (playing) window.quake3.set('cg_drawRewards', innerHeight > innerWidth ? '0' : '1'); };
addEventListener('resize', medals);
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && playing && !touch) showPad(); }, true);
const OFF = {f: '-forward', b: '-back', l: '-moveleft', r: '-moveright'}, ON = {f: '+forward', b: '+back', l: '+moveleft', r: '+moveright'};
function walk(now) { for (const w of 'fblr') { const a = ways.includes(w), b = now.includes(w); if (a !== b) cmd(b ? ON[w] : OFF[w]); } ways = now; }
function moveStick(e) {
  const r = $('stick').getBoundingClientRect(), R = r.width * 0.36; let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; const d = Math.hypot(x, y);
  let w = ''; if (d > R * 0.3) { const a = Math.atan2(y, x) * 57.2958, near = (c) => Math.abs(wrap(a - c)) < 67.5; w = (near(-90) ? 'f' : '') + (near(90) ? 'b' : '') + (near(180) ? 'l' : '') + (near(0) ? 'r' : ''); }
  if (d > R) { x *= R / d; y *= R / d; }
  $('stick').firstElementChild.style.transform = `translate(${x}px,${y}px)`; walk(w);
}
const zone = $('stickzone');
zone.addEventListener('pointerdown', (e) => { e.preventDefault(); if (stickId !== null) return; stickId = e.pointerId; zone.setPointerCapture(stickId); moveStick(e); });
zone.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
const stickUp = (e) => { if (e && e.pointerId !== stickId) return; stickId = null; walk(''); $('stick').firstElementChild.style.transform = ''; };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, stickUp);

function lookOn(el) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); looks.set(e.pointerId, [e.clientX, e.clientY]); });
  el.addEventListener('pointermove', (e) => {
    const l = looks.get(e.pointerId); if (!l) return; const dx = e.clientX - l[0], dy = e.clientY - l[1]; l[0] = e.clientX; l[1] = e.clientY;
    const quick = 1 + Math.min(1.2, Math.abs(dx) / 26);   // a flick to the side turns further than a slow drag
    // up and down is the same at every speed, or a quick stroke down and a slow one back would leave you looking at the floor. A stroke to the side that slips a little is not a look down
    const hold = Aim.stick() * (zooming() ? 1 : 0.72 * real()),   // the same stroke turns as far upright as sideways
       down = Math.abs(dy) < Math.abs(dx) * 0.5 ? 0 : dy * 0.24 * hold; if (down) nod = performance.now();
    // and the last part of the way to the floor or the sky is heavy
    const at = wrap(view().snap.ps.viewangles[0]); turn(-dx * 0.32 * quick * hold, down * at > 0 ? down * Math.max(0.2, Math.min(1, 1.6 - Math.abs(at) / 40)) : down);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => looks.delete(e.pointerId));
}
lookOn($('lookzone'));
for (const b of D.querySelectorAll('#pad button')) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (held.has(b)) return; held.set(b, e.pointerId); b.classList.add('on'); if (b.id === 'bFire') { firing = true; clearTimeout(lastShot); } cmd(b.dataset.on); });
  const up = (e) => { if (held.get(b) !== e.pointerId) return;
    const keep = b.id === 'bFire' && !paused && !over ? Aim.keep() : 0;
    if (keep) { held.delete(b); b.classList.remove('on'); clearTimeout(lastShot); lastShot = setTimeout(() => { if (!held.has(b)) release(b); }, keep * 1000); } else release(b); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, up);
  if (b.dataset.look !== undefined) lookOn(b);
}
function release(b) { held.delete(b); b.classList.remove('on'); if (b.dataset.off) cmd(b.dataset.off); if (b.id === 'bFire') { firing = false; Aim.stop(); } }
function letGo() { clearTimeout(lastShot); firing = false; Aim.stop(); for (const b of [...held.keys()]) release(b); stickId = null; if (ways) walk(''); $('stick').firstElementChild.style.transform = ''; looks.clear(); cmd('-attack;-zoom;-forward;-back;-moveleft;-moveright;-moveup;-movedown'); }
addEventListener('blur', () => { if (playing) letGo(); });
// a second finger gets no click of its own: the top buttons answer to the lift
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) e.target.closest?.('#pause,#mute,.sheet button')?.click(); }, true);

if (Q.get('go') === '1') { history.replaceState(null, '', location.pathname); start(); }

// for the browser check
window.__arena = {help: () => Aim.help(), aim: () => Aim.target(), own: () => Aim.own(), looks: () => looks.size, flags: () => Flags.state(), foes: () => { const s = view().snap; return foes(s, s.ps); }, state: () => { const p = playing ? view().snap.ps : null; return {playing, paused, over, touch, muted, map, skill, ways, firing, health: p?.stats[0], kills: p?.persistant[0], place: p ? (p.persistant[2] & 0x3fff) + 1 : 0, origin: p ? [...p.origin] : null, angles: p ? [...p.viewangles] : null, gun: p?.weapon}; }};
