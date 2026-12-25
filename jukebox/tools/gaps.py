# TV-only frame gaps over a demo song (no phones, no arcade shell): py -3 jukebox/tools/gaps.py [secs=20] [portrait] [soft]   (gpu turn for a real card)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SECS = float(next((a[5:] for a in sys.argv if a.startswith('secs=')), '20'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
args = ['--autoplay-policy=no-user-gesture-required'] + (['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] if 'soft' in sys.argv else ['--enable-unsafe-webgpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'])
VARIANTS = {'plain': '', 'no-backdrop': '*{backdrop-filter:none!important}', 'no-callout-anim': '.callout,.countdown,.titlecard{animation:none!important}', 'no-textshadow': '*{text-shadow:none!important}', 'no-hud': '#hud,#callout,#titlecard,#countdown,#lyric,#judge{display:none!important}'}
WANT = [a[4:] for a in sys.argv if a.startswith('var=')] or ['plain']
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=args)
    for name in WANT:
        print('--', name)
        pg = b.new_page(viewport={'width': 390, 'height': 844} if 'portrait' in sys.argv else {'width': 844, 'height': 390})
        pg.add_init_script('window.__prof = [];')
        pg.add_init_script('document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ' + repr(VARIANTS[name]) + '; document.head.append(s); });')
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off')
        pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=120000)
        pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("demo").disabled', timeout=60000)
        pg.wait_for_function('window.jukebox.bandDone === true', timeout=300000)
        pg.evaluate('''() => { window.__gaps = []; let last = performance.now();
          const tick = (now) => { const a = window.jukebox.audio; if (window.jukebox.running && a) window.__gaps.push([+a.now().toFixed(2), Math.round(now - last)]); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }''')
        if 'trace' in sys.argv: b.start_tracing(page=pg, path='D:/_jb_trace.json', categories=['dawn', 'webgpu', 'disabled-by-default-gpu.dawn', 'gpu.angle', 'devtools.timeline', 'v8', 'v8.gc', 'gpu', 'viz', 'blink', 'toplevel', 'disabled-by-default-v8.gc'])
        pg.evaluate('document.getElementById("demo").click()'); pg.wait_for_function('window.jukebox.running === true', timeout=60000)
        pg.wait_for_function(f'window.jukebox.audio.now() > {SECS}', timeout=int(SECS * 4000) + 60000)
        g = pg.evaluate('window.__gaps'); big = [x for x in g if x[1] > 50]
        print(f'frames {len(g)}, median gap {sorted(x[1] for x in g)[len(g)//2]} ms; over 50 ms: {len(big)}', big[:20])
        print('first note on:', [x for x in big if x[0] - x[1] / 1000 >= 0])
        print('pipelines built after the song started:', pg.evaluate('window.__prof.filter(x => x.pipeline && x.song > -2.5)'))
        if 'trace' in sys.argv:
            import json; b.stop_tracing(); ev = json.load(open('D:/_jb_trace.json'))['traceEvents']
            big = [e for e in ev if e.get('ph') == 'X' and e.get('dur', 0) > 100000]
            big.sort(key=lambda e: -e['dur'])
            print('trace slices over 100 ms:', sorted(set((e['name'], round(e['dur'] / 1000), round(e['ts'] / 1e6, 1)) for e in big))[:40])
        pg.close()
    b.close()
