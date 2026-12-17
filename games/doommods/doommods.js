// DOOM MODS: Dwasm (a WebAssembly build of PrBoom+, GPL-2.0, see engine/ and LICENCE.txt) running Freedoom, with a mod picked on the start
// screen. Touch controls, pause, full screen and CLOSE follow games/dos/player.js. SPDX-License-Identifier: GPL-2.0-or-later
const HERE = new URL('./', import.meta.url).href;
const FD = {
  freedoom1: {name: 'freedoom1.wad', url: 'freedoom/freedoom1.wad.gz', sha: '7323bcc168c5a45ff10749b339960e98314740a734c30d4b9f3337001f9e703d', mb: 10.5},
  freedoom2: {name: 'freedoom2.wad', url: 'freedoom/freedoom2.wad.gz', sha: 'a8772e088847032510d97ba2312406a6998f21cbab44d4ff10696faa9c0ecd4b', mb: 11.1},
};
// base: the Freedoom game the mod plays on. extra: the mod's own file(s).
export const MODS = [
  {id: 'none2', name: 'No mod: Freedoom Phase 2', base: 'freedoom2', extra: [],
    about: 'The plain game: 32 maps in the style of Doom II, new art and music. BSD licence.'},
  {id: 'none1', name: 'No mod: Freedoom Phase 1', base: 'freedoom1', extra: [],
    about: 'The plain game: four episodes in the style of Doom, new art and music. BSD licence.'},
  {id: 'harmony', name: 'Harmony', base: 'freedoom2', mb: 7.7,
    extra: [{name: 'HarmonyC.wad', url: 'mods/harmony/HarmonyC.wad.gz', sha: 'bed92c305ab125b59710904a1b103e6d8e8f4d6e555e1f550bec9ff8b0ac2947'}],
    about: 'A total conversion: you are Harmony, 13 maps, 9 new enemies, 7 new weapons, new music. By Thomas van der Velden (Rabotik.com). CC BY-NC-SA 4.0.'},
  {id: 'rekkr', name: 'REKKR', base: 'freedoom1', mb: 15.1,
    extra: [{name: 'REKKR.wad', url: 'mods/rekkr/REKKR.wad.gz', sha: 'fadf0b0ddb492c56e19ba5f56c8ac2e77413f287e8436cbcab31f2d41d7e9b0f'}],
    about: 'A Viking-fantasy total conversion: 36 maps, new weapons, monsters, sounds and music. By Revae and many mappers. CC BY-NC 4.0. Heavier: about 42 MB in memory.'},
];

// the keys Dwasm's PrBoom+ reads (its defaults): arrows move and turn, ctrl fires, space uses, a and d strafe, shift runs
const KEYS = {up: ['ArrowUp', 38], down: ['ArrowDown', 40], left: ['ArrowLeft', 37], right: ['ArrowRight', 39], fire: ['ControlLeft', 17], use: ['Space', 32],
  strafeL: ['KeyA', 65], strafeR: ['KeyD', 68], run: ['ShiftLeft', 16], map: ['Tab', 9], esc: ['Escape', 27], enter: ['Enter', 13], y: ['KeyY', 89], n: ['KeyN', 78], pause: ['Pause', 19]};

const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; };
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// ---------- the page ----------
const canvas = el('canvas', {id: 'canvas', width: '640', height: '480', 'aria-label': 'DOOM MODS', tabindex: '-1'});
canvas.id = 'screen';
const stage = el('div', {id: 'stage'}, canvas);
const status = el('div', {id: 'status', hidden: ''});
const playBtn = el('button', {id: 'start', type: 'button'}, 'PLAY');
const list = el('div', {id: 'mods', role: 'radiogroup'});
for (const [i, m] of MODS.entries()) {
  const size = m.mb ? ` (${m.mb} MB + ${FD[m.base].mb} MB game)` : ` (${FD[m.base].mb} MB)`;
  list.append(el('label', {}, el('input', {type: 'radio', name: 'mod', value: m.id, ...(i === 0 ? {checked: ''} : {})}),
    el('b', {}, m.name), el('span', {class: 'sz'}, size.trim()), el('small', {}, m.about)));
}
const byoIn = el('input', {type: 'file', id: 'byo-files', multiple: '', accept: '.wad,.deh,.bex'});
const byo = el('details', {id: 'byo'}, el('summary', {}, 'Bring your own file'),
  el('p', {}, 'The commercial Doom and Doom II data is not here. If you own it, pick DOOM.WAD or DOOM2.WAD (a game) and/or any .wad / .deh mods. The files stay on this device: they are read into this page and never uploaded. A game file you pick replaces the Freedoom one.'), byoIn);
