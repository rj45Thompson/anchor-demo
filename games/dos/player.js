// The DOS cabinet: runs a publisher's own shareware files in DOSBox (js-dos "emulators", GPL-2.0, see README.txt)
// and puts keys, touch controls, sound, pause and saved games around it. SPDX-License-Identifier: GPL-2.0-or-later
import {unzip} from './unzip.js';

const HERE = new URL('./', import.meta.url).href;
// DOSBox key numbers (emulators src/keys.ts)
const KEY = {up: 265, down: 264, left: 263, right: 262, ctrl: 341, alt: 342, shift: 340, space: 32, enter: 257, esc: 256, tab: 258,
  comma: 44, period: 46, minus: 45, equals: 61, backspace: 259};
const CODES = {ArrowUp: KEY.up, ArrowDown: KEY.down, ArrowLeft: KEY.left, ArrowRight: KEY.right, ControlLeft: KEY.ctrl, ControlRight: 345,
  AltLeft: KEY.alt, AltRight: 346, ShiftLeft: KEY.shift, ShiftRight: 344, Space: KEY.space, Enter: KEY.enter, NumpadEnter: KEY.enter,
  Escape: KEY.esc, Tab: KEY.tab, Comma: KEY.comma, Period: KEY.period, Minus: KEY.minus, Equal: KEY.equals, Backspace: KEY.backspace};
for (let i = 0; i < 26; i++) CODES['Key' + String.fromCharCode(65 + i)] = 65 + i;
for (let i = 0; i < 10; i++) CODES['Digit' + i] = 48 + i;
for (let i = 1; i <= 12; i++) CODES['F' + i] = 289 + i;

const SAVE_FILES = /^(DOOMSAV\d\.DSG|DEFAULT\.CFG|SAVEGAM\d\.(WL1|CK1)|CONFIG\.(WL1|CK1)|SCORES\.CK1)$/i;

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

/**
 * g = {id, title, credit, licence: {text, href}, source: {text, href}, note, keysHelp: [..], exe, cycles, memsize,
 *      files: async () => [{path, contents}], pad: {buttons: [{label, keys, cls?, toggle?, cycle?}], menu: [...]}}
 */
