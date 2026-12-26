// node text_scan.mjs <root> <outdir> [game ...]  (ORI=port|land): per round, every visible text is whole on screen, and text on a plank stays 10 % away from its ropes; LIST ONLY
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();

import { GAMES } from './main_games.mjs';
const ids = process.argv.slice(4).length ? process.argv.slice(4) : GAMES.map((g) => g.id); const sizes = { land: [[844, 390]], port: [[390, 844]] }[process.env.ORI || 'port'] || [[390, 844]]; let found = 0;
for (const id of ids) for (const [w, h] of sizes) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  try { await p.goto(`http://127.0.0.1:${srv.address().port}/party/?game=${id}&cpu=1&oven=1`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__party && window.__party.mode === 'card', null, { timeout: 60000 }); await p.evaluate(() => window.__party.skip());
    await p.waitForFunction(() => window.__party.core && window.__party.mode === 'play' && window.__party.core.t > 1.2, null, { timeout: 60000 });
    const out = await p.evaluate(() => { const o = [], W = innerWidth, H = innerHeight; const els = [...document.body.querySelectorAll('#hud *, #hint, #big, .qhint, #you, #timer, #lightband, #pad *, .nr-ban, .nr-gain, #famnext')];
      for (const e of els) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05 || e.hidden) continue; const tx = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()); if (!tx.length) continue; const rg = document.createRange(); rg.selectNodeContents(e); const q = rg.getBoundingClientRect(); if (q.width < 2) continue; const name = (e.id || e.className || e.tagName) + ':' + e.textContent.trim().slice(0, 18);
        if (q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1) o.push('CUT ' + name + ' [' + [q.left, q.top, q.right, q.bottom].map(Math.round) + '] of ' + W + 'x' + H);
        if (/plank|ui\/plank/.test(cs.backgroundImage) && !/^(HTML|BODY)$/.test(e.tagName)) { const r = e.getBoundingClientRect(); if (q.left < r.left + r.width * .1 || q.right > r.right - r.width * .1) o.push('ROPE ' + name + ' text ' + Math.round((q.left - r.left) / r.width * 100) + '% / ' + Math.round((r.right - q.right) / r.width * 100) + '%'); } }
      return o; });
    if (out.length) { found += out.length; console.log(id.padEnd(9), `${w}x${h}`, out.join(' | ')); } else console.log(id.padEnd(9), `${w}x${h}`, 'ok');
  } catch (e) { console.log(id.padEnd(9), `${w}x${h}`, 'ERR', String(e.message).slice(0, 80)); }
  if (errs.length) console.log('  page errors', errs.slice(0, 2).join('|')); await p.context().close(); }
await b.close(); srv.close(); console.log('TEXT SCAN DONE, items:', found);
