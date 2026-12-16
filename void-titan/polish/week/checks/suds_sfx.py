# Suds & Thunder: every effect is a recording from void-titan/sfx (no oscillators, no generated noise), silent when muted, credited on How to play
# usage: suds_sfx.py recorded|credits
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=s.serve_forever, daemon=True).start()
JS = """async()=>{const bad=[],w=ms=>new Promise(r=>setTimeout(r,ms));let osc=0,made=0,got=[];
 const P=BaseAudioContext.prototype,o=P.createOscillator,cb=P.createBuffer;
 P.createOscillator=function(){osc++;return o.call(this)};P.createBuffer=function(...a){made++;return cb.apply(this,a)};
 const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){got.push(this.buffer);return st.apply(this,a)};
 const A=await import('/brawler/audio.js');A.unlock();await w(4000);
 if(made)bad.push(made+' buffer(s) of generated noise');
 const all='hit block swing jump coin break thunk thud throw grab pickup ko slam boss buy eat rest tired locked won'.split(' ').map(t=>({type:t})).concat([{type:'hit',heavy:true},null]);
 for(const e of all){osc=0;got=[];e?A.sfx([e]):A.click();const n=e?e.type+(e.heavy?' heavy':''):'click';
  if(osc)bad.push(n+': '+osc+' oscillators');else if(!got.some(b=>b&&b.duration>.05))bad.push(n+': nothing heard')}
 const f=performance.getEntriesByType('resource').filter(r=>/void-titan\\/sfx\\/.*mp3/.test(r.name));
 if(f.length<10)bad.push('only '+f.length+' recordings fetched');
 return bad}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 844, 'height': 390})
    if sys.argv[1] == 'credits':
        pg.goto(f'http://127.0.0.1:{s.server_port}/brawler/'); pg.wait_for_selector('#how', timeout=60000); pg.click('#how')
        bad = [] if 'Sonniss' in pg.inner_text('#panel') else ['the effects are not credited on How to play']
    else:
        pg.goto(f'http://127.0.0.1:{s.server_port}/jukebox/songs/music/credits.json'); bad = pg.evaluate(JS)
    b.close()
print('FAIL ' + ' | '.join(bad) if bad else 'ok   ' + sys.argv[1]); sys.exit(1 if bad else 0)
