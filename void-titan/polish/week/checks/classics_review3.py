# Third fresh-eyes pass on the classics, one per argument: paused (SOUND and CLOSE can be pressed while the game is paused; a tap on the picture still resumes),
# mute (SOUND OFF is still off the next time the game is opened, and turning it back on is remembered too).
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True).new_page()
    go = lambda n: (pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/{n}/'), pg.wait_for_timeout(1500))
    if what == 'paused':
        for n in ('doom', 'quake', 'doommods'):
            go(n)
            pg.evaluate("""() => { for (const s of ['#intro', '#how']) { const e = document.querySelector(s); if (e) e.hidden = true; }
                document.body.classList.add('touch');
                for (const s of ['#top', '#pad', '#close', '#paused']) { const e = document.querySelector(s); if (e) e.hidden = false; }
                dispatchEvent(new Event('resize')); }""")
            pg.wait_for_timeout(300)
            at = lambda s: pg.evaluate("""s => { const e = document.querySelector(s), r = e.getBoundingClientRect();
                const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && (h === e || e.contains(h)); }""", s)
            ok(f'{n}: SOUND can be pressed while paused', at('#mute'))
            if pg.query_selector('#close'): ok(f'{n}: CLOSE can be pressed while paused', at('#close'))
            ok(f'{n}: the picture still resumes', pg.evaluate("!!document.elementFromPoint(422, 195).closest('#paused')"))
            if n != 'quake': ok(f'{n}: a tap where OK is resumes too', pg.evaluate("""() => { const r = document.querySelector('[data-name=OK]').getBoundingClientRect();
                return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest('#paused'); }"""))
    else:
        for n, sel in (('doom', '#mute'), ('quake', '#mute'), ('doommods', '#mute'), ('2048', '.sound')):
            go(n); pg.evaluate('localStorage.clear()'); go(n)
            txt = lambda: pg.evaluate('s => document.querySelector(s).textContent', sel).lower()
            tap = lambda: pg.evaluate('s => document.querySelector(s).click()', sel)
            ok(f'{n}: sound starts on', 'off' not in txt(), txt())
            tap(); go(n)
            ok(f'{n}: SOUND OFF is remembered', 'off' in txt(), txt())
            tap(); go(n)
            ok(f'{n}: and so is turning it back on', 'off' not in txt(), txt())
    b.close()
sys.exit(1 if bad else 0)