export function cabinet(g) {
  const saveKey = 'classics.save.' + g.id;
  const canvas = el('canvas', {id: 'screen', width: '320', height: '200', 'aria-label': g.title});
  const stage = el('div', {id: 'stage'}, canvas);
  const status = el('div', {id: 'status', hidden: ''});
  const playBtn = el('button', {id: 'start', type: 'button'}, 'PLAY');
  const start = el('div', {id: 'intro'},
    el('h1', {}, g.title),
    el('p', {class: 'credit'}, g.credit),
    el('p', {class: 'tip'}, 'Turn your phone sideways for a bigger picture.'),
    ...(g.note ? [el('p', {class: 'note'}, g.note)] : []),
    playBtn,
    el('p', {class: 'keys'}, g.keysHelp),
    ...(g.touchHelp ? [el('p', {class: 'touchhelp'}, g.touchHelp)] : []),
    el('p', {class: 'legal'}, 'Licence: ', el('a', {href: g.licence.href, target: '_blank', rel: 'noopener'}, g.licence.text), ' · ',
      el('a', {href: g.source.href, target: '_blank', rel: 'noopener'}, g.source.text), ' · Emulator: ',
      el('a', {href: HERE + 'README.txt', target: '_blank', rel: 'noopener'}, 'js-dos / DOSBox (GPL-2.0)')));
  const dpad = el('div', {id: 'dpad', 'data-keys': ''}, el('i', {class: 'u'}, '▲'), el('i', {class: 'l'}, '◀'), el('i', {class: 'r'}, '▶'), el('i', {class: 'd'}, '▼'));
  const buttons = el('div', {id: 'buttons'});
  const menu = el('div', {id: 'menu'});
  const top = el('div', {id: 'top'});
  const pauseBtn = el('button', {type: 'button', id: 'pause'}, 'PAUSE');
  const muteBtn = el('button', {type: 'button', id: 'mute'}, 'SOUND ON');
  const fullBtn = el('button', {type: 'button', id: 'full', class: 'key'}, 'FULL SCREEN');
  const closeBtn = el('button', {type: 'button', id: 'close', class: 'key', hidden: ''}, '✕ CLOSE');   // for when the arcade's own bar is put away
  fullBtn.hidden = !document.fullscreenEnabled;
  top.append(pauseBtn, muteBtn, fullBtn, closeBtn);
  const turn = el('div', {id: 'turn'}, 'Turn your phone sideways for a bigger picture');
  const paused = el('div', {id: 'paused', hidden: ''}, el('b', {}, 'PAUSED'), el('span', {}, 'tap or press a key to resume'));
  const pad = el('div', {id: 'pad', hidden: ''}, dpad, buttons, menu);
  document.body.append(stage, pad, top, turn, status, paused, start);
  top.hidden = true;

  let ci = null, ac = null, gain = null, soundAt = 0, isPaused = false, muted = localStorage.getItem('classics.muted') === '1', frames = 0, soundSamples = 0, soundPeak = 0, ended = false, net = null;
  const down = new Map();   // key number -> how many sources hold it
  const unlock = [];        // puts each toggle button (RUN, AUTO) back to off
  const log = [];           // the last keys sent, for the browser check

  function press(k) {
    const n = down.get(k) || 0;
    down.set(k, n + 1);
    if (!n && ci) { ci.sendKeyEvent(k, true); log.push(k); if (log.length > 40) log.shift(); }
  }
  function release(k) {
    const n = down.get(k);
    if (!n) return;
    if (n > 1) down.set(k, n - 1);
    else { down.delete(k); if (ci) ci.sendKeyEvent(k, false); if (k === KEY.enter) setTimeout(save, 700); }   // a save-game menu ends with Enter
  }
  function releaseAll() { unlock.forEach((f) => f()); for (const k of [...down.keys()]) { down.set(k, 1); release(k); } }

  // ---------- touch buttons ----------
  const MIN_HOLD = 90;   // the game reads keys once a tick: a quicker tap would be missed
  function holdButton(spec, parent) {
    const b = el('button', {type: 'button', class: 'key ' + (spec.cls || ''), 'data-name': spec.label}, spec.label);
    parent.append(b);
    let held = null, since = 0, locked = false, at = 0;
    if (spec.toggle) unlock.push(() => { locked = false; b.classList.remove('on'); });
    const off = () => {
      if (!held) return;
      const keys = held; held = null;
      const wait = Math.max(0, MIN_HOLD - (performance.now() - since));
      setTimeout(() => { keys.forEach(release); b.classList.remove('on'); }, wait);
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (isPaused) return;
      if (spec.toggle) { locked = !locked; b.classList.toggle('on', locked); (locked ? press : release)(spec.keys[0]); return; }
      if (spec.pre) {   // Doom will not save under an empty name and a phone cannot type one: a 0 first, which its menus and its game ignore
        b.classList.add('on');
        press(spec.pre);
        setTimeout(() => { release(spec.pre); setTimeout(() => {
          if (isPaused) return b.classList.remove('on');
          spec.keys.forEach(press);
          setTimeout(() => { spec.keys.forEach(release); b.classList.remove('on'); }, MIN_HOLD);
        }, 80); }, MIN_HOLD);
        return;
      }
      b.setPointerCapture(e.pointerId);
      off();
      held = spec.cycle ? [spec.cycle[at++ % spec.cycle.length]] : spec.keys;
      since = performance.now();
      held.forEach(press);
      b.classList.add('on');
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
  }
  for (const s of g.pad.buttons) holdButton(s, buttons);
  for (const s of g.pad.menu) holdButton(s, menu);

  // ---------- the d-pad: eight ways, slide from one to the next ----------
  let padId = null, padKeys = [], padSince = 0;
  function setPad(keys) {
    for (const k of keys) if (!padKeys.includes(k)) { press(k); padSince = performance.now(); }
    for (const k of padKeys) if (!keys.includes(k)) release(k);
    padKeys = keys;
    for (const [c, k] of [['u', KEY.up], ['d', KEY.down], ['l', KEY.left], ['r', KEY.right]]) dpad.querySelector('.' + c).classList.toggle('on', keys.includes(k));
  }
  function movePad(e) {
    const r = dpad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    const keys = [];
    if (Math.hypot(x, y) > r.width * 0.09) {
      const a = Math.atan2(y, x) * 180 / Math.PI;   // 0 right, 90 down
      if (a > -67.5 && a < 67.5) keys.push(KEY.right);
      if (a > 22.5 && a < 157.5) keys.push(KEY.down);
      if (a > 112.5 || a < -112.5) keys.push(KEY.left);
      if (a > -157.5 && a < -22.5) keys.push(KEY.up);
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
  let idleT = 0; const wake = () => { pad.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => pad.classList.add('idle'), 2500); };
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') wake(); }, true);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' && pad.classList.contains('idle')) wake(); }, true);
  addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- keys ----------
  addEventListener('keydown', (e) => {
    const k = CODES[e.code];
    if (!ci) return;
    if (isPaused) { e.preventDefault(); if (!e.repeat) setPaused(false); return; }
    if (k === undefined) return;
    e.preventDefault();
    if (!e.repeat) press(k);
  });
  addEventListener('keyup', (e) => { const k = CODES[e.code]; if (ci && k !== undefined) { e.preventDefault(); release(k); } });
  addEventListener('blur', () => { releaseAll(); setPad([]); });

  // ---------- the picture ----------
  function fit() {
    // DOS pictures were shown 4:3 whatever their pixel count; on touch the controls take the sides (landscape) or the bottom (portrait)
    const touch = !pad.hidden, w = innerWidth, h = innerHeight, portrait = h > w;
    // FULL SCREEN and CLOSE: sideways they join the left-hand menu keys, otherwise the row at the top
    (touch && !portrait ? menu : top).append(fullBtn, closeBtn);
    // where the controls really are (player.css and a notch decide), so the picture gets all the rest
    let side = 0, maxH = h;
    if (touch && !portrait) side = Math.max(menu.getBoundingClientRect().right, w - buttons.getBoundingClientRect().left) + 2;
    if (touch && portrait) maxH = Math.min(menu.getBoundingClientRect().top, buttons.getBoundingClientRect().top) - 44 - 22;   // 44: the top row, 22: the hint
    const cw = Math.floor(Math.min(w - side * 2, maxH * 4 / 3));
    canvas.style.width = cw + 'px';
    canvas.style.height = Math.floor(cw * 3 / 4) + 'px';
    turn.style.top = 44 + Math.floor(cw * 3 / 4) + 3 + 'px';
  }
  addEventListener('resize', fit);
  if (matchMedia('(pointer: coarse)').matches) showPad();
  fit();

  // a second finger gets no click, and the first is usually on the stick: the top buttons answer to the lift
  addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) e.target.closest?.('#pause, #mute, #full, #close')?.click(); }, true);

  // ---------- full screen: Android hides its bars; only there can a page also ask to be turned sideways ----------
  async function goFull() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({navigationUI: 'hide'});
      await screen.orientation.lock('landscape');
    } catch { /* refused, or a browser without it: the page fits whatever it has */ }
  }
  fullBtn.addEventListener('click', () => { fullBtn.blur(); if (document.fullscreenElement) document.exitFullscreen(); else goFull(); });
  document.addEventListener('fullscreenchange', () => { fullBtn.textContent = document.fullscreenElement ? 'EXIT FULL' : 'FULL SCREEN'; });
  // inside the arcade's frame: ask it to put its title bar away, and show CLOSE here only once it says it has
  closeBtn.addEventListener('click', () => parent.postMessage({arcade: 'close'}, location.origin));
  addEventListener('message', (e) => { if (e.source === parent && e.origin === location.origin && e.data?.arcade === 'ownbar') closeBtn.hidden = false; });

  // ---------- pause, sound ----------
  function setPaused(p) {
    if (!ci || p === isPaused || ended || net) return;   // a network game cannot stop for one player
    isPaused = p;
    releaseAll(); setPad([]);
    if (p) { ci.pause(); ac?.suspend(); save(); } else { ci.resume(); ac?.resume(); }
    paused.hidden = !p;
  }
  pauseBtn.addEventListener('click', () => { pauseBtn.blur(); setPaused(!isPaused); });
  paused.addEventListener('pointerdown', (e) => { e.preventDefault(); setPaused(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
  if (muted) muteBtn.textContent = 'SOUND OFF';
  muteBtn.addEventListener('click', () => {
    muteBtn.blur();
    muted = !muted;
    try { localStorage.setItem('classics.muted', muted ? '1' : ''); } catch {}
    if (gain) gain.gain.value = muted ? 0 : 1;
    muteBtn.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  });
  // a phone may refuse to start sound until a later tap
  addEventListener('pointerdown', () => { if (ac && ac.state !== 'running' && !isPaused) ac.resume(); });

  function sound(samples) {
    soundSamples += samples.length;
    for (let i = 0; i < samples.length; i += 16) soundPeak = Math.max(soundPeak, Math.abs(samples[i]));
    if (!ac || ac.state !== 'running' || !samples.length) return;
    const buf = ac.createBuffer(1, samples.length, ci.soundFrequency());
    buf.getChannelData(0).set(samples);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(gain);
    if (soundAt < ac.currentTime || soundAt > ac.currentTime + 0.35) soundAt = ac.currentTime + 0.06;   // fell behind or piled up
    src.start(soundAt);
    soundAt += buf.duration;
  }

  // ---------- saved games: the DOS drive lives in memory, so save files are copied to this browser ----------
  const stored = () => { try { return JSON.parse(localStorage.getItem(saveKey)) || {}; } catch { return {}; } };
  const sizes = new Map();
  let saving = Promise.resolve();
  const save = () => (saving = saving.then(writeSaves));   // one at a time, and a later call still reads the drive again
  async function writeSaves() {
    if (!ci || ended) return;
    try {
      const tree = await ci.fsTree(), keep = stored();
      let changed = false;
      for (const n of tree.nodes || []) {
        if (n.nodes || !(g.saves || SAVE_FILES).test(n.name)) continue;
        const data = b64(await ci.fsReadFile(n.name));
        if (keep[n.name] !== data) { keep[n.name] = data; changed = true; }
        sizes.set(n.name, n.size);
      }
      if (changed) localStorage.setItem(saveKey, JSON.stringify(keep));
    } catch (e) { console.warn('save', e); }
  }
  addEventListener('pagehide', save);
  // the arcade's CLOSE unloads this page: it waits for this first, or a game saved a moment ago is lost
  window.arcadeLeave = () => { ac?.suspend(); return save(); };

  // ---------- boot ----------
  let bootAt = 0, textW = 0;
  async function boot(network) {   // network: see netplay.js
    net = network || null;
    if (net) pauseBtn.hidden = true;
    start.hidden = true;
    status.hidden = false;
    bootAt = performance.now();
    status.className = 'loading';
    status.replaceChildren(el('b', {}, g.title), el('div', {class: 'bar'}, el('i')), el('span', {}, 'Starting the game' + (HOW[g.id] && document.body.classList.contains('touch') ? '. ' + HOW[g.id] : '')));
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) { ac = new Ctx(); gain = ac.createGain(); gain.gain.value = muted ? 0 : 1; gain.connect(ac.destination); ac.resume(); }   // inside the tap, or a phone stays silent
    await new Promise((ok, no) => {
      const s = el('script', {src: HERE + 'emulators.js'});
      s.onload = ok; s.onerror = () => no(new Error('emulator did not load'));
      document.head.append(s);
    });
    window.emulators.pathPrefix = HERE;
    let files = await g.files();
    const keep = stored();
    for (const [path, data] of Object.entries(keep)) files = [...files.filter((f) => f.path.toUpperCase() !== path.toUpperCase()), {path, contents: unb64(data)}];
    const conf = ['[dosbox]', 'machine=svga_s3', 'memsize=' + (g.memsize || 16), '[cpu]', 'core=auto', 'cycles=' + g.cycles,
      '[sblaster]', 'sbtype=sb16', 'sbbase=220', 'irq=7', 'dma=1', 'hdma=5', '[speaker]', 'pcspeaker=true',
      ...(net ? net.conf : []), '[autoexec]', '@echo off', 'mount c .', 'c:', net ? net.exe : g.exe, ''].join('\n');
    ci = await window.emulators.dosboxWorker([{dosboxConf: conf, jsdosConf: {version: '8'}}, ...files], net ? {net: net.transport} : undefined);
    net?.started(ci);
    const ctx = canvas.getContext('2d');
    let image = null;
    const size = (w, h) => { if (w && h) { canvas.width = w; canvas.height = h; image = ctx.createImageData(w, h); image.data.fill(255); } };
    size(ci.width(), ci.height());
    ci.events().onFrameSize(size);
    ci.events().onFrame((rgb, rgba) => {
      if (!image) return;
      if (!textW) textW = canvas.width;   // the first picture is always DOSBox's own text banner
      const d = image.data;
      if (rgb) for (let i = 0, j = 0; j < d.length; i += 3, j += 4) { d[j] = rgb[i]; d[j + 1] = rgb[i + 1]; d[j + 2] = rgb[i + 2]; }
      else if (rgba) { d.set(rgba); for (let j = 3; j < d.length; j += 4) d[j] = 255; }
      ctx.putImageData(image, 0, 0);
      frames++;
      if (!ended && ((textW && canvas.width !== textW) || performance.now() - bootAt > 9000)) { status.hidden = true; status.className = ''; }   // the loading card covers DOSBox's text banner until the game switches the picture size
    });
    ci.events().onSoundPush(sound);
    ci.events().onExit(() => over());
    // DOS prints to the console once the game has quit to its prompt
    ci.events().onStdout((m) => { if (/C:\\>\s*$/.test(m) && frames > 100) over(); });
    top.hidden = false;
    if (!pad.hidden && parent !== window) parent.postMessage({arcade: 'ownbar'}, location.origin);
    canvas.focus();
    if (document.hidden) setPaused(true);   // it finished loading while you were in another app
    setInterval(save, 4000);
    let ran = false;   // DOSBox's prompt is also what runs while a network game is still connecting
    setInterval(async () => { if (!ci || ended || isPaused) return; const at = await ci.getRunningProgram?.(); if (at !== 'DOSBOX') ran = true; else if (!net || ran) over(); }, 2000);
  }
  async function over() {
    if (ended) return;
    await save();
    ended = true;
    ac?.suspend();
    releaseAll();
    status.hidden = false; status.className = '';
    status.replaceChildren('The game has quit. ', el('button', {type: 'button', id: 'again'}, 'PLAY AGAIN'));
    status.querySelector('button').addEventListener('click', () => location.reload());
  }
  // on a phone, how to get from what the game opens on to playing it (design review 12-16: a demo, a logo or an options screen, and no clue).
  // It goes at the first MENU or OK, or after 25 s
  const HOW = {doom: 'This is a demo. To play: MENU, then OK three times', tyrian: 'To play: OK to skip the logos, then OK on Start New Game',
    jazz: 'To play: MENU closes these options, then OK on New Game', omf: 'To play: OK on Regular Game'};
  playBtn.addEventListener('click', () => {
    if (!pad.hidden && HOW[g.id] && !document.querySelector("#how")) {   // the touch controls are up: a phone
      const how = el('div', {id: 'how', role: 'status'}, HOW[g.id]); document.body.append(how);
      const off = () => how.remove();
      menu.addEventListener('pointerdown', (e) => { if (/^(MENU|OK)$/.test(e.target.closest('button')?.textContent.trim() || '')) off(); }, true);
      setTimeout(off, 25000);
    }
    boot().catch((e) => {
      console.error(e); status.hidden = false; status.className = '';
      const again = el('button', {type: 'button', id: 'again'}, 'TRY AGAIN');
      again.addEventListener('click', () => location.reload());
      status.replaceChildren('This game did not load. Check your connection. ', again);
    });
    if (matchMedia('(pointer: coarse)').matches) goFull();
  });

  if (g.id === 'doom') import('./netplay.js').then((m) => m.netplay({intro: start, playBtn, boot}));

  // for the browser check
  window.__dos = {state: () => ({running: !!ci && !ended, ended, paused: isPaused, muted, frames, soundSamples, soundPeak, audio: ac?.state || null,
    held: [...down.keys()], sent: [...log], width: canvas.width, height: canvas.height}),
    files: async () => (await ci.fsTree()).nodes.map((n) => n.name)};
}

export const zipFiles = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return unzip(new Uint8Array(await r.arrayBuffer()));
};
export {KEY, unzip};
