"""The jam lever answers Shift then S after a normal hold, run N times (default 8), alone or under extra CPU load.
py -3 dday/tests/jamlever.py [N] [load]   exit 0 = all N gave step 1 after a 450 ms Shift hold"""
import sys, functools, http.server, threading, pathlib, multiprocessing
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
def burn():
    while True: pass
if __name__ == '__main__':
    N = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8
    procs = [multiprocessing.Process(target=burn, daemon=True) for _ in range(6)] if 'load' in sys.argv else []
    for q in procs: q.start()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    g = '__dday.S.guns.tail'; ok = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
        ctx = b.new_context(viewport={'width': 1280, 'height': 720}); ctx.add_init_script("localStorage['dday-18']='1'")
        page = ctx.new_page(); page.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine'); page.wait_for_function('window.__dday', timeout=240000); page.wait_for_timeout(1500)
        page.click('#go'); page.wait_for_function('__dday.S.mode === "play"', timeout=30000); page.wait_for_timeout(1000)
        page.keyboard.press('Digit3'); page.wait_for_timeout(1500)
        for i in range(N):
            page.evaluate(f'Object.assign({g}, {{heat: 1, locked: true, jam: null, called: false}})')
            page.wait_for_function('!document.querySelector("#jam").hidden', timeout=10000); page.wait_for_timeout(300)   # the film has just started
            page.keyboard.down('ShiftLeft'); page.wait_for_timeout(450); page.keyboard.press('KeyS'); page.wait_for_timeout(500)
            step = page.evaluate(g + '.jam && ' + g + '.jam.step'); page.keyboard.up('ShiftLeft')
            print(f'run {i + 1}: step {step}', flush=True); ok += step == 1
            page.evaluate(f'Object.assign({g}, {{heat: 0, locked: false, jam: null}})'); page.wait_for_timeout(600)
        b.close()
    for q in procs: q.terminate()
    print('ok  ' if ok == N else 'FAIL', f'{ok} of {N} runs moved the lever after a 450 ms clutch hold' + (' under load' if procs else ''))
    sys.exit(0 if ok == N else 1)
