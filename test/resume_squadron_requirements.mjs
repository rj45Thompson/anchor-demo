// Plays Resume Squadron against the requirements in games/squadron-req/model. One line per check; exit 1 while any fails.
//   node test/resume_squadron_requirements.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream' }); r.end(d);
  });
}).listen(0);
let bad = 0;
const ok = (cond, req, what, detail = '') => { console.log((cond ? 'ok   ' : 'FAIL ') + req.padEnd(4) + what + (detail ? '  [' + detail + ']' : '')); if (!cond) bad++; };
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function game(w, h, touch) {
  const pg = await b.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/games/resume-arkanoid.html`);
  await pg.waitForTimeout(1500); await pg.click('#go');
  await pg.evaluate(() => { intro = 0; window.__god = setInterval(() => { lives = 5; }, 50); });
  return pg;
}
const wait = (pg, ms) => pg.waitForTimeout(ms);
let pg = await game(1280, 720, false);
// R7 / R18: each job arrives on one giant tank, and its text stays up long enough to read even with fire held
await pg.evaluate(() => { clearAll(); startWave(13); });
await pg.keyboard.down('Space');
await pg.evaluate(() => { window.__sweep = setInterval(() => { ship.m.position.x = Math.sin(t * 3) * 8; ship.m.position.y = -9; }, 30); });
await wait(pg, 7500);
let tk = await pg.evaluate(() => { const h = foes.find(f => f.part && f.part.hull); return h ? { text: !!h.l, onScreen: Math.abs(h.m.position.x) < W / 2 && Math.abs(h.m.position.y) < H / 2 } : null; });
ok(tk && tk.text && tk.onScreen, 'R18', 'the job is still readable on its tank after 7 seconds with fire held', JSON.stringify(tk));
ok(await pg.evaluate(() => !foes.some(f => f.kind === 'letter') && !spawnQ.some(q => q.kind === 'letter' || q.block)), 'R7', 'no letter planes or word blocks: the resume comes in only on the tank');
await pg.keyboard.up('Space'); await pg.evaluate(() => clearInterval(__sweep));
// R15: pause freezes the game
await pg.evaluate(() => { clearAll(); startWave(2); }); await wait(pg, 3500);
await pg.keyboard.press('Escape');
const s1 = await pg.evaluate(() => JSON.stringify([t, foes.map(f => [f.m.position.x, f.m.position.y])]));
await wait(pg, 2500);
ok(s1 === await pg.evaluate(() => JSON.stringify([t, foes.map(f => [f.m.position.x, f.m.position.y])])), 'R15', 'nothing moves while paused');
await pg.keyboard.press('Escape');
await pg.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
// R14: losing in the middle of the boss warning must leave a clean lost screen, and play again must start clean
await pg.evaluate(() => { setPause(false); __g.toBoss(); }); await wait(pg, 2600);
await pg.evaluate(() => { clearInterval(__god); lives = 1; inv = 0; roll = 0; hurt(); }); await wait(pg, 700);
let st = await pg.evaluate(() => ({ state, warn: document.getElementById('warn').classList.contains('on'), bar: document.getElementById('bossbar').classList.contains('on') }));
ok(st.state === 'over', 'R14', 'an empty hull ends the run', st.state);
ok(!st.warn, 'R14', 'the boss WARNING is gone from the lost screen');
ok(!st.bar, 'R14', 'the boss health bar is gone from the lost screen');
await pg.click('#again'); await wait(pg, 400);
st = await pg.evaluate(() => ({ state, boss: !!boss, shots: enemyShots.length, dark: groundU.uDark.value, kills, wave }));
ok(st.state === 'play' && !st.boss && !st.shots && st.kills === 0 && st.wave === 0, 'R14', 'play again starts a clean run', JSON.stringify(st));
ok(st.dark < .05, 'R14', 'play again is not still tinted red from the boss', String(st.dark));
// R2: the win screen comes only after the boss is destroyed
await pg.evaluate(() => { window.__god = setInterval(() => { lives = 5; }, 50); intro = 0; __g.toBoss(); }); await wait(pg, 7500);
ok(await pg.evaluate(() => state === 'play' && !!boss), 'R2', 'the run is not won while the boss is alive');
await pg.evaluate(() => __g.finish());
await pg.waitForFunction(() => state === 'over', null, { timeout: 40000 }).catch(() => {});
ok(await pg.evaluate(() => state === 'over' && document.querySelectorAll('#endList li').length === 17), 'R2', 'destroying the boss wins and lists all 17 jobs');
// R13
ok(await pg.evaluate(() => !scene.children.some(o => o.geometry && o.geometry.type === 'SphereGeometry')), 'R13', 'no planet ball is drawn');
await pg.close();
// R17: rotate mid wave
pg = await game(860, 412, true);
await pg.evaluate(() => { clearAll(); startWave(13); }); await wait(pg, 3000);
await pg.setViewportSize({ width: 412, height: 860 }); await wait(pg, 700);
st = await pg.evaluate(() => { const h = foes.find(f => f.part && f.part.hull); return { centre: h ? Math.abs(h.m.position.x) <= W / 2 : false, ship: Math.abs(ship.m.position.x) <= W / 2 }; });
ok(st.centre, 'R17', 'after rotating to portrait the job tank is still on screen');
ok(st.ship, 'R17', 'after rotating the plane is on screen');
await pg.close();
// R16: drag with one finger, roll with another, keep steering
pg = await game(412, 860, true);
await pg.evaluate(() => clearAll()); await wait(pg, 500);
const cdp = await pg.context().newCDPSession(pg);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
await touch('touchStart', [[200, 700, 1]]); await touch('touchMove', [[230, 700, 1]]); await wait(pg, 200);
const rb = await pg.locator('#rollBtn').boundingBox();
await touch('touchStart', [[230, 700, 1], [rb.x + rb.width / 2, rb.y + rb.height / 2, 2]]); await wait(pg, 150);
ok(await pg.evaluate(() => roll > 0), 'R16', 'ROLL works with a second finger while dragging');
const x0 = await pg.evaluate(() => ship.m.position.x);
await touch('touchMove', [[140, 700, 1], [rb.x + rb.width / 2, rb.y + rb.height / 2, 2]]); await wait(pg, 300);
ok(await pg.evaluate(x => ship.m.position.x < x - 1, x0), 'R16', 'the plane keeps following the first finger during the roll');
await touch('touchEnd', []);
// R15 again, the drag that spans a pause must not teleport the plane
await touch('touchStart', [[200, 700, 3]]); await touch('touchMove', [[205, 700, 3]]); await wait(pg, 200);
await pg.evaluate(() => setPause(true));
await touch('touchMove', [[380, 700, 3]]); await wait(pg, 300);
await pg.evaluate(() => setPause(false));
const x1 = await pg.evaluate(() => ship.m.position.x);
await touch('touchMove', [[378, 700, 3]]); await wait(pg, 300);
const jump = Math.abs(await pg.evaluate(() => ship.m.position.x) - x1);
ok(jump < 1, 'R15', 'resuming does not teleport the plane to where the finger wandered while paused', jump.toFixed(1) + ' units');
await pg.close();
// R9: the arcade cabinet points at this game
ok(/id: 'breakout'[^\n]*title: 'RÉSUMÉ SQUADRON'[^\n]*url: '..\/games\/resume-arkanoid.html'/.test(fs.readFileSync(path.join(ROOT, 'arcade/room.js'), 'utf8')), 'R9', 'the arcade cabinet opens this game under its own name');
// R8: the giant tank fits the screen on a phone and a desktop, has three guns, and its hull only breaks after them
for (const [w, h, t2, name] of [[412, 860, true, 'phone'], [1280, 720, false, 'desktop']]) {
  pg = await game(w, h, t2);
  await pg.evaluate(() => { clearAll(); startWave(16); inv = 999; });
  await wait(pg, 5200);
  st = await pg.evaluate(() => { const hu = foes.find(f => f.part && f.part.hull), g = foes.filter(f => f.part && !f.part.hull);
    return { hull: !!hu, guns: g.length, fits: hu ? hu.part.w <= W : false, safe: hu ? hu.safe > hu.u : false }; });
  ok(st.hull && st.guns === 3 && st.fits, 'R8', `${name}: one giant tank with three guns, fitting the screen`, JSON.stringify(st));
  ok(st.safe, 'R8', `${name}: the hull cannot be broken while its guns are up`);
  await pg.close();
}
// R8: a gun that is blown off leaves fire on the deck, and the hull flashes when it is hit
pg = await game(1280, 720, false);
st = await pg.evaluate(() => { clearAll(); startWave(5); inv = 999;
  for (let k = 0; k < 130; k++) step(.04);
  const hu = foes.find(f => f.part && f.part.hull), gi = foes.findIndex(f => f.part && !f.part.hull);
  downFoe(foes[gi], gi);
  const before = fx.length; for (let k = 0; k < 15; k++) step(.04);
  hu.flash = .07; step(.02);
  return { wrecks: (hu.wrecks || []).length, smoke: fx.length - before, flash: hu.m.material.color.r > 1.15 && hu.m.material.color.r < 1.4 }; });
ok(st.wrecks === 1 && st.smoke > 0, 'R8', 'a blown-off gun leaves fire and smoke on the deck', JSON.stringify(st));
ok(st.flash, 'R8', 'the hull flashes when it is hit');
await pg.close();
// R18: a new job repairs one hull light, so an ordinary player gets to see the later jobs
pg = await game(1280, 720, false);
st = await pg.evaluate(() => { clearInterval(__god); clearAll(); lives = 3; startWave(6); const up = lives; lives = 5; startWave(7); return { up, cap: lives }; });
ok(st.up === 4 && st.cap === 5, 'R18', 'starting a new job repairs one hull light, up to five', JSON.stringify(st));
await pg.close();
// R18: all 17 jobs' text fits its deck and stays inside the screen for the whole time the tank is up, on a phone
pg = await game(412, 860, true);
st = await pg.evaluate(() => { const out = { tall: [], clipped: [] };
  for (let i = 0; i < 17; i++) {
    clearAll(); startWave(i); inv = 999;
    for (let k = 0; k < 6; k++) step(.04);
    const h = foes.find(f => f.part && f.part.hull), img = h.l.material.map.image, px = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
    let x0 = img.width, x1 = 0, y0 = img.height, y1 = 0;
    for (let y = 0; y < img.height; y += 2) for (let x = 0; x < img.width; x += 2) if (px[(y * img.width + x) * 4 + 3] > 140 && px[(y * img.width + x) * 4] > 120) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (y0 < 6 || y1 > img.height - 6 || x0 < 3 || x1 > img.width - 3) out.tall.push(i + 1);
    const s = h.l.scale.x / img.width, left = (x0 - img.width / 2) * s, right = (x1 - img.width / 2) * s;
    let worst = 0;
    for (let u = 3.2; u < 14; u += .1) { const x = h.path(u)[0]; worst = Math.max(worst, -(x + left) - W / 2, (x + right) - W / 2); }
    if (worst > .05) out.clipped.push(`${i + 1}:${worst.toFixed(1)}`);
  }
  return out; });
ok(!st.tall.length, 'R18', "phone: every job's text fits inside its deck label", st.tall.join(' '));
ok(!st.clipped.length, 'R18', "phone: no job's text is cut off by the screen edge as the tank sways", st.clipped.join(' '));
await pg.close();
// a visitor who finishes, either way, can reach the resume and RJ without scrolling
for (const [w, h, t2, name] of [[412, 860, true, 'phone'], [1280, 720, false, 'desktop']]) {
  for (const win of [false, true]) {
    pg = await game(w, h, t2);
    await pg.evaluate(v => end(v), win); await pg.waitForSelector('#end:not(.hide)', { timeout: 8000 }); await wait(pg, 500);
    st = await pg.evaluate(() => [...document.querySelectorAll('#hire a')].map(a => { const r = a.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { href: a.getAttribute('href'), seen: r.width > 0 && r.bottom <= innerHeight && r.top >= 0 && (e === a || a.contains(e)) }; }));
    const has = k => st.some(x => x.href.includes(k) && x.seen);
    ok(has('.pdf') && has('mailto:') && has('linkedin.com'), 'R14', `${name}, ${win ? 'win' : 'lost'} screen: PDF, email and LinkedIn are on screen`, JSON.stringify(st.map(x => x.seen)));
    if (win && name === 'phone') await pg.screenshot({ path: process.env.SHOT || path.join(ROOT, 'games/squadron-req/end-phone.png') });
    await pg.close();
  }
}
// sound: silent when off, heard when on, over when the game is over, never in a hidden tab
pg = await game(1280, 720, false);
st = await pg.evaluate(() => {
  const heard = []; HTMLMediaElement.prototype.play = function(){ heard.push(this.src.split('/').pop()); return Promise.resolve(); };
  const r = {};
  clearInterval(__god); clearAll(); startWave(4); inv = 999;
  muted = true; heard.length = 0; boom(0, 0, 3); setMusic('combat'); r.off = heard.length;
  muted = false; for (const k in last) delete last[k];
  heard.length = 0; boom(0, 0, 3); r.boom = heard.includes('bigBombBlast.ogg');
  for (let k = 0; k < 100; k++) step(.04);
  const g = foes.find(f => f.part && !f.part.hull);
  for (const k in last) delete last[k];
  for (let j = shots.length - 1; j >= 0; j--) { kill(shots[j]); shots.splice(j, 1); }
  keys[' '] = false; heard.length = 0;
  g.u = 9; g.safe = 0; const [gx, gy] = g.path(9.01); const m = sprite(tracerTex, 1, 11); m.position.set(gx, gy - .2, 11); shots.push({ m, vx: 0, vy: 1 });
  step(.01); r.hit = heard.includes('hitWall.ogg');
  end(true); r.winLoops = music && music.loop;
  Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
  heard.length = 0; musicName = ''; setMusic('combat'); r.hidden = heard.length;
  return r; });
ok(st.off === 0, 'snd', 'with sound off nothing plays');
ok(st.boom, 'snd', 'with sound on a big explosion is heard');
ok(st.hit, 'snd', "with sound on a hit on the tank's guns is heard", JSON.stringify(st));
ok(st.winLoops === false, 'snd', 'the victory music plays once and stops', String(st.winLoops));
ok(st.hidden === 0, 'snd', 'no music starts while the tab is hidden');
await pg.close();
// R10: three planes to pick from, each plays differently, and START is still on screen
for (const [w, h, t2, name] of [[412, 860, true, 'phone'], [1280, 720, false, 'desktop']]) {
  pg = await b.newPage({ viewport: { width: w, height: h }, hasTouch: t2, isMobile: t2 });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/games/resume-arkanoid.html`);
  await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => groundU.uOrbit.value === 0), 'R13', `${name}: no planet ball behind the title screen`);
  ok(await pg.locator('.ship.on').count() === 1, 'R10', `${name}: one plane is already highlighted when the page opens`);
  const go = await pg.locator('#go').boundingBox();
  ok(await pg.locator('.ship').count() === 3 && go.y + go.height <= h, 'R10', `${name}: three planes are offered and START is still on screen`);
  await pg.screenshot({ path: path.join(ROOT, `games/squadron-req/pick-${name}.png`) });
  if (!t2) {
    const got = {};
    for (const id of ['player', 'ace', 'bomber']) {
      await pg.reload(); await pg.waitForTimeout(1500);
      await pg.click(`.ship[data-ship=${id}]`); await pg.click('#go');
      got[id] = await pg.evaluate(() => { intro = 0; setPause(true); state = 'play'; clearAll(); waveT = 0; fireT = 0; roll = 0;
        ship.m.position.set(0, -10, 10); keys.d = true; step(.1); keys.d = false; const speed = +(ship.m.position.x / .1).toFixed(0);
        clearAll(); fireT = 0; keys[' '] = true; step(.01); keys[' '] = false;
        return { speed, rounds: shots.length, dmg: shots[0] && shots[0].dmg, art: ship.m.material.map === TEX['p_' + pick] }; });
    }
    ok(got.player.rounds === 2 && got.ace.rounds === 3 && got.bomber.rounds === 1 && got.bomber.dmg === 3, 'R10', 'each plane fires its own guns', JSON.stringify(got));
    ok(got.ace.speed > got.player.speed && got.player.speed > got.bomber.speed, 'R10', 'each plane flies at its own speed');
    ok(got.player.art && got.ace.art && got.bomber.art, 'R10', 'the plane on screen is the one that was picked');
  }
  await pg.close();
}
// R2: the boss's shootable guns sit on the guns painted on it
pg = await game(1280, 720, false);
await pg.evaluate(() => { intro = 0; inv = 999; __g.toBoss(); }); await wait(pg, 7500);
st = await pg.evaluate(() => { const painted = [[147, 225], [190, 197], [321, 197], [365, 225]].map(([x, y]) => [-(x - 256) / 512, -(256 - y) / 512]), s = boss.m.scale.x;
  return Math.max(...boss.parts.map(p => Math.min(...painted.map(([px, py]) => Math.hypot((p.m.position.x - boss.m.position.x) / s - px, (p.m.position.y - boss.m.position.y) / s - py))))); });
