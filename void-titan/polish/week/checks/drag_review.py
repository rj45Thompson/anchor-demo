# Drag Race's review items, one case each: py -3 polish/week/checks/drag_review.py fetch|keys|toast|brand
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
READY = "()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')"
bad = []
w, h, t = (844, 390, True) if case == 'keys' else (1280, 640, False)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': w, 'height': h}, has_touch=t, is_mobile=t).new_page()
    pg.route('https://script.google.com/**', lambda r: r.abort())   # the score board is unreachable, as with no signal
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dragrace/'); pg.wait_for_function(READY, timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate("()=>{const b=document.getElementById('dftuego'); if(b && b.offsetParent) b.click()}"); pg.wait_for_timeout(700)
    finish = lambda: (pg.evaluate('()=>window.HOC.dragBot()'), pg.wait_for_function('()=>!!window.HOC.state.over', timeout=120000), pg.wait_for_timeout(3500))
    if case == 'toast':   # the WebGL note does not lie on the open garage
        pg.click('#ggarage'); pg.wait_for_timeout(1200)
        r = pg.evaluate("""() => { const a = document.querySelector('#dgfx'), g = document.querySelector('#dgarage'); if (!g || !g.checkVisibility()) return -1; if (!a || !a.checkVisibility()) return 0;
          const x = a.getBoundingClientRect(), y = g.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(x.right, y.right) - Math.max(x.left, y.left)) * Math.max(0, Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top))) }""")
        if r: bad.append('the garage did not open' if r < 0 else f'"Lower picture quality" covers {r} px2 of the garage')
    elif case == 'keys':   # a phone's START and RACE AGAIN name no keyboard keys
        txt = pg.inner_text('body')
        if 'START\nSpace' in txt: bad.append('START says Space on a phone')
        finish(); txt = pg.inner_text('body')
        if 'RACE AGAIN\nR\n' in txt: bad.append('RACE AGAIN says R on a phone')
    elif case == 'brand':   # BACK lies on neither the page's name nor its top-left buttons, on the lot and on the strip
        for url, sz, tt in (('houseofcars/', (844, 390), True), ('houseofcars/', (1280, 640), False), ('dragrace/', (844, 390), True), ('dragrace/', (1280, 640), False)):
            q = b.new_context(viewport={'width': sz[0], 'height': sz[1]}, has_touch=tt, is_mobile=tt).new_page()
            q.goto(f'http://127.0.0.1:{srv.server_address[1]}/{url}')
            q.wait_for_function("()=>window.HOC&&getComputedStyle(document.getElementById('loading')).display==='none'", timeout=180000); q.wait_for_timeout(2500)
            r = q.evaluate("""() => { const a = document.querySelector('#fsBack'); if (!a || !a.checkVisibility()) return ['no BACK']; const x = a.getBoundingClientRect();
              return [...document.querySelectorAll('header h1, header button, #dgear, #auto')].filter(e => e.checkVisibility({opacityProperty: true, visibilityProperty: true})).filter(e => { const y = e.getBoundingClientRect(); return x.left < y.right - 1 && x.right > y.left + 1 && x.top < y.bottom - 1 && x.bottom > y.top + 1 }).map(e => e.id || e.innerText) }""")
            if r: bad.append(f'{url} {sz[0]}x{sz[1]}: BACK is on {r}')
            q.context.close()
    else:   # no signal: the slip says it in the game's words, not the browser's
        finish(); txt = pg.inner_text('body')
        for s in ('Failed to fetch', 'NetworkError', 'TypeError'):
            if s in txt: bad.append(f'the time slip shows "{s}"')
        if 'RACE AGAIN' not in txt: bad.append('the run never reached the slip')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
