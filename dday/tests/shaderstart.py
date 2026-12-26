"""Time to START with the shaders built side by side, against one after the other (?oneatatime): a new browser each time, taking turns; what is still built after START; the longest freeze in the first 8 s of play.
py -3 dday/tests/shaderstart.py [pc|phone] [pairs 3] [picture folder]   (needs a gpu turn)"""
import sys, functools, http.server, threading, pathlib, statistics
from playwright.sync_api import sync_playwright
FORM = sys.argv[1] if len(sys.argv) > 1 else 'pc'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 3; OUT = pathlib.Path(sys.argv[3]) if len(sys.argv) > 3 else None; phone = FORM == 'phone'
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(pathlib.Path(__file__).resolve().parents[2]))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HOOK = """localStorage['dday-18'] = '1'; window.__made = []; if (window.GPUDevice) for (const k of ['createRenderPipeline', 'createRenderPipelineAsync', 'createShaderModule']) { const f = GPUDevice.prototype[k]; GPUDevice.prototype[k] = function (...a) { __made.push([k, performance.now()]); return f.apply(this, a); }; }"""
rows = {'side by side': [], 'one at a time': []}
with sync_playwright() as p:
    for i in range(N):
        for how in (list(rows) if i % 2 == 0 else list(rows)[::-1]):
            b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
            c = b.new_context(viewport={'width': 390, 'height': 844} if phone else {'width': 1280, 'height': 720}, has_touch=phone, is_mobile=phone); c.add_init_script(HOOK); g = c.new_page(); errs = []
            g.on('pageerror', lambda e: errs.append(str(e)[:140])); g.on('console', lambda m: errs.append(m.text[:140]) if m.type in ('error', 'warning') else None)
            g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres' + ('&oneatatime' if how == 'one at a time' else ''), wait_until='commit'); g.wait_for_function("performance.getEntriesByName('dday ready').length", timeout=120000)
            m = {n: t for n, t in g.evaluate("performance.getEntriesByType('mark').filter(m => m.name.startsWith('dday ')).map(m => [m.name.slice(5), m.startTime / 1000])")}; warm = g.evaluate('window.__warmMs') / 1000
            t = g.evaluate("new Promise(r => { const t0 = performance.now(); document.querySelector('#go').click(); requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now() - t0))); })")
            slow = g.evaluate("new Promise(r => { let l = performance.now(), w = 0, n = 0; const t0 = l, f = (t) => { w = Math.max(w, t - l); n++; l = t; t - t0 < 8000 ? requestAnimationFrame(f) : r([Math.round(w), n / 8]); }; requestAnimationFrame(f); })")
            if OUT: OUT.mkdir(parents=True, exist_ok=True); g.screenshot(path=str(OUT / f"{FORM}-{how.replace(' ', '-')}.png"))
            made = g.evaluate("t => ['createRenderPipeline', 'createRenderPipelineAsync', 'createShaderModule'].map(k => [__made.filter(x => x[0] === k && x[1] < t).length, __made.filter(x => x[0] === k && x[1] >= t).length])", m['ready'] * 1000)
            rows[how].append((m['ready'], warm, t, slow[0])); print(f"{FORM} {how:13s} START {m['ready']:5.1f} s | warm-up {warm:4.1f} s | built {m.get('shaders built', 0) - m['gunner figure in']:4.1f} s in, drawn {m['first drawing asked for'] - m['gunner figure in']:4.1f} | click answers {t:4.0f} ms | longest freeze in 8 s {slow[0]} ms, {slow[1]:.0f} fps | programs before/after START: one by one {made[0]}, side by side {made[1]}, shaders {made[2]} | {errs[:3] or 'no errors'}"); sys.stdout.flush(); b.close()
for how, r in rows.items(): print(f'--- {FORM} {how}: START {statistics.median(x[0] for x in r):.1f} s, warm-up {statistics.median(x[1] for x in r):.1f} s, longest freeze {statistics.median(x[3] for x in r):.0f} ms (middle of {len(r)})')