ok(st < .02, 'R2', "the boss's four guns are on the guns painted on it", 'worst offset ' + st.toFixed(3) + ' of its width');
await pg.close();
// R2: on a phone all four boss guns can be shot wherever the boss has swayed to
pg = await game(412, 860, true);
await pg.evaluate(() => { intro = 0; inv = 999; __g.toBoss(); }); await wait(pg, 7500);
st = await pg.evaluate(() => { setPause(true); state = 'play'; let worst = 0, n = 0;
  for (let k = 0; k < 400; k++) { inv = 999; lives = 5; step(.04); if (!boss || boss.t < 6.3) continue; n++;
    for (const p of boss.parts) worst = Math.max(worst, Math.abs(p.m.position.x)); }
  return { frames: n, farthest: +worst.toFixed(1), reach: +(W / 2 - 1.3 + .45).toFixed(1) }; });
ok(st.frames > 200 && st.farthest < st.reach, 'R2', 'phone: every boss gun stays within reach as the boss sways', JSON.stringify(st));
await pg.close();
// R8: the tank's guns change pattern as the career goes on
pg = await game(1280, 720, false);
st = await pg.evaluate(() => { setPause(true); state = 'play';
  return [0, 8, 14].map(j => { clearAll(); wave = j; ship.m.position.set(0, -10, 10); const f = {}; tankVolley(f, 0, 5, -Math.PI / 2); return enemyShots.length; }); });
