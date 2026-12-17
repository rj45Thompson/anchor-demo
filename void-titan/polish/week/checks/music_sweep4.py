# Music: a friend who joins a Smashed TV show hears its music; House of Cars' talk station stops talking while you are in another app
# usage: music_sweep4.py guest|talk
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=s.serve_forever, daemon=True).start()
c = sys.argv[1]
NET = """export const newCode=()=>'ABCD';
export async function openRoom(){return{peers:new Map(),selfId:'me',sendInput(){},sendSnap(){},take(){const s=window.__snap;window.__snap=null;return s}}}"""
GUEST = """async()=>{const bad=[],w=ms=>new Promise(r=>setTimeout(r,ms));let el;
 const P=HTMLMediaElement.prototype,p=P.play;P.play=function(){if(this.loop)el=this;return p.call(this)};
 const snap=async(st,pz)=>{for(let i=0;i<8;i++){window.__snap={st,pz,r:0,x:-1,cut:[0,0,0],left:0,ids:[],p:[],f:[],s:[],e:[],it:[],m:[]};await w(150)}};
 await snap('play',false);
 if(!el||el.paused)return ['no music for a player who joined a friend'];
 await snap('play',true);if(!el.paused)bad.push('music plays on while the host has the show paused');
 await snap('play',false);if(el.paused)bad.push('music does not come back after the host resumes');
 await snap('over',false);if(!el.paused)bad.push('music plays on after the show is over');
 return bad}"""
TALK = """async()=>{const bad=[],w=ms=>new Promise(r=>setTimeout(r,ms));let said=0,cut=0;
 window.SpeechSynthesisUtterance=function(t){this.text=t};
 Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak(u){said++;setTimeout(()=>u.onend&&u.onend(),300)},cancel(){cut++}}});
 let h=false;Object.defineProperty(document,'hidden',{get:()=>h,configurable:true});
 const m=await import('/houseofcars/radio.js'),r=new m.Radio({start(){},ctx:{},nodes:{},muted:false});
 let i=0;for(;i<12;i++){r.index=i;if(r.station&&r.station.style=='talk')break}
 r.tune(i);await w(1500);if(!said)return ['the talk station never spoke'];
 h=true;cut=0;document.dispatchEvent(new Event('visibilitychange'));
 if(!cut)bad.push('the line being read is not cut off when you leave');
 let n=said;await w(6000);if(said>n)bad.push('the talk station read '+(said-n)+' more lines while the app was away');
 h=false;document.dispatchEvent(new Event('visibilitychange'));n=said;await w(4000);
 if(said==n)bad.push('the talk station does not come back');
 return bad}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}); u = f'http://127.0.0.1:{s.server_port}'
    if c == 'guest':
        pg.route('**/swarmbreak/net.js*', lambda r: r.fulfill(body=NET, content_type='text/javascript'))
        pg.goto(u + '/swarmbreak/?join=ABCD'); pg.wait_for_function('!!window.__net', timeout=120000)
        bad = pg.evaluate(GUEST)
    else:
        pg.route('**/blank.html', lambda r: r.fulfill(body='<!DOCTYPE html>', content_type='text/html'))
        pg.goto(u + '/blank.html'); bad = pg.evaluate(TALK)
    b.close()
print('\n'.join(bad) or 'ok'); sys.exit(bool(bad))