const intro = el('div', {id: 'intro'},
  el('h1', {}, 'DOOM MODS'),
  el('p', {class: 'credit'}, 'Pick a mod, or none. The game is Freedoom, free to share; the engine is Dwasm (PrBoom+ in WebAssembly).'),
  el('p', {class: 'note'}, 'Content note: violent. Shooting, blood and gore, demonic imagery.'),
  list, playBtn, byo,
  el('p', {id: 'multi'}, 'Single player here. Two to four player games over the network are in the DOOM cabinet (the shareware game); this engine build has no network code yet.'),
  el('p', {class: 'tip'}, 'Turn your phone sideways for a bigger picture.'),
  el('p', {class: 'keys'}, 'Arrows move and turn · Ctrl fire · Space open · A D strafe · Shift run · 0 to 7 weapons · Tab map · Esc menu · Enter select · Pause pauses. Saves are kept in this browser.'),
  el('p', {class: 'legal'}, 'Licences and credits: ', el('a', {href: HERE + 'LICENCE.txt', target: '_blank', rel: 'noopener'}, 'LICENCE.txt'), ' · ',
    el('a', {href: HERE + 'engine/Dwasm-2.2.0-source.tar.gz'}, 'engine source (GPL-2.0)'), ' · ', el('a', {href: HERE + 'freedoom/COPYING.txt', target: '_blank', rel: 'noopener'}, 'Freedoom (BSD)')));
const dpad = el('div', {id: 'dpad'}, el('i', {class: 'u'}, '▲'), el('i', {class: 'l'}, '◀'), el('i', {class: 'r'}, '▶'), el('i', {class: 'd'}, '▼'));
const buttons = el('div', {id: 'buttons'}), menu = el('div', {id: 'menu'}), top = el('div', {id: 'top'});
const pauseBtn = el('button', {type: 'button', id: 'pause'}, 'PAUSE');
const muteBtn = el('button', {type: 'button', id: 'mute'}, 'SOUND ON');
const fullBtn = el('button', {type: 'button', id: 'full', class: 'key'}, 'FULL SCREEN');
const closeBtn = el('button', {type: 'button', id: 'close', class: 'key', hidden: ''}, '✕ CLOSE');
fullBtn.hidden = !document.fullscreenEnabled;
top.append(pauseBtn, muteBtn, fullBtn, closeBtn);
const turn = el('div', {id: 'turn'}, 'Turn your phone sideways for a bigger picture');
const paused = el('div', {id: 'paused', hidden: ''}, el('b', {}, 'PAUSED'), el('span', {}, 'tap or press a key to resume'));
const pad = el('div', {id: 'pad', hidden: ''}, dpad, buttons, menu);
document.body.append(stage, pad, top, turn, status, paused, intro);
top.hidden = true; stage.hidden = true;

let running = false, isPaused = false, ended = false, muted = localStorage.getItem('classics.muted') === '1';
const down = new Map(), sent = [], unlock = [];
function fire(type, name, target) {
  const [code, kc] = KEYS[name];
  (target || canvas).dispatchEvent(new KeyboardEvent(type, {code, key: code.replace(/^Key|Arrow|Left$/g, ''), keyCode: kc, which: kc, bubbles: true, cancelable: true}));
}
function press(name) {
  const n = down.get(name) || 0;
  down.set(name, n + 1);
  if (!n && running) { fire('keydown', name); sent.push(name); if (sent.length > 60) sent.shift(); }
}
function release(name) {
  const n = down.get(name);
  if (!n) return;
  if (n > 1) down.set(name, n - 1); else { down.delete(name); if (running) fire('keyup', name); }
}
function releaseAll() { unlock.forEach((f) => f()); for (const k of [...down.keys()]) { down.set(k, 1); release(k); } }
function wheel(dy) { canvas.dispatchEvent(new WheelEvent('wheel', {deltaY: dy, deltaMode: 0, bubbles: true, cancelable: true})); sent.push('wheel' + dy); }

