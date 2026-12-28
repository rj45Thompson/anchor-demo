// Gem Brawl on a phone, on the real page: the rival's fox and RIVAL sign clear of the stats row (B3) and the landing mark (B4). Run in the browser turn line:
//   node puzzle/fight/page_layout.test.mjs
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path';
const root=process.argv[2]||path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),'..','..'); const PFX='x';
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const srv=createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]); let f=path.join(root,u);if(/[\\/]$/.test(f))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();return}r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(d)})}).listen(0,'127.0.0.1');
await new Promise(r=>srv.once('listening',r)); const B='http://127.0.0.1:'+srv.address().port;
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const out='D:/code/anchor-demo/puzzle/_shots/', res={};

let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } else console.log('ok  ', what); };
for (const [W, H] of [[360, 640], [390, 844]]) {
 const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }), p = await c.newPage();
 await p.goto(B + '/puzzle/fight/index.html?cb=' + Date.now()); await p.waitForTimeout(2500); await p.evaluate(() => { const b = document.querySelector('#menu .plate.big'); if (b) b.click(); }); await p.waitForTimeout(2500);
 const r = await p.evaluate(() => { const v = window.__view, bs = v.boards(), strip = document.querySelector('#strip').getBoundingClientRect().bottom, box = new v.T.Box3().setFromObject(bs[1].ch || bs[1].root), ys = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) ys.push((1 - new v.T.Vector3(x, y, z).project(v.cam).y) / 2 * innerHeight); return { strip, rivalTop: Math.min(...ys), land: !!(bs[0].land && bs[0].land.some((m) => m.visible)) }; });
 check(r.rivalTop >= r.strip - 2, `${W}x${H}: the rival's fox and sign start below the stats row (top ${Math.round(r.rivalTop)}, row bottom ${Math.round(r.strip)})`); check(r.land, `${W}x${H}: a landing mark shows where the pair will land`);
 await c.close(); }
await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exitCode = bad ? 1 : 0;
