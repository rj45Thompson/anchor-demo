"""Does every load come to its end, and does the game go on without the new sky? Fresh browsers, three at a time.
py -3 dday/tests/skyload.py <phone|pc> <loads> [slow: 4x slower processor, five at a time] [another copy of the game]      (needs a gpu turn)
py -3 dday/tests/skyload.py block      the new sky kept away on purpose: pictures that never come, pictures refused, the sky's shaders never finish, all plain shaders never finish, all fail"""
import asyncio, functools, http.server, pathlib, sys, threading, time
from playwright.async_api import async_playwright
ROOT = next((pathlib.Path(a) for a in sys.argv[3:] if a != 'slow'), pathlib.Path(__file__).resolve().parents[2]); KIND = sys.argv[1]; SHOTS = pathlib.Path(sys.argv[2]) if KIND == 'block' and len(sys.argv) > 2 else None
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except ConnectionError: pass   # a browser that was closed
http.server.ThreadingHTTPServer.request_queue_size = 200   # three browsers ask at once; with python's five in line some files were refused and the page never began
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
# every shader build asked for is written down until it is answered, so a load that stops says what it waits for
WATCH = """localStorage['dday-18'] = '1'; window.__open = new Map(); window.__no = 0; { const P = GPUDevice.prototype, make = P.createRenderPipelineAsync; let n = 0; P.createRenderPipelineAsync = function (d) { const k = ++n; __open.set(k, d.label + ' since ' + Math.round(performance.now()));
  if (window.__hold && (__hold === 'sky' ? /dday-sky/ : /MeshBasicNodeMaterial|dday-sky/).test(d.label)) return window.__hold === 'fail' ? Promise.reject(new Error('refused by the test')) : new Promise(() => {});
  const q = make.call(this, d); q.then(() => __open.delete(k), (e) => { __no++; __open.set(k, 'FAILED ' + d.label + ' ' + e.message.slice(0, 120)); }); return q; }; }"""
STATE = """({game: !!window.__dday, sky: window.__sky, parts: (window.__warmParts || []).length, last: (window.__warmParts || []).slice(-1), open: [...__open.values()].slice(0, 6), now: Math.round(performance.now()), hidden: document.hidden, lost: window.__renderer?._isDeviceLost, marks: performance.getEntriesByType('mark').slice(-3).map((m) => m.name + ' ' + Math.round(m.startTime))})"""
MARKS = "performance.getEntriesByType('mark').filter((m) => m.name.startsWith('dday')).map((m) => m.name.slice(5) + ' ' + Math.round(m.startTime)).join(', ')"
READY = "performance.getEntriesByName('dday ready')[0]?.startTime"
async def main():
    bad = 0; starts = []
    async with async_playwright() as p:
        async def load(i, phone, slow=False, hold=None):
            nonlocal bad
            b = await p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
            c = await b.new_context(viewport={'width': 844, 'height': 390} if phone else {'width': 1280, 'height': 720}, has_touch=phone, is_mobile=phone, device_scale_factor=2 if phone else 1)
            await c.add_init_script(WATCH + (f"window.__hold = '{hold}';" if hold in ('sky', 'wait', 'fail') else '')); g = await c.new_page(); said, wait = [], {}; g.on('request', lambda q: wait.__setitem__(q, q.url[-50:])); g.on('requestfinished', lambda q: wait.pop(q, 0)); g.on('requestfailed', lambda q: wait.pop(q, 0)); g.on('pageerror', lambda e: said.append(str(e)[:160])); g.on('requestfailed', lambda q: said.append('failed ' + q.url[-40:]) if '.mp4' not in q.url and '.mp3' not in q.url else None); g.on('console', lambda m: said.append(m.text[:160]) if m.type == 'error' or 'D-Day' in m.text else None)
            if hold in ('never', 'refused'):
                async def away(r):
                    if hold == 'refused': await r.abort()
                await g.route('**/cloud-*.webp', away)
            if slow: s = await c.new_cdp_session(g); await s.send('Emulation.setCPUThrottlingRate', {'rate': 4})
            name = f"{'phone' if phone else 'pc'}{' slow' if slow else ''}{' ' + hold if hold else ''} {i}"
            try:
                await g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&fixedres' + '&test=1', wait_until='commit')
                await g.wait_for_function(READY + ' > 0', timeout=90000); at = await g.evaluate(READY); starts.append(at); early = await g.evaluate('window.__sky')
                if hold:
                    await g.wait_for_timeout(1500); sky = await g.evaluate('window.__sky')
                    if SHOTS: await g.screenshot(path=str(SHOTS / f'block-{hold}-title.png'))
                    await g.evaluate('__dday.start()'); await g.wait_for_timeout(5000); mode = await g.evaluate('__dday.S.mode')
                    if SHOTS: await g.screenshot(path=str(SHOTS / f'block-{hold}-play.png'))
                    ok = sky == 'old' and mode != 'title'; bad += not ok; print('ok  ' if ok else 'FAIL', name, f'START {at / 1000:.1f} s, sky {sky}, then {mode}, sky', await g.evaluate('window.__sky'), said[:3], await g.evaluate(MARKS), flush=True)
                else:
                    await g.wait_for_function('window.__warmDone', timeout=440000 if slow else 200000); print('ok  ', name, f'START {at / 1000:.1f} s, all built', await g.evaluate('window.__warmAll'), 'ms, sky', early, await g.evaluate('window.__sky'), 'builds failed', await g.evaluate('__no'), said[:4], await g.evaluate(MARKS) if at > 9000 else '', flush=True)
            except Exception as e:
                bad += 1; print('STUCK', name, str(e)[:80].replace('\n', ' '), await g.evaluate(STATE), said[:4], 'files still on their way', list(wait.values())[:8], flush=True)
            await b.close()
        if KIND == 'block':
            for hold in ('never', 'refused', 'sky', 'wait', 'fail'): await load(0, True, hold=hold)
        else:
            n = int(sys.argv[2]); slow = 'slow' in sys.argv; line = iter(range(n))
            async def one():
                for i in line: await load(i, KIND == 'phone', slow)
            await asyncio.gather(*[one() for _ in range(5 if slow else 3)])
    starts.sort(); print('DONE', ' '.join(sys.argv[1:2] + sys.argv[3:]), 'loads', len(starts), 'bad', bad, f'START middle {starts[len(starts) // 2] / 1000:.1f} s, longest {starts[-1] / 1000:.1f} s' if starts else '', flush=True); sys.exit(1 if bad else 0)
asyncio.run(main())
