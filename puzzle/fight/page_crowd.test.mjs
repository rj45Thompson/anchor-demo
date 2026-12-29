// Gem Brawl with 3 and 4 players on a wide screen (B76): the right-hand fighter stands beside the last board, not on it, and not on that board's name; the fighters of the middle boards are not drawn on top of each other. Run in the browser turn line:
//   node puzzle/fight/page_crowd.test.mjs [root]
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path';
const root=process.argv[2]||path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),'..','..'); const PFX='x';
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const srv=createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]); let f=path.join(root,u);if(/[\\/]$/.test(f))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();return}r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(d)})}).listen(0,'127.0.0.1');
await new Promise(r=>srv.once('listening',r)); const B='http://127.0.0.1:'+srv.address().port;
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const out='D:/code/anchor-demo/puzzle/_shots/', res={};

let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } else console.log('ok  ', what); };
for (const [W, H] of [[844, 390], [1280, 720]]) for (const n of [3, 4]) {
 const c = await b.newContext({ viewport: { width: W, height: H } }), p = await c.newPage();
 await p.goto(B + '/puzzle/fight/index.html?cb=' + Date.now()); await p.waitForTimeout(2500);
 await p.evaluate((n) => { const q = [...document.querySelectorAll('#menu button')].find(x => x.textContent.trim() === n + 'P'); if (q) q.click(); }, n); await p.waitForTimeout(300);
 await p.evaluate(() => document.querySelector('#menu .plate.big')?.click()); await p.waitForTimeout(6000);
 const r = await p.evaluate(() => { const v = window.__view, bs = v.boards(), T = v.T, cam = v.cam, last = bs[bs.length - 1], px = (w) => { const q = w.clone().project(cam); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; };
  const box = new T.Box3().setFromObject(last.ch), xs = [], ys = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) { const [a, d] = px(new T.Vector3(x, y, z)); xs.push(a); ys.push(d); }
  const rim = px(new T.Vector3(last.root.position.x + 3.6, box.min.y, last.root.position.z))[0], fx = Math.min(...xs), fr = { l: fx, r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
  const tag = last.tag.getBoundingClientRect(), tagHit = tag.right > fr.l && tag.left < fr.r && tag.bottom > fr.t && tag.top < fr.b && tag.width > 0;
  const shown = bs.slice(1, -1).filter(q => q.ch.visible).length;
  return { fx, rim, tagHit, shown, nm: bs.length }; });
 check(r.fx >= r.rim - 2, `${W}x${H} ${n}P: the right-hand fighter starts at ${Math.round(r.fx)} px, the last board's rim is at ${Math.round(r.rim)} px`);
 check(!r.tagHit, `${W}x${H} ${n}P: the last board's name is not behind the fighter`);
 check(r.shown === 0, `${W}x${H} ${n}P: no fighter is drawn over the others in the middle (${r.shown} shown)`);
 await c.close(); }
await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exitCode = bad ? 1 : 0;
