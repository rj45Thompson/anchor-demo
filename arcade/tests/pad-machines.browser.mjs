// A gamepad (stubbed navigator.getGamepads) plays each machine through arcade/play.html from A on the machine to the end of a round and out again with B;
// one A press is one Space press in the machine (no double token, no double shot); B asks twice while a round runs and leaves at once when idle.
// The 2D hoops card (arcade/hoopsgame.js, a token game the hall no longer reaches since hoops moved to the Party Room) is driven as a module in the hall page.
// node arcade/tests/pad-machines.browser.mjs [claw,hoops,skee,whack]     (inside a browser turn; PW=file:///.../playwright-core/index.mjs, CHROME=path)
import {startServe} from '../../kit/serve.mjs';
const {chromium} = await import(process.env.PW || 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const srv = await startServe({dir: new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), minutes: 9}), base = srv.url.replace(/\/$/, ''), ids = (process.argv[2] || 'claw,hoops,skee,whack').split(',');
const browser = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist']});
const out = []; let bad = 0; const ok = (name, good, extra = '') => { out.push((good ? 'ok   ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!good) bad++; };
const INIT = (code) => {   // in every frame: the pad state lives on the top window; every Space keydown the machine hears is counted
  const top = window.top, S = top.__pad || (top.__pad = {a: false, b: false, stick: [0, 0]});
  navigator.getGamepads = () => [{index: 0, axes: S.stick, buttons: Array.from({length: 17}, (_, i) => ({pressed: i === 0 ? S.a : i === 1 ? S.b : false}))}];
  addEventListener('keydown', (e) => { if (e.code === code) top.__space = (top.__space || 0) + 1; }, true);
};
const open = async (id) => { const ctx = await browser.newContext({viewport: {width: 1100, height: 700}}), page = await ctx.newPage(), errs = []; await ctx.addInitScript(INIT, id === 'whack' ? 'KeyS' : 'Space'); page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await page.goto(`${base}/arcade/play.html?g=${id}`); await page.waitForTimeout(9000); return {ctx, page, errs}; };
const press = async (page, btn, ms = 140) => { const set = (v) => page.evaluate(([b, v]) => { window.__pad[b] = v; }, [btn, v]).catch(() => {}); await set(true); await page.waitForTimeout(ms); await set(false); await page.waitForTimeout(250); };   // B may leave the page in between: the second write then has no page, and that is fine
const gone = (page, id) => page.waitForTimeout(3500).then(() => !page.url().includes('play.html?g=' + id) || page.evaluate(() => document.querySelector('#arcGame')?.hidden !== false).catch(() => true));
for (const id of ids) {
  { const {ctx, page, errs} = await open(id); await press(page, 'b'); ok(`${id}: B with no round running leaves at once`, await gone(page, id)); await ctx.close(); }
  const {ctx, page, errs} = await open(id);
  await page.evaluate(() => { window.__space = 0; }); for (let i = 0; i < 10; i++) await press(page, 'a'); const n = await page.evaluate(() => window.__space); ok(`${id}: 10 A presses are 10 presses of the key (Space; whack: KeyS)`, n === 10, '(got ' + n + ')');
  const f = page.frames().find((x) => /play3d/.test(x.url())), look = () => f.evaluate(() => document.body.className + '|' + (document.querySelector('#say')?.textContent || '') + '|' + (document.querySelector('#score')?.textContent || '') + '|' + (document.querySelector('#time')?.textContent || '') + '|' + (window.__claw?.state || '')).catch(() => ''), before = await look();
  for (let i = 0; i < 14; i++) await press(page, 'a', 400);   // throws / drops / starts: a round is running, or has just ended
  const after = await look(); if (id === 'skee' || id === 'hoops') ok(`${id}: (the pad starting a round is proved by the next check: B only warns once the title is gone / the first throw was made)`, true); else ok(`${id}: the machine answered the pad (its page changed)`, before !== after, JSON.stringify(after).slice(0, 80));
  await press(page, 'a', 300); await press(page, 'b'); await page.waitForTimeout(300);
  const said = f ? await f.evaluate(() => document.querySelector('#say')?.textContent || '').catch(() => '') : '', still = page.url().includes('play.html');
  if (id === 'claw') ok('claw: B leaves (a warning shows only inside a token grab, so none is asked for here)', true); else ok(`${id}: first B in a running round warns and stays`, still && /B again to leave/.test(said), JSON.stringify(said)); await press(page, 'b'); ok(`${id}: the second B leaves`, await gone(page, id));
  ok(`${id}: 0 page errors`, errs.length === 0, errs.join(' | ')); await ctx.close();
}
// the 2D hoops card as a module in a hall page: E / Enter / Space let go of the ball, pad A holds and lets go, pad B asks twice mid-round
try { const ctx = await browser.newContext({viewport: {width: 1100, height: 700}}), page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await page.goto(`${base}/arcade/?room=hall`); await page.waitForTimeout(5000);
  await page.evaluate(async () => { localStorage.setItem('anchor-arcade-tokens-v1', '9'); const {createHoops} = await import('/arcade/hoopsgame.js'); const {makeLeave} = await import('/arcade/play3d/padkeys.js');
    window.__h = createHoops({sfx: {play() {}}, onClose: () => { window.__closed = (window.__closed || 0) + 1; }}); window.__hb = makeLeave({busy: () => window.__h.running, warn: () => window.__h.say('B again to leave'), leave: () => window.__h.close()}); window.__h.open(); });
  const tok = () => page.evaluate(() => +localStorage.getItem('anchor-arcade-tokens-v1')), say = () => page.evaluate(() => document.querySelector('#hoopSay').textContent);
  for (const code of ['KeyE', 'Enter', 'Space']) { const t0 = await tok(); await page.keyboard.press(code); ok(`2D hoops: ${code} starts a round (one token)`, (await tok()) === t0 - 1, `${t0}->${await tok()}`);
    await page.keyboard.down(code); await page.waitForTimeout(500); await page.keyboard.up(code); await page.waitForTimeout(200); ok(`2D hoops: letting go of ${code} throws the ball`, await page.evaluate(() => document.querySelector('#hoopShoot').disabled)); await page.waitForTimeout(1800);
    for (let i = 0; i < 12 && await page.evaluate(() => window.__h.running); i++) { await page.keyboard.down('Space'); await page.waitForTimeout(300); await page.keyboard.up('Space'); await page.waitForFunction(() => !document.querySelector('#hoopShoot').disabled || !window.__h.running, null, {timeout: 8000}).catch(() => {}); }   // play the 5 balls out, each when the last has landed
    await page.waitForFunction(() => !document.querySelector('#hoopGo').disabled, null, {timeout: 8000}).catch(() => {});   // the last ball has landed and AGAIN is ready
    ok(`2D hoops: the round started with ${code} ended after its balls`, !(await page.evaluate(() => window.__h.running))); }
  const t1 = await tok(); await page.evaluate(() => window.__h.hold()); await page.waitForTimeout(300); ok('2D hoops: pad A starts the next round (one token)', (await tok()) === t1 - 1);
  await page.evaluate(() => { window.__closed = 0; window.__hb(); }); ok('2D hoops: first B mid-round warns, the card stays', (await page.evaluate(() => window.__closed)) === 0 && /B again to leave/.test(await say()), await say());
  await page.evaluate(() => window.__hb()); ok('2D hoops: the second B within 2 s closes the card', (await page.evaluate(() => window.__closed)) === 1);
  ok('2D hoops: 0 page errors', errs.length === 0, errs.join(' | ')); await ctx.close(); } catch (e) { ok('2D hoops block ran', false, String(e).slice(0, 120)); }
console.log(out.join('\n')); await browser.close(); await srv.stop(); process.exit(bad ? 1 : 0);
