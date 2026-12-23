# How long until the 3D stage is ready: cold and warm cache, with a 4x slower CPU and 9 Mbit/s. Real card: run under the GPU turn.
# py -3 jukebox/tools/measure.py [slow]      prints one line per run
import functools, http.server, pathlib, sys, tempfile, threading, time, shutil
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SLOW = 'slow' in sys.argv
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def end_headers(self): self.send_header('Cache-Control', 'public, max-age=3600'); super().end_headers()
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/jukebox/'
prof = tempfile.mkdtemp(prefix='jbprof-')
with sync_playwright() as p:
    for label in ('cold', 'warm'):
        ctx = p.chromium.launch_persistent_context(prof, channel='chrome', headless=True, viewport={'width': 844, 'height': 390}, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
        pg = ctx.pages[0] if ctx.pages else ctx.new_page(); cdp = ctx.new_cdp_session(pg)
        if SLOW:
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': float(next((a[5:] for a in sys.argv if a.startswith('rate=')), '4'))})
            cdp.send('Network.enable'); cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 40, 'downloadThroughput': 1125000, 'uploadThroughput': 500000})
        pg.add_init_script("window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); } catch (e) {}")
        errs = []; pg.on('console', lambda m: errs.append(m.text[:140]) if m.type == 'error' and 'phonepad' not in m.text else None)
        t0 = time.time(); pg.goto(URL, wait_until='commit')
        try: pg.wait_for_function('window.jukebox && window.jukebox.bandDone === true', timeout=180000)
        except Exception: print(label, 'bandDone timeout')
        info = pg.evaluate('({stage: !!window.jukebox.stage, readyAt: window.jukebox.stageReadyAt || null, marks: window.jukebox.stageMarks, cpuMs: window.jukebox.cpuMs, longest: window.__lt.reduce((a, b) => Math.max(a, b[1]), 0), longTasks: window.__lt.filter(x => x[1] > 50).length, tasks: window.__lt.filter(x => x[1] > 50).sort((a, b) => b[1] - a[1]).slice(0, 4), note: document.getElementById("bandnote") ? document.getElementById("bandnote").textContent : ""})')
        print(('slow ' if SLOW else 'fast '), label, 'seconds to band done', round(time.time() - t0, 1), info, errs[:2], flush=True)
        ctx.close()
shutil.rmtree(prof, ignore_errors=True)
