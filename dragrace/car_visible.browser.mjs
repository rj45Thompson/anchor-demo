// The strip's picture must contain the visitor's car: after the staged view is up, hide the car, take the same picture again, and the pixels in the
// car's box must differ (more than 3 % of them by more than 40/255). This is what broke 12-22 (meshopt-packed cars loaded, "visible", never drawn).
//   PW=<folder with playwright-core> URL=http://127.0.0.1:8814/dragrace/ node dragrace/car_visible.browser.mjs [width height]
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, 'x.js')).href : import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const W = +(process.argv[2] || 844), H = +(process.argv[3] || 390), MOBILE = W < 900;
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-http-cache'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: MOBILE, isMobile: MOBILE });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(process.env.URL || 'https://rj45thompson.github.io/anchor-demo/dragrace/');
await page.locator('#dstart').waitFor({ state: 'visible', timeout: 150000 });
await page.waitForFunction(() => document.body.classList.contains('inrun'), null, { timeout: 150000 });
await page.waitForTimeout(2500);
// the car's screen box from its meshes' world boxes and the camera
const box = await page.evaluate(() => {
  const r = window.HOC.state, cam = r.camera, g = r.car.group; cam.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const m = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, any = false;
  const proj = (x, y, z) => { const vx = m[0]*x+m[4]*y+m[8]*z+m[12], vy = m[1]*x+m[5]*y+m[9]*z+m[13], vz = m[2]*x+m[6]*y+m[10]*z+m[14];
    const cx = P[0]*vx+P[4]*vy+P[8]*vz+P[12], cy = P[1]*vx+P[5]*vy+P[9]*vz+P[13], cw = P[3]*vx+P[7]*vy+P[11]*vz+P[15]; return cw > 0.1 ? [(cx/cw*0.5+0.5)*innerWidth, (1-(cy/cw*0.5+0.5))*innerHeight] : null; };
  g.traverse((o) => { if (!o.isMesh) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const e = o.matrixWorld.elements, wx = e[0]*x+e[4]*y+e[8]*z+e[12], wy = e[1]*x+e[5]*y+e[9]*z+e[13], wz = e[2]*x+e[6]*y+e[10]*z+e[14], p = proj(wx, wy, wz);
      if (p) { any = true; x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } } });
  return any ? { x: Math.max(0, Math.round(x0)), y: Math.max(0, Math.round(y0)), w: Math.round(Math.min(innerWidth, x1) - Math.max(0, x0)), h: Math.round(Math.min(innerHeight, y1) - Math.max(0, y0)) } : null;
});
let ok = true; const check = (label, good, d = '') => { if (!good) ok = false; console.log(`${good ? 'ok  ' : 'FAIL'} ${label}${d ? ': ' + d : ''}`); };
check('the car is inside the picture', !!box && box.w > 20 && box.h > 10, JSON.stringify(box));
if (box && box.w > 20) {
  const a = await page.screenshot(); await page.evaluate(() => { window.HOC.state.car.group.visible = false; }); await page.waitForTimeout(700);
  const b = await page.screenshot(); await page.evaluate(() => { window.HOC.state.car.group.visible = true; });
  const frac = await page.evaluate(async ([A, B, bx]) => {
    const load = async (s) => { const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))])); const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); return g.getImageData(bx.x, bx.y, Math.max(1, Math.min(bx.w, bm.width - bx.x)), Math.max(1, Math.min(bx.h, bm.height - bx.y))).data; };
    const [da, db] = await Promise.all([load(A), load(B)]); let n = 0, d = 0;
    for (let i = 0; i < da.length; i += 4) { n++; if (Math.abs(da[i]-db[i]) + Math.abs(da[i+1]-db[i+1]) + Math.abs(da[i+2]-db[i+2]) > 40) d++; } return d / n;
  }, [a.toString('base64'), b.toString('base64'), box]);
  check('the car changes more than 3 % of the pixels in its box', frac > 0.03, (frac * 100).toFixed(1) + ' %');
}
check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
await browser.close(); process.exit(ok ? 0 : 1);
