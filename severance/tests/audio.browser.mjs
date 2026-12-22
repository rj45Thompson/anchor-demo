// Proves every sound in DON'T MOVE loads and fires, in headless system Chrome, touch phone size, autoplay blocked.
//   node severance/tests/audio.browser.mjs <repo folder, or a live base url like https://rj45thompson.github.io/anchor-demo/>
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require((require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] || 'playwright-core'));
const arg = process.argv[2];
let base = arg, server = null;
if (!arg.startsWith('http')) {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg' };
  server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(arg, p)); res.writeHead(200, { 'content-type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(b); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
}
let bad = 0, n = 0;
const ok = (label, cond, detail = '') => { n++; if (!cond) bad++; console.log((cond ? '  ok  ' : 'FAIL  ') + label + (detail ? '  (' + detail + ')' : '')); };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=document-user-activation-required', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.addInitScript(() => { try { localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  await p.goto(base + 'severance/?dev&v=' + Date.now());
  const until = (fn, arg, ms = 60000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
  ok('game loads', await until(() => window.__sev?.loaded, null, 120000));
  ok('every clip downloads and decodes before any touch', await until(() => { const s = window.__sev.audio.probe(); return s.total > 0 && s.loaded === s.total; }));
  let s = await p.evaluate(() => window.__sev.audio.probe());
  ok('no failed files', s.failed.length === 0, `${s.loaded}/${s.total}, failed ${s.failed}`);
  ok('silent before the first touch', s.state !== 'running', s.state);
  await p.tap('#play-swipe');
  ok('one touch unlocks sound (touch phone, autoplay blocked)', await until(() => window.__sev.audio.probe().state === 'running', null, 8000));
  ok('room tone loop is playing', await until(() => window.__sev.audio.probe().loops.room === 'room.calm', null, 8000));
  // every event, every take
  const r = await p.evaluate(async () => {
    const snd = window.__sev.audio.snd, out = {};
    const d = new Float32Array(snd.meter.fftSize);
    for (const [name, ev] of Object.entries(snd.events)) {
      if (ev.loop) continue;
      const files = new Set(); let repeats = 0, nulls = 0, prev = null;
      for (let i = 0; i < ev.files.length * 6; i++) {
        const h = snd.play(name, { gain: 0.3 });
        if (!h) { nulls++; continue; }
        if (ev.files.length > 1 && h.file === prev) repeats++;
        prev = h.file; files.add(h.file); h.stop();
      }
      out[name] = { takes: ev.files.length, heard: files.size, repeats, nulls };
    }
    return out;
  });
  for (const [name, v] of Object.entries(r)) ok(`${name}: ${v.takes} takes, all play, none twice in a row`, v.heard === v.takes && !v.repeats && !v.nulls, JSON.stringify(v));
  // and they are not silent: peak output level of one take of each
  const quiet = await p.evaluate(async () => {
    const A = window.__sev.audio, snd = A.snd, bad = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
    A.setMood('calm'); snd.loop('room', null, { fade: 0.1 }); await wait(900);
    const d = new Float32Array(snd.meter.fftSize);
    for (const [name, ev] of Object.entries(snd.events)) {
      if (ev.loop || ['creak', 'heart'].includes(name) && false) continue;
      const h = snd.play(name); let pk = 0;
      for (let k = 0; k < 24 && pk < 0.004; k++) { await wait(60); snd.meter.getFloatTimeDomainData(d); for (const x of d) pk = Math.max(pk, Math.abs(x)); }
      if (pk < 0.004) bad.push(name + ':' + pk.toFixed(4));
      h && h.stop(); await wait(200);
    }
    return bad;
  });
  ok('every event puts real signal on the output (measured)', quiet.length === 0, quiet.join(' '));
  for (const [mood, loop] of [['calm', 'room.calm'], ['fight', 'room.fight'], [null, 'room.hush']]) {
    const got = await p.evaluate(async (m) => { const A = window.__sev.audio; A.setMood('x'); A.setMood(m); await new Promise((r) => setTimeout(r, 400)); return A.probe().loops.room; }, mood);
    ok(`mood ${mood} -> ${loop}`, got === loop, got);
  }
  // the wiring: the game's own events, through main.js
  await p.tap('#warn-go');
  ok('game starts', await until(() => window.__sev.state === 'play'));
  const fire = async (label, expect, make, arg) => {
    const before = await p.evaluate(() => window.__sev.audio.probe().fired);
    await p.evaluate(make, arg);
    const got = await until(([b, e]) => { const f = window.__sev.audio.probe().fired; return e.every((k) => (f[k] || 0) > (b[k] || 0)); }, [before, expect], 9000);
    ok(`${label} -> ${expect.join(' + ')}`, got);
  };
  await p.evaluate(() => { const g = window.__sev.game; g.heardCool = 9999; g.plan = Object.assign({}, g.plan, { beats: [{ at: 9999, scare: 'none' }] }); g.beat = 0; });
  await fire('walking', ['step'], () => {});
  for (const k of ['flayed', 'bloated', 'hollow', 'gaunt']) {
    const emit = (type, extra) => fire(`${k} ${type}${extra ? ' ' + extra : ''}`, ({
      jump: ['jump', k + '.jump'], lunge: [k + '.lunge'], turning: [k + '.idle'], hurt: ['cut', 'hit', 'sever', k + '.hurt'], kill: ['cut', 'hit', 'head', k + '.die'], leaves: ['sniff'],
    })[type], ([k, type]) => {
      const g = window.__sev.game; g.phase = 'clear'; g.phaseT = -999;
      const m = { id: 9000, kind: k, mode: 'fight', state: 'x', from: 'dark', lost: {}, t: 0, u: 0.5, lane: 0 };
      g.emit(type, { m, severed: type === 'hurt' ? ['lArm'] : type === 'kill' ? ['head'] : [], zones: [] });
    }, [k, type]);
    for (const t of ['jump', 'lunge', 'turning', 'leaves']) await emit(t);
    for (const t of ['hurt', 'kill']) {      // a cut needs a real body on screen
      const id = await p.evaluate((k) => { const g = window.__sev.game; g.phase = 'fight'; g.phaseT = 0; g.monsters = []; const m = g.spawn({ kind: k, from: 'dark', after: 0, reach: 1e9 }); g.emit('fight'); return m.id; }, k);
      ok(`${k} body appears`, await until((id) => window.__sev.views.has(id), id, 15000));
      await fire(`${k} ${t}`, t === 'hurt' ? ['cut', 'hit', 'sever', k + '.hurt'] : ['cut', 'hit', 'head', k + '.die'], ([id, t]) => {
        const g = window.__sev.game, m = g.monsters.find((x) => x.id === id);
        g.emit(t, { m, severed: t === 'hurt' ? ['lArm'] : ['head'], zones: [] });
      }, [id, t]);
    }
    await fire(`${k} coming at you, idle noises on its own`, [k + '.idle'], (k) => {
      const g = window.__sev.game; g.phase = 'fight'; g.phaseT = 0; g.monsters = [];
      g.spawn({ kind: k, from: 'dark', after: 0, reach: 1e9 });
    }, k);
    await p.evaluate(() => { const g = window.__sev.game; g.monsters = []; g.phase = 'clear'; g.phaseT = -999; });
  }
  await fire('it bites you', ['bite'], () => window.__sev.game.emit('bite', { m: {} }));
  for (const [kind, ev] of [['breath', ['breath']], ['whisper', ['whisper']], ['door', ['door']], ['fakeout', ['jump']], ['blackout', ['blackout']], ['figure', ['figure']]])
    await fire('scare: ' + kind, ev, (kind) => window.__sev.game.emit('scare', { kind }), kind);
  await fire('it heard you', ['laugh'], () => window.__sev.game.emit('heard'));
  await fire('help comes', ['door'], () => window.__sev.game.emit('helped'));
  await fire('something lands', ['drop'], () => window.__sev.gore.onLand());
  await fire('fear high: heartbeat', ['heart'], () => { window.__sev.audio.setMood('fight'); });
  await fire('swipe', ['swing'], () => window.__sev.stroke([50, 300], [340, 420], 0));
  await fire('you die', ['dead'], () => window.__sev.game.emit('dead', { m: {} }));
  await fire('you win', ['won'], () => window.__sev.game.emit('won'));
  await fire('stairs down', ['lift'], () => window.__sev.audio.sfx('lift'));
  const off = await p.evaluate(() => { const A = window.__sev.audio; A.setEnabled(false); const h = A.snd.play('cut'); A.setEnabled(true); return h; });
  ok('Sound: off plays nothing', off === null);
  ok('no page errors', errors.length === 0, errors.join(' | '));
} finally { await browser.close(); server?.close(); }
console.log(`\n${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
