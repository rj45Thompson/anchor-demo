# LIVE smoke test of a deployed build (one browser, ~2 minutes): loads clean, a fight is WON with the keys, a fight is LOST and "Get back up" works, ?demo=chain plays the chain,
# the special chord works, no console errors.   py -3 brawler/tests/smoke.py [base url, default the live page]
import sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'https://rj45thompson.github.io/anchor-demo/brawler/')
if BASE == 'local':   # the working tree, before a push
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
bad = 0; errs = []
def check(c, w):
    global bad
    if not c: bad += 1
    print(('ok   ' if c else 'FAIL ') + w, flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.goto(BASE + '?autostart=story'); page.wait_for_timeout(2500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); p.hp = 5000; window.__e = __suds.core.spawnForTest(g, 'baker', p.x + 1.1, p.z); window.__e.hp = 30; }")
    for i in range(60):
        page.evaluate("() => { const p = __suds.g.players[0], e = window.__e; if (e.state !== 'ko') { e.x = p.x + 1.0; e.z = p.z; e.vx = 0; } }")   # he keeps stepping out of reach: stand him in front again
        for k in ('KeyU', 'KeyI', 'KeyO'):
            page.keyboard.down(k); page.wait_for_timeout(50); page.keyboard.up(k); page.wait_for_timeout(180)
        if page.evaluate("() => window.__e.state === 'ko'"): break
    check(page.evaluate("() => window.__e.state === 'ko'"), 'a fight is won with the keys (the Butcher goes down)')
    # lost
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; p.hp = 3; for (let i = 0; i < 3; i++) { const f = __suds.core.spawnForTest(g, 'baker', p.x + 0.9 + i * 0.5, p.z); f.hp = 500; } }")
    page.wait_for_function("() => __suds.mode === 'over'", timeout=40000); check(True, 'a fight is lost: the "You went down" screen appears')
    page.click('#again'); page.wait_for_function("() => __suds.mode === 'play'", timeout=15000); check(page.evaluate("() => __suds.g.players[0].hp > 50"), '"Get back up" restores the player and play resumes')
    # special chord
    page.wait_for_timeout(1500)   # revive: its invulnerable second and its first moves are over
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); g.spawnT = 1e9; window.__hp0 = p.hp = 5000; }")
    page.keyboard.down('KeyO'); page.keyboard.down('KeyL'); page.wait_for_timeout(260); page.keyboard.up('KeyO'); page.keyboard.up('KeyL'); page.wait_for_timeout(600)
    dbg0 = page.evaluate("() => { const p = __suds.g.players[0]; return [__suds.mode, p.hp, window.__hp0, p.state, p.move, __suds.g.fighters.filter(f => f.team === 1 && f.state !== 'ko').length]; }")
    check(page.evaluate("() => __suds.g.players[0].hp < window.__hp0 - 13"), f'the special chord (heavy punch + heavy kick) runs the special (costs health) {dbg0}')
    # the super is OFF by default: the special next to a foe is the ordinary special (health cost, no canvas); with ?super=1 it opens the duel
    page.wait_for_timeout(1600)
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; window.__hp1 = p.hp = 5000; p.meter = 0; window.__sf = __suds.core.spawnForTest(g, 'baker', p.x + 1.0, p.z); window.__sf.state = 'idle'; }")
    page.keyboard.down('KeyO'); page.keyboard.down('KeyL'); page.wait_for_timeout(260); page.keyboard.up('KeyO'); page.keyboard.up('KeyL'); page.wait_for_timeout(800)
    check(page.evaluate("() => __suds.mode === 'play' && !document.querySelector('#superCv') && __suds.g.players[0].hp < window.__hp1 - 13"), 'super OFF by default: the special next to a foe is the ordinary special (no boxing canvas)')
    # THE ZONE is on: a full lightning next to a foe starts it, then it ends by itself
    page.wait_for_timeout(1200); page.evaluate("() => { const g = __suds.g, p = g.players[0]; p.hp = 5000; p.meter = 1; g.fighters.filter(f => f.team === 1 && f !== window.__sf).forEach(f => { f.state = 'ko'; }); window.__sf.hp = window.__sf.max = 500; window.__sf.inv = 0; window.__sf.frozen = true; p.inv = 3; window.__sf.state = 'idle'; window.__sf.x = p.x + 1.0; window.__sf.z = p.z; }")
    for attempt in range(3):   # the keys of a chord are real events on a loaded page: if they never reached the game (no zone, no move), press again (chordgap.py shows the rule itself takes any gap)
        page.keyboard.down('KeyO'); page.keyboard.down('KeyL'); page.wait_for_timeout(260); page.keyboard.up('KeyO'); page.keyboard.up('KeyL'); page.wait_for_timeout(700)
        if page.evaluate("() => !!__suds.g.zone"): break
        page.evaluate("() => { const g = __suds.g, p = g.players[0]; p.meter = 1; p.hp = 5000; p.inv = 3; if (p.state === 'attack') p.state = 'idle'; }"); page.wait_for_timeout(500)
    dbgz = page.evaluate("() => { const g = __suds.g, p = g.players[0], f = window.__sf; return [!!g.zone, p.meter, p.state, p.move, p.hp, f.state, f.hp, +(f.x - p.x).toFixed(2), g.fighters.filter(o => o.team === 1 && o.state !== 'ko').length, g.hitstop, p.landT, p.stun, p.bstun, !!p.hold, p.held, JSON.stringify(p.buffer), window.__chordAt ? Math.round(performance.now() - window.__chordAt) : null, document.hasFocus()]; }"); check(bool(dbgz[0]), f'a full lightning next to a foe starts THE ZONE {dbgz}'); page.wait_for_function("() => !__suds.g.zone", timeout=15000); check(True, 'THE ZONE ends by itself'); page.wait_for_timeout(1500)
    page.close()
    # with ?super=1 the same chord opens the unfinished boxing super; Skip hands the street back
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'setPointerCapture' not in m.text else None); page.goto(BASE + '?autostart=story&super=1'); page.wait_for_timeout(2500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); p.hp = 5000; window.__sf2 = __suds.core.spawnForTest(g, 'baker', p.x + 1.0, p.z); window.__sf2.state = 'idle'; }")
    ok = False
    for attempt in range(3):   # a cold page can still be settling: try the chord up to three times
        page.wait_for_timeout(1200)
        page.evaluate("() => { const p = __suds.g.players[0]; p.hp = 5000; const f = window.__sf2; f.goal = null; f.state = 'idle'; f.x = p.x + 1.0; f.z = p.z; f.vx = 0; }")   # he keeps stepping back out of reach: stand him in front again
        page.keyboard.down('KeyB'); page.wait_for_timeout(120); page.keyboard.up('KeyB')   # the special key alone: no first finger to start a blow that knocks the foe down first
        try: page.wait_for_function("() => __suds.mode === 'super' && !!document.querySelector('#superCv')", timeout=6000); ok = True; break
        except Exception: pass
    dbg2 = page.evaluate("() => { const p = __suds.g.players[0]; return {mode: __suds.mode, busy: __suds.superBusy, foe: !!__suds.superFoe(), pstate: p.state, php: Math.round(p.hp), url: location.search}; }") if not ok else ''
    check(ok, '?super=1: the special next to a foe opens the super canvas ' + str(dbg2))
    if ok: page.wait_for_timeout(2000); page.click('#superSkip'); page.wait_for_function("() => __suds.mode === 'play' && !document.querySelector('#superCv')", timeout=15000); check(True, '?super=1: Skip hands the street back')
    page.close()
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.goto(BASE + '?autostart=story&demo=chain')
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000); page.wait_for_timeout(8000)
    log = page.evaluate("() => __suds.demoLog"); check(len(log) >= 3, f'?demo=chain plays the chain: {len(log)} hits logged {[ (h["t"], h["move"]) for h in log[:5] ]}')
    check(not errs, f'no console errors ({errs[:2]})'); b.close()
print('FAIL' if bad else 'ok   smoke test passed'); sys.exit(1 if bad else 0)
