# The walking hint, in the hall and the school: a desktop is told its keys, a sideways phone is told what to tap and no key at all.
#   py -3 arcade/tests/touch-hint.py
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = 0
READ = """()=>{const e=document.querySelector('#lobby .lhelp'), a=getComputedStyle(e,'::after');
  return (parseFloat(getComputedStyle(e).fontSize)>0 ? e.innerText : '') + (a.content!=='none' ? a.content : '')}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    for name, w, h, t in (('desk', 1280, 720, False), ('land', 915, 412, True)):
        for room in ('arcade', 'school'):
            c = b.new_context(viewport={'width': w, 'height': h}, has_touch=t, is_mobile=t); pg = c.new_page()
            pg.goto(f'http://127.0.0.1:{s.server_address[1]}/{room}/?offline')
            pg.wait_for_function('window.__arcade', timeout=90000); pg.wait_for_timeout(800)
            said = pg.evaluate(READ)
            good = ('tap' in said and 'press' not in said and 'Esc' not in said) if t else ('press' in said and 'Esc' in said)
            print(('ok   ' if good else 'FAIL ') + f'{name} {room}: {" ".join(said.split())}', flush=True); bad += not good
            c.close()
    b.close()
sys.exit(1 if bad else 0)
