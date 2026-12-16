# Drag Race: the radio plays credited recordings, and the UI blips and the gear grind are recordings (no oscillators)
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=s.serve_forever, daemon=True).start()
JS = """async()=>{const bad=[],w=ms=>new Promise(r=>setTimeout(r,ms));let osc=0,rec=0,el=[];
 const P=BaseAudioContext.prototype,o=P.createOscillator;P.createOscillator=function(){osc++;return o.call(this)};
 const M=AudioContext.prototype,m=M.createMediaElementSource;M.createMediaElementSource=function(e){el.push(e);return m.call(this,e)};
 const {makeAudio,blip,grind}=await import('/houseofcars/audio.js'),{Radio,STATIONS}=await import('/houseofcars/radio.js');
 const A=makeAudio();A.start();await A.ctx.resume();await w(2500);
 const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){if(this.buffer&&this.buffer!==A.nodes.noise)rec++;return st.apply(this,a)};
 for(const k of ['count','go','gate','lap','best','lose','grind']){osc=rec=0;k=='grind'?grind(A):blip(A,k);
  if(osc||!rec)bad.push(k+': '+osc+' oscillators, '+rec+' recordings')}
 const notes=[],R=new Radio(A,(s,n)=>notes.push(n));
 for(let i=0;i<STATIONS.length;i++){osc=0;R.tune(i);await w(2000);const s=STATIONS[i];
  if(osc)bad.push(s.name+': '+osc+' oscillators in 2 s');
  if(s.style!='talk'){const e=el.find(e=>!e.paused&&e.currentTime>0.2&&/jukebox\\/songs\\/music\\//.test(e.src));
   if(!e)bad.push(s.name+': no recording playing');
   if(!/CC0|CC BY/.test(notes.at(-1)||''))bad.push(s.name+': no credit shown')}}
 R.tune(-1);await w(300);if(el.some(e=>!e.paused))bad.push('radio off still plays');
 return bad}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(); pg.goto(f'http://127.0.0.1:{s.server_port}/houseofcars/data/sfx/CREDITS.json')
    bad = pg.evaluate(JS); b.close()
print('FAIL ' + ' | '.join(bad) if bad else 'ok   radio and UI sounds are recordings'); sys.exit(1 if bad else 0)
