"""Frame time by window after the tap, with a WebGL control before and after, 915x412 touch DPR 1 (the grader's setup), cache cold.
Per second: fps, median/p95/max frame ms, the game mode, whether a cutscene is on, battle clock, enemies, long tasks. py -3 dday/tests/windows.py [seconds] [heavy]"""
import sys, functools, http.server, threading, pathlib, statistics, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SECS = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 60
REAL = 'real' in sys.argv   # a real player: no ?noclip, so the loading film, the newsreel and the intro all play (and are skipped with a tap after 3 s each)
CTL = """async () => { const g = document.getElementById('c').getContext('webgl2'); let n = 0, t0 = performance.now(); await new Promise(r => { const f = () => { g.clearColor(Math.random(), 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); n++; if (performance.now() - t0 < 2500) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return +(n / 2.5).toFixed(1); }"""
REC = """() => { window.__ft = []; window.__lt = []; let last = performance.now(); const f = (now) => { window.__ft.push([now, now - last]); last = now; requestAnimationFrame(f); }; requestAnimationFrame(f);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }).observe({entryTypes: ['longtask']}); } catch (e) {} window.__t0 = performance.now(); }"""
ROWS = """(t0) => { const d = __dday; return {mode: d.S.mode, cine: d.cine.on ? d.cine.name : null, t: +d.battle.t.toFixed(1), en: d.battle.enemies.length, tris: d.renderer.info.render.triangles, pr: d.renderer.getPixelRatio()}; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    cp = b.new_page(); cp.set_content('<canvas id=c width=300 height=200></canvas>'); ctl0 = cp.evaluate(CTL); cp.close()
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/' + ('' if REAL else '?noclip')); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    if REAL:
        try: pg.wait_for_selector('#smoke .btn:not([hidden])', timeout=20000); pg.click('#smoke .btn')
        except Exception: pass
        pg.wait_for_timeout(800)
    pg.evaluate(REC); pg.evaluate('document.querySelector("#go").click()'); tap = pg.evaluate('performance.now() - window.__t0')
    rows = []
    for s in range(SECS):
        if REAL and s in (3, 6): pg.touchscreen.tap(450, 200)
        pg.wait_for_timeout(1000); r = pg.evaluate(ROWS); r['sec'] = s + 1; rows.append(r)
    ft = pg.evaluate('window.__ft'); lt = pg.evaluate('window.__lt'); t0 = pg.evaluate('window.__t0')
    cp = b.new_page(); cp.set_content('<canvas id=c width=300 height=200></canvas>'); ctl1 = cp.evaluate(CTL); cp.close(); b.close()
print(f'control before {ctl0}, after {ctl1}')
print(' sec   fps  med  p95  max   longtasks  mode      cine    battle.t  en   tris')
for r in rows:
    lo, hi = t0 + (r['sec'] - 1) * 1000, t0 + r['sec'] * 1000
    f = [d for (t, d) in ft if lo <= t < hi] or [0]
    l = [round(d) for (t, d) in lt if lo <= t < hi]
    f_s = sorted(f); print(f"{r['sec']:4d} {len(f):5.0f} {statistics.median(f):4.0f} {f_s[int(len(f_s) * 0.95) - 1] if len(f_s) > 1 else f_s[0]:4.0f} {max(f):4.0f}   {str(l):10s} {r['mode']:9s} {str(r['cine']):7s} {r['t']:8} {r['en']:3d} {r['tris']:7d}")
def win(a, z):
    f = [d for (t, d) in ft if t0 + a * 1000 <= t < t0 + z * 1000]; return (len(f) / (z - a), statistics.median(f) if f else 0)
for a, z in ((0, 10), (10, 25), (25, 33), (40, 55)):
    if z <= SECS: print(f'window {a}-{z} s after the tap: {win(a, z)[0]:.1f} fps, median frame {win(a, z)[1]:.0f} ms')