// ---------- touch buttons ----------
const MIN_HOLD = 70;   // the game reads keys once a tick (35 a second)
function holdButton(label, parent, spec) {
  const b = el('button', {type: 'button', class: 'key ' + (spec.cls || ''), 'data-name': label}, label);
  parent.append(b);
  let held = null, since = 0, locked = false;
  if (spec.toggle) unlock.push(() => { locked = false; b.classList.remove('on'); });
  const off = () => {
    if (!held) return;
    const keys = held; held = null;
    setTimeout(() => { keys.forEach(release); b.classList.remove('on'); }, Math.max(0, MIN_HOLD - (performance.now() - since)));
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (isPaused) return;
    if (spec.wheel) { wheel(spec.wheel); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 120); return; }
    if (spec.toggle) { locked = !locked; b.classList.toggle('on', locked); (locked ? press : release)(spec.keys[0]); return; }
    b.setPointerCapture(e.pointerId);
    off();
    held = spec.keys; since = performance.now();
    held.forEach(press);
    b.classList.add('on');
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
}
for (const [l, s] of [['FIRE', {keys: ['fire'], cls: 'big'}], ['USE', {keys: ['use']}], ['WEAPON', {wheel: -120}], ['STRAFE ▶', {keys: ['strafeR']}],
  ['◀ STRAFE', {keys: ['strafeL']}], ['RUN', {keys: ['run'], toggle: true}], ['MAP', {keys: ['map']}]]) holdButton(l, buttons, s);
for (const [l, s] of [['MENU', {keys: ['esc']}], ['OK', {keys: ['enter']}], ['Y', {keys: ['y']}]]) holdButton(l, menu, s);

// ---------- the stick: eight ways, slide from one to the next (up and down walk, left and right turn) ----------
let padId = null, padKeys = [], padSince = 0;
function setPad(keys) {
  for (const k of keys) if (!padKeys.includes(k)) { press(k); padSince = performance.now(); }
  for (const k of padKeys) if (!keys.includes(k)) release(k);
  padKeys = keys;
  for (const [c, k] of [['u', 'up'], ['d', 'down'], ['l', 'left'], ['r', 'right']]) dpad.querySelector('.' + c).classList.toggle('on', keys.includes(k));
}
function movePad(e) {
  const r = dpad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, keys = [];
  if (Math.hypot(x, y) > r.width * 0.09) {
    const a = Math.atan2(y, x) * 180 / Math.PI;
    if (a > -67.5 && a < 67.5) keys.push('right');
    if (a > 22.5 && a < 157.5) keys.push('down');
    if (a > 112.5 || a < -112.5) keys.push('left');
    if (a > -157.5 && a < -22.5) keys.push('up');
  }
  setPad(keys);
}
dpad.addEventListener('pointerdown', (e) => { e.preventDefault(); if (isPaused) return; padId = e.pointerId; dpad.setPointerCapture(e.pointerId); movePad(e); });
dpad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) movePad(e); });
const padOff = (e) => {
  if (e.pointerId !== padId) return;
  padId = null;
  const keys = padKeys;
  setTimeout(() => { if (padId === null && padKeys === keys) setPad([]); }, Math.max(0, MIN_HOLD - (performance.now() - padSince)));
};
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) dpad.addEventListener(ev, padOff);
const showPad = () => { if (pad.hidden) { pad.hidden = false; document.body.classList.add('touch'); fit(); } };
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') showPad(); }, true);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { releaseAll(); setPad([]); });
// the Pause key of a real keyboard goes to the game by itself: keep the veil in step
addEventListener('keydown', (e) => { if (e.isTrusted && e.code === 'Pause' && running && !e.repeat) setVeil(!isPaused); }, true);

// ---------- the picture: 4:3, with the controls at the sides (landscape) or the bottom (portrait) ----------
function fit() {
  const touch = !pad.hidden, w = innerWidth, h = innerHeight, portrait = h > w;
  (touch && !portrait ? menu : top).append(fullBtn, closeBtn);
  let side = 0, maxH = h;
  if (touch && !portrait) side = Math.max(menu.getBoundingClientRect().right, w - buttons.getBoundingClientRect().left) + 2;
  if (touch && portrait) maxH = Math.min(menu.getBoundingClientRect().top, buttons.getBoundingClientRect().top) - 44 - 22;
  const cw = Math.max(160, Math.floor(Math.min(w - side * 2, maxH * 4 / 3)));
  canvas.style.width = cw + 'px'; canvas.style.height = Math.floor(cw * 3 / 4) + 'px';
  turn.style.top = 44 + Math.floor(cw * 3 / 4) + 3 + 'px';
}
addEventListener('resize', fit);
if (matchMedia('(pointer: coarse)').matches) showPad();
fit();

