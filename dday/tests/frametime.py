"""Frame-time test with a control. Run on a quiet GPU (take a turn, see games-polish/GPU_TURNS.md).
py -3 dday/tests/frametime.py [W H DPR]   exit 0 = D-Day holds 50+ fps (touch, phone path) while the control holds 55+; exit 2 = control too low, no verdict; exit 1 = D-Day slow."""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
W, H, DPR = (int(x) for x in sys.argv[1:4]) if len(sys.argv) > 3 else (915, 412, 1)
CTL = """async () => { const g = document.getElementById('c').getContext('webgl2'); let n = 0, t0 = performance.now(); await new Promise(r => { const f = () => { g.clearColor(Math.random(), 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); n++; if (performance.now() - t0 < 2500) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return n / 2.5; }"""
FPS = """async () => { let n = 0, t0 = performance.now(); await new Promise(res => { const f = () => { n++; if (performance.now() - t0 < 6000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); return n / ((performance.now() - t0) / 1000); }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    cp = b.new_page(); cp.set_content('<canvas id=c width=300 height=200></canvas>'); ctl0 = cp.evaluate(CTL); cp.close()
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(8000)
    fps = pg.evaluate(FPS)
    cp = b.new_page(); cp.set_content('<canvas id=c width=300 height=200></canvas>'); ctl1 = cp.evaluate(CTL); cp.close(); b.close()
print(f'control before {ctl0:.1f}, after {ctl1:.1f}; D-Day {fps:.1f} fps at {W}x{H} dpr {DPR} (touch)')
if min(ctl0, ctl1) < 55: print('INCONCLUSIVE: the control is below 55, the GPU is not quiet'); sys.exit(2)
ok = fps >= 50
print('ok  ' if ok else 'FAIL', 'D-Day holds 50 fps or more beside a 55+ control')
sys.exit(0 if ok else 1)
