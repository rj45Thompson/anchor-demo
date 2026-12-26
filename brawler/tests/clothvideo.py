# A 6 s sideways clip of Suds with the cloth: run, stop, punches, kick, turn, and the fall at the end. Writes <out>/cloth.mp4 (and the stills of the fall).   py -3 brawler/tests/clothvideo.py <out folder> [local|url]
import sys, os, http.server, functools, socket, threading, glob, subprocess, shutil
from playwright.sync_api import sync_playwright
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
VID = os.path.join(OUT, 'vid'); shutil.rmtree(VID, ignore_errors=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, record_video_dir=VID, record_video_size={'width': 844, 'height': 390}); page = ctx.new_page()
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1200)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; g.players[0].x = 6; __suds.view.cloth.force = true; }"); page.wait_for_timeout(600)
    kb = page.keyboard; t0 = page.evaluate("() => performance.now()")
    kb.down('KeyD'); page.wait_for_timeout(1100); kb.up('KeyD'); page.wait_for_timeout(500)
    for _ in range(3): kb.press('KeyJ'); page.wait_for_timeout(330)
    kb.press('KeyK'); page.wait_for_timeout(700)
    kb.down('KeyA'); page.wait_for_timeout(700); kb.up('KeyA'); page.wait_for_timeout(300)
    page.evaluate("() => { const p = __suds.g.players[0]; p.hp = 1e5; p.vx = -6; p.vy = 5; p.state = 'ko'; p.t = 0; }"); page.wait_for_timeout(1500)
    ctx.close(); b.close()
webm = sorted(glob.glob(os.path.join(VID, '*.webm')))[-1]
import imageio_ffmpeg
ff = imageio_ffmpeg.get_ffmpeg_exe(); mp4 = os.path.join(OUT, 'cloth.mp4')
subprocess.run([ff, '-y', '-ss', '1.2', '-i', webm, '-t', '6', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-an', mp4], check=True, capture_output=True)
print('mp4', mp4, os.path.getsize(mp4))
