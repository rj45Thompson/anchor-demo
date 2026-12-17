# Game Agent Montage: the song and the show wait while the player is in another app, and a clip that will not download is skipped
# usage: montage_music.py away|clip
import sys, json, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=s.serve_forever, daemon=True).start()
M = json.loads((ROOT / 'gga/media/montage.json').read_text(encoding='utf8'))
card = lambda t, d: {'type': 'card', 'html': f'<h2>{t}</h2>', 'dur': d}
c = sys.argv[1]
M['scenes'] = [card('AAA', 3), card('BBB', 60)] if c == 'away' else [{'type': 'clip', 'src': 'media/not-there.mp4', 'name': 'x', 'start': 0, 'dur': 3, 'scores': []}, card('BBB', 60)]
JS = """async(c)=>{const bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),t=()=>document.querySelector('#card').textContent;
 let el;const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.tagName=='AUDIO')el=this;return p.call(this)};
 document.querySelector('#go').click();await w(1500);
 if(c=='clip'){await w(4500);return t().includes('BBB')?[]:['the montage is frozen on a clip that never downloaded']}
 if(!el||el.paused)return ['no song to begin with'];
 let h=true;Object.defineProperty(document,'hidden',{get:()=>h,configurable:true});document.dispatchEvent(new Event('visibilitychange'));
 await w(5000);if(!el.paused)bad.push('the song plays on while the app is away');
 if(!t().includes('AAA'))bad.push('the show ran on while the app was away');
 h=false;document.dispatchEvent(new Event('visibilitychange'));await w(900);if(el.paused)bad.push('the song does not come back');
 await w(3500);if(!t().includes('BBB'))bad.push('the show does not carry on');
 return bad}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 844, 'height': 390})
    pg.route('**/montage.json*', lambda r: r.fulfill(json=M))
    pg.goto(f'http://127.0.0.1:{s.server_port}/gga/'); pg.wait_for_function('!!document.querySelector("#go").onclick', timeout=60000)
    bad = pg.evaluate(JS, c); b.close()
print('\n'.join(bad) or 'ok'); sys.exit(bool(bad))
