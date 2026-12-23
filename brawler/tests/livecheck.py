# LIVE check of a deployed build (one browser, a few minutes): page opens, no console errors, a Butcher fight faces right, a jump through the street edge lands on the ground.
#   py -3 brawler/tests/livecheck.py [url, default the live page]
import sys
from playwright.sync_api import sync_playwright
URL = (sys.argv[1] if len(sys.argv) > 1 else 'https://rj45thompson.github.io/anchor-demo/brawler/') + '?autostart=story'
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, bypass_csp=False)
    page = ctx.new_page(); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(URL); page.wait_for_timeout(2500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=90000); page.wait_for_timeout(1500)
    r = page.evaluate("""async () => { const g = __suds.g, C = __suds.core, p = g.players[0]; p.hp = 1e5; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; });
      const out = {}; const f = C.spawnForTest(g, 'baker', p.x + 1.6, p.z); const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      let away = 0, n = 0; const t0 = performance.now(); while (performance.now() - t0 < 6000) { await sleep(33); if (f.state === 'ko') break; if (['idle', 'block', 'walk'].includes(p.state) && Math.abs(f.x - p.x) < 1.5 && Math.abs(f.x - p.x) > 0.25 && Math.sign(f.x - p.x) !== p.face) away++; n++; }
      out.facingAwayFrames = away; out.samples = n; out.build = typeof C.JUMP; out.jumpPeakCfg = C.JUMP && C.JUMP.vy; return out; }""")
    print('butcher fight (no input, the AI comes to me): frames facing away', r['facingAwayFrames'], 'of', r['samples'], '; JUMP table present:', r['build'] == 'object', r['jumpPeakCfg'])
    # a real jump through the street edge
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; p.x = __suds.core.AREAS[g.area].length - 0.6; window.__a0 = g.area; }")
    page.keyboard.down('KeyD'); page.keyboard.down('Space'); page.wait_for_timeout(120); page.keyboard.up('Space'); page.wait_for_timeout(1800); page.keyboard.up('KeyD')
    s = page.evaluate("() => { const p = __suds.g.players[0]; return {area: __suds.g.area, was: window.__a0, y: p.y, vy: p.vy, state: p.state, take: p.takeoff || 0, x: p.x}; }")
    print('jump through the right edge:', s)
    ok = r['facingAwayFrames'] <= 6 and s['y'] == 0 and s['vy'] == 0 and not s['take'] and s['state'] in ('idle', 'walk')
    print('console errors:', len(errs), errs[:3]); print('ok   live build behaves' if ok and not errs else 'FAIL live check')
    b.close()
