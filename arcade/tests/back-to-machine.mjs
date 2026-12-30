// real touch: from a machine, PLAY opens the game; BACK to the arcade lands at the SAME machine (its PLAY card up), for a Lab, a Stage and a Retro Corner machine.   node arcade/tests/back-to-machine.mjs
import {serve,sleep} from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import {globSync} from 'node:fs'; import {pathToFileURL} from 'node:url'; import path from 'node:path';
const {chromium} = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..').replaceAll('\\', '/') + '/', s0 = await serve([['/', ROOT]]), BASE = `http://127.0.0.1:${s0.address().port}/`;
const {SPOTS} = await import(pathToFileURL(ROOT + 'arcade/places.js').href); let bad = 0;
const b = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu']}), c = await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
const state = (p) => p.evaluate(() => { const m = window.__arcade?.lobby?.me, e = document.querySelector('#hubAct'); return {me: m ? {x: m.x, z: m.z} : null, t: e && !e.hidden ? e.innerText.replace(/\n/g, ' ') : null}; });
for (const id of ['minebot', 'jukebox', 'quake']) {
  const sp = SPOTS.find((s) => (s.at || s.cab.id) === id), p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log(id, 'ERR', String(e).slice(0, 140)); });
  await p.goto(BASE + 'arcade/?offline=1&at=' + id); await sleep(7000);
  const d0 = (st) => st.me ? Math.hypot(st.me.x - sp.front.x, st.me.z - sp.front.z) : 99;
  let st = await state(p); if (d0(st) > 2 || !/PLAY/.test(st.t || '')) { bad++; console.log(id, 'did not arrive at its machine first', JSON.stringify(st)); }
  await p.tap('#hubAct'); await sleep(5000); const left = !/\/arcade\/(\?|$)/.test(p.url()); if (!left) { bad++; console.log(id, 'PLAY did not leave the arcade', p.url()); }
  await p.goBack({waitUntil: 'load'}).catch(() => {}); await p.waitForFunction(() => window.__arcade?.lobby?.me, null, {timeout: 60000}).catch(() => {}); await sleep(7000);
  st = await state(p); const d = d0(st); if (d > 2 || !/PLAY/.test(st.t || '')) { bad++; console.log(id, 'back in the arcade, NOT at its machine:', d.toFixed(1), 'm', JSON.stringify(st), p.url()); }
  console.log(id, '| away:', left, '| back at', d.toFixed(2), 'm |', st.t); await p.close();
}
await b.close(); s0.close(); console.log(bad ? bad + ' FAILED' : 'back-to-machine ok: three machines, back lands at the same one'); process.exit(bad ? 1 : 0);
