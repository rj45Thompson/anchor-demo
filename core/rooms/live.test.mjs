// node core/rooms/live.test.mjs
import fs from 'node:fs'; import { inApp, liveUrl, LINE } from './live.js';
let bad = 0; const ck = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
ck(!inApp(), 'a browser is not our app'); globalThis.AppHost = {}; ck(inApp(), 'the Android app is'); delete globalThis.AppHost; globalThis.ARCADE_PC = true; ck(inApp(), 'the Windows program is');
ck(liveUrl('/brawler/index.html') === 'https://rj45thompson.github.io/anchor-demo/brawler/', 'a game opens its own live page'); ck(liveUrl('/bomber/', '?join=ABCD') === 'https://rj45thompson.github.io/anchor-demo/bomber/?join=ABCD', 'a friend\'s code comes along'); ck(liveUrl('/ogtd/online.html', '#ABCD').endsWith('/ogtd/online.html#ABCD'), 'a page with a name keeps it'); ck(liveUrl('/astro/index.html', '?online=1') === 'https://rj45thompson.github.io/starfighter/remix/?online=1', 'Astro Miner lives beside the arcade');
ck(LINE === 'Online uses the web version. Progress there is separate.', 'the line');
const root = new URL('../../', import.meta.url); for (const f of ['bomber/net.js', 'brawler/net.js', 'volley/net.js', 'swarmbreak/net.js', 'puzzle/words/net.js', 'ogtd/mp/net.js', 'dragcars/online.js', 'void-titan/net.js']) { const t = fs.readFileSync(new URL(f, root), 'utf8'), at = t.indexOf('if (inApp())') + 1 || t.indexOf('if(inApp())') + 1; ck(at && !/import\(TRYSTERO\)|new WebSocket/.test(t.slice(0, at).replace(/^import .*$|\/\/.*$/gm, '')), f + ': asks before it calls anyone'); }
process.exit(bad ? 1 : 0);