async function goFull() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({navigationUI: 'hide'});
    await screen.orientation.lock('landscape');
  } catch { /* refused: the page fits whatever it has */ }
}
fullBtn.addEventListener('click', () => { fullBtn.blur(); if (document.fullscreenElement) document.exitFullscreen(); else goFull(); });
document.addEventListener('fullscreenchange', () => { fullBtn.textContent = document.fullscreenElement ? 'EXIT FULL' : 'FULL SCREEN'; });
closeBtn.addEventListener('click', () => parent.postMessage({arcade: 'close'}, location.origin));
addEventListener('message', (e) => { if (e.source === parent && e.origin === location.origin && e.data?.arcade === 'ownbar') closeBtn.hidden = false; });

// a second finger gets no click, and the first is usually on the stick: the top buttons answer to the lift
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) e.target.closest?.('#pause, #mute, #full, #close')?.click(); }, true);
// ---------- pause and sound ----------
if (muted) muteBtn.textContent = 'SOUND OFF';
setInterval(() => { if (muted && audio()?.state === 'running') audio().suspend(); }, 400);   // the engine makes its sound when it likes: a remembered SOUND OFF is applied when that appears
const audio = () => window.Module?.SDL2?.audioContext || null;
function setVeil(p) {
  isPaused = p; paused.hidden = !p;
  releaseAll(); setPad([]);
  if (p) audio()?.suspend(); else if (!muted) audio()?.resume();
}
function setPaused(p) {
  if (!running || ended || p === isPaused) return;
  fire('keydown', 'pause'); fire('keyup', 'pause'); sent.push('pause');   // the game stops its own clock and sounds
  setVeil(p);
}
pauseBtn.addEventListener('click', () => { pauseBtn.blur(); setPaused(!isPaused); });
paused.addEventListener('pointerdown', (e) => { e.preventDefault(); setPaused(false); });
addEventListener('keydown', (e) => { if (isPaused && e.isTrusted && e.code !== 'Pause') { e.preventDefault(); if (e.repeat) e.stopImmediatePropagation(); else setPaused(false); } }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
muteBtn.addEventListener('click', () => {
  muteBtn.blur(); muted = !muted; try { localStorage.setItem('classics.muted', muted ? '1' : ''); } catch {}
  const a = audio();
  if (a) muted ? a.suspend() : (!isPaused && a.resume());
  muteBtn.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
});
addEventListener('pointerdown', () => { const a = audio(); if (a && a.state !== 'running' && !isPaused && !muted) a.resume(); });

// ---------- saved games live in the browser (the engine writes them to IndexedDB); flush before the arcade closes this page ----------
const flush = () => new Promise((ok) => { try { window.FS?.syncfs(false, () => ok()); } catch { ok(); } setTimeout(ok, 1500); });
addEventListener('pagehide', () => { flush(); });
window.arcadeLeave = () => { audio()?.suspend(); return flush(); };

// ---------- loading ----------
async function fetchWad(spec, label) {
  const res = await fetch(HERE + spec.url);
  if (!res.ok) throw new Error(spec.url + ' ' + res.status);
  const total = +res.headers.get('content-length') || 0;
  let got = 0;
  const counted = res.body.pipeThrough(new TransformStream({transform(c, ctl) { got += c.length; say(label, got, total); ctl.enqueue(c); }}));
  const data = await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (crypto.subtle) {
    const sum = hex(await crypto.subtle.digest('SHA-256', data));
    if (sum !== spec.sha) throw new Error(spec.name + ' does not match its checksum');
  }
  return new Uint8Array(data);
}
const bar = el('progress', {id: 'bar', max: '100', value: '0'});
function failed() {
  status.hidden = false;
  const again = el('button', {type: 'button', id: 'again'}, 'TRY AGAIN');
  again.addEventListener('click', () => location.reload());
  status.replaceChildren('This game did not load. Check your connection. ', again);
}
function say(text, got, total) {
  status.replaceChildren(text + (got ? ` ${(got / 1e6).toFixed(1)} MB` + (total ? ` of ${(total / 1e6).toFixed(1)}` : '') : ''), bar);
  if (total) bar.value = got / total * 100; else bar.removeAttribute('value');
}
const isIWAD = (u8) => String.fromCharCode(...u8.subarray(0, 4)) === 'IWAD';

async function boot() {
  const mod = MODS.find((m) => m.id === intro.querySelector('input[name=mod]:checked').value);
  intro.hidden = true; status.hidden = false; say('LOADING');
  const files = [], args = [];
  // the user's own files, never uploaded
  const mine = [];
  for (const f of byoIn.files) mine.push({name: f.name.toLowerCase().replace(/[^a-z0-9._-]/g, '_'), data: new Uint8Array(await f.arrayBuffer())});
  const ownIwad = mine.find((f) => f.name.endsWith('.wad') && isIWAD(f.data));
  const pwads = [], dehs = [];
  if (ownIwad) { files.push(ownIwad); args.push('-iwad', ownIwad.name); }
  else { const b = FD[mod.base]; files.push({name: b.name, data: await fetchWad(b, 'Freedoom')}); args.push('-iwad', b.name); }
  for (const x of mod.extra || []) { files.push({name: x.name.toLowerCase(), data: await fetchWad(x, mod.name)}); pwads.push(x.name.toLowerCase()); }
  for (const f of mine) {
    if (f === ownIwad) continue;
    files.push(f);
    if (/\.wad$/.test(f.name)) pwads.push(f.name); else if (/\.(deh|bex)$/.test(f.name)) dehs.push(f.name);
  }
  if (pwads.length) args.push('-file', ...pwads);
  if (dehs.length) args.push('-deh', ...dehs);
  // a 4:3 software picture: sharp, and light enough for a phone
  args.push('-width', '640', '-height', '480');
  const q = location.search.slice(1);
  if (q) args.push(...q.split('&').map(decodeURIComponent));   // like Dwasm: ?-skill&4&-warp&1
  say('STARTING');
  startEngine(files, args);
}

function startEngine(files, args) {
  stage.hidden = false;
  fit();
  window.Module = {
    canvas, arguments: args,
    locateFile: (p) => HERE + 'engine/' + p,
    print: (t) => console.log(t), printErr: (t) => console.warn(t),
    setStatus: (t) => { if (t && !running) say(t.replace(/\(.*\)/, '').trim() || 'STARTING'); },
    onRuntimeInitialized() {
      for (const f of files) window.FS.writeFile('/' + f.name, f.data);
    },
    winResized: fit, showConsole() {}, captureMouse() {},
    hideConsole() { up(); },   // the engine calls this when it has a picture
    softExit: () => over(),
    onAbort() {   // its .wasm or .data did not arrive, or the engine fell over
      if (!running) return failed();
      ended = true; releaseAll();
      const again = el('button', {type: 'button', id: 'again'}, 'PLAY AGAIN');
      again.addEventListener('click', () => location.reload());
      status.hidden = false; status.replaceChildren('The game stopped. ', again);
    },
  };
  Object.defineProperty(document, 'title', {set() {}, get: () => 'DOOM MODS'});
  const s = el('script', {src: HERE + 'engine/index.js'});
  s.onerror = failed;
  document.body.append(s);
  // saved games: the engine commits them itself; this adds a flush every few seconds
  setInterval(() => { if (running && !ended) flush(); }, 8000);
}
function up() {
  if (running) return;
  running = true; status.hidden = true; top.hidden = false; canvas.focus();
  if (document.hidden) setTimeout(() => { if (document.hidden) setPaused(true); }, 500);   // it finished loading while you were in another app
  if (!pad.hidden && parent !== window) parent.postMessage({arcade: 'ownbar'}, location.origin);
}
function over() {
  if (ended) return;
  ended = true; releaseAll();
  flush();
  status.hidden = false;
  status.replaceChildren('The game has quit. ', el('button', {type: 'button', id: 'again'}, 'PLAY AGAIN'));
  status.querySelector('button').addEventListener('click', () => location.reload());
}
playBtn.addEventListener('click', () => {
  boot().catch((e) => { console.error(e); failed(); });
  if (matchMedia('(pointer: coarse)').matches) goFull();
});

// for the browser check
window.__mods = {state: () => ({running, ended, paused: isPaused, muted, held: [...down.keys()], sent: [...sent], width: canvas.width, height: canvas.height,
  audio: audio()?.state || null})};
