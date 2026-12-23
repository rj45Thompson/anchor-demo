"""First visit, real flow (films on): (1) one tap on the newsreel goes straight to the guns, no flyover; (2) with no tap the film is cut to 10 s and the flyover follows.
py -3 dday/tests/firstvisit.py   exit 0 = both hold"""
import sys, functools, http.server, threading, pathlib, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg, flush=True)
    if not ok: bad.append(msg)
def start(b):
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1000)
    try: pg.wait_for_selector('#smoke .btn:not([hidden])', timeout=30000); pg.click('#smoke .btn')
    except Exception: pass
    pg.wait_for_timeout(600); pg.evaluate('document.querySelector("#go").click()')
    pg.wait_for_function('__dday.S.mode === "clip"', timeout=10000)
    return ctx, pg
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx, pg = start(b); pg.wait_for_timeout(1500); pg.touchscreen.tap(450, 200)
    pg.wait_for_function('__dday.S.mode !== "clip"', timeout=5000); pg.wait_for_timeout(300)
    check(pg.evaluate('__dday.S.mode') == 'play', 'one tap on the newsreel goes straight to the guns (mode: ' + pg.evaluate('__dday.S.mode') + ')'); ctx.close()
    ctx, pg = start(b); t0 = time.time()
    pg.wait_for_function('__dday.S.mode !== "clip"', timeout=40000); film = time.time() - t0
    check(film < 19, f'with no tap the film ends by itself (10 s of film plus the start-up stall: {film:.1f} s; it was 22 s of film)')
    nxt = pg.evaluate('__dday.S.mode'); check(nxt in ('cine', 'play'), 'and the flyover or the guns follow (' + nxt + ')'); ctx.close(); b.close()
sys.exit(1 if bad else 0)
