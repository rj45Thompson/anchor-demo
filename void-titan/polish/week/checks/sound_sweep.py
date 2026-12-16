# sweep-sound 12-16, in real Chrome. crowd: the Pit's crowd is a recording, not generated noise. rocks: Shatterbelt's rocks break with 3 recordings in turn.
# crack: Drag Race's upshift pop is a recording, not filtered white noise.   usage: sound_sweep.py crowd|rocks|crack
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=s.serve_forever, daemon=True).start()
JS = {'crowd': """async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),ac=new AudioContext();await ac.resume();
 let made=0;const got=[],cb=ac.createBuffer.bind(ac);ac.createBuffer=(...a)=>{made++;return cb(...a)};
 const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){got.push(this.buffer.duration);return st.apply(this,a)};
 const el=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k=='then'?undefined:el,apply:()=>el,set:()=>true,construct:()=>el});
 const {createBets}=await import('/void-titan/betsui.js');
 document.body.innerHTML='<div id=bets hidden><div id=betsBg></div></div>';
 let b;try{b=createBets({app:{settings:{sound:true}},$:()=>el,view:el,sfx:{ctx:()=>ac,play(){}},show(){},loadProfile:()=>({level:1}),wallet:{get:()=>100},
   ROSTER:[],BOSSES:[{id:'vharaxis',n:'X',stars:1}],next:()=>({slip:null})});b.openSlip()}catch(e){return ['could not open the bet card: '+e.stack]}
 await w(2500);const bad=[];if(made)bad.push('the crowd is '+made+' buffer(s) of generated noise');if(!got.length)bad.push('no crowd was heard');return bad}""",
'rocks': """async()=>{const {Sound}=await import('/shatterbelt/audio.js');const S=new Sound({music:false});await S.unlock();
 const got=[],st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){got.push(this.buffer);return st.apply(this,a)};
 for(let i=0;i<6;i++)S.play('rock');
 const bad=[...S.problems],n=new Set(got).size;if(got.length!=6)bad.push(got.length+' of 6 breaks played');if(n<3)bad.push(n+' recording(s) for 6 rocks');
 if(got.some((b,i)=>i&&b===got[i-1]))bad.push('the same recording twice in a row');return bad}""",
'crack': """async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));const {makeAudio,crack}=await import('/houseofcars/audio.js');
 const A=makeAudio();A.start();await A.ctx.resume();await w(2500);
 const got=[],st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){got.push(this.buffer);return st.apply(this,a)};
 crack(A,.8);const bad=[];if(got.includes(A.nodes.noise))bad.push('the upshift pop is filtered white noise');if(!got.length)bad.push('no upshift pop');return bad}"""}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(); pg.goto(f'http://127.0.0.1:{s.server_port}/{"shatterbelt/ASSETS.md" if sys.argv[1]=="rocks" else "houseofcars/data/sfx/CREDITS.json"}')
    bad = pg.evaluate(JS[sys.argv[1]]); b.close()
print('FAIL ' + ' | '.join(bad) if bad else 'ok   ' + sys.argv[1]); sys.exit(1 if bad else 0)
