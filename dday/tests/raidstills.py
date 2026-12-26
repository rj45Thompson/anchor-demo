"""Stills of the raid as a player meets it: the arrow on an attacker while a lone fighter is in view, the crew patching up, and a lost ship with the last wave on offer; also that a tap on it goes on from there.
py -3 dday/tests/raidstills.py OUTDIR   (needs a turn)"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); ROOT = str(pathlib.Path(__file__).resolve().parents[2])
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
# a lone fighter 110 m off in front, an attacker 500 m off on the right
PIN = """() => { const d = __dday, f = () => { if (window.__free) return; const b = d.battle, a = d.S.aim[d.S.station], at = (az, el, r) => [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, -Math.cos(az) * Math.cos(el) * r];
  const mk = (id, lone, p) => ({id, kind: 'bf109', lone, hp: 9, state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 1, easy: null, v: [90, 0, 60], p, wave: lone ? undefined : 0});
  b.damage = Math.min(b.damage, 30); b.enemies = [mk(9001, true, at(a.az - .12, a.el + .06, 110)), mk(9002, false, at(a.az + 1.5, .25, 500))]; }; window.__pin = setInterval(f, 8); }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for tag, W, H, touch in (('upright', 390, 844, True), ('side', 844, 390, True), ('pc', 1280, 720, False)):
        c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:160])); press = g.tap if touch else g.click
        g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres', wait_until='commit'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000)
        press('#go'); g.wait_for_function("__dday.S.mode === 'play' && __dday.battle.wave > 0"); g.wait_for_timeout(1500); g.evaluate('__dday.battle.t = 12'); g.evaluate(PIN); g.wait_for_timeout(1200); g.screenshot(path=str(OUT / f'{tag}-1-arrow.png'))
        print(tag, 'arrow:', g.evaluate("(() => { const a = [...document.querySelectorAll('[data-t]')].find(x => !x.hidden); return a ? a.innerText.trim() : 'none'; })()"))
        # shot down: the crew patches up
        g.evaluate("() => { clearInterval(window.__pin); const b = __dday.battle; b.enemies.length = 0; b.waves = {0: {n: 2, down: 2}}; b.damage = 26; }"); g.wait_for_timeout(1500); g.screenshot(path=str(OUT / f'{tag}-2-patching.png')); print(tag, 'damage after 1.5 s of patching:', round(g.evaluate('__dday.battle.damage'), 1))
        g.evaluate('__dday.battle.kills = 5; __dday.battle.damage = 101'); g.wait_for_function("__dday.S.mode === 'results'", timeout=60000); g.wait_for_timeout(700); g.screenshot(path=str(OUT / f'{tag}-3-lost.png'))
        print(tag, 'Ship lost, all in view (top, bottom of the card):', g.evaluate("(() => { const r = document.querySelector('#results .card').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; })()"))
        box = g.evaluate("(() => { const r = document.querySelector('#retry').getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); })()"); press('#retry'); g.wait_for_timeout(1200)
        print(tag, 'retry button at', box, 'of', [W, H], '| goes on:', g.evaluate('({mode: __dday.S.mode, wave: __dday.battle.wave, foes: __dday.battle.enemies.length, damage: Math.round(__dday.battle.damage)})'), '| errors', errs[:2] or 'none'); g.screenshot(path=str(OUT / f'{tag}-4-again.png')); sys.stdout.flush(); c.close()
    b.close()
