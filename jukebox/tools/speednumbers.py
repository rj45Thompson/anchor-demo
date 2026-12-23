# For one CPU slowdown: time from PLAY to the first note, longest freeze inside the song, which look was shown.
# py -3 jukebox/tools/speednumbers.py rate=2 [net]     (GPU turn)
import functools, http.server, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
RATE = float(next((a[5:] for a in sys.argv if a.startswith('rate=')), '1')); NET = 'net' in sys.argv
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 844, 'height': 390}); pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg)
    pg.add_init_script("window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); } catch (e) {}")
    if RATE != 1: cdp.send('Emulation.setCPUThrottlingRate', {'rate': RATE})
    if NET: cdp.send('Network.enable'); cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 40, 'downloadThroughput': 1125000, 'uploadThroughput': 500000})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/', wait_until='commit')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=240000)
    pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("play").disabled', timeout=60000)
    pg.wait_for_timeout(8000)                                  # a player looks at the menu for about 8 s
    t_click = pg.evaluate('performance.now()'); pg.evaluate('document.getElementById("play").click()')
    pg.wait_for_function('window.jukebox.running === true', timeout=240000)
    t_run = pg.evaluate('performance.now()')
    pg.wait_for_function('window.jukebox.audio && window.jukebox.audio.now() > 0.05', timeout=60000)
    t_note = pg.evaluate('performance.now()')
    pg.wait_for_timeout(14000)                                 # 14 s of song
    r = pg.evaluate('({looks: window.jukebox.looks, cpuMs: window.jukebox.cpuMs, deferred: !!window.jukebox.stageAsked, pic: !document.getElementById("pic").hidden, stage: !!window.jukebox.stage, lt: window.__lt.filter(x => x[0] > %f).map(x => x[1])})' % t_run)
    freeze = max(r['lt']) if r['lt'] else 0
    print(f"rate {RATE}{' net9' if NET else ''}: PLAY to running {round((t_run - t_click) / 1000, 1)} s, to first note {round((t_note - t_click) / 1000, 1)} s, longest freeze in song {freeze} ms, tasks over 50 ms {len(r['lt'])}, cpuMs {r['cpuMs']}, look at end {'A (3D)' if r['stage'] else ('B (picture)' if r['pic'] else 'B (no picture)')}, looks {r['looks']}")
    b.close()
