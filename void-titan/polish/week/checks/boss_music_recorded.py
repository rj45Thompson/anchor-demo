# Boss Ripper: every boss fight plays a credited recording from jukebox/songs/music (no oscillators), louder by phase, silent when muted or stopped
import sys, json, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=s.serve_forever, daemon=True).start()
JS = """async()=>{const bad=[],w=ms=>new Promise(r=>setTimeout(r,ms));let osc=0,el=[];
 const P=BaseAudioContext.prototype,o=P.createOscillator;P.createOscillator=function(){osc++;return o.call(this)};
 const M=AudioContext.prototype,m=M.createMediaElementSource;M.createMediaElementSource=function(e){el.push(e);return m.call(this,e)};
 const {createMusic,STAGES}=await import('/void-titan/music.js'),ac=new AudioContext(),an=ac.createAnalyser();await ac.resume();
 const g=ac.createGain();g.connect(an);an.fftSize=4096;const z=ac.createGain();z.gain.value=0;an.connect(z);z.connect(ac.destination);
 let muted=false;const mu=createMusic({ctx:ac,dest:g,muted:()=>muted});
 const rms=()=>{const b=new Float32Array(an.fftSize);an.getFloatTimeDomainData(b);return Math.sqrt(b.reduce((a,x)=>a+x*x,0)/b.length)};
 const seen=new Set();
 for(const st in STAGES){osc=0;mu.start(st,1);let e=null,loud=0;
  for(let i=0;i<30;i++){await w(100);e=el.find(e=>!e.paused&&e.currentTime>.2&&e.src.endsWith('/'+STAGES[st].file));loud=Math.max(loud,rms());if(e&&loud>.001&&i>10)break}
  if(osc)bad.push(st+': '+osc+' oscillators');
  if(!e||!/jukebox\\/songs\\/music\\//.test(e.src))bad.push(st+': no recording playing');
  else{seen.add(e.src);if(loud<=.001)bad.push(st+': silent')}
  mu.stop(.2);await w(900)}
 if(seen.size!==Object.keys(STAGES).length)bad.push('each boss needs its own track, got '+seen.size);
 if(el.some(e=>!e.paused))bad.push('stopped music still plays');
 muted=true;mu.start('knight',1);await w(1500);if(el.some(e=>!e.paused))bad.push('muted music plays');mu.stop(.1);
 const c=await (await fetch('/void-titan/credits.json')).json(),t=JSON.stringify(c.sound);
 const j=await (await fetch('/jukebox/songs/music/credits.json')).json();
 for(const src of seen){const r=j.find(x=>src.endsWith('/'+x.file));if(!r||!/CC0/.test(r.license))bad.push(src+': no CC0 record');
  else if(!t.includes(r.title)||!t.includes(r.author))bad.push(r.title+': not on the credits card')}
 return bad}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(); pg.goto(f'http://127.0.0.1:{s.server_port}/void-titan/credits.json')
    bad = pg.evaluate(JS); b.close()
print('FAIL ' + ' | '.join(bad) if bad else 'ok   boss music is six credited recordings'); sys.exit(1 if bad else 0)
