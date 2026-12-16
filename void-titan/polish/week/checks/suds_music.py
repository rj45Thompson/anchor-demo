# Suds & Thunder: every place and the boss play a credited recording from jukebox/songs/music; silent when muted or away from the tab
# usage: suds_music.py recorded|away|credits
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=s.serve_forever, daemon=True).start()
JS = """async(c)=>{const bad=[],w=ms=>new Promise(r=>setTimeout(r,ms));let osc=0;const el=new Set();
 const P=BaseAudioContext.prototype,o=P.createOscillator;P.createOscillator=function(){osc++;return o.call(this)};
 const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){el.add(this);return p.call(this)};
 const on=()=>[...el].filter(e=>!e.paused);
 const A=await import('/brawler/audio.js');A.unlock();
 if(c=='recorded'){const seen=new Set();for(const n of ['title','spin','yards','market','ledger','tower','boss']){osc=0;A.music(n);await w(1500);
   if(osc)bad.push(n+': '+osc+' oscillators');const q=on();
   if(q.length!=1||!/jukebox\\/songs\\/music\\//.test(q[0].src)||!(q[0].currentTime>.2))bad.push(n+': no recording playing');else seen.add(q[0].src)}
  if(seen.size!=7)bad.push('seven tracks wanted, got '+seen.size);
  A.toggleMute();await w(400);if(on().length)bad.push('muted music plays');}
 if(c=='away'){A.music('spin');await w(1500);if(!on().length)bad.push('nothing playing to begin with');
  let h=true;Object.defineProperty(document,'hidden',{get:()=>h,configurable:true});document.dispatchEvent(new Event('visibilitychange'));
  await w(500);A.music('spin');await w(300);if(on().length)bad.push('music plays on a hidden page');
  h=false;document.dispatchEvent(new Event('visibilitychange'));await w(800);if(!on().length)bad.push('music does not come back');}
 return bad}"""
case = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 844, 'height': 390})
    if case == 'credits':
        pg.goto(f'http://127.0.0.1:{s.server_port}/brawler/'); pg.wait_for_selector('#how', timeout=60000); pg.click('#how')
        t = pg.inner_text('#panel'); bad = []
        for a in ['Pro Sensory', 'Ragnar Random', 'vitalezzz', 'Emma_MA']:
            if a not in t: bad.append(a + ' not credited on How to play')
    else:
        pg.goto(f'http://127.0.0.1:{s.server_port}/jukebox/songs/music/credits.json'); bad = pg.evaluate(JS, case)
    b.close()
print('FAIL ' + ' | '.join(bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
