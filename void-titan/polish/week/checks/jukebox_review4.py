# Juke Box Legend's fourth review, one case each: py -3 polish/week/checks/jukebox_review4.py tap|grade|road
import http.server, socketserver, threading, functools, pathlib, sys, os, io, wave, struct, math
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]; SHOTS = os.environ.get('SHOTS')
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
sizes = [(844, 390), (1280, 640)] if case == 'grade' else [(844, 390)]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for w, h in sizes:
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 900, is_mobile=w < 900, service_workers='block'); pg = c.new_page()
        c.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off')
        pg.wait_for_function("() => window.jukebox && jukebox.bundle && jukebox.backend && jukebox.bandDone && jukebox.duet && jukebox.wizard", timeout=60000)
        if case in ('tap', 'grade'):
            pg.evaluate("document.querySelector('#maction').click()")
            pg.wait_for_function('jukebox.running && jukebox.audio.now() > 0.7', timeout=40000)
        if case == 'tap':   # a finger down and up between two frames is still a note played
            n = pg.evaluate("""() => { let n = 0; const e = jukebox.effects = [], push = e.push.bind(e);
              e.push = (...a) => { n += a.filter(x => x.kind === 'hit' || x.kind === 'miss').length; return push(...a); };
              for (let id = 1; id <= 5; id++) for (const t of ['pointerdown', 'pointerup'])
                document.body.dispatchEvent(new PointerEvent(t, {pointerId: id, pointerType: 'touch', clientX: innerWidth / 2, clientY: innerHeight * .88, bubbles: true, cancelable: true}));
              return n; }""")
            if n < 5: bad.append(f'{n} of 5 quick taps reached the game')
        elif case == 'grade':   # Stop after three good notes is not an S with five stars; a song played to the end still is
            pg.evaluate("() => { const s = [...jukebox.play.seats.values()][0]; Object.assign(s.hits, {perfect: 3, great: 0, good: 0, miss: 0}); s.score = 300; document.querySelector('#quit').click() }")
            pg.wait_for_timeout(1900)
            r = pg.evaluate("() => ({stars: document.querySelectorAll('#verdict .stars').length, text: document.querySelector('#verdict').innerText})")
            if SHOTS: pg.screenshot(path=f'{SHOTS}/juke-stopped-{w}.png')
            if r['stars'] or 'Stopped' not in r['text']: bad.append(f'{w}: stopped after 3 notes shows {" ".join(r["text"].split())!r}, stars={r["stars"]}')
            pg.evaluate("document.querySelector('#again').click()")
            pg.wait_for_function('jukebox.running && jukebox.audio.now() > 0.3', timeout=40000)
            pg.evaluate("() => { jukebox.song.duration = -2 }")
            pg.wait_for_function('!jukebox.running', timeout=15000)
            if not pg.evaluate("document.querySelectorAll('#verdict .stars').length"): bad.append(f'{w}: a finished song has no stars')
        else:   # a song file that finishes reading after Duet Night was opened waits
            buf = io.BytesIO()
            with wave.open(buf, 'wb') as f:
                f.setnchannels(1); f.setsampwidth(2); f.setframerate(8000)
                f.writeframes(b''.join(struct.pack('<h', int(12000 * math.sin(i * .4) * math.exp(-(i % 4000) / 400))) for i in range(8000 * 12)))
            pg.evaluate("() => { const d = BaseAudioContext.prototype.decodeAudioData; const g = new Promise(r => window.__go = r); BaseAudioContext.prototype.decodeAudioData = function (...a) { return g.then(() => d.apply(this, a)) } }")
            pg.set_input_files('#roadfile', files=[{'name': 'mine.wav', 'mimeType': 'audio/wav', 'buffer': buf.getvalue()}])
            pg.wait_for_timeout(500)
            pg.evaluate("() => { jukebox.part = 'vocals'; const m = document.querySelector('#maction'); for (let n = 0; n < 8; n++) { if (/sing|duet/i.test(document.querySelector('[aria-current=true]').textContent)) break; document.querySelector('#mnext').click() } m.click() }")
            pg.wait_for_timeout(900)
            if not pg.evaluate('!!jukebox.duetOpen'): bad.append('setup: Duet Night did not open')
            pg.evaluate('__go()')
            pg.wait_for_function('jukebox.track', timeout=40000); pg.wait_for_timeout(3000)
            if pg.evaluate('jukebox.running'): bad.append('the song file started playing on top of Duet Night')
        c.close()
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
