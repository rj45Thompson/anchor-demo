# The front page's second review, one item per argument: enter (Enter in the filter opens the entry whose NAME has the typed word, not the
# first card that mentions it), doom (searching doom finds the arcade), taps (menu rows and buttons are 40 px under a finger),
# ring (the menu that opens with the page on a phone does not draw a focus box round Start here).
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
socketserver.ThreadingTCPServer.handle_error = lambda *a: None
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    phone = what in ('taps', 'ring')
    for w, h in (((412, 800),) if phone else ((1280, 640),)):
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/'); pg.wait_for_timeout(1500)
        if what in ('enter', 'doom'):
            pg.evaluate("document.addEventListener('click',e=>{const a=e.target.closest('a');if(a){window.__got=a.getAttribute('href');e.preventDefault()}},true)")
            cases = [('doom', 'arcade/')] if what == 'doom' else [('drag', 'arcade/play.html?g=dragstory'), ('prior', '#priorgpt'), ('star', 'arcade/?at=starfighter'), ('tide', 'arcade/?at=tidewall')]
            for q, want in cases:
                pg.evaluate('window.__got=null'); pg.fill('#filter', q); pg.press('#filter', 'Enter'); pg.wait_for_timeout(80)
                got = pg.evaluate('window.__got'); ok(f'{q} + Enter opens {want}', got == want, got)
        elif what == 'taps':
            small = pg.evaluate("[...document.querySelectorAll('#tree a.row, #tree button.ch, #menuHead a.view3d, #filter')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height<39.5).map(e=>(e.textContent.trim()||e.id)+' '+Math.round(e.getBoundingClientRect().height))")
            ok('every menu row and button is 40 px tall under a finger', not small, small[:6])
        else:
            s = pg.evaluate("(()=>{const r=document.querySelector('#tree a.row');return [document.body.classList.contains('menuOpen'),getComputedStyle(r).outlineStyle]})()")
            ok('the menu is open with the page', s[0]); ok('no focus box on Start here', s[1] == 'none', s[1])
        pg.close()
sys.exit(1 if bad else 0)
