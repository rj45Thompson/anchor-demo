// Draws the game's button plates, panel, pause plates and logo into ../ui/ as PNGs.
//   node severance/tools/make-ui.mjs [path to playwright-core]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || (require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] || 'playwright-core'));
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
const files = await p.evaluate(() => {
  let seed = 9;
  const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const out = {};
  function ragged(g, x, y, w, h, j) {
    g.beginPath();
    const s = 18;
    g.moveTo(x, y);
    for (let i = x; i < x + w; i += s) g.lineTo(i, y + (R() - 0.5) * j);
    for (let i = y; i < y + h; i += s) g.lineTo(x + w + (R() - 0.5) * j, i);
    for (let i = x + w; i > x; i -= s) g.lineTo(i, y + h + (R() - 0.5) * j);
    for (let i = y + h; i > y; i -= s) g.lineTo(x + (R() - 0.5) * j, i);
    g.closePath();
  }
  function blood(g, x, y, r, drips, col = '#6f0306') {
    g.fillStyle = col;
    g.beginPath();
    for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * r, rr = r * (0.25 + R() * 0.5); g.moveTo(x + Math.cos(a) * d + rr, y + Math.sin(a) * d); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, 6.29); }
    g.fill();
    for (let i = 0; i < drips; i++) {
      const dx = x + (R() - 0.5) * r * 2.4, l = r * (0.8 + R() * 2), w = r * (0.12 + R() * 0.16);
      g.fillRect(dx - w / 2, y, w, l); g.beginPath(); g.arc(dx, y + l, w * 0.9, 0, 6.29); g.fill();
    }
  }
  function steel(g, w, h, base) {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) {
      const v = R();
      g.fillStyle = v < 0.5 ? `rgba(0,0,0,${R() * 0.35})` : v < 0.85 ? `rgba(110,48,14,${R() * 0.28})` : `rgba(200,190,170,${R() * 0.1})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 9, 1 + R() * 3);
    }
  }
  function rivet(g, x, y, r) {
    g.fillStyle = '#0a0908'; g.beginPath(); g.arc(x + 1.5, y + 2, r, 0, 6.29); g.fill();
    g.fillStyle = '#4c463d'; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill();
    g.fillStyle = 'rgba(230,220,200,.35)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.38, 0, 6.29); g.fill();
  }
  function scratches(g, w, h, n) {
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      g.strokeStyle = `rgba(200,190,170,${0.05 + R() * 0.14})`; g.lineWidth = 0.6 + R() * 1.4;
      const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * w * 0.4, y + (R() - 0.5) * h * 0.5); g.stroke();
    }
  }
  function plate(state) {
    seed = 31;
    const c = cv(384, 144), g = c.getContext('2d');
    const base = { n: '#211e1b', h: '#2e2521', p: '#4a0709', d: '#171614' }[state];
    const off = state === 'p' ? 4 : 0;
    ragged(g, 8 + off, 8 + off, 364, 124, 6);
    g.save(); g.clip(); steel(g, 384, 144, base); scratches(g, 384, 144, 26); g.restore();
    g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 4; ragged(g, 8 + off, 8 + off, 364, 124, 6); g.stroke();
    g.strokeStyle = { n: '#5c0f10', h: '#a3161a', p: '#d02a24', d: '#312e2a' }[state]; g.lineWidth = 3; g.strokeRect(27 + off, 27 + off, 328, 86);
    for (const [x, y] of [[20, 20], [360, 20], [20, 120], [360, 120]]) rivet(g, x + off, y + off, 6);
    if (state === 'h') blood(g, 340 + off, 30, 15, 3);
    if (state === 'p') blood(g, 46, 30, 18, 4, '#9d0a0d');
    return c.toDataURL('image/png');
  }
  for (const s of ['n', 'h', 'p', 'd']) out['btn-' + s + '.png'] = plate(s);
  {
    seed = 77;
    const c = cv(512, 512), g = c.getContext('2d');
    ragged(g, 8, 8, 494, 494, 12);
    g.save(); g.clip(); steel(g, 512, 512, 'rgb(17,15,13)'); scratches(g, 512, 512, 70); g.restore();
    g.strokeStyle = '#000'; g.lineWidth = 6; ragged(g, 8, 8, 494, 494, 12); g.stroke();
    g.strokeStyle = 'rgba(120,18,20,.75)'; g.lineWidth = 3; g.strokeRect(34, 34, 444, 444);
    for (const [x, y] of [[26, 26], [486, 26], [26, 486], [486, 486]]) rivet(g, x, y, 9);
    blood(g, 455, 30, 30, 6);
    blood(g, 40, 476, 24, 2);
    out['panel.png'] = c.toDataURL('image/png');
  }
  for (const s of ['n', 'h', 'p']) {
    seed = 5;
    const c = cv(128, 128), g = c.getContext('2d');
    ragged(g, 6, 6, 116, 116, 5);
    g.save(); g.clip(); steel(g, 128, 128, { n: '#211e1b', h: '#2e2521', p: '#4a0709' }[s]); g.restore();
    g.strokeStyle = { n: '#5c0f10', h: '#a3161a', p: '#d02a24' }[s]; g.lineWidth = 4; g.strokeRect(16, 16, 96, 96);
    g.fillStyle = '#d9cfb8'; g.fillRect(42, 37, 15, 54); g.fillRect(71, 37, 15, 54);
    out['pause-' + s + '.png'] = c.toDataURL('image/png');
  }
  {
    seed = 13;
    const c = cv(1200, 600), g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const word = (t, y, size, fill, glow) => {
      g.font = `900 ${size}px Impact, "Arial Black", sans-serif`;
      g.shadowColor = glow; g.shadowBlur = 60;
      g.strokeStyle = '#000'; g.lineWidth = 20; g.strokeText(t, 600, y);
      g.shadowBlur = 0;
      g.fillStyle = fill; g.fillText(t, 600, y);
    };
    word("DON'T", 165, 262, '#c9c1ae', 'rgba(150,0,0,.85)');
    word('MOVE', 410, 290, '#8d0a0d', 'rgba(150,0,0,.95)');
    // scratched out, eaten and dripping
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.5})`; g.fillRect(R() * 1200, R() * 600, 1 + R() * 12, 1 + R() * 4); }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 34; i++) {
      g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 1.5 + R() * 3.5;
      const x = 100 + R() * 1000, y = 60 + R() * 440; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.3) * 240, y + (R() - 0.2) * 160); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#7c0508';
    for (let i = 0; i < 13; i++) { const x = 190 + R() * 830, y = 470 + R() * 30, l = 30 + R() * 92, w = 7 + R() * 11; g.fillRect(x, y, w, l); g.beginPath(); g.arc(x + w / 2, y + l, w * 0.9, 0, 6.29); g.fill(); }
    out['logo.png'] = c.toDataURL('image/png');
  }
  return out;
});
for (const [n, u] of Object.entries(files)) writeFileSync(join(out, n), Buffer.from(u.split(',')[1], 'base64'));
console.log(Object.keys(files).join(' '));
await b.close();
