import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--headless=new'] });
const p = await b.newPage(); const errs = []; p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://localhost:8765/bomber/'); await p.waitForFunction(() => !document.body.classList.contains('booting'), null, { timeout: 90000 });
const r = await p.evaluate(async () => {
  const a = await import('/bomber/audio.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), names = ['boom', 'crate', 'stone', 'drop', 'kick', 'die'];
  a.startAudio(); for (let n = 0; n < 40 && names.some((k) => a.probe.loaded[k] !== 5); n++) await wait(300);
  for (let n = 0; n < 40; n++) { for (const k of names) a.sfx[k](); await wait(80); }
  return Object.fromEntries(names.map((k) => { const s = a.probe.played[k] || []; return [k, { loaded: a.probe.loaded[k], played: s.length, different: new Set(s).size, repeats: s.filter((x, i) => i && x === s[i - 1]).length }]; }));
});
const ok = Object.values(r).every((x) => x.loaded === 5 && x.different === 5 && x.repeats === 0);
console.log((ok ? 'PASS' : 'FAIL') + ' five takes each, all used, never the same twice running', JSON.stringify(r), errs.join(' | ') || 'no errors');
await b.close();
