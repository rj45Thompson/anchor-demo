# The school's fifth review, one case each: py -3 polish/week/checks/school_review5.py onward|inside
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/school/lessons/'; bad = []
def low(pg, sel):
    pg.evaluate("(s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().bottom + scrollY - innerHeight + 8)", sel); pg.wait_for_timeout(400)
def seen(pg, sel):
    return pg.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight] }", sel)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, reduced_motion='reduce'); pg = c.new_page()
    if case == 'onward':   # the last right answer puts "Next lesson" on screen
        pg.goto(url + 'fly/'); pg.wait_for_timeout(500)
        for i in (1, 2):
            pg.tap(f'#cols button[data-i="{i}"]'); pg.wait_for_timeout(300); pg.tap('#next'); pg.wait_for_timeout(300)
        low(pg, '#cols'); pg.locator('#cols button[data-i="0"]').dispatch_event('click'); pg.wait_for_timeout(900)
        t, bt, h = seen(pg, '#onward a')
        if t < 0 or bt > h: bad.append(f'Next lesson is at {t}..{bt} on a {h} px screen after the last answer')
    else:   # every demo opens over their lesson, with a way back to it
        for l, text in (('headhunt', 'Open Head Hunt'), ('snipershot', 'Open Snipershot'), ('priorgpt', 'What it looks at: Head Hunt'), ('arena', 'Open Agent Arena'), ('fly', 'Open Loop Fly'), ('gatefly', 'Open Gate Fly'), ('vecscope', 'Open VecScope')):
            pg.goto(url + l + '/'); pg.wait_for_timeout(500)
            pg.get_by_text(text, exact=True).evaluate('(a) => a.click()'); pg.wait_for_timeout(1200)
            if f'/lessons/{l}/' not in pg.url or not pg.locator('#toLesson').count(): bad.append(f'{text} left lesson {l} with no Back to the lesson'); continue
            pg.tap('#toLesson'); pg.wait_for_timeout(300)
            if pg.locator('#demoView').count(): bad.append(f'Back to the lesson did not close {text}')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
