"""Sound off means silence at the page's real outputs: every node that reaches a speaker, and every film element, is measured while the game is played on after pause > Sound off > Resume.
py -3 dday/tests/mute.py [rounds] [sideways|upright]"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; N = int(sys.argv[1]) if len(sys.argv) > 1 else 5
N = min(N, 5)   # five rounds in each format
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HOOK = """localStorage['dday-18'] = '1'; window.__taps = []; const co = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (to, ...a) { const r = co.call(this, to, ...a); if (to instanceof AudioDestinationNode) { const an = this.context.createAnalyser(); an.fftSize = 32768; co.call(this, an); __taps.push(an); } return r; };
// a suspended context freezes the analyser with what it last heard: only samples rendered after the mark count (32768 samples are 0.74 s)
window.__mark = () => { for (const an of __taps) an.__from = an.context.currentTime; };
window.__heard = () => __taps.map(an => +(an.context.currentTime - (an.__from || 0)).toFixed(1));
window.__peak = () => { let m = 0; for (const an of __taps) { if (an.context.currentTime - (an.__from || 0) < 0.9) continue; const b = new Float32Array(an.fftSize); an.getFloatTimeDomainData(b); for (const v of b) m = Math.max(m, Math.abs(v)); } return m; };
window.__films = () => [...document.querySelectorAll('video')].filter(v => !v.paused && !v.muted && v.volume > 0).length;"""
bad = 0
def listen(pg, s):
    m = 0; films = 0
    for _ in range(int(s * 2)):
        pg.wait_for_timeout(500); m = max(m, pg.evaluate('__peak()')); films += pg.evaluate('__films()')
    return m, films
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for W, H in [f for f in ((915, 412), (412, 915)) if len(sys.argv) < 3 or sys.argv[2] == ("upright" if f[1] > f[0] else "sideways")]:
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True); ctx.add_init_script(HOOK)
        pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine'); pg.wait_for_function('window.__dday && window.__warmDone', timeout=240000); pg.wait_for_timeout(800)
        pg.tap('#go'); pg.wait_for_function('__dday.S.mode === "play"', timeout=30000)
        for i in range(N):
            pg.evaluate('__dday.battle.damage = 0; __dday.fire(true)'); loud, _ = listen(pg, 2.5); pg.evaluate('__dday.fire(false)')
            pg.tap('#tPause'); pg.wait_for_timeout(300); pg.tap('#mutePause'); pg.wait_for_timeout(200); off = pg.evaluate('__dday.sound.muted'); pg.evaluate('__mark()'); pg.tap('#resume'); pg.wait_for_timeout(700)
            pg.evaluate('__dday.fire(true); __dday.voice.radio("nine", 3)'); quiet, films = listen(pg, 10); ran = pg.evaluate('__heard()'); pg.evaluate('__dday.fire(false)')
            ok = loud > 0.01 and off and quiet < 1e-4 and films == 0 and len(ran) == 2 and min(ran) > 2; bad += not ok
            print(('ok   ' if ok else 'FAIL ') + f'{W}x{H} round {i + 1}: peak {loud:.3f} with sound, {quiet:.6f} after Sound off + Resume, sounding films {films}, outputs ran {ran} s after the switch', flush=True)
            pg.tap('#tPause'); pg.wait_for_timeout(300); pg.tap('#mutePause'); pg.tap('#resume'); pg.wait_for_timeout(500)
        ctx.close()
    b.close()
sys.exit(1 if bad else 0)
