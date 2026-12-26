"""Every one of the six 'jammed' lines must bring the crewman's shout with it: six jams one after another (the lines come from a bag, so each comes once).
py -3 dday/tests/jamshout.py [other checkout ...]   (needs a turn)"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for root in [str(pathlib.Path(__file__).resolve().parents[2])] + sys.argv[1:]:
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
        c = b.new_context(viewport={'width': 1280, 'height': 720}); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page()
        g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine', wait_until='commit'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000)
        g.click('#go'); g.wait_for_function("__dday.S.mode === 'play' && __dday.voice.state === 'running' && __dday.voice.loaded() === __dday.voice.clips.length", timeout=60000)
        heard = []
        for i in range(6):
            was = g.evaluate("(() => { const G = __dday.S.guns[__dday.S.station]; G.locked = true; G.called = false; __dday.battle.damage = 0; return __dday.voice.stats.played.filter((x) => x === 'jam').length; })()")
            try: g.wait_for_function(f"__dday.voice.stats.played.filter((x) => x === 'jam').length > {was}", timeout=7000); heard.append(1)
            except Exception: heard.append(0)
            g.wait_for_timeout(500)
        ok = sum(heard) == 6; bad += not ok and root not in sys.argv[1:]; print('ok  ' if ok else 'FAIL', root, 'shouts heard for each of six jams:', heard, 'mode', g.evaluate('__dday.S.mode'), flush=True); c.close()
    b.close()
sys.exit(bad)
