# A real song with notes running on the flat look (B), with sound: a scripted player hits the gems, the page's own audio is tapped
# and muxed onto the screen video. py -3 jukebox/tools/clip.py <out.mp4> [portrait] [secs=10] [wav=out.wav]      (browser turn)
import base64, functools, http.server, pathlib, subprocess, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright
import imageio_ffmpeg
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.parent.mkdir(parents=True, exist_ok=True)
PORT = 'portrait' in sys.argv; SECS = float(next((a[5:] for a in sys.argv if a.startswith('secs=')), '10'))
FF = imageio_ffmpeg.get_ffmpeg_exe()
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
TAP = """
localStorage.setItem('jb-flat', '1');
window.__rec = null;
const _c = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (d, ...r) {
  if (d instanceof AudioDestinationNode && !d.context.__tap) {
    const m = d.context.__tap = d.context.createMediaStreamDestination();
    window.__rec = new MediaRecorder(m.stream, { mimeType: 'audio/webm;codecs=opus' }); window.__chunks = [];
    window.__rec.ondataavailable = (e) => window.__chunks.push(e.data); window.__rec.start(250); window.__recAt = performance.now();
  }
  if (d instanceof AudioDestinationNode && d.context.__tap) _c.call(this, d.context.__tap);
  return _c.call(this, d, ...r);
};
"""
PLAYER = """
const CODES = ['Digit1','Digit2','Digit3','Digit4','Digit5']; const j = window.jukebox; const ev = [];
for (const g of j.gems) { ev.push({ t: g.t - 0.004, code: CODES[g.lane], type: 'keydown' }); ev.push({ t: g.t + Math.max(0.05, g.len) + 0.01, code: CODES[g.lane], type: 'keyup' }); }
ev.sort((a, b) => a.t - b.t); let i = 0;
const timer = setInterval(() => { const t = j.audio ? j.audio.now() : -99; while (i < ev.length && ev[i].t <= t) { const e = ev[i++]; window.dispatchEvent(new KeyboardEvent(e.type, { code: e.code, bubbles: true })); } if (!j.running) clearInterval(timer); }, 4);
"""
tmp = pathlib.Path(tempfile.mkdtemp())
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    size = {'width': 390, 'height': 844} if PORT else {'width': 844, 'height': 390}
    ctx = b.new_context(viewport=size, record_video_dir=str(tmp), record_video_size=size); ctx.add_init_script(TAP)
    pg = ctx.new_page(); t_page = time.time()
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/', wait_until='networkidle')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=60000)
    pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("play").disabled', timeout=20000)
    pg.evaluate('document.getElementById("play").click()')
    pg.wait_for_function('window.jukebox.running === true', timeout=30000)
    pg.wait_for_function('window.jukebox.audio && window.jukebox.audio.now() > 0.05', timeout=30000)
    pg.evaluate(PLAYER)
    t_play = time.time() - t_page
    # a clean start of the recording at the moment the song runs: drop what was captured before
    pg.evaluate('new Promise(r => { window.__rec.onstop = r; window.__rec.stop(); }).then(() => { window.__chunks.length = 0; window.__rec.onstop = null; window.__rec.start(250); })')
    pg.wait_for_timeout(int(SECS * 1000))
    pg.screenshot(path=str(OUT.with_suffix('.png')))
    look = pg.evaluate('!window.jukebox.stage ? "B" : "A"')
    pg.evaluate('new Promise(r => { window.__rec.onstop = r; window.__rec.stop(); })')
    data = pg.evaluate('(async () => { const b = new Blob(window.__chunks, { type: "audio/webm" }); const a = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); })()')
    (tmp / 'a.webm').write_bytes(base64.b64decode(data))
    vp = pg.video.path(); ctx.close(); b.close()
WAV = next((a[4:] for a in sys.argv if a.startswith('wav=')), None)
if WAV: subprocess.run([FF, '-y', '-loglevel', 'error', '-i', str(tmp / 'a.webm'), '-ar', '48000', '-c:a', 'pcm_s16le', WAV])
r = subprocess.run([FF, '-y', '-loglevel', 'error', '-ss', f'{t_play:.2f}', '-t', f'{SECS}', '-i', vp, '-i', str(tmp / 'a.webm'), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-c:a', 'aac', '-b:a', '128k', '-shortest', str(OUT)], capture_output=True, text=True)
print(r.stderr[-400:]) if r.returncode else None
print('look', look, 'out', OUT, OUT.stat().st_size // 1024, 'KB')
