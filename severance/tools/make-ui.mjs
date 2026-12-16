// Draws the game's button plates, paper panel and logo into ../ui/ as PNGs.
//   node severance/tools/make-ui.mjs <path to playwright-core>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright-core');
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
const files = await p.evaluate(() => {
  let seed = 9;
  const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const out = {};
  function torn(g, x, y, w, h, j) {
    g.beginPath();
    const step = 22;
    g.moveTo(x, y);
    for (let i = x; i < x + w; i += step) g.lineTo(i, y + (R() - 0.5) * j);
    for (let i = y; i < y + h; i += step) g.lineTo(x + w + (R() - 0.5) * j, i);
    for (let i = x + w; i > x; i -= step) g.lineTo(i, y + h + (R() - 0.5) * j);
    for (let i = y + h; i > y; i -= step) g.lineTo(x + (R() - 0.5) * j, i);
    g.closePath();
  }
  function splat(g, x, y, r) {
    g.fillStyle = '#9d050c';
    g.beginPath();
    for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * r, rr = r * (0.25 + R() * 0.5); g.moveTo(x + Math.cos(a) * d + rr, y + Math.sin(a) * d); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, 6.29); }
    for (let i = 0; i < 7; i++) { const a = R() * 6.28, d = r * (1.2 + R()), rr = r * (0.06 + R() * 0.14); g.moveTo(x + Math.cos(a) * d + rr, y + Math.sin(a) * d); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, 6.29); }
    g.fill();
  }
  function plate(state) {
    seed = 31;
    const c = cv(384, 144), g = c.getContext('2d');
    const paper = { n: '#e9d29b', h: '#f6e3b0', p: '#c8101a', d: '#9a9788' }[state];
    const ink = { n: '#8e0b10', h: '#c8101a', p: '#f6e3b0', d: '#5f5d55' }[state];
    const off = state === 'p' ? 6 : 0;
    g.fillStyle = 'rgba(0,0,0,.85)';
    if (state !== 'p') { torn(g, 14, 16, 362, 120, 7); g.fill(); }
    seed = 31;
    torn(g, 8 + off, 8 + off, 362, 120, 7);
    g.fillStyle = paper; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '60,30,0' : '255,255,230'},${0.04 + R() * 0.08})`; g.fillRect(R() * 384, R() * 144, 1 + R() * 3, 1 + R() * 2); }
    g.restore();
    g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(23 + off, 22 + off, 332, 92);
    g.lineWidth = 2.5; g.strokeRect(33 + off, 32 + off, 312, 72);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(0,0,0,.35)'; const y = R() < 0.5 ? 17 + R() * 14 : 105 + R() * 14; g.fillRect(20 + R() * 340 + off, y + off, 1 + R() * 5, 1 + R() * 3); }
    g.globalCompositeOperation = 'source-over';
    // a staple in the top left corner
    g.save(); g.translate(30 + off, 16 + off); g.rotate(-0.6);
    g.strokeStyle = state === 'd' ? '#77756c' : '#b9c0c9'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-18, 6); g.lineTo(-18, -4); g.lineTo(18, -4); g.lineTo(18, 6); g.stroke(); g.restore();
    if (state === 'h' || state === 'p') splat(g, 352 + off, 116 + off, 16);
    return c.toDataURL('image/png');
  }
  for (const s of ['n', 'h', 'p', 'd']) out['btn-' + s + '.png'] = plate(s);
  // the paper panel behind menus
  {
    seed = 77;
    const c = cv(512, 512), g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.8)'; torn(g, 20, 24, 484, 482, 10); g.fill();
    seed = 77;
    torn(g, 10, 10, 484, 484, 10); g.fillStyle = '#efe6cc'; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '70,45,10' : '255,255,240'},${0.03 + R() * 0.06})`; g.fillRect(R() * 512, R() * 512, 1 + R() * 3, 1 + R() * 2); }
    g.restore();
    g.fillStyle = '#d8ccA8'; g.beginPath(); g.moveTo(494, 426); g.lineTo(426, 494); g.lineTo(428, 428); g.closePath(); g.fill();
    g.fillStyle = 'rgba(120,70,20,.16)'; g.beginPath(); g.arc(452, 62, 38, 0, 6.29); g.arc(452, 62, 28, 0, 6.29, true); g.fill();
    splat(g, 44, 470, 20);
    out['panel.png'] = c.toDataURL('image/png');
  }
  // square plate for the pause button
  {
    for (const s of ['n', 'h', 'p']) {
      seed = 5;
      const c = cv(128, 128), g = c.getContext('2d');
      torn(g, 6, 6, 116, 116, 6); g.fillStyle = { n: '#e9d29b', h: '#f6e3b0', p: '#c8101a' }[s]; g.fill();
      g.strokeStyle = s === 'p' ? '#f6e3b0' : '#8e0b10'; g.lineWidth = 5; g.strokeRect(17, 17, 94, 94);
      g.fillStyle = g.strokeStyle; g.fillRect(41, 36, 16, 56); g.fillRect(71, 36, 16, 56);
      out['pause-' + s + '.png'] = c.toDataURL('image/png');
    }
  }
  // the logo: two stamped words, the second one cut in half
  {
    seed = 13;
    const word = (g, t, y, size, fill) => {
      g.font = `900 ${size}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.fillStyle = '#000'; g.fillText(t, 612, y + 12);
      g.strokeStyle = '#120807'; g.lineWidth = 22; g.strokeText(t, 600, y);
      g.fillStyle = fill; g.fillText(t, 600, y);
    };
    const src = cv(1200, 620), s = src.getContext('2d');
    word(s, 'SEVERANCE', 190, 250, '#f1e4bd');
    word(s, 'PACKAGE', 440, 250, '#e0121c');
    const c = cv(1200, 660), g = c.getContext('2d');
    splat(g, 1000, 150, 90); splat(g, 170, 520, 70);
    const cut = (top) => {
      g.save(); g.beginPath();
      if (top) { g.moveTo(0, 0); g.lineTo(1200, 0); g.lineTo(1200, 372); g.lineTo(0, 500); }
      else { g.moveTo(0, 500); g.lineTo(1200, 372); g.lineTo(1200, 660); g.lineTo(0, 660); }
      g.closePath(); g.clip();
      if (top) g.drawImage(src, 0, 0); else { g.translate(34, 26); g.drawImage(src, 0, 0); }
      g.restore();
    };
    cut(true); cut(false);
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(30, 510); g.lineTo(1180, 386); g.stroke();
    g.fillStyle = '#b3060e';
    for (let i = 0; i < 9; i++) { const x = 130 + i * 118 + R() * 40, y = 500 - x * 0.107 + 14, l = 40 + R() * 100, w = 9 + R() * 12; g.fillRect(x, y, w, l); g.beginPath(); g.arc(x + w / 2, y + l, w * 0.85, 0, 6.29); g.fill(); }
    out['logo.png'] = c.toDataURL('image/png');
  }
  return out;
});
for (const [n, u] of Object.entries(files)) writeFileSync(join(out, n), Buffer.from(u.split(',')[1], 'base64'));
console.log(Object.keys(files).join(' '));
await b.close();
