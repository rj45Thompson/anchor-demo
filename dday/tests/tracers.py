"""Tracers before and after: a long-exposure picture (frames lightened together) of one second of fire from the top turret, straight (old) against curved (new).
py -3 dday/tests/tracers.py OUT.png"""
import sys, functools, http.server, threading, pathlib, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
shots = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    for q in ('&straighttracers', ''):
        ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
        pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&nocine&fixedres{q}'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
        pg.evaluate('__dday.start()'); pg.wait_for_timeout(2000); pg.evaluate('__dday.battle.wave = 99; __dday.battle.enemies.length = 0; __dday.battle.damage = 0; __dday.aimAt(0.5, 0.15)'); pg.wait_for_timeout(1500)
        pg.add_style_tag(content='#calls, #goal, #chatter, #officer, #stations, #gauges, #touch, #stName, .bandit, .arrow { visibility: hidden !important; }')
        acc = None
        pg.evaluate('Object.assign(__dday.S.guns[__dday.S.station], {heat: 0, locked: false, ammo: 1000}); __dday.fire(true)')
        for i in range(16):
            pg.wait_for_timeout(70); im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); acc = im if acc is None else ImageChops.lighter(acc, im)
            pg.evaluate('Object.assign(__dday.S.guns[__dday.S.station], {heat: 0, locked: false, ammo: 1000})')
        pg.evaluate('__dday.fire(false)'); shots.append(acc); ctx.close()
    b.close()
w, h = shots[0].size; out = Image.new('RGB', (w, h * 2 + 20), (20, 20, 20)); out.paste(shots[0], (0, 0)); out.paste(shots[1], (0, h + 20)); out.save(sys.argv[1]); print('wrote', sys.argv[1])
