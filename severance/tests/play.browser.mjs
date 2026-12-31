// Plays DON'T MOVE in headless system Chrome through ?dev (real swipes, real holds) and saves frames.
//   node severance/tests/play.browser.mjs <folder for screenshots> [base url]
// Without a base url it serves the repository itself on a free port. three.js comes from its CDN.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || (require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] || 'playwright-core'));
const shots = process.argv[2];
if (!shots) throw new Error('give a folder for the screenshots');
let base = process.argv[3], server = null;
if (!base) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary' };
  server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(root, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/severance/`;
}
let pass = 0; const bad = [];
const ok = (label, cond, detail = '') => { console.log((cond ? '  ok  ' : 'FAIL  ') + label + (detail ? '  (' + detail + ')' : '')); if (cond) pass++; else bad.push(label); };
const gpu = process.env.SWIFTSHADER ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required', ...gpu] });
const wait = (p, ms) => p.waitForTimeout(ms);
const until = (p, fn, arg, ms = 25000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
// put one beat in front of the player
const stage = (p, beat, s = 6) => p.evaluate(([beat, s]) => {
  const gm = window.__sev.game;
  const b = Object.assign({ at: s }, beat);
  gm.s = s; gm.beat = 0; gm.phase = 'walk'; gm.hold = 0; gm.hp = 5; gm.monsters = []; gm.enc = null; gm.heardCool = 9999;
  gm.plan = Object.assign({}, gm.plan, { beats: [b, { at: 999, scare: 'none' }] });
}, [beat, s]);
const fight = (kind = 'flayed') => ({ fight: [{ kind, from: 'dark', after: 0, reach: 6 }] });
const freezeAt = (p, u) => p.evaluate((u) => { for (const m of window.__sev.game.monsters) { m.u = u; m.reach = 1e9; m.t = 1; m.stagger = 0; } }, u);
// a swipe across the middle of one of its parts
const swipeAt = (p, zone) => p.evaluate((zone) => {
  const api = window.__sev, v = [...api.views.values()].find((x) => !x.dead);
  const all = v.targets([], api.camera, innerWidth, innerHeight);
  const c = /Arm/.test(zone) ? all.find((t) => t.zone === zone) : all.filter((t) => t.zone === zone).pop();   // arms by the upper arm: a hanging hand is in front of a thigh
  const mx = (c.a[0] + c.b[0]) / 2, my = (c.a[1] + c.b[1]) / 2;
  let nx = -(c.b[1] - c.a[1]), ny = c.b[0] - c.a[0];
  const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
  const d = Math.min(70, c.r + 14);
  return { a: [mx - nx * d, my - ny * d], b: [mx + nx * d, my + ny * d] };
}, zone);
async function swipe(p, zone) {
  // it is walking while we aim, so a stroke can miss: give it up to three
  const hp = () => p.evaluate(() => window.__sev.game.monsters[0]?.hp);
  const before = await hp();
  for (let i = 0; i < 3; i++) {
    const { a, b } = await swipeAt(p, zone);
    await p.mouse.move(a[0], a[1]);
    await p.mouse.down();
    await wait(p, 30);
    await p.mouse.move(b[0], b[1]);
    await wait(p, 30);
    await p.mouse.up();
    await wait(p, 120);
    if ((await hp()) !== before) return;
    await wait(p, 900);
  }
}
const mon = (p) => p.evaluate(() => { const m = window.__sev.game.monsters[0]; return m && { state: m.state, hp: m.hp, lost: m.lost, crawling: m.crawling }; });
try {
  let page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
  await page.addInitScript(() => { try { localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + '?dev');
  ok('the Meshy bodies load', await until(page, () => window.__sev?.loaded, null, 90000));
  const places = await page.evaluate(async () => {
    const api = window.__sev, out = [];
    const { FLOORS } = await import('./js/floors.js');
    for (const f of FLOORS) {
      api.world.build(f);
      out.push([...new Set([...api.world.cellTheme.values()])].join('+') + ':' + api.world.zones.props.length);
    }
    api.world.build(FLOORS[0]);
    return out;
  });
  ok('each level is its own places, with props', places.map((s) => s.split(':')[0]).join(' ') === 'ward+flesh brick+rust hive+bone+throne' && places.every((s) => +s.split(':')[1] > 3), places.join('  '));
  ok('the bone door is in the wall where things come out of one', await page.evaluate(() => window.__sev.world.doors.filter((d) => d.bone).length >= 1));
  ok('the Meshy interior is up', await page.evaluate(() => !!window.__sev.world.interior.kit && window.__sev.world.interior.sets.length >= 7));
  ok('quality is max by default', await page.evaluate(() => window.__sev.world.max === true));
  await wait(page, 1200);
  await page.screenshot({ path: join(shots, '01-title.png') });
  await page.click('#play-swipe');
  ok('the content and photosensitivity warning comes first', await page.getByText('photosensitive').isVisible());
  await page.click('#warn-go');
  ok('Play with swipe starts without a camera', await page.evaluate(() => window.__sev.state === 'play'));
  ok('you walk by yourself', await until(page, () => window.__sev.game.s > 1));

  // step 1: the monster
  await stage(page, fight());
  ok('it comes out of the dark', await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1));
  await freezeAt(page, 0.45);
  await wait(page, 4200);
  await page.screenshot({ path: join(shots, '02-flayed-far.png') });
  for (const kind of ['hollow', 'bloated', 'gaunt', 'cantor', 'warden', 'flayed']) {
    await stage(page, fight(kind));
    await until(page, (k) => window.__sev.game.monsters[0]?.kind === k && window.__sev.game.monsters[0].state === 'coming', kind);
    await freezeAt(page, 0.8);
    await wait(page, 700);
    const f = await page.evaluate((k) => {
      const api = window.__sev, v = api.views.get(api.game.monsters[0].id), at = (n) => v.b[n].getWorldPosition(api.camera.position.clone());
      const fwd = at('lUp').sub(at('rUp')).cross(api.camera.up).setY(0).normalize();
      return fwd.dot(api.camera.position.clone().sub(v.root.position).setY(0).normalize());
    }, kind);
    ok(kind + ' faces you as it comes', f > 0.6, f.toFixed(2));
  }
  for (const from of ['door-l', 'side-r', 'ceiling', 'low']) {
    await stage(page, { fight: [{ kind: 'warden', from, after: 0, reach: 1.6 }] }, 8);
    const r = await page.evaluate(() => new Promise((done) => {
      const api = window.__sev, t0 = performance.now(), out = { lens: 99, wall: 0 }, n = { x: 0, z: 0 };
      const look = () => {
        api.game.hp = 5;
        for (const v of api.views.values()) if (v.root.visible && !v.dead) for (const b of Object.values(v.b)) {
          if (!b) continue;
          const q = b.getWorldPosition(api.camera.position.clone());
          out.lens = Math.min(out.lens, q.distanceTo(api.camera.position));
          api.world.push(q.x, q.z, 0, n);
          out.wall = Math.max(out.wall, Math.hypot(n.x, n.z));
        }
        if (performance.now() - t0 < 3000) requestAnimationFrame(look); else done(out);
      };
      requestAnimationFrame(look);
    }));
    ok(`the biggest of them, out of ${from}: never in the lens, never in a wall`, r.lens > 0.6 && r.wall < 0.15, JSON.stringify(r));
    await page.evaluate(() => { const api = window.__sev; api.game.monsters = []; api.game.phase = 'walk'; for (const v of api.views.values()) v.dispose(); api.views.clear(); });
  }
  await stage(page, fight());
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  await freezeAt(page, 0.93);
  await wait(page, 1500);
  await page.screenshot({ path: join(shots, '03-flayed-close.png') });

  for (const kind of ['skitter', 'scuttler', 'worm', 'crawler']) {
    await page.evaluate(() => { const api = window.__sev; api.game.monsters = []; for (const v of api.views.values()) v.dispose(); api.views.clear(); });
    await stage(page, fight(kind), 8);
    await until(page, (k) => window.__sev.game.monsters[0]?.kind === k && window.__sev.game.monsters[0].state === 'coming' && window.__sev.views.size === 1, kind);
    await freezeAt(page, 0.6);
    await wait(page, 500);
    await page.evaluate(() => { const g = window.__sev.game, m = g.monsters[0]; m.cool = 0; g.recover = 0; g.slash(m.id, ['torso']); });
    ok(`one cut and the ${kind} is a ragdoll`, await until(page, () => [...window.__sev.views.values(), ...window.__sev.bodies].some((v) => v.dead && v.rag), null, 6000));
  }
  await page.evaluate(() => { const api = window.__sev, g = api.game; g.monsters = []; g.stats.kills = 0; g.stats.limbs = 0; g.stats.heads = 0; for (const v of api.views.values()) v.dispose(); api.views.clear(); for (const v of api.bodies) v.dispose(); api.bodies.length = 0; });
  await stage(page, fight());
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  await stage(page, { dark: { n: 2 } }, 10);
  ok('the lights go out and the torch comes up', await until(page, () => window.__sev.game.phase === 'dark' && window.__sev.world.dark && window.__sev.torch.k > 0.8, null, 9000));
  await until(page, () => window.__sev.game.monsters.every((m) => m.state !== 'pending'), null, 15000);
  await page.evaluate(() => { for (const m of window.__sev.game.monsters) { m.u = 0.5; m.reach = 1e9; } });
  await wait(page, 700);
  ok('something caught in the beam is lit', await until(page, () => {
    const api = window.__sev, m = api.game.monsters[0], v = api.views.get(m.id);
    if (!v || !v.root.visible) return false;
    const q = v.root.position.clone(); q.y += 0.4; q.project(api.camera);
    api.torch.want.set(q.x, q.y);
    return m.lit === true;
  }, null, 8000));
  await page.evaluate(() => { const g = window.__sev.game; for (const m of g.monsters) { m.cool = 0; g.recover = 0; g.slash(m.id, ['torso']); } });
  ok('with them down the lights come back', await until(page, () => !window.__sev.world.dark, null, 9000));
  await page.evaluate(() => { const api = window.__sev, g = api.game; g.monsters = []; g.enc = null; g.phase = 'walk'; g.hold = 0; g.stats.kills = 0; g.stats.limbs = 0; g.stats.heads = 0; for (const v of api.views.values()) v.dispose(); api.views.clear(); for (const v of api.bodies) v.dispose(); api.bodies.length = 0; });
  await stage(page, fight());
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  await page.evaluate(() => { const api = window.__sev; api.game.monsters = []; for (const v of api.views.values()) v.dispose(); api.views.clear(); });
  await stage(page, { spiders: 14 }, 9);
  ok('a swarm of spiders comes', await until(page, () => window.__sev.game.monsters.length === 14 && window.__sev.game.monsters.every((m) => m.state !== 'pending') && window.__sev.views.size === 14, null, 15000));
  const felled = await page.evaluate(() => {
    const api = window.__sev, g = api.game;
    for (const m of g.monsters) { m.u = 0.85; m.reach = 1e9; m.cool = 0; }
    api.tick(0.03, performance.now());
    const before = g.stats.kills;
    for (let y = 0.3; y < 1; y += 0.06) api.stroke([0, innerHeight * y], [innerWidth, innerHeight * y], 0.3);
    return g.stats.kills - before;
  });
  ok('one sweep of the blade takes a lot of them', felled >= 8, String(felled));
  ok('and they splat or curl up, then are gone', await until(page, () => [...window.__sev.views.values()].every((v) => !v.def.swarm || !v.dead), null, 12000));
  await page.evaluate(() => { const api = window.__sev, g = api.game; g.monsters = []; g.enc = null; g.phase = 'walk'; g.hold = 0; g.stats.kills = 0; g.stats.limbs = 0; g.stats.heads = 0; api.gore.clear(); api.lens.clear(); for (const v of api.views.values()) v.dispose(); api.views.clear(); for (const v of api.bodies) v.dispose(); api.bodies.length = 0; });
  await stage(page, fight());
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  // step 2 and 3: the slash, and what it takes off
  await freezeAt(page, 0.74);
  await wait(page, 900);
  await page.evaluate(() => { window.__sev.game.monsters[0].hp = 40; });
  await swipe(page, 'lArm');
  ok('a swipe across an arm cuts it off', await until(page, () => window.__sev.game.stats.limbs === 1, null, 6000), JSON.stringify(await mon(page)));
  ok('the severed piece is its own object in the world', await page.evaluate(() => [...window.__sev.views.values()][0].parts.length >= 1));
  ok('and it is a loose limb with joints, which falls', await until(page, () => { const q = [...window.__sev.views.values()][0].parts[0]; return q.bones.length >= 2 && q.p.every((v) => v.y < 0.6); }, null, 9000));
  ok('blood is on the lens', await page.evaluate(() => window.__sev.lens.drops.length > 0));
  ok('the stump is squirting', await page.evaluate(() => window.__sev.gore.wounds.length > 0));
  ok('with splashes from the baked atlas in the air', await until(page, () => window.__sev.gore.p.length > 4 && !!window.__sev.gore.uniforms.uMap.value, null, 4000));
  await wait(page, 260);
  await page.screenshot({ path: join(shots, '04-arm-off.png') });
  await wait(page, 1500);
  ok('blood is on the walls or floor', await page.evaluate(() => window.__sev.gore.decals.some((d) => d.visible)));
  await freezeAt(page, 0.6);
  await wait(page, 900);
  await swipe(page, 'rLeg');
  ok('a swipe across a leg takes it, and it drops to a crawl', await until(page, () => window.__sev.game.monsters[0].crawling, null, 6000), JSON.stringify(await mon(page)));
  await freezeAt(page, 0.72);
  await wait(page, 2200);
  await page.screenshot({ path: join(shots, '05-crawling.png') });

  // step 4: the ragdoll
  await stage(page, fight('bloated'), 9);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming');
  await freezeAt(page, 0.7);
  await wait(page, 1500);
  await page.evaluate(() => { window.__sev.game.monsters[0].hp = 2; });
  await swipe(page, 'head');
  ok('a killing cut through the neck kills it', await until(page, () => window.__sev.game.stats.kills === 1, null, 6000), JSON.stringify(await mon(page)));
  ok('and the head comes off', await page.evaluate(() => window.__sev.game.stats.heads === 1));
  ok('the body becomes a ragdoll', await until(page, () => [...window.__sev.views.values(), ...window.__sev.bodies].some((v) => v.rag), null, 6000));
  await wait(page, 450);
  await page.screenshot({ path: join(shots, '06-falling.png') });
  ok('it comes to rest on the floor', await until(page, () => [...window.__sev.views.values(), ...window.__sev.bodies].some((v) => v.rag && v.actor.point('hips').y < 0.45), null, 15000));
  await wait(page, 1500);
  await page.screenshot({ path: join(shots, '07-on-the-floor.png') });

  // it gets you
  await stage(page, fight('gaunt'), 12);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming');
  await page.evaluate(() => { const m = window.__sev.game.monsters[0]; m.u = 0.99; m.reach = 1; });
  ok('left alone, it takes a heart', await until(page, () => window.__sev.game.hp === 4));
  ok('and blood hits the screen', await until(page, () => window.__sev.lens.drops.length >= 6, null, 4000));
  ok('there is no cracked glass', await page.evaluate(() => !('cracks' in window.__sev.lens) && !window.__sev.lens.crack));
  ok('and the blood has faded out in under two seconds', await until(page, () => window.__sev.lens.drops.length === 0, null, 1900));

  // step 5: don't move
  await stage(page, { still: { kind: 'flayed', hold: 4 } }, 15);
  ok("DON'T MOVE: it appears in front of you", await until(page, () => window.__sev.game.monsters[0]?.state === 'staring'));
  await wait(page, 1500);
  await page.screenshot({ path: join(shots, '08-dont-move.png') });
  await page.mouse.move(300, 500); await page.mouse.down();
  ok('touching the screen is moving, and it takes you', await until(page, () => window.__sev.game.stats.taken === 1, null, 8000));
  await page.mouse.up();
  await stage(page, { still: { kind: 'hollow', hold: 2.5 } }, 17);
  ok('holding still, it leaves or gives you an opening', await until(page, () => ['leave', 'opening'].includes(window.__sev.game.monsters[0]?.state), null, 15000));
  ok('and you were not touched', await page.evaluate(() => window.__sev.game.stats.taken === 1));

  // creep
  await stage(page, { creep: { kind: 'flayed', length: 6 } }, 20);
  ok('CREEP: one is asleep ahead', await until(page, () => window.__sev.game.monsters[0]?.state === 'asleep'));
  await page.evaluate(() => { window.__sev.game.enc.next = 9999; });
  await wait(page, 1500);
  await page.screenshot({ path: join(shots, '09-asleep.png') });
  const headY = () => page.evaluate(() => [...window.__sev.views.values()].find((v) => !v.dead).actor.point('head').y);
  const down = await headY();
  ok('and it looks asleep: it is lying on the floor, head down', down < 0.6, down.toFixed(2));
  await page.mouse.move(300, 500); await page.mouse.down();
  ok('holding the screen creeps you forward', await until(page, () => window.__sev.game.enc?.p > 0.12, null, 10000));
  await page.mouse.up();
  await page.evaluate(() => { const e = window.__sev.game.enc; e.look = 'turning'; e.t = 0; });
  ok('its head turns', await until(page, () => window.__sev.game.enc?.look === 'looking', null, 6000));
  await wait(page, 600);
  await wait(page, 700);
  ok('it lifts itself to look', (await headY()) > down + 0.12);
  await page.screenshot({ path: join(shots, '10-freeze.png') });
  await page.evaluate(() => { const gm = window.__sev.game, e = gm.enc; e.p = 0.85; gm.s = e.from + e.p * e.length; e.look = 'looking'; e.t = 0; });
  await wait(page, 900);
  ok('late in the creep it is still in front of you', await page.evaluate(() => {
    const api = window.__sev, v = [...api.views.values()].find((x) => !x.dead), d = api.camera.getWorldDirection(api.camera.position.clone());
    return v.root.position.clone().sub(api.camera.position).setY(0).dot(d.setY(0).normalize()) > 0.4;
  }));
  await page.mouse.down();
  ok('moving while it looks wakes it', await until(page, () => window.__sev.game.phase === 'fight', null, 6000));
  await page.mouse.up();
  await page.evaluate(() => { for (const m of window.__sev.game.monsters) { m.u = 0.97; m.reach = 1e9; } });
  await wait(page, 700);
  ok('and it comes to where you are now, not to where you started', await page.evaluate(() => {
    const api = window.__sev, v = [...api.views.values()].find((x) => !x.dead), d = api.camera.getWorldDirection(api.camera.position.clone());
    const to = v.root.position.clone().sub(api.camera.position).setY(0);
    return to.length() < 2.4 && to.dot(d.setY(0).normalize()) > 0.3;
  }));

  // scream for help
  await stage(page, { scream: { kind: 'bloated' } }, 24);
  ok('SCREAM FOR HELP: the sign goes up', await until(page, () => window.__sev.game.phase === 'scream'));
  await wait(page, 700);
  await page.screenshot({ path: join(shots, '11-scream.png') });
  await page.evaluate(() => { window.__sev.game.rand = () => 0.9; });
  const nb = await page.locator('#dev-noise').boundingBox();
  await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2); await page.mouse.down();
  ok('holding Make noise is a scream, and the wrong thing answers', await until(page, () => window.__sev.game.phase === 'fight', null, 9000));
  await page.mouse.up();

  // it can hear you
  await stage(page, { scare: 'none' }, 27);
  await page.evaluate(() => { const gm = window.__sev.game; gm.plan.beats = [{ at: 999, scare: 'none' }]; gm.heardCool = 0; window.__sev.lastLine = null; });
  await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2); await page.mouse.down();
  ok('a scream on the walk brings one out with a line', await until(page, () => window.__sev.game.stats.heard === 1 && /hear|you/i.test(window.__sev.lastLine || ''), null, 9000));
  await page.mouse.up();
  await wait(page, 700);
  await page.screenshot({ path: join(shots, '12-heard.png') });

  // it repeats you, without a microphone
  await stage(page, { scare: 'repeat' }, 30);
  ok('with no microphone, the repeat falls back to a whisper', await until(page, () => window.__sev.lastRepeat === 'whisper', null, 8000));

  await page.keyboard.press('Escape');
  ok('Esc pauses', await page.evaluate(() => window.__sev.state === 'pause'));
  await wait(page, 300);
  await page.screenshot({ path: join(shots, '13-pause.png') });
  await page.click('#opt-blood2');
  ok('blood can be switched to black', await page.evaluate(() => window.__sev.gore.blood === false));
  await page.click('#opt-blood2');
  await page.click('#resume');

  await page.evaluate(() => { const gm = window.__sev.game; gm.monsters = []; gm.enc = null; gm.hold = 0; gm.phase = 'clear'; gm.phaseT = 3.9; gm.beat = gm.plan.beats.length; });
  ok('finishing a level leads down', await page.locator('#memo').waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false));
  await page.click('#memo-go');
  ok('to the cellar', await until(page, () => window.__sev.game.floor === 1 && window.__sev.state === 'play'));
  await stage(page, fight(), 6);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming');
  await page.evaluate(() => { const gm = window.__sev.game; gm.hp = 1; gm.monsters[0].u = 0.99; gm.monsters[0].reach = 1; });
  ok('the last heart ends it', await page.locator('#over').waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false));
  ok('and the card says what got you', await page.locator('#over-why').textContent().then((t) => /^IT REACHED YOU\. You died in/.test(t)));
  await page.screenshot({ path: join(shots, '14-it-has-you.png') });
  await page.click('#again');
  ok('Try again restarts the level', await until(page, () => window.__sev.state === 'play' && window.__sev.game.hp === 5 && window.__sev.game.floor === 1));
  ok('no errors on desktop', !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();

  // ---------- phone, landscape, real touches ----------
  let ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  const errs2 = [];
  page.on('pageerror', (e) => errs2.push(String(e)));
  await page.goto(base + '?dev');
  ok('phone: the bodies load', await until(page, () => window.__sev?.loaded, null, 90000));
  ok('phone: quality is max by default too', await page.evaluate(() => window.__sev.world.max === true && window.__sev.world.flash.castShadow));
  await wait(page, 800);
  await page.screenshot({ path: join(shots, '20-phone-title.png') });
  await page.tap('#play-swipe');
  await page.tap('#warn-go');
  await wait(page, 1200);
  await stage(page, fight(), 6);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  await freezeAt(page, 0.8);
  await wait(page, 3800);
  await page.screenshot({ path: join(shots, '21-phone-flayed.png') });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p[0], y: p[1] }] });
  const s = await swipeAt(page, 'rArm');
  await touch('touchStart', s.a); await wait(page, 40);
  await touch('touchMove', s.b); await wait(page, 40);
  await touch('touchEnd');
  ok('phone: a finger swipe cuts', await until(page, () => window.__sev.game.monsters[0].hp < 7, null, 6000), JSON.stringify(await mon(page)));
  await wait(page, 300);
  await page.screenshot({ path: join(shots, '22-phone-cut.png') });
  ok('no errors on the phone', !errs2.length, errs2.slice(0, 3).join(' | '));
  await ctx.close();

  // ---------- swipe play is on the menu for everyone: no ?dev, a phone, real touches ----------
  ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  await page.goto(base);
  ok('no ?dev: the game loads', await until(page, () => window.__sev?.loaded, null, 90000));
  ok('no ?dev: Play with swipe is on the menu next to Play with camera', await page.evaluate(() => {
    const a = document.getElementById('play').getBoundingClientRect(), b = document.getElementById('play-swipe').getBoundingClientRect();
    return b.width > 100 && Math.abs(a.left - b.left) < 40 && b.top - a.bottom < 20 && b.bottom < innerHeight;
  }));
  await page.tap('#play-swipe');
  await page.tap('#warn-go');
  ok('no ?dev: it starts in swipe mode', await page.evaluate(() => window.__sev.state === 'play' && window.__sev.mode === 'dev'));
  ok('no ?dev: the noise button is there', await page.locator('#dev-noise').isVisible());
  await wait(page, 800);
  await stage(page, fight(), 6);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  await freezeAt(page, 0.8);
  await wait(page, 3000);
  {
    const cd = await ctx.newCDPSession(page);
    const tc = (type, p) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p[0], y: p[1] }] });
    const q = await swipeAt(page, 'rArm');
    await tc('touchStart', q.a); await wait(page, 40);
    await tc('touchMove', q.b); await wait(page, 40);
    await tc('touchEnd');
  }
  ok('no ?dev: a finger swipe cuts', await until(page, () => window.__sev.game.monsters[0].hp < 7, null, 6000), JSON.stringify(await mon(page)));
  await ctx.close();

  // ---------- the shapes, with a real finger ----------
  ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  await page.goto(base);
  await until(page, () => window.__sev?.loaded, null, 90000);
  await page.tap('#play-swipe'); await page.tap('#warn-go'); await wait(page, 900);
  {
    const cd = await ctx.newCDPSession(page);
    const tc = (type, p) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p[0], y: p[1] }] });
    ok('the three weapons load', await page.evaluate(() => Object.keys(window.__sev.weapons.model).length === 3));
    await stage(page, { spiders: 14 }, 9);
    await until(page, () => window.__sev.game.monsters.length === 14 && window.__sev.game.monsters.every((m) => m.state !== 'pending'), null, 15000);
    await page.evaluate(() => { for (const m of window.__sev.game.monsters) { m.u = 0.5; m.reach = 1e9; } });
    await wait(page, 500);
    await tc('touchStart', [600, 210]);
    for (let k = 1; k <= 30; k++) { const a = k / 30 * Math.PI * 2; await tc('touchMove', [450 + Math.cos(a) * 150, 210 + Math.sin(a) * 140]); await wait(page, 18); }
    await tc('touchEnd');
    ok('drawing a circle throws the ring and clears the spiders', await until(page, () => window.__sev.game.cd.ring > 0 && window.__sev.game.monsters.every((m) => m.state === 'dead'), null, 4000), await page.evaluate(() => JSON.stringify(window.__sev.game.cd)));
    await page.evaluate(() => { const api = window.__sev, g = api.game; g.monsters = []; for (const v of api.views.values()) v.dispose(); api.views.clear(); });
    await stage(page, fight('warden'), 14);
    await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
    await freezeAt(page, 0.85);
    await wait(page, 2500);
    const at = await page.evaluate(() => { const api = window.__sev, v = [...api.views.values()][0], t = v.targets([], api.camera, innerWidth, innerHeight).find((q) => q.zone === 'torso'); return [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2]; });
    await tc('touchStart', at); await wait(page, 60); await tc('touchEnd');
    ok('a tap drives the spike in', await until(page, () => window.__sev.game.monsters[0].hp === 12 && window.__sev.game.cd.stab > 0, null, 4000), JSON.stringify(await mon(page)));
  }
  await ctx.close();

  // ---------- the two slides ----------
  ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  await page.goto(base);
  await until(page, () => window.__sev?.loaded, null, 90000);
  await page.tap('#play-swipe'); await page.tap('#warn-go');
  ok("the first game starts with the don't-move rule, slide one", await page.evaluate(() => window.__sev.state === 'how') && await until(page, () => document.getElementById('how-pic').naturalWidth > 100, null, 10000));
  await page.screenshot({ path: join(shots, '25-slide-1.png') });
  await page.tap('#how-pic');
  ok('a tap on the picture: slide two', await page.locator('#how-line').textContent().then((t) => /Move and it takes you/.test(t)));
  await page.screenshot({ path: join(shots, '26-slide-2.png') });
  await page.tap('#how-go');
  ok('then the game', await until(page, () => window.__sev.state === 'play' && window.__sev.mode === 'dev', null, 6000));
  ok('a first game forgives moving once', await page.evaluate(() => window.__sev.game.mercy === 1));
  ok('a hand shows the cut in the first fight, and goes when the first one lands', await until(page, () => [...document.querySelectorAll('.firstHand')].some((e) => e.style.visibility === 'visible'), null, 30000));
  await page.screenshot({ path: join(shots, '27-hand.png') });
  await page.evaluate(() => window.__sev.toTitle());
  await page.tap('#play-swipe');
  ok('neither the warning nor the slides come twice', await until(page, () => window.__sev.state === 'play', null, 6000));
  await page.evaluate(() => window.__sev.toTitle());
  await page.tap('#title summary'); await page.tap('#opt-how');
  ok('but How to play brings it back, and Skip leaves', await page.evaluate(() => window.__sev.state === 'how'));
  await page.tap('#how-skip');
  ok('back to the menu', await page.evaluate(() => window.__sev.state === 'title'));
  await ctx.close();

  // ---------- what the 12-17 play-test found ----------
  ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  {
    let release;
    const held = new Promise((r) => { release = r; });
    // everything a later level needs is kept back: Play must not wait for any of it
    await page.route(/(the-warden|the-cantor|rust-|hive-|bone-|sfx\/.*\.(wav|mp3|ogg|m4a))/, async (route) => { await held; route.continue(); });
    await page.goto(base);
    ok('Play can be pressed without the later levels or the sounds', await until(page, () => window.__sev?.ready && !document.getElementById('play-swipe').disabled && !window.__sev.loaded, null, 60000));
    release();
    ok('and they arrive behind it', await until(page, () => window.__sev.loaded === true, null, 90000));
  }
  ok('the menu has a way back to the arcade', await page.locator('#arcade-title').isVisible());
  await page.tap('#play-swipe'); await page.tap('#warn-go');
  await wait(page, 900);
  await page.tap('#pausebtn');
  ok('so does pause, on screen', await page.evaluate(() => { const r = document.getElementById('arcade-pause').getBoundingClientRect(); return r.height > 30 && r.bottom <= innerHeight && r.top >= 0; }));
  await page.tap('#resume');
  await stage(page, { fight: [{ kind: 'crawler', from: 'ceiling', after: 0.3, reach: 5 }] }, 9);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  await freezeAt(page, 0.45);
  await wait(page, 1500);
  await page.screenshot({ path: join(shots, '27-above-you.png') });
  const seen = await page.evaluate(() => {
    const api = window.__sev, v = [...api.views.values()][0], q = v.root.position.clone(); q.y -= 0.25; q.project(api.camera);
    return { key: api.words.key, x: +q.x.toFixed(2), y: +q.y.toFixed(2) };
  });
  ok('a ceiling crawler is announced', seen.key === 'above-you', JSON.stringify(seen));
  ok('and you can see it on the ceiling half way in', Math.abs(seen.x) < 1 && Math.abs(seen.y) < 1, JSON.stringify(seen));
  await page.evaluate(() => { const api = window.__sev, g = api.game; g.monsters = []; for (const v of api.views.values()) v.dispose(); api.views.clear(); });
  await stage(page, { creep: { kind: 'flayed', length: 6 } }, 16);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'asleep');
  await page.evaluate(() => { const e = window.__sev.game.enc; e.next = 9999; e.look = 'turning'; e.t = 0.2; window.__keep = setInterval(() => { e.t = Math.min(e.t, 0.5); }, 30); });
  ok('the sleeper stirring is lettering, not three blocks', await until(page, () => window.__sev.words.key === 'waking' && window.__sev.words.img.waking.naturalWidth > 100, null, 8000));
  await page.evaluate(() => { clearInterval(window.__keep); const e = window.__sev.game.enc; e.look = 'looking'; e.t = 0; e.p = 0.5; });
  const bar = await page.evaluate(async () => {
    const api = window.__sev, c = document.getElementById('lens').getContext('2d'), k = c.canvas.width / innerWidth, calls = [], orig = c.fillRect.bind(c);
    c.fillRect = (x, y, w, h) => { if (c.fillStyle === '#d9cfb8' && w > innerWidth * 0.2 && h < 12) calls.push(y); orig(x, y, w, h); };
    await new Promise((r) => setTimeout(r, 400));
    c.fillRect = orig;
    return { ys: [...new Set(calls.map((y) => Math.round(y / innerHeight * 100)))], key: api.words.key };
  });
  ok('the creep bar is below the FREEZE lettering', bar.ys.length > 0 && bar.ys.every((y) => y > 80), JSON.stringify(bar));
  await page.evaluate(() => { const g = window.__sev.game; g.enc = null; g.monsters = []; g.phase = 'dead'; g.hp = 0; g.emit('dead', {}); });
  ok('and game over has the arcade button, on screen', await page.locator('#over').waitFor({ state: 'visible', timeout: 15000 }).then(() => page.evaluate(() => { const r = document.getElementById('arcade-over').getBoundingClientRect(); return r.height > 30 && r.bottom <= innerHeight && r.top >= 0; }), () => false));
  await page.screenshot({ path: join(shots, '28-over.png') });
  await ctx.close();

  // ---------- the camera button still asks for the camera, without ?dev too ----------
  page = await browser.newPage({ viewport: { width: 900, height: 640 } });
  await page.addInitScript(() => { try { localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  await page.goto(base);
  await until(page, () => window.__sev?.loaded, null, 90000);
  await page.click('#play');
  await page.click('#warn-go');
  ok('the first time, playing with the camera opens the setup', await page.locator('#tut-head').filter({ hasText: 'TURN ON THE CAMERA' }).isVisible());
  ok('and says the picture stays on the phone', await page.getByText('The picture never leaves it').isVisible());
  ok('with a way out to swipe', await page.getByText('Use swipe instead').isVisible());
  await wait(page, 400);
  await page.screenshot({ path: join(shots, '30-needs-camera.png') });
  ok('and nothing is running', await page.evaluate(() => window.__sev.game === null));
  await page.close();
} finally {
  await browser.close();
  server?.close();
}
console.log(`play: ${pass + bad.length} checks, ${bad.length} failed.`);
process.exit(bad.length ? 1 : 0);
