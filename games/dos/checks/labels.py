# Every touch button's words have room inside its plate, in the four DOS games, on an upright and a sideways phone.
#   py -3 games/dos/checks/labels.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[3]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = 0
TIGHT = """()=>{const out=[]; for(const e of document.querySelectorAll('#buttons button, #menu button')){ if(!e.getClientRects().length) continue;
  const b=e.getBoundingClientRect(), g=document.createRange(); g.selectNodeContents(e); const t=g.getBoundingClientRect();
  const room=Math.min(t.left-b.left, b.right-t.right); if(room<8.5) out.push(e.textContent.trim()+' ('+Math.round(room)+' px)'); }
  if(innerWidth>innerHeight){ const m=document.querySelector('#menu'), ks=[...m.querySelectorAll('button')].filter(e=>e.getClientRects().length), rows={};
    for(const k of ks) (rows[Math.round(k.getBoundingClientRect().top)] ||= []).push(k);
    for(const r of Object.values(rows)) if(r.length===1 && r[0].getBoundingClientRect().width < m.getBoundingClientRect().width-2) out.push(r[0].textContent.trim()+' sits alone on its row at half width'); }
  return out}"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for game in ('doom', 'tyrian', 'jazz', 'omf'):
        for name, w, h in (('up', 412, 915), ('land', 915, 412)):
            c = br.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = c.new_page()
            pg.goto(f'http://127.0.0.1:{s.server_address[1]}/games/{game}/'); pg.wait_for_timeout(2500)
            pg.locator('#start').tap(); pg.locator('#buttons button').first.wait_for(state='visible', timeout=40000); pg.wait_for_timeout(1500)
            tight = pg.evaluate(TIGHT)
            how = pg.locator('#how')
            if not (how.count() and 'OK' in how.inner_text()): tight.append('no "how to start" line after PLAY')
            else:
                pg.locator('#menu button', has_text='OK').first.tap(); pg.wait_for_timeout(300)
                if how.count(): tight.append('the "how to start" line is still up after OK')
            print(('ok   ' if not tight else 'FAIL ') + f'{game} {name}: every label has room inside its plate {tight or ""}', flush=True); bad += bool(tight)
            if SHOTS and game == 'jazz' and name == 'up': pg.screenshot(path=str(SHOTS / 'labels_jazz_up.png'))
            c.close()
    br.close()
sys.exit(1 if bad else 0)
