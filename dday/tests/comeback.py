"""A player who comes back and taps START at once: no errors, on the first, second and third visit, in both formats.   py -3 dday/tests/comeback.py   (needs a gpu turn)"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).resolve().parents[2]))); threading.Thread(target=srv.serve_forever, daemon=True).start(); bad = 0
LONG = "window.__loaf = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) __loaf.push([e.startTime, e.duration]); }).observe({type: 'long-animation-frame'});"
with sync_playwright() as p:
    for form, w, h in (('upright', 390, 844), ('side', 844, 390)):
        b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True); c.add_init_script(LONG); g = c.new_page(); errs = []
        g.on('pageerror', lambda e: errs.append(str(e)[:160])); g.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
        for visit in (1, 2, 3):
            errs.clear(); g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/'); t = 0
            if visit == 1: g.wait_for_selector('#ageYes', state='visible'); g.wait_for_timeout(2500); t = g.evaluate('performance.now()'); g.tap('#ageYes')
            g.wait_for_function("performance.getEntriesByName('dday ready').length", timeout=120000); s = (g.evaluate("performance.getEntriesByName('dday ready')[0].startTime") - t) / 1000; g.wait_for_timeout(100); z = g.evaluate('performance.now()'); g.tap('#go')
            g.wait_for_function('window.__dday?.battle.guard?.stage === "fight" && __dday.S.mode === "play"', timeout=60000); g.wait_for_timeout(3000); long = max([d for a, d in g.evaluate('__loaf') if a > z], default=0)
            bad += bool(errs); print('FAIL' if errs else 'ok  ', form, 'visit', visit, f'START {s:.1f} s, longest pause after it {long:.0f} ms, left out', g.evaluate('window.__leftOut || 0'), 'errors', len(errs), errs[:2], flush=True)
        b.close()
sys.exit(bool(bad))
