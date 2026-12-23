// Triangle budget for the drag strip: opens the strip in headless Chrome, runs a few seconds, and fails if a frame draws more than BUDGET triangles.
//   PW=<folder with node_modules/playwright-core> URL=http://127.0.0.1:8813/dragrace/ node dragrace/tri_budget.mjs
import { createRequire } from 'node:module';
const require = createRequire((process.env.PW || '.') + '/');
const { chromium } = require('playwright-core');
const BUDGET = +(process.env.BUDGET || 600000);   // 12-22 phone (touch, coarse pointer): 367k measured, was 1.89M; the budget is the phone target
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
await p.goto(process.env.URL || 'http://127.0.0.1:8813/dragrace/');
await p.locator('#dstart').waitFor({ state: 'visible', timeout: 90000 });
await p.waitForTimeout(12000);
const tri = await p.evaluate(() => window.HOC.renderer ? window.HOC.renderer.info.render.triangles : -1);
console.log('triangles per frame', tri, 'budget', BUDGET);
await b.close();
process.exit(tri > 0 && tri <= BUDGET ? 0 : 1);
