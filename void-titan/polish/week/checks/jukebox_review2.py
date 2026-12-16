# Juke Box Legend's second review, one case each: py -3 polish/week/checks/jukebox_review2.py race|fail|best|hidden
import http.server, socketserver, threading, functools, pathlib, sys, json, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
slow = None
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
    def do_GET(self):
        if slow and slow in self.path: time.sleep(5)
        super().do_GET()
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
songs = [m for m in json.loads((ROOT / 'jukebox/songs/music/credits.json').read_text(encoding='utf8')) if not m.get('waiting') and m.get('charted') is not False]
a, b_ = songs[1], songs[2]
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 844, 'height': 390}, service_workers='block'); pg = c.new_page()
    c.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
    if case == 'best':
        t = json.loads((ROOT / f'jukebox/songs/charts/{songs[0]["id"]}.json').read_text(encoding='utf8'))['title']
        c.add_init_script(f"localStorage.setItem('jukebox.part', 'drums'); localStorage.setItem({json.dumps('jukebox.best.' + t + '.medium')}, '99999')")
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off')
    ready = "() => window.jukebox && jukebox.bundle && jukebox.backend && jukebox.bandDone"
    pg.wait_for_function(ready, timeout=60000)
    if case == 'race':   # a slow song picked first does not put its notes over the song picked second
        slow = f'songs/charts/{a["id"]}.json'
        pg.select_option('#songsel', a['id']); pg.wait_for_timeout(2500)
        pg.select_option('#songsel', b_['id']); pg.wait_for_timeout(9000)
        want = json.loads((ROOT / f'jukebox/songs/charts/{b_["id"]}.json').read_text(encoding='utf8'))['title']
        got = pg.evaluate("() => [jukebox.bundle && jukebox.bundle.id, jukebox.builtin.song.title]")
        if got != [b_['id'], want]: bad.append(f'recording {got[0]} is loaded with the notes of "{got[1]}", want "{want}"')
    elif case == 'fail':   # a song that will not download leaves the last song playable
        first = pg.evaluate("jukebox.bundle.id")
        c.route(f'**/songs/music/{a["file"]}', lambda r: r.abort())
        pg.select_option('#songsel', a['id']); pg.wait_for_timeout(4000)
        got = pg.evaluate("() => [jukebox.bundle && jukebox.bundle.id, document.querySelector('#songsel').value, document.querySelector('#maction').disabled]")
        if got != [first, first, False]: bad.append(f'after a failed download: bundle, picker, Play disabled = {got}')
    elif case == 'best':   # a drummer is not shown the guitar's personal best
        pg.click('#maction'); pg.wait_for_function('jukebox.running', timeout=30000); pg.wait_for_timeout(500)
        pg.click('#quit'); pg.wait_for_timeout(800)
        s = pg.inner_text('#results')
        if '99,999' in s: bad.append('drums results show the guitar best 99,999')
    elif case == 'hidden':   # a song that finishes loading after the player left the app waits paused
        pg.evaluate("() => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.querySelector('#maction').click() }")
        pg.wait_for_function('jukebox.running', timeout=30000); pg.wait_for_timeout(800)
        if not pg.evaluate('jukebox.paused'): bad.append('the song started unpaused in a hidden tab')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