ok(JSON.stringify(st) === '[1,3,8]', 'R8', 'tank guns fire aimed shots early, a fan in the middle jobs and a ring at the end', JSON.stringify(st));
await pg.close();
// R18: no escort fighters fly over the tank's text for its first eight seconds, in any job
pg = await game(412, 860, true);
st = await pg.evaluate(() => { setPause(true); state = 'play'; const bad = [];
  for (let i = 0; i < 17; i++) { clearAll(); boss = null; startWave(i); inv = 999;
    for (let k = 0; k < 200; k++) { waveT = 0; inv = 999; lives = 5; step(.04);
      if (foes.some(f => f.kind === 'fighter' || f.kind === 'ace' || f.kind === 'bomber')) { bad.push(`${i + 1}@${(k * .04).toFixed(1)}s`); break; } } }
  return bad; });
ok(!st.length, 'R18', 'phone: no escort fighters cross the job text in its first eight seconds', st.join(' '));
await pg.close();
// R18: nothing on the tank sits on the company name
for (const [w, h, t2, name] of [[412, 860, true, 'phone'], [1280, 720, false, 'desktop']]) {
  pg = await game(w, h, t2);
  st = await pg.evaluate(() => { setPause(true); state = 'play'; const bad = [];
    for (let i = 0; i < 17; i++) { clearAll(); boss = null; startWave(i); inv = 999;
      for (let k = 0; k < 120; k++) { waveT = 0; step(.04); }
      const hu = foes.find(f => f.part && f.part.hull), img = hu.l.material.map.image, px = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
      let top = img.height;
      for (let y = 0; y < img.height && top === img.height; y++) for (let x = 0; x < img.width; x += 2) if (px[(y * img.width + x) * 4 + 3] > 140 && px[(y * img.width + x) * 4] > 120) { top = y; break; }
      const nameTop = hu.l.position.y + (0.5 - top / img.height) * hu.l.scale.y;
      const rear = foes.filter(f => f.part && !f.part.hull).sort((a, b) => b.m.position.y - a.m.position.y)[0];
      const gap = (rear.m.position.y - rear.part.h * .42) - nameTop;
      if (gap < -.15) bad.push(`${i + 1}:${gap.toFixed(1)}`);
    }
    return bad; });
  ok(!st.length, 'R18', `${name}: the rear gun does not sit on any company name`, st.join(' '));
  await pg.close();
}
// R12: space mode swaps in the space ships, enemies, tank and boss, is remembered, and warbirds come back
for (const [w, h, t2, name] of [[412, 860, true, 'phone'], [1280, 720, false, 'desktop']]) {
  pg = await b.newPage({ viewport: { width: w, height: h }, hasTouch: t2, isMobile: t2 });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/games/resume-arkanoid.html`);
  await pg.waitForTimeout(1500);
  await pg.click('.mode[data-mode=space]'); await pg.waitForTimeout(1200);
  st = await pg.evaluate(() => ({ p: TEX.p_player.image.src || '', f: TEX.fighter.image.src || '', b: TEX.boss.image.src || '', g: giantTex.image.src || '' }));
  ok(/space\/lightning/.test(st.p) && /space\/drone/.test(st.f) && /space\/boss/.test(st.b) && /space\/tank/.test(st.g), 'R12', `${name}: SPACE swaps in the space ships, drones, tank and boss`);
  const go = await pg.locator('#go').boundingBox();
  ok(go.y + go.height <= h, 'R12', `${name}: START is still on screen with the switch`);
  await pg.screenshot({ path: path.join(ROOT, `games/squadron-req/space-menu-${name}.png`) });
  await pg.click('#go');
  await pg.evaluate(() => { intro = 0; setInterval(() => { lives = 5; inv = 999; }, 50); clearAll(); startWave(13); keys[' '] = true; });
  await pg.waitForTimeout(6000);
  await pg.screenshot({ path: path.join(ROOT, `games/squadron-req/space-play-${name}.png`) });
  if (!t2) {
    await pg.evaluate(() => { __g.toBoss(); }); await pg.waitForTimeout(8500);
    ok(await pg.evaluate(() => JSON.stringify(boss.parts.map(p => [p.ox, p.oy])) === JSON.stringify(LOOKS.space.guns)), 'R12', 'the space boss carries its guns on its own mounts');
    await pg.screenshot({ path: path.join(ROOT, 'games/squadron-req/space-boss.png') });
  }
  await pg.reload(); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => look === 'space'), 'R12', `${name}: the choice is remembered`);
  await pg.click('.mode[data-mode=squadron]'); await pg.waitForTimeout(1000);
  ok(await pg.evaluate(() => /\/player\.webp/.test(TEX.p_player.image.src || '') && /giant-tank/.test(giantTex.image.src || '')), 'R12', `${name}: WARBIRDS brings the planes back`);
  await pg.close();
}
// play-test 12-17: landscape START, plane in frame at once, readable landscape text, BACK asks first
pg = await b.newPage({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
await pg.goto(`http://127.0.0.1:${srv.address().port}/games/resume-arkanoid.html`);
await pg.waitForTimeout(1500);
{ const go = await pg.locator('#go').boundingBox();
  ok(go && go.y >= 0 && go.y + go.height <= 412, 'R4', 'landscape phone: START is fully on screen without scrolling', go && Math.round(go.y + go.height) + ' of 412'); }
await pg.click('#go'); await wait(pg, 120);
st = await pg.evaluate(() => ({ bottom: +(ship.m.position.y - ship.m.scale.y / 2).toFixed(1), intro: intro > 0 }));
ok(st.intro && st.bottom > -16, 'R4', 'the whole plane is in frame on the first frames of a run', JSON.stringify(st));
st = await pg.evaluate(() => { intro = 0; inv = 999; const bad = []; let min = 1e9; setPause(true); state = 'play';
  for (let i = 0; i < 17; i++) { clearAll(); boss = null; startWave(i); for (let k = 0; k < 6; k++) { waveT = 0; inv = 999; step(.04); }
    const h = foes.find(f => f.part && f.part.hull); min = Math.min(min, h.l.userData.smallPx); }
  return +min.toFixed(1); });
ok(st >= 11, 'R18', 'landscape phone: the job description draws at least 11 px tall', st + ' px');
st = await pg.evaluate(() => { state = 'play'; document.body.dataset.s = 'play'; const u = location.href; document.querySelector('#fsBack').click(); return { state, same: u === location.href }; });
ok(st.state === 'paused' && st.same, 'R15', 'BACK in the middle of a run pauses instead of leaving', JSON.stringify(st));
await pg.close();
// R11: tanks and guns on the ground attack
pg = await game(1280, 720, false);
await pg.evaluate(() => { clearAll(); window.__shots = 0; const real = bullet; bullet = function(...a){ __shots++; return real(...a); }; ship.m.position.set(0, -12, 10);
  spawn('turret', null, 0); waveT = -999; });
await pg.waitForFunction(() => __shots > 0 || !spawnQ.length && !foes.length, null, { timeout: 25000 }).catch(() => {});
ok(await pg.evaluate(() => __shots > 0), 'R11', 'a gun on the ground appears and fires at the player');
// R6: the camera is fixed whenever something can hit the player
await pg.evaluate(() => { clearAll(); startWave(3); }); await wait(pg, 2500);
ok(await pg.evaluate(() => Math.abs(cam.zoom - 1) < .02 && Math.abs(cam.rotation.z) < .02), 'R6', 'the view is fixed during a normal wave');
await pg.evaluate(() => { clearAll(); for (let i = 0; i < 12; i++) bullet(-9 + i * 1.5, 14, -Math.PI / 2, .6); startBoss(); });
await wait(pg, 2600);
st = await pg.evaluate(() => ({ zoom: +cam.zoom.toFixed(2), bullets: enemyShots.length }));
ok(st.bullets === 0 || Math.abs(st.zoom - 1) < .03, 'R6', 'the boss close-up does not start while bullets are still flying at the player', JSON.stringify(st));
await pg.close();
// R11: ground guns do not spawn on top of each other
pg = await game(412, 860, true);
st = await pg.evaluate(() => { let worst = 1e9, pairs = 0;
  for (let k = 0; k < 40; k++) { clearAll(); state = 'play'; scroll = k * .83; boss = null; waveT = 0; inv = 999;
    for (let j = 0; j < 3; j++) spawn('turret', null, 0);
    for (let f = 0; f < 12; f++) { waveT = 0; step(.04); }
    const g = foes.filter(f => f.kind === 'turret');
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { pairs++; worst = Math.min(worst, Math.hypot(g[i].m.position.x - g[j].m.position.x, g[i].m.position.y - g[j].m.position.y)); } }
  return { pairs, closest: +worst.toFixed(2) }; });
ok(st.pairs === 0 || st.closest > 2.4, 'R11', 'two ground guns never stand on top of each other', JSON.stringify(st));
await pg.close();
// R18 / R2: a whole run, fast-forwarded, no hooks into the flow: every job starts once, in order, then the boss
pg = await game(1280, 720, false);
const errs = []; pg.on('pageerror', e => errs.push(e.message));
st = await pg.evaluate(() => { const seen = []; const real = startWave; startWave = function(i){ seen.push(i); return real(i); };
  clearAll(); startWave(0); let frames = 0, most = 0;
  while (!boss && frames < 60000) { lives = 5; inv = 999; step(.04); frames++;
    for (let i = fx.length - 1; i >= 0; i--) if ((fx[i].life -= .04) <= 0) { kill(fx[i]); fx.splice(i, 1); }
    most = Math.max(most, scene.children.length); }
  return { seen: seen.join(','), boss: !!boss, minutes: +(frames * .04 / 60).toFixed(1), most }; });
ok(st.seen === Array.from({ length: 17 }, (_, i) => i).join(','), 'R18', 'a whole run plays jobs 1 to 17 once each, in order', st.seen);
ok(st.boss, 'R2', 'a whole run reaches the boss on its own', st.minutes + ' min');
ok(st.most < 700, 'R14', 'a whole run does not pile up objects', 'most at once: ' + st.most);
ok(!errs.length, 'R18', 'a whole run raises no errors', errs.join(' | '));
await b.close(); srv.close();
console.log(bad ? `\n${bad} failing` : '\nall pass');
process.exit(bad ? 1 : 0);
