// B46: the ball must be a bright beach volleyball in every light: no metal, lit from inside. Browser test: node ball_bright.mjs <pw url> <page url> [still]
const [pw, url, out] = process.argv.slice(2); const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); await p.goto(url); await p.waitForTimeout(6000);
const r = await p.evaluate(() => window.__slam.ballLook()); if (out) await p.screenshot({ path: out }); console.log(JSON.stringify(r));
const ok = r && r.metal <= 0.1 && r.emissive >= 0.3 && !errs.length; console.log((ok ? 'PASS' : 'FAIL') + ' ball material (metal ' + (r && r.metal) + ', glow ' + (r && r.emissive) + ')' + (errs.length ? ' ' + errs[0] : '')); await b.close(); process.exit(ok ? 0 : 1);
